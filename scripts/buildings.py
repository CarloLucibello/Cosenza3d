# /// script
# requires-python = ">=3.11"
# dependencies = ["city3d-tools", "certifi>=2025.1", "duckdb>=1.2", "numpy>=2.0", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.0"]
# [tool.uv.sources]
# city3d-tools = { path = "../tools", editable = true }
# ///
"""Houses with their measured roofs, from the EUBUCCO footprints and the LiDAR surface."""

import json
import re
import zlib
from functools import partial
from multiprocessing import get_context
from pathlib import Path

import numpy as np
from city3d_tools import roofs
from scipy.ndimage import map_coordinates
from shapely import STRtree, contains_xy, get_coordinates
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import split, unary_union

import lidar
from footprints import records
from terrain import bare_ground

ROOT = Path(__file__).resolve().parents[1]
BUILDINGS_OUT = ROOT / "public/data/buildings.json"
CONTEXT_OUT = ROOT / "public/data/context.json"
OVERRIDES = ROOT / "scripts/building_overrides.json"
GRID = (-990, -1740, 349, 499)  # west, north, columns and rows of terrain.bin
RASTER = (-850, -1600, 580, 580)  # LiDAR heights around the houses, in local coordinates
SURROUNDINGS = (-3500, -3800, 2900, 2600)
STEP = 0.5
MIN_HEIGHT = 2.2  # lower surfaces are courtyards or gardens

# The old town and the Corso Mazzini district, the parts of `center` in src/areas.ts.
WINDOW = unary_union([box(-500, -500, 500, 500), box(-770, -1520, 0, -450)])


def local_points(points, *, integer=False):
    if integer:
        return [[int(round(x)), int(round(z))] for x, z in points]
    return [[round(x, 2), round(z, 2)] for x, z in points]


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
    x, z = poly.centroid.coords[0]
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


def shared_walls(parts, tops):
    """For each ring, the sides that touch another building and the lowest roof met along each of them.

    `tops(i, points)` gives the roof heights of part i, or None if they are not known.
    """
    tree = STRtree(parts)
    result = []
    for poly in parts:
        ring = np.array(poly.exterior.coords)
        flags, over = [], []
        for k, (a, b) in enumerate(zip(ring, ring[1:])):
            edge = b - a
            length = np.linalg.norm(edge)
            if length < 0.05:
                continue
            outward = np.array([edge[1], -edge[0]]) / length * (1 if poly.exterior.is_ccw else -1)
            count = max(3, int(length / 1.5))
            probes = a + edge * ((np.arange(count) + .5) / count)[:, None] + outward * 0.3
            met = [next((j for j in tree.query(Point(p), predicate="within") if parts[j] is not poly), None) for p in probes]
            if sum(j is not None for j in met) < 0.6 * count:
                continue
            heights = [None if j is None else tops(j, p) for j, p in zip(met, probes)]
            flags.append(k)
            over.append(None if None in heights else round(float(min(heights)), 1))
        result.append((flags, over))
    return result


def estimated(ident, poly, h, edit, terrain):
    """House-sized parts with invented roofs, for the few buildings that the LiDAR does not show."""
    rng = np.random.default_rng(zlib.crc32(ident.encode()))
    new = modern(poly)
    single = edit.get("single", False)
    target = (280, 480) if single else (330, 640) if new else (130, 340)
    parts = sorted(houses(poly, rng, target), key=lambda p: tuple(p.centroid.coords[0]))
    corners = np.array(poly.exterior.coords[:-1])
    cols, rows = np.rint((corners - GRID[:2]) / 5).astype(int).T
    level = float(terrain[rows.clip(0, GRID[3] - 1), cols.clip(0, GRID[2] - 1)].mean()) / 10
    for part in parts:
        item = {}
        height = h
        if single:
            item["y"] = round(level, 1)
        elif len(parts) > 1:
            storeys = rng.choice([-1, -1, 0, 0, 0, 1])
            height = max(5.5, h * (0.94 if new else 0.8) + 3.1 * storeys + rng.uniform(-0.9, 0.9))
        yield part, {"h": round(height, 1), **item}


class Heights:
    """Surface and height above the ground at any point, by bilinear interpolation."""

    def __init__(self, bounds):
        self.corner = bounds[:2]
        self.surface = lidar.grid("last", bounds, STEP)
        self.ground = bare_ground(bounds)

    def __call__(self, x, z):
        x, z = np.asarray(x) - self.corner[0], np.asarray(z) - self.corner[1]
        surface = map_coordinates(self.surface, [z / STEP, x / STEP], order=1, cval=np.nan)
        return surface, surface - map_coordinates(self.ground, [z, x], order=1, cval=np.nan)


