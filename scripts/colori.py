# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2.0", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4", "scipy>=1.14"]
# ///
"""Colours of the houses of the old town and of the Corso, added to public/data/buildings.json. Run it after buildings.py.

uv run --script scripts/colori.py [picture.png]

The roofs are read inside each footprint on the AGEA orthophoto of June 2024. The walls, read on photographs one by one,
come from scripts/colori_muri.json. With a picture, it draws the outlines over the orthophoto, to check the alignment.
"""

import io
import json
import math
import ssl
import sys
import time
import urllib.request
from collections import defaultdict
from pathlib import Path

import certifi
import numpy as np
from affine import Affine
from PIL import Image, ImageDraw
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.features import rasterize
from rasterio.warp import reproject
from scipy.ndimage import binary_erosion, gaussian_filter, sobel

from coordinate import EPSG, ORIGIN_E, ORIGIN_N, UTM_CRS

ROOT = Path(__file__).resolve().parents[1]
HOUSES = ROOT / "public/data/buildings.json"
WALLS = ROOT / "scripts/colori_muri.json"
TILES = ROOT / ".cache/agea"
SERVICE = ("https://geoportale.agea.gov.it/image/rest/services/AgEA/Ortofoto_AgEA_2024/ImageServer/WMTS/tile/1.0.0/"
           "AgEA_Ortofoto_AgEA_2024/default/default028mm/{z}/{row}/{col}")
ZOOM, EDGE = 18, 20037508.342789244
STEP, MARGIN = 0.4, 30
# The image may lie up to REACH metres away from the outlines: it is compared with them in windows of twice WINDOW, every GRID metres.
REACH, WINDOW, GRID = 10.0, 50, 50
# The air between the plane and the ground adds blue: measured on the same roofs in the photograph from Corso Vittorio Emanuele.
HAZE = np.array([.69, .645, .5])


def tile(row, col):
    path = TILES / f"{ZOOM}-{row}-{col}.jpg"
    if not path.exists():
        TILES.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(SERVICE.format(z=ZOOM, row=row, col=col), headers={"User-Agent": "python-urllib"})
        with urllib.request.urlopen(request, timeout=60, context=ssl.create_default_context(cafile=certifi.where())) as r:
            path.write_bytes(r.read())
        time.sleep(0.15)
    return np.asarray(Image.open(io.BytesIO(path.read_bytes())).convert("RGB"))


def orthophoto(west, north, east, south):
    """The image on a local grid, in linear light, rows from north to south."""
    size = 2 * EDGE / 2 ** ZOOM
    to_web = Transformer.from_crs(EPSG, 3857, always_xy=True)
    xs, ys = to_web.transform([ORIGIN_E + x for x in (west, east, west, east)], [ORIGIN_N - z for z in (north, north, south, south)])
    c0, c1 = (math.floor((v + EDGE) / size) for v in (min(xs), max(xs)))
    r0, r1 = (math.floor((EDGE - v) / size) for v in (max(ys), min(ys)))
    sheet = np.concatenate([np.concatenate([tile(r, c) for c in range(c0, c1 + 1)], 1) for r in range(r0, r1 + 1)])
    linear = np.where(sheet <= 10, sheet / 255 / 12.92, ((sheet / 255 + .055) / 1.055) ** 2.4).astype(np.float32)
    out = np.zeros((3, round((south - north) / STEP), round((east - west) / STEP)), np.float32)
    pixel = size / 256
    reproject(np.moveaxis(linear, 2, 0), out, src_crs="EPSG:3857", dst_crs=UTM_CRS, resampling=Resampling.bilinear,
              src_transform=Affine(pixel, 0, c0 * size - EDGE, 0, -pixel, EDGE - r0 * size),
              dst_transform=Affine(STEP, 0, ORIGIN_E + west, 0, -STEP, ORIGIN_N - north))
    return np.moveaxis(out, 0, 2)


def polygon(house):
    return {"type": "Polygon", "coordinates": [r + r[:1] for r in [house["ring"], *house.get("holes", [])]]}


