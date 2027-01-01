"""Data of the districts beyond the sheet of scripts/collegamento.py: scripts/nord.py, scripts/est.py and scripts/rende.py
describe theirs."""

import json
from typing import NamedTuple

import shapely
from shapely.geometry import Polygon

import buildings as building_data
import canopy
import collegamento as link
import roofs
from footprints import records
from ovest import unlikely
import streets
from streets import LAND, download, lidar_bridges, lidar_grids, local
from terrain import near_grid, save

DATA = link.DATA
VALLEY = shapely.box(*streets.VALLEY).buffer(-50, join_style="mitre")
RADIUS = 3200  # of a background, as `addContext` in src/context.ts
OLD_CENTER = (-1310, -1130)  # of the background of collegamento.json
MOTORWAYS = ("motorway", "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link", "unclassified", "road")


class Zone(NamedTuple):
    sheet: link.Sheet
    flight: shapely.Polygon  # the area of src/areas.ts
    center: tuple[int, int]  # of the background, as the area of src/areas.ts
    query: str
    trees: int
    backgrounds: tuple[tuple[int, int], ...] = (OLD_CENTER,)  # centres of the ones already drawn
    neighbours: tuple[str, ...] = ("collegamento", "ovest")  # files with houses and rivers inside the sheet
    decks: frozenset[int] = frozenset()  # bridges of a model in src/places
    drawn: shapely.Geometry = link.TILE  # the roads inside it are already in another file
    taken: shapely.Geometry = link.TILE  # and so are the houses, the waters and the trees
    listed: tuple[tuple[str, tuple[int, int]], ...] = ()  # files whose background can hold the same outlines, and its centre
    measured: bool = False  # take the height of the decks from the LiDAR
    window: tuple[int, int, int, int] | None = None  # of the heights in memory for them, beyond that of scripts/streets.py
    paved: tuple[tuple[tuple[int, int], ...], ...] = ()  # yards missing from OSM, traced on the 2025 aerial view
    expressways: tuple[str, ...] = ()  # state roads as wide as a motorway: no lamps or parked cars


def new_ground(zone):
    """The part of the sheet that the earlier districts leave to this one."""
    return shapely.box(*zone.sheet.bounds).difference(zone.taken)


def houses(zone, areas, roads, *, known_ids=None):
    """Measured houses beyond the link sheet, and one outline with a height for each building around them."""
    tile = shapely.box(*zone.sheet.bounds)
    overrides = json.loads(building_data.OVERRIDES.read_text())
    kept = building_data.modelled()
    x, z = zone.center
    around = shapely.box(x - RADIUS, z - RADIUS, x + RADIUS, z + RADIUS).intersection(VALLEY) if known_ids is None else tile
    def near(ring, centre):
        cx, cz = (sum(p[i] for p in ring) / len(ring) for i in (0, 1))
        return (cx - centre[0]) ** 2 + (cz - centre[1]) ** 2 <= RADIUS ** 2

    listed = {frozenset(map(tuple, ring)) for name, centre in zone.listed
              for ring, _ in json.loads((DATA / f"{name}.json").read_text())["context"] if near(ring, centre)}
    jobs, distant = [], []
    for ident, height, floors, source, geom in records(around.bounds):
        edit = overrides.get(ident, {})
        if "ring" in edit:
            geom = Polygon(edit["ring"])
        already_drawn = geom.intersects(zone.taken) if known_ids is None else ident in known_ids
        if edit.get("exclude") or geom.is_empty or already_drawn:
            continue
        h = building_data.estimate(height, floors)
        for poly in link.rings(geom):
            if poly.intersects(tile):
                # Large outlines that the LiDAR does not show are mostly newer than its flights.
                if poly.area > 100 and ident not in kept and not unlikely(poly, areas, roads):
                    edit = {"new": True, **edit}
                jobs.append((ident, poly, h, f"EUBUCCO v0.2:{source or 'height missing; fallback'}", edit))
            elif known_ids is None and shapely.within(poly, VALLEY) and not poly.intersects(link.DRAWN):
                ring = building_data.local_points(poly.simplify(1.0).exterior.coords[:-1], integer=True)
                if near(ring, zone.center) and not any(near(ring, c) for c in zone.backgrounds) and frozenset(map(tuple, ring)) not in listed:
                    distant.append((poly, h, ring))
    taken = zone.taken if known_ids is None else None
    jobs.extend(job for job in building_data.additions(overrides, tile, taken) if known_ids is None or job[0] not in known_ids)
    heights = building_data.overall([d[0] for d in distant], [d[1] for d in distant], around.bounds) if distant else ()
    context = [[ring, round(h)] for (_, _, ring), h in zip(distant, heights) if h]
    x0, z0, x1, z1 = (new_ground(zone) if known_ids is None else tile).bounds
    roofs.PAIRS = True
    buildings = building_data.assemble(jobs, (x0 - 60, z0 - 60, x1 + 60, z1 + 60), kept) if jobs else []
    return buildings, context


