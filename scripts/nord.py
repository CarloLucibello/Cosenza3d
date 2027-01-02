#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["city3d-tools", "certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.1"]
# [tool.uv.sources]
# city3d-tools = { path = "../tools", editable = true }
# ///
"""Dati della zona nord, da Torre Alta a Vaglio Lise: continua la fascia intermedia di scripts/collegamento.py."""

import shapely

import collegamento as link
from zone import Zone, write

QUERY = """[out:json][timeout:120][bbox:39.3113,16.231,39.3329,16.2697];
(way[highway];way[waterway];way[landuse];way[natural~"^(water|wood|scrub|grassland)$"];way[leisure];way[railway];
way[amenity];way[place=square];way[building];node[amenity];node[shop];node[place];node[railway];node[leisure];);out geom;"""

NORTH = Zone(
    sheet=link.NORTH, flight=shapely.box(-2000, -4300, 500, -2760), center=(-750, -3530), query=QUERY, trees=6000,
    decks=frozenset({120713709, 120713715, 1324120986, 1324120987}))  # src/places/nord/vaglio-lise-piazzale.ts

if __name__ == "__main__":
    write(NORTH)
