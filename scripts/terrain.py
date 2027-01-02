#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2.0", "rasterio>=1.4", "pyproj>=3.7", "scipy>=1.14",
#                 "duckdb>=1.2", "shapely>=2.0"]
# ///
"""Terrain of the game: LiDAR where it is available, TINITALY further away."""

from __future__ import annotations

import math
import ssl
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import certifi
import rasterio
from affine import Affine
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.features import rasterize
from rasterio.warp import reproject
from scipy.ndimage import distance_transform_edt, zoom

from coordinate import EPSG, ORIGIN_E, ORIGIN_N, UTM_CRS
import lidar
from footprints import footprints

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/rilievo"
WCS = "http://tinitaly.pi.ingv.it/TINItaly_1_1/wcs"
COVERAGE = "TINItaly_1_1__tinitaly_dem"
# Local bounds of the detailed grid, the same as `centerTile` in src/areas.ts.
NEAR = (-990, -1740, 750, 750)
VALLEY = (-6000, -10500, 6000, 6000)  # `valleyTile` in src/areas.ts
CASTLE = {"10d8a800217e4421-0", "10d8a800217e4421-1"}  # its platform is ground, seen by the LiDAR


def get_source() -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / "tinitaly_1_1_cosenza_rende_32632.tif"
    if path.exists() and path.stat().st_size > 1_000_000:
        return path

    transform = Transformer.from_crs(EPSG, 32632, always_xy=True)
    corners = [
        transform.transform(ORIGIN_E + x, ORIGIN_N - z)
        for x in (VALLEY[0] - 100, VALLEY[2] + 100)
        for z in (VALLEY[1] - 100, VALLEY[3] + 100)
    ]
    left = math.floor((min(x for x, _ in corners) - 30) / 10) * 10
    right = math.ceil((max(x for x, _ in corners) + 30) / 10) * 10
    bottom = math.floor((min(y for _, y in corners) - 30) / 10) * 10
    top = math.ceil((max(y for _, y in corners) + 30) / 10) * 10
    params = urllib.parse.urlencode(
        [
            ("service", "WCS"),
            ("version", "2.0.1"),
            ("request", "GetCoverage"),
            ("coverageId", COVERAGE),
            ("subset", f"E({left},{right})"),
            ("subset", f"N({bottom},{top})"),
            ("format", "image/tiff"),
        ]
    )
    url = f"{WCS}?{params}"
    print(f"Scarico ritaglio TINITALY WCS: E {left:.0f}–{right:.0f}, N {bottom:.0f}–{top:.0f} (EPSG:32632)")
    request = urllib.request.Request(url, headers={"User-Agent": "python-urllib"})
    context = ssl.create_default_context(cafile=certifi.where())
    with urllib.request.urlopen(request, timeout=120, context=context) as response, path.open("wb") as out:
        while chunk := response.read(1024 * 1024):
            out.write(chunk)
    if path.stat().st_size < 1_000_000:
        path.unlink(missing_ok=True)
        raise RuntimeError("Risposta WCS troppo piccola; verificare il servizio e la query.")
    return path


