# /// script
# requires-python = ">=3.11"
# dependencies = ["pyproj>=3.7,<4", "shapely>=2.1,<3", "pillow>=11", "numpy>=2", "scipy>=1.14", "rasterio>=1.4",
#                 "certifi>=2025.1", "duckdb>=1.2"]
# ///
"""Prepare ground materials, waterways, roads, vegetation and crossings."""
from pathlib import Path
import json
import re
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import shapely
from pyproj import Transformer
from scipy import ndimage as ndi
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import canopy

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/osm"
DATA = ROOT / "public/data"
QUERY = """[out:json][timeout:60][bbox:39.267,16.229,39.316,16.293];
(way[highway];way[waterway];way[landuse];way[natural~"^(water|wood|scrub|grassland)$"];
way[leisure~"^(park|garden|pitch)$"];way[railway=rail];way[place=square];);
out geom;"""
STRIP_QUERY = '[out:json][timeout:60];way[waterway=river](39.32,16.18,39.39,16.34);out geom;'
RAIL = '[out:json][timeout:60];way["railway"](39.28,16.245,39.30,16.27);out geom;'
project = Transformer.from_crs(4326, 32633, always_xy=True)
rng = np.random.default_rng(87036)
# West, north, east, south of the two detailed ground textures: `oldTownTile` and `corsoTile` in src/areas.ts.
OLD, NEW, VALLEY = (-750, -750, 750, 750), (-990, -1740, 240, -450), (-6000, -10500, 6000, 6000)
VALLEY_SCALE = 2048 / 12000  # pixels per metre
# `uv run --script scripts/streets.py --valle` draws again only this strip of the valley, north of the first map, and
# fades it into the rest over OVERLAP metres.
STRIP, OVERLAP = (-6000, -10500, 6000, -5250), 750
GRID = (-990, -1740, 349, 499)  # west, north, columns and rows of terrain.bin, 5 m apart
CORSO = {47043785, 120667285, 169611572, 169611573, 169611574}
# Tree-lined avenues traced by eye on the 2025 aerial view: path, spacing in metres.
AVENUES = [([(-617, -1368), (-607, -1240), (-594, -1130), (-581, -1015)], 6.6),
           ([(-601, -1240), (-590, -1130), (-578, -1050)], 8.5)]
CLEARED = [(-189, -484, 6)]  # x, z, radius: no generated trees in front of the Carmine church
SS = 2  # supersampling of the vector layer (roads, footprints, squares)


def download(name, query):
    path = CACHE / name
    if not path.is_file():
        CACHE.mkdir(parents=True, exist_ok=True)
        subprocess.run([
            "curl", "--fail", "--retry", "2", "-sSG", "https://overpass-api.de/api/interpreter",
            "-H", "User-Agent: CosenzaInVolo/0.1 (local non-commercial research; static map extract)",
            "--data-urlencode", f"data={query}", "-o", str(path.with_suffix(".tmp")),
        ], check=True)
        json.loads(path.with_suffix(".tmp").read_text())["elements"]
        path.with_suffix(".tmp").replace(path)
    osm = json.loads(path.read_text())
    print(name, osm["osm3s"]["timestamp_osm_base"], len(osm["elements"]), "ways")
    return osm["elements"]


def local(p):
    x, y = project.transform(p["lon"], p["lat"])
    return round(x - 608550, 1), round(4349660 - y, 1)


def square(radius):
    return box(-radius, -radius, radius, radius)


NEAR = unary_union([square(860), box(NEW[0] - 110, NEW[1] - 110, NEW[2] + 110, NEW[3])])
SHEETS = unary_union([box(*OLD), box(*NEW)])  # the area of the two detailed ground textures
# Beyond the intermediate sheet of scripts/collegamento.py there is only the valley: the measured ground gives way
# to the procedural one over FADE metres there, and nowhere else (the sheets overlap with a feathered edge).
LINK = box(-3420, -3120, 750, 750)
FADE = 120


def clipped(points, area, tolerance=0.25):
    geom = LineString(points).intersection(area)
    for part in getattr(geom, "geoms", [geom]):
        if not part.is_empty and part.length >= 0.1:
            yield [(round(x, 1), round(z, 1)) for x, z in part.simplify(tolerance).coords]


WIDTHS = dict(primary=9, secondary=8, tertiary=7.6, residential=5.1, pedestrian=4,
              footway=1.9, service=3.7, path=1.4, steps=2, cycleway=2, track=2.8,
              trunk=10, living_street=4.5, rail=3.8, narrow_gauge=3.1)
# The single "residential" polygon of OSM covers half of the map, hills included: the built-up
# ground comes from the footprints instead, so it is only a weak hint here.
LAND = {"residential", "commercial", "industrial", "meadow", "forest", "wood", "park",
        "recreation_ground", "garden", "grass", "scrub", "farmland", "orchard", "pitch",
        "square", "water", "cemetery", "brownfield", "construction", "retail"}
URBAN = {"commercial", "industrial", "brownfield", "construction", "retail"}


def hex_rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


PALETTE = {k: hex_rgb(v) for k, v in dict(
    urban="#aaa18d", yard="#9f9683", paved="#cdbfa6",
    wood="#4a5c36", wood_dark="#37492c", wood_light="#667640", olive_crown="#76804f",
    scrub="#6f7a47", scrub_dry="#868452",
    grass="#7b8d4c", grass_lush="#6a8745", dry="#a89a62", straw="#bba977",
    bare="#a98f64", clay="#b89d72", marl="#a0957f",
    olive="#8a8a5c", garden="#7a9650", soil="#9c8662",
    bed="#5d6355", gravel="#a79e8a", gravel_dark="#867f6e", weeds="#7f8a50").items()}


def extract(ways):
    roads, areas, rivers = [], [], []
    for way in ways:
        t = way["tags"]
        if t.get("tunnel", "no") != "no" or t.get("covered") == "yes":
            continue
        p = [local(n) for n in way["geometry"]]
        name = t.get("name", "")
        if t.get("waterway") == "river" and name in ("Busento", "Crati"):
            for path in clipped(p, square(2150), 0.1):
                rivers.append(dict(name=name, p=path, w=15 if name == "Busento" else 19))
        kind = t.get("highway") or t.get("railway")
        if p[0] == p[-1] and len(p) > 3:
            category = next((t[k] for k in ("place", "leisure", "landuse", "natural")
                             if t.get(k) in LAND), None)
            if t.get("area") == "yes" and kind in ("pedestrian", "footway"):
                category = "corso" if way["id"] in CORSO else "square"
            if category:
                areas.append((category, p))
                continue
        if not kind or kind in ("construction", "proposed", "platform", "abandoned", "raceway"):
            continue
        width = WIDTHS.get(kind, 5)
        if way["id"] == 36913600:
            width = 12.5
        elif way["id"] == 460762026:
            width = 9
        elif name == "Via Isonzo":  # measured on a photo of May 2026, between the parked cars
            width = 9.2
            p = [(x + .33, z + .94) for x, z in p]
        elif kind == "residential" and "Telesio" in name:
            width = 5.8
            kind = "pedestrian"
        elif "width" in t:
            try:
                width = max(1.0, min(18, float(t["width"].strip(" m"))))
            except ValueError:
                pass
        for path in clipped(p, square(2250)):
            roads.append(dict(p=path, w=width, kind=kind, id=way["id"],
                              bridge=t.get("bridge", "no") != "no", name=name))
    assert {r["name"] for r in rivers} == {"Busento", "Crati"}
    assert any(r["id"] == 112628063 for r in roads)
    return roads, areas, rivers


