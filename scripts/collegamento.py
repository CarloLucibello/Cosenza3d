#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4", "shapely>=2.1"]
# ///
"""Prepare data connecting the old town and Città 2000 tiles."""

import json
import re
from pathlib import Path

import duckdb
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from pyproj import Transformer
from shapely import STRtree, transform, wkb
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import buildings as building_data
from streets import WIDTHS, download
from terrain import get_source, make_grid

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data"
OSM_LINK = ROOT / ".cache/osm/collegamento.json"
PARQUET = ROOT / ".cache/edifici/ITF6.parquet"
X0, Z0, X1, Z1 = -3420, -3120, 750, 750
STEP = 5
WIDTH, HEIGHT = 4096, 3800
QUERY = """[out:json][timeout:120][bbox:39.2825,16.219,39.319,16.268];
(way[highway];way[waterway];way[landuse];way[natural~"^(water|wood|scrub|grassland)$"];
way[leisure~"^(park|garden|pitch)$"];way[railway=rail];way[place=square];);out geom;"""
TILE = box(X0, Z0, X1, Z1)
DETAILS = unary_union((box(-500, -500, 500, 500), box(-770, -1520, 0, -450),
                       box(-3180, -2820, -780, -1560)))
WEST_NETWORK = box(-3420, -3120, -540, -1320)
CENTER_NETWORK = unary_union((box(-860, -860, 860, 860), box(-1100, -1850, 350, -450)))
OLD_TOWN_TILE = box(-750, -750, 750, 750)
CORSO_TILE = box(-990, -1740, 240, -450)
CONTEXT_CENTER = ((X0 + X1) / 2, (Z0 + Z1) / 2)
CONTEXT_AREA = box(CONTEXT_CENTER[0] - 3200, CONTEXT_CENTER[1] - 3200,
                   CONTEXT_CENTER[0] + 3200, CONTEXT_CENTER[1] + 3200)
NETWORK_EXCLUDE = unary_union((WEST_NETWORK, CENTER_NETWORK))
TO_LOCAL = Transformer.from_crs(32633, 3035, always_xy=True)
TO_UTM = building_data.TO_UTM
TO_WGS = Transformer.from_crs(4326, 32633, always_xy=True)
ORIGIN_E, ORIGIN_N = building_data.ORIGIN_E, building_data.ORIGIN_N


def local_geometry(geom):
    projected = transform(
        geom,
        lambda xy: np.column_stack(TO_UTM(xy[:, 0], xy[:, 1])),
        include_z=False,
    )
    return transform(projected, lambda xy: np.column_stack((xy[:, 0] - ORIGIN_E, ORIGIN_N - xy[:, 1])))


def rings(geom, simplify=0.2):
    geom = geom.simplify(simplify, preserve_topology=True) if simplify else geom
    geoms = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    for poly in geoms:
        if poly.geom_type == "Polygon" and not poly.is_empty and poly.area > 1:
            yield poly


