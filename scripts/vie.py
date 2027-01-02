# /// script
# requires-python = ">=3.11"
# dependencies = ["pyproj>=3.7,<4", "shapely>=2.1,<3", "pillow>=11", "numpy>=2", "scipy>=1.14", "rasterio>=1.4",
#                 "certifi>=2025.1", "duckdb>=1.2"]
# ///
"""Named streets of the explorable area, for the photo requests."""
from collections import defaultdict
import json

import shapely
from shapely.geometry import LineString, Point
from shapely.ops import linemerge, substring

from coordinate import ORIGIN_E, ORIGIN_N
from streets import DATA, ROOT, download, project

QUERY = """[out:json][timeout:120][bbox:39.265,16.215,39.36,16.30];
(way[highway][name][highway!~"^(motorway|trunk|motorway_link|trunk_link|construction|proposed)$"];
way[place=square][name];relation[place=square][name];);out geom;"""
# Named ways without buildings of their own.
NOT_STREETS = ("Area di servizio", "Ingresso ", "Pista ciclabile", "Rotatoria ", "Tamoil", "Tunnel ")
# The four rectangles of `city` in src/areas.ts.
CITY = shapely.union_all([shapely.box(*b) for b in (
    (-3120, -2760, 500, 500), (-2000, -4300, 500, -2760), (-2400, -6700, 100, -4300), (500, -1100, 1400, 500))])
# Names to change, by the name in OpenStreetMap. "targa" as the reason: read on the street sign, no longer in doubt.
CORRECTIONS = json.loads((ROOT / "scripts/vie_correzioni.json").read_text())
# Streets of the official register without a name in OpenStreetMap, by name. "osm": ids of its unnamed ways, whole or
# [id, from, to] for the part between two points. "tratti": lines traced on the orthophoto. Points are local metres.
ADDITIONS = json.loads((ROOT / "scripts/vie_aggiunte.json").read_text())


def trace(way):
    points = [project.transform(p["lon"], p["lat"]) for p in way["geometry"]]
    return LineString([(e - ORIGIN_E, ORIGIN_N - n) for e, n in points])


def additions():
    """The lines of each added street."""
    wanted = {name: [w if isinstance(w, list) else [w] for w in a.get("osm", [])] for name, a in ADDITIONS.items()}
    ids = sorted({i for ways in wanted.values() for i, *_ in ways})
    ways = {w["id"]: w for w in download("vie-aggiunte.json", f"[out:json];way(id:{','.join(map(str, ids))});out geom;")}
    if gone := [i for i in ids if i not in ways]:
        raise SystemExit(f"Strade assenti da .cache/osm/vie-aggiunte.json: {gone}. Cancella il file e riprova: "
                         "se mancano ancora, OpenStreetMap le ha tolte e vanno cambiate in scripts/vie_aggiunte.json.")
    for i in ids:
        if name := ways[i]["tags"].get("name"):
            print(f"la strada {i} ora ha un nome in OpenStreetMap ({name}): toglila da scripts/vie_aggiunte.json")
    for name, parts in wanted.items():
        lines = [LineString(t) for t in ADDITIONS[name].get("tratti", [])]
        for i, *ends in parts:
            line = trace(ways[i])
            if ends:
                if max(line.distance(Point(e)) for e in ends) > 5:
                    raise SystemExit(f"{name}: la strada {i} non passa più dai punti {ends}")
                line = substring(line, *sorted(line.project(Point(e)) for e in ends))
            lines.append(line)
        yield name, lines


def main():
    streets, unused = defaultdict(list), set(CORRECTIONS)
    for way in download("vie.json", QUERY):
        name = " ".join(way["tags"]["name"].split())
        if name.startswith(NOT_STREETS):
            continue
        unused.discard(name)
        name = CORRECTIONS.get(name, {"nome": name})["nome"]
        for part in way.get("members", [way]):
            if part.get("role") == "inner" or "geometry" not in part:
                continue
            streets[name].append(trace(part))
    for name, lines in additions():
        streets[name] += lines
    out = []
    for name, lines in sorted(streets.items()):
        inside = [line.intersection(CITY) for line in lines]
        lines = [g for line in inside for g in getattr(line, "geoms", [line]) if g.length > 1]
        if not lines:
            continue
        merged = linemerge(lines).simplify(1)
        parts = [[[round(x, 1), round(z, 1)] for x, z in g.coords] for g in getattr(merged, "geoms", [merged])]
        out.append({"nome": name, "tratti": sorted(parts)})
    (DATA / "vie.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(len(out), "vie", (DATA / "vie.json").stat().st_size, "byte")
    if unused:
        print("correzioni senza più riscontro in OpenStreetMap:", ", ".join(sorted(unused)))


if __name__ == "__main__":
    main()