# Water and bridges measured on the 1 m LiDAR of scripts/lidar.py: water levels, weirs, banks, deck heights.
# `uv run --script scripts/streets.py --acqua` rewrites only "rivers" and "bridges" of network.json.
LIDAR_WINDOW = (-3600, -3300, 1900, 950)  # west, north, east, south of the grids kept in memory
SEAM = 950
CITY = ((-3420, -3120, 750, 750), (420, -1380, 1680, 720))  # linkTile and eastTile in src/areas.ts
CONFLUENCE = (30.3, -343.6)
LIP = 1.2  # m upstream of the confluence node: crest of the weir below which both rivers join
UPSTREAM = 480  # x, m
OFFSETS = np.arange(-70, 70.01, .5)  # across the river, m; positive to the left of the flow in (x, z)
STEP = 4  # m between the vertices of the measured rivers


def lidar_grids(window=None):
    """Heights at 1 m on LIDAR_WINDOW, or on the `window` that replaces it for `height_at`."""
    global LIDAR_WINDOW
    import lidar
    LIDAR_WINDOW = window or LIDAR_WINDOW
    x0, z0, x1, z1 = LIDAR_WINDOW
    # GDAL approximates the projection over each window: the east is read apart to leave the centre as it was measured.
    windows = [(x0, z0, SEAM, z1), (SEAM + 1, z0, x1, z1)] if x1 > SEAM else [LIDAR_WINDOW]
    return {kind: np.hstack([lidar.grid(kind, w, 1) for w in windows]) for kind in ("dtm", "last")}


def height_at(grid, x, z):
    """Bilinear height at local coordinates."""
    u = np.clip(np.asarray(x, float) - LIDAR_WINDOW[0], 0, grid.shape[1] - 1.001)
    v = np.clip(np.asarray(z, float) - LIDAR_WINDOW[1], 0, grid.shape[0] - 1.001)
    j, i = u.astype(int), v.astype(int)
    fu, fv = u - j, v - i
    return (grid[i, j] * (1 - fu) * (1 - fv) + grid[i, j + 1] * fu * (1 - fv)
            + grid[i + 1, j] * (1 - fu) * fv + grid[i + 1, j + 1] * fu * fv)


def running(a, size, how=np.mean):
    r = size // 2
    return np.array([how(a[max(0, i - r):i + r + 1]) for i in range(len(a))])


def decreasing(values):
    """Closest non-increasing sequence in the least-squares sense (pool adjacent violators)."""
    blocks = []
    for v in values:
        blocks.append([v, 1])
        while len(blocks) > 1 and blocks[-2][0] / blocks[-2][1] < blocks[-1][0] / blocks[-1][1]:
            total, count = blocks.pop()
            blocks[-1][0] += total
            blocks[-1][1] += count
    return np.concatenate([np.full(count, total / count) for total, count in blocks])


def resample(points, step):
    """Arc length of the vertices, then arc length and positions of the points every `step` metres."""
    pts = np.asarray(points, float)
    arc = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    s = np.arange(0, arc[-1] + 1e-9, step)
    return arc, s, np.c_[np.interp(s, arc, pts[:, 0]), np.interp(s, arc, pts[:, 1])]


def frame_along(xy):
    """Unit tangent and left normal of a polyline sampled finely, with the kinks of the OSM vertices smoothed."""
    soft = np.c_[running(xy[:, 0], 17), running(xy[:, 1], 17)]
    tangent = np.gradient(soft, axis=0)
    tangent /= np.hypot(*tangent.T)[:, None]
    return tangent, np.c_[-tangent[:, 1], tangent[:, 0]]


def cross_sections(grid, xy, normal):
    return height_at(grid, xy[:, :1] + normal[:, :1] * OFFSETS, xy[:, 1:] + normal[:, 1:] * OFFSETS)


def floor_edges(row, level, reach=14, rise=.5):
    """Offsets of the two sides of the contiguous floor that stays within `rise` of `level` around the lowest point near the axis."""
    k0, r = len(row) // 2, int(reach / .5)
    j = k0 - r + int(np.argmin(running(row[k0 - r:k0 + r + 1], 5)))
    ok = row <= level + rise
    edges = []
    for direction in (-1, 1):
        edge, gap, i = j, 0, j
        while 0 < i < len(row) - 1 and gap <= 3:
            i += direction
            if ok[i]:
                edge, gap = i, 0
            else:
                gap += 1
        edges.append(OFFSETS[edge])
    return edges


def in_city(xy, margin):
    return np.any([(x0 - margin <= xy[:, 0]) & (xy[:, 0] <= x1 + margin) & (z0 - margin <= xy[:, 1]) & (xy[:, 1] <= z1 + margin)
                   for x0, z0, x1, z1 in CITY], axis=0)


def find_weirs(level, skip, shortest=.4):
    """Steps of the water profile as (station, drop): a fall of `shortest` m or more within 10 m, outside `skip`."""
    n = len(level)
    fall = np.zeros(n)
    for i in range(10, n - 10):
        fall[i] = level[i - 10:i - 3].mean() - level[i + 4:i + 11].mean()
    steps, i = [], 0
    while i < n:
        if fall[i] >= .3 and not skip(i):
            j = i
            while j < n and fall[j] >= .3:
                j += 1
            k = i + int(np.argmax(fall[i:j]))
            lip = k - 6 + int(np.argmin(np.diff(level[k - 6:k + 7])))
            drop = level[max(0, lip - 12):max(1, lip - 3)].mean() - level[lip + 4:lip + 13].mean()
            if drop >= shortest:
                steps.append((lip, drop))
            i = j + 8
        else:
            i += 1
    return steps


def water_levels(low, weirs):
    """Non-increasing profile: sloping segments between the lips, which are given as station indices."""
    n = len(low)
    cuts = [0] + [lip + 1 for lip, _ in weirs] + [n]
    out = np.empty(n)
    for a, b in zip(cuts[:-1], cuts[1:]):
        if b <= a:
            continue
        keep = np.ones(b - a, bool)
        for lip, _ in weirs:
            keep[max(0, lip - 5 - a):max(0, lip + 6 - a)] = False
        idx = np.arange(b - a)
        if keep.sum() < 3:
            keep[:] = True
        fit = decreasing(running(low[a:b][keep], 9, np.median))
        smooth_fit = np.minimum.accumulate(running(fit, 21))
        out[a:b] = np.interp(idx, idx[keep], smooth_fit)
    return out


def bank_wall(profile, level):
    """The first wall on one side, from heights every 0.5 m outward from the axis: (distance of its face, height of its top)
    or None. A wall is a rise of at least 1 m on a slope of 29 degrees or more that reaches 1.8 m above the water,
    with a slope of 37 degrees or more somewhere along it."""
    steep = (profile[4:] - profile[:-4]) / 2.0
    k = 4
    while k < len(steep) - 14:
        if steep[k] < .55:
            k += 1
            continue
        end = k
        while end + 1 < len(steep) - 14 and steep[end + 1] >= .55:
            end += 1
        foot, top = profile[k], np.percentile(profile[end + 4:end + 14], 60)
        if steep[k:end + 1].max() >= .75 and top - foot >= 1 and top - level >= 1.8:
            face = k + int(np.argmax(profile[k:] >= (foot + top) / 2))
            return round(float(face * .5), 1), round(float(top), 2)
        k = end + 1
    return None


def clean_runs(valid, shortest):
    """Drops the runs of True shorter than `shortest` stations."""
    out, i = valid.copy(), 0
    while i < len(valid):
        if valid[i]:
            j = i
            while j < len(valid) and valid[j]:
                j += 1
            if j - i < shortest:
                out[i:j] = False
            i = j
        else:
            i += 1
    return out