def connected(parts):
    """Number the parts so that those whose roofs meet without a step share a number, and so a facade."""
    label = list(range(len(parts)))

    def find(i):
        while label[i] != i:
            i = label[i]
        return i

    for i, (p, a, *_) in enumerate(parts):
        for j, (q, b, *_) in enumerate(parts[:i]):
            seam = roofs.seam(p, q)
            if seam.length < 2.5:
                continue
            points = np.array([[x, z, 1] for x, z in get_coordinates(seam.segmentize(1.5))])
            if np.median(np.abs(roofs.lowest(a, points) - roofs.lowest(b, points))) < .6:
                label[find(i)] = find(j)
    names = {}
    return [names.setdefault(find(i), len(names)) for i in range(len(parts))]


def roof_blocks(poly, cuts):
    """Keep steps confirmed on aerial photographs out of the automatic split and rejoin."""
    blocks = [poly]
    for path in cuts:
        line = LineString(path)
        pieces = [piece for block in blocks for piece in split(block, line).geoms]
        if len(pieces) == len(blocks) or any(p.area < 3 for p in pieces):
            raise ValueError(f"Taglio senza effetto o con frammenti sotto i 3 m²: {path}")
        blocks = pieces
    return blocks


def measured(poly, cuts=(), **roof_options):
    """Parts of a footprint with the roof planes, relative to the first corner of each ring.

    Empty if the LiDAR shows no building, None if it does not reach this place.
    """
    surface, _ = HEIGHTS(*get_coordinates(poly.segmentize(4)).T)
    if np.isfinite(surface).mean() < .8:
        return None
    parts = [p for block in roof_blocks(poly, cuts) for p in roofs.houses(block, HEIGHTS, **roof_options) if p[3] > MIN_HEIGHT]
    result = []
    for (part, planes, error, _), look in zip(parts, connected(parts)):
        origin = np.round(part.exterior.coords[0], 2)
        corners = np.column_stack([np.array(part.exterior.coords), np.ones(len(part.exterior.coords))])
        if len(planes) == 1 and np.hypot(*planes[0, :2]) < .045:
            planes = np.array([[0, 0, float(roofs.lowest(planes, corners).mean())]])
        x, z = corners[:, 0], corners[:, 1]
        surface, above = HEIGHTS(x, z)
        points = np.array([[*part.representative_point().coords[0], 1], *corners])
        top = float(roofs.lowest(planes, points).max() - np.nanmean(surface - above))
        relative = [[round(a, 3), round(b, 3), round(a * origin[0] + b * origin[1] + c, 2)] for a, b, c in planes.tolist()]
        result.append((part, {"h": round(top, 1), "roof": relative, "look": look}))
    return result


def measure(polygons, bounds, cuts=None, **roof_options):
    """`measured` for many footprints inside a rectangle covered by the LiDAR."""
    global HEIGHTS
    HEIGHTS = Heights(bounds)
    fit = partial(measured, **roof_options)
    with get_context("fork").Pool() as pool:  # the workers share the heights
        if cuts is None:
            return pool.map(fit, polygons, chunksize=1)
        return pool.starmap(fit, zip(polygons, cuts, strict=True), chunksize=1)


def overall(polygons, estimates, bounds):
    """One height for each building of the background. None where the LiDAR shows no building.

    Large outlines missing from the LiDAR are mostly newer buildings, small ones mostly trees and yards.
    """
    above = lidar.grid("last", bounds, 2) - lidar.grid("dtm", bounds, 2)
    result = []
    for poly, estimate in zip(polygons, estimates):
        x0, z0, x1, z1 = poly.bounds
        xs, zs = np.meshgrid(np.arange(x0 + .5, x1, 2), np.arange(z0 + .5, z1, 2))
        inside = contains_xy(poly, xs.ravel(), zs.ravel())
        cols = np.rint((xs.ravel()[inside] - bounds[0]) / 2).astype(int)
        rows = np.rint((zs.ravel()[inside] - bounds[1]) / 2).astype(int)
        seen = (rows >= 0) & (cols >= 0) & (rows < above.shape[0]) & (cols < above.shape[1])
        found = above[rows[seen], cols[seen]]
        found = found[np.isfinite(found)]
        if len(found) < max(4, .8 * inside.sum()):
            result.append(estimate)
        else:
            roof = found[found > MIN_HEIGHT]
            built = len(roof) > .3 * len(found)
            result.append(float(np.percentile(roof, 60)) if built else estimate if poly.area > 100 else None)
    return result


def modelled(*folders):
    """Footprints named in the source: a model replaces them, so they must stay in the data."""
    files = [p for folder in folders or ("places", "corso") for p in (ROOT / "src" / folder).rglob("*.ts")]
    return {ident for p in files for ident in re.findall(r"[0-9a-f]{16}-\d+", p.read_text())}


