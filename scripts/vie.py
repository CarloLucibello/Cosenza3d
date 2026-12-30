# /// script
# requires-python = ">=3.11"
# dependencies = ["pyproj>=3.7,<4", "shapely>=2.1,<3", "pillow>=11", "numpy>=2", "scipy>=1.14", "rasterio>=1.4",
#                 "certifi>=2025.1", "duckdb>=1.2"]
# ///
"""Named streets of the explorable area, for the photo requests."""
from collections import defaultdict
import json

import shapely
from shapely.geometry import LineString
from shapely.ops import linemerge

from streets import DATA, download, project

QUERY = """[out:json][timeout:120][bbox:39.265,16.215,39.36,16.30];
way[highway][name][highway!~"^(motorway|trunk|motorway_link|trunk_link|construction|proposed)$"];out geom;"""
# Named ways without buildings of their own.
NOT_STREETS = ("Area di servizio", "Ingresso ", "Pista ciclabile", "Rotatoria ", "Tamoil", "Tunnel ")
# The four rectangles of `city` in src/areas.ts.
CITY = shapely.union_all([shapely.box(*b) for b in (
    (-3120, -2760, 500, 500), (-2000, -4300, 500, -2760), (-2400, -6700, 100, -4300), (500, -1100, 1400, 500))])


def main():
    streets = defaultdict(list)
    for way in download("vie.json", QUERY):
        if way["tags"]["name"].startswith(NOT_STREETS):
            continue
        points = [project.transform(p["lon"], p["lat"]) for p in way["geometry"]]
        line = LineString([(e - 608550, 4349660 - n) for e, n in points]).intersection(CITY)
        streets[" ".join(way["tags"]["name"].split())] += [g for g in getattr(line, "geoms", [line]) if g.length > 1]
    out = []
    for name, lines in sorted(streets.items()):
        if not lines:
            continue
        merged = linemerge(lines).simplify(1)
        parts = [[[round(x, 1), round(z, 1)] for x, z in g.coords] for g in getattr(merged, "geoms", [merged])]
        out.append({"nome": name, "tratti": sorted(parts)})
    (DATA / "vie.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(len(out), "vie", (DATA / "vie.json").stat().st_size, "byte")


if __name__ == "__main__":
    main()
