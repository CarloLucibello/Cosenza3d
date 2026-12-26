# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4", "scipy>=1.14", "shapely>=2.1"]
# ///
"""Dati della zona di volo Città 2000 – via degli Stadi: terreno, edifici e alberi dal LiDAR."""

import json
from functools import cache

import duckdb
import numpy as np
from affine import Affine
from PIL import Image, ImageDraw, ImageFilter
from pyproj import Transformer
from rasterio.features import rasterize
from scipy import ndimage
from scipy.spatial import cKDTree
import shapely
from shapely.geometry import LineString, Polygon, box

import buildings
import footprints
import lidar
import roofs
import terrain
from streets import DATA, WIDTHS, download, local, smooth
from terrain import ROOT

QUERY = """[out:json][timeout:60][bbox:39.285,16.208,39.324,16.25];(way[highway];way[waterway];way[landuse];way[natural];way[leisure];way[railway];way[amenity];way[place];way[sport];node[highway=crossing];node[place];node[natural=tree];);out geom;"""
CENTER = (-1980, -2220)
WEST, NORTH, EAST, SOUTH = -3420, -3120, -540, -1320
TILE = box(WEST, NORTH, EAST, SOUTH)
DETAIL = box(-3180, -2820, -780, -1560)
RASTER = (-3210, -2850, -750, -1530)  # LiDAR heights around the detailed houses
SURROUNDINGS = (-5300, -5500, 1300, 1000)
SIZE = (4096, 2560)
SCALE = SIZE[0] / (EAST - WEST)
RNG = np.random.default_rng(34922587)
roofs.CUT = 100  # fewer, larger parts: the district has a triangle budget


@cache
def parcels():
    """EUBUCCO footprints around the district, of every municipality, in local coordinates."""
    cx, cy = Transformer.from_crs(32633, 3035, always_xy=True).transform(
        footprints.ORIGIN_E + CENTER[0], footprints.ORIGIN_N - CENTER[1])
    rows = duckdb.connect().execute("""
        SELECT id, height, floors, ST_AsWKB(geometry)
        FROM read_parquet(?) WHERE bbox.xmin BETWEEN ? AND ? AND bbox.ymin BETWEEN ? AND ?
        ORDER BY id""", [str(footprints.PARQUET), cx-3400, cx+3400, cy-3400, cy+3400]).fetchall()
    shapes = shapely.transform(shapely.from_wkb([bytes(r[-1]) for r in rows]), footprints.to_local)
    return [(str(i), h, f, g) for (i, h, f, _), g in zip(rows, shapes) if not g.is_empty]


def relief():
    # The LiDAR ground sees under every footprint, not only those of the municipality of Cosenza.
    terrain.footprints = lambda: [(i, g) for i, _, _, g in parcels()]
    dem = terrain.near_grid((WEST, NORTH, EAST, SOUTH), 5)
    terrain.save(dem, 5, DATA / "ovest.bin")
    return dem


def housing():
    """Houses with measured roofs inside DETAIL, the outline of the others, and the footprints kept."""
    overrides = json.loads(buildings.OVERRIDES.read_text())
    named = buildings.modelled()
    jobs, outside = [], []
    for ident, height, floors, geom in parcels():
        edit = overrides.get(ident, {})
        if edit.get("exclude"):
            continue
        h = float(edit.get("h", height or (float(floors)*3 if floors else 6)))
        for ring, poly in buildings.rings(geom, simplify=.18):
            if np.hypot(poly.centroid.x-CENTER[0], poly.centroid.y-CENTER[1]) > 3200:
                continue
            if DETAIL.intersects(box(*poly.bounds)) and poly.area > 3:
                jobs.append((ident, poly, h, edit))
            else:
                outside.append((poly, h))
    fitted = buildings.measure([job[1] for job in jobs], RASTER)
    parts, wrong = {}, []
    for (ident, poly, h, edit), found in zip(jobs, fitted):
        if ident in named:
            # A model replaces the whole footprint and reads its height, so it stays in one piece.
            top = buildings.overall([poly], [None], RASTER)[0]
            parts[ident] = [(poly, {"h": round(top if top else h, 1)}, "LiDAR" if top else "EUBUCCO")]
        elif found:
            parts.setdefault(ident, []).extend((p, extra, "LiDAR") for p, extra in found)
        elif edit.get("new"):
            parts.setdefault(ident, []).append((poly, {"h": round(h, 1)}, "stima"))
        else:
            wrong.append((ident, poly))
    shapes, selected = [], []
    for ident, group in parts.items():
        for number, (poly, extra, source) in enumerate(group):
            item = {"id": ident if len(group) == 1 else f"{ident}:{number + 1}",
                    "ring": buildings.local_points(list(poly.exterior.coords)[:-1]), "source": source, **extra, "modern": True}
            holes = [buildings.local_points(list(i.coords)[:-1]) for i in poly.interiors]
            if holes:
                item["holes"] = holes
            if overrides.get(ident, {}).get("flat"):
                item["flat"] = True
            selected.append(item)
            shapes.append(poly)
    for item, party in zip(selected, buildings.shared_walls(shapes)):
        if party:
            item["party"] = party
    polygons, estimates = zip(*outside)
    context = [[buildings.local_points(p.simplify(1).exterior.coords[:-1], integer=True), round(h)]
               for p, h in zip(polygons, buildings.overall(polygons, estimates, SURROUNDINGS)) if h]
    return selected, context, shapes, wrong


