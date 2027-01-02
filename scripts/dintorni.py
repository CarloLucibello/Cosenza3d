# /// script
# requires-python = ">=3.11"
# dependencies = ["city3d-tools", "affine", "certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7,<4", "rasterio>=1.4", "scikit-learn>=1.5",
#                 "scipy>=1.14", "shapely>=2.1,<3", "wasmtime>=40"]
# [tool.uv.sources]
# city3d-tools = { path = "../tools", editable = true }
# ///
"""What lies between the detailed sheets of the city and the edge of the valley.

uv run --script scripts/dintorni.py            # everything; each step keeps its result in .cache/dintorni and is not repeated
uv run --script scripts/dintorni.py --rifai suolo   # repeats a step (foto, chiome, suolo, case, alberi) and those after it

1. foto: the AGEA orthophoto of 2024 on a grid of 1 m, from the tiles in .cache/agea.
2. chiome: where the crowns are, learnt from the trees that scripts/alberi.py found inside the city.
3. suolo: valley.webp and its KTX2 versions, a drawing and not a copy of the photograph, which only says which of 40 tones the ground has at
   each place, once the roofs and the shading of the slopes are off, and which of 9 the woods. The tones are matched to those of the
   city, the crowns and the grain are invented, and the roads of OpenStreetMap go on top.
4. case: every house of EUBUCCO beyond the sheets as one to three rectangles, with height, roof and colour.
5. alberi: the crowns within REACH metres of the sheets.

Houses and trees go to public/data/dintorni.bin, read by scripts/dintorni-dati.mjs.
"""

import gzip
import importlib
import json
import math
import re
import ssl
import struct
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

import certifi
import numpy as np
import shapely
from affine import Affine
from PIL import Image, ImageDraw
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.features import rasterize
from rasterio.warp import reproject
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from shapely.geometry import box

from coordinate import EPSG, ORIGIN_E, ORIGIN_N, UTM_CRS

ROOT = Path(__file__).resolve().parents[1]
DATA, CACHE = ROOT / "public/data", ROOT / ".cache/dintorni"
VALLEY = (-6000, -10500, 6000, 6000)  # `valleyTile` in src/areas.ts
SHEET_BOUNDS = ((-3420, -3120, 750, 750), (-2300, -4660, 750, -2560), (420, -1380, 1680, 720), (-2700, -7060, 350, -4060))
SHEETS = shapely.union_all([box(*bounds) for bounds in SHEET_BOUNDS])
WIDTH, DEPTH = VALLEY[2] - VALLEY[0], VALLEY[3] - VALLEY[1]
AGEA = ("https://geoportale.agea.gov.it/image/rest/services/AgEA/Ortofoto_AgEA_2024/ImageServer/WMTS/tile/1.0.0/"
        "AgEA_Ortofoto_AgEA_2024/default/default028mm/{z}/{row}/{col}")
ZOOM, EDGE = 17, 20037508.342789244
AGENT = {"User-Agent": "python-urllib"}
Image.MAX_IMAGE_PIXELS = None


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def linear(srgb):
    v = np.asarray(srgb, np.float32) / 255
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4).astype(np.float32)


def encoded(light):
    v = np.clip(light, 0, 1)
    return np.round(255 * np.where(v <= .0031308, 12.92 * v, 1.055 * v ** (1 / 2.4) - .055)).astype(np.uint8)


def luma(rgb):
    return rgb @ np.array([.2126, .7152, .0722], np.float32)


def kept(name, make):
    """The result of a step, from .cache/dintorni when it is there."""
    path = CACHE / f"{name}.npy"
    if not path.exists():
        start = time.time()
        np.save(path, make())
        print(f"{name}: {time.time() - start:.0f} s", flush=True)
    return np.load(path, mmap_mode="r")


# ---------------------------------------------------------------- 1. the photograph
def tile(place):
    row, col = place
    path = ROOT / f".cache/agea/{ZOOM}-{row}-{col}.jpg"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(AGEA.format(z=ZOOM, row=row, col=col), headers=AGENT)
        with urllib.request.urlopen(request, timeout=60, context=ssl.create_default_context(cafile=certifi.where())) as answer:
            path.write_bytes(answer.read())
        time.sleep(.1)
    return np.asarray(Image.open(path).convert("RGB"))


def photograph():
    size = 2 * EDGE / 2 ** ZOOM
    to_web = Transformer.from_crs(EPSG, 3857, always_xy=True)
    xs, ys = to_web.transform([ORIGIN_E + x for x in (VALLEY[0], VALLEY[2]) for _ in "ab"], [ORIGIN_N - z for _ in "ab" for z in (VALLEY[1], VALLEY[3])])
    c0, c1 = (math.floor((v + EDGE) / size) for v in (min(xs) - 5, max(xs) + 5))
    r0, r1 = (math.floor((EDGE - v) / size) for v in (max(ys) + 5, min(ys) - 5))
    with ThreadPoolExecutor(4) as pool:
        parts = list(pool.map(tile, [(r, c) for r in range(r0, r1 + 1) for c in range(c0, c1 + 1)]))
    across = c1 - c0 + 1
    sheet = np.concatenate([np.concatenate(parts[k:k + across], 1) for k in range(0, len(parts), across)])
    out, pixel = np.zeros((3, DEPTH, WIDTH), np.uint8), size / 256
    reproject(np.moveaxis(sheet, 2, 0), out, src_crs="EPSG:3857", dst_crs=UTM_CRS, resampling=Resampling.cubic, num_threads=8,
              src_transform=Affine(pixel, 0, c0 * size - EDGE, 0, -pixel, EDGE - r0 * size),
              dst_transform=Affine(1, 0, ORIGIN_E + VALLEY[0], 0, -1, ORIGIN_N - VALLEY[1]))
    return np.moveaxis(out, 0, 2)


# ---------------------------------------------------------------- 2. the crowns
def halved(a, k=2):
    """Mean over squares of k cells."""
    rows, cols = a.shape[0] // k, a.shape[1] // k
    return a[:rows * k, :cols * k].reshape(rows, k, cols, k, *a.shape[2:]).mean(axis=(1, 3), dtype=np.float32)


def game_trees():
    """x, z, radius of the trees of scripts/alberi.py."""
    raw = gzip.decompress((DATA / "alberi.bin").read_bytes())
    n = struct.unpack_from("<I", raw, 4)[0]
    x, z = (np.cumsum(np.frombuffer(raw, "<i2", n, 8 + 2 * n * k)) * .25 for k in (0, 1))
    return np.column_stack([x, z, np.frombuffer(raw, np.uint8, n, 8 + 5 * n) * .05])