class Sheet:
    def __init__(self, houses):
        points = np.array([p for h in houses for p in h["ring"]])
        self.west, self.north = np.floor(points.min(0)) - MARGIN
        east, south = np.ceil(points.max(0)) + MARGIN
        self.image = orthophoto(self.west, self.north, east, south)
        self.light = self.image @ np.array([.2126, .7152, .0722], np.float32)
        shape = self.light.shape
        frame = Affine(STEP, 0, self.west, 0, STEP, self.north)
        self.ids = rasterize([(polygon(h), i + 1) for i, h in enumerate(houses)], shape, transform=frame, dtype="int32")
        tone = gaussian_filter(np.log(self.light + .01), 1)
        self.contrast = np.minimum(np.hypot(sobel(tone, 0), sobel(tone, 1)), 2)
        edge = np.zeros(shape, np.float32)
        built = self.ids > 0
        edge[1:] += built[1:] != built[:-1]
        edge[:, 1:] += built[:, 1:] != built[:, :-1]
        self.outline = gaussian_filter(np.minimum(edge, 1), 1)

    def cell(self, x, z):
        return (z - self.north) / STEP, (x - self.west) / STEP

    def match(self, x, z):
        """How well the image, moved by up to REACH in each direction, repeats the outlines around a point."""
        n, m = round(WINDOW / STEP), round(REACH / STEP)
        if min(self.ids.shape) < 2 * (n + m):
            return np.zeros((2 * m + 1,) * 2)
        i, j = (min(max(round(v), n + m), size - n - m) for v, size in zip(self.cell(x, z), self.ids.shape))
        ref = np.zeros((2 * (n + m),) * 2)
        ref[m:-m, m:-m] = self.outline[i - n:i + n, j - n:j + n]
        part = self.contrast[i - n - m:i + n + m, j - n - m:j + n + m]
        if ref.sum() < 60 or not part.std():
            return np.zeros((2 * m + 1,) * 2)
        ref[m:-m, m:-m] -= ref[m:-m, m:-m].mean()
        product = np.fft.irfft2(np.fft.rfft2(part - part.mean()) * np.conj(np.fft.rfft2(ref)), s=ref.shape)
        near = np.roll(product, (m, m), (0, 1))[:2 * m + 1, :2 * m + 1]
        return near / (part.std() * ref.std() * ref.size)

    def offsets(self, points):
        """Metres east and south from the outlines to the image: they change slowly, so neighbours vote together."""
        xs = np.arange(self.west, self.west + self.ids.shape[1] * STEP + GRID, GRID)
        zs = np.arange(self.north, self.north + self.ids.shape[0] * STEP + GRID, GRID)
        votes = np.array([[self.match(x, z) for x in xs] for z in zs])
        votes = gaussian_filter(votes, (1, 1, .8, .8))
        rows, cols = np.unravel_index(votes.reshape(*votes.shape[:2], -1).argmax(-1), votes.shape[2:])
        self.field = np.dstack([cols, rows]) * STEP - REACH
        at = [np.clip(np.round((points[:, k] - o) / GRID).astype(int), 0, n - 1) for k, o, n in ((1, zs[0], len(zs)), (0, xs[0], len(xs)))]
        offsets = self.field[at[0], at[1]]
        quality = votes.max(axis=(-2, -1))[at[0], at[1]]
        offsets[quality <= 0] = np.nan
        return offsets

    def read(self, house, offset):
        """The colour of a roof in linear light, or None where trees or shade cover it."""
        if not np.isfinite(offset).all():
            return None
        corners = [[(x + offset[0], z + offset[1]) for x, z in r] for r in (house["ring"], *house.get("holes", []))]
        cells = [[self.cell(x, z)[::-1] for x, z in r] for r in corners]
        low = np.floor(np.min(cells[0], 0)).astype(int) - 2
        size = np.ceil(np.max(cells[0], 0)).astype(int) + 3 - low
        mask = Image.new("L", tuple(int(v) for v in size))
        for k, r in enumerate(cells):
            ImageDraw.Draw(mask).polygon([tuple(p - low) for p in np.array(r)], fill=int(k == 0))
        mask = np.asarray(mask) > 0
        inner = next((m for m in (binary_erosion(mask, iterations=n) for n in (2, 1)) if m.sum() >= 12), None)
        if inner is None:
            return None
        pixels = self.image[low[1]:low[1] + size[1], low[0]:low[0] + size[0]][inner]
        # Reject shadows even when they take up more than the lowest 30% of the roof.
        light = pixels @ [.2126, .7152, .0722]
        lo, hi = np.percentile(light, [30, 85])
        lit = pixels[(light >= max(lo, .5 * hi, .07)) & (light <= hi)]
        if len(lit) < 6:
            return None
        r, g, b = np.median(lit, 0)
        light = .2126 * r + .7152 * g + .0722 * b
        if light < .07 or r < .93 * g or light < .15 and b > 1.02 * r:
            return None
        return np.array([r, g, b])