def measure_river(river, grids):
    """The river that reaches the confluence, with the axis moved onto the LiDAR floor, a water level at every vertex,
    the weirs, and the walls on the banks. Vertices outside the central tiles keep the OSM geometry and have no level."""
    w, dtm = river["w"], grids["dtm"]
    pts = np.array(river["p"], float)
    node = next(i for i, p in enumerate(pts) if np.hypot(p[0] - CONFLUENCE[0], p[1] - CONFLUENCE[1]) < .3)
    arc, s, xy = resample(pts, 1)
    s_node = arc[node]
    inside = np.flatnonzero(in_city(xy, 60))
    a, b = inside[0], inside[-1] + 1
    tangent, normal = frame_along(xy)
    xy, normal, s = xy[a:b], normal[a:b], s[a:b]
    near = np.abs(OFFSETS) <= w / 2 + 1
    # First pass: where is the floor of the channel compared with the OSM axis?
    sections = cross_sections(dtm, xy, normal)
    level = running(np.percentile(sections[:, near], 15, axis=1), 9, np.median)
    edges = np.array([floor_edges(row, lv) for row, lv in zip(sections, level)])
    centre = running(edges.mean(axis=1), 41, np.median)
    width = running(edges[:, 1] - edges[:, 0], 41, np.median)
    margin = np.clip((width - w) / 3, 3, 10)
    shift = running(centre - np.clip(centre, -margin, margin), 31)
    ends = np.minimum(s - s[0], s[-1] - s)
    shift = np.clip(shift * smooth(np.abs(s_node - s), 0, 30) * smooth(ends, 0, 40), -14, 14)
    xy = xy + normal * shift[:, None]
    tangent, normal = frame_along(xy)
    # Second pass on the corrected axis: water level and weirs.
    sections = cross_sections(dtm, xy, normal)
    low = running(np.percentile(sections[:, np.abs(OFFSETS) <= w / 2], 15, axis=1), 5, np.median)
    lip = int(np.argmin(np.abs(s - (s_node - LIP))))
    weirs = sorted(find_weirs(low, lambda i: abs(i - lip) < 18) + [(lip, 0)])
    levels = water_levels(low, weirs)
    # Walls and the floor between them.
    k0 = len(OFFSETS) // 2
    wall = {side: [bank_wall(row[k0:] if side > 0 else row[k0::-1], lv) for row, lv in zip(sections, levels)] for side in (-1, 1)}
    foot = {side: np.array([c[0] if c else np.nan for c in wall[side]]) for side in wall}
    for distance in foot.values():
        # Upstream of the old town the walls stand 11-16 m from the axis: beyond them there is the railway embankment.
        distance[(xy[:, 0] > UPSTREAM) & (distance > 20)] = np.nan
    for side in wall:
        solid = running(np.isfinite(foot[side]).astype(float), 5) >= .6
        solid = clean_runs(solid, 10)
        top = np.array([c[1] if c else np.nan for c in wall[side]])
        foot[side] = np.where(solid, running(np.nan_to_num(foot[side], nan=0), 5, np.median), np.nan)
        wall[side] = [(f, round(float(np.nanmedian(top[max(0, i - 2):i + 3])), 2)) if np.isfinite(f) else None for i, f in enumerate(foot[side])]
    reach = np.nanmin(np.c_[foot[-1], foot[1], np.full(len(s), 99.)], axis=1)
    cap = np.clip(np.minimum(w / 2 + 2, reach - .8), 3, None)
    return dict(arc=arc, s=s, xy=xy, levels=levels, weirs=weirs, wall=wall, cap=cap, node=s_node, first=a, last=b,
                pts=pts, shift=shift, low=low)


def river_record(river, m):
    """The measured river as the JSON record of the game: `p` and `y` per vertex (`y` is null outside the central tiles),
    `h` the widest half-width the channel allows, `l` and `r` the walls as [distance of the face, top height] or null
    (left and right of the flow in the x, z plane), and `weirs` as [metres upstream of the confluence, drop]."""
    s, xy, levels, node, lips = m["s"], m["xy"], m["levels"], m["node"], [lip for lip, _ in m["weirs"]]
    special = [node] + [s[lip] for lip in lips] + [s[lip] + .6 for lip in lips]
    regular = [v for v in s[0] + np.arange(0, s[-1] - s[0], STEP) if min(abs(v - u) for u in special) > 1]
    stations = np.array(sorted([*regular, *special, s[-1]]))
    stations = stations[(stations >= s[0]) & (stations <= s[-1] + 1)]

    def level(v):
        i = int(np.clip(np.floor(v - s[0]), 0, len(s) - 2))
        t = float(np.clip(v - s[i], 0, 1))
        return levels[i] if i in lips and t < .5 else levels[i + 1] if i in lips else levels[i] * (1 - t) + levels[i + 1] * t

    y = np.minimum.accumulate([level(v) for v in stations])
    index = np.clip(np.rint(stations - s[0]).astype(int), 0, len(s) - 1)
    x = np.interp(stations, s, xy[:, 0]), np.interp(stations, s, xy[:, 1])
    at_node = int(np.argmin(np.abs(stations - node)))
    p = [[round(float(a), 1), round(float(b), 1)] for a, b in zip(*x)]
    p[at_node] = list(CONFLUENCE)
    pts, arc = m["pts"], m["arc"]
    before = [[round(float(a), 1), round(float(b), 1)] for (a, b), v in zip(pts, arc) if v < s[0] - 1]
    after = [[round(float(a), 1), round(float(b), 1)] for (a, b), v in zip(pts, arc) if v > stations[-1] + 1]
    n0, n1 = len(before), len(after)
    nones = lambda n: [None] * n
    wall = lambda side: [list(m["wall"][side][i]) if m["wall"][side][i] else None for i in index]
    out = dict(name=river["name"], p=before + p + after, w=river["w"],
               y=nones(n0) + [round(float(v), 2) for v in y] + nones(n1),
               h=nones(n0) + [round(float(m["cap"][i]), 1) for i in index] + nones(n1),
               l=nones(n0) + wall(-1) + nones(n1), r=nones(n0) + wall(1) + nones(n1))
    out["node"] = n0 + at_node
    return out


# Under these bridges the survey mixes deck, walls and streets: the walls of the river go straight on between the two sides.
WALLS_UNDER_BRIDGES = [(126.5, -141.5, 20, "l"), (128.6, -129.7, 5, "r")]  # Ponte dei Pignatari: centre, reach and bank


def straight_walls(record):
    """Rewrites the walls of a measured river under the bridges from those just outside, in proportion to the distance."""
    p = np.array(record["p"])
    arcs = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    for x, z, reach, side in WALLS_UNDER_BRIDGES:
        inside = np.flatnonzero(np.hypot(p[:, 0] - x, p[:, 1] - z) < reach)
        if not len(inside):
            continue
        a, b = inside[0] - 1, inside[-1] + 1
        for i in inside:
            t = (arcs[i] - arcs[a]) / (arcs[b] - arcs[a])
            record[side][i] = [round(float(u + (v - u) * t), n) for u, v, n in zip(record[side][a], record[side][b], (1, 2))]
    return record


def join_river(pieces):
    """The piece through the confluence with the pieces that continue it at either end, and the indices of all of them."""
    start = next(i for i, r in enumerate(pieces) if any(np.hypot(x - CONFLUENCE[0], z - CONFLUENCE[1]) < .3 for x, z in r["p"]))
    path, used = [tuple(p) for p in pieces[start]["p"]], {start}
    grown = True
    while grown:
        grown = False
        for i, r in enumerate(pieces):
            if i in used:
                continue
            p, near = [tuple(q) for q in r["p"]], lambda a, b: np.hypot(a[0] - b[0], a[1] - b[1]) < 2.5
            if near(path[-1], p[0]):
                path += p[1:]
            elif near(path[-1], p[-1]):
                path += p[-2::-1]
            elif near(path[0], p[-1]):
                path = p[:-1] + path
            elif near(path[0], p[0]):
                path = p[:0:-1] + path
            else:
                continue
            used.add(i)
            grown = True
    return path, used


