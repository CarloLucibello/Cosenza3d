# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2", "pillow>=11", "pyproj>=3.7,<4", "rasterio>=1.4", "scipy>=1.14", "shapely>=2.1,<3", "affine"]
# ///
"""Recover the low vegetation that was merged with the crowns in the AGEA 2024 masks."""

import argparse
import gzip
import json
import os
from math import ceil, hypot
from pathlib import Path

import numpy as np
from affine import Affine
from rasterio.features import rasterize, shapes
from scipy import ndimage as ndi
from shapely import normalize
from shapely.geometry import LineString, Polygon, shape

import alberi
import canopy
from piazzali import polygons

ROOT, DATA, STEP = alberi.ROOT, alberi.DATA, alberi.CELL
BOUNDS = (-3120, -6700, 1400, 500)
LEFT, TOP, RIGHT, BOTTOM = BOUNDS
SIZE = (round((BOTTOM - TOP) / STEP), round((RIGHT - LEFT) / STEP))
GRID = Affine(STEP, 0, LEFT, 0, STEP, TOP)


def read(name):
    return json.loads((DATA / (name + ".json")).read_text())


def overlap(grid, bounds):
    x, z, u, v = bounds
    a, b = round((z - TOP) / STEP), round((v - TOP) / STEP)
    c, d = round((x - LEFT) / STEP), round((u - LEFT) / STEP)
    return grid[a:b, c:d]


def observed(cached, blocks):
    field = alberi.smooth_field(np.asarray(json.loads((cached / "spostamenti.json").read_text())))
    canopy_mask, green = np.zeros(SIZE, bool), np.zeros(SIZE, bool)
    for zone, x0, z0, x1, z1 in blocks:
        with np.load(cached / "maschere" / f"{zone}_{x0}_{z0}.npz") as pic:
            mask = np.unpackbits(pic["mask"], axis=1)[:, :int(pic["shape"][1])]
            r, g, b = np.moveaxis(pic["rgb"].astype(np.int16), -1, 0)
            green_pixels = (g >= r + 7) & (g >= b - 3) & (g > 28)
            west, north = float(pic["west"]), float(pic["north"])
        z, x = np.indices((round((z1 - z0) / STEP), round((x1 - x0) / STEP)), dtype=np.float32)
        # A smooth 50 m registration field suffices on a 10 m control grid.
        yy, xx = np.mgrid[:ceil(z.shape[0] / 20) + 1, :ceil(z.shape[1] / 20) + 1] * 10
        dx, dz = field(np.stack((xx + x0, yy + z0), -1).reshape(-1, 2)).reshape(*xx.shape, 2).transpose(2, 0, 1)
        control = [(z + .5) / 20, (x + .5) / 20]
        u = (x + .5) * STEP + x0 + ndi.map_coordinates(dx, control, order=1) - west
        v = (z + .5) * STEP + z0 + ndi.map_coordinates(dz, control, order=1) - north
        overlap(canopy_mask, (x0, z0, x1, z1))[:] = ndi.map_coordinates(mask, [v / STEP - .5, u / STEP - .5], order=0)
        overlap(green, (x0, z0, x1, z1))[:] = ndi.map_coordinates(green_pixels, [v - .5, u - .5], order=0)
    return canopy_mask, green


def ground_masks():
    districts = alberi.zone_files()
    networks = [read("network")] + [z["network"] for z in districts]
    buildings = read("buildings") + [h for z in districts for h in z["buildings"]]
    context = read("context") + [c for z in districts for c in z["context"]]
    houses = [Polygon(h["ring"], h.get("holes")) for h in buildings] + [Polygon(c[0]) for c in context]
    roads = [LineString(p).buffer(w / 2 + .12, cap_style="flat") for n in networks for p, w in n["roads"] if len(p) > 1]
    bridges = [(b["p"], b["w"]) for n in networks for b in n.get("bridges", [])]
    roads += [LineString(p).buffer(w / 2 + .5, cap_style="flat") for p, w in bridges if len(p) > 1]
    rivers = [LineString(r["p"]).buffer(r["w"] / 2, cap_style="flat") for n in networks for r in n["rivers"]]
    paving = [Polygon(p["ring"], p["holes"]) for p in read("piazzali")]
    for flat in read("marciapiedi")["strips"]:
        strip = np.cumsum(np.asarray(flat).reshape(-1, 5), axis=0) / 100
        paving.extend(Polygon([a[:2], b[:2], b[2:4], a[2:4]]) for a, b in zip(strip[:-1], strip[1:]))
    def mask(items):
        return rasterize(items, out_shape=SIZE, transform=GRID).astype(bool)
    road, river = mask(roads), mask(rivers)
    hard = road | river | mask(houses + paving)
    survey = canopy.survey([list(h.exterior.coords) for h in houses], bridges, BOUNDS)
    return survey, hard, road, river


