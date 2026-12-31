# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2", "pyproj>=3.7,<4", "scipy>=1.14", "shapely>=2.1,<3"]
# ///
"""Marciapiedi rialzati: public/data/marciapiedi.json dalle carreggiate dipinte, dagli edifici e dai tag OSM."""
import ast
import gzip
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer
from scipy import ndimage as ndi
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/osm"
DATA = ROOT / "public/data"
OUT = DATA / "marciapiedi.json"
CITY = unary_union((box(-3120, -2760, 500, 500), box(-2000, -4300, 500, -2760), box(500, -1100, 1400, 500), box(-2400, -6700, 100, -4300)))  # `city` in src/areas.ts
CENTER = unary_union((box(-860, -860, 860, 860), box(-1100, -1850, 350, -450)))  # roads painted from network.json
STEP = .5           # fine sampling of the kerb, m
HIGH, LOW = 14, 3   # cm
NARROWEST, WIDEST = .7, 3.5
FILLET = 3.2
SHORTEST = 15
TILT, SAG = .17, .1  # steepest cross slope, and how far the ground may rise above the straight line across, m
CLIMB = .3  # steepest slope along the kerb: beyond it the survey crosses an embankment
TOWN = 2300  # m² of houses within 50 m, below which only an OSM tag gives a sidewalk
CARRIAGE = {"motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "living_street", "road"}
BY_RULE = {"primary", "secondary", "tertiary", "residential", "unclassified", "living_street"}
TO_UTM = Transformer.from_crs(4326, 32633, always_xy=True)
CROSSINGS = {"attraversamenti-citta": "39.28,16.21,39.333,16.279", "attraversamenti-rende": "39.333,16.21,39.359,16.279"}


def read(path):
    return json.loads(path.read_text())


def osm_elements():
    for name in ("collegamento", "nord", "est", "rende", *CROSSINGS):
        extract = CACHE / f"{name}.json"
        if extract.is_file():
            continue
        if name in CROSSINGS:
            query = f"[out:json][timeout:60][bbox:{CROSSINGS[name]}];node[highway=crossing];out body;"
        else:
            query = re.search(r'QUERY = """(.*?)"""', (ROOT / f"scripts/{name}.py").read_text(), re.S)[1]
        tmp = extract.with_suffix(".tmp")
        subprocess.run(["curl", "--fail", "--retry", "2", "-sSG", "https://overpass-api.de/api/interpreter",
                        "-H", "User-Agent: CosenzaInVolo/0.1 (local non-commercial research; static map extract)",
                        "--data-urlencode", f"data={query}", "-o", str(tmp)], check=True)
        read(tmp)["elements"]
        tmp.replace(extract)
    ways = {}
    for name in ("cosenza.json", "rail.json", "ovest.json", "collegamento.json", "nord.json", "est.json", "rende.json"):
        for e in read(CACHE / name)["elements"]:
            if e["type"] == "way" and e.get("geometry"):
                ways[e["id"]] = e
    for e in ways.values():
        lon, lat = zip(*[(p["lon"], p["lat"]) for p in e["geometry"]])
        x, y = TO_UTM.transform(lon, lat)
        e["xz"] = np.c_[np.array(x) - 608550, 4349660 - np.array(y)]
    return ways


def ts_value(file, name):
    """A literal array of points (or of {ring} objects) declared in a TypeScript source."""
    text = (ROOT / file).read_text()
    start = re.search(rf"const {name}\b[^=\n]*=\s*", text).end()
    depth = 0
    for i in range(start, len(text)):
        depth += {"[": 1, "]": -1}.get(text[i], 0)
        if depth == 0:
            break
    body = re.sub(r"//.*", "", text[start:i + 1])
    body = re.sub(r"\b(ring|holes):", r"'\1':", body)
    return ast.literal_eval(body)


def polygons(geom):
    return [g for g in getattr(geom, "geoms", [geom]) if g.geom_type == "Polygon" and not g.is_empty]


class Index:
    """A set of geometries with prepared spatial queries."""

    def __init__(self, geoms):
        self.geoms = np.array([g for g in geoms if not g.is_empty], object)
        self.tree = STRtree(self.geoms)

    def hits(self, geom):
        return self.tree.query(geom, predicate="intersects")

    def ray(self, start, ends):
        """For each ray from start[i] to ends[i], the distance to the first geometry met (inf if none)."""
        lines = shapely.linestrings(np.stack([start, ends], 1))
        i, j = self.tree.query(lines, predicate="intersects")
        out = np.full(len(start), np.inf)
        if len(i):
            cut = shapely.intersection(lines[i], self.geoms[j])
            np.minimum.at(out, i, shapely.distance(shapely.points(start[i]), cut))
        return out

    def contains(self, points):
        i = self.tree.query(shapely.points(points), predicate="intersects")[0]
        out = np.zeros(len(points), bool)
        out[i] = True
        return out


def terrain(styles):
    """The ground of the game, bilinear between the metres written by scripts/suolo.mjs."""
    out = ROOT / ".cache/suolo.f32"
    grid = json.loads(subprocess.run(["node", "--experimental-strip-types", str(ROOT / "scripts/suolo.mjs"), str(out), "--styles"],
                                     input=json.dumps(styles), check=True, capture_output=True, text=True).stdout)
    heights = np.fromfile(out, "<f4").reshape(grid["rows"], grid["cols"])

    def ground(p):
        at = np.stack([p[..., 1] - grid["north"], p[..., 0] - grid["left"]])
        return ndi.map_coordinates(heights, at, order=1, mode="nearest")
    return ground


def level_width(ground, k, d, n):
    """How far from the kerb the ground stays level enough for a flat pavement; 0 if it never does."""
    offsets = np.arange(0, WIDEST + .01, .25)
    y = ground(k[:, None] + n[:, None] * offsets[:, None])
    ok = np.abs(ground(k + d * 2) - ground(k - d * 2)) <= CLIMB * 4
    out = np.zeros(len(k))
    for j in range(3, len(offsets)):
        t = offsets[1:j] / offsets[j]
        across = y[:, :1] + (y[:, j:j + 1] - y[:, :1]) * t
        ok &= np.abs(y[:, j] - y[:, 0]) <= TILT * offsets[j] + .05
        ok &= (y[:, 1:j] - across).max(1) <= SAG
        out[ok] = offsets[j]
    return out


def tiles(geom, size=60):
    """Cuts a large polygonal geometry into small pieces, so that the spatial index is selective."""
    out, stack = [], polygons(geom)
    while stack:
        p = stack.pop()
        x0, z0, x1, z1 = p.bounds
        if max(x1 - x0, z1 - z0) <= size:
            out.append(p)
        elif x1 - x0 > z1 - z0:
            for half in (box(x0, z0, (x0 + x1) / 2, z1), box((x0 + x1) / 2, z0, x1, z1)):
                stack += polygons(p.intersection(half))
        else:
            for half in (box(x0, z0, x1, (z0 + z1) / 2), box(x0, (z0 + z1) / 2, x1, z1)):
                stack += polygons(p.intersection(half))
    return out


def load_roads(ways):
    network, *districts = (read(DATA / f"{name}.json") for name in ("network", "collegamento", "ovest", "nord", "est", "rende"))
    paths = network["roads"] + [r for d in districts for r in d["network"]["roads"]]
    raw = []
    for index, (path, w) in enumerate(network["roads"]):
        for part in getattr(LineString(path).intersection(CENTER), "geoms", [LineString(path).intersection(CENTER)]):
            if part.length > .2:
                raw.append((np.array(part.coords), w, False, index))
    start = len(network["roads"])
    for d in districts:
        avenue = set(d["network"].get("avenue", []))
        raw += [(np.array(p), w, i in avenue, start+i) for i, (p, w) in enumerate(d["network"]["roads"])]
        start += len(d["network"]["roads"])

    osm = [e for e in ways.values() if "highway" in e.get("tags", {}) or "railway" in e.get("tags", {})]
    seg, owner = [], []
    for e in osm:
        for a, b in zip(e["xz"][:-1], e["xz"][1:]):
            seg.append((a, b))
            owner.append(e)
    seg = np.array(seg)
    tree = STRtree(shapely.linestrings(seg))
    roads, unmatched = [], 0
    for p, w, curbed, index in raw:
        line = LineString(p)
        s = np.arange(.25, 1, .5) * line.length if line.length < 8 else np.arange(2, line.length, 4)
        pts = shapely.get_coordinates(shapely.line_interpolate_point(line, s))
        ahead = shapely.get_coordinates(shapely.line_interpolate_point(line, np.minimum(s + .5, line.length)))
        back = shapely.get_coordinates(shapely.line_interpolate_point(line, np.maximum(s - .5, 0)))
        votes = Counter()
        sense = Counter()
        i, j = tree.query(shapely.points(pts), predicate="dwithin", distance=1.2)
        for a, b in zip(i, j):
            t = ahead[a] - back[a]
            u = seg[b, 1] - seg[b, 0]
            c = float(t @ u) / (np.linalg.norm(t) * np.linalg.norm(u) + 1e-9)
            if abs(c) > .85:
                e = owner[b]
                d = LineString(seg[b]).distance(Point(pts[a]))
                votes[e["id"]] += 1.3 - d
                sense[e["id"]] += np.sign(c)
        if votes:
            e = ways[votes.most_common(1)[0][0]]
            tags = e["tags"]
            flip = sense[e["id"]] < 0
        else:
            unmatched += 1
            tags, flip = {}, False
        kind = tags.get("highway") or tags.get("railway") or "?"
        if flip:
            p = p[::-1]
        roads.append(dict(p=p, w=10.02 if curbed else w, kind=kind, base=kind.removesuffix("_link"),
                          way=e["id"] if votes else None, index=index,
                          link=kind.endswith("_link"), tags=tags))
    print(f"Strade: {len(roads)} tratti, {unmatched} senza via OSM")
    return roads, network, districts, paths


def street_kind(road):
    kind, tags, way = road["kind"], road["tags"], road["way"]
    if tags.get("bridge", "no") != "no" or tags.get("area") == "yes":
        return "base"
    if way == 120802304:
        return "mancini"
    if kind == "steps":
        return "steps"
    if kind not in CARRIAGE | {"service"} and not road["link"]:
        return "base"
    if tags.get("name") in ("Corso Bernardino Telesio", "Corso Giuseppe Mazzini"):
        return "base"
    if tags.get("surface") in ("sett", "pebblestone", "paving_stones", "unhewn_cobblestone"):
        return "paving"
    if tags.get("junction") == "roundabout":
        return "roundabout"
    if kind == "motorway":
        return "motorway"
    if tags.get("name") == "Via degli Stadi":
        return "stadi"
    if tags.get("name") == "Via Isonzo":  # wide, but without markings
        return "street"
    if way == 36913613:
        return "umberto"
    if way in (83366936, 247879221, 150537021, 247879281):
        return "magna"
    if kind == "service" and tags.get("bus") == "yes" and tags.get("access") == "no":
        return "bus"
    if kind == "service" and tags.get("service") == "parking_aisle":
        return "aisle"
    if road["w"] >= 6.5 and tags.get("lane_markings") != "no":
        if tags.get("lanes") == "1" or (tags.get("oneway") == "yes" and not tags.get("lanes")):
            return "single"
        return "avenue"
    return "service" if kind == "service" else "street"


def surfaces(roads, styles):
    """What the streets that are not asphalt are made of: [index, surface], from scripts/fondi_rilievi.json."""
    survey = read(ROOT / "scripts/fondi_rilievi.json")
    guess, metres, out = survey["stimate"], Counter(), {}
    town = Polygon(guess["contorno"])
    for road in roads:
        name, line = road["tags"].get("name"), LineString(road["p"])
        read_ = survey["vie"].get(name) or survey["vie"].get(str(road["way"]))
        if styles[road["index"]] == "steps" or road["tags"].get("bridge", "no") != "no":
            continue
        if read_:
            out[road["index"]] = read_["fondo"]
            metres["letti", read_["fondo"]] += line.length
        elif name not in guess["escluse"] and road["tags"].get("surface") != "asphalt" and styles[road["index"]] in ("street", "service", "base") \
                and road["kind"] != "cycleway" and line.intersection(town).length > .7 * line.length:
            out[road["index"]] = guess["fondo"]
            metres["stimati", guess["fondo"]] += line.length
    print("Fondi in pietra: " + ", ".join(f"{kind} {how} {m:.0f} m" for (how, kind), m in metres.items()))
    return sorted(map(list, out.items()))


def road_markings(roads, ways, paths):
    nodes = [n for name in CROSSINGS for n in read(CACHE / f"{name}.json")["elements"]]
    marked = {}
    for n in nodes:
        if n["tags"].get("crossing:markings") in ("yes", "zebra"):
            x, y = TO_UTM.transform(n["lon"], n["lat"])
            marked[n["id"]] = Point(x-608550, 4349660-y)
    styles, crossings, owner = ["base"] * len(paths), {}, {}
    for road in roads:
        index = road["index"]
        # The centre and west overlap at Viale della Repubblica.
        path, width = paths[index]
        if owner.setdefault((tuple(map(tuple, path)), width), index) != index:
            continue
        styles[index] = street_kind(road)
        if styles[index] not in ("street", "single", "avenue", "magna", "stadi", "umberto", "roundabout"):
            continue
        line = LineString(path)
        for node in ways[road["way"]]["nodes"]:
            if node not in marked or line.distance(marked[node]) > .5:
                continue
            # At junctions a node can belong to several ways. Keep just one zebra.
            rank = (road["w"], line.length)
            if node not in crossings or rank > crossings[node][0]:
                crossings[node] = rank, index, round(line.project(marked[node]), 2)
    marks = sorted((i, s) for _, i, s in crossings.values())
    print(f"Strisce: {len(marks)} su {len(marked)} nodi marcati. Superfici: {Counter(styles)}")
    return styles, marks


def side_tag(tags, left):
    """True or False if OSM says whether that side of the way has a sidewalk, None if it does not say."""
    side = "left" if left else "right"
    for key in (f"sidewalk:{side}", "sidewalk:both"):
        if key in tags:
            return tags[key] not in ("no", "none")
    value = tags.get("sidewalk")
    if value is None:
        return None
    return value in ("both", "yes", "separate", side)


def exclusions(ways, networks, ground):
    out = []
    add = lambda ring: out.append(shapely.make_valid(Polygon(ring)))
    for e in ways.values():
        t, p = e.get("tags", {}), e["xz"]
        closed = len(p) > 3 and np.allclose(p[0], p[-1])
        if closed and (t.get("place") == "square" or t.get("highway") == "pedestrian" or t.get("area") == "yes" and "highway" in t
                       or t.get("leisure") in ("pitch", "playground")):
            add(p)
        if t.get("railway") in ("rail", "narrow_gauge") and t.get("tunnel", "no") == "no":
            out.append(LineString(p).buffer(2.2))
    for name in ("BASE", "KENNEDY"):
        for area in ts_value("src/corso/pavimento.ts", name):
            add(area["ring"])
    for name in ("deck", "sail", "apron"):
        add(ts_value("src/corso/bilotti.ts", name))
    for name in ("corso", "square", "garden"):
        add(ts_value("src/corso/piazza-bruzi.ts", name))
    telesio = ts_value("src/walk/route.ts", "telesio")
    riverside = ts_value("src/walk/route.ts", "riverside")
    out.append(LineString(riverside + telesio + [[284, 301], [281, 309], [274, 318]]).buffer(3.2))
    out.append(Point(280.7, 325.1).buffer(12.5))  # ring in front of the Rendano
    out.append(LineString([[272.7, 331.4], [263.1, 339.4]]).buffer(4))
    # The forecourt meets the kerb across the whole entrance to SS. Salvatore.
    for area in json.loads((ROOT / "scripts/piazzali-rilievi.json").read_text()):
        if area["id"] == "salvatore-sagrato":
            add(area["ring"])
    # Duomo: the steps and the slope in front of the facade, frame of src/duomo/plan.ts.
    for e in ways.values():
        if e.get("tags", {}).get("name") == "Piazza Duomo":
            out.append(Polygon(e["xz"]).buffer(4))
    # Underpass ramp of src/westRoads.ts and roundabout of Città 2000.
    a = np.radians(106)
    s, c = np.sin(a), np.cos(a)
    add([(-1353.9 + s * u + c * v, -2248.4 - c * u + s * v) for u, v in ((-6, -16.5), (125, -16.5), (125, 16.5), (-6, 16.5))])
    out.append(Point(-1381.1, -2259.1).buffer(25))
    # Athletics ground and stadium (src/places/ovest).
    a = np.radians(48)
    s, c = np.sin(a), np.cos(a)
    add([(-2600 + s * u + c * v, -2114 - c * u + s * v) for u, v in ((-70, -45), (70, -45), (70, 45), (-70, 45))])
    out.append(Point(-2430.62, -2243.5).buffer(80))
    # Forecourt and access ramp of the station, grid of src/places/nord/vaglio-lise-comune.ts.
    a = np.radians(347)
    s, c = np.sin(a), np.cos(a)
    for ring in (((-106, -62), (74, -62), (74, 98), (-106, 98)), ((-102, -118), (-79, -118), (-8, -45), (-31, -45))):
        add([(s * u + c * v, -3250 - c * u + s * v) for u, v in ring])
    for b in (b for n in networks for b in n["bridges"]):
        if len(b["p"]) < 2:
            continue
        # The ramps of src/bridges.ts go on beyond both ends.
        p = np.array(b["p"], float)
        reach = [3., 3.]
        if b.get("y"):
            drop = np.array([b["y"][0][1], b["y"][-1][1]]) - ground(p[[0, -1]])
            reach = np.clip(drop * 2.3, 3, 28)
        first, last = p[0] - p[1], p[-1] - p[-2]
        p[0] += first / np.linalg.norm(first) * reach[0]
        p[-1] += last / np.linalg.norm(last) * reach[1]
        out.append(LineString(p).buffer(b["w"] / 2 + 1, cap_style="flat"))
    for r in (r for n in networks for r in n["rivers"]):
        p = np.array(r["p"], float)
        if len(p) < 2:
            continue
        n = len(p)
        t = np.gradient(p, axis=0)
        t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
        normal = np.c_[-t[:, 1], t[:, 0]]  # `r` side; `l` is opposite (scripts/streets.py)
        half = {}  # the wall of src/banks.ts is 3.2 m thick
        for side in ("l", "r"):
            walls, h = r.get(side) or [None] * n, r.get("h") or [None] * n
            half[side] = np.array([(wall[0] + 3.6 if wall else (reach or r["w"] / 2 + .7) + .8) for wall, reach in zip(walls, h)])
        lo, hi = p - normal * half["l"][:, None], p + normal * half["r"][:, None]
        for i in range(n - 1):
            out.append(shapely.MultiPoint([lo[i], lo[i + 1], hi[i + 1], hi[i]]).convex_hull)
    return unary_union([shapely.make_valid(g) for g in out])


def resample(ring):
    """Points of a closed ring every STEP at most, keeping its vertices."""
    p = np.array(ring.coords)
    out = []
    for a, b in zip(p[:-1], p[1:]):
        n = max(1, int(np.ceil(np.linalg.norm(b - a) / STEP)))
        for j in range(n):
            q = a + (b - a) * j / n
            if not out or np.linalg.norm(q - out[-1]) > .12:  # tiny edges would give erratic normals
                out.append(q)
    return np.array(out)


def runs(mask, cyclic):
    """Maximal runs of True as index arrays; a cyclic run may wrap around."""
    n = len(mask)
    if mask.all():
        return [np.arange(n)]
    shift = int(np.argmin(mask)) if cyclic else 0
    idx = np.roll(np.arange(n), -shift)
    m = np.r_[False, mask[idx], False].astype(int)
    starts, ends = np.flatnonzero(np.diff(m) == 1), np.flatnonzero(np.diff(m) == -1)
    return [idx[a:b] for a, b in zip(starts, ends)]


def length(k, idx):
    return float(np.linalg.norm(np.diff(k[idx], axis=0), axis=1).sum())


def thin(k, b, h):
    """Indices to keep: chords within 2.5 cm of the kerb, 4 cm of the inner edge and 5 m long at most."""
    values = np.c_[k, b, h]
    keep, i, n = [0], 0, len(k)

    def fits(i, j):
        if np.linalg.norm(k[j] - k[i]) > 4.95:
            return False
        for pts, tol in ((k, .025), (b, .04)):
            d, v = pts[j] - pts[i], pts[i + 1:j] - pts[i]
            t = np.clip(v @ d / max(float(d @ d), 1e-9), 0, 1)
            if len(v) and np.linalg.norm(v - t[:, None] * d, axis=1).max() > tol:
                return False
        inner = values[i + 1:j]
        if len(inner):
            s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(k[i:j + 1], axis=0), axis=1))]
            t = s[1:-1] / max(s[-1], 1e-9)
            if np.abs(inner[:, 4] - (h[i] + (h[j] - h[i]) * t)).max() > .5:
                return False
        return True

    while i < n - 1:
        j = i + 1
        while j + 1 < n and fits(i, j + 1):
            j += 1
        keep.append(j)
        i = j
    return keep


