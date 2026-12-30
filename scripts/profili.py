# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7",
#                 "pyshp>=2.3", "rasterio>=1.4", "scipy>=1.14", "shapely>=2.1"]
# ///
"""Enrich the six finished sets of buildings. Run after colori.py and the district scripts."""

import json
import re
from bisect import bisect_right
from collections import Counter, defaultdict
from math import dist, pi
from pathlib import Path

import duckdb
import numpy as np
from scipy.optimize import linear_sum_assignment
from shapely.geometry import Polygon

from censimento import sections
from colori import WALLS, covers
from colori_generati import letture, tinte
from footprints import PARQUET

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data"
FILES = ("buildings", "ovest", "collegamento", "nord", "est", "rende")
PERIODS = (1919, 1946, 1961, 1971, 1981, 1991, 2001, 2006)
USES = {"residential", "commercial", "industrial", "public", "agricultural", "other"}
PALETTES = (
    ("#eadfc7", "#ecd6b9", "#dacab5", "#e2ded9", "#ded1be", "#dfc08a", "#dcae90"),
    ("#eee2cb", "#e6dac3", "#dfc5a5", "#d5d3c7", "#f0e2c6", "#e5ba9b"),
    ("#ede5d8", "#e2c296", "#f1e4c8", "#e6d9c7", "#d4d7cc", "#deae91"),
    ("#ebdfce", "#f1dfbf", "#e9c2ad", "#e4d7c2", "#dbd6ca", "#d6ac80"),
    ("#e5e2d9", "#f0e8d8", "#dbd8cb", "#e7c2a8", "#efdab8", "#dadcd4"),
    ("#e4ded0", "#deddd8", "#f1e4c6", "#d9b68c", "#e5bda9", "#ece9de"),
    ("#eddabe", "#e8d0b1", "#e6e1d8", "#e9b89a", "#e2d5a5", "#eedfcc"),
    ("#eee1cc", "#e0ddd7", "#eee8da", "#e6c095", "#e3d0b8"),
    ("#f0ece3", "#e6e1da", "#d3d5d1", "#f3ead4", "#e7cda9"),
)


def attributes(ids):
    with duckdb.connect() as db:
        rows = db.execute("""
            SELECT id, type, type_source, subtype, construction_year, floors, floors_source
            FROM read_parquet(?) WHERE id IN (SELECT unnest(?))
        """, [str(PARQUET), sorted(ids)]).fetchall()
    result = {}
    for key, use, source, subtype, year, floors, origin in rows:
        kind = "residential" if use == "residential" else subtype if subtype in USES else "other"
        result[key] = kind, source, year, round(floors) if floors and origin == "osm" else None
    return result


