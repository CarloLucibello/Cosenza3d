# /// script
# requires-python = ">=3.11"
# dependencies = ["duckdb>=1.2", "numpy>=1.26", "shapely>=2.0", "pyproj>=3.6"]
# ///

import json
import zlib
from pathlib import Path

import duckdb
import numpy as np
from pyproj import Transformer
from shapely import wkb
from shapely import STRtree
from shapely.geometry import LineString, Point, box
from shapely.ops import split, unary_union
from shapely import transform as transform_geom

ROOT = Path(__file__).resolve().parents[1]
PARQUET = ROOT / ".cache/edifici/ITF6.parquet"
BUILDINGS_OUT = ROOT / "public/data/buildings.json"
CONTEXT_OUT = ROOT / "public/data/context.json"
OVERRIDES = ROOT / "scripts/building_overrides.json"
GRID = (-990, -1740, 349, 499)  # west, north, columns and rows of terrain.bin
CITY_ID = "IT078045"
TO_UTM = Transformer.from_crs(3035, 32633, always_xy=True).transform
ORIGIN_E, ORIGIN_N = 608550, 4349660


def utm(x0, z0, x1, z1):
    return box(ORIGIN_E + x0, ORIGIN_N - z1, ORIGIN_E + x1, ORIGIN_N - z0)


# The old town and the Corso Mazzini district, the parts of `center` in src/areas.ts.
WINDOW = unary_union([utm(-500, -500, 500, 500), utm(-770, -1520, 0, -450)])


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


def modern(poly):
    """The regular blocks north of the Busento, outside the old town."""
    x, y = poly.centroid.coords[0]
    x, z = x - ORIGIN_E, ORIGIN_N - y
    return x < 30 and z < -344 + (30 - x) * 0.566


def wide_enough(poly):
    return poly.area > 55 and 4 * poly.area / poly.length > 7


def houses(poly, rng, target):
    """Cut a block across its longer side until every part has the size of a house."""
    box_ = poly.minimum_rotated_rectangle
    corners = np.array(box_.exterior.coords)
    sides = np.diff(corners[:3], axis=0)
    lengths = np.linalg.norm(sides, axis=1)
    longest = lengths.argmax()
    limit = rng.uniform(*target)
    if not poly.interiors and poly.area < limit and lengths[longest] < 2.2 * limit ** 0.5:
        return [poly]
    along = sides[longest] / lengths[longest]
    across = np.array([-along[1], along[0]])
    middle = np.array(box_.centroid.coords[0])
    trials = [rng.uniform(-0.13, 0.13), 0, 0.07, -0.07, 0.14, -0.14, 0.21, -0.21, 0.28, -0.28, 0.35, -0.35]
    for direction, normal, length in ((along, across, lengths[longest]), (across, along, lengths[1 - longest])):
        for shift in trials:
            point = middle + shift * length * direction
            line = LineString([point - 500 * normal, point + 500 * normal])
            pieces = [g for g in split(poly, line).geoms if g.geom_type == "Polygon"]
            if len(pieces) > 1 and all(map(wide_enough, pieces)):
                return [h for piece in pieces for h in houses(piece, rng, target)]
    return [poly]


def shared_walls(parts):
    """For each ring, the sides that touch another building."""
    tree = STRtree(parts)
    result = []
    for i, poly in enumerate(parts):
        ring = np.array(poly.exterior.coords)
        flags = []
        for k, (a, b) in enumerate(zip(ring, ring[1:])):
            edge = b - a
            length = np.linalg.norm(edge)
            if length < 0.05:
                continue
            outward = np.array([edge[1], -edge[0]]) / length * (1 if poly.exterior.is_ccw else -1)
            probes = [Point(a + edge * t + outward * 0.3) for t in (0.2, 0.5, 0.8)]
            touching = sum(any(j != i for j in tree.query(p, predicate="within")) for p in probes)
            if touching >= 2:
                flags.append(k)
        result.append(flags)
    return result


