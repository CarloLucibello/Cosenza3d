# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4", "shapely>=2.1"]
# ///
"""Dati della zona di volo Città 2000 – via degli Stadi."""

import json

import duckdb
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from pyproj import Transformer
import shapely
from shapely.geometry import LineString, box

import buildings
from streets import DATA, WIDTHS, download, local, smooth
from terrain import ROOT, get_source, make_grid

QUERY = """[out:json][timeout:60][bbox:39.285,16.208,39.324,16.25];(way[highway];way[waterway];way[landuse];way[natural];way[leisure];way[railway];way[amenity];way[place];way[sport];node[highway=crossing];node[place];node[natural=tree];);out geom;"""
CENTER = (-1980, -2220)
WEST, NORTH, EAST, SOUTH = -3420, -3120, -540, -1320
TILE = box(WEST, NORTH, EAST, SOUTH)
DETAIL = box(-3180, -2820, -780, -1560)
SIZE = (4096, 2560)
SCALE = SIZE[0] / (EAST - WEST)
RNG = np.random.default_rng(34922587)


def relief():
    path = DATA / "ovest.bin"
    dem = make_grid(get_source(), 1440, 5, path, center=CENTER, span_z=900)
    z, x = np.mgrid[NORTH:SOUTH+1:5, WEST:EAST+1:5]
    # The 10 m DEM interpolates across the playing fields and roundabout.
    def level(distance, radius, height, feather):
        dem[:] += (height - dem) * (1 - smooth(distance, radius, radius + feather))

    a = np.radians(12)
    dx, dz = x + 2428.79, z + 2239.42
    u, v = dx*np.cos(a) - dz*np.sin(a), dx*np.sin(a) + dz*np.cos(a)
    level((abs(u/94)**2.4 + abs(v/124)**2.4)**(1/2.4), 1.04, 232.8, .26)
    a = np.radians(48)
    dx, dz = x + 2600, z + 2114
    u, v = dx*np.sin(a) - dz*np.cos(a), dx*np.cos(a) + dz*np.sin(a)
    level(np.hypot(np.maximum(abs(u)-42.2, 0), v), 50, 234.2, 15)
    level(np.hypot(x+1381.1, z+2259.1), 18, 249.9, 15)
    np.rint(dem*10).astype("<i2").tofile(path)
    return dem


def housing():
    e, n = buildings.ORIGIN_E, buildings.ORIGIN_N
    cx, cy = Transformer.from_crs(32633, 3035, always_xy=True).transform(e+CENTER[0], n-CENTER[1])
    rows = duckdb.connect().execute("""
        SELECT id, height, floors, ST_AsWKB(geometry)
        FROM read_parquet(?) WHERE bbox.xmin BETWEEN ? AND ? AND bbox.ymin BETWEEN ? AND ?
        ORDER BY id""", [str(buildings.PARQUET), cx-3400, cx+3400, cy-3400, cy+3400]).fetchall()
    geom = shapely.transform(shapely.from_wkb([bytes(r[-1]) for r in rows]),
                             lambda xy: np.column_stack(buildings.TO_UTM(*xy.T)))
    shapes, background, footprints = [], [], []
    overrides = json.loads(buildings.OVERRIDES.read_text())
    for (ident, h, floors, _), g in zip(rows, geom):
        edit = overrides.get(ident, {})
        if edit.get("exclude") or g.is_empty:
            continue
        height = float(edit.get("h", h or (float(floors)*3 if floors else 6)))
        for ring, poly in buildings.rings(g, simplify=.18):
            center = poly.centroid
            if np.hypot(center.x-e-CENTER[0], n-center.y-CENTER[1]) > 3200:
                continue
            bounds = box(poly.bounds[0]-e, n-poly.bounds[3], poly.bounds[2]-e, n-poly.bounds[1])
            if TILE.intersects(bounds):
                footprints.append(ring)
            if DETAIL.intersects(bounds) and poly.area > 3:
                item = dict(id=ident, ring=ring, h=height, modern=True, source="EUBUCCO v0.2")
                if poly.interiors:
                    item["holes"] = [buildings.local_points(hole.coords[:-1]) for hole in poly.interiors]
                shapes.append(item)
            else:
                outline = buildings.local_points(poly.simplify(1).exterior.coords[:-1], integer=True)
                background.append([outline, round(height)])
    assert len(shapes) == len({b["id"] for b in shapes})
    return shapes, background, footprints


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


