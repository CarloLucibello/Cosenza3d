#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2.0", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4", "scipy>=1.14", "affine", "shapely>=2.1"]
# ///
"""Classes of the ground over `cityTile`: public/data/suolo.webp, read by src/classi.ts and src/suolo.ts.

uv run --script scripts/suolo-classi.py [--debug | --piazzali | --rilievi | --sottobosco]

One byte per square of 2 m, rows from north to south, written as a lossless grey WebP (the game keeps it as an 8-bit texture).
Low 3 bits: the class, `groundKinds` of src/classi.ts. Bits 3 to 6: signed distance from the nearest wall (negative inside), see `wall_code`.
Codes 9–12 carry the same distances as 5–8, on the ground of dense woodland. Bit 7: a large pitch of grass or artificial turf
(over 400 m², from OpenStreetMap), which keeps the colour of the sheet.

Evidence: the AGEA 2024 orthophoto (0.46 m/px, CC BY 4.0), reduced to colour and texture on 1 m and read against
prototypes found by k-means and named by eye on crops of the whole area; the roads, pavements, rivers and houses of the game;
OpenStreetMap areas for car parks, pitches, squares and parks (.cache/osm, when present). Under trees and shadows the class of
the nearest ground is used. The orthophoto has a blue cast from the haze: the same gains as scripts/colori.py take it out.
"""

import json
import subprocess
import sys
import time
from math import ceil, floor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage as ndi
from shapely import Polygon, contains_xy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import colori  # noqa: E402  (tiles of the orthophoto, with their download)

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data"
OSM = ROOT / ".cache/osm"
if not OSM.is_dir():  # worktrees share the main checkout's cache
    OSM = ROOT.parents[2] / ".cache/osm"
CACHE = ROOT / ".cache/suolo"
colori.TILES = ROOT / ".cache/agea"
if not colori.TILES.is_dir():
    colori.TILES = ROOT.parents[2] / ".cache/agea"
ORIGIN_E, ORIGIN_N = 608550, 4349660