def osm(zone, *, road_style=None):
    """Streets, waters and grounds: `roads` of the whole sheet for its texture, the network only beyond the link sheet."""
    tile = shapely.box(*zone.sheet.bounds)
    roads, rivers, areas, network = [], [], [], []
    for way in download(f"{zone.sheet.name}.json", zone.query):
        tags = way.get("tags", {})
        if way["type"] != "way" or tags.get("tunnel", "no") != "no" or tags.get("covered") == "yes":
            continue
        points = [local(p) for p in way["geometry"]]
        name = tags.get("name", "")
        if tags.get("waterway") in ("river", "stream", "canal"):
            width = {"Crati": 19, "Campagnano": 8}.get(name, 4)
            rivers += [dict(name=name or "waterway", p=p, w=width)
                       for p in link.path_parts(points, tile.buffer(100), zone.taken.buffer(100))]
        kind = tags.get("highway") or tags.get("railway")
        if points[0] == points[-1] and len(points) > 3:
            category = next((tags[k] for k in ("place", "leisure", "amenity", "landuse", "natural")
                             if tags.get(k) in LAND | {"parking"}), None)
            if tags.get("area") == "yes" and kind in ("pedestrian", "footway"):
                category = "square"
            if category and category != "residential":
                for poly in link.polygons(Polygon(points).buffer(0).intersection(tile)):
                    areas.append((category, list(poly.exterior.coords)))
                continue
        if not kind or kind not in link.WIDTHS and kind not in MOTORWAYS:
            continue
        width = 11 if kind == "motorway" or tags.get("ref") in zone.expressways else link.width_of(kind, tags)
        road = dict(w=width, kind=kind, id=way["id"], bridge=tags.get("bridge", "no") != "no", name=name)
        if road_style is not None:
            road["style"] = road_style(tags, kind, width)
        roads += [dict(road, p=p) for p in link.path_parts(points, tile)]
        network += [dict(road, p=p) for p in link.path_parts(points, tile, zone.drawn)]
    areas += [("parking", list(ring)) for ring in zone.paved]
    print(f"OSM: {len(network)} tratti stradali, {len(rivers)} tratti d'acqua, {len(areas)} aree")
    bridges = [r for r in network if r["bridge"] and r["w"] > 3 and r["id"] not in zone.decks]
    out = {"roads": [[r["p"], r["w"]] for r in network], "rivers": rivers,
           "bridges": lidar_bridges(bridges, lidar_grids(zone.window)) if zone.measured and bridges else bridges}
    if road_style is not None:
        out["styles"] = [r["style"] for r in network]
    return roads, rivers, areas, out


def write(zone):
    sheet, tile = zone.sheet, shapely.box(*zone.sheet.bounds)
    dem = near_grid(sheet.bounds, link.STEP)
    save(dem, link.STEP, DATA / f"{sheet.name}.bin")
    roads, rivers, areas, network = osm(zone)
    items, context = houses(zone, [(kind, ring, None, 0) for kind, ring in areas], roads)
    districts = [json.loads((DATA / f"{name}.json").read_text()) for name in zone.neighbours]
    neighbours = [b for d in districts for b in d["buildings"] if Polygon(b["ring"]).intersects(tile)]
    waters = rivers + json.loads((DATA / "network.json").read_text())["rivers"]
    waters += [r for name in {"collegamento", *zone.neighbours} - {"ovest"}
               for r in json.loads((DATA / f"{name}.json").read_text())["network"]["rivers"]]
    cover = link.survey_cover(sheet, items + neighbours, roads, waters, areas)
    network["trees"] = canopy.plants(
        cover, lambda x, z: shapely.contains_xy(tile, x, z) & ~shapely.contains_xy(zone.taken, x, z), zone.trees)
    link.texture(sheet, items + neighbours, roads, waters, areas, dem, cover)
    out = {"buildings": items, "context": context, "network": network}
    (DATA / f"{sheet.name}.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n")
    inside = sum(Polygon(b["ring"]).intersects(zone.flight) for b in items)
    print(f"{sheet.name}.json: {len(items)} parti, {inside} nell'area di volo, {len(context)} edifici di sfondo, "
          f"{len(network['trees'])} alberi, {len(network['bridges'])} ponti")