def paths(points):
    parts = LineString(points).intersection(TILE)
    for part in getattr(parts, "geoms", [parts]):
        if part.length > .25:
            yield [(round(x, 1), round(z, 1)) for x, z in part.simplify(.18).coords]


def extract():
    roads, areas, rivers, crossings = [], [], [], []
    for way in download("ovest.json", QUERY):
        tags = way["tags"]
        if way["type"] == "node":
            if tags.get("highway") == "crossing":
                crossings.append(local(way))
            continue
        if tags.get("tunnel", "no") != "no" or tags.get("covered") == "yes":
            continue
        points = [local(p) for p in way["geometry"]]
        name = tags.get("name", "")
        if name == "Campagnano" and tags.get("waterway"):
            rivers.extend(dict(name=name, p=p, w=8) for p in paths(points))
        if points[0] == points[-1] and len(points) > 3:
            kind = next((tags[k] for k in ("leisure", "amenity", "landuse", "natural", "place")
                         if k in tags), None)
            if kind:
                areas.append((kind, points, tags.get("sport"), way["id"]))
        road = tags.get("highway")
        if not road or road in ("construction", "proposed", "abandoned"):
            continue
        width = WIDTHS.get(road, 11 if road == "motorway" else 5)
        if name == "Via degli Stadi":
            width = 5.6 if tags.get("oneway") == "yes" else 10
        if way["id"] in (393521571, 173533663):
            width = 7
        if tags.get("junction") == "roundabout":
            width = 6.4
        if name in ("Via Edoardo Galli", "Via Enrico De Nicola"):
            width = 7.2
        for p in paths(points):
            roads.append(dict(p=p, w=width, kind=road, id=way["id"], name=name,
                              bridge=tags.get("bridge", "no") != "no"))
    return roads, areas, rivers, crossings


def xy(p):
    return [(round((x-WEST)*SCALE), round((z-NORTH)*SCALE)) for x, z in p]


