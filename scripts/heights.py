# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2.0", "rasterio>=1.4", "pillow>=11", "scipy>=1.14"]
# ///
"""Compare the heights of the game, written by scripts/heights.mjs, with the LiDAR surface.

uv run --script scripts/heights.py [folder]                      table of all the places
uv run --script scripts/heights.py [folder] x0,z0,x1,z1 out.png  LiDAR, game and difference in one rectangle

`collegamento`, `ovest`, `nord`, `est` and `rende` stand for the folders written by `scripts/heights.mjs` with the same name.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion

import lidar

extension_data = json.loads((Path(__file__).resolve().parents[1] / "src/estensioni.json").read_text())
districts = ("collegamento", "ovest", "nord", "est", "rende", *(zone["id"] for zone in extension_data))
folder = Path(f".cache/lidar/gioco-{sys.argv[1]}" if sys.argv[1:] and sys.argv[1] in districts
              else sys.argv[1] if len(sys.argv) > 1 else ".cache/lidar/gioco")
index = json.loads((folder / "indice.json").read_text())
west, north, cols, rows = (index[k] for k in ("west", "north", "cols", "rows"))
BOUNDS = (west, north, west + cols - 1, north + rows - 1)
read = lambda name: np.fromfile(folder / f"{name}.f32", np.float32).reshape(rows, cols)
surface = lidar.grid("last", BOUNDS, 1)
bare = lidar.grid("dtm", BOUNDS, 1)
ground = read("suolo")


def row(name, model):
    inside = np.isfinite(model) & (model > ground + 1.5)
    core = binary_erosion(inside, iterations=1) & np.isfinite(surface) & np.isfinite(bare)
    if core.sum() < 10:
        return
    error = (model - surface)[core]
    z, x = np.nonzero(core)
    print(f"{name[:44]:44} {x.mean() + west:7.0f} {z.mean() + north:7.0f} {core.sum():6d} "
          f"{np.median(error):+7.2f} {np.abs(error).mean():6.2f} {np.percentile(np.abs(error), 90):6.2f} "
          f"{np.percentile(model[core], 98):7.1f} {np.percentile(surface[core], 98):7.1f} "
          f"{np.median((ground - bare)[core]):+6.2f}")


def shade(heights):
    gz, gx = np.gradient(heights)
    light = np.clip((.5 * gx + .5 * gz + .7) / .995 / np.sqrt(1 + gx ** 2 + gz ** 2), 0, 1)
    return np.repeat((np.nan_to_num(light) * 255).astype(np.uint8)[..., None], 3, 2)


if len(sys.argv) > 3:
    x0, z0, x1, z1 = (round(float(v)) for v in sys.argv[2].split(","))
    part = np.s_[max(0, z0 - north):z1 - north, max(0, x0 - west):x1 - west]
    layers = [ground, read("case"), read("ponti"), *(read(n) for n, _ in index["names"])]
    game = np.fmax.reduce([a[part] for a in layers])
    error = np.clip((game - surface[part]) / 6, -1, 1)[..., None]
    red, blue, white = np.array([200, 30, 30]), np.array([30, 60, 200]), np.full(3, 255)
    colour = (white + np.maximum(error, 0) * (red - white) + np.maximum(-error, 0) * (blue - white)).astype(np.uint8)
    sheet = Image.fromarray(np.hstack([shade(surface[part]), shade(game), colour]))
    zoom = max(1, round(700 / max(game.shape)))
    sheet.resize((sheet.width * zoom, sheet.height * zoom), Image.Resampling.NEAREST).save(sys.argv[3])
    print("LiDAR, gioco, differenza (rosso: gioco più alto; fondo scala 6 m)")
else:
    print(f"{'luogo':44} {'x':>7} {'z':>7} {'m²':>6} {'mediana':>7} {'medio':>6} {'p90':>6} {'cima':>7} {'LiDAR':>7} {'suolo':>6}")
    for file, name in index["names"]:
        row(name, read(file))
    row("case generate", read("case"))
    row("ponti", read("ponti"))
    valid = np.isfinite(bare)
    print(f"suolo: errore medio {np.abs(ground - bare)[valid].mean():.2f} m")
    solids = np.fmax.reduce([read(n) for n in ("case", "ponti", *(n for n, _ in index["names"]))])
    open_ground = valid & ~(np.nan_to_num(solids, nan=-1e9) > ground + 1.5)
    print(f"suolo fuori da case e modelli: errore medio {np.abs(ground - bare)[open_ground].mean():.2f} m, "
          f"mediano {np.median((ground - bare)[open_ground]):+.2f} m")
