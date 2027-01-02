# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "huggingface-hub>=1.0", "numpy>=2.0", "opencv-python-headless>=4.10", "pillow>=11",
#   "torch==2.12.1", "torchvision==0.27.1", "transformers==5.22.2",
#   "certifi>=2025.1", "pyproj>=3.7,<4", "rasterio>=1.4", "scipy>=1.14", "shapely>=2.1,<3", "affine",
# ]
# ///
"""The trees of the city as they are in 2024, read on the AGEA orthophoto, in public/data/alberi.bin.

uv run --script scripts/alberi.py                 # everything; each step keeps its result in .cache/alberi and is not repeated
uv run --script scripts/alberi.py --rifai         # forget the cache
uv run --script scripts/alberi.py --specie        # only alberi-rilievi.json (species and rows), on the file as it is
uv run --script scripts/alberi.py --figura nome x z [lato]   # crowns over the orthophoto, to check, in .cache/alberi/figure

Steps, over blocks of 300 m of the explorable area (the four rectangles of src/areas.ts):
1. SAM 3.1 with the prompt "tree" on the orthophoto at 0.2 m/px, in crops of 200 m; the union of the masks, at 0.5 m.
2. Registration: the orthophoto lies up to some metres from the building outlines of the game. Each block is compared with them (as
   scripts/colori.py does for the roofs) on a grid of 50 m; the shifts are smoothed and interpolated at every crown.
3. Crowns: the distance transform of the mask, its local maxima as markers, a watershed. Position and radius come from the image.
4. Height: the 1 m LiDAR (2009-2014, scripts/canopy.py) where that crown still stands (at least 40% of its cells are vegetation);
   elsewhere it is estimated from the radius and the heights of the crowns the LiDAR knows around it.
5. Kind: that of the nearest tree of the old data if it was a pine, cypress, olive, poplar or willow; else from the shape, the colour
   and the place (river, slope, open ground, houses). Where photographs show it, alberi-rilievi.json says it inside an outline, or
   replaces the trees there with a row of conifers (stretches `tratti`, spacing `passo`, heights `altezza` in turn, crown `raggio`).
6. Placement: trunks leave roads, buildings and rivers (moved to the verge when it is close, dropped otherwise) and the guided walk.

alberi.bin is a gzip file: "ALB1", the number of trees n as uint32, then int16 dx, int16 dz (steps of 0.25 m from the previous tree, in
bands of 50 m of z), uint8 height (0.1 m), uint8 radius (0.05 m), uint8 kind (bits 0-2, and bit 4 for the kinds from 8 on) and, in bit 3,
1 where the height is measured. A radius of 0 marks a tree that a row replaced; the conifers of the rows are at the end.
"""
import argparse
import gzip
import json
import math
import os
import re
import struct
import sys
import time
from multiprocessing import get_context
from pathlib import Path

import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point
from shapely.ops import nearest_points
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "scripts/facciate")]
from coordinate import EPSG, ORIGIN_E, ORIGIN_N, UTM_CRS  # noqa: E402
import colori  # noqa: E402  (AGEA tiles, registration of the outlines)
import lidar  # noqa: E402
import canopy  # noqa: E402

# The survey of the main checkout is read, never written, when this worktree has none.
if not lidar.TILES.exists():
    lidar.TILES = Path("/home/lucibello/Git/Cosenza3d/.cache/lidar/tavole")
canopy.eubucco_rings = lambda bounds: []  # the outlines of the game are enough

DATA = ROOT / "public/data"
RILIEVI = ROOT / "scripts/alberi-rilievi.json"
CACHE = ROOT / ".cache/alberi"
OUT = DATA / "alberi.bin"
RECTS = {"south": (-3120, -2760, 500, 500), "north": (-2000, -4300, 500, -2760), "east": (500, -1100, 1400, 500),
         "rende": (-2400, -6700, 100, -4300)}
CORE, MARGIN = 300, 25
SCALE, CROP, STRIDE, CELL = 0.2, 1000, 500, 0.5
MIN_SCORE = 0.3
KINDS = dict(canopy.KINDS, conifer=8)  # 7 is the reed, only of the game; conifers only come from alberi-rilievi.json
UNIT_XZ, UNIT_H, UNIT_R = 0.25, 0.1, 0.05


# ---------------------------------------------------------------- data of the game
def zone_files():
    return [json.loads((DATA / f"{n}.json").read_text()) for n in ("collegamento", "ovest", "nord", "est", "rende")]