def building_items():
    if not PARQUET.is_file():
        raise SystemExit(f"Manca {PARQUET}; serve EUBUCCO v0.2 ITF6.parquet")
    cx, cz = CONTEXT_CENTER
    corners = [TO_LOCAL.transform(ORIGIN_E + x, ORIGIN_N - z) for x, z in
               ((cx - 3200, cz - 3200), (cx - 3200, cz + 3200),
                (cx + 3200, cz - 3200), (cx + 3200, cz + 3200))]
    left, right = min(x for x, _ in corners) - 30, max(x for x, _ in corners) + 30
    bottom, top = min(y for _, y in corners) - 30, max(y for _, y in corners) + 30
    rows = duckdb.connect().execute(
        """SELECT id, height, floors, height_source, ST_AsWKB(geometry)
           FROM read_parquet(?) WHERE bbox.xmin <= ? AND bbox.xmax >= ?
           AND bbox.ymin <= ? AND bbox.ymax >= ? ORDER BY id""",
        [str(PARQUET), right, left, top, bottom],
    ).fetchall()
    output, shapes, context = [], [], []
    existing_ids = {b["id"].split(":", 1)[0] for b in json.loads((DATA / "buildings.json").read_text())}
    west = json.loads((DATA / "ovest.json").read_text())
    existing_ids.update(b["id"].split(":", 1)[0] for b in west["buildings"])
    replacement_ids = set()
    for folder in (ROOT / "src/places", ROOT / "src/corso"):
        for path in folder.rglob("*.ts"):
            replacement_ids.update(re.findall(r"\b[0-9a-f]{16}-\d+\b", path.read_text()))
    existing_ids.update(replacement_ids)
    for path in (DATA / "context.json", DATA / "ovest.json"):
        legacy = json.loads(path.read_text())
        entries = legacy if path.name == "context.json" else legacy["context"]
        for ring, height in entries:
            if len(ring) < 3:
                continue
            if box(min(x for x, _ in ring), min(z for _, z in ring),
                   max(x for x, _ in ring), max(z for _, z in ring)).intersects(TILE):
                continue
            context.append((ring, height))
    overrides = json.loads(building_data.OVERRIDES.read_text()) if building_data.OVERRIDES.exists() else {}
    omitted_ids = 0
    for ident, height, floors, source, blob in rows:
        if str(ident) in existing_ids:
            omitted_ids += 1
            continue
        edit = overrides.get(str(ident), {})
        if edit.get("exclude"):
            continue
        geom = local_geometry(wkb.loads(bytes(blob)))
        if geom.is_empty or geom.intersects(DETAILS):
            continue
        h = float(edit.get("h", height if height is not None else (float(floors) * 3 if floors else 6)))
        polys = list(rings(geom))
        for part_ix, poly in enumerate(polys):
            if not poly.intersects(TILE):
                if poly.intersects(CONTEXT_AREA):
                    ring = [[int(round(x)), int(round(z))] for x, z in
                            list(poly.simplify(1.0, preserve_topology=True).exterior.coords)[:-1]]
                    context.append((ring, int(round(h))))
                continue
            ring = [[round(x, 2), round(z, 2)] for x, z in list(poly.exterior.coords)[:-1]]
            part_id = str(ident) if len(polys) == 1 else f"{ident}:{part_ix + 1}"
            item = {"id": part_id, "ring": ring, "h": round(h, 1),
                    "source": f"EUBUCCO v0.2:{source or 'height missing; fallback'}"}
            x, z = poly.centroid.coords[0]
            if x < 30 and z < -344 + (30 - x) * 0.566:
                item["modern"] = True
            if poly.interiors:
                item["holes"] = [[[round(x, 2), round(z, 2)] for x, z in list(hole.coords)[:-1]]
                                  for hole in poly.interiors]
            output.append(item)
            shapes.append(poly)
    unique_context = {}
    for ring, h in context:
        points = tuple((int(round(x)), int(round(z))) for x, z in ring)
        if len(points) < 3:
            continue
        reverse = tuple(reversed(points))
        candidates = []
        for seq in (points, reverse):
            start = min(range(len(seq)), key=seq.__getitem__)
            candidates.append(seq[start:] + seq[:start])
        key = min(candidates)
        unique_context[key] = (list(key), int(h))
    context = [[ring, h] for ring, h in unique_context.values()]
    tree = STRtree(shapes)
    for i, (item, poly) in enumerate(zip(output, shapes)):
        coords = np.asarray(poly.exterior.coords)
        party = []
        for j, (a, b) in enumerate(zip(coords, coords[1:])):
            edge = b - a
            length = np.linalg.norm(edge)
            if length < 0.1:
                continue
            outward = np.array([edge[1], -edge[0]]) / length * (1 if poly.exterior.is_ccw else -1)
            probes = [a + edge * t + outward * 0.3 for t in (0.2, 0.5, 0.8)]
            if sum(any(k != i for k in tree.query(Point(p), predicate="within"))
                     for p in probes) >= 2:
                party.append(j)
        if party:
            item["party"] = party
    print(f"EUBUCCO: {len(rows)} candidate, {omitted_ids} ID già modellati o dettagliati esclusi, "
          f"{len(output)} edifici, {len(context)} sagome di contesto")
    return output, context


def path_parts(points, clip=TILE, exclude=None):
    line = LineString(points).intersection(clip)
    if exclude is not None:
        line = line.difference(exclude)
    for part in getattr(line, "geoms", [line]):
        if part.geom_type == "LineString" and part.length > 0.5:
            yield [[round(x, 1), round(z, 1)] for x, z in part.simplify(0.25).coords]