def tinitaly(source: Path, bounds: tuple[int, int, int, int], step: int) -> np.ndarray:
    """Heights on the local rectangle (west, north, east, south), rows from north to south."""
    x0, z0, x1, z1 = bounds
    elevations = np.full(((z1 - z0) // step + 1, (x1 - x0) // step + 1), np.nan, dtype=np.float32)
    with rasterio.open(source) as src:
        reproject(
            source=rasterio.band(src, 1),
            destination=elevations,
            src_transform=src.transform,
            src_crs=src.crs,
            src_nodata=src.nodata,
            dst_transform=Affine(step, 0, ORIGIN_E + x0 - step / 2, 0, -step, ORIGIN_N - z0 + step / 2),
            dst_crs=UTM_CRS,
            dst_nodata=np.nan,
            resampling=Resampling.bilinear,
            num_threads=2,
        )
    return elevations


def bridge_gaps(heights: np.ndarray, known: np.ndarray) -> np.ndarray:
    """Smooth surface through the known cells, solved from coarse to fine."""
    if min(heights.shape) > 8 and not known.all():
        rows, cols = (n // 2 * 2 for n in heights.shape)
        block = lambda a: a[:rows, :cols].reshape(rows // 2, 2, cols // 2, 2).sum(axis=(1, 3))
        weight = block(known.astype(np.float64))
        coarse = block(np.where(known, heights, 0).astype(np.float64)) / np.maximum(weight, 1)
        coarse = bridge_gaps(coarse, weight > 0)
        fine = np.pad(zoom(coarse, 2, order=1), ((0, heights.shape[0] - rows), (0, heights.shape[1] - cols)), "edge")
    else:
        near = distance_transform_edt(~known, return_distances=False, return_indices=True)
        fine = heights[tuple(near)].astype(np.float64)
    result = np.where(known, heights, fine)
    for _ in range(30):
        around = np.pad(result, 1, "edge")
        mean = (around[:-2, 1:-1] + around[2:, 1:-1] + around[1:-1, :-2] + around[1:-1, 2:]) / 4
        result = np.where(known, heights, mean)
    return result


def bare_ground(bounds: tuple[int, int, int, int]) -> np.ndarray:
    """LiDAR ground at 1 m. Under the buildings, where few pulses reach it, it follows the streets around them."""
    ground = lidar.grid("dtm", bounds, 1)
    houses = rasterize(
        [shape.buffer(0.3) for ident, shape in footprints(bounds) if ident not in CASTLE], ground.shape,
        transform=Affine(1, 0, bounds[0] - 0.5, 0, 1, bounds[1] - 0.5),
    ).astype(bool)
    return bridge_gaps(np.nan_to_num(ground), ~houses & np.isfinite(ground))


def save(elevations: np.ndarray, step: int, output: Path) -> None:
    if not np.isfinite(elevations).all():
        raise RuntimeError(f"La griglia {output.name} contiene celle senza dato.")
    output.parent.mkdir(parents=True, exist_ok=True)
    np.rint(elevations * 10).astype("<i2").tofile(output)
    print(
        f"{output.relative_to(ROOT)}: {elevations.shape[1]}x{elevations.shape[0]}, passo {step} m, "
        f"{elevations.min():.2f}–{elevations.max():.2f} m"
    )


def near_grid(bounds: tuple[int, int, int, int], step: int = 5) -> np.ndarray:
    """Mean of the bare ground around each node of the detailed grid."""
    x0, z0, x1, z1 = bounds
    half = step // 2
    ground = bare_ground((x0 - half, z0 - half, x1 + half, z1 + half))
    rows, cols = ground.shape[0] // step, ground.shape[1] // step
    return ground.reshape(rows, step, cols, step).mean(axis=(1, 3))


def far_grid(source: Path, step: int = 30) -> np.ndarray:
    """TINITALY with the LiDAR ground blended in over the last 300 m of its coverage."""
    far = tinitaly(source, VALLEY, step)
    town = lidar.grid("dtm", VALLEY, step)
    missing = np.pad(~np.isfinite(town), 1, constant_values=True)
    inside = distance_transform_edt(~missing)[1:-1, 1:-1] * step
    share = np.clip(inside / 300, 0, 1)
    return np.where(share > 0, far + share * (np.nan_to_num(town) - far), far)


def main() -> None:
    source = get_source()
    if sys.argv[1:] == ["--valle"]:  # only the ground around the city
        return save(far_grid(source), 30, ROOT / "public/data/valley.bin")
    save(near_grid(NEAR), 5, ROOT / "public/data/terrain.bin")
    save(far_grid(source), 30, ROOT / "public/data/valley.bin")


if __name__ == "__main__":
    main()
