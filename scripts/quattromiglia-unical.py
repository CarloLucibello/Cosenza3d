#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["city3d-tools", "certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.1"]
# [tool.uv.sources]
# city3d-tools = { path = "../tools", editable = true }
# ///
"""Dati della zona fra Villaggio Europa, Quattromiglia e il campus di Arcavacata."""

import argparse
import json
import re
from pathlib import Path

import numpy as np
from shapely import line_merge, union_all
from shapely.geometry import LineString, MultiLineString, Polygon

import lidar
from estensione import DATA, genera, query
from streets import bridge_deck, download, lidar_grids, local

ID = "quattromiglia-unical"
RIQUADRO = (-4950, -9200, 350, -6450)
VOLO = ((-2550, -7900, 100, -6700), (-4700, -8900, -2550, -6900))
PONTE = "Ponte Pietro Bucci"


def colore_cubi(buildings, elements):
    cubes = [Polygon([local(p) for p in way["geometry"]]) for way in elements
             if way["type"] == "way" and way.get("tags", {}).get("building") == "university"
             and re.fullmatch(r"\d{1,2}[ABCDE]", way["tags"].get("name", ""))]
    shapes = union_all([poly for poly in cubes if poly.is_valid and not poly.is_empty])
    count = 0
    for building in buildings:
        poly = Polygon(building["ring"], building.get("holes"))
        if not poly.is_valid or poly.is_empty or poly.intersection(shapes).area <= .55 * poly.area:
            continue
        building["wall"], building["cover"], building["flat"] = "#b4795d", "#bebdb5", True
        building["profile"] = dict(section=0, era=12, use="public", floors=max(1, round(building["h"] / 3.2)),
                                   wall=building["wall"], cover=building["cover"], sheet=False, hold=True, campus=True,
                                   origin=dict.fromkeys(("section", "era", "use", "floors", "wall", "cover", "sheet"), "stimato"))
        count += 1
    print(f"Cubi UniCal: {count} parti con tinta da foto")


def ricongiungi_pontile(network, elements):
    """I cambi di pavimento su OSM non sono giunti fra due impalcati."""
    old = network["bridges"]
    ways = {way["id"]: way for way in elements if way["type"] == "way" and way.get("tags", {}).get("name") == PONTE
            and way["tags"].get("bridge", "no") != "no"}
    if not ways:
        return
    paths = {ident: LineString([local(p) for p in way["geometry"]]) for ident, way in ways.items()}
    axis = line_merge(MultiLineString(list(paths.values())))
    spans = list(getattr(axis, "geoms", [axis]))
    grids = lidar_grids((-3150, -8800, -2740, -7300))
    merged = []
    for span in sorted(spans, key=lambda span: -span.centroid.y):
        coords = list(span.simplify(.15).coords)
        if coords[0][1] < coords[-1][1]:
            coords.reverse()
        on_span = [(key, path) for key, path in paths.items() if span.covers(path)]
        axis = LineString(coords)
        grating = sorted(sorted(round(axis.project(point), 2) for point in path.boundary.geoms)
                         for key, path in on_span if ways[key]["tags"].get("surface") == "metal_grid")
        bridge = dict(id=min(key for key, _ in on_span), name=PONTE, kind="pedestrian", w=5, p=coords, grating=grating)
        measured = bridge_deck(bridge, np.asarray(coords), grids)
        merged.append(measured if np.isfinite(measured.get("y", [])).all() else bridge)
    network["bridges"] = [b for b in old if b["name"] != PONTE] + merged
    print(f"{PONTE}: {len(ways)} tratti OSM, {len(merged)} impalcati")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scarica-lidar", action="store_true", help="richiedi al portale MASE le tavole per questo foglio")
    parser.add_argument("--tinitaly", type=Path, help="usa il DEM TINITALY a 10 m dove manca il LiDAR")
    args = parser.parse_args()
    if args.scarica_lidar:
        x0, z0, x1, z1 = RIQUADRO
        lidar.CITY = (lidar.ORIGIN_E + x0 - 100, lidar.ORIGIN_N - z1 - 100,
                      lidar.ORIGIN_E + x1 + 100, lidar.ORIGIN_N - z0 + 100)
        lidar.download()
    genera(ID, RIQUADRO, VOLO, fallback=args.tinitaly, alberi=6000)
    path = DATA / f"{ID}.json"
    data = json.loads(path.read_text())
    elements = download(f"{ID}.json", query(RIQUADRO))
    colore_cubi(data["buildings"], elements)
    ricongiungi_pontile(data["network"], elements)
    data["context"] = []
    path.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
