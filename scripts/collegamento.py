#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.1"]
# ///
"""Prepare data connecting the old town and Città 2000 tiles."""

import json
from pathlib import Path
from typing import NamedTuple

import numpy as np
import shapely
from scipy import ndimage as ndi
from PIL import Image, ImageDraw, ImageFilter
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import buildings as building_data
import canopy
from footprints import ORIGIN_E, ORIGIN_N, records
from streets import PALETTE, VALLEY, VALLEY_SCALE, WIDTHS, download, fbm, mix, smooth
from terrain import near_grid, save

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data"
OSM_LINK = ROOT / ".cache/osm/collegamento.json"


class Sheet(NamedTuple):
    """A rectangle with its own ground and ground texture: west, north, east, south and pixels."""
    name: str
    bounds: tuple[int, int, int, int]
    size: tuple[int, int]


SHEET = Sheet("collegamento", (-3420, -3120, 750, 750), (4096, 3800))
NORTH = Sheet("nord", (-2300, -4660, 750, -2560), (3072, 2112))  # drawn by scripts/nord.py
EAST = Sheet("est", (420, -1380, 1680, 720), (1260, 2100))  # drawn by scripts/est.py
RENDE = Sheet("rende", (-2700, -7060, 350, -4060), (3072, 3024))  # drawn by scripts/rende.py
SHEETS = (SHEET, NORTH, EAST, RENDE)
X0, Z0, X1, Z1 = SHEET.bounds
STEP = 5
QUERY = """[out:json][timeout:120][bbox:39.2825,16.219,39.319,16.268];
(way[highway];way[waterway];way[landuse];way[natural~"^(water|wood|scrub|grassland)$"];
way[leisure~"^(park|garden|pitch)$"];way[railway=rail];way[place=square];);out geom;"""
TILE = box(X0, Z0, X1, Z1)
DRAWN = unary_union([box(*sheet.bounds) for sheet in SHEETS])  # the sheets with houses of their own
DETAILS = unary_union((box(-500, -500, 500, 500), box(-770, -1520, 0, -450),
                       box(-3180, -2820, -780, -1560)))
WEST_NETWORK = box(-3420, -3120, -540, -1320)
CENTER_NETWORK = unary_union((box(-860, -860, 860, 860), box(-1100, -1850, 350, -450)))
OLD_TOWN_TILE = box(-750, -750, 750, 750)
CORSO_TILE = box(-990, -1740, 240, -450)
CONTEXT_CENTER = ((X0 + X1) / 2, (Z0 + Z1) / 2)
CONTEXT_AREA = box(CONTEXT_CENTER[0] - 3200, CONTEXT_CENTER[1] - 3200,
                   CONTEXT_CENTER[0] + 3200, CONTEXT_CENTER[1] + 3200)
NETWORK_EXCLUDE = unary_union((WEST_NETWORK, CENTER_NETWORK))
TO_WGS = Transformer.from_crs(4326, 32633, always_xy=True)
TREES = 12000  # plants of the whole sheet, the biggest crowns and the groups first
FADE = 120  # metres from the edge of the sheet over which the measured ground gives way to the valley
VEGETATION = {"wood", "forest", "scrub", "grass", "meadow", "orchard", "park", "garden", "cemetery"}


def rings(geom, simplify=0.2):
    geom = geom.simplify(simplify, preserve_topology=True) if simplify else geom
    geoms = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    for poly in geoms:
        if poly.geom_type == "Polygon" and not poly.is_empty and poly.area > 1:
            yield poly


def building_items():
    """Measured houses between the detailed tiles, and one outline with a height for each building around them."""
    west = json.loads((DATA / "ovest.json").read_text())
    existing = {b["id"].split(":", 1)[0] for b in json.loads((DATA / "buildings.json").read_text()) + west["buildings"]}
    kept = building_data.modelled()
    # Models of the northern and eastern districts can stand on this sheet. The others belong to the detailed tiles.
    elsewhere = kept - building_data.modelled("places/nord", "places/est")
    overrides = json.loads(building_data.OVERRIDES.read_text())
    jobs, distant = [], []
    for ident, height, floors, source, geom in records(CONTEXT_AREA.bounds):
        edit = overrides.get(ident, {})
        if ident in existing or ident in elsewhere or edit.get("exclude") or geom.is_empty or geom.intersects(DETAILS):
            continue
        h = building_data.estimate(height, floors)
        for poly in rings(geom):
            if poly.intersects(TILE):
                jobs.append((ident, poly, h, f"EUBUCCO v0.2:{source or 'height missing; fallback'}", edit))
            elif poly.intersects(CONTEXT_AREA) and not poly.intersects(DRAWN):
                distant.append((poly, h))
    for ident, edit in overrides.items():
        if not edit.get("add") or edit.get("exclude"):
            continue
        poly = Polygon(edit["ring"])
        if TILE.covers(poly) and not poly.intersects(DETAILS):
            jobs.append((ident, poly, building_data.estimate(edit.get("h"), None), "added", edit))
    context = []
    for ring, h in json.loads((DATA / "context.json").read_text()) + west["context"]:
        if len(ring) > 2 and not Polygon(ring).envelope.intersects(DRAWN):
            context.append((ring, h))
    heights = building_data.overall(*zip(*distant), CONTEXT_AREA.bounds)
    context += [(building_data.local_points(poly.simplify(1.0).exterior.coords[:-1], integer=True), h)
                for (poly, _), h in zip(distant, heights) if h]
    # The same outline can come from more than one source.
    unique = {frozenset(map(tuple, ring)): [ring, round(h)] for ring, h in context if len(ring) > 2}
    return building_data.assemble(jobs, (X0 - 60, Z0 - 60, X1 + 60, Z1 + 60), kept), list(unique.values())


