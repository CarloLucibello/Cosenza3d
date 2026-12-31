#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["duckdb>=1.2", "numpy>=2", "pyproj>=3.7", "shapely>=2.1"]
# ///
"""Le luci dei paesi attorno alla città: un campione delle case di EUBUCCO fuori dall'area di gioco.

Scrive public/data/luci-valle.json: coppie di x e z in metri, una dopo l'altra, da nord a sud."""

import json
from hashlib import sha256
from pathlib import Path

import shapely

from footprints import footprints

VALLEY = (-5940, -10440, 5940, 5940)  # the ground at 30 m, short of its edge
# The areas of src/areas.ts: inside, the lamps follow the streets.
CITY = shapely.union_all([shapely.box(*b) for b in (
    (-3120, -2760, 500, 500), (-2000, -4300, 500, -2760), (-2400, -6700, 100, -4300), (500, -1100, 1400, 500))])
SHARE = 0.3  # about a lamp every three houses
OUT = Path(__file__).resolve().parents[1] / "public/data/luci-valle.json"


def chosen(name):
    return int(sha256(name.encode()).hexdigest()[:8], 16) / 2**32 < SHARE


if __name__ == "__main__":
    around = shapely.box(*VALLEY).difference(CITY)
    points = sorted({(round(c.y), round(c.x)) for name, shape in footprints(VALLEY) if chosen(name) and around.contains(c := shape.centroid)})
    OUT.write_text(json.dumps([v for z, x in points for v in (x, z)], separators=(",", ":")) + "\n")
    print(len(points), "luci,", round(OUT.stat().st_size / 1000), "kB")
