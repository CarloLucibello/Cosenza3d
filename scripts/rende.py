#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["city3d-tools", "certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.1"]
# [tool.uv.sources]
# city3d-tools = { path = "../tools", editable = true }
# ///
"""Dati della zona di Rende, da Commenda a Villaggio Europa: continua la zona nord di scripts/nord.py."""

import json

import shapely
from shapely.geometry import Polygon

import collegamento as link
from zone import DATA, OLD_CENTER, Zone, write

QUERY = """[out:json][timeout:180][bbox:39.3255,16.222,39.3585,16.267];
(way[highway];way[waterway];way[landuse];way[natural~"^(water|wood|scrub|grassland)$"];way[leisure];way[railway];
way[amenity];way[place=square];way[building];node[amenity];node[shop];node[place];node[railway];node[leisure];);out geom;"""

NORTH = shapely.box(*link.NORTH.bounds)
EARLIER = (("collegamento", OLD_CENTER), ("nord", (-750, -3530)), ("est", (950, -300)))
RENDE = Zone(
    sheet=link.RENDE, flight=shapely.box(-2400, -6700, 100, -4300), center=(-1150, -5500), query=QUERY, trees=6000,
    backgrounds=(), listed=EARLIER, neighbours=("nord",), drawn=NORTH, taken=NORTH,
    measured=True, window=(-2900, -7260, 550, -3860), expressways=("SS107",))


def trim():
    """Drop from the backgrounds of the earlier districts the buildings that now have a house on this sheet."""
    tile = shapely.box(*link.RENDE.bounds)
    for name, _ in EARLIER:
        path = DATA / f"{name}.json"
        data = json.loads(path.read_text())
        kept = [item for item in data["context"] if len(item[0]) < 3 or not Polygon(item[0]).envelope.intersects(tile)]
        if len(kept) < len(data["context"]):
            print(f"{name}.json: {len(data['context']) - len(kept)} edifici di sfondo in meno")
            data["context"] = kept
            path.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n")


if __name__ == "__main__":
    trim()
    write(RENDE)
