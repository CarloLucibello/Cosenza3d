# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2", "pillow>=10", "pyproj>=3.7,<4", "rasterio>=1.4,<2",
#                 "scipy>=1.14", "shapely>=2.1,<3"]
# ///
"""Confronto bidirezionale in pianta. Metodo e limiti in docs/catasto/README.md."""
import argparse
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely as sh
from scipy.sparse import coo_array
from scipy.sparse.csgraph import connected_components
from shapely.affinity import rotate, translate

import catasto_fonti as src

MIN_AREA = 12


def overlaps(a, b):
    i, j = sh.STRtree(b).query(a, predicate="intersects")
    area = sh.area(sh.intersection(a[i], b[j]))
    ok = area > 0
    return i[ok], j[ok], area[ok]


def iou(a, b):
    common = a.intersection(b).area
    return common / (a.area + b.area - common)


def axis(p):
    sides = np.diff(np.asarray(p.minimum_rotated_rectangle.exterior.coords)[:3], axis=0)
    lengths = np.linalg.norm(sides, axis=1)
    if lengths.max() < 1.2 * lengths.min():
        return None
    x, z = sides[lengths.argmax()]
    return np.degrees(np.arctan2(z, x))


def alignment(g, f):
    dx, dz = g.centroid.x - f.centroid.x, g.centroid.y - f.centroid.y
    moved = translate(f, dx, dz)
    centered = aligned = iou(g, moved)
    a, b = axis(g), axis(f)
    angle = None
    if a is not None and b is not None:
        angle = (a-b+90) % 180 - 90
        aligned = max(centered, iou(g, rotate(moved, angle, origin="centroid")))
    return dx, dz, angle, centered, aligned


def signals(raw, match):
    dx, dz, angle, centered, aligned = match
    flags = []
    if np.hypot(dx, dz) >= 3 and aligned >= .65 and aligned-raw >= .12:
        flags.append("traslazione")
    if angle is not None and abs(angle) >= 10 and aligned >= .65 and aligned-centered >= .1:
        flags.append("rotazione")
    if aligned < .65:
        flags.append("forma")
    if raw < .60 and not flags:
        flags.append("scarto")
    return " ".join(flags)


def neighbours(game, refs, left, right):
    """Proposte fuori dal grafo, solo se la preferenza è reciproca e senza quasi-pari."""
    a, b = sh.centroid(game[left]), sh.centroid(refs[right])
    ii, jj = sh.STRtree(b).query(a, predicate="dwithin", distance=15)
    forward, reverse = defaultdict(list), defaultdict(list)
    for i, j in zip(left[ii], right[jj]):
        score = alignment(game[i], refs[j])[-1]
        forward[i].append((score, j))
        reverse[j].append((score, i))

    def best(candidates):
        matches = sorted(candidates, reverse=True)
        s, other = matches[0]
        if s >= .75 and (len(matches) == 1 or s-matches[1][0] >= .1):
            return other

    for i, options in forward.items():
        j = best(options)
        if j is not None and best(reverse[j]) == i:
            yield i, j


def links(game, refs):
    i, j, common = overlaps(game, refs)
    strong = common >= .4 * np.minimum(sh.area(game[i]), sh.area(refs[j]))
    return i[strong], j[strong], common[strong]


def groups(game, refs, pairs):
    i, j, common = pairs
    n, m = len(game), len(refs)
    # I nodi isolati restano nel grafo, anche sul lato della mappa.
    edges = coo_array((common, (i, n+j)), shape=(n+m, n+m))
    _, labels = connected_components(edges, directed=False)
    singles = np.bincount(labels)[labels] == 1
    suggested = set()
    for x, y in neighbours(game, refs, np.flatnonzero(singles[:n]), np.flatnonzero(singles[n:])):
        labels[n+y] = labels[x]
        suggested.add(labels[x])
    parts = defaultdict(lambda: ([], []))
    for k, label in enumerate(labels):
        a, b = parts[label]
        if k < n:
            a.append(k)
        else:
            b.append(k-n)
    for label, (a, b) in parts.items():
        if not a or not b:
            kind = "solo gioco" if a else "solo mappa"
        elif label in suggested:
            kind = "vicini"
        elif len(a) == 1:
            kind = "1:1" if len(b) == 1 else "1:N"
        else:
            kind = "N:1" if len(b) == 1 else "N:M"
        yield kind, a, b


def coverage(p, tree):
    others = tree.geometries.take(tree.query(p, predicate="intersects"))
    return sh.union_all(sh.intersection(others, p)).area / p.area