# `cityTile` of src/areas.ts: the union of the four sheets, as a rectangle.
X0, Z0, X1, Z1 = -3420, -7060, 1680, 750
CELL = 2
COLUMNS, ROWS = -(-(X1 - X0) // CELL), -(-(Z1 - Z0) // CELL)

KINDS = ["ignoto", "asfalto", "lastre", "cemento", "ghiaia", "terra", "erba", "incolto"]
IGNOTO, ASFALTO, LASTRE, CEMENTO, GHIAIA, TERRA, ERBA, INCOLTO = range(8)
# Ground hidden from the orthophoto, changed since or misread, checked on photographs: ditch and forecourt of the Castle and, at the station
# of Casali, the bed of stones (3.2 m around its tracks) and the scrub at its south-western edge, taken for asphalt and concrete.
SOILS = [
    (GHIAIA, [[598.0, 140.1], [620.6, 160.9], [632.4, 170.3], [665.6, 194.0], [683.4, 203.3], [706.7, 213.1], [745.3, 225.4], [760.9, 229.3], [775.9, 232.0], [850.0, 239.1], [850.0, 231.8], [833.0, 228.7], [811.5, 222.7], [780.5, 216.1], [745.2, 210.4], [722.7, 201.9], [681.3, 180.9], [679.1, 180.8], [676.0, 182.4], [618.0, 141.9], [598.0, 126.8]]),
    (INCOLTO, [[598.0, 140.1], [620.6, 160.9], [632.4, 170.3], [665.6, 194.0], [683.4, 203.3], [706.7, 213.1], [745.3, 225.4], [760.9, 229.3], [775.9, 232.0], [775.5, 234.4], [760.4, 231.6], [744.6, 227.7], [705.9, 215.4], [682.4, 205.5], [664.3, 196.1], [631.0, 172.2], [619.0, 162.7], [596.4, 141.9]]),
    (GHIAIA, [[-109, 305.4], [-111.1, 294.3], [-98, 291.7], [-97.4, 294.7], [-90.4, 293.4], [-89.1, 290], [-83.4, 288.9], [-81.4, 299], [-88.7, 299.9]]),
    (TERRA, [[-109.8, 316.7], [-111.9, 305.9], [-88.7, 299.9], [-81.5, 299], [-80.9, 301.9], [-73.1, 301.4], [-71.7, 308.8]]),
]
CROWN = 255  # trees, shrubs and shade: the ground is not visible

# Prototypes of the 1 m pixels in the space (3·V, 10·(g−r), 8·(g−b), 8·(r−b), 5·texture), named on crops of the orthophoto.
PROTOTYPES = [
    (0, ASFALTO, (1.45, .13, .20, .09, .50)),   # grey asphalt, car parks, roads
    (1, CROWN, (.74, .91, -.19, -.91, 1.53)),
    (2, CROWN, (.77, .88, -.40, -1.10, .65)),  # also the photovoltaic fields
    (3, INCOLTO, (1.70, -.50, .62, 1.02, .60)),  # dry meadow
    (4, CROWN, (.60, .85, -.20, -.88, 2.92)),
    (5, CROWN, (1.67, -.35, .58, .86, 2.76)),  # olive crowns on pale soil
    (6, TERRA, (2.36, -1.08, .96, 1.82, .41)),  # ploughed or harvested field
    (7, CROWN, (.87, .96, .12, -.65, 1.24)),
    (8, CROWN, (.74, .90, .21, -.51, 2.85)),
    (9, INCOLTO, (1.06, .54, .30, -.13, 2.02)),  # scrub and dry grass
    (10, CROWN, (1.07, .58, .23, -.24, 1.12)),  # dense shrubs
    (11, ERBA, (1.23, .73, .59, .01, .55)),  # lush grass
    (12, ASFALTO, (1.96, -.26, .46, .67, .40)),  # worn pale asphalt
    (13, INCOLTO, (1.90, -.55, .71, 1.15, 1.88)),  # rows of vines on dry grass
    (14, ASFALTO, (1.95, -.17, .53, .67, 1.65)),  # car parks with cars
    (15, CROWN, (1.20, -.05, .39, .44, 2.97)),
    (16, ERBA, (1.26, .52, .58, .16, 1.20)),  # grass and low shrubs
    (17, CROWN, (1.00, .33, .28, .01, 2.95)),
    (18, ERBA, (.94, .97, .19, -.59, .75)),  # pitches and tall grass
    (19, INCOLTO, (1.74, -.37, .60, .90, 1.15)),
    (20, CROWN, (.76, .90, .00, -.72, 2.09)),
    (21, INCOLTO, (1.42, -.05, .56, .60, .72)),  # scrub grass
    (22, CROWN, (1.40, -.01, .50, .51, 1.90)),  # vineyards
    (23, INCOLTO, (2.00, -.81, .77, 1.42, .47)),  # straw
    (24, CROWN, (.99, .93, .37, -.37, 1.57)),
    (25, ERBA, (1.14, 1.05, .57, -.27, .85)),  # lawns
    (26, CEMENTO, (2.42, -.51, .73, 1.14, .34)),  # light concrete
    (27, CEMENTO, (2.45, -.45, .76, 1.13, 1.17)),
    (28, ASFALTO, (1.42, .15, .39, .27, 2.50)),  # car park lines
    (29, TERRA, (2.11, -.80, .83, 1.47, 1.09)),  # bare soil and tracks
    (30, CROWN, (.78, .43, -.05, -.40, 2.96)),
    (31, ASFALTO, (1.43, .03, .33, .31, 1.30)),
]
HAZE = np.array([.69, .645, .5], np.float32)  # as colori.py
GAIN = (HAZE / (HAZE @ np.array([.2126, .7152, .0722], np.float32))).astype(np.float32)


def clock(message, since=[time.time()]):
    print(f"{time.time() - since[0]:6.1f} s  {message}", flush=True)


def to_cell(points, step):
    return [((x - X0) / step, (z - Z0) / step) for x, z in points]


def draw_lines(draw, lines, step):
    for points, width in lines:
        draw.line(to_cell(points, step), fill=1, width=max(1, round(width / step)), joint="curve")


def game_masks():
    """Houses at 0.5 m, roads, pavements, paths and rivers at 1 m, from the data of the game."""
    read = lambda name: json.loads((DATA / name).read_text())
    networks = [read("network.json")] + [read(f"{n}.json")["network"] for n in ("collegamento", "ovest", "nord", "est", "rende")]
    roads = [r for n in networks for r in n["roads"]]
    marks = read("marciapiedi.json")
    assert len(marks["styles"]) == len(roads), "scripts/marciapiedi.py è da rigenerare"
    rings = [(h["ring"], h.get("holes", [])) for h in read("buildings.json")]
    for name in ("collegamento", "ovest", "nord", "est", "rende"):
        data = read(f"{name}.json")
        rings += [(h["ring"], h.get("holes", [])) for h in data["buildings"]]
        rings += [(c[0], []) for c in data.get("context", [])]
    rings += [(c[0], []) for c in read("context.json")]
    size = {"fine": (round((X1 - X0) / .5), round((Z1 - Z0) / .5)), "m": (X1 - X0, Z1 - Z0)}
    houses = Image.new("L", size["fine"])
    d = ImageDraw.Draw(houses)
    for ring, holes in rings:
        d.polygon(to_cell(ring, .5), fill=1)
        for hole in holes:
            d.polygon(to_cell(hole, .5), fill=0)
    layers = {name: Image.new("L", size["m"]) for name in ("road", "path", "pave", "water")}
    draws = {name: ImageDraw.Draw(im) for name, im in layers.items()}
    for (points, width), style in zip(roads, marks["styles"]):
        # Narrower than the carriageway: the shoulders are what the orthophoto says they are.
        draw_lines(draws["path" if style in ("paving", "steps") else "road"], [(points, width - (0 if style in ("paving", "steps") else 1.6))], 1)
    for network in networks:
        draw_lines(draws["water"], [(r["p"], r["w"]) for r in network["rivers"]], 1)
        draw_lines(draws["road"], [(b["p"], b["w"]) for b in network.get("bridges", [])], 1)
    for flat in marks["strips"]:
        s = np.cumsum(np.array(flat).reshape(-1, 5), axis=0) / 100
        for a, b in zip(s[:-1], s[1:]):
            draws["pave"].polygon(to_cell([a[:2], b[:2], b[2:4], a[2:4]], 1), fill=1)
    return np.asarray(houses, bool), {name: np.asarray(im, bool) for name, im in layers.items()}


def orthophoto():
    """sRGB uint8 at 0.5 m over the sheet, rows from north to south, in strips so that the tiles are read once."""
    import math
    from affine import Affine
    from pyproj import Transformer as T
    from rasterio.enums import Resampling
    from rasterio.warp import reproject

    size = 2 * colori.EDGE / 2 ** colori.ZOOM
    to_web = T.from_crs(32633, 3857, always_xy=True)
    full = np.zeros((round((Z1 - Z0) / .5), round((X1 - X0) / .5), 3), np.uint8)
    for z in range(Z0, Z1, 500):
        z2 = min(z + 500, Z1)
        xs, ys = to_web.transform([ORIGIN_E + x for x in (X0, X1, X0, X1)], [ORIGIN_N - v for v in (z, z, z2, z2)])
        c0, c1 = (math.floor((v + colori.EDGE) / size) for v in (min(xs), max(xs)))
        r0, r1 = (math.floor((colori.EDGE - v) / size) for v in (max(ys), min(ys)))
        sheet = np.concatenate([np.concatenate([colori.tile(r, c) for c in range(c0, c1 + 1)], 1) for r in range(r0, r1 + 1)])
        out = np.zeros((3, round((z2 - z) / .5), round((X1 - X0) / .5)), np.float32)
        pixel = size / 256
        reproject(np.moveaxis(sheet.astype(np.float32), 2, 0), out, src_crs="EPSG:3857", dst_crs="EPSG:32633", resampling=Resampling.cubic,
                  src_transform=Affine(pixel, 0, c0 * size - colori.EDGE, 0, -pixel, colori.EDGE - r0 * size),
                  dst_transform=Affine(.5, 0, ORIGIN_E + X0, 0, -.5, ORIGIN_N - z))
        full[round((z - Z0) / .5):round((z2 - Z0) / .5)] = np.clip(np.moveaxis(out, 0, 2), 0, 255).astype(np.uint8)
    return full


def features(ortho):
    """Five numbers for each metre: brightness, three colour differences and texture, after taking the haze out."""
    h, w = ortho.shape[0] // 2, ortho.shape[1] // 2
    out = np.zeros((h, w, 5), np.float32)
    pool = lambda a: a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, *a.shape[2:]).mean((1, 3))
    for j0 in range(0, h, 1000):
        j1 = min(j0 + 1000, h)
        a, b = max(0, 2 * j0 - 8), min(2 * h, 2 * j1 + 8)
        block = ortho[a:b].astype(np.float32) / 255
        linear = np.where(block <= .04045, block / 12.92, ((block + .055) / 1.055) ** 2.4) * GAIN
        light = linear @ np.array([.2126, .7152, .0722], np.float32)
        spread = np.sqrt(np.maximum(ndi.uniform_filter(light ** 2, 5) - ndi.uniform_filter(light, 5) ** 2, 0))
        keep = slice(2 * j0 - a, 2 * j1 - a)
        rgb = pool(linear[keep])
        rgb = np.where(rgb <= .0031308, 12.92 * rgb, 1.055 * np.maximum(rgb, 1e-6) ** (1 / 2.4) - .055)
        r, g, bl = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        texture = np.minimum(pool(spread[keep]) / np.maximum(pool(light[keep]), .01), .6)
        out[j0:j1] = np.stack([rgb.max(-1) * 3, (g - r) * 10, (g - bl) * 8, (r - bl) * 8, texture * 5], -1)
    return out


