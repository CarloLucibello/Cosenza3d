#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["city3d-tools", "certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.1"]
# [tool.uv.sources]
# city3d-tools = { path = "../tools", editable = true }
# ///
"""Dati della zona est, Casali, Serra Sottana e il cimitero: continua la fascia intermedia di scripts/collegamento.py."""

import shapely

import collegamento as link
from zone import OLD_CENTER, Zone, write

QUERY = """[out:json][timeout:120][bbox:39.2804,16.2616,39.3021,16.2787];
(way[highway];way[waterway];way[landuse];way[natural~"^(water|wood|scrub|grassland)$"];way[leisure];way[railway];
way[amenity];way[place=square];way[building];node[amenity];node[shop];node[place];node[railway];node[leisure];);out geom;"""

EAST = Zone(
    sheet=link.EAST, flight=shapely.box(500, -1100, 1400, 500), center=(950, -300), query=QUERY, trees=6000,
    backgrounds=(OLD_CENTER, (-750, -3530)), neighbours=("collegamento",), drawn=link.TILE.union(link.CENTER_NETWORK),
    measured=True, expressways=("SS107",),
    paved=(((802, 281), (905, 281), (930, 304), (906, 308), (858, 358), (848, 372), (806, 352), (786, 318), (802, 281)),
           ((1284, -560), (1300, -547), (1322, -508), (1322, -498), (1300, -503), (1262, -500), (1258, -510), (1268, -526), (1284, -560))))

if __name__ == "__main__":
    write(EAST)
