import unittest

import numpy as np
from shapely import box

from city3d_tools import roofs


class Roofs(unittest.TestCase):
    def test_pitched_roof_in_local_coordinates(self):
        footprint = box(100, 50, 116, 62)

        def sample(x, z):
            height = 17 - .3 * abs(x - 108)
            return 100 + height, height

        (part, planes, error, above), = roofs.houses(footprint, sample)
        self.assertTrue(part.equals(footprint))
        self.assertLess(error, .01)
        self.assertTrue(14 < above < 17)
        points = np.array([[100, 56, 1], [108, 56, 1], [116, 56, 1]])
        np.testing.assert_allclose(roofs.lowest(planes, points), [114.6, 117, 114.6], atol=.01)

    def test_cuts_are_local_to_each_call(self):
        footprint = box(0, 0, 30, 10)

        def sample(x, z):
            height = np.where(abs(x - 15) < 4, 7., 20.)
            return 100 + height, height

        parts = roofs.houses(footprint, sample, cut_cost=250, pairs=True)
        self.assertEqual(sorted(p[3] for p in parts), [7, 20, 20])
        self.assertEqual(len(roofs.houses(footprint, sample, cut_cost=250)), 1)
        self.assertEqual(len(roofs.houses(footprint, sample)), 3)

    def test_no_survey(self):
        def missing(x, z):
            return np.full_like(x, np.nan), np.full_like(z, np.nan)

        self.assertEqual(roofs.houses(box(0, 0, 10, 10), missing), [])


if __name__ == "__main__":
    unittest.main()