def prototypes(feature):
    """The class of the nearest prototype for each metre (CROWN where nothing of the ground shows)."""
    centres = np.array([p[2] for p in PROTOTYPES], np.float32)
    names = np.array([p[1] for p in PROTOTYPES], np.uint8)
    flat = feature.reshape(-1, 5)
    out = np.empty(len(flat), np.uint8)
    for i in range(0, len(flat), 1 << 21):
        d = ((flat[i:i + (1 << 21), None, :] - centres[None]) ** 2).sum(-1)
        out[i:i + (1 << 21)] = names[d.argmin(1)]
    return out.reshape(feature.shape[:2])


def osm_ways(extra=()):
    """The latest copy of each way in the local Overpass extracts."""
    to_utm = Transformer.from_crs(4326, 32633, always_xy=True)
    found = {}
    for name in ("collegamento", "cosenza", "ovest-esteso", "rail", *extra):
        path = OSM / f"{name}.json"
        if not path.is_file():
            continue
        for e in json.loads(path.read_text())["elements"]:
            if e.get("type") == "way" and "geometry" in e:
                found[e["id"]] = e
    for ident, e in found.items():
        tags, geometry = e.get("tags", {}), e["geometry"]
        if len(geometry) < 2:
            continue
        xs, zs = to_utm.transform([p["lon"] for p in geometry], [p["lat"] for p in geometry])
        yield ident, tags, [(x - ORIGIN_E, ORIGIN_N - z) for x, z in zip(xs, zs)]