def lidar_rivers(rivers, grids):
    """`rivers` of OSM with the Busento and the Crati, joined with their continuation in collegamento.json, replaced by
    their LiDAR measurement along the whole visible scene."""
    link_file = DATA / "collegamento.json"
    link = json.loads(link_file.read_text())["network"]["rivers"] if link_file.is_file() else []
    measured, consumed = {}, set()
    for name in ("Busento", "Crati"):
        pieces = [r for r in [*rivers, *link] if r["name"] == name and r["w"] >= 15]
        path, used = join_river(pieces)
        consumed |= {id(pieces[i]) for i in used}
        river = dict(name=name, p=[list(p) for p in path], w=pieces[0]["w"])
        measured[name] = straight_walls(river_record(river, measure_river(river, grids)))
    level = measured["Crati"]["y"][measured["Crati"]["node"]]
    busento = measured["Busento"]
    for i in (busento["node"] - 1, busento["node"]):
        busento["y"][i] = level
    top = None
    for i in reversed(range(len(busento["y"]))):
        if busento["y"][i] is not None:
            top = busento["y"][i] = max(busento["y"][i], top or 0)
    for record in measured.values():
        arcs = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(record["p"]), axis=0).T))]
        node = record.pop("node")
        ys = record["y"]
        record["weirs"] = [[round(float(arcs[node] - arcs[i]), 1), round(ys[i] - ys[i + 1], 2)]
                           for i in range(len(ys) - 1) if ys[i] is not None and ys[i + 1] is not None
                           and ys[i] - ys[i + 1] > .4 and arcs[i + 1] - arcs[i] < 1]
    return [r for r in rivers if id(r) not in consumed] + [measured["Busento"], measured["Crati"]]


MEASURED_WIDTHS = {120661967: 7.1}  # OSM says 5.1, the LiDAR at 1 m shows the parapets 6.7 m apart
MAIN_BRIDGES = {36913600, 120661967, 112628063}  # Ponte Alarico, Ponte dei Pignatari, the railway bridge


def polyline_frame(P, arc, s):
    """Positions and left normals at arc lengths `s` of a polyline, extrapolating the end segments."""
    i = np.clip(np.searchsorted(arc, s, side="right") - 1, 0, len(P) - 2)
    t = (P[i + 1] - P[i]) / (arc[i + 1] - arc[i])[:, None]
    return P[i] + t * (s - arc[i])[:, None], np.c_[-t[:, 1], t[:, 0]]


