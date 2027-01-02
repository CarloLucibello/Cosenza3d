"""Building footprints of the municipality from EUBUCCO, in local coordinates."""

from functools import cache
from pathlib import Path

import duckdb
import numpy as np
from pyproj import Transformer
from shapely import transform, wkb

from coordinate import EPSG, ORIGIN_E, ORIGIN_N

PARQUET = Path(__file__).resolve().parents[1] / ".cache/edifici/ITF6.parquet"
CITY_ID = "IT078045"
TO_UTM = Transformer.from_crs(3035, EPSG, always_xy=True).transform
FROM_UTM = Transformer.from_crs(EPSG, 3035, always_xy=True).transform


def to_local(coordinates):
    x, y = TO_UTM(coordinates[:, 0], coordinates[:, 1])
    return np.column_stack([x - ORIGIN_E, ORIGIN_N - y])


@cache
def records(around=None):
    """All the buildings of the municipality or, with a local rectangle, those around it in any municipality."""
    if not PARQUET.is_file():
        raise SystemExit(f"Manca {PARQUET}; scaricare EUBUCCO v0.2 ITF6.parquet")
    where, values = "city_id = ?", [CITY_ID]
    if around:
        west, north, east, south = around
        corners = [FROM_UTM(ORIGIN_E + x, ORIGIN_N - z) for x in (west, east) for z in (north, south)]
        xs, ys = zip(*corners)
        where = "bbox.xmin <= ? AND bbox.xmax >= ? AND bbox.ymin <= ? AND bbox.ymax >= ?"
        values = [max(xs), min(xs), max(ys), min(ys)]
    rows = duckdb.connect().execute(
        f"""SELECT id, height, floors, height_source, ST_AsWKB(geometry)
            FROM read_parquet(?) WHERE {where} ORDER BY id""", [str(PARQUET), *values]).fetchall()
    return [(str(ident), height, floors, source, transform(wkb.loads(bytes(blob)), to_local))
            for ident, height, floors, source, blob in rows]


def footprints(around=None):
    return [(ident, shape) for ident, _, _, _, shape in records(around) if not shape.is_empty]