def compare(city, game, refs, pairs):
    inside = city.buffer(-2)
    sh.prepare(inside)
    gt, ft = sh.STRtree(game), sh.STRtree(refs)
    for kind, a, b in groups(game, refs, pairs):
        g, f = sh.union_all(game[a]), sh.union_all(refs[b])
        outer = g.union(f)
        border = not inside.covers(outer)
        raw = iou(g, f) if a and b else 0
        # Anche un isolato nel grafo può sovrapporsi a sagome sotto la soglia del legame.
        cg = coverage(g, ft) if a else None
        cf = coverage(f, gt) if b else None
        flags = ""
        dx = dz = angle = centered = aligned = None
        if len(a) == len(b) == 1:
            match = alignment(g, f)
            dx, dz, angle, centered, aligned = match
            flags = signals(raw, match)
        row = dict(tipo=kind, indizi=flags, bordo=int(border), n_gioco=len(a), n_mappa=len(b),
                   x=outer.centroid.x, z=outer.centroid.y, gioco_m2=g.area, mappa_m2=f.area,
                   cop_gioco=cg, cop_mappa=cf, iou=raw if a and b else None,
                   dx_m=dx, dz_m=dz, gradi=angle, centrata=centered, allineata=aligned)
        yield row, a, b


def register(polys, parcels):
    codes, shapes = zip(*parcels)
    i, j, common = overlaps(polys, np.array(shapes))
    hits = [defaultdict(float) for _ in polys]
    for x, y, area in zip(i, j, common):
        hits[x][codes[y]] += area / polys[x].area
    return [[(key, fraction) for key, fraction in sorted(part.items(), key=lambda p: -p[1])
             if fraction >= .2] for part in hits]


def layer(city, items):
    inside = [(key, p) for key, p in items if p.intersection(city).area > 0]
    large = [(key, p) for key, p in inside if p.area >= MIN_AREA]
    if not large:
        raise ValueError("Nessuna sagoma misurabile nell'area di gioco. Controllare coordinate e copertura.")
    keys, polys = zip(*large)
    return keys, np.array(polys), [(k, p) for k, p in inside if p.area < MIN_AREA]


def priority(row, parts):
    if row["bordo"] or row["modello"] or min(p.area for p in parts) < 40:
        return False
    if row["tipo"].startswith("solo"):
        cover = row["cop_gioco"] if row["n_gioco"] else row["cop_mappa"]
        return parts[0].area >= 80 and cover <= .15
    if row["tipo"] == "1:1":
        return (row["allineata"] < .5 or "rotazione" in row["indizi"] or
                "traslazione" in row["indizi"] and row["allineata"] >= .8)
    return row["tipo"] == "vicini" or row["iou"] >= .75


