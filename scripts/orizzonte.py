#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2.0", "rasterio>=1.4", "pyproj>=3.7", "scipy>=1.14", "numba>=0.61",
#                 "pillow>=11", "duckdb>=1.2", "shapely>=2.1"]
# ///
"""The mountains beyond the ground of the game: a ring of terrain up to 78 km away, with its colour and its relief.

    uv run --script scripts/orizzonte.py            everything
    uv run --script scripts/orizzonte.py --colore   only the colour, after a change to valley.webp
    uv run --script scripts/orizzonte.py --chiudi   only the holes in the existing mesh

Heights come from TINITALY, colours from Sentinel-2. The mesh spends its triangles where they show from the flight area:
what counts is the error as an angle, and crests against the sky count most. The two images are polar, around the centre
of the valley: a texel is as wide as it looks from there. docs/orizzonte.md describes the method.
"""

from __future__ import annotations

import gzip
import json
import math
import ssl
import sys
import urllib.parse
import urllib.request
import warnings
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import certifi
import numba
import numpy as np
import rasterio
from affine import Affine
from PIL import Image
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.warp import reproject
from rasterio.windows import from_bounds
from scipy.ndimage import binary_dilation, gaussian_filter, map_coordinates
from scipy.spatial import Delaunay

from coordinate import EPSG, ORIGIN_E, ORIGIN_N, UTM_CRS
from orizzonte_maglia import chiudi_fori

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/orizzonte"
DATA = ROOT / "public/data"
VALLEY = (-6000, -10500, 6000, 6000)  # `valleyTile` in src/areas.ts
HUB = (0.0, -2250.0)  # its centre, and that of the polar images
WORLD = (-87000, -89250, 87000, 84750)  # local bounds of the working grid, the square around the disc
STEP = 30
REACH = 78000.0  # the ring ends here, behind Pollino
INNER = 5900.0  # where the polar images begin, just inside the border of the valley
CEILING = 550.0  # highest flight, src/flight.ts
PARTS = ((-3120, -2760, 500, 500), (-2000, -4300, 500, -2760), (-2400, -6700, 100, -4300), (500, -1100, 1400, 500))  # `city`
CASTLE = (-77.0, 346.0)
# Curvature of the Earth less the usual refraction of light near the ground.
BEND = (1 - 0.13) / (2 * 6371000)
VERTICES = 4900
CURTAIN = 60  # metres of wall under the inner border, which close what the two simplified edges leave open
AGENT = {"User-Agent": "python-urllib"}


# Heights ---------------------------------------------------------------------------------------------------------------