def ground(dem, footprints, roads, areas, rivers, crossings, canopy):
    def mask():
        return Image.new("L", SIZE)

    buildings_mask, woodland, yards = mask(), mask(), mask()
    homes, woods, paved = map(ImageDraw.Draw, (buildings_mask, woodland, yards))
    for ring in footprints:
        homes.polygon(xy(ring), 255)
    for kind, ring, _, _ in areas:
        if kind in ("forest", "wood", "orchard", "grass", "garden", "park", "scrub"):
            woods.polygon(xy(ring), 255 if kind in ("wood", "forest") else 140)
        if kind in ("parking", "school", "commercial", "retail", "industrial", "sports_centre", "stadium", "square"):
            paved.polygon(xy(ring), 255)
    def blur(layer, metres):
        return np.asarray(layer.filter(ImageFilter.GaussianBlur(metres*SCALE)), np.float32)/255
    def noise(metres):
        shape = (round(1800/metres), round(2880/metres))
        samples = Image.fromarray(RNG.normal(size=shape).astype(np.float32))
        return np.asarray(samples.resize(SIZE, Image.Resampling.BICUBIC))
    slope = np.hypot(*np.gradient(dem, 5))
    slope = np.asarray(Image.fromarray(slope).resize(SIZE, Image.Resampling.BILINEAR))
    density = blur(buildings_mask, 16)
    urban = np.maximum(blur(yards, 2), smooth(density, .012, .29))
    cover = ndimage.gaussian_filter(np.asarray(Image.fromarray(canopy.astype(np.uint8)*255).resize(SIZE), np.float32)/255, 1.5*SCALE)
    grove = np.maximum.reduce([blur(woodland, 3), smooth(slope+.035*noise(33), .08, .27), smooth(cover, .15, .6)])*(1-urban)
    fine = noise(3)
    dry = smooth(noise(48)+fine*.26, -.8, 1.3)
    def blend(a, b, weight):
        return np.asarray(a, np.float32) + (np.asarray(b, np.float32)-a)*weight[..., None]
    col = blend([111,133,70], [180,161,103], dry)
    col = blend(col, [64,83,47], grove)
    col = blend(col, [173,164,149], urban)
    col *= 1 + (.068*noise(16) + .048*fine + .036*noise(1))[..., None]
    im = Image.fromarray(col.clip(0,255).astype(np.uint8))
    # Antialias the vector layer, including the markings at secondary junctions.
    factor = 3
    im = im.resize(tuple(n*factor for n in SIZE), Image.Resampling.NEAREST)
    draw = ImageDraw.Draw(im)
    scale = SCALE * factor
    def pixels(p):
        return [(round((x-WEST)*scale), round((z-NORTH)*scale)) for x, z in p]

    draw.polygon(pixels([(-1376,-2279),(-1290,-2268),(-1295,-2238),(-1384,-2258)]), "#99948c")
    for kind, ring, sport, ident in areas:
        if kind == "parking":
            draw.polygon(pixels(ring), "#99948c", "#c5bca9", width=2*factor)
        elif kind == "pitch" and ident not in (181765027, 1280560410):
            court(draw, ring, sport, pixels, factor)
    for r in rivers:
        for color, width in [("#9d976e", 25), ("#566e42", 18), ("#ab9e81", 11), ("#527975", 7)]:
            draw.line(pixels(r["p"]), color, round(width*scale), joint="curve")
    # Keep the approaches to the overpass continuous below the two motorway decks.
    for border in [True, False]:
        for r in sorted(roads, key=lambda a:a["w"]):
            if r["id"] in (85123490, 85123528):
                continue
            path = pixels(r["p"])
            w = r["w"]
            if border:
                color = "#c5bbaa" if w < 9 else "#b8b2a7"
                w += 3.6 if w >= 5 else 1.4
            elif r["kind"] in ("path","steps","pedestrian","footway","cycleway"):
                color = "#c9bea8"
            else:
                color = "#56565a" if r["name"] == "Via degli Stadi" else "#6c6a69" if w >= 6 else "#85817b"
            draw.line(path, color, round(w*scale), joint="curve")
    for r in roads:
        if r["w"] < 6.5 or r["bridge"] or r["name"] == "Via degli Stadi":
            continue
        line = LineString(r["p"])
        for d in np.arange(4, line.length-5, 7):
            draw.line(pixels([line.interpolate(s).coords[0] for s in (d,d+3)]), "#aaa79b", factor)
    candidates = [(LineString(r["p"]), r["name"]) for r in roads if r["w"] >= 5 and not r["bridge"]]
    zebra = []
    for x,z in crossings:
        if not (WEST<x<EAST and NORTH<z<SOUTH):
            continue
        point = shapely.Point(x,z)
        line, name = min(candidates, key=lambda pair: point.distance(pair[0]))
        if point.distance(line) > 1:
            continue
        d = line.project(point)
        a,b = (line.interpolate(max(0,d+s)) for s in (-1,1))
        v = np.array([b.x-a.x,b.y-a.y])
        v /= max(np.linalg.norm(v),.01)
        if name == "Via degli Stadi" and line.length > 30:
            zebra.append([x, z, round(float(np.degrees(np.arctan2(v[0], -v[1]))), 2)])
            continue
        for offset in range(-3,4):
            q = np.array([x,z]) + offset*np.array([-v[1],v[0]])
            draw.line(pixels([q-1.6*v, q+1.6*v]), "#e1dac6", factor)
    im = im.resize(SIZE, Image.Resampling.LANCZOS)
    im.save(DATA / "ovest.webp", quality=86, method=5)
    im.resize((1440,900)).save(ROOT / ".cache/ovest-mappa.png")
    return zebra


def court(draw, ring, sport, pixels, factor):
    clay = sport in ("tennis", "basketball")
    draw.polygon(pixels(ring), "#b67753" if clay else "#577f92" if sport == "padel" else "#467b4f")
    if len(ring) < 5:
        return
    rect = shapely.Polygon(ring).minimum_rotated_rectangle
    corners = np.array(rect.exterior.coords[:4])
    if np.linalg.norm(corners[1]-corners[0]) < np.linalg.norm(corners[2]-corners[1]):
        corners = np.roll(corners, 1, axis=0)
    center = corners.mean(axis=0)
    a,b = (corners[1]-corners[0])*.45, (corners[2]-corners[1])*.44
    def mark(*path):
        draw.line(pixels([center + a*x + b*y for x,y in path]), "#d8d6bb", factor)
    mark((-1,-1), (1,-1), (1,1), (-1,1), (-1,-1))
    mark((0,-1), (0,1))
    if sport in ("tennis", "padel"):
        for s in (-1,1):
            mark((s*.58,-1), (s*.58,1))
        mark((-.58,0), (.58,0))
    elif sport == "soccer":
        for s in (-1,1):
            mark((s,-.54), (s*.7,-.54), (s*.7,.54), (s,.54))
        r = np.linalg.norm(b)*.27
        draw.ellipse(pixels([center-r,center+r]),outline="#d8d6bb", width=factor)


