"""Split building footprints into houses and fit a roof to each one, from LiDAR heights.

A roof is the lowest of one to four planes `a·x + b·z + c`. A block is cut where
separate roofs explain the heights better than a single one, by the Bayesian information criterion.
"""

from __future__ import annotations

from itertools import combinations

import numpy as np
import shapely
import shapely.affinity
from shapely.geometry import LineString
from shapely.ops import split

NOISE = 0.15  # metres, on a flat roof
OUTLIER = 1.2  # chimneys, dormers and parapets weigh at most this much
WEIGHT = 1.3  # cost of a parameter: higher values give fewer, simpler roofs
SMALLEST, NARROWEST = 20, 3.2  # m², m
STEEPEST = 0.65


class Roof:
    def __init__(self, planes, score, error):
        self.planes, self.score, self.error = planes, score, error


def lowest(planes, points):
    return (points @ planes.T).min(axis=1)


def axes(poly):
    """Main directions of the outline: up to two orthogonal frames, by total length of the sides."""
    sides = np.diff(np.array(poly.exterior.coords), axis=0)
    lengths = np.linalg.norm(sides, axis=1)
    sides, lengths = sides[lengths > .8], lengths[lengths > .8]
    if not len(sides):
        return [0.0]
    angles = np.arctan2(sides[:, 1], sides[:, 0]) % (np.pi / 2)
    found = []
    for _ in range(2):
        gap = np.abs(angles[:, None] - angles[None])
        close = np.minimum(gap, np.pi / 2 - gap) < .14
        votes = close @ lengths
        best = votes.argmax()
        if found and votes[best] < .22 * lengths.sum():
            break
        mean = np.angle(np.sum(lengths[close[best]] * np.exp(4j * angles[close[best]]))) / 4
        found.append(mean % (np.pi / 2))
        lengths = np.where(close[best], 0, lengths)
        if lengths.sum() < 1:
            break
    return found


def refine(planes, points, heights, least):
    """Alternate between giving each cell to the lowest plane and refitting the planes."""
    for _ in range(7):
        values = points @ planes.T
        owner = values.argmin(axis=1)
        kept = []
        for j in range(len(planes)):
            mine = owner == j
            if mine.sum() < least:
                continue
            p, h = points[mine], heights[mine]
            weight = 1 / (1 + ((h - values[mine, j]) / .4) ** 2)
            lhs = (p * weight[:, None]).T @ p + np.diag([.5, .5, 1e-6])
            plane = np.linalg.solve(lhs, (p * weight[:, None]).T @ h + np.array([.5, .5, 1e-6]) * planes[j])
            slope = np.hypot(*plane[:2])
            if slope > STEEPEST:
                plane[:2] *= STEEPEST / slope
                plane[2] = np.median(h - p[:, :2] @ plane[:2])
            kept.append(plane)
        if not kept:
            return None
        planes = np.array(kept)
    return planes


def square_up(planes, points, heights, angles):
    """Turn slopes that nearly follow a side of the building until they do: eaves and ridges become level."""
    owner = (points @ planes.T).argmin(axis=1)
    result = planes.copy()
    for j, (a, b, _) in enumerate(planes):
        slope, mine = np.hypot(a, b), owner == j
        if slope < .05 or mine.sum() < 6:
            continue
        turns = (np.arctan2(b, a) - np.array(angles) + np.pi / 4) % (np.pi / 2) - np.pi / 4
        turn = turns[np.abs(turns).argmin()]
        if abs(turn) > min(.5, .16 + .03 / slope):
            continue
        axis = np.array([np.cos(np.arctan2(b, a) - turn), np.sin(np.arctan2(b, a) - turn)])
        along, h = points[mine, :2] @ axis, heights[mine]
        weight = 1 / (1 + ((h - points[mine] @ planes[j]) / .4) ** 2)
        middle, level = np.average(along, weights=weight), np.average(h, weights=weight)
        spread = np.sum(weight * (along - middle) ** 2) + .5
        steep = np.clip((np.sum(weight * (along - middle) * (h - level)) + .5 * slope) / spread, .02, STEEPEST)
        result[j] = [*(axis * steep), level - steep * middle]
    return result