def polygons(geom):
    return [g for g in getattr(geom, "geoms", [geom]) if g.geom_type == "Polygon" and g.area > 5]


def path_parts(points, clip=TILE, exclude=None):
    line = LineString(points).intersection(clip)
    if exclude is not None:
        line = line.difference(exclude)
    for part in getattr(line, "geoms", [line]):
        if part.geom_type == "LineString" and part.length > 0.5:
            yield [[round(x, 1), round(z, 1)] for x, z in part.simplify(0.25).coords]


def width_of(kind, tags):
    try:
        if "width" in tags:
            return max(1, min(18, float(tags["width"].strip(" m"))))
    except ValueError:
        pass
    return WIDTHS.get(kind, 5)


def osm_network():
    elements = download(OSM_LINK.name, QUERY)
    source = OSM_LINK
    roads, rivers, bridges, areas, surface_roads = [], [], [], [], []
    for way in elements:
        tags = way.get("tags", {})
        geom = way.get("geometry")
        if not geom or tags.get("tunnel", "no") != "no" or tags.get("covered") == "yes":
            continue
        points = []
        for node in geom:
            e, n = TO_WGS.transform(node["lon"], node["lat"])
            points.append((e - ORIGIN_E, ORIGIN_N - n))
        name = tags.get("name", "")
        if tags.get("waterway") in ("river", "stream", "canal"):
            width = {"Crati": 19, "Busento": 15, "Campagnano": 8}.get(name, 4)
            exclude = box(-2150, -2150, 2150, 2150) if name in ("Crati", "Busento") and tags["waterway"] == "river" else (
                WEST_NETWORK if name == "Campagnano" else None)
            for path in path_parts(points, TILE.buffer(100), exclude):
                rivers.append({"name": name or "waterway", "p": path, "w": width})
        kind = tags.get("highway") or tags.get("railway")
        if kind and kind not in ("construction", "proposed", "platform", "abandoned", "raceway"):
            road = {"w": width_of(kind, tags), "kind": kind, "id": way["id"],
                    "bridge": tags.get("bridge", "no") != "no", "name": name}
            surface_roads.extend(dict(road, p=path) for path in path_parts(points))
            for path in path_parts(points, TILE, NETWORK_EXCLUDE):
                roads.append(dict(road, p=path))
                if road["bridge"]:
                    bridges.append(roads[-1])
        if points[0] == points[-1] and len(points) > 3:
            category = next((tags[k] for k in ("place", "leisure", "landuse", "natural")
                             if tags.get(k) in {"park", "garden", "forest", "wood", "grass", "meadow",
                                                "scrub", "water", "cemetery", "pitch", "square", "commercial",
                                                "industrial", "retail", "orchard"}), None)
            if tags.get("area") == "yes" and tags.get("highway") in ("pedestrian", "footway"):
                category = "square"
            if category:
                areas += [(category, list(poly.exterior.coords))
                          for poly in polygons(Polygon(points).intersection(TILE).difference(DETAILS))]
    print(f"OSM ({source.name}): {len(roads)} tratti stradali, {len(rivers)} tratti d'acqua, {len(areas)} aree")
    return {"roads": [[r["p"], r["w"]] for r in roads], "rivers": rivers,
            "bridges": bridges, "trees": []}, surface_roads, areas