def osm_network():
    elements = download(OSM_LINK.name, QUERY)
    source = OSM_LINK
    roads, rivers, bridges, areas, surface_roads = [], [], [], [], []
    for way in elements:
        tags = way.get("tags", {})
        geom = way.get("geometry")
        if not geom or tags.get("tunnel", "no") != "no" or tags.get("covered") == "yes":
            continue
        points = []
        for node in geom:
            e, n = TO_WGS.transform(node["lon"], node["lat"])
            points.append((e - ORIGIN_E, ORIGIN_N - n))
        name = tags.get("name", "")
        if tags.get("waterway") in ("river", "stream", "canal"):
            width = {"Crati": 19, "Busento": 15, "Campagnano": 8}.get(name, 4)
            exclude = box(-2150, -2150, 2150, 2150) if name in ("Crati", "Busento") and tags["waterway"] == "river" else (
                WEST_NETWORK if name == "Campagnano" else None)
            for path in path_parts(points, TILE.buffer(100), exclude):
                rivers.append({"name": name or "waterway", "p": path, "w": width})
        kind = tags.get("highway") or tags.get("railway")
        if kind and kind not in ("construction", "proposed", "platform", "abandoned", "raceway"):
            width = WIDTHS.get(kind, 5)
            try:
                if "width" in tags:
                    width = max(1, min(18, float(tags["width"].strip(" m"))))
            except ValueError:
                pass
            road = {"w": width, "kind": kind, "id": way["id"],
                    "bridge": tags.get("bridge", "no") != "no", "name": name}
            surface_roads.extend(dict(road, p=path) for path in path_parts(points))
            for path in path_parts(points, TILE, NETWORK_EXCLUDE):
                roads.append(dict(road, p=path))
                if road["bridge"]:
                    bridges.append(roads[-1])
        if points[0] == points[-1] and len(points) > 3:
            category = next((tags[k] for k in ("place", "leisure", "landuse", "natural")
                             if tags.get(k) in {"park", "garden", "forest", "wood", "grass", "meadow",
                                                "scrub", "water", "cemetery", "pitch", "square", "commercial",
                                                "industrial", "retail", "orchard"}), None)
            if tags.get("area") == "yes" and tags.get("highway") in ("pedestrian", "footway"):
                category = "square"
            if category:
                clipped = Polygon(points).intersection(TILE).difference(DETAILS)
                for poly in getattr(clipped, "geoms", [clipped]):
                    if poly.geom_type == "Polygon" and poly.area > 5:
                        areas.append((category, list(poly.exterior.coords)))
    print(f"OSM ({source.name}): {len(roads)} tratti stradali, {len(rivers)} tratti d'acqua, {len(areas)} aree")
    return {"roads": [[r["p"], r["w"]] for r in roads], "rivers": rivers,
            "bridges": bridges, "trees": []}, surface_roads, areas