def main():
    ways = osm_elements()
    roads, network, districts, paths = load_roads(ways)
    styles, zebras = road_markings(roads, ways, paths)
    stone = surfaces(roads, styles)
    if "--fondi" in sys.argv:
        OUT.write_text(json.dumps(read(OUT) | {"surfaces": stone}, separators=(",", ":")) + "\n")
        return
    ground = terrain(styles)
    houses = read(DATA / "buildings.json") + [b for d in districts for b in d["buildings"]]
    shapes = [shapely.make_valid(Polygon(b["ring"], b.get("holes"))) for b in houses]
    modern = np.array([bool(b.get("modern")) for b in houses])
    built = Index(shapes)
    modern = modern[[not g.is_empty for g in shapes]]
    floor_area = shapely.area(built.geoms)
    solid = Index([g.buffer(-.15) for g in shapes])

    main_roads = [r for r in roads if r["base"] in CARRIAGE]
    buffers = [LineString(r["p"]).buffer(r["w"] / 2, cap_style="flat", quad_segs=12) for r in main_roads]
    # Flat caps leave notches where two ways meet at an angle.
    ends = {}
    for r in main_roads:
        for p in (r["p"][0], r["p"][-1]):
            ends.setdefault((round(p[0]), round(p[1])), []).append((p, r["w"]))
    for found in ends.values():
        if len(found) > 1:
            buffers.append(Point(found[0][0]).buffer(min(w for _, w in found) / 2, quad_segs=12))
    carriage = unary_union(buffers)
    filled = carriage.buffer(FILLET, quad_segs=12).buffer(-FILLET, quad_segs=12)
    # Round the corners of the blocks, but never pave over a house.
    houses_area = unary_union(shapes).buffer(.6)
    carriage = unary_union([carriage, filled.difference(houses_area)]).simplify(.015)
    road_index = Index(tiles(carriage))
    excluded = exclusions(ways, [network, *(d["network"] for d in districts)], ground)
    blocked = Index(tiles(excluded))

    axes = np.array([LineString(r["p"]) for r in main_roads], object)
    axis_length = shapely.length(axes)
    axis_tree = STRtree(axes)
    half = np.array([r["w"] / 2 for r in main_roads])
    service = [LineString(r["p"]).buffer(r["w"] / 2, cap_style="flat") for r in roads if r["kind"] == "service"]
    crossings = [LineString(e["xz"]).buffer(1.5) for e in ways.values() if e.get("tags", {}).get("footway") == "crossing"]
    for i, s in zebras:
        path, width = paths[i]
        line = LineString(path)
        c = np.array(line.interpolate(s).coords[0])
        u = np.array(line.interpolate(s+.5).coords[0])-line.interpolate(max(0, s-.5)).coords[0]
        u /= np.linalg.norm(u)
        v = np.array([-u[1], u[0]]) * (width/2+2.5)
        crossings.append(Polygon([c + u*du + v*dv for du, dv in ((-1.7, -1), (1.7, -1), (1.7, 1), (-1.7, 1))]))
    service_index, crossing_index = Index(service), Index(crossings)

    strips, stats = [], Counter()
    area = CITY.buffer(-4)
    for poly in polygons(carriage.intersection(CITY.buffer(30))):
        poly = orient(poly, sign=-1.0)  # the land is then on the left in (x, z) axes
        for ring in [poly.exterior, *poly.interiors]:
            if ring.length < 8:
                continue
            k = resample(ring)
            n_pts = len(k)
            d = np.roll(k, -2, 0) - np.roll(k, 2, 0)
            d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
            n = np.c_[-d[:, 1], d[:, 0]]

            # Owner road, its side and what OSM says about it.
            pts = shapely.points(k)
            i, j = axis_tree.query(pts, predicate="dwithin", distance=14)
            gap = shapely.distance(pts[i], axes[j]) - half[j]
            order = np.lexsort((np.abs(gap), i))
            i, j, gap = i[order], j[order], gap[order]
            first = np.r_[True, i[1:] != i[:-1]] if len(i) else np.zeros(0, bool)
            own = np.full(n_pts, -1)
            own[i[first]] = j[first]
            tagged = np.zeros(n_pts, int)  # 1 yes, -1 no, 0 silent
            eligible = np.zeros(n_pts, bool)
            wide = np.zeros(n_pts, bool)
            usable = own >= 0
            at = np.flatnonzero(usable)
            lines, total = axes[own[at]], axis_length[own[at]]
            along = shapely.line_locate_point(lines, pts[at])
            tangent = shapely.get_coordinates(shapely.line_interpolate_point(lines, np.minimum(total, along + .5))) \
                - shapely.get_coordinates(shapely.line_interpolate_point(lines, np.maximum(0, along - .5)))
            tangent /= np.linalg.norm(tangent, axis=1)[:, None] + 1e-9
            for q, s, whole, t in zip(at, along, total, tangent):
                road = main_roads[own[q]]
                end = road["p"][0] if s < .05 else road["p"][-1] if s > whole - .05 else None
                if end is not None and abs(n[q] @ t) > .75 and len(ends[(round(end[0]), round(end[1]))]) < 2:
                    usable[q] = False  # across the end of a dead-end road
                    continue
                said = side_tag(road["tags"], n[q] @ np.array((t[1], -t[0])) > 0)
                if road["base"] == "motorway":
                    said = False
                tagged[q] = 0 if said is None else 1 if said else -1
                eligible[q] = road["base"] in BY_RULE and not road["link"]
                wide[q] = road["w"] >= 7.5
            usable &= shapely.contains_xy(area, k[:, 0], k[:, 1])

            # Urban context: a house within 12 m on this side, and more than a lone one around.
            quads = shapely.polygons(np.stack([k - d * 6, k + d * 6, k + d * 6 + n * 12, k - d * 6 + n * 12], 1))
            qi, bi = built.tree.query(quads, predicate="intersects")
            near = np.bincount(qi, minlength=n_pts)
            old_count = np.bincount(qi, weights=(~modern[bi]).astype(float), minlength=n_pts)
            at, house = built.tree.query(pts, predicate="dwithin", distance=50)
            around = np.bincount(at, minlength=n_pts)
            covered = np.bincount(at, weights=floor_area[house], minlength=n_pts)
            urban = (near > 0) & (around >= 5) & (covered >= TOWN)
            size = int(25 / STEP)
            if n_pts > size * 2:
                urban = ndi.binary_closing(np.r_[urban[-size:], urban, urban[:size]], np.ones(size))[size:-size]
            old_total = ndi.uniform_filter1d(old_count, int(40 / STEP), mode="wrap")
            all_total = ndi.uniform_filter1d(near.astype(float), int(40 / STEP), mode="wrap")
            old = old_total > .5 * all_total + 1e-9

            rule = (tagged == 0) & eligible & urban & (~old | wide)
            want = usable & ((tagged == 1) | rule)
            # Rule-based stretches shorter than 35 m are scattered houses, not a street.
            for run in runs(want, True) if want.any() else []:
                if length(k, run) < 35 and not (tagged[run] == 1).any():
                    want[run] = False
            if not want.any():
                continue

            # Width along the outward normal.
            start = k + n * .06
            to_house = built.ray(start, k + n * (WIDEST + .05)) + .06
            to_block = blocked.ray(start, k + n * WIDEST) + .06
            to_road = road_index.ray(start, k + n * 7.2) + .06
            std = np.where(wide, 2.5, 1.5)
            width = np.where(to_house <= WIDEST, to_house + .1, std)
            width = np.minimum(width, to_block)
            width = np.where(to_road < to_house, np.minimum(width, to_road / 2), width)
            width = np.minimum(np.minimum(width, WIDEST - .02), level_width(ground, k, d, n))
            width[built.contains(start) | blocked.contains(start) | road_index.contains(start)] = 0
            width[~want | (width < NARROWEST + .01)] = 0

            # No saw teeth: running minimum, then average over the same window (never above the raw width).
            r, bulge = int(2.5 / STEP), int(8 / STEP) | 1  # bulges shorter than `bulge` are dropped
            valid = width > 0
            for run in runs(valid, True):
                cyc = "wrap" if len(run) == n_pts else "nearest"
                opened = ndi.maximum_filter1d(ndi.minimum_filter1d(width[run], bulge, mode=cyc), bulge, mode=cyc)
                low = ndi.minimum_filter1d(opened, 2 * r + 1, mode=cyc)
                width[run] = ndi.uniform_filter1d(low, 2 * r + 1, mode=cyc)

            # The band between consecutive samples must clear houses, and the inner edge must not run backwards.
            for _ in range(20):
                b = k + n * width[:, None]
                nxt = np.roll(np.arange(n_pts), -1)
                pair = np.flatnonzero((width > 0) & (width[nxt] > 0))
                if not len(pair):
                    break
                edge = shapely.linestrings(np.stack([b[pair], b[nxt[pair]]], 1))
                across = shapely.linestrings(np.stack([k[pair] + n[pair] * .06, b[nxt[pair]]], 1))
                bad = np.zeros(len(pair), bool)
                for lines in (edge, across):
                    bad[solid.tree.query(lines, predicate="intersects")[0]] = True
                bad[road_index.tree.query(edge, predicate="intersects")[0]] = True
                bad |= ((b[nxt[pair]] - b[pair]) * d[pair]).sum(1) < -.03
                if not bad.any():
                    break
                hit = np.unique(np.r_[pair[bad], nxt[pair[bad]]])
                width[hit] = width[hit] * .85
                width[width < NARROWEST + .01] = 0

            b = k + n * width[:, None]
            valid = width > 0
            # Lowered kerb across service roads and known crossings.
            probes = (k + n * .1, k + n * (width[:, None] / 2), b)
            on_service = np.logical_or.reduce([service_index.contains(p) for p in probes])
            for run in runs(on_service & valid, True) if (on_service & valid).any() else []:
                if length(k, run) > 14:  # a lane running along the road, not crossing it
                    valid[run] = False
            lowered = (on_service | np.logical_or.reduce([crossing_index.contains(p) for p in probes])) & valid

            for run in runs(valid, True) if valid.any() else []:
                loop = len(run) == n_pts
                if not loop and length(k, run) < SHORTEST:
                    continue
                if loop:
                    run = np.r_[run, run[0]]
                kk, bb = k[run], b[run]
                s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(kk, axis=0), axis=1))]
                h = np.full(len(run), float(HIGH))
                marks = s[lowered[run]]
                if len(marks):
                    at = np.searchsorted(marks, s)
                    dist = np.minimum(np.abs(s - marks[np.clip(at, 0, len(marks) - 1)]),
                                      np.abs(s - marks[np.clip(at - 1, 0, len(marks) - 1)]))
                    h = LOW + (HIGH - LOW) * np.clip(dist, 0, 1)
                keep = thin(kk, bb, h)
                values = np.rint(np.c_[kk[keep] * 100, bb[keep] * 100, h[keep]]).astype(int)
                values = values[np.r_[True, np.abs(np.diff(values[:, :2], axis=0)).sum(1) > 0]]
                if len(values) < 2:
                    continue
                strips.append(np.r_[values[0], np.diff(values, axis=0).ravel()].tolist())
                part = np.linalg.norm(np.diff(kk, axis=0), axis=1)
                by_tag = tagged[run][:-1] == 1
                stats["tag"] += float(part[by_tag].sum())
                stats["rule"] += float(part[~by_tag].sum())

    text = json.dumps({"strips": strips, "styles": styles, "crossings": zebras, "surfaces": stone}, separators=(",", ":")) + "\n"
    tmp = OUT.with_suffix(".tmp")
    tmp.write_text(text)
    check(carriage, solid, stats, text)
    tmp.replace(OUT)