def osm_areas():
    """Polygons of OpenStreetMap that say what the ground is: [(kind, ring in local metres)]."""
    out = []
    for _, tags, ring in osm_ways(("rende",)):
        kind = None
        if tags.get("amenity") == "parking" or tags.get("landuse") in ("garages",):
            kind = "parcheggio"
        elif tags.get("leisure") == "pitch":
            kind = "campo" if tags.get("surface") in (None, "grass", "artificial_turf", "turf") else "campo-duro"
        elif tags.get("place") == "square" or tags.get("highway") == "pedestrian" and tags.get("area") == "yes":
            kind = "piazza"
        elif tags.get("landuse") in ("grass", "meadow", "recreation_ground", "cemetery", "flowerbed") or tags.get("leisure") in ("park", "garden"):
            kind = "verde"
        elif tags.get("landuse") in ("construction", "landfill", "quarry", "brownfield"):
            kind = "cantiere"
        elif tags.get("railway") == "rail" or tags.get("landuse") == "railway":
            kind = "ferrovia"
        if kind is None:
            continue
        if kind == "ferrovia" and tags.get("railway"):
            out.append((kind, ring, 3.5))
        elif ring[0] == ring[-1] and len(ring) > 3:
            out.append((kind, ring, 0))
            area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2
            if kind == "campo" and area >= 400:
                out.append(("turf", ring, 0))
    return out


