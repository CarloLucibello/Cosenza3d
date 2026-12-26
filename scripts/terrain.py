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


def make_grid(source: Path, span: int, step: int, output: Path, *,
              center=(0, 0), span_z=None) -> np.ndarray:
    span_z = span if span_z is None else span_z
    count = span * 2 // step + 1
    rows = span_z * 2 // step + 1
    first_e = ORIGIN_E + center[0] - span
    first_n = ORIGIN_N - center[1] + span_z
    destination_transform = Affine(
        step, 0, first_e - step / 2,
        0, -step, first_n + step / 2,
    )
    elevations = np.full((rows, count), np.nan, dtype=np.float32)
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
        f"{output.relative_to(ROOT)}: {count}x{rows}, passo {step} m, "
        f"{elevations.min():.2f}–{elevations.max():.2f} m"
    )
    return elevations


def main() -> None:
    source = get_source()
    with rasterio.open(source) as ds:
        print(f"DEM sorgente: {ds.width}x{ds.height}, {ds.res[0]:g} m, {ds.crs}, nodata={ds.nodata}")
    central = make_grid(source, 750, 5, ROOT / "public/data/terrain.bin")
    make_grid(source, 6000, 30, ROOT / "public/data/valley.bin")
    interior = central[50:251, 50:251]
    print(f"Quadrato centrale 1 km²: {interior.min():.2f}–{interior.max():.2f} m")


if __name__ == "__main__":
    main()