def decode(strips):
    return [np.cumsum(np.array(s).reshape(-1, 5), axis=0) for s in strips]


def check(carriage, solid, stats, text):
    decoded = decode(json.loads(text)["strips"])
    v = np.concatenate(decoded) / 100
    k, b = v[:, :2], v[:, 2:4]
    deep = carriage.buffer(-.02)
    inside_k = shapely.contains_xy(deep, k[:, 0], k[:, 1])
    inside_b = shapely.contains_xy(deep, b[:, 0], b[:, 1])
    width = np.linalg.norm(b - k, axis=1)
    step, wrong, curbs = [], 0, 0.
    for s in decoded:
        kk, bb = s[:, :2] / 100, s[:, 2:4] / 100
        d = np.diff(kk, axis=0)
        ln = np.linalg.norm(d, axis=1)
        step.append(ln.max())
        curbs += ln.sum()
        right = np.c_[-d[:, 1], d[:, 0]]
        wrong += int(((((bb - kk)[:-1] * right).sum(1) <= 0) | (((bb - kk)[1:] * right).sum(1) <= 0))[ln > .05].sum())
    print(f"Strisce {len(decoded)}, campioni {len(v)}, cordoli {curbs / 1000:.2f} km "
          f"(da tag {stats['tag'] / 1000:.2f} km, da regola {stats['rule'] / 1000:.2f} km)")
    print(f"Peso {len(text) / 1000:.0f} kB, gzip {len(gzip.compress(text.encode(), 9)) / 1000:.0f} kB")
    print(f"Campioni dentro una carreggiata (>2 cm): cordolo {inside_k.sum()}, bordo interno {inside_b.sum()}")
    print(f"Larghezza {width.min():.3f}–{width.max():.3f} m, passo massimo {max(step):.3f} m, "
          f"orientamento errato in {wrong} tratti, altezze {v[:, 4].min() * 100:.0f}–{v[:, 4].max() * 100:.0f} cm")
    in_house = int(solid.contains(b).sum())
    print(f"Campioni con bordo interno oltre 15 cm dentro una casa: {in_house}")
    quads = np.concatenate([np.stack([s[:-1, :2], s[1:, :2], s[1:, 2:4], s[:-1, 2:4]], 1) for s in decoded]) / 100
    bands = shapely.make_valid(shapely.polygons(quads))
    band, house = solid.tree.query(bands, predicate="intersects")
    on_houses = shapely.intersection(bands[band], solid.geoms[house])
    print(f"Superficie {shapely.area(bands).sum() / 1e4:.2f} ha, di cui oltre 15 cm dentro le case {shapely.area(on_houses).sum():.1f} m²")
    if inside_k.any() or inside_b.any() or wrong or in_house:
        raise SystemExit("Controlli non superati: marciapiedi.json non è stato aggiornato")


if __name__ == "__main__":
    main()