def tinitaly(half: int | None = None, step: int = STEP) -> np.ndarray:
    """TINITALY on the working grid, or on a square around the hub. Rows from north to south, the sea at zero."""
    west, north, east, south = WORLD if half is None else (HUB[0] - half, HUB[1] - half, HUB[0] + half, HUB[1] + half)
    store = CACHE / f"quote-{int(east - west)}-{step}.npy"
    if store.exists():
        return np.load(store)
    CACHE.mkdir(parents=True, exist_ok=True)
    transform = Transformer.from_crs(EPSG, 32632, always_xy=True)
    edge = [transform.transform(ORIGIN_E + x, ORIGIN_N - z) for x in np.linspace(west, east, 9) for z in np.linspace(north, south, 9)]
    left, right = (f(p[0] for p in edge) for f in (min, max))
    low, high = (f(p[1] for p in edge) for f in (min, max))
    side = 2000 * step
    heights = np.full((int(south - north) // step + 1, int(east - west) // step + 1), np.nan, np.float32)
    context = ssl.create_default_context(cafile=certifi.where())
    for e in range(math.floor(left / side) * side, math.ceil(right), side):
        for n in range(math.floor(low / side) * side, math.ceil(high), side):
            path = CACHE / f"tinitaly_{step}_{e}_{n}.tif"
            if not path.exists():
                query = urllib.parse.urlencode([
                    ("service", "WCS"), ("version", "2.0.1"), ("request", "GetCoverage"),
                    ("coverageId", "TINItaly_1_1__tinitaly_dem"), ("format", "image/tiff"),
                    ("subset", f"E({e - 3 * step},{e + side + 3 * step})"), ("subset", f"N({n - 3 * step},{n + side + 3 * step})"),
                    ("SCALEFACTOR", f"{10 / step:.8f}")])
                request = urllib.request.Request("https://tinitaly.pi.ingv.it/TINItaly_1_1/wcs?" + query, headers=AGENT)
                with urllib.request.urlopen(request, timeout=300, context=context) as response:
                    path.write_bytes(response.read())
                print(path.name, path.stat().st_size // 1000, "kB")
            piece = np.full_like(heights, np.nan)
            with rasterio.open(path) as src:
                reproject(rasterio.band(src, 1), piece, src_nodata=src.nodata, dst_nodata=np.nan, dst_crs=UTM_CRS,
                          dst_transform=Affine(step, 0, ORIGIN_E + west - step / 2, 0, -step, ORIGIN_N - north + step / 2),
                          resampling=Resampling.bilinear, num_threads=8)
            heights = np.where(np.isfinite(piece), piece, heights)
    heights = np.nan_to_num(heights)
    np.save(store, heights)
    return heights


def drop(x: np.ndarray, z: np.ndarray) -> np.ndarray:
    """How far the curved Earth falls below the plane of the game, from nothing along the border of the valley."""
    dx, dz = np.asarray(x, float) - HUB[0], np.asarray(z, float) - HUB[1]
    # Of the way from the centre, the share inside the valley, which is flat.
    inside = np.minimum(1, 1 / np.maximum(1e-9, np.maximum(np.abs(dx) / 6000, np.abs(dz) / 8250)))
    return (dx * dx + dz * dz) * (1 - inside * inside) * BEND


def valley() -> np.ndarray:
    return np.fromfile(DATA / "valley.bin", "<i2").reshape(551, 401) / 10


def surface() -> np.ndarray:
    """The heights to draw: those of the game inside the valley, TINITALY lowered by the curvature outside."""
    heights = tinitaly()
    xs, zs = (np.arange(n) * STEP + low for n, low in ((heights.shape[1], WORLD[0]), (heights.shape[0], WORLD[1])))
    out = np.maximum(heights, 0) - drop(*np.meshgrid(xs, zs)).astype(np.float32)
    row, col = (VALLEY[1] - WORLD[1]) // STEP, (VALLEY[0] - WORLD[0]) // STEP
    out[row:row + 551, col:col + 401] = valley()
    return out.astype(np.float32)


# What shows ------------------------------------------------------------------------------------------------------------

@numba.njit(parallel=True, cache=True)
def look(heights, px, pz, eye, rays, reach, mark):
    """Marks in `mark` the cells seen from a point: 1 seen, 2 on a crest with nothing right behind it."""
    rows, cols = heights.shape
    for k in numba.prange(rays):
        a = 2 * math.pi * k / rays
        dx, dz = math.sin(a), -math.cos(a)
        r, best, last, hidden = 60.0, -1e9, -1, 0
        while r < reach:
            u, v = (px + r * dx - WORLD[0]) / STEP, (pz + r * dz - WORLD[1]) / STEP
            i, j = int(v), int(u)
            if i < 0 or j < 0 or i >= rows - 1 or j >= cols - 1:
                break
            f, g = v - i, u - j
            h = (heights[i, j] * (1 - g) + heights[i, j + 1] * g) * (1 - f) + (heights[i + 1, j] * (1 - g) + heights[i + 1, j + 1] * g) * f
            t = (h - eye) / r
            if t >= best:
                best, hidden = t, 0
                last = int(v + .5) * cols + int(u + .5)
                if mark[last // cols, last % cols] == 0:
                    mark[last // cols, last % cols] = 1
            else:
                hidden += 1
                if hidden == 6 and last >= 0:
                    mark[last // cols, last % cols] = 2
            r += max(20.0, r * .0012)
        if last >= 0:
            mark[last // cols, last % cols] = 2


def distance(x: np.ndarray, z: np.ndarray) -> np.ndarray:
    """Metres from the flight area."""
    out = np.full(np.shape(x), np.inf)
    for x0, z0, x1, z1 in PARTS:
        out = np.minimum(out, np.hypot(np.maximum(0, np.maximum(x0 - x, x - x1)), np.maximum(0, np.maximum(z0 - z, z - z1))))
    return out


def visible(heights: np.ndarray) -> np.ndarray:
    """What shows from the ceiling, all over the flight area. Lower down one sees less of the same."""
    mark = np.zeros(heights.shape, np.uint8)
    for x0, z0, x1, z1 in PARTS:
        for x in np.linspace(x0, x1, 4):
            for z in np.linspace(z0, z1, 4):
                look(heights, x, z, CEILING, 9000, 1.02 * REACH, mark)
    # From lower down only the crests change: the skyline from the streets and from the Castle.
    low = np.zeros_like(mark)
    for x, y, z in ((-77, 400, 346), (-300, 300, -900), (-1100, 300, -3000), (-1100, 280, -5500), (-1100, 420, -1100), (900, 320, -300)):
        look(heights, x, z, y, 9000, 1.02 * REACH, low)
    mark = np.where((low == 2) & (mark > 0), 2, mark)
    return mark


# The mesh ----------------------------------------------------------------------------------------------------------------

@numba.njit(parallel=True, cache=True)
def misses(heights, weight, corners, worst, where):
    """For each triangle, given by the nodes of its corners, the greatest weighted error and its node."""
    cols = heights.shape[1]
    for t in numba.prange(len(corners)):
        (ax, az), (bx, bz), (cx, cz) = corners[t]
        ha, hb, hc = heights[az, ax], heights[bz, bx], heights[cz, cx]
        area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
        most, node = 0.0, -1
        if area != 0:
            for z in range(min(az, bz, cz), max(az, bz, cz) + 1):
                for x in range(min(ax, bx, cx), max(ax, bx, cx) + 1):
                    wb = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / area
                    wc = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / area
                    if wb < 0 or wc < 0 or wb + wc > 1:
                        continue
                    e = abs(ha + wb * (hb - ha) + wc * (hc - ha) - heights[z, x]) * weight[z, x]
                    if e > most:
                        most, node = e, z * cols + x
        worst[t], where[t] = most, node


def border(edge: np.ndarray, tolerance: float, longest: int) -> list[int]:
    """The nodes to keep along a side of the valley."""
    keep = [0, len(edge) - 1]
    while True:
        keep.sort()
        for a, b in zip(keep, keep[1:]):
            if b - a < 2:
                continue
            miss = np.abs(np.interp(np.arange(a, b + 1), [a, b], edge[[a, b]]) - edge[a:b + 1])
            if miss.max() > tolerance or b - a > longest:
                keep.append(a + int(miss.argmax()) if miss.max() > tolerance / 2 else (a + b) // 2)
                break
        else:
            return keep


def mesh(heights: np.ndarray, mark: np.ndarray, budget: int = VERTICES):
    """Greedy: the node with the greatest error enters each triangle, until the vertices run out."""
    rows, cols = heights.shape
    column, row = (lambda x: round((x - WORLD[0]) / STEP)), (lambda z: round((z - WORLD[1]) / STEP))
    x0, z0, x1, z1 = column(VALLEY[0]), row(VALLEY[1]), column(VALLEY[2]), row(VALLEY[3])
    rim = [(x0 + i, z) for z in (z0, z1) for i in border(heights[z, x0:x1 + 1], 6, 24)]
    rim += [(x, z0 + i) for x in (x0, x1) for i in border(heights[z0:z1 + 1, x], 6, 24)[1:-1]]
    X, Z = np.meshgrid(np.arange(cols) * STEP + WORLD[0], np.arange(rows) * STEP + WORLD[1])
    weight = np.array([.04, 1, 2.2])[mark] / distance(X, Z).clip(1500)
    # In each direction the mesh ends a little behind the last thing that shows.
    away, parts = np.hypot(X - HUB[0], Z - HUB[1]), 72
    part = np.rint(np.arctan2(X - HUB[0], HUB[1] - Z) / (2 * np.pi) * parts).astype(int) % parts
    last = np.zeros(parts)
    np.maximum.at(last, part[mark > 0], away[mark > 0])
    end = np.minimum(np.maximum(np.maximum(last, np.roll(last, 1)), np.roll(last, -1)) + 1500, REACH)
    turn, hub = np.arange(parts) * 2 * math.pi / parts, np.array([column(HUB[0]), row(HUB[1])])
    points = np.array([*rim, *map(tuple, np.rint(hub + end[:, None] / STEP * np.stack([np.sin(turn), -np.cos(turn)], 1)).astype(int))])
    # Not so close to the border that its segments would leave the triangulation, nor beyond the end.
    near = np.maximum(np.maximum(VALLEY[0] - X, X - VALLEY[2]), np.maximum(VALLEY[1] - Z, Z - VALLEY[3]))
    weight[(near < 370) | (away > end[part] * .98)] = 0
    del X, Z, away, part
    def network():
        found = Delaunay(points).simplices
        middle = points[found].mean(1)
        return found[~((middle[:, 0] > x0) & (middle[:, 0] < x1) & (middle[:, 1] > z0) & (middle[:, 1] < z1))]
    while True:
        triangles = network()
        worst, where = np.zeros(len(triangles)), np.zeros(len(triangles), np.int64)
        misses(heights, weight, points[triangles].astype(np.int64), worst, where)
        room = budget - len(points)
        print(f"  {len(points)} vertici, {len(triangles)} triangoli, errore massimo {math.degrees(worst.max()):.3f}°")
        if room <= 0:
            break
        order = np.argsort(-worst)
        order = order[worst[order] > .55 * worst.max()][:room]
        fresh = np.unique(where[order])
        points = np.concatenate([points, np.stack([fresh % cols, fresh // cols], 1)])
    # Where nothing shows from anywhere no triangle is drawn: the back of the first range, most of the Sila.
    drawn = np.full_like(heights, -9999)
    drawn[z0:z1 + 1, x0:x1 + 1] = heights[z0:z1 + 1, x0:x1 + 1]
    rebuild(heights, points[triangles].astype(np.int64), drawn)
    kept = (np.isin(triangles, np.arange(len(rim))).sum(1) >= 2).astype(np.uint8)
    crosses((mark > 0) | (visible(drawn) > 0), points[triangles].astype(np.int64), kept)
    return points, triangles[kept > 0], len(rim)


@numba.njit(parallel=True, cache=True)
def crosses(shown, corners, kept):
    for t in numba.prange(len(corners)):
        (ax, az), (bx, bz), (cx, cz) = corners[t]
        area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
        for z in range(min(az, bz, cz), max(az, bz, cz) + 1):
            for x in range(min(ax, bx, cx), max(ax, bx, cx) + 1):
                if shown[z, x] and not kept[t]:
                    wb = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / area
                    wc = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / area
                    # A corner in sight belongs to many triangles, also behind a crest. A side on a crest keeps both of its own, or the sky
                    # would show through in slits.
                    kept[t] = wb >= 0 and wc >= 0 and wb + wc <= 1 and max(wb, wc, 1 - wb - wc) < .9


@numba.njit(cache=True)
def rebuild(heights, corners, out):
    """The surface of the mesh on the grid, for the comparison."""
    for t in range(len(corners)):
        (ax, az), (bx, bz), (cx, cz) = corners[t]
        area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
        for z in range(min(az, bz, cz), max(az, bz, cz) + 1):
            for x in range(min(ax, bx, cx), max(ax, bx, cx) + 1):
                wb = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / area
                wc = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / area
                if wb >= 0 and wc >= 0 and wb + wc <= 1:
                    out[z, x] = heights[az, ax] * (1 - wb - wc) + heights[bz, bx] * wb + heights[cz, cx] * wc


@numba.njit(parallel=True, cache=True)
def skyline(heights, px, pz, eye, rays):
    """Highest angle of the ground in each direction, in degrees, and its distance."""
    rows, cols = heights.shape
    angle, far = np.zeros(rays), np.zeros(rays)
    for k in numba.prange(rays):
        a = 2 * math.pi * k / rays
        dx, dz = math.sin(a), -math.cos(a)
        r, best = 60.0, -1e9
        while r < REACH:
            u, v = (px + r * dx - WORLD[0]) / STEP, (pz + r * dz - WORLD[1]) / STEP
            i, j = int(v), int(u)
            if i < 0 or j < 0 or i >= rows - 1 or j >= cols - 1:
                break
            f, g = v - i, u - j
            h = (heights[i, j] * (1 - g) + heights[i, j + 1] * g) * (1 - f) + (heights[i + 1, j] * (1 - g) + heights[i + 1, j + 1] * g) * f
            if (h - eye) / r > best:
                best, far[k] = (h - eye) / r, r
            r += max(10.0, r * .0008)
        angle[k] = math.degrees(math.atan(best))
    return angle, far


# Colours -----------------------------------------------------------------------------------------------------------------

COGS = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/"
SQUARES = ("33SWD", "33SXD", "33TWE", "33TXE")
# Half side and step in metres of the pictures around the hub, from fine to coarse.
PICTURES = ((13500, 10), (30000, 20), (87000, 60))


def scenes(square: str, most: int = 9) -> list[str]:
    """The clearest scenes of May, when the fields are green and the woods have their leaves."""
    store = CACHE / "scene.json"
    known = json.loads(store.read_text()) if store.exists() else {}
    if square not in known:
        found = []
        for year in range(2022, 2027):
            query = dict(collections=["sentinel-2-l2a"], limit=100, datetime=f"{year}-05-01T00:00:00Z/{year}-06-08T00:00:00Z",
                         query={"grid:code": {"eq": "MGRS-" + square}, "eo:cloud_cover": {"lt": 25}})
            request = urllib.request.Request("https://earth-search.aws.element84.com/v1/search", json.dumps(query).encode(),
                                             {**AGENT, "Content-Type": "application/json"})
            with urllib.request.urlopen(request, timeout=60) as response:
                found += json.load(response)["features"]
        found = [f["properties"] | {"at": f["assets"]["red"]["href"].removeprefix(COGS).rsplit("/", 1)[0]} for f in found]
        found = [f for f in found if f["earthsearch:boa_offset_applied"] or float(f["s2:processing_baseline"]) < 4]
        found.sort(key=lambda f: f["eo:cloud_cover"] + f["s2:nodata_pixel_percentage"] * .3)
        known[square] = [f["at"] for f in found[:most]]
        store.write_text(json.dumps(known, indent=1))
    return known[square]


def picture(half: int, step: int) -> np.ndarray:
    """Red, green and blue reflectance around the hub, without clouds: the median of the scenes.

    The sun of the hour is not in it: these products are corrected for the slopes, and in the woods what is left of the light
    follows the sine of the incidence with an exponent of 0.0 in red, -0.1 in green and blue.
    """
    store = CACHE / f"colore-{step}.npy"
    if store.exists():
        return np.load(store)
    side = 2 * half // step
    bounds = (ORIGIN_E + HUB[0] - half, ORIGIN_N - HUB[1] - half, ORIGIN_E + HUB[0] + half, ORIGIN_N - HUB[1] + half)
    total, weight = np.zeros((side, side, 3), np.float32), np.zeros((side, side, 1), np.float32)

    def read(scene: str, band: str, resampling: Resampling) -> np.ndarray:
        with rasterio.open(f"/vsicurl/{COGS}{scene}/{band}.tif") as src:
            window = from_bounds(*bounds, src.transform)
            return src.read(1, window=window, out_shape=(side, side), boundless=True, fill_value=0, resampling=resampling)

    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_USERAGENT="python-urllib", GDAL_CACHEMAX=2048):
        for square in SQUARES:
            with ThreadPoolExecutor(12) as pool:
                jobs = [[pool.submit(read, scene, band, how) for band, how in
                         (("B04", Resampling.average), ("B03", Resampling.average), ("B02", Resampling.average), ("SCL", Resampling.nearest))]
                        for scene in scenes(square)]
                layers = []
                for job in jobs:
                    *rgb, kind = (j.result() for j in job)
                    clear = np.isin(kind, (2, 4, 5, 6, 7))
                    # The classes miss the rims of the clouds and of their shadows.
                    clear = ~binary_dilation(~clear, iterations=max(1, 80 // step))
                    layers.append(np.where((clear & (rgb[0] > 0))[..., None], np.stack(rgb, -1), np.nan).astype(np.float32))
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                middle = np.nanmedian(np.stack(layers), 0) * 1e-4
            seen = np.isfinite(middle[..., :1])
            total += np.where(seen, middle, 0)
            weight += seen
            print(f"  {square} a {step} m: {len(layers)} scene, coperto {seen.mean():.0%}")
    result = np.where(weight > 0, total / np.maximum(weight, 1), np.median(total[weight[..., 0] > 0], 0))
    np.save(store, result)
    return result


# The two images -------------------------------------------------------------------------------------------------------------

WIDTH, HEIGHT = 4096, 1024
WOOD = np.array([.05, .09, .031])  # the woods of valley.webp
BEECH = np.array([.088, .083, .05])  # branches and buds
HOUSE = np.array([.33, .235, .165])  # tiles, and plaster in the light
LUMA = np.array([.2126, .7152, .0722])


def polar(width: int, height: int, across: int = 2):
    """Local x and z of the samples of every texel, `across`² each. Azimuth runs along the rows, from south through west,
    north and east; the logarithm of the distance along the columns, the farthest on top."""
    u = (np.arange(width * across) + .5) / (width * across)
    v = 1 - (np.arange(height * across) + .5) / (height * across)
    turn, r = 2 * np.pi * (u - .5), INNER * (REACH / INNER) ** v
    return HUB[0] + r[:, None] * np.sin(turn), HUB[1] - r[:, None] * np.cos(turn), np.broadcast_to(r[:, None], (r.size, u.size))


def shrink(image: np.ndarray, across: int) -> np.ndarray:
    rows, cols, *rest = image.shape
    return image.reshape(rows // across, across, cols // across, across, *rest).mean((1, 3))


def unwrap(layers: list[tuple[int, np.ndarray]], width: int, height: int, nodes: bool = False) -> np.ndarray:
    """Samples square pictures around the hub, given as (step, picture) from fine to coarse, on the polar image."""
    x, z, r = polar(width, height)
    out = np.zeros((*x.shape, layers[0][1].shape[2]), np.float32)
    done = np.zeros(x.shape, np.float32)
    for k, (step, source) in enumerate(layers):
        half = (source.shape[0] - nodes) * step / 2
        # Fades into the next picture near the edge of this one.
        share = np.ones(x.shape, np.float32) if k == len(layers) - 1 else np.clip((half - np.maximum(abs(x - HUB[0]), abs(z - HUB[1]))) / 1500, 0, 1)
        share *= 1 - done
        at = np.stack([(z - HUB[1] + half) / step, (x - HUB[0] + half) / step]) - (0 if nodes else .5)
        use = share > 0
        # A texel wider than a cell of the picture averages it.
        texel = float(np.median(r[use])) * 2 * math.pi / width
        for c in range(out.shape[2]):
            smooth = gaussian_filter(source[..., c], .35 * texel / step) if texel > 1.5 * step else source[..., c]
            out[..., c][use] += share[use] * map_coordinates(smooth, at[:, use], order=1, mode="nearest")
        done += share
    return shrink(out, 2)


def slopes(half: int, step: int) -> np.ndarray:
    """East and south components of the normals."""
    heights = tinitaly(half, step)
    south, east = np.gradient(heights, step)
    length = np.sqrt(1 + east**2 + south**2)
    return np.stack([-east / length, -south / length], -1)


def linear(image: np.ndarray) -> np.ndarray:
    c = image.astype(np.float32) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def encoded(light: np.ndarray) -> np.ndarray:
    c = np.clip(light, 0, 1)
    return np.rint(255 * np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)).astype(np.uint8)


def tuned(colour: np.ndarray, step: int):
    """The map, in logarithms, that gives the satellite's colours the mean and the covariance of those of valley.webp over the ground both
    show: as (mean of one, matrix, mean of the other). A gain for each channel would leave all the hills of one green."""
    ours = linear(np.asarray(Image.open(DATA / "valley.webp").convert("RGB").resize((400, 550), Image.Resampling.BOX)))
    half = colour.shape[0] * step / 2
    x, z = np.meshgrid(np.arange(400) * 30 + VALLEY[0] + 15, np.arange(550) * 30 + VALLEY[1] + 15)
    at = np.stack([(z - HUB[1] + half) / step - .5, (x - HUB[0] + half) / step - .5])
    theirs = np.stack([map_coordinates(gaussian_filter(colour[..., c], 15 / step), at, order=1) for c in range(3)], -1)
    # Outside the town, and without roofs and water.
    use = (distance(x, z) > 600) & (theirs.max(-1) < .22) & (theirs.min(-1) > .004)
    a, b = np.log(theirs[use]), np.log(ours[use])
    root = lambda m, p: (lambda v, w: w * v ** p @ w.T)(*np.linalg.eigh(m))
    half, back = root(np.cov(a.T), .5), root(np.cov(a.T), -.5)
    return a.mean(0), back @ root(half @ np.cov(b.T) @ half, .5) @ back, b.mean(0)


def hollows() -> list[tuple[int, np.ndarray]]:
    """How much darker the bottom of a ravine is than its rim, whatever the sun: less of the sky reaches it, and the wood is thicker."""
    layers = []
    for half, step in PICTURES:
        heights = tinitaly(half, step)
        fine, wide = ((heights - gaussian_filter(heights, metres / step)) / fall for metres, fall in ((70, 16), (260, 60)))
        layers.append((step, np.exp(.2 * np.clip(fine, -1.6, 1) + .26 * np.clip(wide, -1.6, 1))[..., None]))
    return layers


def settlements() -> np.ndarray:
    """Local x and z of the houses beyond the valley, and the side of a square as large as each."""
    store = CACHE / "case.npy"
    if not store.exists():
        import footprints
        found = [(shape.centroid.x, shape.centroid.y, math.sqrt(shape.area)) for _, shape in footprints.footprints((-40000, -42000, 40000, 32000))]
        np.save(store, np.array(found))
    found = np.load(store)
    return found[(distance_to_valley(found[:, 0], found[:, 1]) > 0) & (found[:, 2] > 5)]


def houses() -> tuple[np.ndarray, np.ndarray]:
    """Share of each texel that a house hides, seen from the city, and its brightness.

    From there one sees the walls more than the roofs: a house is as deep as its plan and as the ground its height hides."""
    rows, cols, across = HEIGHT, WIDTH, 2
    x, z, wide = settlements().T
    r = np.hypot(x - HUB[0], z - HUB[1])
    u = (np.arctan2(x - HUB[0], HUB[1] - z) / (2 * np.pi) + .5) * cols * across
    v = (1 - np.log(r / INNER) / math.log(REACH / INNER)) * rows * across
    du, dv = wide / r / (4 * np.pi) * cols * across, (wide + 14) / r / (2 * math.log(REACH / INNER)) * rows * across
    boxes = np.column_stack([u - du, v - dv, u + du, v + dv, np.random.default_rng(39).uniform(.7, 1.3, len(x))])
    share, tone = np.zeros((rows * across, cols * across), np.float32), np.zeros((rows * across, cols * across), np.float32)
    fill(boxes, share, tone)
    print(f"  {len(boxes)} case dipinte")
    share, tone = shrink(share, across), shrink(tone, across)
    return np.minimum(share, 1), tone / np.maximum(share, 1e-6)


@numba.njit(cache=True)
def fill(boxes, share, tone):
    """Adds to every cell the part of it that each box covers."""
    rows, cols = share.shape
    for a, b, c, d, light in boxes:
        for i in range(max(0, int(b)), min(rows, int(d) + 1)):
            for j in range(max(0, int(a)), min(cols, int(c) + 1)):
                part = max(0., min(c, j + 1) - max(a, j)) * max(0., min(d, i + 1) - max(b, i))
                share[i, j] += part
                tone[i, j] += part * light


def draw_colour() -> None:
    layers = [(step, picture(half, step)) for half, step in PICTURES]
    mean, matrix, target = tuned(layers[0][1], layers[0][0])
    print("  verso i colori della valle:", np.exp(mean).round(3), "->", np.exp(target).round(3))
    raw = np.maximum(unwrap(layers, WIDTH, HEIGHT), .004)
    # Quarries, dry fields and roofs keep to the brightness of the pale ground of the valley.
    raw *= (np.minimum(1, (.13 / raw.max(-1)) ** .6))[..., None]
    image = np.exp((np.log(raw) - mean) @ matrix.T + target)
    bright = image @ LUMA
    # The greenest woods of May are beech and chestnut. On 22 April, the day of the game, the higher ones have not put out their leaves.
    lush = np.clip((image[..., 1] / image[..., 0] - 1.6) / .9, 0, .8)
    bare = np.clip((unwrap([(step, tinitaly(half, step)[..., None]) for half, step in PICTURES], WIDTH, HEIGHT, nodes=True) - 750) / 450, 0, 1)
    tint = WOOD + bare * (BEECH - WOOD)
    image += lush[..., None] * (bright[..., None] * tint / (tint @ LUMA)[..., None] - image)
    # Water is as dark as the woods here: it has no green to keep.
    image[..., 2] = np.minimum(image[..., 2], .75 * image[..., 1])
    image *= unwrap(hollows(), WIDTH, HEIGHT, nodes=True)
    # Crowns and hedges, a texel or two wide: the satellite blurs them.
    rng, woody = np.random.default_rng(5), 1 - np.clip((bright - .07) / .07, 0, 1)
    grain = sum(g / g.std() for g in (gaussian_filter(rng.standard_normal(bright.shape), sigma) for sigma in ((.5, .7), (1.2, 1.7)))) / 2 ** .5
    image *= np.exp(grain * (.07 + .11 * woody))[..., None]
    # At 10 m the villages are smears of roofs: under them the colour of the gardens around, over it the houses one by one, which show
    # through behind those that src/orizzonte.ts draws.
    share, tone = houses()
    town = np.clip(gaussian_filter(share, 2) * 5, 0, .8)
    free = 1 - town + 1e-3
    around = np.stack([gaussian_filter(image[..., c] * free, 9) / gaussian_filter(free, 9) for c in range(3)], -1)
    image += town[..., None] * (around - image)
    image += (.8 * share)[..., None] * (HOUSE * tone[..., None] - image)
    out = Image.fromarray(encoded(image))
    out.save(DATA / "orizzonte.webp", quality=78, method=6)
    print("orizzonte.webp:", out.size, (DATA / "orizzonte.webp").stat().st_size // 1000, "kB")


def draw_relief() -> None:
    layers = [(step, slopes(half, step)) for half, step in PICTURES]
    image = unwrap(layers, WIDTH // 2, HEIGHT, nodes=True)
    packed = np.rint(127.5 + 127.5 * np.clip(image, -1, 1)).astype(np.uint8)
    # The third channel only helps the encoder, which stores brightness and tints.
    out = Image.fromarray(np.dstack([packed, packed.mean(-1).round().astype(np.uint8)]))
    out.save(DATA / "orizzonte-rilievo.webp", quality=80, method=6)
    print("orizzonte-rilievo.webp:", out.size, (DATA / "orizzonte-rilievo.webp").stat().st_size // 1000, "kB")


# Files -------------------------------------------------------------------------------------------------------------------

def distance_to_valley(x: np.ndarray, z: np.ndarray) -> np.ndarray:
    return np.hypot(np.maximum(0, np.maximum(VALLEY[0] - x, x - VALLEY[2])), np.maximum(0, np.maximum(VALLEY[1] - z, z - VALLEY[3])))


def villages(heights: np.ndarray, points: np.ndarray, triangles: np.ndarray, mark: np.ndarray, most: int = 11000, lit: int = 1700) -> np.ndarray:
    """The houses in sight nearest to the flight area, on the ground as the mesh draws it, as x, y, z and side. One in many has a light for
    the night, also among those too far to be seen by day: its side is negative."""
    ground = np.full_like(heights, np.nan)
    rebuild(heights, points[triangles].astype(np.int64), ground)
    x, z, side = settlements().T
    column, row = np.rint((x - WORLD[0]) / STEP).astype(int), np.rint((z - WORLD[1]) / STEP).astype(int)
    seen = np.flatnonzero(binary_dilation(mark > 0, iterations=2)[row, column] & np.isfinite(ground[row, column]))
    # Houses near others stand along lit streets, the lonely ones less often.
    crowd = np.zeros((heights.shape[0] // 10 + 1, heights.shape[1] // 10 + 1))
    np.add.at(crowd, (row // 10, column // 10), 1)
    chance = np.sqrt(crowd[row[seen] // 10, column[seen] // 10])
    lights = np.random.default_rng(17).choice(len(seen), lit, replace=False, p=chance / chance.sum())
    kept, away = np.zeros(len(seen), bool), distance(x[seen], z[seen])
    kept[np.argsort(away)[:most]] = True
    print(f"  {most} case fino a {away[kept].max() / 1000:.1f} km, {lit} luci, fra {len(seen)} case in vista")
    kept[lights] = True
    side = np.clip(side[seen], 6, 40)
    side[lights] *= -1
    one = seen[kept]
    return np.column_stack([x[one], ground[row[one], column[one]], z[one], side[kept]])


def write_ring(heights: np.ndarray, points: np.ndarray, triangles: np.ndarray, homes: np.ndarray) -> None:
    """`openRing` in src/orizzonte.ts reads it."""
    place = np.column_stack([points[:, 0] * STEP + WORLD[0], heights[points[:, 1], points[:, 0]], points[:, 1] * STEP + WORLD[1]])
    # A wall under the border of the valley, facing it.
    x0, z0, x1, z1 = VALLEY
    rim = distance_to_valley(place[:, 0], place[:, 2]) == 0
    wall, lower = [], {}
    def under(i: int) -> int:
        if i not in lower:
            lower[i] = len(points) + len(lower)
        return lower[i]
    for a, b, c in triangles:
        for i, j in ((a, b), (b, c), (c, a)):
            if rim[i] and rim[j] and (place[i] == place[j])[[0, 2]].any():
                wall += [(i, j, under(j)), (i, under(j), under(i))]
    place = np.concatenate([place, place[list(lower)] - (0, CURTAIN, 0)])
    triangles = np.concatenate([triangles, np.array(wall)])
    middle = (place[triangles[:, 0]] + place[triangles[:, 1]] + place[triangles[:, 2]]) / 3
    side = np.select([middle[:, 2] <= z0, middle[:, 2] >= z1, middle[:, 0] >= x1], [0, 1, 2], 3)
    used, index = np.unique(triangles[np.argsort(side, kind="stable")], return_inverse=True)
    counts = np.bincount(side, minlength=4)
    packed = np.concatenate([np.rint(place[used] * (.1, 10, .1)).ravel(), np.rint(homes * (1 / 3, 10, 1 / 3, 10)).ravel()]).astype("<i2")
    body = np.array([len(used), len(homes), *counts], "<u4").tobytes() + packed.tobytes() + b"\0\0" * (len(packed) % 2)
    (DATA / "orizzonte.bin").write_bytes(gzip.compress(body + index.astype("<u2").tobytes(), 9, mtime=0))
    print("orizzonte.bin:", len(used), "vertici,", len(triangles), "triangoli, lati", counts, (DATA / "orizzonte.bin").stat().st_size // 1000, "kB")


def write_profile(heights: np.ndarray) -> None:
    """The skyline from the terrace of the Castle on the full survey, which tests/orizzonte.test.mjs compares with the mesh."""
    x, z = CASTLE
    eye = 401.0
    angle, far = skyline(heights, x, z, eye, 720)
    (ROOT / "tests/orizzonte.json").write_text(json.dumps(dict(
        eye=[x, eye, z], angle=[round(float(a), 2) for a in angle], distance=[round(float(d) / 1000, 1) for d in far]), separators=(",", ":")) + "\n")


def main() -> None:
    if sys.argv[1:] == ["--chiudi"]:
        print(f"Orizzonte: {chiudi_fori(DATA / 'orizzonte.bin', VALLEY)} triangoli aggiunti")
        return
    if sys.argv[1:] != ["--colore"]:
        heights = surface()
        mark = visible(heights)
        points, triangles, _ = mesh(heights, mark)
        write_ring(heights, points, triangles, villages(heights, points, triangles, mark))
        print(f"Orizzonte: {chiudi_fori(DATA / 'orizzonte.bin', VALLEY)} triangoli aggiunti")
        write_profile(heights)
        draw_relief()
    draw_colour()
    print("Ora: uv run --script scripts/ortofoto-telefono.py orizzonte orizzonte-rilievo")


if __name__ == "__main__":
    main()
