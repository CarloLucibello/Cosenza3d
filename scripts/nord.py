#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.1"]
# ///
"""Dati della zona nord, da Torre Alta a Vaglio Lise: continua la fascia intermedia di scripts/collegamento.py."""

import json

import shapely
from shapely.geometry import Polygon

import buildings as building_data
import canopy
import collegamento as link
import roofs
from footprints import records
from ovest import unlikely
from streets import LAND, download, local
from terrain import near_grid, save

SHEET, DATA = link.NORTH, link.DATA
TILE = link.NORTH_TILE
FLIGHT = shapely.box(-2000, -4300, 500, -2760)  # `north` in src/areas.ts
CENTER, RADIUS = (-750, -3530), 3200  # of the background, as `addContext` in src/context.ts
OLD_CENTER = (-1310, -1130)  # the same for the background of collegamento.json
VALLEY = shapely.box(-5950, -5950, 5950, 5950)
TREES = 6000
STATION = {120713709, 120713715, 1324120986, 1324120987}  # decks of src/places/nord/vaglio-lise-piazzale.ts
QUERY = """[out:json][timeout:120][bbox:39.3113,16.231,39.3329,16.2697];
(way[highway];way[waterway];way[landuse];way[natural~"^(water|wood|scrub|grassland)$"];way[leisure];way[railway];
way[amenity];way[place=square];way[building];node[amenity];node[shop];node[place];node[railway];node[leisure];);out geom;"""


def houses(areas, roads):
    """Measured houses north of the link sheet, and one outline with a height for each building around them."""
    overrides = json.loads(building_data.OVERRIDES.read_text())
    kept = building_data.modelled()
    x, z = CENTER
    around = shapely.box(x - RADIUS, z - RADIUS, x + RADIUS, z + RADIUS).intersection(VALLEY)
    jobs, distant = [], []
    added = [(ident, edit.get("h"), None, "added", Polygon(edit["ring"])) for ident, edit in overrides.items() if edit.get("add")]
    for ident, height, floors, source, geom in [*records(around.bounds), *added]:
        edit = overrides.get(ident, {})
        if "ring" in edit:
            geom = Polygon(edit["ring"])
        if edit.get("exclude") or geom.is_empty or geom.intersects(link.TILE):
            continue
        h = building_data.estimate(height, floors)
        for poly in link.rings(geom):
            if poly.intersects(TILE):
                # Large outlines that the LiDAR does not show are mostly buildings of the last fifteen years.
                if poly.area > 100 and ident not in kept and not edit.get("add") and not unlikely(poly, areas, roads):
                    edit = {"new": True, **edit}
                jobs.append((ident, poly, h, "outline from the 2025 aerial view" if edit.get("add")
                             else f"EUBUCCO v0.2:{source or 'height missing; fallback'}", edit))
            elif shapely.within(poly, VALLEY):
                ring = building_data.local_points(poly.simplify(1.0).exterior.coords[:-1], integer=True)
                cx, cz = (sum(p[i] for p in ring) / len(ring) for i in (0, 1))
                if (cx - x) ** 2 + (cz - z) ** 2 <= RADIUS ** 2 < (cx - OLD_CENTER[0]) ** 2 + (cz - OLD_CENTER[1]) ** 2:
                    distant.append((poly, h, ring))
    heights = building_data.overall([d[0] for d in distant], [d[1] for d in distant], around.bounds)
    context = [[ring, round(h)] for (_, _, ring), h in zip(distant, heights) if h]
    x0, z0, x1, z1 = SHEET.bounds
    roofs.PAIRS = True
    return building_data.assemble(jobs, (x0 - 60, z0 - 60, x1 + 60, link.Z0 + 60), kept), context


def osm():
    """Streets, waters and grounds: `roads` of the whole sheet for its texture, the network only beyond the link sheet."""
    roads, rivers, areas, network = [], [], [], []
    for way in download("nord.json", QUERY):
        tags = way.get("tags", {})
        if way["type"] != "way" or tags.get("tunnel", "no") != "no" or tags.get("covered") == "yes":
            continue
        points = [local(p) for p in way["geometry"]]
        name = tags.get("name", "")
        if tags.get("waterway") in ("river", "stream", "canal"):
            width = {"Crati": 19, "Campagnano": 8}.get(name, 4)
            rivers += [dict(name=name or "waterway", p=p, w=width)
                       for p in link.path_parts(points, TILE.buffer(100), link.TILE.buffer(100))]
        kind = tags.get("highway") or tags.get("railway")
        if points[0] == points[-1] and len(points) > 3:
            category = next((tags[k] for k in ("place", "leisure", "amenity", "landuse", "natural")
                             if tags.get(k) in LAND | {"parking"}), None)
            if tags.get("area") == "yes" and kind in ("pedestrian", "footway"):
                category = "square"
            if category and category != "residential":
                for poly in link.polygons(Polygon(points).buffer(0).intersection(TILE)):
                    areas.append((category, list(poly.exterior.coords)))
                continue
        if not kind or kind not in link.WIDTHS and kind not in ("motorway", "motorway_link", "trunk_link", "primary_link",
                                                                "secondary_link", "tertiary_link", "unclassified", "road"):
            continue
        width = 11 if kind == "motorway" else link.width_of(kind, tags)
        road = dict(w=width, kind=kind, id=way["id"], bridge=tags.get("bridge", "no") != "no", name=name)
        roads += [dict(road, p=p) for p in link.path_parts(points, TILE)]
        network += [dict(road, p=p) for p in link.path_parts(points, TILE, link.TILE)]
    print(f"OSM: {len(network)} tratti stradali, {len(rivers)} tratti d'acqua, {len(areas)} aree")
    return roads, rivers, areas, {
        "roads": [[r["p"], r["w"]] for r in network], "rivers": rivers,
        "bridges": [r for r in network if r["bridge"] and r["w"] > 3 and r["id"] not in STATION]}


def main():
    dem = near_grid(SHEET.bounds, link.STEP)
    save(dem, link.STEP, DATA / "nord.bin")
    roads, rivers, areas, network = osm()
    items, context = houses([(kind, ring, None, 0) for kind, ring in areas], roads)
    neighbours = [b for name in ("collegamento", "ovest") for b in json.loads((DATA / f"{name}.json").read_text())["buildings"]
                  if Polygon(b["ring"]).intersects(TILE)]
    waters = rivers + json.loads((DATA / "network.json").read_text())["rivers"] + \
        json.loads((DATA / "collegamento.json").read_text())["network"]["rivers"]
    cover = link.survey_cover(SHEET, items + neighbours, roads, waters, areas)
    network["trees"] = canopy.plants(
        cover, lambda x, z: shapely.contains_xy(TILE, x, z) & ~shapely.contains_xy(link.TILE, x, z), TREES)
    link.texture(SHEET, items + neighbours, roads, waters, areas, dem, cover)
    out = {"buildings": items, "context": context, "network": network}
    (DATA / "nord.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n")
    inside = sum(Polygon(b["ring"]).intersects(FLIGHT) for b in items)
    print(f"nord.json: {len(items)} parti, {inside} nell'area di volo, {len(context)} edifici di sfondo, "
          f"{len(network['trees'])} alberi, {len(network['bridges'])} ponti")


if __name__ == "__main__":
    main()