def rasterise_osm(shape):
    layers = {k: Image.new("L", (shape[1], shape[0])) for k in ("parcheggio", "campo", "campo-duro", "turf", "piazza", "verde", "cantiere", "ferrovia")}
    draws = {k: ImageDraw.Draw(v) for k, v in layers.items()}
    for kind, ring, width in osm_areas():
        if width:
            draws[kind].line(to_cell(ring, 1), fill=1, width=round(width), joint="curve")
        else:
            draws[kind].polygon(to_cell(ring, 1), fill=1)
    return {k: np.asarray(v, bool) for k, v in layers.items()}


def nearest(valid, values, reach=None):
    """Fills the cells where `valid` is False with the value of the nearest valid one, up to `reach` cells."""
    distance, (i, j) = ndi.distance_transform_edt(~valid, return_indices=True)
    out = values[i, j]
    if reach is not None:
        out = np.where(distance <= reach, out, CROWN)
    return out


def terrain_slope():
    """Slope of the game's ground over 6 m in degrees, on the grid of 1 m of the sheet; flat outside `city`, where the survey is not read."""
    path = CACHE / "quote1m.f32"
    layout = subprocess.run(["node", "--experimental-strip-types", str(ROOT / "scripts/suolo.mjs"), str(path)], cwd=ROOT,
                            check=True, capture_output=True, text=True).stdout
    info = json.loads(layout.strip().splitlines()[-1])
    heights = np.fromfile(path, np.float32).reshape(info["rows"], info["cols"])
    heights = ndi.gaussian_filter(heights, 2)
    gx = (np.roll(heights, -3, 1) - np.roll(heights, 3, 1)) / 6
    gz = (np.roll(heights, -3, 0) - np.roll(heights, 3, 0)) / 6
    degrees = np.degrees(np.arctan(np.hypot(gx, gz)))
    out = np.zeros((Z1 - Z0, X1 - X0), np.float32)
    top, left = info["north"] - Z0, info["left"] - X0
    out[top:top + info["rows"], left:left + info["cols"]] = degrees
    return out