def game_data():
    zones = zone_files()
    houses = [h["ring"] for h in json.loads((DATA / "buildings.json").read_text())] + [h["ring"] for z in zones for h in z["buildings"]]
    context = [c[0] for z in zones for c in z["context"]]
    nets = [json.loads((DATA / "network.json").read_text())] + [z["network"] for z in zones]
    roads = [(np.array(p, float), w) for n in nets for p, w in n["roads"]]
    rivers = [(np.array(r["p"], float), r["w"]) for n in nets for r in n["rivers"]]
    old = np.array([[t[0], t[1], t[2] // 1000] for n in nets for t in n["trees"]], float)
    return houses, context, roads, rivers, old


def guided_walk():
    source = (ROOT / "src/walk/route.ts").read_text()
    chains = {}
    for part in source.split("\nexport const ")[1:]:
        chains[part.split(":")[0]] = [(float(a), float(b)) for a, b in re.findall(r"\[(-?[\d.]+),(-?[\d.]+)\]", part.split("\nconst ")[0])]
    return LineString(chains["riverside"] + chains["telesio"] + chains["promenade"])


def blocks():
    return [(name, x0, z0, min(x0 + CORE, e), min(z0 + CORE, s))
            for name, (w, n, e, s) in RECTS.items() for z0 in range(n, s, CORE) for x0 in range(w, e, CORE)]


# ---------------------------------------------------------------- 1. SAM
def ortho(west, north, east, south, step):
    """sRGB uint8 on a local grid of `step` metres, rows from north to south (cubic resampling of the zoom 18 tiles)."""
    from affine import Affine
    from pyproj import Transformer
    from rasterio.enums import Resampling
    from rasterio.warp import reproject
    ZOOM, EDGE = colori.ZOOM, colori.EDGE
    size = 2 * EDGE / 2 ** ZOOM
    to_web = Transformer.from_crs(EPSG, 3857, always_xy=True)
    xs, ys = to_web.transform([ORIGIN_E + x for x in (west, east, west, east)], [ORIGIN_N - z for z in (north, north, south, south)])
    c0, c1 = (math.floor((v + EDGE) / size) for v in (min(xs), max(xs)))
    r0, r1 = (math.floor((EDGE - v) / size) for v in (max(ys), min(ys)))
    sheet = np.concatenate([np.concatenate([colori.tile(r, c) for c in range(c0, c1 + 1)], 1) for r in range(r0, r1 + 1)])
    out = np.zeros((3, round((south - north) / step), round((east - west) / step)), np.float32)
    pixel = size / 256
    reproject(np.moveaxis(sheet.astype(np.float32), 2, 0), out, src_crs="EPSG:3857", dst_crs=UTM_CRS, resampling=Resampling.cubic,
              src_transform=Affine(pixel, 0, c0 * size - EDGE, 0, -pixel, EDGE - r0 * size),
              dst_transform=Affine(step, 0, ORIGIN_E + west, 0, -step, ORIGIN_N - north))
    return np.clip(np.moveaxis(out, 0, 2), 0, 255).astype(np.uint8)


class Segmenter:
    def __init__(self, prompt):
        import torch
        import proposte  # only to find the checkpoint
        from transformers import Sam3Model, Sam3Processor
        self.torch = torch
        folder = proposte.checkpoint()
        self.proc = Sam3Processor.from_pretrained(folder, local_files_only=True)
        self.model = Sam3Model.from_pretrained(folder, local_files_only=True, use_safetensors=True, dtype=torch.bfloat16).to("cuda").eval()
        self.text = self.proc(text=prompt, return_tensors="pt").to("cuda")

    def __call__(self, image):
        torch = self.torch
        with torch.inference_mode():
            pix = self.proc(images=image, return_tensors="pt").pixel_values.to("cuda", self.model.dtype)
            vision = self.model.get_vision_features(pixel_values=pix)
            pred = self.model(vision_embeds=vision, input_ids=self.text.input_ids, attention_mask=self.text.attention_mask)
            scores = pred.pred_logits[0].float().sigmoid() * pred.presence_logits[0].float().sigmoid()
            keep = (scores > MIN_SCORE).nonzero().flatten()
            if not len(keep):
                return torch.zeros(288, 288, device="cuda")
            return pred.pred_masks[0][keep].float().sigmoid().amax(0)


def positions(n, crop, stride):
    pos = list(range(0, max(n - crop, 0) + 1, stride))
    if pos[-1] + crop < n:
        pos.append(n - crop)
    return pos


def block_mask(seg, x0, z0, x1, z1):
    """Canopy of a block in the frame of the image, at CELL metres, with the mean colour at 1 m: (mask, rgb, west, north)."""
    import torch
    west, north, east, south = x0 - MARGIN, z0 - MARGIN, x1 + MARGIN, z1 + MARGIN
    img = ortho(west, north, east, south, SCALE)
    H, W = img.shape[:2]
    pic = Image.fromarray(img)
    gh, gw = round(H * SCALE / CELL), round(W * SCALE / CELL)
    size = round(CROP * SCALE / CELL)
    acc = np.zeros((gh + size, gw + size), np.float32)
    cnt = np.zeros_like(acc)
    for cy in positions(H, CROP, STRIDE):
        for cx in positions(W, CROP, STRIDE):
            m = seg(pic.crop((cx, cy, cx + CROP, cy + CROP)))
            r = torch.nn.functional.interpolate(m[None, None], size=(size, size), mode="bilinear", align_corners=False)[0, 0].cpu().numpy()
            gy, gx = round(cy * SCALE / CELL), round(cx * SCALE / CELL)
            acc[gy:gy + size, gx:gx + size] += r
            cnt[gy:gy + size, gx:gx + size] += 1
    mask = (acc / np.maximum(cnt, 1) > 0.5)[:gh, :gw]
    rgb = np.asarray(pic.resize((round(W * SCALE), round(H * SCALE)), Image.BOX))
    return mask, rgb, west, north


def masks(todo, force):
    folder = CACHE / "maschere"
    folder.mkdir(parents=True, exist_ok=True)
    seg, start = None, time.time()
    for i, (name, x0, z0, x1, z1) in enumerate(todo):
        path = folder / f"{name}_{x0}_{z0}.npz"
        if path.exists() and not force:
            continue
        seg = seg or Segmenter("tree")
        mask, rgb, west, north = block_mask(seg, x0, z0, x1, z1)
        np.savez_compressed(path, mask=np.packbits(mask, axis=1), shape=mask.shape, rgb=rgb, west=west, north=north)
        print(f"Maschera {i + 1}/{len(todo)} {name} {x0} {z0}: {mask.mean():.0%} chioma, {time.time() - start:.0f} s", flush=True)


# ---------------------------------------------------------------- 2. registration
def shift_field(todo, houses, force):
    """Shift (east, south) from the outlines to the image at the points of a 50 m grid: array [x, z, dx, dz]."""
    path = CACHE / "spostamenti.json"
    rows, start = json.loads(path.read_text()) if path.exists() and not force else [], time.time()
    # The blocks already registered keep their points.
    todo = [b for b in todo if not any(b[1] <= x < b[3] and b[2] <= z < b[4] for x, z, *_ in rows)]
    centres = np.array([np.mean(r, 0) for r in houses])
    for i, (name, x0, z0, x1, z1) in enumerate(todo):
        near = np.flatnonzero(np.all((centres >= [x0 - 270, z0 - 270]) & (centres <= [x1 + 270, z1 + 270]), axis=1))
        if len(near) < 8:
            continue
        sheet = colori.Sheet([{"ring": houses[j]} for j in near])
        xs, zs = np.meshgrid(np.arange(x0 + 25, x1, 50), np.arange(z0 + 25, z1, 50))
        pts = np.column_stack([xs.ravel(), zs.ravel()]).astype(float)
        for p, o in zip(pts, sheet.offsets(pts)):
            if np.isfinite(o).all():
                rows.append([p[0], p[1], o[0], o[1]])
        print(f"Registrazione {i + 1}/{len(todo)}, {len(rows)} punti, {time.time() - start:.0f} s", flush=True)
    path.write_text(json.dumps(np.round(rows, 2).tolist()))
    return np.array(rows)


def smooth_field(rows):
    """Drops the points that differ from their neighbours by more than 2.5 m, and returns an interpolator (x, z) -> (dx, dz)."""
    tree = cKDTree(rows[:, :2])
    keep = np.ones(len(rows), bool)
    for i, near in enumerate(tree.query_ball_point(rows[:, :2], 160)):
        if len(near) >= 5 and np.hypot(*(rows[i, 2:] - np.median(rows[near, 2:], 0))) > 2.5:
            keep[i] = False
    rows = rows[keep]
    tree = cKDTree(rows[:, :2])

    def at(xz):
        d, i = tree.query(xz, k=6)
        w = 1 / (d + 40)
        return (rows[i, 2:] * w[..., None]).sum(-2) / w.sum(-1)[..., None]
    print(f"Registrazione: {keep.sum()} punti su {len(keep)}; scarto mediano {np.median(np.hypot(rows[:, 2], rows[:, 3])):.1f} m")
    return at


# ---------------------------------------------------------------- 3. crowns
def disk(r):
    k = np.arange(-int(r), int(r) + 1)
    return np.hypot(*np.meshgrid(k, k)) <= r + .2


BIG, TARGET = 150, 55


def split_big(basin, n, rng):
    """Where a watershed region is much bigger than a crown (a wood, a hedge row, an avenue whose crowns touch) the distance to the edge has
    one maximum only: it is cut in squares of about TARGET m2 around jittered seeds, each cell to the nearest seed."""
    area = np.bincount(basin.ravel(), minlength=n + 1) * CELL * CELL
    boxes = ndi.find_objects(basin)
    spacing = math.sqrt(TARGET * 1.1) / CELL
    for label in np.flatnonzero(area > BIG):
        if label == 0:
            continue
        box = boxes[label - 1]
        inside = basin[box] == label
        rows, cols = np.mgrid[0:inside.shape[0]:spacing, 0:inside.shape[1]:spacing]
        sr = np.clip(np.round(rows + rng.uniform(-.3, .3, rows.shape) * spacing).astype(int), 0, inside.shape[0] - 1)
        sc = np.clip(np.round(cols + rng.uniform(-.3, .3, cols.shape) * spacing).astype(int), 0, inside.shape[1] - 1)
        ok = inside[sr, sc]
        if ok.sum() < 2:
            continue
        seeds = np.zeros(inside.shape, int)
        seeds[sr[ok], sc[ok]] = np.arange(1, ok.sum() + 1)
        near = ndi.distance_transform_edt(seeds == 0, return_distances=False, return_indices=True)
        nearest = seeds[near[0], near[1]]
        sub = basin[box]
        # The first seed keeps the label, the others take new ones.
        sub[inside] = np.where(nearest[inside] == 1, label, n + nearest[inside] - 1)
        n += int(ok.sum()) - 1
    return basin, n


def crowns_of(mask):
    """Labels of the crowns of a canopy mask: markers at the maxima of the distance, watershed on it, the big regions cut again."""
    dist = ndi.distance_transform_edt(mask) * CELL
    smooth = ndi.gaussian_filter(dist, 1.0)
    peaks = mask & (smooth >= 1.0) & (smooth >= ndi.maximum_filter(smooth, footprint=disk(2.6 / CELL)))
    markers, n = ndi.label(peaks, np.ones((3, 3)))
    cost = np.where(mask, 60000 - np.minimum(smooth, 30) * 1500, 65535).astype(np.uint16)
    basin = ndi.watershed_ift(cost, markers.astype(np.int32), np.ones((3, 3), int))
    basin = np.where(mask, basin, 0)
    # Canopy with no marker (thin or small) stays out; what has one is cut where it is too big.
    return split_big(basin, n, np.random.default_rng(3))


def block_crowns(mask, rgb, west, north, x0, z0, x1, z1):
    """Crowns whose centre lies in the core of the block: x, z in the frame of the image, radius, mean colour, share of canopy around."""
    basin, n = crowns_of(mask)
    if not n:
        return None
    index = np.arange(1, n + 1)
    area = ndi.sum(mask, basin, index) * CELL * CELL
    rows, cols = np.array(ndi.center_of_mass(mask, basin, index)).T
    x = west + (cols + .5) * CELL
    z = north + (rows + .5) * CELL
    keep = (area >= 3.1) & (x >= x0) & (x < x1) & (z >= z0) & (z < z1)
    # A small piece next to a big crown, with its centre inside it, is the same tree cut in two.
    radius = np.sqrt(area / np.pi)
    pairs = cKDTree(np.column_stack([x, z])).query_pairs(8)
    for i, j in pairs:
        big, small = (i, j) if area[i] >= area[j] else (j, i)
        if np.hypot(x[i] - x[j], z[i] - z[j]) < .85 * radius[big] and area[small] < .55 * area[big]:
            keep[small] = False
    closed = ndi.uniform_filter(mask.astype(np.float32), round(24 / CELL))
    # Mean colour at 1 m, with the labels taken every other cell.
    lab1 = basin[::2, ::2]
    shape = min(lab1.shape[0], rgb.shape[0]), min(lab1.shape[1], rgb.shape[1])
    lab1 = lab1[:shape[0], :shape[1]]
    means = np.stack([ndi.mean(rgb[:shape[0], :shape[1], c].astype(np.float32), lab1, index) for c in range(3)], 1)
    ci, cj = np.clip(rows.astype(int), 0, mask.shape[0] - 1), np.clip(cols.astype(int), 0, mask.shape[1] - 1)
    return dict(x=x[keep], z=z[keep], r=np.sqrt(area[keep] / np.pi), area=area[keep], rgb=means[keep], closed=closed[ci, cj][keep])


# ---------------------------------------------------------------- 4-5. height and kind
def lidar_survey(rings, bounds):
    return canopy.survey(rings, [], bounds)


def read_chm(sv, x, z, r):
    """Height and share of the cells of the crown that the LiDAR sees as vegetation."""
    out_h, out_f = np.zeros(len(x)), np.zeros(len(x))
    h, w = sv.chm.shape
    for k in range(len(x)):
        rad = max(r[k], 1.3)
        c0, c1 = int(x[k] - rad - sv.origin[0]), int(x[k] + rad - sv.origin[0]) + 1
        r0, r1 = int(z[k] - rad - sv.origin[1]), int(z[k] + rad - sv.origin[1]) + 1
        if c0 < 0 or r0 < 0 or c1 > w or r1 > h:
            continue
        yy, xx = np.mgrid[r0:r1, c0:c1]
        inside = np.hypot(xx + .5 + sv.origin[0] - x[k], yy + .5 + sv.origin[1] - z[k]) <= rad
        v = sv.chm[r0:r1, c0:c1][inside]
        if v.size:
            out_f[k] = (v > 0).mean()
            if (v > 0).any():
                out_h[k] = np.percentile(v[v > 0], 90)
    return out_h, out_f


def estimate_height(r, known, h, x, z):
    base = np.clip(2.2 + 1.6 * r, 2.8, 18)
    out = base.copy()
    if known.sum() >= 3:
        tree = cKDTree(np.column_stack([x[known], z[known]]))
        ratio = h[known] / base[known]
        for i in np.flatnonzero(~known):
            d, j = tree.query([x[i], z[i]], k=6, distance_upper_bound=45)
            j = j[np.isfinite(d)]
            if len(j) >= 3:
                out[i] = base[i] * np.clip(np.median(ratio[j]), .6, 1.6)
    return np.clip(out, 2.5, 25)


def choose_kind(c, old_tree, old, river_distance, slope, houses_near):
    n = len(c["x"])
    kind = np.full(n, KINDS["broadleaf"])
    r, h, known = c["r"], c["h"], c["lidar"]
    light = c["rgb"].mean(1) / 255
    green = (2 * c["rgb"][:, 1] - c["rgb"][:, 0] - c["rgb"][:, 2]) / np.maximum(c["rgb"].sum(1), 1)
    dark = light < np.percentile(light, 15)
    pale = (light > np.median(light)) & (green < np.median(green))
    rng = np.random.default_rng(11)
    open_ground = (c["closed"] < .55) & (houses_near < .12)
    olive = (h > 2.8) & (h < 8.5) & (r > 1.3) & (r < 4.4) & open_ground & (slope < 26) & (river_distance > 25) & pale
    kind[olive] = KINDS["olive"]
    narrow = known & (h >= 8) & (r <= 1.9) & (h / np.maximum(r, .1) >= 4.2)
    kind[narrow & (river_distance > 25)] = KINDS["cypress"]
    kind[narrow & (river_distance <= 25)] = KINDS["poplar"]
    wet = river_distance <= 14
    kind[wet & ~narrow & (h > 5) & (h < 16) & (rng.random(n) < .55)] = KINDS["willow"]
    kind[wet & (h >= 14) & (r < 3.2)] = KINDS["poplar"]
    pine = (r >= 3.6) & (h >= 10) & dark & ~wet & ((houses_near > .06) | (rng.random(n) < .08))
    kind[pine] = KINDS["pine"]
    kind[(h < 3.3) | (~known & (r < 1.4))] = KINDS["shrub"]
    # The old trees knew the species of the places better than any colour does.
    if len(old):
        d, i = cKDTree(old[:, :2]).query(np.column_stack([c["x"], c["z"]]), distance_upper_bound=3.5)
        found = np.isfinite(d)
        inherited = np.where(found, old[np.minimum(i, len(old) - 1), 2], -1).astype(int)
        mark = np.isin(inherited, [KINDS["pine"], KINDS["cypress"], KINDS["olive"], KINDS["poplar"], KINDS["willow"]]) & (h >= 2.8)
        kind[mark] = inherited[mark]
    return kind


# ---------------------------------------------------------------- 6. placement
class Placement:
    def __init__(self, houses, roads, rivers):
        self.houses = [shapely.Polygon(r).buffer(1.4) for r in houses if len(r) >= 3]
        self.roads = [LineString(p).buffer(w / 2 + .2, cap_style="flat") for p, w in roads if len(p) >= 2]
        self.water = [LineString(p).buffer(max(w, 2) / 2 + .5) for p, w in rivers if len(p) >= 2]
        self.forbidden = [STRtree(self.houses), STRtree(self.roads)]
        self.groups = [self.houses, self.roads]
        self.river_tree = STRtree(self.water)
        self.river_lines = STRtree([LineString(p) for p, w in rivers if len(p) >= 2])

    def free(self, pt, group):
        tree, polys = self.forbidden[group], self.groups[group]
        return not any(polys[i].contains(pt) for i in tree.query(pt))

    def move(self, x, z, r):
        """The trunk moved out of the roads and the houses to the nearest free point within `r`, or None."""
        pt = Point(x, z)
        for _ in range(3):
            moved = False
            for g in (0, 1):
                tree, polys = self.forbidden[g], self.groups[g]
                for i in tree.query(pt):
                    if polys[i].contains(pt):
                        a, b = nearest_points(polys[i].exterior if polys[i].exterior.length else polys[i], pt)
                        q = np.array([a.x, a.y]) + .45 * (np.array([a.x, a.y]) - [pt.x, pt.y]) / max(a.distance(pt), 1e-6)
                        pt = Point(*q)
                        moved = True
                        break
            if not moved:
                break
        if Point(x, z).distance(pt) > max(1.8, .8 * r) or not (self.free(pt, 0) and self.free(pt, 1)):
            return None
        return pt.x, pt.y

    def in_water(self, x, z):
        pt = Point(x, z)
        return any(self.water[i].contains(pt) for i in self.river_tree.query(pt))

    def river_distance(self, x, z):
        pt = Point(x, z)
        i = self.river_lines.nearest(pt)
        return self.river_lines.geometries[i].distance(pt)


def place(c, placement, walk):
    keep, xs, zs = [], [], []
    for k in range(len(c["x"])):
        p = placement.move(c["x"][k], c["z"][k], c["r"][k])
        if p is None or placement.in_water(*p):
            continue
        if walk.distance(Point(*p)) <= 1.4 + .03 * c["h"][k]:
            continue
        keep.append(k); xs.append(p[0]); zs.append(p[1])
    return np.array(keep, int), np.array(xs), np.array(zs)


# ---------------------------------------------------------------- driver
def run_job(block):
    return job(block)


def build(todo, force):
    houses, context, roads, rivers, old = game_data()
    rings = houses + context
    footprints = np.array([[min(p[0] for p in r), min(p[1] for p in r), max(p[0] for p in r), max(p[1] for p in r)] for r in rings])
    field = smooth_field(shift_field(blocks(), houses, force))
    placement, walk = Placement(houses, roads, rivers), guided_walk()

    def crowns(block):
        name, x0, z0, x1, z1 = block
        path = CACHE / "maschere" / f"{name}_{x0}_{z0}.npz"
        if not path.exists():
            return None
        z = np.load(path)
        mask = np.unpackbits(z["mask"], axis=1)[:, :int(z["shape"][1])].astype(bool)
        c = block_crowns(mask, z["rgb"], float(z["west"]), float(z["north"]), x0, z0, x1, z1)
        if c is None or not len(c["x"]):
            return None
        c["xi"], c["zi"] = c["x"].copy(), c["z"].copy()
        shift = field(np.column_stack([c["x"], c["z"]]))
        c["x"], c["z"] = c["x"] - shift[:, 0], c["z"] - shift[:, 1]
        bounds = (x0 - 30, z0 - 30, x1 + 30, z1 + 30)
        near = np.flatnonzero((footprints[:, 2] >= bounds[0]) & (footprints[:, 0] <= bounds[2]) & (footprints[:, 3] >= bounds[1]) & (footprints[:, 1] <= bounds[3]))
        sv = lidar_survey([rings[j] for j in near], bounds)
        h, share = read_chm(sv, c["x"], c["z"], c["r"])
        c["lidar"] = (share >= .4) & (h >= 2.5)
        c["h"] = np.where(c["lidar"], h, 0.0)
        c["h"] = np.where(c["lidar"], c["h"], estimate_height(c["r"], c["lidar"], c["h"], c["x"], c["z"]))
        cell = lambda a: np.clip((a - np.array(sv.origin)[None]).astype(int), 0, np.array(sv.veg.shape)[::-1] - 1)
        ij = cell(np.column_stack([c["x"], c["z"]]))
        slope = canopy.slope_map(sv.dtm, 2)[ij[:, 1], ij[:, 0]]
        houses_near = ndi.uniform_filter(sv.houses.astype(np.float32), 25)[ij[:, 1], ij[:, 0]]
        wet = np.array([placement.river_distance(a, b) for a, b in zip(c["x"], c["z"])])
        c["kind"] = choose_kind(c, None, old, wet, slope, houses_near)
        keep, xs, zs = place(c, placement, walk)
        out = {k: v[keep] for k, v in c.items() if isinstance(v, np.ndarray) and len(v) == len(c["x"])}
        out["x"], out["z"] = xs, zs
        # Share of the canopy of the core that the discs of the kept crowns cover (the radius is that of the game: the crown as drawn).
        disc = Image.new("L", mask.shape[::-1], 0)
        draw = ImageDraw.Draw(disc)
        for xi, zi, rr in zip(out["xi"], out["zi"], out["r"]):
            u, v = (xi - float(z["west"])) / CELL, (zi - float(z["north"])) / CELL
            draw.ellipse([u - rr / CELL, v - rr / CELL, u + rr / CELL, v + rr / CELL], fill=255)
        core = np.zeros(mask.shape, bool)
        core[int((z0 - float(z["north"])) / CELL):int((z1 - float(z["north"])) / CELL), int((x0 - float(z["west"])) / CELL):int((x1 - float(z["west"])) / CELL)] = True
        canopy_cells = mask & core
        covered = (np.asarray(disc) > 0) & canopy_cells
        row = dict(block=f"{name}_{x0}_{z0}", crowns=int(len(c["x"])), kept=int(len(keep)), lidar=float(c["lidar"].mean()), houses=float(houses_near.mean()),
                   canopy=float(canopy_cells.sum() * CELL * CELL), covered=float(covered.sum() * CELL * CELL))
        return out, row, f"{name} {x0} {z0}: {len(c['x'])} -> {len(keep)}"

    all_c, report, start = [], [], time.time()
    # The blocks do not depend on each other: the processes inherit the data and `crowns` through the fork.
    global job
    job = crowns
    with get_context("fork").Pool(min(12, os.cpu_count())) as pool:
        for i, result in enumerate(pool.imap(run_job, todo)):
            if result is None:
                continue
            all_c.append(result[0])
            report.append(result[1])
            print(f"Chiome {i + 1}/{len(todo)} {result[2]}, {time.time() - start:.0f} s", flush=True)
    merged = {k: np.concatenate([a[k] for a in all_c]) for k in ("x", "z", "r", "h", "kind", "lidar")}
    CACHE.mkdir(parents=True, exist_ok=True)
    (CACHE / "riassunto.json").write_text(json.dumps(report, indent=1))
    for label, pick in (("in città", lambda b: b["houses"] > .08), ("fuori", lambda b: b["houses"] <= .08)):
        blocks_ = [b for b in report if pick(b)]
        total = sum(b["canopy"] for b in blocks_)
        print(f"Chioma 2024 {label}: {total / 1e6:.2f} km2 in {len(blocks_)} blocchi, coperta dai dischi al {sum(b['covered'] for b in blocks_) / max(total, 1):.0%}")
    write(merged)
    return merged


def write(t):
    order = np.lexsort((t["x"], np.floor(t["z"] / 50)))
    x = np.round(t["x"][order] / UNIT_XZ).astype(np.int64)
    z = np.round(t["z"][order] / UNIT_XZ).astype(np.int64)
    dx, dz = np.diff(x, prepend=0), np.diff(z, prepend=0)
    assert np.abs(dx).max() < 32768 and np.abs(dz).max() < 32768
    height = np.clip(np.round(t["h"][order] / UNIT_H), 0, 255).astype(np.uint8)
    radius = np.clip(np.round(t["r"][order] / UNIT_R), 0, 255).astype(np.uint8)
    kind = flags_of(t["kind"][order], t["lidar"][order].astype(int))
    save(b"ALB1" + struct.pack("<I", len(x)) + dx.astype("<i2").tobytes() + dz.astype("<i2").tobytes() + height.tobytes() + radius.tobytes() + kind.tobytes())


def flags_of(kind, measured):
    return np.uint8(kind & 7 | (kind & 8) << 1 | measured << 3)


def kinds_of(flags):
    return flags & 7 | (flags & 16) >> 1


def planted(row):
    """The trunks of a row along each of its stretches, ends included; those between are a little out of step."""
    rng = np.random.default_rng(1)
    stretches = [np.linspace(a, b, round(math.dist(a, b) / row["passo"]) + 1) for a, b in row["tratti"]]
    for trunks in stretches:
        trunks[1:-1] += rng.uniform(-.15, .15, trunks[1:-1].shape) * row["passo"]
    return np.concatenate(stretches)


def survey(body):
    """alberi-rilievi.json applied: inside each outline the trees take its species, or give way to the conifers of its row.

    A tree that gave way stays with no crown: the game draws its random numbers without planting it, so every other tree looks as before.
    The conifers of the rows are at the end.
    """
    n = struct.unpack_from("<I", body, 4)[0]
    x, z = (np.frombuffer(body, "<i2", n, 8 + 2 * n * i).astype(np.int64).cumsum() for i in (0, 1))
    height, radius, flags = (np.frombuffer(body, np.uint8, n, 8 + (4 + i) * n).copy() for i in range(3))
    for row in json.loads(RILIEVI.read_text()):
        ring = shapely.Polygon(row["ring"])
        inside = shapely.contains_xy(ring, x * UNIT_XZ, z * UNIT_XZ)
        kind = KINDS[row["kind"]]
        if "tratti" not in row:
            flags[inside] = flags_of(kind, flags[inside] >> 3 & 1)
            continue
        assert row["kind"] == "conifer", "i filari piantano solo conifere"
        new = np.round(planted(row) / UNIT_XZ).astype(np.int64)
        assert shapely.contains_xy(ring, *(new.T * UNIT_XZ)).all(), f"{row['id']}: pianta fuori dal contorno"
        radius[inside] = 0
        # The conifers already inside come from an earlier run.
        keep = ~(inside & (kinds_of(flags) == kind))
        x = np.concatenate([x[keep], new[:, 0]])
        z = np.concatenate([z[keep], new[:, 1]])
        height = np.concatenate([height[keep], np.resize(np.round(np.array(row["altezza"]) / UNIT_H), len(new)).astype(np.uint8)])
        radius = np.concatenate([radius[keep], np.full(len(new), round(row["raggio"] / UNIT_R), np.uint8)])
        flags = np.concatenate([flags[keep], np.full(len(new), flags_of(kind, 0), np.uint8)])
    dx, dz = np.diff(x, prepend=0), np.diff(z, prepend=0)
    assert max(np.abs(dx).max(), np.abs(dz).max()) < 32768
    return b"".join([b"ALB1", struct.pack("<I", len(x)), dx.astype("<i2").tobytes(), dz.astype("<i2").tobytes(),
                     height.tobytes(), radius.tobytes(), flags.tobytes()])


def save(body):
    body = survey(body)
    OUT.write_bytes(gzip.compress(body, 9, mtime=0))
    n = struct.unpack_from("<I", body, 4)[0]
    radius, flags = (np.frombuffer(body, np.uint8, n, 8 + (5 + i) * n) for i in range(2))
    flags = flags[radius > 0]
    counts = {name: int((kinds_of(flags) == k).sum()) for name, k in KINDS.items()}
    print(f"{len(flags)} alberi, {OUT.stat().st_size / 1e3:.0f} kB; altezza misurata sul {(flags >> 3 & 1).mean():.0%}; {counts}")


def figure(name, cx, cz, half):
    """The orthophoto of a square with the crowns drawn over it (in the frame of the game, shifted back to the image)."""
    houses, context, roads, rivers, old = game_data()
    data = gzip.decompress(OUT.read_bytes())
    n = struct.unpack("<I", data[4:8])[0]
    dx = np.frombuffer(data, "<i2", n, 8).astype(int).cumsum() * UNIT_XZ
    dz = np.frombuffer(data, "<i2", n, 8 + 2 * n).astype(int).cumsum() * UNIT_XZ
    r = np.frombuffer(data, np.uint8, n, 8 + 4 * n + n) * UNIT_R
    field = smooth_field(shift_field(blocks(), houses, False))
    pts = np.column_stack([dx, dz])
    sel = (abs(dx - cx) < half) & (abs(dz - cz) < half)
    shift = field(np.array([[cx, cz]]))[0]
    scale = 6
    img = Image.fromarray(ortho(cx - half + shift[0], cz - half + shift[1], cx + half + shift[0], cz + half + shift[1], 1 / scale))
    draw = ImageDraw.Draw(img)
    for ring in houses:
        draw.polygon([((px - cx + half) * scale, (pz - cz + half) * scale) for px, pz in ring], outline=(255, 255, 0))
    for p, w in roads:
        draw.line([((px - cx + half) * scale, (pz - cz + half) * scale) for px, pz in p], fill=(255, 128, 0), width=max(1, int(w * scale / 4)))
    for (x, z), rad in zip(pts[sel], r[sel]):
        u, v = (x - cx + half) * scale, (z - cz + half) * scale
        draw.ellipse([u - rad * scale, v - rad * scale, u + rad * scale, v + rad * scale], outline=(255, 0, 255), width=2)
        draw.ellipse([u - 3, v - 3, u + 3, v + 3], fill=(255, 0, 255))
    (CACHE / "figure").mkdir(parents=True, exist_ok=True)
    img.save(CACHE / "figure" / f"{name}.png")
    print("figura", CACHE / "figure" / f"{name}.png")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rifai", action="store_true")
    ap.add_argument("--blocchi", help="solo i blocchi con questo prefisso, per esempio south_-600")
    ap.add_argument("--figura", nargs="+")
    ap.add_argument("--specie", action="store_true", help="solo specie e filari di alberi-rilievi.json, senza rifare le chiome")
    args = ap.parse_args()
    if args.specie:
        return save(gzip.decompress(OUT.read_bytes()))
    CACHE.mkdir(parents=True, exist_ok=True)
    if args.figura:
        return figure(args.figura[0], float(args.figura[1]), float(args.figura[2]), float(args.figura[3]) if len(args.figura) > 3 else 100)
    todo = [b for b in blocks() if not args.blocchi or f"{b[0]}_{b[1]}_{b[2]}".startswith(args.blocchi)]
    masks(todo, args.rifai)
    build(todo, args.rifai)


if __name__ == "__main__":
    main()
