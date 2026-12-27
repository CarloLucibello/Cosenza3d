# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7",
#                 "pyshp>=2.3", "rasterio>=1.4", "scipy>=1.14", "shapely>=2.1"]
# ///
"""Small synthetic cases for the offline generator. No geographic downloads."""

import unittest
from unittest.mock import patch

import numpy as np

import profili
from colori import Sheet


class Profiles(unittest.TestCase):
    def test_quota(self):
        periods = (1, 0, 0, 0, 2, 0, 0, 0, 1)
        self.assertEqual(profili.quotas(periods, 6), [2, 0, 0, 0, 3, 0, 0, 0, 1])
        block = dict(height=24, area=640, flat=True, compact=.9, historic=False)
        old = dict(height=8, area=85, flat=False, compact=.4, historic=True)
        houses = [block, old, dict(era=12), dict(era=16)]
        profili.assign_periods(houses, periods)
        self.assertEqual([h["era"] for h in houses], [12, 8, 12, 16])
        # A known recent building takes precedence even if absent at the census.
        block.pop("era")
        profili.assign_periods([dict(era=16), block], (0, 0, 0, 0, 2, 0, 0, 0, 0))
        self.assertEqual(block["era"], 12)

    def test_parts(self):
        def part(key, measured=True):
            b = dict(id=key, ring=[[0, 0], [10, 0], [10, 8], [0, 8]], h=14, look=0, source="estimated")
            if measured:
                b.update(source="LiDAR", roof=[[0, .75, 212], [0, -.75, 218]])
            return b

        houses = [part("a:1"), part("a:2"), part("b", False), part("c")]
        counts = (1, 0, 0, 0, 0, 0, 0, 0, 1)
        census = {k: (123, counts, (0, 1, 0, 0)) for k in "abc"}
        readings = {k: ("residential", "gov-italy-calabria", None, 22) for k in "ac"}
        edits = {"b": {"note": "Test", "use": "residential", "wall": "#ffbb99", "origin": {"wall": "misurato"}},
                 "c": {"note": "Test", "use": "public", "era": 10}}
        with patch.object(profili, "attributes", return_value=readings), patch.object(profili, "sections", return_value=census):
            profili.generate(houses, {"a:1": ("#a19988", True)}, edits)
        a, wing, later, public = [b["profile"] for b in houses]
        self.assertEqual([a["era"], wing["era"], later["era"], public["era"]], [8, 8, 16, 10])
        self.assertEqual((a["floors"], a["origin"]["floors"]), (3, "dedotto"))
        self.assertEqual(a["wall"], wing["wall"])
        self.assertEqual((a["origin"]["cover"], wing["origin"]["cover"]), ("misurato", "stimato"))
        self.assertEqual((later["wall"], later["origin"]["wall"]), ("#ffbb99", "misurato"))
        self.assertEqual(public["use"], "public")
        for edit in [{"floors": -1}, {"era": 18}, {"wall": "beige"}, {"origin": {"era": "misurato"}}]:
            with self.assertRaises(ValueError):
                profili.validate({"a": {"note": "Test", **edit}}, {"a"})

    def test_roof(self):
        sheet = Sheet.__new__(Sheet)
        sheet.west = sheet.north = 0
        roof = {"ring": [[4, 4], [12, 4], [12, 12], [4, 12]]}
        sheet.image = np.full((40, 40, 3), .02)
        sheet.image[12:29, 12:29] = [.4, .3, .2]
        sheet.image[12:23, 12:29] = [.12, .09, .08]
        np.testing.assert_allclose(sheet.read(roof, [0, 0]), [.4, .3, .2])
        self.assertIsNone(sheet.read(roof, [float("nan"), 0]))
        self.assertIsNone(sheet.read({"ring": [[4, 4], [12, 4], [12, 4.3], [4, 4.3]]}, [0, 0]))


if __name__ == "__main__":
    unittest.main()