def measured_ground(sheet, cover, dem, urban, lawn):
    """Natural ground from the LiDAR survey: crowns by species, olive groves, shrubs, terraces, meadow, dry grass and soil."""
    bounds, size = sheet.bounds, sheet.size
    scale = (size[0] / (bounds[2] - bounds[0]), size[1] / (bounds[3] - bounds[1]))
    lid = canopy.fields(cover, bounds, size, scale)
    P = PALETTE
    n_big = fbm(size, bounds, [(260, 1), (90, .7)])
    n_mid = fbm(size, bounds, [(45, 1), (14, .6)])
    n_fine = fbm(size, bounds, [(6, 1), (2.2, .7)])
    plots = fbm(size, bounds, [(130, 1)])
    gy, gx = np.gradient(dem, 1 / scale[1], 1 / scale[0])
    south = np.clip(-gy / (np.hypot(gx, gy) + 1e-3), -1, 1) * smooth(lid["slope"], 2, 8)
    slope = lid["slope"] + 3.2 * n_mid
    crown = lid["crown"]
    elevation = smooth(dem, 250, 340)
    dry = smooth(.55 * south + .5 * elevation + .38 * n_big + .16 * n_mid + .2, .45, .95)
    bare = smooth(slope, 13, 26) * smooth(n_mid + .5 * n_big + .6 * south, .6, 1.5) * (1 - crown)
    grove = smooth(lid["olive"], .04, .3) * (1 - crown)
    flat = smooth(-slope, -6, -2.5) * (1 - crown) * (1 - urban)

    col = mix(P["grass"], P["grass_lush"], smooth(n_mid - .4 * dry, -.2, .9) * (1 - dry))
    col = mix(col, P["dry"], dry)
    col = mix(col, P["straw"], dry * smooth(n_fine, .3, 1.2) * .7)
    plot = (np.floor(plots * 1.7).astype(int) % 3)[..., None]
    field = np.where(plot == 0, P["grass_lush"], np.where(plot == 1, P["straw"], P["soil"]))
    col = col + (field - col) * (flat * .5)[..., None]
    col = mix(col, P["olive"], grove * .75)
    col = mix(col, P["bare"], bare * .85)
    col = mix(col, P["clay"], bare * smooth(n_fine, .2, 1.4) * .6)
    col = mix(col, P["marl"], bare * smooth(-n_fine, .5, 1.5) * .5)
    col = mix(col, P["scrub"], lid["low"] * .5)
    col = mix(col, P["garden"], lawn * (1 - crown) * .35)
    col = mix(col, P["soil"], lid["riser"] * (1 - crown) * .3)
    leaf = mix(P["wood"], P["wood_dark"], smooth(-n_fine, -.4, 1.2))
    leaf = mix(leaf, P["wood_light"], smooth(n_fine, .6, 1.8) * .8)
    for layer, tint in (("olive_crown", "olive_crown"), ("shrub_crown", "scrub"), ("fresh_crown", "wood_light"),
                        ("dark_crown", "wood_dark")):
        leaf = mix(leaf, P[tint], lid[layer] * .85)
    leaf = leaf * (1 + .36 * lid["relief"][..., None])
    col = mix(col, leaf, crown)
    col = col * (1 - ((.34 * lid["riser"] * (1 - crown)) + .13 * lid["hollow"] * (1 - urban))[..., None])
    col *= 1 + (n_fine * .6)[..., None] * np.array([.12, .105, .09], np.float32) * (1 - .4 * crown[..., None])
    # One pixel is one metre: finer detail only costs bytes.
    return ndi.gaussian_filter(col, (.9, .9, 0))


def valley_colors(sheet):
    """The far texture of scripts/streets.py under the whole sheet, to meet it at the edge."""
    valley = Image.open(DATA / "valley.webp").convert("RGB")
    k = VALLEY_SCALE
    (x0, z0, x1, z1), (cols, rows) = sheet.bounds, sheet.size
    return np.asarray(valley.transform(sheet.size, Image.Transform.AFFINE, (
        (x1 - x0) / cols * k, 0, (x0 - VALLEY[0]) * k, 0, (z1 - z0) / rows * k, (z0 - VALLEY[1]) * k), Image.Resampling.BILINEAR), np.float32)