def classify(kinds, feature, masks, houses1m, osm, slope):
    """Combines the evidence on the grid of 1 m."""
    road, path, pave, water = (masks[k] for k in ("road", "path", "pave", "water"))
    density = ndi.uniform_filter(houses1m.astype(np.float32), 61)  # share of houses within 30 m
    town = density > .22
    out = kinds.copy()
    built = ndi.distance_transform_edt(~(road | pave | path | houses1m)) < 14
    # Shade and far-off dark grey are not asphalt: it lies where cars go, and in the sun.
    stray = (out == ASFALTO) & ~osm["parcheggio"] & (~built | (feature[..., 0] < .95))
    out[stray & ~(road | pave | path)] = CROWN
    near = ndi.binary_dilation(houses1m, iterations=3)
    # Walls lean over the foot of the houses and cast shade: the ground there is read from farther off.
    out[near & ~houses1m] = CROWN
    out[houses1m] = CROWN
    street = (road | pave | path) & ~houses1m
    out[street & (out == CROWN)] = ASFALTO
    # Dry-looking ground and shade among houses is paving, not grass.
    out[town & (out == INCOLTO)] = CEMENTO
    out[osm["parcheggio"] & np.isin(out, (CROWN, INCOLTO, TERRA, CEMENTO))] = ASFALTO
    out[osm["campo"] & np.isin(out, (CROWN, INCOLTO, TERRA))] = ERBA
    out[osm["campo-duro"] & np.isin(out, (CROWN, INCOLTO, ERBA))] = TERRA
    out[osm["piazza"] & ~houses1m & np.isin(out, (CROWN, CEMENTO, ASFALTO, INCOLTO, TERRA))] = LASTRE
    out[osm["verde"] & np.isin(out, (INCOLTO, CROWN)) & ~town] = ERBA
    out[osm["cantiere"] & np.isin(out, (INCOLTO, ERBA, CROWN))] = TERRA
    out[osm["ferrovia"] & ~road & ~houses1m] = GHIAIA
    out[road] = ASFALTO
    out[road & (kinds == TERRA) & ~town] = TERRA  # unpaved tracks
    out[pave] = LASTRE
    soft = path & np.isin(out, (CROWN, ERBA, INCOLTO, TERRA, CEMENTO))
    out[soft] = np.where(town, LASTRE, TERRA)[soft]
    # Banks of the rivers: shingle.
    bed = ndi.binary_dilation(water, iterations=2)
    out[water | (bed & np.isin(out, (CROWN, INCOLTO, TERRA)))] = GHIAIA
    # Ground hidden by trees, shade and walls takes the class of the nearest ground; far from any it is earth in the open and paving in town.
    # Asphalt, slabs and concrete do not lie on a bank: it is vegetation or earth, as beside it. A retaining wall by a road or a house may stay concrete.
    steep = (slope > 18) & ~(road | pave | path | houses1m)
    wall = (slope > 40) & (ndi.distance_transform_edt(~(road | pave | houses1m)) < 6)
    on_bank = steep & np.isin(out, (ASFALTO, LASTRE, CEMENTO))
    out[on_bank & wall] = CEMENTO
    bank = on_bank & ~wall
    ground_class = np.isin(out, (ERBA, INCOLTO, TERRA)) & ~bank
    near_ground = nearest(ground_class, out, reach=20)
    out[bank] = np.where(near_ground == CROWN, INCOLTO, near_ground)[bank]
    # A shaded verge belongs to the ground beside the road, not to the road.
    known = out != CROWN
    ground = known & ~(road | pave | path)
    beside = np.where(ndi.distance_transform_edt(~ground) <= 7, nearest(ground, out), nearest(known, out, reach=14))
    filled = np.where(known, out, beside)
    default = np.where(town | ndi.binary_dilation(houses1m, iterations=6), CEMENTO, TERRA).astype(np.uint8)
    out = np.where(filled == CROWN, default, filled).astype(np.uint8)
    return out, town


WEIGHTS = np.array([[1, 1, 1], [1, 2, 1], [1, 1, 1]], np.float32)


def majority(grid, size):
    """The most frequent class in a window of size × size, ties to the lower class."""
    votes = np.stack([ndi.uniform_filter((grid == k).astype(np.float32), size) for k in range(1, 8)], -1)
    return (votes.argmax(-1) + 1).astype(np.uint8)


