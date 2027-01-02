"""Continuous ground surfaces from the area ways, checked against the metre readings of AGEA 2024."""

import json
from math import ceil, floor, hypot
from os import getpid

import numpy as np
from affine import Affine
from rasterio.features import geometry_mask, shapes
from scipy import ndimage as ndi
from shapely import make_valid, normalize, union_all
from shapely.geometry import Polygon, box, shape
from shapely.strtree import STRtree

CITY = union_all([box(-3120, -2760, 500, 500), box(-2000, -4300, 500, -2760), box(500, -1100, 1400, 500), box(-2400, -6700, 100, -4300)])
MATERIALS = {
    "asphalt": "asfalto", "concrete": "cemento", "concrete:plates": "lastre",
    "paving_stones": "masselli", "sett": "cubetti", "cobblestone": "cubetti",
}
# Authored surfaces, the stonework at Rendano and Assisi, and the unsealed yard on AGEA 2024.
SKIP = {120661952, 120661953, 127284913, 169611572, 169611573, 169611574, 169613444, 547717394, 775109002, 170167338}
# The 2024 orthophoto shows square panels and their alignment.
MEASURED = {169420693: ("riquadri", [.978, -.208]), 173534571: ("lastroni", None), 332881293: ("lastroni-chiari", None)}


def polygons(geometry):
    if geometry.is_empty:
        return
    if geometry.geom_type == "Polygon":
        yield geometry
    elif hasattr(geometry, "geoms"):
        for part in geometry.geoms:
            yield from polygons(part)


def area_way(tags):
    if tags.get("amenity") == "parking":
        return tags.get("parking") in (None, "surface") and tags.get("location") not in ("underground", "roof")
    return tags.get("place") == "square" or tags.get("highway") == "pedestrian" and tags.get("area") == "yes"


def planted(tags):
    return (tags.get("landuse") in ("grass", "flowerbed", "meadow")
            or tags.get("leisure") in ("garden", "pitch", "playground")
            or tags.get("natural") in ("water", "wood", "scrub"))


def axis_of(polygon):
    ring = list(polygon.minimum_rotated_rectangle.exterior.coords)
    dx, dz = max(((u - x, v - z) for (x, z), (u, v) in zip(ring, ring[1:])), key=lambda d: hypot(*d))
    length = hypot(dx, dz) * (-1 if dx < 0 else 1)
    return [round(dx / length, 5), round(dz / length, 5)]


def read_ground(polygon, kind, origin, readings, excluded):
    """The declaration and the photograph must describe the same exposed ground."""
    x0, z0, x1, z1 = polygon.bounds
    x, z = origin
    left, top, right, bottom = floor(x0), floor(z0), ceil(x1), ceil(z1)
    region = np.s_[top - z:bottom - z, left - x:right - x]
    transform = Affine.translation(left, top)
    within = geometry_mask([polygon], readings[region].shape, transform, invert=True)
    houses, road, walk, water, slope = (layer[region] for layer in excluded)
    patch = readings[region]
    visible = within & ~(houses | road | walk | water | (patch == 255))
    hard = visible & np.isin(patch, (1, 2, 3))
    if kind is None:
        if hard.sum() < max(14, within.sum() * .23, visible.sum() * .68):
            return None, polygon
        asphalt, slabs, concrete = np.bincount(patch[hard], minlength=4)[1:4]
        kind = "asfalto" if asphalt > slabs + concrete else "cemento"
    elif hard.sum() < max(8, visible.sum() * .4):
        return None, polygon

    # Keep planted islands and leave out embankments. Closing small holes in
    # the vegetation reading keeps a patch of shrubs together across its shadows.
    green = within & ~(road | walk) & np.isin(patch, (6, 7))
    green = ndi.binary_opening(ndi.binary_closing(green))
    bank = ndi.binary_opening((slope > 23) & ~(road | walk))
    cut = within & (green | water | bank)
    islands = [shape(geo) for geo, _ in shapes(cut.astype("uint8"), mask=cut, transform=transform)]
    return kind, polygon.difference(union_all([p.simplify(.75) for p in islands if p.area >= 10]))


def write_paving(data, origin, readings, masks, houses, slope, ways):
    surveyed = json.loads((data.parent.parent / "scripts/piazzali-rilievi.json").read_text())
    excluded = [houses, masks["road"], masks["path"] | masks["pave"], masks["water"], slope]
    greens, raw = [], []
    for ident, tags, ring in ways:
        if len(ring) < 4 or ring[0] != ring[-1] or not (area_way(tags) or planted(tags)):
            continue
        polygon = make_valid(Polygon(ring)).intersection(CITY)
        if polygon.is_empty:
            continue
        if planted(tags):
            greens.extend(polygons(polygon))
        elif ident not in SKIP and not tags.get("building") and tags.get("tunnel") in (None, "no"):
            surface = tags.get("surface")
            kind, axis = MEASURED.get(ident, (MATERIALS.get(surface), None))
            if kind or surface in (None, "paved"):
                raw.append((f"osm:{ident}", kind, axis, polygon))

    trees = STRtree(greens)
    results = [(row["id"], row["kind"], Polygon(row["ring"], row.get("holes")), row.get("axis"))
               for row in surveyed]
    for ident, kind, axis, outline in sorted(raw, key=lambda row: (row[1] is None, row[3].area, row[0])):
        outline = outline.difference(union_all([greens[i] for i in trees.query(outline, predicate="intersects")]))
        for polygon in polygons(outline):
            if polygon.area < 24:
                continue
            material, clipped = read_ground(polygon, kind, origin, readings, excluded)
            if material:
                results.append((ident, material, clipped, axis or axis_of(polygon)))

    def coords(ring):
        return [[round(x, 2), round(z, 2)] for x, z in list(ring.coords)[:-1]]

    covered = Polygon()
    rows = []
    for ident, material, outline, axis in results:
        outline = outline.simplify(.23)
        for poly in polygons(outline.difference(covered)):
            polygon = normalize(poly)
            if polygon.area < 16:
                continue
            rows.append(dict(id=ident, kind=material, axis=axis or axis_of(polygon), ring=coords(polygon.exterior),
                             holes=[coords(h) for h in polygon.interiors]))
        covered = covered.union(outline)

    path = data / "piazzali.json"
    text = ",\n".join("  " + json.dumps(row, separators=(",", ":"), ensure_ascii=False) for row in rows)
    temporary = path.with_suffix(f".{getpid()}.tmp")
    try:
        temporary.write_text("[\n" + text + "\n]\n", encoding="utf-8")
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)
    print(f"{path.name} · {len(rows)} superfici da {len({row['id'] for row in rows})} fonti, {covered.area:,.0f} m²", flush=True)