def texture(sheet, items, roads, rivers, areas, dem, cover):
    (x0, z0, x1, z1), (cols, rows) = sheet.bounds, sheet.size
    dem = np.asarray(Image.fromarray(dem.astype(np.float32), "F").resize(
        sheet.size, Image.Resampling.BICUBIC), np.float32)
    color = valley_colors(sheet)

    def xy(points):
        return [(round((x - x0) * cols / (x1 - x0)), round((z - z0) * rows / (z1 - z0)))
                for x, z in points]

    density = Image.new("L", sheet.size)
    mask = ImageDraw.Draw(density)
    for building in items:
        mask.polygon(xy(building["ring"]), fill=255)
    urban = np.clip(np.asarray(density.filter(ImageFilter.GaussianBlur(14)), np.float32) / 74, 0, 1)
    # Next to the valley the ground takes its colours, so that the sheets meet it without a seam.
    xs, zs = x0 + np.arange(cols) * (x1 - x0) / cols, z0 + np.arange(rows) * (z1 - z0) / rows
    across = np.maximum.reduce([np.minimum(np.minimum(xs - west, east - xs)[None, :], np.minimum(zs - north, south - zs)[:, None])
                                for west, north, east, south in (sheet.bounds for sheet in SHEETS)])
    reach = smooth(across, 0, FADE).astype(np.float32)[..., None]
    lawns = Image.new("L", sheet.size)
    lawn_draw = ImageDraw.Draw(lawns)
    for category, polygon in areas:
        if category in {"park", "garden", "cemetery"}:
            lawn_draw.polygon(xy(polygon), fill=255)
    lawn = np.asarray(lawns.filter(ImageFilter.GaussianBlur(1.5)), np.float32) / 255
    color = color + (measured_ground(sheet, cover, dem, urban, lawn) - color) * reach
    color += (np.array((160, 153, 135), dtype=np.float32) - color) * urban[..., None]
    image = Image.fromarray(color.astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(image)

    colors = {"water": (76, 102, 111), "pitch": (102, 132, 71),
              "commercial": (158, 150, 131), "industrial": (158, 150, 131), "retail": (158, 150, 131),
              "square": (193, 180, 157), "parking": (146, 142, 134)}
    for category, polygon in areas:
        if category not in VEGETATION:
            draw.polygon(xy(polygon), fill=colors.get(category, (115, 137, 79)))
    for building in items:
        draw.polygon(xy(building["ring"]), fill=(177, 168, 151))
    for river in rivers:
        draw.line(xy(river["p"]), fill=(78, 105, 113), width=max(2, round(river["w"] * cols / (x1 - x0))), joint="curve")
    paths = {"path", "steps", "pedestrian", "footway", "cycleway", "track"}
    ordered = sorted(roads, key=lambda r: r["w"])
    for border in (True, False):
        for road in ordered:
            width, kind = road["w"], road["kind"]
            if border:
                width += 1.4 if kind in paths else 3.2
                tint = (192, 182, 162)
            elif kind in paths:
                tint = (187, 176, 150)
            elif kind in {"rail", "narrow_gauge"}:
                tint = (122, 105, 87)
            else:
                tint = (106, 105, 102) if width >= 6 else (131, 126, 118)
            draw.line(xy(road["p"]), fill=tint, width=max(1, round(width * cols / (x1 - x0))), joint="curve")
    for road in ordered:
        if road["w"] < 7 or road["kind"] in paths or road["bridge"]:
            continue
        line = LineString(road["p"])
        for d in np.arange(4, line.length - 5, 8):
            draw.line(xy([line.interpolate(s).coords[0] for s in (d, d + 2.8)]), fill=(155, 150, 138))
    image.save(DATA / f"{sheet.name}.webp", quality=54, method=5)


def survey_cover(sheet, items, roads, rivers, areas):
    """LiDAR survey of the whole sheet: crowns, species and ground cover."""
    x0, z0, x1, z1 = sheet.bounds
    return canopy.measure([b["ring"] for b in items], roads, rivers, areas, (x0 - 20, z0 - 20, x1 + 20, z1 + 20))


def tree_exclusion():
    # The detailed sheets bring their own plants.
    return unary_union((OLD_TOWN_TILE, CORSO_TILE, WEST_NETWORK))


def tree_items(cover):
    exclude = tree_exclusion()
    out = canopy.plants(cover, lambda x, z: (x >= X0) & (x <= X1) & (z >= Z0) & (z <= Z1) & ~shapely.contains_xy(exclude, x, z), TREES)
    print(f"Vegetazione: {len(out)} alberi e arbusti misurati, fuori dai tile dettagliati")
    return out


def main():
    DATA.mkdir(parents=True, exist_ok=True)
    dem = near_grid((X0, Z0, X1, Z1), STEP)
    save(dem, STEP, DATA / "collegamento.bin")
    items, context = building_items()
    network, roads, areas = osm_network()
    rivers = [*network["rivers"], *json.loads((DATA / "network.json").read_text())["rivers"]]
    cover = survey_cover(SHEET, items, roads, rivers, areas)
    network["trees"] = tree_items(cover)
    texture(SHEET, items, roads, rivers, areas, dem, cover)
    out = {"buildings": items, "context": context, "network": network}
    (DATA / "collegamento.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"Scritti collegamento.bin {dem.shape[1]}×{dem.shape[0]} a {STEP} m, collegamento.json e collegamento.webp")


if __name__ == "__main__":
    main()