def quotas(counts, n):
    """Largest remainders when the outline and census building totals differ."""
    total = sum(counts)
    result = [c * n // total for c in counts]
    order = sorted(range(len(counts)), key=lambda i: -(counts[i] * n % total))
    for i in order[:n - sum(result)]:
        result[i] += 1
    return result


def assign_periods(houses, counts):
    """Match one representative per footprint to the E8…E16 slots, preserving known dates."""
    free = [h for h in houses if "era" not in h]
    if not free or not sum(counts):
        return
    slots = quotas(counts, len(houses))
    for h in houses:
        if "era" in h:
            k = h["era"] - 8
            slots[k] = max(0, slots[k] - 1)
    available = np.repeat(np.arange(8, 17), quotas(slots, len(free)))
    # Soft preferences for pre-war masonry, tall post-war blocks and more recent low-rise houses.
    def cost(h):
        high = min(1, max(0, (h["height"] - 10) / 10))
        block = min(1, h["area"] / 350)
        early = 2 * high + block + h["flat"] + h["compact"] - h["historic"] * 4
        return [early, .7 * early, .5 - .3 * block, 1 - high, 1.1 - high - .2 * block,
                .9 - .8 * high, .6 - .3 * high, .3 + .3 * high, .4 + .4 * high]

    costs = np.array([cost(h) for h in free])
    rows, cols = linear_sum_assignment(costs[:, available - 8])
    for i, j in zip(rows, cols):
        free[i].update(era=int(available[j]), era_source="dedotto")


def eaves(b, poly):
    if not b.get("roof"):
        return b["h"]
    x0, z0 = b["ring"][0]
    def y(x, z):
        return min(a * (x - x0) + c * (z - z0) + d for a, c, d in b["roof"])
    corners = [y(*p) for p in b["ring"]]
    mid = poly.representative_point().coords[0]
    # Use the same lower edge as the renderer, weighting by frontage so one low corner
    # on a hillside cannot determine the floor count of an entire block.
    lengths = [dist(p, b["ring"][i - 1]) for i, p in enumerate(b["ring"])]
    low = sum(min(corners[i - 1], corners[i]) * d for i, d in enumerate(lengths)) / sum(lengths)
    return b["h"] - (max(*corners, y(*mid)) - low)


def floor_count(height, era, use, counts):
    pitch = 3.5 if use != "residential" else 3.3 if era <= 9 else 3.15 if era <= 11 else 3.05
    predicted = (height - .2) / pitch
    if use == "residential" and sum(counts):
        # The census breaks ties between plausible readings of the eaves. Its last bin is open.
        def cost(n):
            return abs(predicted - n) - .24 * counts[min(n, 4) - 1] / sum(counts)
        return min(range(1, max(2, round(predicted) + 2)), key=cost)
    return max(1, round(predicted))


def describe(groups, edits):
    readings = attributes(groups)
    homes = {}
    for key, parts in sorted(groups.items()):
        main = max(parts, key=lambda p: p["area"])
        b, poly = main["building"], main["polygon"]
        use, source, year, floors = readings.get(key, ("other", "estimated", None, None))
        edit = edits.get(key, {})
        home = homes[key] = dict(point=poly.representative_point().coords[0], height=main["height"],
            area=sum(p["area"] for p in parts), compact=4 * pi * poly.area / poly.length**2,
            flat=main["flat"], historic=not b.get("modern") and abs(poly.centroid.x) < 500 and abs(poly.centroid.y) < 500,
            use=edit.get("use", use), use_source="misurato" if source in ("gov-italy-calabria", "osm") else "stimato",
            floors=floors)
        if "era" in edit:
            home.update(era=edit["era"], era_source="stimato")
        elif year:
            home.update(era=8 + bisect_right(PERIODS, year), era_source="misurato")
        elif all(p["building"]["source"] != "LiDAR" for p in parts):
            home.update(era=16, era_source="dedotto")

    locations = sections({k: h["point"] for k, h in homes.items()})
    by_section = defaultdict(list)
    for k, h in homes.items():
        section, epochs, levels = locations[k]
        h.update(section=section, counts=epochs, levels=levels)
        if h["use"] == "residential":
            by_section[section].append(h)
    for group in by_section.values():
        assign_periods(group, group[0]["counts"])
    for key, h in homes.items():
        if "era" not in h:
            # There are no building ages in the census for non-residential uses.
            dominant = 8 + int(np.argmax(h["counts"])) if sum(h["counts"]) else None
            era = dominant or (8 if h["historic"] else 12 if h["height"] > 14 else 11)
            h.update(era=era, era_source="stimato")
        for field in ("era", "use"):
            edit = edits.get(key, {})
            if field in edit:
                h[field + "_source"] = edit.get("origin", {}).get(field, "stimato")
    return homes


def profile(h, p, colours, walls, edit):
    b = p["building"]
    era, use = h["era"], h["use"]
    # OSM often describes the whole block, including wings with much lower eaves.
    floors = h["floors"]
    if floors and p["measured"] and not 2.3 <= p["height"] / floors <= 5.2:
        floors = None
    levels = floors or floor_count(p["height"], era, use, h["levels"])
    palette = PALETTES[era - 8]
    if use in ("industrial", "agricultural"):
        palette = ("#d5d3c9", "#bcbab2", "#cfcfc9")
    # Minor variation within the period palette, shared by all parts of one façade.
    x, z = p["point"]
    paint = palette[(round(x) + 3 * round(z)) % len(palette)]
    wall_origin = "stimato"
    if b.get("wall"):
        sample = walls.get(b["id"])
        if sample is None:
            wall_origin = "dedotto"  # same façade, another part
        elif sample["luce"] != "ombra":
            wall_origin = "misurato"
    roof = colours.get(b["id"])
    cover, sheet = roof or (("#aaa49b", True) if p["flat"] or use == "industrial" else
                             ("#927c6a" if era <= 10 else "#ab8975", False))
    origin = dict(section="dedotto", era=h["era_source"], use=h["use_source"],
                  floors="misurato" if floors else "dedotto" if p["measured"] else "stimato",
                  wall=wall_origin, cover="misurato" if roof else "stimato",
                  sheet="dedotto" if roof else "stimato")
    result = dict(section=h["section"], era=era, use=use, floors=levels, wall=b.get("wall", paint),
                  cover=cover, sheet=sheet, origin=origin)
    for field in ("floors", "wall", "cover", "sheet"):
        if field in edit:
            result[field] = edit[field]
            origin[field] = edit.get("origin", {}).get(field, "stimato")
    return result


def validate(edits, groups):
    for key, edit in edits.items():
        if key not in groups or not isinstance(edit.get("note"), str) or not edit["note"].strip():
            raise ValueError(f"Sagoma o fonte mancante per {key}")
        if (set(edit) - {"era", "use", "floors", "wall", "cover", "sheet", "origin", "note"}
                or type(edit.get("era", 8)) is not int or edit.get("era", 8) not in range(8, 17)
                or edit.get("use", "other") not in USES
                or type(edit.get("floors", 1)) is not int or edit.get("floors", 1) < 1
                or type(edit.get("sheet", False)) is not bool
                or any(not re.fullmatch("#[0-9a-f]{6}", str(edit[k])) for k in ("wall", "cover") if k in edit)
                or any(k not in edit or k in ("note", "origin") or v not in {"misurato", "dedotto", "stimato"}
                       for k, v in edit.get("origin", {}).items())):
            raise ValueError(f"Correzione non valida per {key}")


def generate(houses, colours, edits):
    walls = json.loads(WALLS.read_text())
    groups, facades = defaultdict(list), defaultdict(list)
    for b in houses:
        key = b["id"].split(":")[0]
        poly = Polygon(b["ring"], b.get("holes"))
        p = dict(building=b, polygon=poly, area=poly.area, height=eaves(b, poly),
                 flat=b.get("flat", False) or bool(b.get("roof")) and all(a == c == 0 for a, c, _ in b["roof"]))
        groups[key].append(p)
        facades[key, b.get("look")].append(p)
    validate(edits, groups)
    homes = describe(groups, edits)
    for (key, _), parts in facades.items():
        main = max(parts, key=lambda p: p["area"])
        for p in parts:
            p.update(point=main["polygon"].centroid.coords[0], height=main["height"],
                     measured=main["building"]["source"] == "LiDAR")
            b = p["building"]
            b.pop("profile", None)
            b["profile"] = profile(homes[key], p, colours, walls, edits.get(key, {}))
    print(len(groups), "sagome,", len(facades), "facciate,", len({h["section"] for h in homes.values()}), "sezioni")
    print("Epoca", Counter(h["era_source"] for h in homes.values()), "uso", Counter(h["use_source"] for h in homes.values()))
    print("Tetti", Counter(b["profile"]["origin"]["cover"] for b in houses))


def main():
    files = {name: json.loads((DATA / f"{name}.json").read_text()) for name in FILES}
    letture(files)
    houses = [b for f in files.values() for b in (f if isinstance(f, list) else f["buildings"])]
    edits = json.loads((ROOT / "scripts/profili_correzioni.json").read_text())
    generate(houses, covers(houses), edits)
    tinte(files, edits)
    for name, data in files.items():
        (DATA / f"{name}.json").write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
