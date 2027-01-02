# /// script
# requires-python = ">=3.11"
# dependencies = ["city3d-tools", "certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.1"]
# [tool.uv.sources]
# city3d-tools = { path = "../tools", editable = true }
# ///
"""Small synthetic cases for the roof splits and the LiDAR comparison."""

import csv
import io
import subprocess
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

import numpy as np
from shapely import box, union_all

import buildings
import volumi


class Volumes(unittest.TestCase):
    def test_lidar_from_project_root(self):
        subprocess.run([sys.executable, "-c", "from scripts import lidar; assert callable(lidar.grid)"],
                       cwd=Path(__file__).resolve().parents[1], check=True)

    def test_additions(self):
        first, next_sheet = box(0, 0, 10, 10), box(8, 0, 18, 10)
        edit = dict(add=True, new=True, h=19.95, flat=False, ring=[[7, 1], [11, 1], [11, 9], [7, 9]])
        changes = {"house": edit, "gone": dict(edit, exclude=True)}
        jobs = list(buildings.additions(changes, first))
        self.assertEqual(list(buildings.additions(changes, next_sheet, first)), [])
        with patch.object(buildings, "measure", return_value=[[(box(7, 1, 9, 2), {"h": 3.})]]):
            house, = buildings.assemble(jobs, first.bounds, set(), np.zeros((2, 2)))
        self.assertEqual(house["id"], "house")
        for field in ("h", "flat", "ring"):
            self.assertEqual(house[field], edit[field])

    def test_splits(self):
        footprint = box(0, 0, 10, 10)
        cuts = [[[-1, 4], [11, 4]], [[2, 6], [4, 6], [4, 8], [2, 8], [2, 6]]]
        blocks = buildings.roof_blocks(footprint, cuts)
        self.assertEqual(sorted(p.area for p in blocks), [4, 40, 56])
        self.assertTrue(union_all(blocks).equals(footprint))
        for x in (0, .1):
            with self.assertRaises(ValueError):
                buildings.roof_blocks(footprint, [[[x, -1], [x, 11]]])

    def test_planes(self):
        ring = [[10, 20], [14, 20], [14, 24], [10, 24]]
        parts = [dict(ring=ring, roof=[[1, 0, 110], [-1, 0, 114]]), dict(ring=ring, roof=[[0, 0, 109]])]
        z, x = np.mgrid[21:24, 11:14]
        np.testing.assert_array_equal(volumi.roofs(parts, x, z)[1], [111, 112, 111])

    def test_courtyard(self):
        bounds = (0, 0, 6, 6)
        ground = np.full((7, 7), 100.)
        surface = ground + 10
        surface[3, 3] = 100
        house = dict(ring=[[.5, .5], [5.5, .5], [5.5, 5.5], [.5, 5.5]], roof=[[0, 0, 110]])
        opened = dict(house, holes=[[[2.5, 2.5], [3.5, 2.5], [3.5, 3.5], [2.5, 3.5]]])
        snapshots = [(bounds, ground, {"a": [part]}) for part in (opened, house)]
        output = io.StringIO()
        with patch.object(volumi, "load", side_effect=snapshots), redirect_stdout(output):
            with patch.object(volumi.lidar, "grid", side_effect=[surface, ground]):
                volumi.compare("dopo", "prima")
        row, = csv.DictReader(output.getvalue().splitlines())
        self.assertEqual(int(row["area_m2"]), 25)
        self.assertEqual(float(row["lidar_m3"]), 240)
        self.assertEqual(float(row["gioco_m3"]), 240)
        self.assertEqual(float(row["prima_gioco_m3"]), 250)


if __name__ == "__main__":
    unittest.main()