def texture(items, roads, rivers, areas, dem):
    dem = np.asarray(Image.fromarray(dem.astype(np.float32), "F").resize(
        (WIDTH, HEIGHT), Image.Resampling.BICUBIC), np.float32)
    gy, gx = np.gradient(dem, (Z1 - Z0) / HEIGHT, (X1 - X0) / WIDTH)
    slope = np.clip(np.hypot(gx, gy) * 8, 0, 1)
    elevation = np.clip((dem - 220) / 250, 0, 1)
    color = np.stack((117 - 12 * slope + 11 * elevation,
                      137 - 22 * slope - 11 * elevation,
                      79 - 17 * slope - 5 * elevation), axis=-1)

    def xy(points):
        return [(round((x - X0) * WIDTH / (X1 - X0)), round((z - Z0) * HEIGHT / (Z1 - Z0)))
                for x, z in points]

    density = Image.new("L", (WIDTH, HEIGHT))
    mask = ImageDraw.Draw(density)
    for building in items:
        mask.polygon(xy(building["ring"]), fill=255)
    urban = np.clip(np.asarray(density.filter(ImageFilter.GaussianBlur(14)), np.float32) / 74, 0, 1)
    color += (np.array((160, 153, 135), dtype=np.float32) - color) * urban[..., None]
    image = Image.fromarray(color.astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(image)

    colors = {"wood": (62, 83, 48), "forest": (62, 83, 48), "scrub": (105, 117, 68),
              "park": (103, 133, 71), "garden": (112, 142, 77), "grass": (123, 142, 81),
              "meadow": (124, 144, 84), "water": (76, 102, 111), "pitch": (102, 132, 71),
              "cemetery": (111, 133, 76), "orchard": (101, 125, 68),
              "commercial": (158, 150, 131), "industrial": (158, 150, 131), "retail": (158, 150, 131),
              "square": (193, 180, 157)}
    for category, polygon in areas:
        draw.polygon(xy(polygon), fill=colors.get(category, (115, 137, 79)))
    for building in items:
        draw.polygon(xy(building["ring"]), fill=(177, 168, 151))
    for river in rivers:
        draw.line(xy(river["p"]), fill=(78, 105, 113), width=max(2, round(river["w"] * WIDTH / (X1 - X0))), joint="curve")
    paths = {"path", "steps", "pedestrian", "footway", "cycleway", "track"}
    ordered = sorted(roads, key=lambda r: r["w"])
    for border in (True, False):
        for road in ordered:
            width, kind = road["w"], road["kind"]
            if border:
                width += 1.4 if kind in paths else 3.2
                tint = (192, 182, 162)
            elif kind in paths:
                tint = (187, 176, 150)
            elif kind in {"rail", "narrow_gauge"}:
                tint = (122, 105, 87)
            else:
                tint = (106, 105, 102) if width >= 6 else (131, 126, 118)
            draw.line(xy(road["p"]), fill=tint, width=max(1, round(width * WIDTH / (X1 - X0))), joint="curve")
    for road in ordered:
        if road["w"] < 7 or road["kind"] in paths or road["bridge"]:
            continue
        line = LineString(road["p"])
        for d in np.arange(4, line.length - 5, 8):
            draw.line(xy([line.interpolate(s).coords[0] for s in (d, d + 2.8)]), fill=(155, 150, 138))
    image.save(DATA / "collegamento.webp", quality=79, method=5)


def tree_items(items, roads, rivers, areas, dem):
    rng = np.random.default_rng(34922587)
    exclude = unary_union((OLD_TOWN_TILE, CORSO_TILE, WEST_NETWORK))
    structure = unary_union([Polygon(b["ring"]) for b in items])
    green_types = {"wood", "forest", "scrub", "park", "garden", "grass", "meadow", "orchard", "cemetery"}
    green_layers = {}
    for kind, points in areas:
        if kind in green_types:
            green_layers.setdefault(kind, []).append(Polygon(points))
    green_layers = {kind: unary_union(polygons) for kind, polygons in green_layers.items()}
    hard = [structure.buffer(3)]
    hard.extend(LineString(road["p"]).buffer(road["w"] / 2 + 3, cap_style="round") for road in roads)
    hard.extend(LineString(river["p"]).buffer(river["w"] / 2 + 2, cap_style="round") for river in rivers)
    hard.extend(Polygon(points) for kind, points in areas
                if kind in {"square", "pitch", "commercial", "industrial", "retail", "water"})
    blocked = unary_union(hard)
    # Sampling the native 5 m grid keeps the slope decision aligned with the ground.
    dz, dx = np.gradient(dem.astype(np.float32), STEP, STEP)
    slope = np.degrees(np.arctan(np.hypot(dx, dz)))
    out = []
    axis_x = np.arange(X0 + 8, X1 - 8, 11)
    axis_z = np.arange(Z0 + 8, Z1 - 8, 11)
    for z0 in axis_z:
        for x0 in axis_x:
            x, z = x0 + rng.uniform(-3.2, 3.2), z0 + rng.uniform(-3.2, 3.2)
            point = Point(x, z)
            if exclude.contains(point) or blocked.contains(point):
                continue
            col = min(max(round((x - X0) / STEP), 0), dem.shape[1] - 1)
            row = min(max(round((z - Z0) / STEP), 0), dem.shape[0] - 1)
            local_slope = slope[row, col]
            cover = max(({"wood": .82, "forest": .82, "park": .48, "garden": .3,
                          "orchard": .55, "meadow": .12, "grass": .12,
                          "cemetery": .23, "scrub": .18}.get(kind, 0)
                         for kind, polygon in green_layers.items() if polygon.contains(point)), default=0)
            probability = max(cover, .11 if local_slope > 14 else .035 if local_slope > 8 else .012)
            if rng.random() >= probability:
                continue
            kind = int(rng.choice([0, 1, 2, 3, 6], p=[.58, .08, .14, .12, .08]))
            height_dm = int(rng.integers(16, 30) if kind == 6 else rng.integers(65, 145))
            out.append([round(x, 1), round(z, 1), kind * 1000 + height_dm])
    print(f"Vegetazione: {len(out)} alberi e arbusti, fuori dai tile dettagliati")
    return out


def main():
    DATA.mkdir(parents=True, exist_ok=True)
    dem = make_grid(get_source(), (X0, Z0, X1, Z1), STEP, DATA / "collegamento.bin")
    items, context = building_items()
    network, roads, areas = osm_network()
    rivers = [*network["rivers"], *json.loads((DATA / "network.json").read_text())["rivers"]]
    network["trees"] = tree_items(items, roads, rivers, areas, dem)
    texture(items, roads, rivers, areas, dem)
    out = {"buildings": items, "context": context, "network": network}
    (DATA / "collegamento.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"Scritti collegamento.bin {dem.shape[1]}×{dem.shape[0]} a {STEP} m, collegamento.json e collegamento.webp")


if __name__ == "__main__":
    main()
