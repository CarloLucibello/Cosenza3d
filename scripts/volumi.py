# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2", "rasterio>=1.4", "scipy>=1.14"]
# ///
"""Compare generic roofs from heights.mjs with the LiDAR, grouped by EUBUCCO footprint."""

import argparse
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from affine import Affine
from rasterio.features import rasterize
from scipy.ndimage import binary_erosion

import lidar


def load(folder):
    index = json.loads((folder / "indice.json").read_text())
    west, north, cols, rows = (index[k] for k in ("west", "north", "cols", "rows"))
    ground = np.memmap(folder / "suolo.f32", np.float32, "r", shape=(rows, cols))
    groups = defaultdict(list)
    for part in json.loads((folder / "sagome.json").read_text()):
        groups[part["id"].split(":")[0]].append(part)
    return (west, north, west + cols - 1, north + rows - 1), ground, groups


def roofs(parts, x, z):
    frame = Affine.translation(x[0, 0] - .5, z[0, 0] - .5)
    top = np.full(x.shape, np.nan)
    for part in parts:
        rings = [part["ring"], *part.get("holes", [])]
        polygon = {"type": "Polygon", "coordinates": [r + r[:1] for r in rings]}
        inside = rasterize([polygon], x.shape, transform=frame).astype(bool)
        x0, z0 = part["ring"][0]
        dx, dz = x[inside] - x0, z[inside] - z0
        y = np.minimum.reduce([a * dx + b * dz + c for a, b, c in part["roof"]])
        top[inside] = np.fmax(top[inside], y)
    return top


def compare(folder, previous):
    bounds, ground, groups = load(folder)
    if previous:
        other, old_ground, old = load(previous)
        if other != bounds:
            raise ValueError("Le due misure devono coprire lo stesso rettangolo")
    west, north, east, south = bounds
    surface = lidar.grid("last", bounds, 1)
    bare = lidar.grid("dtm", bounds, 1)
    writer = csv.writer(sys.stdout)
    fields = ["gioco_m3", "scarto_pct", "errore_medio_interno_m"]
    header = ["id", "area_m2", "lidar_m3", *fields]
    if previous:
        header.extend("prima_" + k for k in fields)
    writer.writerow(header)
    for key, parts in groups.items():
        if previous and key not in old:
            continue
        versions = [(parts, ground)]
        if previous:
            versions.append((old[key], old_ground))
        points = np.array([p for buildings, _ in versions for b in buildings for p in b["ring"]])
        x0, z0 = np.floor(points.min(axis=0)).astype(int)
        x1, z1 = np.ceil(points.max(axis=0)).astype(int)
        if x0 < west or z0 < north or x1 > east or z1 > south:
            continue
        z, x = np.mgrid[z0:z1+1, x0:x1+1]
        window = np.s_[z0-north:z1-north+1, x0-west:x1-west+1]
        models = [(roofs(buildings, x, z), terrain[window]) for buildings, terrain in versions]
        # Identical samples for both versions, including any courtyard opened by the change.
        mask = np.logical_or.reduce([np.isfinite(top) for top, _ in models])
        reference = surface[window] - bare[window]
        if not mask.any() or not np.isfinite(reference[mask]).all():
            continue
        volume = np.maximum(0, reference[mask]).sum(dtype=float)
        core = binary_erosion(mask)
        row = [key, mask.sum(), round(volume, 1)]
        for top, terrain in models:
            height = np.fmax(top, terrain)
            estimate = (height - terrain)[mask].sum(dtype=float)
            error = np.abs(height[core] - surface[window][core])
            row.extend([round(estimate, 1), round(100 * (estimate - volume) / volume, 2) if volume else "",
                        round(error.mean(), 2) if error.size else ""])
        writer.writerow(row)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Volumi per sagoma su una griglia di un metro, in CSV.")
    parser.add_argument("cartella", type=Path, help="Cartella scritta da scripts/heights.mjs")
    parser.add_argument("--prima", type=Path, help="Seconda misura da confrontare sull’unione delle due impronte")
    args = parser.parse_args()
    compare(args.cartella, args.prima)