def capsule(x, z, azimuth, half, radius):
    """Stadium-shaped area around the straights of a track, in the frame of src/places/kit.ts."""
    a = np.radians(azimuth)
    p = lambda u: (x + np.sin(a)*u, z - np.cos(a)*u)
    return LineString([p(-half), p(half)]).buffer(radius)


def crowns(rings, roads):
    """Trees as [x, z, height_dm + 1000 * kind]: the local maxima of the canopy height of the LiDAR."""
    bounds = (WEST, NORTH, EAST, SOUTH)
    height = np.nan_to_num(lidar.grid("first", bounds, 1) - lidar.grid("dtm", bounds, 1))
    # What the models and the houses already draw, and the decks of the bridges.
    zones = [Polygon(r).buffer(1.5) for r in rings]
    zones += [LineString(r["p"]).buffer(r["w"]/2 + 1.5) for r in roads if r["bridge"]]
    zones += [capsule(-2430.6, -2243.5, -12, 42.2, 92), capsule(-2600, -2114, 48, 42.2, 52),
              shapely.Point(-2608, -2201).buffer(20), shapely.Point(-1381, -2259).buffer(11),
              capsule(-1353.9 + 58*np.cos(np.radians(16)), -2248.4 + 58*np.sin(np.radians(16)), 106, 58, 10.5)]
    taken = rasterize([(g, 1) for g in zones], height.shape, transform=Affine(1, 0, WEST - .5, 0, 1, NORTH - .5)).astype(bool)
    # Thin things such as wires and masts do not survive the opening; the crowns do.
    canopy = ndimage.binary_opening((height > 2) & ~taken, np.ones((3, 3)))
    smooth_ = ndimage.gaussian_filter(np.where(canopy, height, 0), 1)
    rows, cols = np.nonzero((smooth_ == ndimage.maximum_filter(smooth_, 3)) & (smooth_ > 2.2))
    tops = smooth_[rows, cols]
    points = np.column_stack([cols, rows]).astype(float)
    tree = cKDTree(points)
    free = np.ones(len(tops), bool)
    result = []
    for i in np.argsort(-tops):
        if not free[i]:
            continue
        free[tree.query_ball_point(points[i], max(2, .35*tops[i]))] = False
        x, z, h = cols[i] + WEST, rows[i] + NORTH, float(tops[i])
        # Narrow tall crowns are cypresses; the rest is broadleaf, with a few pines and olives.
        fill = (height[max(rows[i]-3, 0):rows[i]+4, max(cols[i]-3, 0):cols[i]+4] > .5*h).mean()
        lot = RNG.random()
        kind = 6 if h < 3.4 else 2 if h > 6 and fill < .2 else 1 if h > 11 and lot < .12 else 3 if h < 8 and lot < .14 else 0
        result.append([float(x), float(z), int(round(h*10)) + 1000*kind])
    return result, canopy


def main():
    dem = relief()
    houses, context, shapes, wrong = housing()
    rings = [list(poly.exterior.coords)[:-1] for poly in shapes]
    roads, areas, rivers, crossings = extract()
    vegetation, canopy = crowns(rings, roads)
    zebra = ground(dem, rings, roads, areas, rivers, crossings, canopy)
    avenue = [i for i,r in enumerate(roads) if r["name"] == "Via degli Stadi" and r["w"] == 10 and not r["bridge"]]
    network = dict(avenue=avenue, zebra=zebra, trees=vegetation, roads=[[r["p"], r["w"]] for r in roads], rivers=rivers,
                   bridges=[r for r in roads if r["bridge"] and r["w"] > 3
                            and r["id"] not in (95411797,709668908,30504105)])
    data = dict(buildings=houses, context=context, network=network)
    (DATA / "ovest.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",",":"))+"\n")
    print(len(houses), "parti,", len(context), "di sfondo,", len(wrong), "sagome escluse,", len(roads), "strade,", len(vegetation), "alberi")


if __name__ == "__main__":
    main()
