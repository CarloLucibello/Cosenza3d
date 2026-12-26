#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2.0", "rasterio>=1.4", "pyproj>=3.7"]
# ///

from __future__ import annotations

import math
import ssl
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import certifi
import rasterio
from affine import Affine
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.warp import reproject


ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/rilievo"
WCS = "http://tinitaly.pi.ingv.it/TINItaly_1_1/wcs"
COVERAGE = "TINItaly_1_1__tinitaly_dem"
ORIGIN_E = 608550.0
ORIGIN_N = 4349660.0
# Local bounds of the detailed grid, the same as `centerTile` in src/areas.ts.
NEAR = (-990, -1740, 750, 750)


def get_source() -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / "tinitaly_1_1_cosenza_32632.tif"
    if path.exists() and path.stat().st_size > 1_000_000:
        return path

    transform = Transformer.from_crs(32633, 32632, always_xy=True)
    corners = [
        transform.transform(ORIGIN_E + dx, ORIGIN_N + dn)
        for dx in (-6100, 6100)
        for dn in (-6100, 6100)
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
    request = urllib.request.Request(url, headers={"User-Agent": "Cosenza3D terrain preparation"})
    context = ssl.create_default_context(cafile=certifi.where())
    with urllib.request.urlopen(request, timeout=120, context=context) as response, path.open("wb") as out:
        while chunk := response.read(1024 * 1024):
            out.write(chunk)
    if path.stat().st_size < 1_000_000:
        path.unlink(missing_ok=True)
        raise RuntimeError("Risposta WCS troppo piccola; verificare il servizio e la query.")
    return path


def make_grid(source: Path, bounds: tuple[int, int, int, int], step: int, output: Path) -> np.ndarray:
    """Heights on the local rectangle (west, north, east, south), rows from north to south."""
    x0, z0, x1, z1 = bounds
    shape = ((z1 - z0) // step + 1, (x1 - x0) // step + 1)
    first_e = ORIGIN_E + x0
    first_n = ORIGIN_N - z0
    destination_transform = Affine(
        step, 0, first_e - step / 2,
        0, -step, first_n + step / 2,
    )
    elevations = np.full(shape, np.nan, dtype=np.float32)
    with rasterio.open(source) as src:
        reproject(
            source=rasterio.band(src, 1),
            destination=elevations,
            src_transform=src.transform,
            src_crs=src.crs,
            src_nodata=src.nodata,
            dst_transform=destination_transform,
            dst_crs="EPSG:32633",
            dst_nodata=np.nan,
            resampling=Resampling.bilinear,
            num_threads=2,
        )
    if not np.isfinite(elevations).all():
        raise RuntimeError(f"La griglia {output.name} contiene celle senza dato.")
    decimeters = np.rint(elevations * 10)
    if decimeters.min() < np.iinfo(np.int16).min or decimeters.max() > np.iinfo(np.int16).max:
        raise RuntimeError("Quote fuori dal campo int16 in decimetri.")
    output.parent.mkdir(parents=True, exist_ok=True)
    decimeters.astype("<i2").tofile(output)
    print(
        f"{output.relative_to(ROOT)}: {shape[1]}x{shape[0]}, passo {step} m, "
        f"{elevations.min():.2f}–{elevations.max():.2f} m"
    )
    return elevations


def main() -> None:
    source = get_source()
    with rasterio.open(source) as ds:
        print(f"DEM sorgente: {ds.width}x{ds.height}, {ds.res[0]:g} m, {ds.crs}, nodata={ds.nodata}")
    central = make_grid(source, NEAR, 5, ROOT / "public/data/terrain.bin")
    make_grid(source, (-6000, -6000, 6000, 6000), 30, ROOT / "public/data/valley.bin")
    row, col = (-500 - NEAR[1]) // 5, (-500 - NEAR[0]) // 5
    interior = central[row:row + 201, col:col + 201]
    print(f"Quadrato centrale 1 km²: {interior.min():.2f}–{interior.max():.2f} m")


if __name__ == "__main__":
    main()