def fit(points, heights, area, angles):
    """Best roof for some cells. `points` are x, z, 1 relative to the centre of the block."""
    n = max(4.0, area)
    middle = np.median(heights)
    options = [(np.array([[0, 0, middle]]), 1)]
    least = max(6, .07 * len(points))
    slanted = refine(options[0][0], points, heights, 6)
    if slanted is not None:
        options.append((slanted, 3))
    for angle in angles:
        u, v = np.array([np.cos(angle), np.sin(angle)]), np.array([-np.sin(angle), np.cos(angle)])
        pairs = []
        for axis in (u, v):
            along = points[:, :2] @ axis
            low, high = np.percentile(along, [2, 98])
            top = np.percentile(heights, 90)
            pairs.append([[*(axis * s * .3), top - s * .3 * (low + high) / 2] for s in (1, -1)])
        for start in (pairs[0], pairs[1], pairs[0] + pairs[1]):
            planes = refine(np.array(start), points, heights, least)
            if planes is not None and len(planes) > 1:
                options.append((planes, 3 * len(planes)))
    best = None
    options += [(square_up(planes, points, heights, angles), 2 * len(planes)) for planes, _ in options[1:]]
    for planes, parameters in options:
        rest = np.minimum(np.abs(heights - lowest(planes, points)), OUTLIER)
        error = float(np.mean(rest ** 2))
        score = n * np.log(error + NOISE ** 2) + WEIGHT * parameters * np.log(n + 1)
        if best is None or score < best.score:
            best = Roof(planes, score, error ** .5)
    return best


def promising(points, heights, angles, count=9):
    """Cuts that leave two well fitted planes, found with running sums along each direction."""
    x, z = points[:, 0], points[:, 1]
    h = heights - heights.mean()
    terms = np.stack([x * x, x * z, x, z * z, z, np.ones_like(x), x * h, z * h, h, h * h], axis=1)

    def leftover(sums):
        a = np.empty((len(sums), 3, 3))
        a[:, 0, 0], a[:, 0, 1], a[:, 0, 2] = sums[:, 0], sums[:, 1], sums[:, 2]
        a[:, 1, 0], a[:, 1, 1], a[:, 1, 2] = sums[:, 1], sums[:, 3], sums[:, 4]
        a[:, 2, 0], a[:, 2, 1], a[:, 2, 2] = sums[:, 2], sums[:, 4], sums[:, 5]
        b = sums[:, 6:9, None]
        a += np.eye(3) * 1e-3
        return sums[:, 9] - (b * np.linalg.solve(a, b)).sum(axis=(1, 2))

    result = []
    for angle in angles:
        for turn in (0, np.pi / 2):
            normal = np.array([np.cos(angle + turn), np.sin(angle + turn)])
            along = points[:, :2] @ normal
            order = np.argsort(along)
            running = np.cumsum(terms[order], axis=0)
            places = np.arange(along.min() + 2.5, along.max() - 2.5, .5)
            if not len(places):
                continue
            at = np.searchsorted(along[order], places).clip(1, len(along) - 1) - 1
            loss = leftover(running[at]) + leftover(running[-1] - running[at])
            for _ in range(5):
                k = loss.argmin()
                if not np.isfinite(loss[k]):
                    break
                result.append((loss[k], normal, places[k]))
                loss[np.abs(places - places[k]) < 2] = np.inf
    return [(normal, place) for _, normal, place in sorted(result, key=lambda r: r[0])[:count]]


def between(block, poly, roof):
    """Two parallel cuts around a body of another height. Alone, neither of them would improve the roof."""
    mine = block.cells(poly)
    points, heights = block.points[mine], block.heights[mine]
    x0, z0, x1, z1 = poly.bounds
    reach = np.hypot(x1 - x0, z1 - z0) * 2 + 10
    best, gain = None, 0
    for angle in block.angles:
        for turn in (0, np.pi / 2):
            normal = np.array([np.cos(angle + turn), np.sin(angle + turn)])
            along = np.array([-normal[1], normal[0]])
            place = points[:, :2] @ normal
            edges = np.arange(place.min(), place.max() + 1)
            slot = np.digitize(place, edges) - 1
            level = np.array([np.median(heights[slot == k]) if (slot == k).sum() > 3 else np.nan
                              for k in range(len(edges) - 1)])
            if len(level) < 8:
                continue
            jump = np.abs(np.nan_to_num(level[2:] - level[:-2]))
            steps = []
            for k in np.argsort(-jump):
                if jump[k] > 1.5 and len(steps) < 4 and all(abs(k - j) > 2 for j in steps):
                    steps.append(k)
            for pair in combinations(sorted(edges[k + 1] + .5 for k in steps), 2):
                pieces = [poly]
                for foot in (normal * p for p in pair):
                    line = LineString([foot - reach * along, foot + reach * along])
                    pieces = [g for piece in pieces for g in split(piece, line).geoms]
                if len(pieces) < 3 or not all(map(usable, pieces)):
                    continue
                roofs = [block.roof(p) for p in pieces]
                if any(r is None for r in roofs):
                    continue
                saved = roof.score - sum(r.score for r in roofs) - block.cut_cost * (len(pieces) - 1)
                if saved > gain:
                    best, gain = list(zip(pieces, roofs)), saved
    return best