def part(house):
    return house["id"].split(":")[0], house.get("look", house["id"])


def srgb(colour):
    c = np.clip(colour, 0, 1)
    return "#%02x%02x%02x" % tuple(np.round(255 * np.where(c <= .0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - .055)).astype(int))


def material(colour):
    # Grey or white: metal, membranes and paving. Dark red without yellow: painted sheets.
    r, g, b = colour
    return srgb(colour * HAZE), bool(r < 1.12 * b or r > 1.6 * g and g < .97 * b)


def covers(houses):
    """Keep earlier readings and sample the rest in 600 m windows with neighbouring outlines."""
    result = {}
    centres = np.array([np.mean(h["ring"], 0) for h in houses])
    windows = defaultdict(list)
    for i, h in enumerate(houses):
        if "cover" in h:
            result[h["id"]] = h["cover"], h.get("sheet", False)
        else:
            windows[tuple(centres[i] // 600)].append(i)
    for n, indices in enumerate(windows.values(), 1):
        points = centres[indices]
        near = np.all((centres >= points.min(0) - 150) & (centres <= points.max(0) + 150), axis=1)
        sheet = Sheet([houses[i] for i in np.flatnonzero(near)])
        for i, offset in zip(indices, sheet.offsets(points)):
            colour = sheet.read(houses[i], offset)
            if colour is not None:
                result[houses[i]["id"]] = material(colour)
        if n % 10 == 0 or n == len(windows):
            print(f"Finestre AGEA {n}/{len(windows)}, letti {len(result)} tetti", flush=True)
    return result


def main():
    houses = json.loads(HOUSES.read_text())
    walls = {id_: wall["colore"] for id_, wall in json.loads(WALLS.read_text()).items()}
    # The parts of a house share their plaster.
    whole = {part(h): walls[h["id"]] for h in houses if h["id"] in walls}
    sheet = Sheet(houses)
    offsets = sheet.offsets(np.array([np.mean(h["ring"], 0) for h in houses]))
    missing = metal = 0
    for house, offset in zip(houses, offsets):
        for key in ("wall", "cover", "sheet"):
            house.pop(key, None)
        wall = walls.get(house["id"]) or whole.get(part(house))
        if wall:
            house["wall"] = wall
        colour = sheet.read(house, offset)
        if colour is None:
            missing += 1
            continue
        house["cover"], other = material(colour)
        if other:
            house["sheet"] = True
            metal += 1
    HOUSES.write_text(json.dumps(houses, separators=(",", ":")) + "\n")
    print(f"{len(houses)} tetti: {len(houses) - missing - metal} di coppi, {metal} di altro materiale, {missing} non leggibili; "
          f"{sum('wall' in h for h in houses)} muri dalle foto")
    if len(sys.argv) > 1:
        picture = Image.fromarray((np.clip(sheet.image, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
        draw = ImageDraw.Draw(picture)
        for house, (dx, dz) in zip(houses, offsets):
            if not np.isfinite([dx, dz]).all():
                continue
            colour = (255, 255, 0) if "sheet" in house else (0, 255, 255) if "cover" in house else (255, 0, 255)
            draw.polygon([sheet.cell(x + dx, z + dz)[::-1] for x, z in house["ring"]], outline=colour)
        picture.save(sys.argv[1])


if __name__ == "__main__":
    main()
