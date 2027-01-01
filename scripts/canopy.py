"""Tree crowns and ground cover measured on the 1 m LiDAR: first return minus bare ground.

`streets.py` imports `survey` for the ground texture and `plants` for the trees of `network.json`.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

import lidar

COVERAGE = (-1000, -1800, 800, 800)  # west, north, east, south of the 1 m LiDAR, local metres
MIN_HEIGHT = 2.0  # lower things are cars, poles, hedges and tall grass


def disk(radius):
    k = np.arange(-int(radius), int(radius) + 1)
    return np.hypot(*np.meshgrid(k, k)) <= radius + .2


def rasterize(polygons, shape, origin):
    im = Image.new("L", shape[::-1], 0)
    draw = ImageDraw.Draw(im)
    for ring in polygons:
        draw.polygon([(x - origin[0], z - origin[1]) for x, z in ring], fill=255)
    return np.asarray(im) > 0


def drop_small(mask, cells):
    labels, n = ndi.label(mask)
    size = np.bincount(labels.ravel(), minlength=n + 1)
    return mask & (size[labels] >= cells)


@dataclass
class Survey:
    origin: tuple[int, int]  # local x and z of cell [0, 0]
    dtm: np.ndarray
    first: np.ndarray
    chm: np.ndarray  # crown height above ground, zero outside vegetation
    houses: np.ndarray
    veg: np.ndarray  # vegetation taller than MIN_HEIGHT
    low: np.ndarray  # shrubs and hedges between 0.6 m and MIN_HEIGHT


def eubucco_rings(bounds):
    import footprints
    return [list(g.exterior.coords) for _, shape in footprints.footprints(bounds)
            for g in getattr(shape, "geoms", [shape])]


def survey(footprints, bridges, bounds=COVERAGE):
    """Separate vegetation from roofs, bridge decks and walls.

    A solid top has no penetration (first = last) in its whole neighbourhood, while a crown always
    has some. Roof and wall edges blur over a metre or two, so close to a solid thing a cell must
    show real penetration to count as a plant.
    """
    x0, z0, x1, z1 = bounds
    dtm, first, last = (lidar.grid(p, bounds, 1) for p in ("dtm", "first", "last"))
    valid = np.isfinite(dtm) & np.isfinite(first) & np.isfinite(last)
    dtm, first, last = (np.where(valid, a, 0) for a in (dtm, first, last))
    height = np.clip(first - dtm, 0, None)
    gap = first - last
    houses = rasterize([*footprints, *eubucco_rings(bounds)], dtm.shape, (x0, z0))
    deck = Image.new("L", dtm.shape[::-1], 0)
    draw = ImageDraw.Draw(deck)
    for path, width in bridges:
        draw.line([(x - x0, z - z0) for x, z in path], fill=255, width=round(width + 3))
    deck = np.asarray(deck) > 0

    tall = height >= MIN_HEIGHT
    rigid = drop_small(tall & (ndi.maximum_filter(gap, 5) < .25), 12)
    solid = houses | rigid | deck
    shell = ndi.binary_dilation(solid, disk(3))
    bare = ndi.uniform_filter(gap, 5) < 1.2
    veg = tall & ~ndi.binary_dilation(houses, disk(1)) & ~rigid & ~deck & ~(shell & bare)
    veg = drop_small(ndi.binary_opening(veg, disk(1)), 6) & valid
    low = ((height >= .6) & ~tall & ~ndi.binary_dilation(solid, disk(2)) & (ndi.uniform_filter(gap, 5) > .12)
           & (ndi.maximum_filter(height, 5) < MIN_HEIGHT + .5))
    return Survey((x0, z0), dtm, first, np.where(veg, height, 0).astype(np.float32), houses, veg, low & valid)


# Radius of the window in which a crown top must be the highest point, by height class.
WINDOWS = ((2, 4, 1.5), (4, 7, 2.0), (7, 11, 2.6), (11, 16, 3.2), (16, 60, 3.8))


def crowns(sv, window=1.0):
    """Individual crowns as arrays x, z, height, radius, area."""
    height = ndi.gaussian_filter(sv.chm, window)
    height = np.where(sv.veg, height, 0)
    peaks = np.zeros(height.shape, bool)
    for lo, hi, radius in WINDOWS:
        highest = ndi.maximum_filter(height, footprint=disk(radius))
        peaks |= (height >= lo) & (height < hi) & (height >= highest)
    marks, n = ndi.label(peaks & sv.veg, np.ones((3, 3)))
    if not n:
        return marks, {key: np.empty(0, dtype=int if key == "label" else float)
                       for key in ("x", "z", "h", "r", "area", "label")}
    cost = np.where(sv.veg, 60000 - np.minimum(height, 50) * 1000, 65535).astype(np.uint16)
    basin = ndi.watershed_ift(cost, marks.astype(np.int32), np.ones((3, 3), int))
    basin = np.where(sv.veg, basin, 0)
    index = np.arange(1, n + 1)
    area = ndi.sum(sv.veg, basin, index)
    top = ndi.maximum(ndi.uniform_filter(sv.chm, 3), basin, index)
    rows, cols = np.array(ndi.center_of_mass(sv.veg, basin, index)).T
    peak_rows, peak_cols = np.array(ndi.center_of_mass(peaks, marks, index)).T
    x = sv.origin[0] + .5 * (cols + peak_cols) + .5
    z = sv.origin[1] + .5 * (rows + peak_rows) + .5
    return basin, dict(x=x, z=z, h=top, r=np.sqrt(area / np.pi), area=area, label=index)


KINDS = dict(broadleaf=0, pine=1, cypress=2, olive=3, poplar=4, willow=5, shrub=6)


def slope_map(a, sigma):
    gz, gx = np.gradient(ndi.gaussian_filter(a, sigma))
    return np.degrees(np.arctan(np.hypot(gx, gz)))


def channel_mask(rivers, shape, origin):
    im = Image.new("L", shape[::-1], 0)
    draw = ImageDraw.Draw(im)
    for path, width in rivers:
        draw.line([(x - origin[0], z - origin[1]) for x, z in path], fill=255, width=max(1, round(width)), joint="curve")
    return np.asarray(im) > 0


def species(sv, c, wet, orchards, gardens, slope):
    """Kind of every crown from its shape and place. Positions and sizes are measured, the species is a guess."""
    rng = np.random.default_rng(5)
    x, z, h, r = c["x"], c["z"], c["h"], c["r"]
    col = np.clip((x - sv.origin[0]).astype(int), 0, sv.veg.shape[1] - 1)
    row = np.clip((z - sv.origin[1]).astype(int), 0, sv.veg.shape[0] - 1)
    at = lambda a: a[row, col]
    shape = r / h
    closed = at(ndi.uniform_filter(sv.veg.astype(np.float32), 17))
    around = at(ndi.uniform_filter(sv.chm, 15))
    prominence = h / np.maximum(around / np.maximum(closed, .15), 1)
    near_water = at(wet) < 26
    houses = at(ndi.uniform_filter(sv.houses.astype(np.float32), 25))
    cultivated = at(orchards) > 0
    garden = at(gardens) > 0
    terraced = at(ndi.gaussian_filter(np.clip(slope_map(sv.dtm, .7) - slope_map(sv.dtm, 3), 0, None), 6)) > 2

    # Olive groves: low round crowns in the open, more likely where the land is terraced or planted.
    low = (h > 2.8) & (h < 8.5) & (r > 1.3) & (r < 4.4) & (shape > .36) & (closed < .62) & ~near_water & (at(slope) < 26)
    patch = at(ndi.gaussian_filter(rng.standard_normal(sv.veg.shape).astype(np.float32), 22))
    patch = np.argsort(np.argsort(patch)) / patch.size
    chance = .3 + .35 * terraced + .4 * cultivated - .3 * (houses > .3)
    olive = low & (patch < chance)

    kind = np.full(h.size, KINDS["broadleaf"])
    kind[olive] = KINDS["olive"]
    narrow = (shape < .16) & (h > 8) & (r < 2.1) & (prominence > 1.15)
    kind[~olive & narrow & ~near_water] = KINDS["cypress"]
    kind[~olive & narrow & near_water] = KINDS["poplar"]
    kind[~olive & near_water & (h > 5) & (h < 16) & (shape > .3)] = KINDS["willow"]
    kind[~olive & near_water & (h >= 14) & (shape < .26)] = KINDS["poplar"]
    broad = ~olive & ~near_water & (h > 11) & (shape > .27) & (prominence > 1.1) & (closed < .75)
    kind[broad & (garden | (houses > .08) | (rng.random(h.size) < .12))] = KINDS["pine"]
    kind[~olive & (h < 3.3) & (kind == KINDS["broadleaf"])] = KINDS["shrub"]
    return kind


@dataclass
class Cover:
    sv: Survey
    trees: dict  # x, z, h, r, kind of every crown
    kind: np.ndarray  # kind of the crown above every cell, -1 elsewhere


def measure(footprints, roads, rivers, areas, bounds=COVERAGE):
    """Everything the ground and the plants take from the LiDAR in the rectangle `bounds`.

    `roads` and `rivers` are the dictionaries of scripts/streets.py (`p`, `w`, `bridge`), `areas` its
    (category, polygon) pairs.
    """
    sv = survey(footprints, [(r["p"], r["w"]) for r in roads if r["bridge"]], bounds)
    shape = sv.veg.shape
    basin, c = crowns(sv)
    orchards = rasterize([p for k, p in areas if k == "orchard"], shape, sv.origin)
    gardens = rasterize([p for k, p in areas if k in ("garden", "park", "cemetery")], shape, sv.origin)
    channel = channel_mask([(r["p"], r["w"]) for r in rivers], shape, sv.origin)
    wet = ndi.distance_transform_edt(~channel) if channel.any() else np.full(shape, 1e4, np.float32)
    c["r"] = np.clip(c["r"], 1, np.minimum(.8 * c["h"], 11))
    c["kind"] = species(sv, c, wet, orchards, gardens, slope_map(sv.dtm, 2))
    col = np.clip((c["x"] - sv.origin[0]).astype(int), 0, shape[1] - 1)
    row = np.clip((c["z"] - sv.origin[1]).astype(int), 0, shape[0] - 1)
    keep = (wet[row, col] >= 1) & ~ndi.binary_erosion(sv.houses, disk(1))[row, col]
    by_label = np.full(len(c["label"]) + 1, -1)
    by_label[c["label"]] = c["kind"]
    return Cover(sv, {k: v[keep] for k, v in c.items()}, np.where(sv.veg, by_label[basin], -1))


def plants(cover, inside, maximum=None):
    """Trees as [x, z, height_dm + 1000 * kind, crown radius_dm] where `inside(x, z)` holds.

    Above `maximum` the biggest crowns stay, with a preference for those standing in groups.
    """
    t = cover.trees
    keep = np.flatnonzero(inside(t["x"], t["z"]))
    if maximum is not None and keep.size > maximum:
        from scipy.spatial import cKDTree
        near = cKDTree(np.column_stack([t["x"][keep], t["z"][keep]]))
        neighbours = np.array([len(n) for n in near.query_ball_point(near.data, 12)]) - 1
        size = t["r"][keep] ** 2 * np.sqrt(t["h"][keep])
        keep = keep[np.argsort(-size * (1 + .25 * np.minimum(neighbours, 4)))[:maximum]]
    return [[round(float(t["x"][i]), 1), round(float(t["z"][i]), 1), int(round(t["h"][i] * 10)) + 1000 * int(t["kind"][i]),
             int(round(t["r"][i] * 10))] for i in keep]


def trees(rect, excluded=None, maximum=None, footprints=(), roads=(), rivers=(), areas=()):
    """Measured trees of the rectangle (west, north, east, south), outside the shapely geometry `excluded`.

    Returns [x, z, height_dm + 1000 * kind, crown radius_dm] for at most `maximum` plants. The optional
    lists are those of scripts/streets.py: extra building outlines, roads (for the bridges), rivers and areas.
    """
    import shapely
    west, north, east, south = rect
    bounds = (west - 20, north - 20, east + 20, south + 20)

    def inside(x, z):
        ok = (x >= west) & (x <= east) & (z >= north) & (z <= south)
        return ok & ~shapely.contains_xy(excluded, x, z) if excluded is not None else ok

    cover = measure(footprints, roads, rivers, areas, bounds)
    return plants(cover, inside, maximum)


def covered(x, z):
    """True where the centre survey leaves no gap, with a margin from its edge."""
    x0, z0, x1, z1 = COVERAGE
    return (x > x0 + 8) & (x < x1 - 8) & (z > z0 + 8) & (z < z1 - 8)


def fields(cover, bounds, n, scale):
    """Measured layers of the ground texture of `bounds`, resampled to `n` pixels (`scale` pixels per metre, or one per axis)."""
    sv = cover.sv
    x0, z0 = bounds[:2]
    sx, sz = scale if isinstance(scale, tuple) else (scale, scale)

    def resample(a):
        im = Image.fromarray(np.ascontiguousarray(a, np.float32), "F")
        return np.asarray(im.transform(n, Image.Transform.AFFINE, (1 / sx, 0, x0 - sv.origin[0] + .5, 0, 1 / sz, z0 - sv.origin[1] + .5),
                                       Image.Resampling.BILINEAR), np.float32)

    def of(*names):
        return resample(np.isin(cover.kind, [KINDS[k] for k in names]).astype(np.float32))

    veg = sv.veg.astype(np.float32)
    steep = slope_map(sv.dtm, 2)
    detail = slope_map(sv.dtm, .7)
    micro = np.clip(detail - slope_map(sv.dtm, 3), 0, None)
    crowns = ndi.gaussian_filter(sv.chm, 2.2)
    return dict(
        crown=resample(veg),
        halo=resample(ndi.gaussian_filter(veg, 2.5)),
        relief=resample(np.clip((sv.chm - crowns / np.maximum(ndi.gaussian_filter(veg, 2.2), .2)) / 5, -1, 1) * veg),
        olive=resample(ndi.gaussian_filter((cover.kind == KINDS["olive"]).astype(np.float32), 3.5)),
        olive_crown=of("olive"), shrub_crown=of("shrub"), fresh_crown=of("poplar", "willow"), dark_crown=of("pine", "cypress"),
        low=resample(ndi.gaussian_filter(sv.low.astype(np.float32), 1.5)),
        slope=resample(steep),
        riser=resample(np.clip((micro - 4) / 9, 0, 1) * np.clip((detail - 16) / 14, 0, 1)),
        hollow=resample(np.clip((ndi.gaussian_filter(sv.dtm, 3) - sv.dtm) / .8, 0, 1)),
    )
