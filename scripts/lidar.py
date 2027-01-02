# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2.0", "rasterio>=1.4"]
# ///
"""Download the 1 m LiDAR tiles of the Italian environment ministry and resample them on local grids.

The other scripts import `grid`. Run this file alone to fill `.cache/lidar/tavole` beforehand.
"""

from __future__ import annotations

import io
import json
import ssl
import time
import urllib.parse
import urllib.request
import zipfile
from functools import cache
from pathlib import Path

import certifi
import numpy as np
import rasterio
from affine import Affine
from rasterio.enums import Resampling
from rasterio.merge import merge
from rasterio.warp import reproject

if __package__:
    from .coordinate import EPSG, ORIGIN_E, ORIGIN_N, UTM_CRS
else:
    from coordinate import EPSG, ORIGIN_E, ORIGIN_N, UTM_CRS

ROOT = Path(__file__).resolve().parents[1]
TILES = ROOT / ".cache/lidar/tavole"
INDEX = "https://gis.platform.sim.mase.gov.it/portalgis/rest/services/Hosted/Grigliato_lidar/FeatureServer/2/query"
SERVICE = "https://sim.mase.gov.it/core/api/esri/api/v1/downloads"
CITY = (605000, 4347000, 611500, 4358500)  # the whole town and Rende up to Quattromiglia
# Bare ground, first return (roofs and crowns), last return (roofs without most of the crowns).
PRODUCTS = {"dtm": "dtm_1x1", "first": "dsm_first_1x1", "last": "dsm_last_1x1"}
SUFFIX = {"dtm": "DTM", "first": "DSMFirst", "last": "DSMLast"}
LIMIT = 20  # tiles in one request, as in the web portal
NODATA = -9999


def fetch(url, payload=None):
    request = urllib.request.Request(
        url, None if payload is None else json.dumps(payload).encode(), {"Content-Type": "application/json"})
    context = ssl.create_default_context(cafile=certifi.where())
    with urllib.request.urlopen(request, timeout=180, context=context) as response:
        return response.read()


def index():
    query = urllib.parse.urlencode({
        "f": "json", "where": "1=1", "geometry": ",".join(map(str, CITY)), "geometryType": "esriGeometryEnvelope",
        "inSR": EPSG, "spatialRel": "esriSpatialRelIntersects", "returnGeometry": "false",
        "outFields": "fid,tavola,regione,contratto,data"})
    return [f["attributes"] for f in json.loads(fetch(f"{INDEX}?{query}"))["features"]]


def store(product, archive):
    TILES.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(archive) as z:
        for name in z.namelist():
            if name.endswith(f"_{SUFFIX[product]}.tiff"):
                (TILES / Path(name).name).write_bytes(z.read(name))


def available(product):
    return sorted(TILES.glob(f"*_{SUFFIX[product]}.tiff"))


def download():
    tiles = index()
    for product, layer in PRODUCTS.items():
        have = {p.name.split("_")[2] for p in available(product)}
        missing = [t for t in tiles if t["tavola"].split("_")[0] not in have]
        for start in range(0, len(missing), LIMIT):
            chosen = [{k: str(t[k]) for k in ("fid", "tavola", "regione", "contratto")} for t in missing[start:start + LIMIT]]
            session = json.loads(fetch(SERVICE, {"canale": "PST2", "prodotto": "LIDAR_2014", "layer": layer,
                                                 "tileList": chosen, "metadataList": []}))["idSessione"]
            print(f"{layer}: {len(chosen)} tavole richieste, il pacchetto arriva in qualche minuto", flush=True)
            for _ in range(360):
                state = json.loads(fetch(f"{SERVICE}/{session}"))
                if state["status"] != "pending":
                    break
                time.sleep(10)
            if not state["urls"]:
                raise RuntimeError(f"Il portale non ha preparato {layer}: {state}")
            for url in state["urls"]:
                store(product, io.BytesIO(fetch(SERVICE + url.split("/api/v1/downloads")[1])))


@cache
def mosaic(product):
    files = available(product)
    if not files:
        raise SystemExit("Mancano le tavole LiDAR; esegui prima uv run --script scripts/lidar.py")
    sources = [rasterio.open(p) for p in files]
    data, transform = merge(sources, nodata=NODATA)
    return data[0], transform


def grid(product, bounds, step):
    """Heights at the nodes of a local rectangle (west, north, east, south), rows from north to south, NaN if missing.

    Above 1 m every node takes the mean of its cell.
    """
    x0, z0, x1, z1 = bounds
    out = np.full((round((z1 - z0) / step) + 1, round((x1 - x0) / step) + 1), np.nan, np.float32)
    data, transform = mosaic(product)
    reproject(data, out, src_transform=transform, src_crs="EPSG:4326", src_nodata=NODATA,
              dst_transform=Affine(step, 0, ORIGIN_E + x0 - step / 2, 0, -step, ORIGIN_N - z0 + step / 2),
              dst_crs=UTM_CRS, dst_nodata=np.nan, num_threads=4,
              resampling=Resampling.average if step > 1 else Resampling.bilinear)
    return out


if __name__ == "__main__":
    download()
    for product in PRODUCTS:
        data, _ = mosaic(product)
        valid = data[data != NODATA]
        print(f"{product}: {len(available(product))} tavole, {valid.min():.1f}–{valid.max():.1f} m, "
              f"{(data == NODATA).mean():.1%} senza dato")