def standing(jobs):
    """The footprints without the parts demolished since the survey, drawn in `vuoti`."""
    for ident, poly, h, source, edit in jobs:
        for ring in edit.get("vuoti", ()):
            left = poly.difference(Polygon(ring))
            if poly.area - left.area < 3:
                raise ValueError(f"Vuoto senza effetto su {ident}")
            poly = left
        yield from ((ident, piece, h, source, edit) for piece in getattr(poly, "geoms", [poly]) if piece.area > 3)


def assemble(jobs, bounds, kept, terrain=None, *, pairs=False):
    """Items of the data files from (id, polygon, estimated height, source, override)."""
    jobs = list(standing(jobs))
    selected, shapes, wrong, parts = [], [], [], {}
    roofs_by_job = measure([job[1] for job in jobs], bounds, [job[4].get("cuts", ()) for job in jobs], pairs=pairs)
    for (ident, poly, h, source, edit), found in zip(jobs, roofs_by_job):
        if edit.get("add") and edit.get("new"):
            found = []  # what the LiDAR shows here was replaced
        if found:
            source = "LiDAR"
        elif found is not None and not edit.get("new") and ident not in kept:
            wrong.append(ident)  # trees, car parks and courtyards taken for buildings
            continue
        else:
            if "h" in edit:
                h, source = float(edit["h"]), edit.get("source", f"manual:visual (original {source}, {h:.1f} m)")
            if edit.get("add"):
                found = [(poly, {"h": h})]
            elif terrain is None:
                found = [(poly, {"h": round(h, 1)})]
            else:
                found = list(estimated(ident, poly, h, edit, terrain))
        parts.setdefault(ident, []).extend((*part, source, edit, modern(poly)) for part in found)
    for ident, group in parts.items():
        for number, (poly, extra, source, edit, new) in enumerate(group):
            item = {"id": ident if len(group) == 1 else f"{ident}:{number + 1}",
                    "ring": local_points(list(poly.exterior.coords)[:-1]), "source": source, **extra}
            holes = [local_points(list(interior.coords)[:-1]) for interior in poly.interiors]
            if holes:
                item["holes"] = holes
            if edit.get("single") and "look" in item:
                item["look"] = 0
            if new:
                item["modern"] = True
            if "flat" in edit:
                item["flat"] = edit["flat"]
            selected.append(item)
            shapes.append(poly)

    def top(i, point):
        item = selected[i]
        if "roof" not in item or item["id"].split(":")[0] in kept:
            return None
        x, z = point - item["ring"][0]
        return min(a * x + b * z + c for a, b, c in item["roof"])

    for item, (party, over) in zip(selected, shared_walls(shapes, top)):
        if party:
            item["party"] = party
            if "roof" in item:
                item["over"] = over
    print(f"{len(jobs)} sagome, {len(selected)} parti; {len(wrong)} sagome escluse perché il LiDAR non mostra un edificio")
    return selected


def estimate(height, floors):
    return float(height) if height is not None else (float(floors) * 3.0 if floors else 6.0)


def additions(overrides, window, taken=None):
    """Assign missing footprints to the first detailed sheet they intersect."""
    for ident, edit in overrides.items():
        if not edit.get("add") or edit.get("exclude"):
            continue
        poly = Polygon(edit["ring"])
        if window.intersects(poly) and (taken is None or not poly.intersects(taken)):
            yield ident, poly, estimate(edit.get("h"), None), "outline from the 2025 aerial view", edit


def main():
    overrides = json.loads(OVERRIDES.read_text()) if OVERRIDES.exists() else {}
    terrain = np.fromfile(BUILDINGS_OUT.with_name("terrain.bin"), dtype="<i2").reshape(GRID[3], GRID[2])
    distant, jobs = [], []
    for ident, height, floors, height_source, geom in records():
        edit = overrides.get(ident, {})
        if geom.is_empty or edit.get("exclude"):
            continue
        h = estimate(height, floors)
        if geom.intersects(WINDOW):
            jobs += [(ident, poly, h, f"EUBUCCO v0.2:{height_source or 'height missing; fallback'}", edit)
                     for _, poly in rings(geom)]
        else:
            distant += [(ring, poly, h) for ring, poly in rings(geom, simplify=1.0, integer=True)]
    jobs.extend(additions(overrides, WINDOW))
    selected = assemble(jobs, RASTER, modelled(), terrain)
    outlines, polygons, estimates = zip(*distant)
    context = [[ring, round(h)] for ring, h in zip(outlines, overall(polygons, estimates, SURROUNDINGS)) if h]
    BUILDINGS_OUT.write_text(json.dumps(selected, separators=(",", ":")) + "\n")
    CONTEXT_OUT.write_text(json.dumps(context, separators=(",", ":")) + "\n")
    print(f"Contesto: {len(context)} componenti su {len(distant)}")


if __name__ == "__main__":
    main()