def ground(dem, footprints, roads, areas, rivers, crossings):
    def mask():
        return Image.new("L", SIZE)

    buildings_mask, woodland, yards, blocked = mask(), mask(), mask(), mask()
    homes, woods, paved, avoid = map(ImageDraw.Draw, (buildings_mask, woodland, yards, blocked))
    for ring in footprints:
        homes.polygon(xy(ring), 255)
        avoid.polygon(xy(ring), 255)
        avoid.line(xy(ring+[ring[0]]), 255, 7)
    for kind, ring, _, _ in areas:
        if kind in ("forest", "wood", "orchard", "grass", "garden", "park", "scrub"):
            woods.polygon(xy(ring), 255 if kind in ("wood", "forest") else 140)
        if kind in ("parking", "school", "commercial", "retail", "industrial", "sports_centre", "stadium", "square"):
            paved.polygon(xy(ring), 255)
        if kind in ("parking", "pitch", "stadium", "playground"):
            avoid.polygon(xy(ring), 255)
    avoid.polygon(xy([(-1368,-2265), (-1240,-2232), (-1245,-2201), (-1375,-2245)]), 255)
    avoid.polygon(xy([(-2213,-2210), (-2186,-2220), (-2180,-2200), (-2207,-2191)]), 255)
    for r in roads:
        avoid.line(xy(r["p"]), 255, round((r["w"]+4)*SCALE), joint="curve")
    for r in rivers:
        avoid.line(xy(r["p"]), 255, 15)
    for x, z, radius in [(-1381,-2259,15),(-1810,-2340,17),(-2285,-2155,18)]:
        avoid.ellipse(xy([(x-radius,z-radius),(x+radius,z+radius)]),255)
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
    grove = np.maximum(blur(woodland, 3), smooth(slope+.035*noise(33), .08, .27))*(1-urban)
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
    return zebra, trees(blocked, grove, density, urban, roads, rivers)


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


def trees(blocked, grove, density, urban, roads, rivers):
    result = []
    avoid = ImageDraw.Draw(blocked)
    def place(x,z,kind,h):
        if not (WEST+5 < x < EAST-5 and NORTH+5 < z < SOUTH-5):
            return
        i,j = xy([(x,z)])[0]
        if blocked.getpixel((i,j)):
            return
        u,v = (x+2600)*.743-(z+2114)*.669, (x+2600)*.669+(z+2114)*.743
        if np.hypot(max(abs(u)-42.2,0), v)<47:
            return
        result.append([round(x,1),round(z,1),int(1000*kind+h*10)])
        avoid.ellipse((i-5,j-5,i+5,j+5), 255)
    # Canopies in the enclosed courtyard and on the two sides of the ramp.
    for x,z,h in [(-1374,-2241,7), (-1381,-2234,10), (-1384,-2227,8), (-1390,-2218,8),
                  (-1351,-2230,9), (-1343,-2228,8), (-1336,-2225,10), (-1328,-2223,7),
                  (-1390,-2276,6), (-1399,-2281,6), (-1408,-2287,7), (-1364,-2254,5)]:
        place(x,z,0,h)
    for r in roads + rivers:
        river = r["name"] == "Campagnano"
        if not river and (r["name"] != "Via degli Stadi" or r["w"] < 9 or r["bridge"]):
            continue
        line = LineString(r["p"])
        for s in (-1,1):
            for d in np.arange(5, line.length-4, 6 if river else 12):
                a, b = line.interpolate(d), line.interpolate(d+1)
                k = s*RNG.uniform(8,15 if river else 9.5)
                place(a.x-(b.y-a.y)*k, a.y+(b.x-a.x)*k, 4 if river and RNG.random()<.54 else 0, RNG.uniform(7,15))
    for x,z in RNG.uniform([WEST,NORTH],[EAST,SOUTH],size=(86000,2)):
        i,j = xy([(x,z)])[0]
        if i>=SIZE[0] or j>=SIZE[1]:
            continue
        p = .05 + grove[j,i]*.87 + min(density[j,i]*2,.22) - .08*urban[j,i]
        if RNG.random() < p:
            k = RNG.choice([0,1,2,3,6],p=[.62,.12,.07,.07,.12])
            place(x,z,k,RNG.uniform(1,3) if k==6 else RNG.uniform(5,14))
    return result


def main():
    dem = relief()
    houses, context, footprints = housing()
    roads, areas, rivers, crossings = extract()
    zebra, vegetation = ground(dem, footprints, roads, areas, rivers, crossings)
    avenue = [i for i,r in enumerate(roads) if r["name"] == "Via degli Stadi" and r["w"] == 10 and not r["bridge"]]
    network = dict(avenue=avenue, zebra=zebra, trees=vegetation, roads=[[r["p"], r["w"]] for r in roads], rivers=rivers,
                   bridges=[r for r in roads if r["bridge"] and r["w"] > 3
                            and r["id"] not in (95411797,709668908,30504105)])
    data = dict(buildings=houses, context=context, network=network)
    (DATA / "ovest.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",",":"))+"\n")
    print(len(houses), "edifici,", len(context), "di sfondo,", len(roads), "strade,", len(network["trees"]), "alberi")


if __name__ == "__main__":
    main()