def to_cells(grid):
    """Majority of each square of 2 m (the 1 m pixels are laid out from X0, Z0), then a clean-up of islands."""
    h, w = ROWS * CELL, COLUMNS * CELL
    padded = np.full((h, w), CEMENTO, np.uint8)
    rows, cols = min(h, grid.shape[0]), min(w, grid.shape[1])
    padded[:rows, :cols] = grid[:rows, :cols]
    counts = np.zeros((ROWS, COLUMNS, 8), np.uint8)
    for dj in range(CELL):
        for di in range(CELL):
            part = padded[dj::CELL, di::CELL]
            for k in range(1, 8):
                counts[..., k] += part == k
    cells = counts.argmax(-1).astype(np.uint8)
    # modal filter of 3×3 with the centre counted double: removes single cells and ragged borders
    votes = np.stack([ndi.convolve((cells == k).astype(np.float32), WEIGHTS) for k in range(1, 8)], -1)
    return np.where(votes.max(-1) > 0, votes.argmax(-1) + 1, cells).astype(np.uint8)


def drop_islands(cells, smallest=3):
    out = cells.copy()
    for k in range(1, 8):
        labels, n = ndi.label(cells == k)
        if not n:
            continue
        sizes = ndi.sum(np.ones_like(labels), labels, index=np.arange(1, n + 1))
        small = np.isin(labels, 1 + np.flatnonzero(sizes < smallest))
        out[small] = 0
    gone = out == 0
    return np.where(gone, nearest(~gone, out), out).astype(np.uint8)


def wall_distance(houses):
    """Signed distance from the walls (negative inside) at the centre of each square, bilinear from the field at 0.5 m."""
    outside = ndi.distance_transform_edt(~houses) - .5
    inside = ndi.distance_transform_edt(houses) - .5
    field = np.where(houses, -inside, outside).astype(np.float32) * .5
    field = np.clip(field, -3, 3)
    ys = (np.arange(ROWS) * CELL + CELL / 2) / .5 - .5
    xs = (np.arange(COLUMNS) * CELL + CELL / 2) / .5 - .5
    yy, xx = np.meshgrid(ys, xs, indexing="ij")
    return ndi.map_coordinates(field, [np.clip(yy, 0, field.shape[0] - 1), np.clip(xx, 0, field.shape[1] - 1)], order=1)


def surveyed(cells):
    """What the photographs show wins: a square in asphalt stays so, although OpenStreetMap calls it a square and the rest are in slabs."""
    ys, xs = np.mgrid[:ROWS, :COLUMNS] * CELL + CELL / 2
    for kind, ring in SOILS:
        cells = np.where(contains_xy(Polygon(ring), xs + X0, ys + Z0) & (cells != IGNOTO), kind, cells)
    for row in json.loads((ROOT / "scripts/piazzali-rilievi.json").read_text()):
        if row["kind"] == "asfalto":
            cells = np.where(contains_xy(Polygon(row["ring"], row.get("holes")), xs + X0, ys + Z0) & (cells != IGNOTO), ASFALTO, cells)
    return cells


def wall_code(sdf):
    """0 to 4: inside, 0.2 m to 1.8 m deep in steps of 0.4 m (a cell next to a wall is at most 2 m inside). 5 to 8: outside, 0 to 0.75 m in steps of 0.25 m, then 8 stands for farther."""
    inside = np.clip(4 - np.round((-sdf - .2) / .4), 0, 4)
    outside = 5 + np.clip(np.round(sdf / .25), 0, 3)
    return np.where(sdf < 0, inside, outside).astype(np.uint8)