def crowns():
    """Chance that each square of 2 m is covered by a crown, 0-255."""
    from sklearn.ensemble import HistGradientBoostingClassifier
    light = halved(linear(kept("foto", photograph)))
    grey = luma(light)
    near, wide = (np.stack([ndi.gaussian_filter(light[..., k], s) for k in range(3)], -1) for s in (1.2, 6))
    spread = np.sqrt(np.maximum(ndi.gaussian_filter(np.log(grey + .01) ** 2, 2.5) - ndi.gaussian_filter(np.log(grey + .01), 2.5) ** 2, 0))
    layers = [np.log(near[..., k] + .01) for k in range(3)] + [near[..., 1] / (near.sum(-1) + .01), near[..., 2] / (near.sum(-1) + .01),
              np.log(luma(near) + .01) - np.log(luma(wide) + .01), np.log(luma(wide) + .01), wide[..., 1] / (wide.sum(-1) + .01), spread,
              np.log(grey + .01) - np.log(luma(near) + .01)]
    layers = np.stack(layers, -1).astype(np.float32)
    truth = Image.new("L", grey.shape[::-1])
    draw = ImageDraw.Draw(truth)
    for x, z, r in game_trees():
        u, v, r = (x - VALLEY[0]) / 2, (z - VALLEY[1]) / 2, r / 2
        draw.ellipse([u - r, v - r, u + r, v + r], fill=255)
    truth = np.asarray(truth) > 0
    rng, rects = np.random.default_rng(4), [(-3120, -2760, 500, 500), (-2000, -4300, 500, -2760), (500, -1100, 1400, 500), (-2400, -6700, 100, -4300)]
    picks = [np.column_stack([rng.integers((n - VALLEY[1]) // 2, (s - VALLEY[1]) // 2, m), rng.integers((w - VALLEY[0]) // 2, (e - VALLEY[0]) // 2, m)])
             for w, n, e, s in rects for m in [round((e - w) * (s - n) / 40)]]
    train, test = np.concatenate([picks[0], picks[1], picks[2]]), picks[3]
    model = HistGradientBoostingClassifier(max_iter=250, learning_rate=.08, min_samples_leaf=200)
    model.fit(layers[*train.T], truth[*train.T])
    guess = model.predict_proba(layers[*test.T])[:, 1]
    print(f"chiome: a Rende, fuori dall'addestramento, {(guess > .5).mean():.1%} coperto contro {truth[*test.T].mean():.1%}, "
          f"accordo {((guess > .5) == truth[*test.T]).mean():.1%}", flush=True)
    every = np.concatenate(picks)
    model.fit(layers[*every.T], truth[*every.T])
    with ThreadPoolExecutor(8) as pool:
        rows = list(pool.map(lambda r: model.predict_proba(r)[:, 1], layers))
    return np.round(np.array(rows) * 255).astype(np.uint8)


# ---------------------------------------------------------------- 3. the ground
FULL = (4096, 5632)  # pixels of the master texture, 2.93 m each; valley.webp and the phones take half of them per side
CLASSES = {"west": -3420, "north": -7060}  # `classGrid` in src/classi.ts, 2 m
# Albedo and mean brightness of the classes in src/suolo.ts, in the order of `groundKinds`.
ALBEDO = np.array([[.2, .2, .2], [.15, .15, .145], [.25, .235, .205], [.2, .195, .18], [.27, .245, .2], [.25, .18, .115], [.09, .12, .04], [.2, .17, .085]], np.float32)
SHEET_LUMA = np.array([.22, .26, .33, .28, .2, .25, .2, .235], np.float32)
CROWN = np.array([.066, .106, .036], np.float32)  # mean of the trees of src/vegetation.ts seen from afar
# Metres, as in scripts/streets.py and scripts/zone.py: a road has the same width on both sides of the edge of the sheets.
WIDTHS = dict(motorway=11, trunk=11, primary=9, secondary=8, tertiary=7.6, residential=5.1, living_street=4.5, service=3.7, unclassified=5, road=5, pedestrian=4,
              motorway_link=5, trunk_link=5, primary_link=5, secondary_link=5, tertiary_link=5, rail=3.8, narrow_gauge=3.1)
# src/stradeLontane.ts draws the railways and the roads wider than WIDE metres in the whole valley, the others up to LANES metres from the sheets, and
# both up to INNER metres inside their edge: `wide`, `laneReach` and `inner`.
WIDE, LANES, INNER = 6.5, 1500, 400
PLAIN, LINED, SINGLE, MOTORWAY, RAIL = range(5)  # `laneKinds`


def openstreetmap(name, kinds):
    """The ways of the whole valley with one of the tags, as pairs of tags and points."""
    path = ROOT / f".cache/osm/{name}.json"
    if not path.exists():
        to_wgs = Transformer.from_crs(EPSG, 4326, always_xy=True)
        lon, lat = to_wgs.transform([ORIGIN_E + x for x in (VALLEY[0], VALLEY[2]) for _ in "ab"], [ORIGIN_N - z for _ in "ab" for z in (VALLEY[1], VALLEY[3])])
        query = (f"[out:json][timeout:180][bbox:{min(lat) - .001:.5f},{min(lon) - .001:.5f},{max(lat) + .001:.5f},{max(lon) + .001:.5f}];"
                 f"({''.join(f'way[{k}];' for k in kinds)});out geom;")
        body = urllib.parse.urlencode({"data": query}).encode()
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(urllib.request.urlopen(urllib.request.Request("https://overpass-api.de/api/interpreter", body, AGENT), timeout=240).read())
    to_utm, found = Transformer.from_crs(4326, EPSG, always_xy=True), []
    for way in json.loads(path.read_text())["elements"]:
        if way["type"] == "way" and way["tags"].get("tunnel", "no") == "no":
            e, n = to_utm.transform([p["lon"] for p in way["geometry"]], [p["lat"] for p in way["geometry"]])
            found.append((way["tags"], np.column_stack([np.array(e) - ORIGIN_E, ORIGIN_N - np.array(n)])))
    return found


def download_roads():
    return openstreetmap("dintorni", ("highway", "waterway", "landuse", "natural", "leisure", "railway", "amenity=parking", "place=square"))


def rim(x, z):
    """Metres from the outer edge of the sheets, positive inside, along the axes as in the shader of the ground."""
    return np.maximum.reduce([np.minimum(np.minimum(x - w, e - x), np.minimum(z - n, s - z)) for w, n, e, s in (g for g in SHEET_BOUNDS)])


def lanes():
    """Roads and railways of the valley as (kind, width, points)."""
    found = []
    for tags, path in download_roads():
        kind = tags.get("highway") or tags.get("railway")
        if kind not in WIDTHS or tags.get("area") == "yes" or tags.get("service") in ("parking_aisle", "drive-through") or tags.get("covered") == "yes":
            continue
        width = 11 if tags.get("ref") == "SS107" else WIDTHS[kind]
        try:
            width = min(18, max(3, float(tags["width"].strip(" m"))))
        except (KeyError, ValueError):
            pass
        single = tags.get("oneway") == "yes" or tags.get("lanes") == "1" or tags.get("junction") == "roundabout"
        style = RAIL if "railway" in tags else MOTORWAY if kind == "motorway" else PLAIN if width < WIDE else SINGLE if single else LINED
        found.append((style, width, path, tags.get("bridge", "no") != "no"))
    return found


def near_lanes():
    """The parts that the shader draws. The bridges of the city have a deck of their own."""
    grown = lambda by: shapely.union_all([box(w - by, n - by, e + by, s + by) for w, n, e, s in SHEET_BOUNDS])
    inside, parts = grown(-INNER), []
    for style, width, path, bridge in lanes():
        shape = shapely.LineString(path).simplify(.3).intersection(box(*VALLEY) if width >= WIDE or style == RAIL else grown(LANES))
        shape = shape.difference(SHEETS) if bridge else shape if style == RAIL else shape.difference(inside)
        parts += [(style, width, np.array(line.coords)) for line in getattr(shape, "geoms", [shape]) if line.geom_type == "LineString" and line.length > 1]
    return parts


def outlines(around=VALLEY):
    """Houses of EUBUCCO as (id, height, polygon)."""
    import footprints
    return [(ident, float(height or 6), g) for ident, height, _, _, shape in footprints.records(around) if not shape.is_empty
            for g in getattr(shape, "geoms", [shape]) if g.geom_type == "Polygon" and g.area > 4]


def spread_match(source, target):
    """The linear map that gives `source` the mean and the covariance of `target`."""
    root = lambda m, p: (lambda v, w: w * np.maximum(v, 1e-9) ** p @ w.T)(*np.linalg.eigh(m))
    a, b = np.cov(source.T), np.cov(target.T)
    half, back = root(a, .5), root(a, -.5)
    matrix = back @ root(half @ b @ half, .5) @ back
    return source.mean(0), matrix.astype(np.float32), target.mean(0)


def city_look():
    """Linear colours of the ground of the city as src/suolo.ts shows them from the air, on the squares of 2 m of the classes, and the classes."""
    kinds = np.asarray(Image.open(DATA / "suolo.webp").convert("RGB"))[..., 0] & 7
    sheet = np.full((*kinds.shape, 3), np.nan, np.float32)
    for name, (w, n, e, s) in dict(rende=(-2700, -7060, 350, -4060), nord=(-2300, -4660, 750, -2560), est=(420, -1380, 1680, 720), collegamento=(-3420, -3120, 750, 750)).items():
        picture = linear(Image.open(DATA / f"{name}.webp").convert("RGB").resize(((e - w) // 2, (s - n) // 2), Image.Resampling.BOX))
        i, j = (n - CLASSES["north"]) // 2, (w - CLASSES["west"]) // 2
        part = sheet[i:i + picture.shape[0], j:j + picture.shape[1]]
        part[:] = picture[:part.shape[0], :part.shape[1]]
    share = np.clip(luma(sheet) / SHEET_LUMA[kinds], .45, 1.6)
    near = ALBEDO[kinds] * (1 + .8 * (share - 1))[..., None]
    return near + (sheet * np.array([1.05, .92, .68], np.float32) - near) * .55, kinds


def resized(field, size, how=Image.Resampling.BICUBIC):
    return np.asarray(Image.fromarray(np.asarray(field, np.float32), "F").resize(size, how), np.float32)


def soft(a, sigma):
    """Gaussian blur of a large raster, on a coarser one."""
    k = max(1, int(sigma / 2))
    rows, cols = (n // k * k for n in a.shape)
    return resized(ndi.gaussian_filter(halved(a[:rows, :cols], k) if k > 1 else a, sigma / k, truncate=3), a.shape[::-1], Image.Resampling.BILINEAR)


def normals(size):
    heights = np.fromfile(DATA / "valley.bin", "<i2").reshape(DEPTH // 30 + 1, WIDTH // 30 + 1) / 10
    gz, gx = np.gradient(ndi.gaussian_filter(heights, 1), 30)
    length = np.sqrt(1 + gx ** 2 + gz ** 2)
    return [resized(a / length, size) for a in (-gx, np.ones_like(gx), -gz)]


def painted(tones, where, count, blur):
    """Linear colours with `count` tones only: those that `tones`, in logarithms, has most where `where` is over one half. Each pixel takes the
    tone that prevails within `blur` pixels."""
    from sklearn.cluster import KMeans
    # The mean around a crown is that of the other crowns, not of the field it stands in, and the other way round.
    mass = np.maximum(ndi.gaussian_filter(where + 1e-3, blur / 2), 1e-3)
    even = np.stack([ndi.gaussian_filter(tones[..., k] * (where + 1e-3), blur / 2) / mass for k in range(3)], -1).reshape(-1, 3)
    sample = even[np.random.default_rng(3).choice(np.flatnonzero(where.ravel() > .5), 120000)]
    palette = KMeans(count, n_init=2, random_state=7).fit(sample).cluster_centers_.astype(np.float32)
    nearest = cKDTree(palette).query(even, workers=16)[1].reshape(where.shape).astype(np.uint8)
    best, chosen = np.full(where.shape, -1, np.float32), np.zeros(where.shape, np.uint8)
    with ThreadPoolExecutor(8) as pool:
        for k, share in enumerate(pool.map(lambda k: ndi.gaussian_filter((nearest == k).astype(np.float32), blur, truncate=3), range(count))):
            chosen[share > best] = k
            best = np.maximum(best, share)
    flat = np.exp(palette)[chosen]
    return np.stack([ndi.gaussian_filter(flat[..., k], .55) for k in range(3)], -1)


def grain(shape):
    """Noise of unit spread, from tufts to stretches of a hundred metres."""
    rng, total = np.random.default_rng(17), 0
    for metres, weight in ((6, .8), (15, .7), (40, .7), (130, .6)):
        rows, cols = (max(2, round(n * WIDTH / FULL[0] / metres)) for n in shape)
        total = total + weight * resized(rng.standard_normal((rows, cols)), shape[::-1])
    return total / total.std()


def drawn_crowns(wood):
    """Light and shade of the crowns of a wood, invented: each pixel belongs to the nearest of a jittered grid of trees."""
    rng, step = np.random.default_rng(31), 7.6 * FULL[0] / WIDTH
    grid = np.stack(np.meshgrid(np.arange(0, FULL[0], step), np.arange(0, FULL[1], step * .87)), -1)
    grid[1::2, :, 0] += step / 2
    trees = (grid + rng.uniform(-.34 * step, .34 * step, grid.shape)).reshape(-1, 2)
    own = rng.uniform(.8, 1.22, len(trees)).astype(np.float32)
    rows, cols = np.nonzero(wood > .02)
    away, which = cKDTree(trees).query(np.column_stack([cols + .5, rows + .5]), workers=16)
    light = np.ones(wood.shape, np.float32)
    light[rows, cols] = own[which] * (1.24 - .5 * smooth(away / step, .15, .75))
    return light


def quarries(bright, away, color):
    """Quarries and landslips: large stretches of pale bare ground away from the houses. A single grey tone would look like a cloud lying on
    the slope: they take the colour of dry earth, and the steps of the benches along the contour lines."""
    pale = ndi.gaussian_filter(bright, 1) > .4
    labels, count = ndi.label(ndi.binary_opening(pale & (away > 12), iterations=1))
    square, every = (WIDTH / FULL[0]) ** 2, np.arange(1, count + 1)
    # A pale stretch on the flat is a dry field or a yard.
    steep = ndi.mean(1 - ndi.gaussian_filter(normals(FULL)[1], 6), labels, every)
    chosen = every[(ndi.sum_labels(np.ones_like(bright), labels, every) * square > 3500) & (steep > .012)]
    found = ndi.binary_fill_holes(np.isin(labels, chosen))
    print(f"cave e frane: {len(chosen)}, {found.sum() * square / 1e4:.0f} ettari", flush=True)
    share = ndi.gaussian_filter(ndi.binary_dilation(found, iterations=2).astype(np.float32), .8)[..., None]
    heights = resized(np.fromfile(DATA / "valley.bin", "<i2").reshape(DEPTH // 30 + 1, WIDTH // 30 + 1) / 10, FULL)
    rng = np.random.default_rng(23)
    wobble, dust = (resized(rng.standard_normal((round(FULL[1] / k), round(FULL[0] / k))), FULL) for k in (9, 3))
    bench = (heights + 1.1 * wobble) / 7
    bench = np.abs(bench - np.floor(bench) - .5) * 2
    tone = np.clip(bright, .2, .45) ** .7 * .64 * (1 + .16 * smooth(bench, .5, 1) - .3 * smooth(1 - bench, .72, 1) + .09 * dust + .06 * wobble)
    return color + share * (tone[..., None] * np.array([1.24, 1, .63], np.float32) - color)


def ground():
    scale = FULL[0] / WIDTH
    photo = kept("foto", photograph)
    light = linear(photo)
    small = lambda a: np.stack([resized(a[..., k], FULL, Image.Resampling.LANCZOS) for k in range(3)], -1)
    crown = np.asarray(Image.fromarray(np.asarray(kept("chiome", crowns))).resize(FULL, Image.Resampling.BOX), np.float32) / 255
    # The smooth dark woods of the hills have none of the texture of the trees of the city, but no field is as dark and green.
    dark = np.stack([resized(light[..., k], FULL, Image.Resampling.BOX) for k in (0, 1)], -1)
    dark = np.stack([ndi.gaussian_filter(dark[..., k], 1.5) for k in (0, 1)], -1)
    dark = smooth(dark[..., 1] / (dark[..., 0] + .005), 1.25, 1.6) * (1 - smooth(dark[..., 1], .085, .125))
    wood = np.maximum(smooth(crown, .18, .6), dark)

    # The slope shading of a June morning comes off: the game lights the hills itself.
    up = normals(FULL)
    tone = np.log(np.maximum(resized(luma(light), FULL, Image.Resampling.BOX), .004))
    shade = np.zeros(FULL[::-1], np.float32)
    for share in (wood, 1 - wood):
        weight = ndi.gaussian_filter(share, 8)[::8, ::8]
        level = (ndi.gaussian_filter(tone * share, 8)[::8, ::8] / np.maximum(weight, .05))
        rows = np.column_stack([up[0][::8, ::8].ravel(), up[2][::8, ::8].ravel(), np.ones(level.size)]) * weight.reshape(-1, 1)
        slope = np.linalg.lstsq(rows, (level * weight).ravel(), rcond=None)[0]
        print("luce sui versanti (est, sud):", slope[:2].round(2), flush=True)
        shade += share * (slope[0] * up[0] + slope[1] * up[2])

    # Roofs lie up to 8 m from their outlines: the ground around the houses is made up from what surrounds them.
    houses = Image.new("L", (WIDTH, DEPTH))
    draw = ImageDraw.Draw(houses)
    for _, _, g in outlines():
        draw.polygon([(x - VALLEY[0], z - VALLEY[1]) for x, z in g.exterior.coords], fill=255)
    away = ndi.distance_transform_edt(np.asarray(houses) == 0).astype(np.float32)
    grey, chroma = luma(light), light[..., 0] / (light[..., 2] + .02)
    roof = (away < 9) & ((away < 2) | (grey > .42) | (chroma > 1.5) & (grey > .12) | (grey < .035) & (away < 6))
    roof &= (np.asarray(kept("chiome", crowns)).repeat(2, 0).repeat(2, 1) < 100) | (away < 1)
    # Nor do the roads stay, wider and softer than the true ones: the shader or the last step below draw them again.
    traced = Image.new("L", (WIDTH, DEPTH))
    draw = ImageDraw.Draw(traced)
    for style, width, path, _ in lanes():
        margin = 9 if style in (MOTORWAY, RAIL) else 7 if width > 6.5 else 5
        draw.line([(x - VALLEY[0], z - VALLEY[1]) for x, z in path], fill=255, width=round(width + margin), joint="curve")
    roof |= np.asarray(traced) > 0
    open_ = (~roof).astype(np.float32)
    layers = [light[..., k] * open_ for k in range(3)] + [open_]
    total = mass = 0
    for sigma in (4, 12, 40):
        with ThreadPoolExecutor(4) as pool:
            *colour, weight = pool.map(lambda a: soft(a, sigma), layers)
        need = np.clip(1 - mass / .08, 0, 1)
        total = total + need[..., None] * np.stack(colour, -1)
        mass = mass + need * weight
    light = np.where(roof[..., None], total / np.maximum(mass, 1e-4)[..., None], light)
    print("tetti tolti dal suolo", flush=True)

    # The colours of the photograph take the mean and the spread of those of the city, crowns and ground apart.
    look, kinds = city_look()
    i, j = (CLASSES["north"] - VALLEY[1]) // 2, (CLASSES["west"] - VALLEY[0]) // 2
    here = halved(light)[i:i + kinds.shape[0], j:j + kinds.shape[1]]
    leaves = ndi.maximum_filter(np.asarray(kept("chiome", crowns))[i:i + kinds.shape[0], j:j + kinds.shape[1]], 3)
    clear = np.isfinite(look[..., 0]) & (leaves < 60) & (kinds > 0)
    pick = np.random.default_rng(1).choice(np.flatnonzero(clear), 400000, replace=False)
    log = lambda a: np.log(np.maximum(a, .004))
    middle, matrix, target = spread_match(log(here.reshape(-1, 3)[pick]), log(look.reshape(-1, 3)[pick]))
    print("toni del suolo:", np.exp(middle).round(3), "->", np.exp(target).round(3), flush=True)
    base = log(small(light)) - shade[..., None]
    field = (base - middle) @ (matrix * 1.12).T + target
    canopy = wood[..., None] > .5
    middle = (base * canopy).sum((0, 1)) / canopy.sum()
    leaf = np.log(CROWN) + (base - middle) @ (.45 * np.full((3, 3), 1 / 3, np.float32) + .35 * np.eye(3, dtype=np.float32))
    # From here on the picture is drawn again: the photograph only says which tone each place takes.
    color = painted(field, 1 - wood, 40, 1.3)
    # The meadows of the city are never this green.
    color[..., 1] = np.minimum(color[..., 1], 1.28 * color[..., 0] + .012)
    color *= 1 + grain(FULL[::-1])[..., None] * np.array([.1, .085, .075], np.float32)
    color = quarries(luma(small(light)) * (1 - wood), resized(away, FULL, Image.Resampling.BOX), color)
    color += (painted(leaf, wood, 9, 4) * drawn_crowns(wood)[..., None] - color) * wood[..., None]
    # Less light reaches the ground at the foot of a house.
    color *= (1 - .3 * np.exp(-np.maximum(resized(away, FULL, Image.Resampling.BOX) - 1, 0) / 3.5) * (1 - wood))[..., None]

    # Roads, tracks, railways, car parks and rivers, drawn twice as large and averaged.
    over = Image.new("RGBA", (2 * FULL[0], 2 * FULL[1]), (0, 0, 0, 0))
    draw = ImageDraw.Draw(over)
    at = lambda path: [((x - VALLEY[0]) * scale * 2, (z - VALLEY[1]) * scale * 2) for x, z in path]
    ways = download_roads()
    for tags, path in ways:
        if tags.get("amenity") == "parking" and tags.get("parking") != "underground" and len(path) > 3:
            draw.polygon(at(path), fill=(133, 129, 120, 150))
        elif tags.get("natural") == "water" and len(path) > 3:
            draw.polygon(at(path), fill=(88, 108, 108, 215))
        elif tags.get("leisure") == "pitch" and len(path) > 3 and shapely.Polygon(path).area > 2500:
            draw.polygon(at(path), fill=(98, 128, 66, 200))
    for tags, path in ways:
        # The rivers of the city end at the edge of its sheets, as wide as here.
        if tags.get("waterway") in ("river", "stream", "canal"):
            width = {"Crati": 15, "Campagnano": 8}.get(tags.get("name"), 7 if tags["waterway"] == "river" else 3.5)
            draw.line(at(path), fill=(88, 106, 104, 215 if width > 5 else 150), width=max(2, round(width * scale * 2)), joint="curve")
    for tags, path in ways:
        if tags.get("highway") == "track":
            draw.line(at(path), fill=(173, 165, 132, 130), width=max(2, round(2.8 * scale * 2)), joint="curve")
    # Near the city the shader draws the roads. The compressed files keep five bits of each colour: greys between two steps turn purple.
    beyond = Image.new("RGBA", over.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(beyond)
    for style, width, path, _ in lanes():
        if width >= WIDE or style == RAIL:
            continue
        draw.line(at(path), fill=(107, 107, 99, 235), width=max(2, round(width * scale * 2)), joint="curve")
    xs, zs = (VALLEY[0] + (np.arange(over.size[0]) + .5) / scale / 2, VALLEY[1] + (np.arange(over.size[1]) + .5) / scale / 2)
    share = smooth(-rim(xs[None, :], zs[:, None]), LANES - 100, LANES)
    beyond.putalpha(Image.fromarray(np.round(np.asarray(beyond.getchannel("A")) * share).astype(np.uint8)))
    over.alpha_composite(beyond)
    over = np.asarray(over.convert("RGBa").resize(FULL, Image.Resampling.BOX).convert("RGBA"))
    alpha = over[..., 3:].astype(np.float32) / 255
    return encoded(color + (linear(over[..., :3]) - color) * alpha)


def write_ground():
    """The master for computers, half of it for phones, and valley.webp for the other scripts and for browsers that cannot read the others."""
    if (CACHE / "suolo.npy").exists() and (DATA / "computer/valley.ktx2").exists():
        return
    phones = importlib.import_module("ortofoto-telefono")
    master = Image.fromarray(np.asarray(kept("suolo", ground)))
    half = master.resize((FULL[0] // 2, FULL[1] // 2), Image.Resampling.LANCZOS)
    half.save(DATA / "valley.webp", quality=80, method=5)
    print("valley.webp:", (DATA / "valley.webp").stat().st_size // 1000, "kB", flush=True)
    phones.encoder()
    with ProcessPoolExecutor(2) as pool:
        print(*pool.map(phones.write, (half, master), (DATA / "telefono/valley.ktx2", DATA / "computer/valley.ktx2")), sep="\n", flush=True)


# ---------------------------------------------------------------- 4. the houses
LIDAR = (-4280, -5660, 3600, 3340)  # west, north, east, south of the survey in .cache/lidar
CELL = .5  # m, of the raster on which an outline is cut into rectangles


def turned(points, angle):
    c, s = math.cos(angle), math.sin(angle)
    return points @ np.array([[c, -s], [s, c]])


def widest(mask):
    """The largest rectangle of true cells, as (top, left, bottom, right)."""
    best, found, heights = 0, None, np.zeros(mask.shape[1] + 1, int)
    for row, line in enumerate(mask):
        heights[:-1] = np.where(line, heights[:-1] + 1, 0)
        stack = []
        for col, h in enumerate(heights):
            start = col
            while stack and stack[-1][1] >= h:
                start, tall = stack.pop()
                if tall * (col - start) > best:
                    best, found = tall * (col - start), (row + 1 - tall, start, row + 1, col)
            stack.append((start, h))
    return best, found


def rectangles(poly):
    """One to three rectangles with the shape of an outline: centre, width, depth and direction of the width, the longer side."""
    sides = np.diff(np.array(poly.exterior.coords), axis=0)
    angles = np.arctan2(sides[:, 1], sides[:, 0])
    angle = np.angle((np.hypot(*sides.T) ** 2 * np.exp(4j * angles)).sum()) / 4
    local = shapely.transform(poly, lambda p: turned(p, angle))
    x0, z0, x1, z1 = local.bounds
    if (x1 - x0) * (z1 - z0) * .89 < poly.area:
        # The same area as the outline.
        k = math.sqrt(poly.area / ((x1 - x0) * (z1 - z0)))
        found = [((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) * k, (z1 - z0) * k)]
    else:
        step = max(CELL, math.sqrt((x1 - x0) * (z1 - z0)) / 90)
        cols, rows = (max(1, math.ceil((b - a) / step)) for a, b in ((x0, x1), (z0, z1)))
        mask = rasterize([local], (rows, cols), transform=Affine(step, 0, x0, 0, step, z0)).astype(bool)
        free, found = mask.copy(), []
        for _ in range(3):
            # Rectangles may overlap where the wings of a house meet, but each must add something of its own.
            size, place = max((widest(m) for m in (free, mask & ndi.binary_dilation(free, iterations=2))), key=lambda f: f[0])
            if not place:
                break
            top, left, bottom, right = place
            added = free[top:bottom, left:right].sum()
            if found and added < max(.08 * mask.sum(), 14 / step ** 2):
                break
            if min(bottom - top, right - left) * step >= 2.5 or not found:
                found.append((x0 + (left + right) / 2 * step, z0 + (top + bottom) / 2 * step, (right - left) * step, (bottom - top) * step))
            free[top:bottom, left:right] = False
        if not found:
            return []
    result = []
    for x, z, w, d in found:
        (cx, cz), = turned(np.array([[x, z]]), -angle)
        result.append((cx, cz, w, d, angle) if w >= d else (cx, cz, d, w, angle + math.pi / 2))
    return result


def roof_colours(window):
    """Colour of each roof in a window of houses and whether it is not of tiles, by scripts/colori.py."""
    import colori
    colori.ZOOM, colori.TILES, colori.STEP = ZOOM, ROOT / ".cache/agea", .8
    houses, wanted = window
    sheet = colori.Sheet([dict(id="", ring=ring) for ring in houses])
    offsets = sheet.offsets(np.array([np.mean(ring, 0) for ring in houses]))
    found = []
    for k in wanted:
        colour = sheet.read(dict(ring=houses[k]), offsets[k])
        found.append(None if colour is None else colori.material(colour))
    return found


def storeys(tags, rng):
    """Storeys of a building of OpenStreetMap, or None when its tags do not tell them."""
    try:
        return float(tags["building:levels"])
    except (KeyError, ValueError):
        return {"apartments": rng.integers(5, 9), "university": rng.integers(4, 7)}.get(tags["building"])


def measured_heights(shapes, guesses, told):
    """Heights by the LiDAR where it reaches, then by the storeys `told`, elsewhere drawn from the measured houses that look alike."""
    import buildings
    from sklearn.ensemble import ExtraTreesRegressor
    area = shapely.area(shapes)
    bounds = shapely.bounds(shapes)
    inside = np.array([shapely.within(g, box(*LIDAR).buffer(-10)) for g in shapes])
    heights = np.full(len(shapes), np.nan)
    known = np.flatnonzero(inside)
    found = buildings.overall([shapes[k] for k in known], [np.nan] * len(known), LIDAR)
    gone = np.zeros(len(shapes), bool)
    for k, h in zip(known, found):
        gone[k] = h is None
        heights[k] = np.nan if h is None else h
    centre = shapely.get_coordinates(shapely.centroid(shapes))
    around = shapely.STRtree(shapely.points(centre))
    a, b = around.query(shapely.buffer(shapely.points(centre), 90))
    count, built = np.bincount(a, minlength=len(shapes)), np.bincount(a, area[b], minlength=len(shapes))
    long, short = np.maximum(*(bounds[:, 2:] - bounds[:, :2]).T), np.minimum(*(bounds[:, 2:] - bounds[:, :2]).T)
    features = np.column_stack([np.log(area), 16 * area / shapely.length(shapes) ** 2, guesses, count, built, built / count, long, short])
    good = np.isfinite(heights)
    model = ExtraTreesRegressor(60, min_samples_leaf=5, n_jobs=16, random_state=3).fit(features[good], heights[good])
    # One tree of the forest for each house keeps the spread of the real heights, which their mean would lose.
    guess = np.stack([t.predict(features.astype(np.float32)) for t in model.estimators_])[np.random.default_rng(8).integers(0, 60, len(shapes)), np.arange(len(shapes))]
    print(f"altezze: {good.sum()} dal LiDAR ({np.percentile(heights[good], [10, 50, 90]).round(1)} m), {(~good & ~gone).sum()} stimate "
          f"({np.percentile(guess[~good & ~gone], [10, 50, 90]).round(1)} m), {gone.sum()} sagome senza edificio", flush=True)
    return np.where(good, heights, np.where(np.isfinite(told), told * 3.1 + 1, guess)), gone


def houses():
    """Rows of rectangles: house, x, z, width, depth, direction, height of the eaves, roof kind (0 flat, 1 hipped, 2 gabled), red, green, blue of the
    roof."""
    import buildings
    everything = outlines()
    dropped = {ident for ident, edit in json.loads((ROOT / "scripts/building_overrides.json").read_text()).items() if edit.get("exclude")}
    everything = [e for e in everything if e[0] not in dropped]
    # OpenStreetMap has some houses that EUBUCCO lacks, and tells flats and university buildings from the others.
    rng, tree = np.random.default_rng(5), shapely.STRtree([g for *_, g in everything])
    told = np.full(len(everything), np.nan)
    extra = []
    for tags, path in openstreetmap("edifici", ("building",)):
        g = shapely.Polygon(path).buffer(0) if len(path) > 3 else shapely.Polygon()
        if g.geom_type != "Polygon" or g.area < 15 or tags["building"] in ("roof", "construction"):
            continue
        over = [k for k in tree.query(g, predicate="intersects") if everything[k][2].intersection(g).area > .3 * min(g.area, everything[k][2].area)]
        floors = storeys(tags, rng)
        if floors:
            told[over] = floors
        if not over:
            extra.append(("", (floors or 2) * 3.1, g))
            told = np.append(told, floors or np.nan)
    everything += extra
    print(f"OpenStreetMap: {len(extra)} sagome in più, {np.isfinite(told).sum()} con i piani", flush=True)
    shapes = np.array([g for *_, g in everything])
    heights, gone = measured_heights(shapes, np.array([h for _, h, _ in everything]), told)
    chosen = shapely.within(shapes, box(*VALLEY).buffer(-25)) & ~shapely.intersects(shapes, SHEETS) & ~gone & (shapely.area(shapes) > 12)
    chosen = np.flatnonzero(chosen)
    middles = shapely.get_coordinates(shapely.centroid(shapes))
    cells, windows = {}, []
    for k in chosen:
        cells.setdefault(tuple((middles[k] // 500).astype(int)), []).append(k)
    for (i, j), members in cells.items():
        near = np.flatnonzero(np.all((middles > np.array([i, j]) * 500 - 150) & (middles < np.array([i + 1, j + 1]) * 500 + 150), axis=1))
        at = {k: n for n, k in enumerate(near)}
        windows.append(([np.array(shapes[k].exterior.coords)[:-1].tolist() for k in near], [at[k] for k in members]))
    with ProcessPoolExecutor(14) as pool:
        read = list(pool.map(roof_colours, windows, chunksize=2))
    colours = {k: c for members, found in zip(cells.values(), read) for k, c in zip(members, found)}
    print(f"tetti: {sum(c is not None for c in colours.values())} colori letti su {len(chosen)}", flush=True)
    rng = np.random.default_rng(21)
    tiles, others = ([c[0] for c in colours.values() if c and c[1] == flag] for flag in (False, True))
    # The outlines that a road runs through are mistakes of one map or the other.
    street = shapely.union_all([shapely.LineString(path).buffer(width / 2) for style, width, path, _ in lanes() if style != RAIL and width >= 5])
    shapely.prepare(street)
    rows = []
    for k in chosen:
        poly, h = shapes[k], float(np.clip(heights[k], 3, 45))
        if street.intersects(poly) and street.intersection(poly).area > .3 * poly.area:
            continue
        colour, plain = colours[k] or ((others, True) if rng.random() < (.75 if poly.area > 450 else .3) else (tiles, False))
        if isinstance(colour, list):
            colour = colour[rng.integers(len(colour))]
        kind = 0 if plain or poly.area > 900 or h > 17 else 1 if rng.random() < .6 else 2
        for part, (x, z, w, d, angle) in enumerate(rectangles(poly)):
            # Where nothing was measured half of the wings are a storey or two lower than the body of the house.
            own = h if not part or rng.random() < .45 else max(2.9, h - 3.1 * rng.integers(1, 3))
            rows.append((k, x, z, w, d, angle % math.pi, own, kind, *(int(colour[n:n + 2], 16) for n in (1, 3, 5))))
    rows = np.array(rows, np.float32)
    # The survey tells the wings apart. Its height is that of the middle of the roof: the eaves of a pitched one are lower.
    c, s = np.cos(rows[:, 5:6]) / 2, np.sin(rows[:, 5:6]) / 2
    across = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]])
    corners = np.stack([rows[:, 1:2] + c * across[:, 0] * rows[:, 3:4] - s * across[:, 1] * rows[:, 4:5],
                        rows[:, 2:3] + s * across[:, 0] * rows[:, 3:4] + c * across[:, 1] * rows[:, 4:5]], -1)
    blocks = shapely.polygons(corners)
    known = np.flatnonzero(shapely.within(blocks, box(*LIDAR).buffer(-10)))
    found = buildings.overall([blocks[n] for n in known], [np.nan] * len(known), LIDAR)
    seen = np.ones(len(rows), bool)
    for n, h in zip(known, found):
        if h is None:
            seen[n] = not n or rows[n - 1, 0] != rows[n, 0]  # the body of the house stays
        elif np.isfinite(h):
            rows[n, 6] = np.clip(h, 2.6, 45)
    rows = rows[seen]
    pitched = (rows[:, 7] > 0) & (rows[:, 4] <= 16)
    rows[:, 6] = np.maximum(2.6, rows[:, 6] - np.where(pitched, .55 * np.minimum(3.4, rows[:, 4] / 2 * .33), 0))
    print(f"case: {len(chosen)} sagome, {len(rows)} rettangoli", flush=True)
    return rows


# ---------------------------------------------------------------- 5. the trees
REACH, SPACING = 1500, 7.5  # m beyond the sheets, m between the trees inside a wood
KINDS = dict(broadleaf=0, olive=3, poplar=4)


def trees():
    """Rows of trees: x, z, height, radius of the crown, kind as in src/vegetation.ts."""
    chance = np.asarray(kept("chiome", crowns))
    mask = np.asarray(Image.fromarray(chance).resize((WIDTH, DEPTH), Image.Resampling.BICUBIC)) > 110
    houses = Image.new("L", (WIDTH, DEPTH))
    draw = ImageDraw.Draw(houses)
    for _, _, g in outlines():
        draw.polygon([(x - VALLEY[0], z - VALLEY[1]) for x, z in g.exterior.coords], fill=255)
    clear = np.asarray(houses) == 0
    houses = ndi.distance_transform_edt(clear).astype(np.float32)
    traced = Image.new("L", (WIDTH, DEPTH))
    draw = ImageDraw.Draw(traced)
    for style, width, path, _ in lanes():
        draw.line([(x - VALLEY[0], z - VALLEY[1]) for x, z in path], fill=255, width=round(width + (2 if style == RAIL else 0)) + 4, joint="curve")
    mask &= clear & (np.asarray(traced) == 0)
    sheets = rasterize([SHEETS], mask.shape, transform=Affine(1, 0, VALLEY[0], 0, 1, VALLEY[1])).astype(bool)
    beyond = ndi.distance_transform_edt(~sheets).astype(np.float32)
    mask &= (beyond > 0) & (beyond < REACH)
    deep = ndi.distance_transform_edt(mask).astype(np.float32)
    # Lone trees and rows stand at the middle of their crowns; the inside of a wood has no middle, and takes a jittered grid.
    peak = (deep > 1.4) & (deep < 5.5) & (deep >= ndi.maximum_filter(deep, footprint=np.hypot(*np.mgrid[-3:4, -3:4]) <= 3.2))
    marks, n = ndi.label(peak, np.ones((3, 3)))
    alone = np.array(ndi.center_of_mass(peak, marks, np.arange(1, n + 1)))[:, ::-1] + .5
    rng = np.random.default_rng(12)
    grid = np.stack(np.meshgrid(np.arange(0, WIDTH, SPACING), np.arange(0, DEPTH, SPACING * .87)), -1)
    grid[1::2, :, 0] += SPACING / 2
    grid = grid.reshape(-1, 2) + rng.uniform(-2.2, 2.2, (grid.size // 2, 2))
    at = lambda a, p: a[np.clip(p[:, 1].astype(int), 0, DEPTH - 1), np.clip(p[:, 0].astype(int), 0, WIDTH - 1)]
    inside = grid[at(deep, grid) >= 5.5]
    places = np.concatenate([alone, inside])
    wood = np.arange(len(places)) >= len(alone)
    radius = np.where(wood, rng.uniform(3.6, 5.6, len(places)), np.clip(at(deep, places) * 1.12, 1.6, 6))
    height = np.where(wood, rng.uniform(8.5, 14.5, len(places)), np.clip(2.6 + 1.75 * radius + rng.uniform(-1, 1.6, len(places)), 3, 14))
    # No branch reaches over the two metres beside a road, nor into a wall: a crown shrinks a little to fit, or the tree goes.
    ways = [(shapely.LineString(path), width / 2 + (1 if style == RAIL else 0) + 2) for style, width, path, _ in lanes()]
    spots = shapely.points(places + np.array(VALLEY[:2]))
    tree, way = shapely.STRtree([line for line, _ in ways]).query(spots, predicate="dwithin", distance=20)
    room = at(houses, places) - .3
    np.minimum.at(room, tree, shapely.distance(spots[tree], np.array([line for line, _ in ways])[way]) - np.array([half for _, half in ways])[way] - .5)
    kept_ = room > .62 * radius
    places, wood, height, radius = places[kept_], wood[kept_], height[kept_], np.minimum(radius, room)[kept_]
    # Small pale crowns in the open are olives.
    photo = linear(kept("foto", photograph)[places[:, 1].astype(int).clip(0, DEPTH - 1), places[:, 0].astype(int).clip(0, WIDTH - 1)])
    olive = ~wood & (radius < 3.4) & (luma(photo) > .055)
    height[olive] = np.clip(1.6 * radius[olive] + 1.2, 2.8, 6)
    kind = np.where(olive, KINDS["olive"], np.where(~wood & (rng.random(len(places)) < .06), KINDS["poplar"], KINDS["broadleaf"]))
    places = places + np.array(VALLEY[:2])
    print(f"alberi: {len(places)}, {len(alone)} isolati o in filare, {olive.sum()} olivi", flush=True)
    return np.column_stack([places, height, radius, kind]).astype(np.float32)


def write_things():
    """dintorni.bin: "DIN2", how many rectangles, trees, roads and points of the roads, then a column after the other. Read by
    scripts/dintorni-dati.mjs."""
    rows, plants = np.asarray(kept("case", houses)), np.asarray(kept("alberi", trees))
    # Neighbours in the file are neighbours on the ground, which makes the differences small.
    first = np.flatnonzero(np.r_[True, np.diff(rows[:, 0]) != 0])
    place = {rows[k, 0]: (int(rows[k, 1] // 250), int(rows[k, 2] // 250), rows[k, 2]) for k in first}
    rows = rows[sorted(range(len(rows)), key=lambda k: (*place[rows[k, 0]], rows[k, 0]))]
    plants = plants[np.lexsort((plants[:, 0], plants[:, 1] // 20, plants[:, 0] // 250))]
    start = np.r_[True, np.diff(rows[:, 0]) != 0]
    whole = lambda a, step, kind: np.round(a / step).astype(kind).tobytes()
    steps = lambda a, step: np.diff(np.round(a / step).astype(np.int32), prepend=0).astype("<i2").tobytes()
    columns = [steps(rows[:, 1], .25), steps(rows[:, 2], .5), whole(rows[:, 3], .1, "<u2"), whole(rows[:, 4], .1, "<u2"), whole(rows[:, 5], math.pi / 1024, "<u2"),
               whole(rows[:, 6], .25, np.uint8), (rows[:, 7].astype(np.uint8) + 128 * start).astype(np.uint8).tobytes(), rows[:, 8:].T.astype(np.uint8).tobytes(),
               steps(plants[:, 0], .25), steps(plants[:, 1], .5), whole(plants[:, 2], .1, np.uint8), whole(plants[:, 3], .05, np.uint8), plants[:, 4].astype(np.uint8).tobytes()]
    roads = sorted(near_lanes(), key=lambda lane: (lane[2][0, 0] // 500, lane[2][0, 1]))
    points = np.concatenate([path for *_, path in roads])
    columns += [np.array([r[0] for r in roads], np.uint8).tobytes(), whole(np.array([r[1] for r in roads]), .1, np.uint8), np.array([len(r[2]) for r in roads], "<u2").tobytes(),
                steps(points[:, 0], .26), steps(points[:, 1] + 2250, .26)]  # 16 bits hold the whole depth of the valley, 16.5 km
    (DATA / "dintorni.bin").write_bytes(gzip.compress(b"DIN2" + struct.pack("<IIII", len(rows), len(plants), len(roads), len(points)) + b"".join(columns), 9, mtime=0))
    print(f"dintorni.bin: {(DATA / 'dintorni.bin').stat().st_size // 1000} kB, {len(rows)} rettangoli, {len(plants)} alberi, {len(roads)} strade di {len(points)} punti", flush=True)


STEPS = {"foto": ["foto"], "chiome": ["chiome"], "suolo": ["suolo"], "case": ["case"], "alberi": ["alberi"]}


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    if sys.argv[1:2] == ["--rifai"]:
        for name in list(STEPS)[list(STEPS).index(sys.argv[2]):]:
            for part in STEPS[name]:
                (CACHE / f"{part}.npy").unlink(missing_ok=True)
        if not (CACHE / "suolo.npy").exists():
            (DATA / "computer/valley.ktx2").unlink(missing_ok=True)
    if "--bozza" in sys.argv:
        return kept("suolo", ground)
    write_ground()
    write_things()


if __name__ == "__main__":
    main()