def subdivide(ident, poly, h, edit, terrain):
    """House-sized parts with their height above the ground. `y` keeps one eave line on large single buildings."""
    rng = np.random.default_rng(zlib.crc32(ident.encode()))
    new = modern(poly)
    single = edit.get("single", False)
    target = (280, 480) if single else (330, 640) if new else (130, 340)
    parts = sorted(houses(poly, rng, target), key=lambda p: tuple(p.centroid.coords[0]))
    assert abs(poly.area - sum(p.area for p in parts)) < 0.01
    corners = np.array(poly.exterior.coords[:-1])
    cols, rows = np.rint((corners - [ORIGIN_E + GRID[0], ORIGIN_N - GRID[1]]) / [5, -5]).astype(int).T
    level = float(terrain[rows.clip(0, GRID[3] - 1), cols.clip(0, GRID[2] - 1)].mean()) / 10
    for part in parts:
        item = {}
        height = h
        if single:
            item["y"] = round(level, 1)
        elif len(parts) > 1:
            storeys = rng.choice([-1, -1, 0, 0, 0, 1])
            height = max(5.5, h * (0.94 if new else 0.8) + 3.1 * storeys + rng.uniform(-0.9, 0.9))
        if new:
            item["modern"] = True
        if edit.get("flat"):
            item["flat"] = True
        yield part, height, item


def main():
    if not PARQUET.is_file():
        raise SystemExit(f"Manca {PARQUET}; scaricare EUBUCCO v0.2 ITF6.parquet")
    overrides = json.loads(OVERRIDES.read_text()) if OVERRIDES.exists() else {}
    terrain = np.fromfile(BUILDINGS_OUT.with_name("terrain.bin"), dtype="<i2").reshape(GRID[3], GRID[2])
    con = duckdb.connect()
    rows = con.execute(
        """SELECT id, height, floors, height_source, ST_AsWKB(geometry)
           FROM read_parquet(?) WHERE city_id = ? ORDER BY id""",
        [str(PARQUET), CITY_ID],
    ).fetchall()
    selected, shapes, context = [], [], []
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
        if "h" in edit:
            source = f"manual:visual (original {source}, {h:.1f} m)"
            h = float(edit["h"])
        if edit.get("exclude"):
            continue
        parts = [
            part for _, poly in rings(geom)
            for part in subdivide(str(ident), poly, h, edit, terrain)
        ] if geom.intersects(WINDOW) else []
        for part_ix, (poly, height, extra) in enumerate(parts):
            part_id = str(ident) if len(parts) == 1 else f"{ident}:{part_ix + 1}"
            item = {"id": part_id, "ring": local_points(list(poly.exterior.coords)[:-1]),
                    "h": round(height, 1), "source": source, **extra}
            holes = [local_points(list(interior.coords)[:-1]) for interior in poly.interiors]
            if holes:
                item["holes"] = holes
            selected.append(item)
            shapes.append(poly)
        if not geom.intersects(WINDOW):
            for ring, _ in rings(geom, simplify=1.0, integer=True):
                context.append([ring, int(round(h))])
    for item, party in zip(selected, shared_walls(shapes)):
        if party:
            item["party"] = party
    BUILDINGS_OUT.parent.mkdir(parents=True, exist_ok=True)
    CONTEXT_OUT.parent.mkdir(parents=True, exist_ok=True)
    BUILDINGS_OUT.write_text(json.dumps(selected, separators=(",", ":")) + "\n")
    CONTEXT_OUT.write_text(json.dumps(context, separators=(",", ":")) + "\n")
    print(f"EUBUCCO {CITY_ID}: {len(rows)} sagome comunali")
    print(f"Riquadro: {len(selected)} componenti; contesto: {len(context)} componenti")
    print(f"Scritti {BUILDINGS_OUT.relative_to(ROOT)} e {CONTEXT_OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
