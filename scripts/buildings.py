# /// script
# requires-python = ">=3.11"
# dependencies = ["duckdb>=1.2", "numpy>=1.26", "shapely>=2.0", "pyproj>=3.6"]
# ///

import json
from pathlib import Path

import duckdb
import numpy as np
from pyproj import Transformer
from shapely import wkb
from shapely.geometry import box
from shapely import transform as transform_geom

ROOT = Path(__file__).resolve().parents[1]
PARQUET = ROOT / ".cache/edifici/ITF6.parquet"
BUILDINGS_OUT = ROOT / "public/data/buildings.json"
CONTEXT_OUT = ROOT / "public/data/context.json"
OVERRIDES = ROOT / "scripts/building_overrides.json"
CITY_ID = "IT078045"
WINDOW = box(608050, 4349160, 609050, 4350160)
TO_UTM = Transformer.from_crs(3035, 32633, always_xy=True).transform
ORIGIN_E, ORIGIN_N = 608550, 4349660


def local_points(points, *, integer=False):
    result = [[x - ORIGIN_E, ORIGIN_N - y] for x, y in points]
    if integer:
        return [[int(round(x)), int(round(z))] for x, z in result]
    return [[round(x, 2), round(z, 2)] for x, z in result]


def rings(geom, *, simplify=0.0, integer=False):
    geom = geom.simplify(simplify, preserve_topology=True) if simplify else geom
    geoms = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    output = []
    for poly in geoms:
        if poly.geom_type != "Polygon" or poly.is_empty or poly.area <= 0.02:
            continue
        points = local_points(list(poly.exterior.coords)[:-1], integer=integer)
        if len(points) >= 3:
            output.append((points, poly))
    return output


def main():
    if not PARQUET.is_file():
        raise SystemExit(f"Manca {PARQUET}; scaricare EUBUCCO v0.2 ITF6.parquet")
    overrides = json.loads(OVERRIDES.read_text()) if OVERRIDES.exists() else {}
    con = duckdb.connect()
    rows = con.execute(
        """SELECT id, height, floors, height_source, ST_AsWKB(geometry)
           FROM read_parquet(?) WHERE city_id = ? ORDER BY id""",
        [str(PARQUET), CITY_ID],
    ).fetchall()
    selected, context = [], []
    for ident, height, floors, height_source, blob in rows:
        geom = transform_geom(
            wkb.loads(bytes(blob)),
            lambda coordinates: np.column_stack(TO_UTM(coordinates[:, 0], coordinates[:, 1])),
            include_z=False,
        )
        if geom.is_empty:
            continue
        h = float(height) if height is not None else (float(floors) * 3.0 if floors else 6.0)
        source = f"EUBUCCO v0.2:{height_source or 'height missing; fallback'}"
        edit = overrides.get(str(ident), {})
        h = float(edit.get("h", h))
        if edit.get("exclude"):
            continue
        parts = rings(geom) if geom.intersects(WINDOW) else []
        for part_ix, (ring, poly) in enumerate(parts):
            if poly.area >= 0.02:
                part_id = str(ident) if len(parts) == 1 else f"{ident}:{part_ix + 1}"
                item = {"id": part_id, "ring": ring, "h": round(h, 1), "source": source}
                holes = [
                    local_points(list(interior.coords)[:-1])
                    for interior in poly.interiors
                ]
                if holes:
                    item["holes"] = holes
                selected.append(item)
        if not geom.intersects(WINDOW):
            for ring, _ in rings(geom, simplify=1.0, integer=True):
                context.append([ring, int(round(h))])
    BUILDINGS_OUT.parent.mkdir(parents=True, exist_ok=True)
    CONTEXT_OUT.parent.mkdir(parents=True, exist_ok=True)
    BUILDINGS_OUT.write_text(json.dumps(selected, separators=(",", ":")) + "\n")
    CONTEXT_OUT.write_text(json.dumps(context, separators=(",", ":")) + "\n")
    print(f"EUBUCCO {CITY_ID}: {len(rows)} sagome comunali")
    print(f"Riquadro: {len(selected)} componenti; contesto: {len(context)} componenti")
    print(f"Scritti {BUILDINGS_OUT.relative_to(ROOT)} e {CONTEXT_OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
