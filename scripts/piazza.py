# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2.0", "pyproj>=3.7", "rasterio>=1.4", "scipy>=1.14", "shapely>=2.0"]
# ///
"""Ground of Piazza Duomo every metre, written to src/duomo/rilievo.ts. The terrain of the game has a point every 5 m.

uv run --script scripts/piazza.py

Next to the houses the LiDAR ground climbs towards the hill behind them, and the wall above the lane to the north is a slope
three metres wide. Both flights of steps are slopes too: the game builds them. So only the open cells of the square count, and
the rest continues them. Heights are centimetres above BASE.
"""

from pathlib import Path

import numpy as np
from affine import Affine
from rasterio.features import rasterize
from scipy.ndimage import distance_transform_edt, gaussian_filter
from shapely.geometry import LineString, Polygon

from lidar import grid

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/duomo/rilievo.ts"
WEST, NORTH, EAST, SOUTH = 58, 4, 122, 90
BASE = 240
DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_"

# Fronts of the houses around the square, then the wall with the railing above the lane.
SQUARE = [[64.6, 4], [63.9, 11], [62.4, 21.6], [64.4, 23.6], [68.04, 37.46], [69.35, 37.7], [70.79, 53], [80.05, 56.45], [89.85, 62.9], [94.9, 71.2], [110.1, 81.35], [122, 89.5],
          [122, 79.6], [98.4, 64.3], [111.2, 44.7], [113, 42.2], [115.5, 37.7], [117.3, 27.9], [104.8, 26.4], [104.3, 30.8], [95, 30.2],
          [86.8, 29.4], [87.03, 23.22], [70.45, 29.14], [68.7, 21], [68.4, 4]]
LANE = [[86.8, 22.4], [86.8, 29.4], [95, 30.2], [104.3, 30.8], [104.8, 26.4], [117.3, 27.9], [122, 28.5], [122, 14], [87, 14]]

# Upper flight with its landing, then the lower one between its first and last riser, as in src/duomo/piazza.ts:
# metres to the left of the portal and out of the facade.
FRONT, SIDE = (104.887, 54.308), (.6014, -.799)
STAIRS = [[-11.8, -4], [10.4, -4], [10.4, 10.2], [-11.8, 10.2]]
STEPS = [[10.3, 15.2], [4.3, 23.9], [.3, 28.2], [-4.1, 29.7], [-5.6, 27.2], [-8.2, 19.4], [-8.9, 12.1],
         [-10.7, 12.3], [-10.1, 19.8], [-7.4, 28], [-4.45, 33], [1.4, 31], [6.4, 25.6], [12.3, 16.7]]


def world(ring):
    (x, z), (c, s) = FRONT, SIDE
    return [[x + c * a + s * d, z + s * a - c * d] for a, d in ring]


def fill(heights, trusted):
    """The nearest trusted heights, blurred where they were missing."""
    index = distance_transform_edt(~trusted, return_distances=False, return_indices=True)
    out = heights[tuple(index)]
    for _ in range(60):
        out = np.where(trusted, heights, gaussian_filter(out, 1))
    return out


def main():
    dtm = grid("dtm", (WEST, NORTH, EAST, SOUTH), 1).astype(float)
    place = Affine(1, 0, WEST - .5, 0, 1, NORTH - .5)

    def cells(ring, margin):
        return rasterize([Polygon(ring).buffer(margin)], dtm.shape, transform=place).astype(bool)

    wall = rasterize([LineString(LANE[1:6]).buffer(1.6)], dtm.shape, transform=place).astype(bool)
    built = cells(world(STAIRS), .5) | cells(world(STEPS), .6)
    square = fill(dtm, cells(SQUARE, -1.6) & ~wall & ~built)
    square = gaussian_filter(square, .7)
    lane = fill(dtm, cells(LANE, -1.2) & ~wall)
    # The lane reaches the foot of the wall: src/duomo/square.ts builds the edge of the square behind it.
    # At its mouth, to the west, the two are level.
    east = np.arange(WEST, EAST + 1)[None, :] > 88
    beyond = cells(LANE, -.2) | cells(LANE, 1.7) & east
    heights = np.where(beyond, lane, square)
    codes = np.round((heights - BASE) * 100).astype(int)
    assert codes.min() >= 0 and codes.max() < 64 ** 2, (codes.min(), codes.max())
    rows = ["".join(DIGITS[v // 64] + DIGITS[v % 64] for v in row) for row in codes]
    OUT.write_text("// Written by scripts/piazza.py from the LiDAR of the Ministry (DTM, 1 m). Two digits for each height, in centimetres above `base`.\n"
                   f"export const rilievo = {{ x: {WEST}, z: {NORTH}, cols: {len(codes[0])}, rows: {len(codes)}, base: {BASE}, digits: '{DIGITS}' }}\n"
                   "export const heights = [\n" + "".join(f"  '{r}',\n" for r in rows) + "]\n")
    print(f"{OUT.relative_to(ROOT)}: {codes.shape}, {heights.min():.2f}–{heights.max():.2f} m")
    return heights, dtm


if __name__ == "__main__":
    main()