def woodland(packed):
    """Mark earth and grass under dense canopy, from the footprints of the crowns of AGEA 2024."""
    trees = json.loads(subprocess.check_output(["node", str(ROOT / "scripts/alberi-dati.mjs")], cwd=ROOT))
    canvas = Image.new("L", (COLUMNS * CELL, ROWS * CELL))
    draw = ImageDraw.Draw(canvas)
    for x, z, _, radius_dm in trees:
        if not radius_dm:
            continue
        x, z, r = x - X0 - .5, z - Z0 - .5, radius_dm / 10
        left, top, right, bottom = ceil(x - r), ceil(z - r), floor(x + r), floor(z + r)
        if left <= right and top <= bottom:
            draw.ellipse((left, top, right, bottom), fill=1)
    cover = ndi.uniform_filter(np.asarray(canvas, np.float32), size=25, mode="constant")
    dense = cover.reshape(ROWS, CELL, COLUMNS, CELL).mean((1, 3)) >= .46

    wall = (packed >> 3) & 15
    offset = 4 << 3
    packed = packed - (wall >= 9).astype(np.uint8) * offset
    marked = dense & (wall >= 5) & ((packed & 7) >= TERRA) & (packed < 128)
    clock(f"sottobosco: {np.count_nonzero(marked) * CELL**2 / 1e4:.1f} ha")
    return packed + marked.astype(np.uint8) * offset


def save(path, packed):
    Image.fromarray(packed.astype(np.uint8), "L").save(path, lossless=True, quality=100, method=6, exact=True)


def main():
    debug = "--debug" in sys.argv
    path = DATA / "suolo.webp"
    if "--rilievi" in sys.argv or "--sottobosco" in sys.argv:
        packed = np.asarray(Image.open(path).convert("L"))
        if "--rilievi" in sys.argv:
            cells = surveyed(packed & 7)
            print(f"{(cells != packed & 7).sum()} quadrati cambiati")
            packed = np.where(cells == packed & 7, packed, cells | (packed & 0x78))
        save(path, woodland(packed))
        return
    extra = ("nord", "est", "rende")
    required = ("collegamento", "cosenza", "ovest-esteso", *extra)
    if "--piazzali" in sys.argv and not all((OSM / (name + ".json")).is_file() for name in required):
        raise SystemExit("Servono gli estratti OpenStreetMap " + ", ".join(required) + " in .cache/osm")
    cached = CACHE / "ortho05.npy"
    CACHE.mkdir(parents=True, exist_ok=True)
    if cached.is_file():
        ortho = np.load(cached)
    else:
        ortho = orthophoto()
        np.save(cached, ortho)
    clock(f"orthophoto {ortho.shape[1]}×{ortho.shape[0]}")
    houses, masks = game_masks()
    clock("game outlines")
    feature = features(ortho)
    kinds = prototypes(feature)
    clock("colour classes")
    houses1m = houses.reshape(houses.shape[0] // 2, 2, houses.shape[1] // 2, 2).mean((1, 3)) > .5
    if "--piazzali" in sys.argv:
        from piazzali import write_paving
        write_paving(DATA, (X0, Z0), kinds, masks, houses1m, terrain_slope(), osm_ways(extra))
        return
    osm = rasterise_osm(kinds.shape)
    slope = terrain_slope()
    grid, town = classify(kinds, feature, masks, houses1m, osm, slope)
    clock("combined")
    cells = surveyed(drop_islands(to_cells(majority(grid, 9)), 20))
    # Squares whose centre lies in a house are unknown: the shader leaves them out of the blend.
    sdf = wall_distance(houses)
    cells = np.where(sdf < 0, IGNOTO, cells).astype(np.uint8)
    steps = wall_code(sdf)
    turf = osm["turf"].reshape(ROWS, CELL, COLUMNS, CELL).mean((1, 3)) > .5
    flag = (turf & (cells == ERBA)).astype(np.uint8)
    packed = (cells | (steps << 3) | (flag << 7)).astype(np.uint8)
    save(path, woodland(packed))
    clock(f"{path.name}: {path.stat().st_size / 1024:.0f} kB, {COLUMNS}×{ROWS}")
    share = np.bincount(cells.ravel(), minlength=8) / cells.size
    print("  ".join(f"{k} {100 * s:.1f}%" for k, s in zip(KINDS, share)))
    if debug:
        np.save(CACHE / "cells.npy", cells)
        np.save(CACHE / "grid1m.npy", grid)


if __name__ == "__main__":
    main()