def simplify(s, y, tolerance):
    """Vertices of the polyline through (s, y) that stays within `tolerance` of the samples (Douglas-Peucker)."""
    keep, stack = {0, len(s) - 1}, [(0, len(s) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        line = y[a] + (y[b] - y[a]) * (s[a + 1:b] - s[a]) / (s[b] - s[a])
        k = int(np.argmax(np.abs(y[a + 1:b] - line)))
        if abs(y[a + 1 + k] - line[k]) > tolerance:
            keep.add(a + 1 + k)
            stack += [(a, a + 1 + k), (a + 1 + k, b)]
    return sorted(keep)


def deck_trace(P, w, grids, reach, offset=None):
    """Along a bridge, every metre from `reach` before its start to `reach` after its end: arc lengths, the median last
    return and the median bare ground over five lanes of the deck, and the offset of the centre of the raised structure
    nearest to the axis (cells more than 1.2 m above the ground; NaN if there is none or it is not about as wide as the deck)."""
    arc = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    s = np.arange(-reach, arc[-1] + reach + .01, 1.0)
    xy, normal = polyline_frame(P, arc, s)
    at = lambda g, across: height_at(g, xy[:, :1] + normal[:, :1] * across, xy[:, 1:] + normal[:, 1:] * across)
    lanes = np.linspace(-1, 1, 5) * max(.6, w / 4)
    top, ground = np.median(at(grids["last"], lanes), axis=1), np.median(at(grids["dtm"], lanes), axis=1)
    across = np.arange(-(w + 4), w + 4 + .01, .5)
    solid = at(grids["last"], across) - at(grids["dtm"], across) > 1.2
    centre = np.full(len(s), np.nan)
    for k in range(len(s)):
        best, i = None, 0
        while i < len(across):
            if solid[k, i]:
                j = i
                while j + 1 < len(across) and solid[k, j + 1]:
                    j += 1
                gap = 0 if across[i] <= 0 <= across[j] else min(abs(across[i]), abs(across[j]))
                if gap <= w / 2 + 2 and .6 * w <= across[j] - across[i] <= 2.2 * w + 2 and (best is None or gap < best[0]):
                    best = (gap, (across[i] + across[j]) / 2)
                i = j + 1
            else:
                i += 1
        if best:
            centre[k] = best[1]
    return arc, s, top, ground, centre


def deck_extent(s, above):
    """Ends of the longest run of True in `above`, joining gaps of up to 3 m, or None."""
    best, start, gap = None, None, 0
    for i, flag in enumerate(above):
        if flag:
            start = i if start is None else start
            end, gap = i, 0
        elif start is not None:
            gap += 1
            if gap > 3:
                if best is None or end - start > best[1] - best[0]:
                    best = (start, end)
                start = None
    if start is not None and (best is None or end - start > best[1] - best[0]):
        best = (start, end)
    return None if best is None else (s[best[0]], s[best[1]])


def bridge_axis(bridge, grids):
    """Vertices of a bridge: those of OSM, with the axis of a main bridge moved onto the deck seen by the LiDAR and the
    ends of the long ones moved to where the deck leaves the ground (15 m at most)."""
    P, w = np.array(bridge["p"], float), bridge["w"]
    main = bridge["id"] in MAIN_BRIDGES
    if main:
        arc, s, top, ground, centre = deck_trace(P, w, grids, 0)
        if np.isfinite(centre).sum() > 5:
            known = np.isfinite(centre)
            smooth_centre = running(centre[known], 15, np.median)
            shift = np.clip(np.interp(arc, s[known], smooth_centre), -8, 8)
            _, normal = polyline_frame(P, arc, arc)
            P = P + normal * shift[:, None]
    arc, s, top, ground, centre = deck_trace(P, w, grids, 15)
    inner = (s >= 0) & (s <= arc[-1])
    extent = deck_extent(s, (top - ground > 1.2) & (np.abs(top - np.median(top[inner])) < 2.5)) if main or arc[-1] >= 30 else None
    if extent:
        lo, hi = min(0, extent[0] - .5), max(arc[-1], extent[1] + .5)
        head, tail = (P[0] - P[1]) / np.hypot(*(P[0] - P[1])), (P[-1] - P[-2]) / np.hypot(*(P[-1] - P[-2]))
        P = np.vstack([P[0] + head * max(0, -lo), P[1:-1], P[-1] + tail * max(0, hi - arc[-1])])
    return P


def bridge_deck(bridge, P, grids):
    """Bridge on the vertices `P` with `y`, the deck level as [distance from the first vertex, height] pairs."""
    rail = bridge["kind"] in ("rail", "narrow_gauge")
    main = bridge["id"] in MAIN_BRIDGES
    arc, s, top, ground, centre = deck_trace(P, bridge["w"], grids, 0)
    deck = running(top, 21 if rail else 5 if main else 9, np.median) - (.3 if rail else 0)
    if abs(deck[-1] - deck[0]) > .5 * s[-1]:
        return bridge  # trees over a small footbridge
    if not main:
        deck = np.clip(deck, deck[[0, -1]].min() - 1.2, deck[[0, -1]].max() + 1.2)  # crowns, signs and cars are not deck
    keep = simplify(s, deck, .06)
    return dict(bridge, p=[[round(float(a), 1), round(float(b), 1)] for a, b in P],
                y=[[round(float(s[k]), 1), round(float(deck[k]), 2)] for k in keep])


def lidar_bridges(bridges, grids):
    """The bridges with their LiDAR deck levels. The Calatrava bridge is later than the survey and stays as it is."""
    kept = [b for b in bridges if len(b["p"]) >= 2]
    axes = [None if "Paola" in b["name"] else bridge_axis(b, grids) for b in kept]
    # A side road that continues a main bridge starts where the main deck ends.
    for i, b in enumerate(kept):
        for j, m in enumerate(kept):
            if axes[i] is None or axes[j] is None or b["id"] in MAIN_BRIDGES or m["id"] not in MAIN_BRIDGES:
                continue
            for end in (0, -1):
                for target in (0, -1):
                    if np.hypot(*(axes[i][end] - axes[j][target])) < 15:
                        axes[i][end] = axes[j][target]
    measured = [b if P is None else bridge_deck(b, P, grids) for b, P in zip(kept, axes)]
    return [dict(b, w=MEASURED_WIDTHS.get(b["id"], b["w"])) for b in measured]


def lidar_water():
    """Replaces "rivers" and "bridges" of network.json by their LiDAR measurement; roads and trees stay as they are."""
    roads, _, rivers = extract(download("cosenza.json", QUERY) + download("rail.json", RAIL))
    grids = lidar_grids()
    path = DATA / "network.json"
    data = json.loads(path.read_text())
    data["rivers"] = lidar_rivers(rivers, grids)
    data["bridges"] = lidar_bridges(osm_bridges(roads), grids)
    path.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
    print({k: len(v) for k, v in data.items()})


def osm_bridges(roads):
    return [dict(r, p=path) for r in roads if r["bridge"] for path in clipped(r["p"], NEAR)]


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(size, cells):
    """Smooth unit-variance noise with the given number of cells across and down."""
    layer = Image.fromarray(rng.standard_normal(cells[::-1]).astype(np.float32), "F")
    out = np.asarray(layer.resize(size, Image.Resampling.BICUBIC), np.float32)
    return (out - out.mean()) / (out.std() + 1e-6)


def fbm(size, bounds, scales):
    """Sum of noise octaves; scales are (feature size in m, weight)."""
    x0, z0, x1, z1 = bounds
    total = sum(noise(size, (max(2, round((x1 - x0) / m)), max(2, round((z1 - z0) / m)))) * w for m, w in scales)
    return total / np.sqrt(sum(w * w for _, w in scales))


def mix(a, b, t):
    return a + (b - a) * t[..., None]


def draw_ground(name, bounds, scale, roads, areas, rivers, footprints, under=None, measured=None):
    """Paint one ground texture at `scale` pixels per metre. `under` is a finished neighbour to fade into.

    With a LiDAR survey (`measured`) the vegetation and the relief come from the survey: the fields are those of the
    older procedural method inside the first tens of metres from the edge of the detailed sheets, so that
    the valley texture still matches there.
    """
    close = scale > 1
    x0, z0, x1, z1 = bounds
    n = (round((x1 - x0) * scale), round((z1 - z0) * scale))
    shape = n[::-1]
    big = (n[0] * SS, n[1] * SS)

    def xy(path, k=1):
        return [(round((x - x0) * scale * k), round((z - z0) * scale * k)) for x, z in path]

    def inside(p, margin):
        return x0 - margin < p[0] < x1 + margin and z0 - margin < p[1] < z1 + margin

    def paint(size, k=1):
        im = Image.new("L", size, 0)
        return im, ImageDraw.Draw(im)

    def stroke(draw, path, color, width, k=1):
        draw.line(xy(path, k), fill=color, width=max(1, round(width * scale * k)), joint="curve")

    def blur(im, meters):
        return np.asarray(im.filter(ImageFilter.GaussianBlur(max(0.5, meters * scale))), np.float32) / 255

    # Terrain slope and aspect from the same DEM the game uses.
    if close:
        dem = np.fromfile(DATA / "terrain.bin", "<i2").reshape(GRID[3], GRID[2]) / 10
        col, row = (x0 - GRID[0]) // 5, (z0 - GRID[1]) // 5
        dem = dem[row:row + (z1 - z0) // 5 + 1, col:col + (x1 - x0) // 5 + 1]
    else:
        dem = np.fromfile(DATA / "valley.bin", "<i2").reshape((VALLEY[3] - VALLEY[1]) // 30 + 1, -1) / 10
        dem = dem[(z0 - VALLEY[1]) // 30:(z1 - VALLEY[1]) // 30 + 1]
    height = np.asarray(Image.fromarray(dem.astype(np.float32), "F").resize(
        n, Image.Resampling.BICUBIC), np.float32)
    gz, gx = np.gradient(height, 1 / scale)
    steep = np.degrees(np.arctan(np.hypot(gx, gz)))
    south = np.clip(-gz / (np.hypot(gx, gz) + 1e-3), -1, 1) * smooth(steep, 2, 8)

    # Masks from OSM areas, footprints and water.
    classes = {}
    for category, p in areas:
        if category not in classes:
            classes[category] = paint(n)
        classes[category][1].polygon(xy(p), fill=255)
    cover = lambda *names: np.maximum.reduce(
        [np.asarray(classes[c][0], np.float32) / 255 for c in names if c in classes]
        + [np.zeros(shape, np.float32)])

    houses, hdraw = paint(n)
    for ring in footprints:
        if inside(ring[0], 150):
            hdraw.polygon(xy(ring), fill=255)
    density = blur(houses, 13 if close else 40)
    near_houses = blur(houses, 4 if close else 12)

    channel, cdraw = paint(n)
    flood, fdraw = paint(n)
    for r in rivers:
        stroke(cdraw, r["p"], 255, r["w"])
        stroke(fdraw, r["p"], 255, r["w"] + 30)
    water = blur(channel, 1.2)
    shore = blur(channel, 9 if close else 30)
    bank = np.clip(blur(flood, 5 if close else 16) * 1.2, 0, 1)

    paved, pdraw = paint(n)
    road_mask, rdraw = paint(n)
    for r in roads:
        stroke(rdraw, r["p"], 255, r["w"] + 3.2)
    for category, p in areas:
        if category in ("square", "corso"):
            pdraw.polygon(xy(p), fill=255)
    squares = np.asarray(paved, np.float32) / 255

    # Vegetation fields.
    n_big = fbm(n, bounds, [(260, 1), (90, .7)] if close else [(2400, 1), (800, .8)])
    n_mid = fbm(n, bounds, [(45, 1), (14, .6)] if close else [(500, 1), (170, .7)])
    n_fine = fbm(n, bounds, [(6, 1), (2.2, .7)] if close else [(60, 1), (24, .8)])
    n_tiny = fbm(n, bounds, [(1.3, 1), (.55, .7)] if close else [(24, 1), (12, .8)])
    urban = np.clip(smooth(density, .1, .5) + smooth(near_houses, .08, .45) * .4
                    + cover(*URBAN) + squares, 0, 1)
    if bounds == NEW:
        # In the modern blocks the strips between road and houses are pavements, not lawns.
        streets, sdraw = paint(n)
        for r in roads:
            stroke(sdraw, r["p"], 255, r["w"] + 13)
        built = smooth(blur(houses, 45), .16, .3) * (1 - cover("park", "garden"))
        urban = np.maximum(urban, blur(streets, 1.5) * built)
    lid = canopy.fields(measured, bounds, n, scale) if measured is not None and close else None
    if lid is not None:
        # Distance from the edge of the intermediate sheet, measured on a canvas that extends past the texture.
        pad = round(FADE * scale) + 2
        sheets = Image.new("L", (n[0] + 2 * pad, n[1] + 2 * pad), 0)
        ImageDraw.Draw(sheets).polygon([(u + pad, v + pad) for u, v in xy(list(LINK.exterior.coords))], fill=255)
        edge = ndi.distance_transform_edt(np.asarray(sheets) > 0)[pad:-pad, pad:-pad] / scale
        reach = smooth(edge, 0, FADE).astype(np.float32)
        blend = lambda a, b: a + (b - a) * reach
    slope = steep + 3.2 * n_mid
    wet = np.clip(shore * 1.3, 0, 1) * smooth(-slope, -9, -3)
    wood = (smooth(slope, 10 if close else 6, 23 if close else 15) * .95 + .3 * n_big + .12 * n_mid + cover("wood", "forest")
            + .75 * cover("scrub") + .35 * cover("park") + .15 * cover("garden"))
    wood = np.clip(wood, 0, 1) * (1 - smooth(density, .03, .3) * .85) * (1 - urban)
    wood *= 1 - .8 * wet * (1 - smooth(shore, .6, .95))
    elevation = smooth(height, 250, 340)
    dry = smooth(.55 * south + .5 * elevation + .38 * n_big + .16 * n_mid + .2, .45 if close else .3, .95 if close else .8) * (1 - wet)
    dry *= 1 - .6 * cover("garden", "park", "pitch")
    bare = smooth(slope, 13 if close else 7, 26 if close else 16) * smooth(n_mid + .5 * n_big + .6 * south, .6 if close else .15, 1.5 if close else 1.1) * (1 - wood)
    grove = smooth(n_big - .15 * n_mid, .35, .95) * smooth(slope, 3, 8) * (1 - smooth(slope, 18, 26))
    grove = np.maximum(grove * (1 - wood) * (1 - urban), cover("orchard"))
    garden = smooth(density, .03, .14) * (1 - smooth(density, .3, .55)) * (1 - wood * .6)
    terrace = smooth(slope, 7, 14) * (1 - wood) * np.maximum(garden, grove) * (1 - bare)
    legacy = dict(wood=wood, grove=grove, garden=garden, urban=urban, bare=bare, slope=slope)  # what `plant` sees
    if lid is not None:
        crown_m = lid["crown"]
        slope = blend(slope, lid["slope"] + 3.2 * n_mid)
        wood = blend(wood, crown_m)
        urban = blend(urban, urban * (1 - crown_m))
        bare = blend(bare, smooth(slope, 13, 26) * smooth(n_mid + .5 * n_big + .6 * south, .6, 1.5) * (1 - wood))
        grove = blend(grove, smooth(lid["olive"], .04, .3) * (1 - crown_m))
        garden = blend(garden, smooth(density, .03, .14) * (1 - smooth(density, .3, .55)) * (1 - wood * .6))
        terrace = smooth(slope, 7, 14) * (1 - wood) * np.maximum(garden, grove) * (1 - bare)

    P = PALETTE
    shade = n_fine * .6 + n_tiny * .4
    col = mix(P["grass"], P["grass_lush"],
              smooth(n_mid - .4 * dry, -.2, .9) * (1 - dry))
    col = mix(col, P["dry"], dry)
    col = mix(col, P["straw"], dry * smooth(n_fine, .3, 1.2) * .7)
    flat = smooth(-slope, -6, -2.5) * (1 - wood) * (1 - urban) * (1 - wet * .7)
    plots = fbm(n, bounds, [(130, 1)] if close else [(900, 1)])
    plot = (np.floor(plots * 1.7).astype(int) % 3)[..., None]
    field = np.where(plot == 0, P["grass_lush"], np.where(plot == 1, P["straw"], P["soil"]))
    col = col + (field - col) * (flat * .5 * (1 - garden))[..., None]
    col = mix(col, P["olive"], grove * .75)
    col = mix(col, P["garden"], garden * .7 * (1 - dry * .5))
    col = mix(col, P["soil"], garden * smooth(n_fine, .5, 1.5) * .55)
    col = mix(col, P["bare"], bare * .85)
    col = mix(col, P["clay"], bare * smooth(n_fine, .2, 1.4) * .6)
    col = mix(col, P["marl"], bare * smooth(-n_fine, .5, 1.5) * .5)
    col = mix(col, mix(P["scrub"], P["scrub_dry"],
                       smooth(n_mid + .4 * dry * 3, .0, 1.2)), smooth(wood, .15, .45))
    crown = smooth(wood, .45, .9)
    leaf = mix(P["wood"], P["wood_dark"],
                 smooth(-n_fine, -.4, 1.2))
    leaf = mix(leaf, P["wood_light"], smooth(n_tiny + .5 * n_fine, .6, 1.8) * .8)
    if lid is not None:
        # Measured crowns: the species tints the crown and its height sets the brightness.
        crown = blend(crown, lid["crown"])
        for layer, tint in (("olive_crown", "olive_crown"), ("shrub_crown", "scrub"), ("fresh_crown", "wood_light"),
                            ("dark_crown", "wood_dark")):
            leaf = mix(leaf, P[tint], lid[layer] * reach * .85)
        leaf = leaf * (1 + .36 * (lid["relief"] * reach)[..., None])
        col = mix(col, P["scrub"], lid["low"] * reach * .5)
    col = mix(col, leaf, crown)
    # Terraces follow the contour lines (measured risers, or contours of the coarse grid); risers are darker than the flats.
    phase = (height / 2.6 + .35 * n_mid) % 1
    riser = (1 - smooth(np.abs(phase - .5) * 2, .0, .1)) * terrace
    if lid is not None:
        riser = blend(riser, lid["riser"] * (1 - lid["crown"]))
        terrace = terrace * (1 - reach)
        col = mix(col, P["soil"], riser * reach * .3)
        col *= 1 - .13 * (lid["hollow"] * reach * (1 - urban))[..., None]
    darkness = .2 + (.14 * reach if lid is not None else 0)
    col = col * (1 - (darkness * riser)[..., None]) * (1 + .05 * terrace[..., None] * (phase[..., None] - .5))
    col *= 1 + shade[..., None] * np.array([.12, .105, .09], np.float32) * (1 - .4 * crown[..., None])
    # Built-up ground: courtyards and lanes between houses.
    yard = mix(P["urban"], P["yard"],
               smooth(n_fine, -.5, 1.2))
    yard = mix(yard, P["paved"], squares)
    col = mix(col, yard, np.clip(urban, 0, 1))
    # Rivers: dark bed, pale pebbles, then a flood plain with weeds and dry grass.
    pebbles = smooth(shore + .22 * n_mid + .1 * n_fine, .3, .5)
    gravel = mix(P["gravel"], P["gravel_dark"],
                 smooth(n_fine, -.5, 1.2))
    col = mix(col, gravel, pebbles * smooth(bank, .1, .5) * .92 * (1 - squares) * (1 - urban * .5))
    col = mix(col, P["weeds"],
              smooth(bank + .3 * n_mid, .55, .9) * (1 - pebbles) * .45 * (1 - urban * .6))
    inner = blur(channel, 2.6 if close else 9)
    col = mix(col, mix(P["gravel_dark"], P["bed"], smooth(inner, .62, .95)), water)

    # Vector layer (houses, squares, roads) drawn at twice the resolution and averaged down.
    over = Image.new("RGBA", big, (0, 0, 0, 0))
    od = ImageDraw.Draw(over)

    def ostroke(path, color, width):
        od.line(xy(path, SS), fill=color, width=max(1, round(width * scale * SS)), joint="curve")

    for category, p in areas:
        if category in ("square", "corso"):
            od.polygon(xy(p, SS), fill=(205, 191, 166, 255) if category == "square" else (120, 113, 107, 255))
    for ring in footprints:
        if inside(ring[0], 150):
            od.polygon(xy(ring, SS), fill=(172, 163, 146, 255))
            ostroke(ring + [ring[0]], (181, 172, 153, 255), 1.6)
    for r in roads:
        if not r["bridge"] and r["id"] not in CORSO:
            ostroke(r["p"], (204, 193, 170, 255), r["w"] + (2.6 if r["w"] >= 4 else 0.7))
    for r in roads:
        if r["id"] in CORSO:
            ostroke(r["p"], (120, 113, 107, 255), 13)
    for r in sorted(roads, key=lambda r: r["w"]):
        if r["bridge"] or r["id"] in CORSO:
            continue
        p, w, kind = r["p"], r["w"], r["kind"]
        paved = kind not in ("path", "pedestrian", "footway", "steps", "track", "cycleway")
        if kind in ("rail", "narrow_gauge"):
            ostroke(p, (115, 101, 84, 255), w)
            ostroke(p, (172, 154, 132, 255), 1.5)
        elif paved:
            ostroke(p, (133, 129, 122, 255) if w < 6 else (115, 111, 105, 255), w)
            if close and w >= 6.5:
                line = LineString(p)
                for d in np.arange(2, line.length - 4, 7):
                    ostroke([line.interpolate(m).coords[0] for m in (d, d + 3)], (197, 188, 163, 255), 0.24)
        else:
            ostroke(p, (200, 186, 162, 255) if kind != "path" else (174, 158, 121, 255), w)
            if close and kind == "steps":
                line = LineString(p)
                for d in np.arange(0, line.length, 1.2):
                    ostroke([line.interpolate(m).coords[0] for m in (d, d + .38)], (156, 139, 112, 255), w)
    over = over.convert("RGBa").resize(n, Image.Resampling.LANCZOS).convert("RGBA")
    layer = np.asarray(over, np.float32)
    alpha = layer[..., 3:4] / 255
    col = col * (1 - alpha) + layer[..., :3] * alpha

    # Fine mottle baked once, so the ground needs one texture sample per fragment.
    grain = fbm(n, bounds, [(18, 1), (5, .8), (1.8, .6)] if close else [(120, 1), (40, .8), (14, .6)])
    col *= 1 + (grain[..., None] * np.array([.06, .055, .05], np.float32)) * (1 - alpha * .7)
    if under:
        image, (u0, v0, u1, v1) = under
        far = np.asarray(image.transform(n, Image.Transform.AFFINE, (1, 0, (x0 - u0) * scale, 0, 1, (z0 - v0) * scale),
                                         Image.Resampling.BILINEAR), np.float32)
        across, down = np.meshgrid(np.arange(n[0]) / scale + x0, np.arange(n[1]) / scale + z0)
        border = np.where((across > u0) & (across < u1) & (down > v0), np.minimum(x1 - across, z1 - down), 99)
        col = mix(far, col, smooth(border, 2, 32))
    out = Image.fromarray(col.clip(0, 255).astype(np.uint8))
    if bounds == STRIP:
        return out, []
    out.save(DATA / f"{name}.webp", quality=80 if close else 74, method=5)
    out.resize((1024, 1024 * n[1] // n[0]), Image.Resampling.BILINEAR).save(ROOT / f".cache/{name}-preview.png")
    if not close:
        return out, []

    monuments, mdraw = paint(n)
    for x, z, r in [(141, 74, 37), (-75, 345, 50)]:
        mdraw.ellipse(xy([(x - r, z - r), (x + r, z + r)]), fill=255)
    blocked = ((blur(houses, 2.2) > .02) | (squares > .1) | (water > .1)
               | (cover("pitch", "square") > .2) | (np.asarray(road_mask) > 20)
               | (np.asarray(monuments) > 20))
    fields = dict(legacy, bank=bank, shore=shore, dry=dry, density=density, blocked=blocked,
                  park=cover("park"), cemetery=cover("cemetery"), elevation=height)
    return out, plant(bounds, n, fields, rivers, roads)


def sample(field, bounds, n, xs, zs):
    x0, z0, x1, z1 = bounds
    ix = np.clip(((xs - x0) * n[0] / (x1 - x0)).astype(int), 0, n[0] - 1)
    iz = np.clip(((zs - z0) * n[1] / (z1 - z0)).astype(int), 0, n[1] - 1)
    return field[iz, ix]


KINDS = dict(broadleaf=0, pine=1, cypress=2, olive=3, poplar=4, willow=5, shrub=6)


def plant(bounds, n, f, rivers, roads):
    """Trees as [x, z, height_dm + 1000 * kind]; positions follow the same fields as the ground."""
    out = []
    x0, z0, x1, z1 = bounds

    def candidates(step, jitter):
        gx, gz = np.meshgrid(np.arange(x0 + 5, x1 - 5, step), np.arange(z0 + 5, z1 - 5, step))
        xs = gx.ravel() + rng.uniform(-jitter, jitter, gx.size)
        zs = gz.ravel() + rng.uniform(-jitter, jitter, gx.size)
        keep = (xs > x0 + 5) & (xs < x1 - 5) & (zs > z0 + 5) & (zs < z1 - 5)
        return xs[keep], zs[keep]

    def add(xs, zs, kind, lo, hi, accept):
        pick = accept & ~sample(f["blocked"], bounds, n, xs, zs) & (rng.random(xs.shape) < smooth(np.hypot(xs + 77, zs - 346), 62, 120))
        lo, hi = np.broadcast_to(lo, xs.shape), np.broadcast_to(hi, xs.shape)
        for x, z, k, h in zip(xs[pick], zs[pick], kind[pick], rng.integers(lo[pick], hi[pick])):
            out.append((round(float(x), 1), round(float(z), 1), int(h) + 1000 * int(k)))

    def choose(shares, size):
        names = list(shares)
        probs = np.array([shares[k] for k in names], float)
        picks = rng.choice(len(names), size, p=probs / probs.sum())
        return np.array([KINDS[names[i]] for i in picks])

    # Woods and scrub: crowns overlap into a canopy, a few pines and cypresses stand out.
    xs, zs = candidates(6.2, 2.9)
    w = sample(f["wood"], bounds, n, xs, zs)
    kind = choose(dict(broadleaf=84, pine=5, cypress=3, olive=3, shrub=5), xs.size)
    accept = (rng.random(xs.size) < smooth(w, .22, .7) ** 1.1 * .92)
    kind = np.where(w < .45, np.where(rng.random(xs.size) < .55, KINDS["shrub"], kind), kind)
    high = sample(f["elevation"], bounds, n, xs, zs) > 300
    kind = np.where(high & (kind == KINDS["broadleaf"]) & (rng.random(xs.size) < .1), KINDS["pine"], kind)
    lo = np.where(kind == KINDS["shrub"], 12, np.where(kind == KINDS["pine"], 90, 85))
    hi = np.where(kind == KINDS["shrub"], 30, np.where(kind == KINDS["pine"], 150, 150))
    add(xs, zs, kind, lo, hi, accept)

    # Olive groves on gentle terraced slopes.
    xs, zs = candidates(7.4, 1.6)
    g = sample(f["grove"], bounds, n, xs, zs)
    accept = rng.random(xs.size) < smooth(g, .3, .7) * .85
    add(xs, zs, np.full(xs.size, KINDS["olive"]), 38, 70, accept)

    # Gardens, parks and the edge of the houses: mixed, sparse, never on the streets.
    xs, zs = candidates(8.3, 3.6)
    ga = sample(f["garden"], bounds, n, xs, zs)
    pk = np.maximum(sample(f["park"], bounds, n, xs, zs), sample(f["cemetery"], bounds, n, xs, zs))
    d = sample(f["density"], bounds, n, xs, zs)
    kind = choose(dict(broadleaf=44, pine=12, cypress=17, olive=14, shrub=13), xs.size)
    accept = rng.random(xs.size) < np.clip(ga * .55 + pk * .5 + smooth(d, .01, .1) * (1 - smooth(d, .2, .5)) * .25, 0, .8)
    add(xs, zs, kind, np.where(kind == KINDS["shrub"], 14, 55), np.where(kind == KINDS["shrub"], 28, 125), accept)

    # Open pasture and scrubby ground: lone trees, thorny shrubs.
    xs, zs = candidates(10, 4.5)
    a = sample(f["wood"], bounds, n, xs, zs)
    o = (1 - smooth(a, .0, .3)) * (1 - sample(f["urban"], bounds, n, xs, zs))
    kind = choose(dict(broadleaf=45, pine=10, cypress=6, olive=10, shrub=29), xs.size)
    add(xs, zs, kind, np.where(kind == KINDS["shrub"], 14, 55), np.where(kind == KINDS["shrub"], 28, 115),
        rng.random(xs.size) < o * .16 * (1 - sample(f["density"], bounds, n, xs, zs) * 3).clip(0, 1))

    # Riparian strip: willows and poplars on the flood banks, shrubs at the waterline.
    for r in rivers:
        line = LineString(r["p"])
        half = r["w"] / 2
        for s in np.arange(0, line.length, 4.2):
            q = line.interpolate(s)
            nxt = line.interpolate(min(s + 1, line.length))
            tx, tz = nxt.x - q.x, nxt.y - q.y
            norm = np.hypot(tx, tz) or 1
            for side in (-1, 1):
                if rng.random() < .3:
                    continue
                for _ in range(4):
                    off = half + 2.3 + abs(rng.normal(0, 6.5)) ** 1.1
                    x, z = q.x - tz / norm * off * side, q.y + tx / norm * off * side
                    if x0 + 5 < x < x1 - 5 and z0 + 5 < z < z1 - 5 and not sample(f["blocked"], bounds, n, np.array([x]), np.array([z]))[0]:
                        break
                else:
                    continue
                u = rng.random()
                near = off < half + 5
                kind = KINDS["shrub"] if (near and u < .5) else (
                    KINDS["willow"] if u < .5 else KINDS["poplar"] if u < .78 else KINDS["broadleaf"])
                height = int(rng.integers(14, 30) if kind == KINDS["shrub"]
                             else rng.integers(90, 190) if kind == KINDS["poplar"] else rng.integers(70, 140))
                out.append((round(float(x), 1), round(float(z), 1), height + 1000 * kind))
    # The edge of the map keeps the valley sparse so the far hills stay readable.
    keep = []
    for t in out:
        if min(t[0] - x0, x1 - t[0], t[1] - z0, z1 - t[1]) < 200 and rng.random() < .3:
            continue
        keep.append(t)
    print({name: sum(1 for t in keep if t[2] // 1000 == k) for name, k in KINDS.items()})
    return keep


def keep_route_clear(trees):
    """Drop the trees whose trunk would stand on the guided walk of src/walk/route.ts."""
    source = (ROOT / "src/walk/route.ts").read_text()
    chains = {}
    for part in source.split("\nexport const ")[1:]:
        name = part.split(":")[0]
        chains[name] = [(float(a), float(b)) for a, b in re.findall(r"\[(-?[\d.]+),(-?[\d.]+)\]", part.split("\nconst ")[0])]
    walk = LineString(chains["riverside"] + chains["telesio"] + chains["promenade"])
    kept = [t for t in trees if walk.distance(Point(t[0], t[1])) > 1.4 + .003 * (t[2] % 1000)]
    print(len(trees) - len(kept), "trees removed from the walk")
    return kept


def waterside(trees, rivers, roads, footprints):
    """Willows, poplars and shrubs between the water and the river walls, estimated from photos of 2023.

    The survey was flown in March, before the leaves: it misses most of the thin trees along the water.
    """
    draw = np.random.default_rng(1809)
    taken = [Point(t[0], t[1]).buffer(3.5) for t in trees]
    solid = shapely.STRtree(taken + [Polygon(f).buffer(3) for f in footprints if len(f) > 2]
                            + [LineString(r["p"]).buffer(r["w"] / 2 + (4 if r["bridge"] else 2)) for r in roads])
    found = []
    for r in rivers:
        path = np.array(r["p"])
        for i in range(1, len(path) - 1):
            along = path[i + 1] - path[i - 1]
            along = along / max(np.hypot(*along), 1e-6)
            for side, walls in ((-1, r.get("l")), (1, r.get("r"))):
                if draw.random() > .27:
                    continue
                half = min(r["w"] / 2, (r.get("h") or [None] * len(path))[i] or np.inf)
                reach = walls[i][0] - 1.2 if walls and walls[i] else half + 11
                if reach < half + 2:
                    continue
                away = min(reach, half + 1.6 + abs(draw.normal(0, 4)))
                x, z = path[i] + away * side * np.array([-along[1], along[0]]) + draw.uniform(-1.5, 1.5) * along
                spot = Point(x, z)
                if not shapely.contains_xy(SHEETS, x, z) or len(solid.query(spot, predicate="within")):
                    continue
                if any(np.hypot(x - t[0], z - t[1]) < 4 for t in found):
                    continue
                kind = draw.choice(["shrub", "willow", "poplar"], p=[.42, .4, .18])
                low, high = dict(shrub=(15, 32), willow=(45, 85), poplar=(80, 140))[kind]
                found.append((round(float(x), 1), round(float(z), 1), int(draw.integers(low, high)) + 1000 * KINDS[kind]))
    print("Lungo i fiumi:", len(found), "piante stimate")
    return trees + found


def valley_strip():
    """The north of the valley with the houses of Rende and the Crati, over valley.webp of the first map or of the whole one."""
    import footprints as eubucco
    x0, z0, x1, z1 = STRIP
    houses = [list(g.exterior.coords) for _, shape in eubucco.footprints(STRIP) for g in getattr(shape, "geoms", [shape])]
    rivers = [dict(p=[local(p) for p in way["geometry"]], w=19) for way in download("valle.json", STRIP_QUERY)]
    strip, _ = draw_ground("valley", STRIP, VALLEY_SCALE, [], [], rivers, houses)
    old = Image.open(DATA / "valley.webp").convert("RGB")
    out = Image.new("RGB", (old.width, round((VALLEY[3] - VALLEY[1]) * VALLEY_SCALE)))
    out.paste(old, (0, out.height - old.height))
    fade = np.clip((strip.height - np.arange(strip.height) - .5) / (OVERLAP * VALLEY_SCALE), 0, 1)
    mask = Image.fromarray(np.repeat((smooth(fade, 0, 1) * 255).round().astype(np.uint8)[:, None], strip.width, 1), "L")
    out.paste(strip, (0, 0), mask)
    out.save(DATA / "valley.webp", quality=80, method=5)
    print("valley.webp:", out.size)


def main():
    if sys.argv[1:] == ["--acqua"]:
        return lidar_water()
    if sys.argv[1:] == ["--valle"]:
        return valley_strip()
    roads, areas, rivers = extract(download("cosenza.json", QUERY) + download("rail.json", RAIL))
    grids = lidar_grids()
    rivers = lidar_rivers(rivers, grids)
    footprints = [b["ring"] for b in json.loads((DATA / "buildings.json").read_text())]
    footprints.extend(p for p, _ in json.loads((DATA / "context.json").read_text()))
    assert max(map(abs, footprints[0][0])) < 1000
    data = {"rivers": rivers, "roads": [], "bridges": []}
    for r in roads:
        for path in clipped(r["p"], NEAR):
            data["roads"].append([path, r["w"]])
    data["bridges"] = lidar_bridges(osm_bridges(roads), grids)
    scene = roads, areas, rivers, footprints
    measured = canopy.measure(footprints, roads, rivers, areas)
    city, data["trees"] = draw_ground("city", OLD, 4096 / 1500, *scene, measured=measured)
    draw_ground("valley", VALLEY, VALLEY_SCALE, *scene)
    valley_strip()
    _, trees = draw_ground("corso", NEW, 4096 / 1500, *scene, under=(city, OLD), measured=measured)
    data["trees"] += [t for t in trees if not (abs(t[0]) < 750 and t[1] > -750)]
    # Where the LiDAR leaves a gap the procedural trees stay; elsewhere the measured crowns replace them.
    data["trees"] = canopy.plants(measured, lambda x, z: shapely.contains_xy(SHEETS, x, z)) + [
        t for t in data["trees"] if not canopy.covered(t[0], t[1])]
    data["trees"] = [t for t in data["trees"] if all(np.hypot(t[0] - x, t[1] - z) > r for x, z, r in CLEARED)]
    data["trees"] = keep_route_clear(waterside(data["trees"], rivers, roads, footprints))
    avenues = []
    for path, step in AVENUES:
        line = LineString(path)
        for d in np.arange(0, line.length, step):
            p = line.interpolate(d + rng.uniform(-.8, .8))
            avenues.append((round(p.x, 1), round(p.y, 1), int(rng.integers(75, 105))))
    # The avenues are traced on the recent aerial view: the young trees the LiDAR saw there give way to them.
    data["trees"] = [t for t in data["trees"] if all(np.hypot(t[0] - x, t[1] - z) > 3.5 for x, z, _ in avenues)] + avenues
    (DATA / "network.json").write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
    print({k: len(v) for k, v in data.items()})


if __name__ == "__main__":
    main()
