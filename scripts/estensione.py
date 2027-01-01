"""Genera un foglio di dettaglio senza riscrivere gli estratti già pubblicati."""

import json
from collections.abc import Sequence
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt, map_coordinates
from shapely.geometry import Polygon

import canopy
import collegamento as link
import lidar
import terrain
from zone import DATA, Zone, houses, osm


Bounds = tuple[int, int, int, int]
WGS = Transformer.from_crs(32633, 4326, always_xy=True)


def query(bounds: Bounds):
    x0, z0, x1, z1 = bounds
    longitudes, latitudes = zip(*(WGS.transform(lidar.ORIGIN_E + x, lidar.ORIGIN_N - z)
                                  for x in (x0 - 120, x1 + 120) for z in (z0 - 120, z1 + 120)))
    bbox = f"{min(latitudes):.6f},{min(longitudes):.6f},{max(latitudes):.6f},{max(longitudes):.6f}"
    return f"""[out:json][timeout:120][bbox:{bbox}];
(way[highway];way[waterway];way[landuse];way[natural~"^(water|wood|scrub|grassland)$"];way[leisure];
way[railway];way[amenity];way[place=square];way[building];);out geom;"""


def valley(bounds: Bounds):
    x0, z0, x1, z1 = bounds
    west, north, east, south = terrain.VALLEY
    step = 30
    heights = np.fromfile(DATA / "valley.bin", dtype="<i2").reshape((south - north) // step + 1, (east - west) // step + 1)
    xs = (np.arange(x0, x1 + 1, link.STEP) - west) / step
    zs = (np.arange(z0, z1 + 1, link.STEP) - north) / step
    x, z = np.meshgrid(xs, zs)
    return map_coordinates(heights.astype(np.float32) / 10, [z, x], order=1, cval=np.nan)


def ground(bounds: Bounds, fallback: Path | None):
    survey = lidar.grid("dtm", bounds, link.STEP)
    measured = np.isfinite(survey)
    print(f"Rilievo del foglio {bounds}: {measured.mean():.1%} dei nodi da LiDAR", flush=True)
    if measured.all():
        return terrain.near_grid(bounds, link.STEP), True
    low = terrain.tinitaly(fallback, bounds, link.STEP) if fallback is not None else valley(bounds)
    if not np.isfinite(low[~measured]).all():
        raise ValueError(f"Rilievo di riserva incompleto per il foglio {bounds}")
    if not measured.any():
        return low, False
    close = terrain.near_grid(bounds, link.STEP)
    share = np.minimum(distance_transform_edt(measured) * link.STEP / 90, 1)
    # Dove la riserva finisce, il LiDAR è già disponibile.
    return np.where(np.isfinite(low), low + (close - low) * share, close), False


def road_style(tags, kind, width):
    surface = tags.get("surface")
    if surface in ("sett", "paving_stones"):
        return "cubetti"
    if surface in ("cobblestone", "unhewn_cobblestone"):
        return "ciottoli"
    if kind == "steps":
        return "steps"
    if kind == "pedestrian" or surface == "paved" and kind == "footway":
        return "paving"
    if kind in ("motorway", "motorway_link") or tags.get("ref") == "SS107":
        return "motorway"
    if tags.get("junction") == "roundabout":
        return "roundabout"
    if kind in ("primary", "secondary", "trunk"):
        return "single" if width < 9 else "avenue"
    if kind in ("residential", "living_street", "tertiary", "unclassified"):
        return "street"
    if kind == "service":
        return "service"
    return "base"


def genera(id: str, riquadro: Bounds, volo: Sequence[Bounds], *, precedenti: dict[str, Bounds] | None = None,
           fallback: Path | None = None, alberi: int = 5500, stile=road_style, base=link.valley_colors,
           raccorda=None):
    x0, z0, x1, z1 = riquadro
    if (x1 - x0) % link.STEP or (z1 - z0) % link.STEP:
        raise ValueError(f"Il foglio {id} deve essere allineato alla griglia di {link.STEP} m")
    tile = shapely.box(*riquadro)
    flight = shapely.union_all([shapely.box(*part) for part in volo])
    if flight.is_empty or not tile.covers(flight):
        raise ValueError(f"Il foglio {id} deve coprire tutta l'area di volo")
    dem, measured = ground(riquadro, fallback)
    if raccorda is not None:
        dem = raccorda(riquadro, dem)
    older = tuple(link.Sheet(name, bounds, (1, 1)) for name, bounds in (precedenti or {}).items())
    sheets = (*link.SHEETS, *older)
    taken = shapely.union_all([shapely.box(*sheet.bounds) for sheet in sheets])
    side = lambda metres: (metres + 3) // 4 * 4
    sheet = link.Sheet(id, riquadro, (side(x1 - x0), side(z1 - z0)))
    zone = Zone(sheet=sheet, flight=flight, center=((x0+x1)//2, (z0+z1)//2), query=query(riquadro), trees=alberi,
                drawn=taken.union(link.CENTER_NETWORK), taken=taken, measured=measured,
                window=(x0-80, z0-80, x1+80, z1+80), expressways=("SS107",))

    read = lambda name: json.loads((DATA / f"{name}.json").read_text())
    earlier = [read(name) for name in dict.fromkeys(("ovest", *(s.name for s in sheets)))]
    existing = read("buildings") + [b for district in earlier for b in district["buildings"]]
    known_ids = {b["id"].split(":", 1)[0] for b in existing}
    roads, rivers, areas, network = osm(zone, road_style=stile)
    buildings, context = houses(zone, [(kind, ring, None, 0) for kind, ring in areas], roads, known_ids=known_ids)
    neighbours = [b for b in existing if tile.intersects(Polygon(b["ring"]))]
    waters = [*rivers, *read("network")["rivers"], *(r for district in earlier for r in district["network"]["rivers"])]
    nearby = buildings + neighbours
    cover = link.survey_cover(sheet, nearby, roads, waters, areas)
    network["trees"] = canopy.plants(cover, lambda x, z: shapely.contains_xy(tile, x, z) & ~shapely.contains_xy(taken, x, z), alberi)
    link.texture(sheet, nearby, roads, waters, areas, dem, cover, sheets=(*sheets, sheet), base=base)
    terrain.save(dem, link.STEP, DATA / f"{id}.bin")
    out = {"buildings": buildings, "context": context, "styles": network.pop("styles"), "network": network}
    (DATA / f"{id}.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"{id}.json: {len(buildings)} parti, {len(network['trees'])} alberi, {len(network['bridges'])} ponti", flush=True)