def write_csv(path, rows, columns=None):
    with path.open("w", newline="") as out:
        writer = csv.DictWriter(out, columns or list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def annotate(graph, rows, inventory, direct):
    """Conserva i legami sull'impronta misurata, anche per i modelli di molti edifici."""
    if graph is None:
        return
    shapes = graph["impronte"]
    cases = {r["caso"]: r for r in rows}
    assigned = defaultdict(set)

    def connect(field, code, key, case):
        graph[field][code].setdefault("impronte", []).append(key)
        if case and code not in cases[case][field]:
            cases[case][field].append(code)

    for r in rows:
        r.update(edifici=[], modelli=[])
    for item in inventory:
        if item["fonte"] != "gioco":
            continue
        key, case = item["id"], item["caso"]
        shape = shapes[key]
        shape.update(caso=case or None, m2=item["m2"], legami=[],
                     particelle={k: round(float(v), 4) for k, v in item["particelle"]})
        if "modello" in shape:
            model = shape["modello"]
            connect("modelli", model, key, case)
            if case:
                assigned[model].update(shape["edifici"])
        else:
            shape["edifici"] = sorted({graph["parti"][p]["edificio"] for p in shape["parti"]})
        for code in shape["edifici"]:
            connect("edifici", code, key, case)
    for link in direct:
        shapes[link["gioco"]]["legami"].append(dict(mappa=link["mappa"], comuni_m2=link["comuni_m2"]))

    # La ricerca per ID mostra l'intero modello solo dove manca un'attribuzione precisa.
    buildings = {k: {p: v for p, v in e.items() if p in ("nome", "tipo", "complessi")} for k, e in graph["edifici"].items()}
    models = {k: dict(nome=m["nome"], senzaImpronta=sorted(set(m["edifici"]) - assigned[k])) for k, m in graph["modelli"].items()}
    return dict(edifici=buildings, modelli=models)


def report(project, out, city, game_items, map_items, parcels, lidar, graph=None):
    gk, g, small_g = layer(city, game_items)
    fk, f, small_f = layer(city, map_items)
    parcels_g, parcels_f = register(g, parcels), register(f, parcels)
    pairs = links(g, f)
    cases = list(compare(city, g, f, pairs))
    names = src.streets(project, sh.points([(r["x"], r["z"]) for r, _, _ in cases]))
    above = src.survey(city) if lidar else None
    rows, inventory, view = [], [], []
    for num, ((r, a, b), street) in enumerate(zip(cases, names, strict=True), 1):
        key = f"C{num:05d}"
        parts = [*g[a], *f[b]]
        r["modello"] = int(any(gk[i].startswith("@") for i in a))
        r["lidar"] = above(parts[0]) if above and (not a or not b) and not r["bordo"] else None
        codes = set()
        for source, indices, ids, polys, hits in (("gioco", a, gk, g, parcels_g), ("mappa", b, fk, f, parcels_f)):
            for i in indices:
                codes.update(k for k, _ in hits[i])
                inventory.append(dict(caso=key, fonte=source, id=ids[i], m2=round(polys[i].area, 2), particelle=hits[i]))
        row = dict(caso=key, via=street, priorita=int(priority(r, parts)), **r,
                   particelle=" ".join(sorted(codes)), gioco=" | ".join(gk[i] for i in a),
                   mappa=" | ".join(fk[i] for i in b))
        rows.append({k: round(float(v), 4) if isinstance(v, float) else v for k, v in row.items()})
        view.append([[np.round(ring.coords, 2).tolist() for poly in sh.get_parts(sh.simplify(p, .35))
                      for ring in sh.get_rings(poly)] for p in parts])
    for source, small in (("gioco", small_g), ("mappa", small_f)):
        for k, p in small:
            inventory.append(dict(caso="", fonte=source, id=k, m2=round(p.area, 2), particelle=[]))
    out.mkdir(exist_ok=True, parents=True)
    write_csv(out / "casi.csv", rows)
    write_csv(out / "sagome.csv", [dict(item, particelle=" ".join(f"{k}={v:.3f}" for k, v in item["particelle"]))
                                   for item in inventory])
    direct = [dict(gioco=gk[i], mappa=fk[j], comuni_m2=round(area, 2)) for i, j, area in zip(*pairs)]
    write_csv(out / "legami.csv", direct, ["gioco", "mappa", "comuni_m2"])
    index = annotate(graph, rows, inventory, direct)
    (out / "edifici.json").write_text(json.dumps(graph, ensure_ascii=False, separators=(",", ":")) + "\n")
    template = (src.ROOT / "scripts/catasto.html").read_text()
    data = json.dumps([rows, view, list(src.photos(out)), index], separators=(",", ":"), ensure_ascii=False).replace("<", "\\u003c")
    (out / "index.html").write_text(template.replace("/*DATI*/", data))
    print(f"{out}: {len(g)} gioco, {len(f)} mappa. Sotto {MIN_AREA} m²: {len(small_g)}, {len(small_f)}")
    print("Casi interni", Counter(r["tipo"] for r in rows if not r["bordo"]))
    print("Sul bordo", sum(r["bordo"] for r in rows), "Prioritari", sum(r["priorita"] for r in rows))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--progetto", type=Path, default=src.ROOT, help="checkout locale del gioco da eseguire")
    parser.add_argument("--output", type=Path, default=src.CACHE / "rapporto")
    parser.add_argument("--fabbricati", type=Path, help="sagome con ID in GeoJSON WGS84 al posto del WMS")
    parser.add_argument("--rosso", type=int, default=130, help="soglia sulle campiture WMS")
    parser.add_argument("--lidar", action="store_true", help="controlla anche le tavole già scaricate")
    args = parser.parse_args()
    if not 1 <= args.rosso <= 236:
        parser.error("La soglia del rosso deve essere fra 1 e 236")
    print("Estraggo le sagome del gioco e dei fabbricati", flush=True)
    city, game, graph = src.game(args.progetto)
    refs = src.vector(args.fabbricati) if args.fabbricati else src.buildings(city, args.rosso)
    print("Incrocio le particelle e confronto le geometrie", flush=True)
    report(args.progetto, args.output, city, game, refs, src.parcels(city), args.lidar, graph)


if __name__ == "__main__":
    main()