class Block:
    """Heights on a grid of cells inside one footprint, in coordinates relative to its centre."""

    def __init__(self, poly, sample, cut_cost, pairs):
        self.cut_cost, self.pairs = cut_cost, pairs
        self.centre = np.array(poly.centroid.coords[0]).round()
        self.outline = shapely.affinity.translate(poly, *-self.centre)
        self.angles = axes(self.outline)
        step = .5 if poly.area < 1500 else 1.0
        x0, z0, x1, z1 = self.outline.bounds
        xs, zs = np.meshgrid(np.arange(x0 + step / 2, x1, step), np.arange(z0 + step / 2, z1, step))
        inner = self.outline.buffer(-.6)
        if inner.is_empty or inner.area < .35 * poly.area:
            inner = self.outline
        inside = shapely.contains_xy(inner, xs.ravel(), zs.ravel())
        x, z = xs.ravel()[inside], zs.ravel()[inside]
        self.heights, self.above = sample(x + self.centre[0], z + self.centre[1])
        valid = np.isfinite(self.heights) & np.isfinite(self.above)
        self.points = np.column_stack([x, z, np.ones_like(x)])[valid]
        self.heights, self.above = self.heights[valid], self.above[valid]

    def cells(self, poly):
        return shapely.contains_xy(poly, self.points[:, 0], self.points[:, 1])

    def roof(self, poly):
        mine = self.cells(poly)
        if mine.sum() < 8:
            return None
        return fit(self.points[mine], self.heights[mine], poly.area, self.angles)


def usable(poly):
    return poly.geom_type == "Polygon" and poly.area > SMALLEST and 4 * poly.area / poly.length > NARROWEST


def divide(block, poly, roof):
    """Recursive cuts; returns pairs of outline and roof."""
    mine = block.cells(poly)
    if roof is None or poly.area < 2 * SMALLEST or roof.error < .12:
        return [(poly, roof)]
    points, heights = block.points[mine], block.heights[mine]
    best, gain = None, 0
    x0, z0, x1, z1 = poly.bounds
    reach = np.hypot(x1 - x0, z1 - z0) * 2 + 10
    for normal, place in promising(points, heights, block.angles):
        foot, along = normal * place, np.array([-normal[1], normal[0]])
        pieces = [g for g in split(poly, LineString([foot - reach * along, foot + reach * along])).geoms]
        if len(pieces) < 2 or not all(map(usable, pieces)):
            continue
        roofs = [block.roof(p) for p in pieces]
        if any(r is None for r in roofs):
            continue
        saved = roof.score - sum(r.score for r in roofs) - block.cut_cost * (len(pieces) - 1)
        if saved > gain:
            best, gain = list(zip(pieces, roofs)), saved
    if best is None and block.pairs and roof.error > .3 and poly.area > 6 * SMALLEST:
        best = between(block, poly, roof)
    if best is None:
        return [(poly, roof)]
    return [leaf for piece, r in best for leaf in divide(block, piece, r)]


def seam(p, q):
    """Sides of q along p. The corners of a later cut can miss an earlier one by a rounding error."""
    return q.boundary.intersection(p.buffer(.05))


def rejoin(block, leaves):
    """Undo the cuts that a later, better roof makes unnecessary."""
    leaves = list(leaves)
    changed = True
    while changed and len(leaves) > 1:
        changed = False
        for i in range(len(leaves)):
            for j in range(i + 1, len(leaves)):
                (p, a), (q, b) = leaves[i], leaves[j]
                if a is None or b is None or seam(p, q).length < 2:
                    continue
                both = shapely.union(p, q, grid_size=.001)
                if both.geom_type != "Polygon" or both.area < .88 * both.convex_hull.area:
                    continue
                roof = block.roof(both)
                if roof and roof.score < a.score + b.score + block.cut_cost:
                    leaves[i] = (both, roof)
                    del leaves[j]
                    changed = True
                    break
            if changed:
                break
    return leaves


def houses(poly, sample, *, cut_cost=50, pairs=False):
    """Return (polygon, planes, error, median height above ground) for each fitted part.

    `sample(x, z)` takes arrays of local metres and returns surface elevations and
    heights above ground. A smaller cut_cost favours more parts. With pairs=True
    also try two parallel cuts for a low body between two towers of the same height.
    """
    block = Block(poly, sample, cut_cost, pairs)
    if len(block.points) < 8:
        return []
    result = []
    for part, roof in rejoin(block, divide(block, block.outline, block.roof(block.outline))):
        if roof is None:
            continue
        above = float(np.median(block.above[block.cells(part)]))
        planes = roof.planes.copy()
        planes[:, 2] -= planes[:, :2] @ block.centre
        result.append((shapely.affinity.translate(part, *block.centre), planes, roof.error, above))
    return result