def on_photo(a):
    # The LiDAR grid samples at whole metre coordinates.
    return a[np.ix_((np.arange(SIZE[0]) + 1) // 2, (np.arange(SIZE[1]) + 1) // 2)]


def outline_measures(poly):
    rect = list(poly.minimum_rotated_rectangle.exterior.coords)
    sides = sorted(hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip(rect, rect[1:]))
    return sides[-1], sides[0]


def make_patches(tree, green, survey, hard, road, river):
    low = on_photo(survey.low)
    high = on_photo(survey.chm > 3.2)
    tall = ndi.binary_erosion(high)
    support = ndi.binary_dilation(low, iterations=2)
    near_road = ndi.binary_dilation(road, iterations=12)
    near_water = ndi.binary_dilation(river, iterations=14)
    # Let present vegetation corroborate the old low returns. Thin, clearly green
    # shapes by paths or water can survive a missing return.
    inferred = tree & green & ~high & (near_road | near_water)
    extent = ((tree | green) & support) | inferred
    extent = ndi.binary_closing(extent, iterations=1) & ~hard & ~tall
    labels, n = ndi.label(extent)
    sizes = np.bincount(labels.ravel(), minlength=n + 1)
    keep = (sizes >= 18) & (sizes <= 16000)
    keep[0] = False
    footprints = keep[labels]
    cover = np.bincount(labels.ravel(), weights=low.ravel(), minlength=n + 1)
    water = np.bincount(labels.ravel(), weights=near_water.ravel(), minlength=n + 1)
    streets = np.bincount(labels.ravel(), weights=near_road.ravel(), minlength=n + 1)
    color = np.bincount(labels.ravel(), weights=green.ravel(), minlength=n + 1)
    source_height = on_photo(np.clip(survey.first - survey.dtm, .6, 2.0))
    heights = np.bincount(labels.ravel(), weights=np.where(low, source_height, 0).ravel(), minlength=n + 1)
    result = []
    for geom, label in shapes(labels, mask=footprints, transform=GRID):
        i = int(label)
        measured = cover[i] >= max(5, .28 * sizes[i])
        for part in polygons(shape(geom).simplify(.32)):
            if part.area < 4:
                continue
            length, width = outline_measures(part)
            thin = width <= 3.7 and length >= 2.6 * width
            shore = water[i] >= .28 * sizes[i]
            if not measured and not (thin and length >= 6 and color[i] >= .72 * sizes[i]):
                continue
            kind = "ripa" if shore else "siepe" if thin and streets[i] >= .20 * sizes[i] else "arbusti"
            h = heights[i] / cover[i] if measured else .85 if shore else .7
            result.append((normalize(part), kind, round(float(h), 2), bool(measured)))
    return result


def records(patches):
    def coords(ring):
        return [[round(x, 2), round(z, 2)] for x, z in list(ring.coords)[:-1]]

    return [dict(kind=kind, height=h, measured=known, ring=coords(p.exterior), holes=[coords(r) for r in p.interiors])
            for p, kind, h, known in patches]


def surveyed():
    rows = json.loads((ROOT / "scripts/verde-basso-rilievi.json").read_text())
    return [(normalize(Polygon(r["ring"])), r["kind"], r["height"], False) for r in rows]


def write(data, path):
    text = json.dumps(data, separators=(",", ":")).encode()
    tmp = path.with_suffix(f".{os.getpid()}.tmp")
    try:
        tmp.write_bytes(gzip.compress(text, mtime=0))
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--maschere", type=Path, default=alberi.CACHE, help="directory .cache/alberi con maschere e registrazione")
    parser.add_argument("--debug", action="store_true", help="salva le letture in .cache/verde-basso")
    args = parser.parse_args()
    blocks = alberi.blocks()
    missing = [f"{zone}_{x}_{z}.npz" for zone, x, z, _, _ in blocks if not (args.maschere / "maschere" / f"{zone}_{x}_{z}.npz").is_file()]
    if missing or not (args.maschere / "spostamenti.json").is_file():
        parser.error(f"Maschere o registrazione mancanti in {args.maschere}. Esegui scripts/alberi.py.")
    tree, green = observed(args.maschere, blocks)
    print(f"Ortofoto: {len(blocks)} maschere registrate", flush=True)
    survey, hard, road, river = ground_masks()
    traced = surveyed()
    existing = rasterize([p.buffer(.2) for p, *_ in traced], out_shape=SIZE, transform=GRID).astype(bool)
    patches = traced + make_patches(tree, green, survey, hard | existing, road, river)
    if not patches:
        raise SystemExit("Nessuna fascia di vegetazione bassa riconosciuta")
    data = records(patches)
    write(data, DATA / "verde-basso.bin")
    if args.debug:
        folder = ROOT / ".cache/verde-basso"
        folder.mkdir(parents=True, exist_ok=True)
        for name, grid in (("maschera", tree), ("verde", green), ("esclusi", hard), ("lidar-basso", survey.low)):
            np.save(folder / (name + ".npy"), grid)
        (folder / "contorni.json").write_text(json.dumps(data))
    for kind in ("bordura", "siepe", "arbusti", "ripa"):
        rows = [r for r in patches if r[1] == kind]
        print(f"{kind}: {len(rows)} contorni, {sum(p.area for p, *_ in rows):,.0f} m², "
              f"{sum(known for _, _, _, known in rows)} con riscontro LiDAR", flush=True)


if __name__ == "__main__":
    main()
