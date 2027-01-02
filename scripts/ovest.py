# /// script
# requires-python = ">=3.11"
# dependencies = ["city3d-tools", "certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4", "scipy>=1.14", "shapely>=2.1"]
# [tool.uv.sources]
# city3d-tools = { path = "../tools", editable = true }
# ///
"""Dati della zona di volo Città 2000 – via degli Stadi: terreno, edifici e alberi dal LiDAR."""

import json

import numpy as np
from affine import Affine
from PIL import Image, ImageDraw, ImageFilter
from rasterio.features import rasterize
from scipy import ndimage, signal
from scipy.spatial import cKDTree
import shapely
import shapely.affinity
from shapely.geometry import LineString, Polygon, box

import buildings
import footprints
import lidar
import terrain
from streets import DATA, WIDTHS, download, local, smooth
from terrain import ROOT

QUERY = """[out:json][timeout:60][bbox:39.285,16.208,39.324,16.25];(way[highway];way[waterway];way[landuse];way[natural];way[leisure];way[railway];way[amenity];way[place];way[sport];node[highway=crossing];node[place];node[natural=tree];);out geom;"""
CENTER = (-1980, -2220)
WEST, NORTH, EAST, SOUTH = -3420, -3120, -540, -1320
TILE = box(WEST, NORTH, EAST, SOUTH)
DETAIL = box(-3180, -2820, -780, -1560)
RASTER = (-3300, -2940, -660, -1440)  # LiDAR heights around the detailed houses
SURROUNDINGS = (-5300, -5500, 1300, 1000)
AROUND = (-5400, -5600, 1400, 1200)
LINK = box(-3420, -3120, 750, 750)  # the tile of scripts/collegamento.py
UNBUILT = {"parking", "pitch", "playground", "recreation_ground", "farmland", "meadow", "grass", "orchard", "forest", "wood", "scrub"}
SIZE = (4096, 2560)
SCALE = SIZE[0] / (EAST - WEST)
RNG = np.random.default_rng(34922587)


STADIUM = "3492258727714c79-0"
PITCH = (-2430.62, -2243.5, -12)  # centre and azimuth of the pitch, as in src/places/ovest/marulla.place.ts
OVAL = 42.2  # half the length of the straights of the ring of the stands
LOWER = 2.0  # metres by which the ground is lowered under the rows of the stands
SOUTH_CURVE = slice(37, 61)  # sectors of the ring where a wall follows the walkway behind the last row
WALKWAY = 5  # its width in metres
STANDS = {}
CAMPO = (-2600, -2114)  # centre of the athletics field, as in src/places/ovest/campo-scuola.place.ts
TOWERS = box(-2495, -2040, -2380, -1895)  # the pit of the foundations when the LiDAR flew


def window(dem, bounds, change):
    """Recompute the nodes of `dem` inside `bounds` (a multiple of 5 m) from a changed 1 m ground."""
    x0, z0, x1, z1 = bounds
    ground = terrain.bare_ground((x0 - 2, z0 - 2, x1 + 2, z1 + 2))
    change(ground, (x0 - 2, z0 - 2))
    rows, cols = (z1 - z0) // 5 + 1, (x1 - x0) // 5 + 1
    nodes = ground.reshape(rows, 5, cols, 5).mean(axis=(1, 3))
    i, j = (z0 - NORTH) // 5, (x0 - WEST) // 5
    dem[i:i + rows, j:j + cols] = nodes


def oval(t, radius):
    """Point (u, v) of the ring `t` of the stadium at `radius`, as `oval` in src/places/ovest/pista.ts."""
    t = np.asarray(t, float) % 128
    sign, k = np.where(t < 64, 1, -1), t % 64
    a = np.pi*(k - 32)/32
    u = np.where(k < 32, sign*OVAL*(1 - k/16), -sign*(OVAL + radius*np.sin(a)))
    v = np.where(k < 32, sign*radius, sign*radius*np.cos(a))
    return u, v


def ring_position(u, v):
    """Inverse of `oval`: the position t along the ring and the radius, for points of the frame of the pitch."""
    straight = abs(u) <= OVAL
    north, south = u > OVAL, u < -OVAL
    du = np.where(north, u - OVAL, -OVAL - u)
    cap = np.hypot(du, v)
    t = np.where(straight, np.where(v > 0, 16*(1 - u/OVAL), 64 + 16*(1 + u/OVAL)), 0.)
    t = np.where(south, 32 + 32*np.arctan2(du, v)/np.pi, t)
    t = np.where(north, 96 + 32*np.arctan2(du, -v)/np.pi, t)
    return t % 128, np.where(straight, abs(v), cap)


def frame_axes(x, z):
    """Coordinates (u, v) of local points in the frame of src/places/ovest/marulla.place.ts."""
    a = np.radians(PITCH[2])
    dx, dz = x - PITCH[0], z - PITCH[1]
    return dx*np.sin(a) - dz*np.cos(a), dx*np.cos(a) + dz*np.sin(a)


def along(grid, corner, t, radii):
    """Values of a 1 m grid at the points of the ring `t` (columns) and at the distances `radii` from it."""
    u, v = oval(t, radii)
    a = np.radians(PITCH[2])
    x, z = PITCH[0] + np.sin(a)*u + np.cos(a)*v, PITCH[1] - np.cos(a)*u + np.sin(a)*v
    return ndimage.map_coordinates(grid, [z - corner[1], x - corner[0]], order=1, mode="nearest")


def terraces(surface, bare, corner):
    """For each of the 128 sectors of the ring: radius and height of the foot and of the top of the stands, smoothed."""
    radii = np.arange(40, 115, .5)
    t = np.arange(128)[:, None]
    height = along(surface, corner, t, radii[None])
    # To the south the wall around the stadium, 5–7 m behind the last row, is not the top: the bare ground leaves it out.
    height[SOUTH_CURVE] = along(bare, corner, t[SOUTH_CURVE], radii[None])
    height = ndimage.median_filter(height, size=(1, 3), mode="nearest")
    level = np.median(height[:, :20])
    foot, top = np.zeros(128), np.zeros(128)
    for i, row in enumerate(height):
        # The foot is where the rise starts after the ditch around the track, the top where it ends.
        low = np.nonzero((radii > 48) & (row > level + .6) & (np.roll(row, -10) > row + .5))[0]
        start = low[0] if len(low) else int((52 - 40)/.5)
        last = min(len(radii), start + 64)
        peak = row[start:last].max()
        end = start + 6 + int(np.argmax(row[start + 6:last] >= peak - .3))
        foot[i], top[i] = start, end
    smooth = lambda a: ndimage.uniform_filter1d(ndimage.median_filter(a, size=5, mode="wrap"), 5, mode="wrap")
    near, far = smooth(radii[foot.astype(int)]), smooth(radii[top.astype(int)])
    low, high = smooth(height[np.arange(128), foot.astype(int)]), smooth(height[np.arange(128), top.astype(int)])
    return dict(r0=near, h0=low, r1=far, h1=high, level=float(level))


def stands(ground, corner):
    """The terraces of the stadium are concrete on fill, not ground for the ministry: there, follow the surface.

    The covered stands, 11 and 21 m above the pitch, stay out: the models draw them. Under the rows and the walkway
    that the model builds the ground is a little lower.
    """
    x0, z0 = corner
    bounds = (x0, z0, x0 + ground.shape[1] - 1, z0 + ground.shape[0] - 1)
    ring = next(g for i, _, _, _, g in footprints.records(bounds) if i == STADIUM)
    zone = rasterize([(ring, 1)], ground.shape, transform=Affine(1, 0, x0 - .5, 0, 1, z0 - .5)).astype(bool)
    surface, raw = lidar.grid("last", bounds, 1), lidar.grid("dtm", bounds, 1)
    z, x = np.mgrid[z0:z0 + ground.shape[0], x0:x0 + ground.shape[1]]
    u, v = frame_axes(x, z)
    canopy = (surface - raw > 6) & (abs(u) < 70) & (abs(v) > 64) & (abs(v) < 110)
    canopy = ndimage.binary_dilation(canopy, iterations=2)
    ground[zone] = np.where(canopy, raw, surface)[zone]
    STANDS.update(terraces(ground, raw, corner))
    t, r = ring_position(u, v)
    ring_t = np.arange(-1, 130)
    around = lambda values: np.interp(t, ring_t, np.take(values, ring_t % 128))
    foot, top = around(STANDS["r0"]), around(STANDS["r1"])
    # Behind the last row the yard keeps its own level, which at the north is 11 m below. The nodes under the rows stay
    # below both: one node between the two heights would raise a mound against the outer wall.
    behind = along(raw, corner, np.arange(128)[:, None], STANDS["r1"][:, None] + np.arange(2, 8.5, .5))
    yard = around(ndimage.median_filter(np.median(behind, axis=1), size=3, mode="wrap"))
    ground[zone & (r > top)] = raw[zone & (r > top)]
    depth = LOWER*np.clip((r - foot + 2)/3, 0, 1)*np.clip((top - r + 2)/6, .3, 1)
    under = (r > foot - 2) & (r <= top)
    ground[under] = np.minimum(ground - depth, yard)[under]
    walkway = (r > top) & (r < top + WALKWAY) & (t > SOUTH_CURVE.start) & (t < SOUTH_CURVE.stop - 1)
    ground[walkway] -= .3


def foundations(ground, corner):
    """The pit of the towers is filled and built over today: the ground goes back to the level around it."""
    x0, z0 = corner
    pit = rasterize([(TOWERS, 1)], ground.shape, transform=Affine(1, 0, x0 - .5, 0, 1, z0 - .5)).astype(bool)
    pit = ndimage.binary_dilation(pit & (ground < 240.2), iterations=4)
    ground[:] = terrain.bridge_gaps(ground, ~pit)


def platform(ground, corner):
    """The athletics field stands on a level platform: its edge is steep, the 5 m grid would round it off inside."""
    x0, z0 = corner
    z, x = np.mgrid[z0:z0 + ground.shape[0], x0:x0 + ground.shape[1]]
    level = np.median(ground[np.hypot(x - CAMPO[0], z - CAMPO[1]) < 15])
    flat, _ = ndimage.label(abs(ground - level) < .3)
    mine = ndimage.binary_fill_holes(flat == flat[round(CAMPO[1] - z0), round(CAMPO[0] - x0)])
    ground[ndimage.binary_erosion(mine, iterations=2)] = level


def relief():
    dem = terrain.near_grid((WEST, NORTH, EAST, SOUTH), 5)
    window(dem, (-2545, -2395, -2315, -2095), stands)
    window(dem, (-2515, -2065, -2350, -1870), foundations)
    window(dem, (-2670, -2190, -2530, -2040), platform)
    terrain.save(dem, 5, DATA / "ovest.bin")
    return dem


def aligned(poly, roof):
    """The footprint moved up to 2 m to where the LiDAR roof is: the outlines of EUBUCCO are off by about that much."""
    x0, z0, x1, z1 = poly.bounds
    pad, step = 3, .5
    cols = np.arange(int((x0 - pad - RASTER[0]) / step), int((x1 + pad - RASTER[0]) / step) + 1)
    rows = np.arange(int((z0 - pad - RASTER[1]) / step), int((z1 + pad - RASTER[1]) / step) + 1)
    if rows[0] < 0 or cols[0] < 0 or rows[-1] >= roof.shape[0] or cols[-1] >= roof.shape[1]:
        return poly
    window = roof[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1]
    transform = Affine(step, 0, RASTER[0] + cols[0]*step - step/2, 0, step, RASTER[1] + rows[0]*step - step/2)
    shape = rasterize([(poly, 1)], window.shape, transform=transform).astype(float)
    score = signal.fftconvolve(window, shape[::-1, ::-1], mode="full")
    centre = np.array(shape.shape) - 1
    reach = int(2 / step)
    near = score[centre[0] - reach:centre[0] + reach + 1, centre[1] - reach:centre[1] + reach + 1]
    # Rewards roof under the outline, penalises outline over bare ground.
    near = 1.5*near - .5*shape.sum()
    i, j = np.unravel_index(near.argmax(), near.shape)
    return shapely.affinity.translate(poly, (j - reach)*step, (i - reach)*step)


def unlikely(poly, areas, roads):
    """Outlines on car parks, pitches, fields or roads: not buildings, even if the LiDAR cannot tell."""
    point = poly.representative_point()
    if any(kind in UNBUILT and Polygon(ring).contains(point) for kind, ring, _, _ in areas if len(ring) > 3):
        return True
    return any(LineString(r["p"]).distance(point) < r["w"]/2 + 1 for r in roads if not r["bridge"])


def housing(areas, roads):
    """Houses with measured roofs inside DETAIL, the outlines beyond the tile of the link district, the polygons kept."""
    overrides = json.loads(buildings.OVERRIDES.read_text())
    named = buildings.modelled()
    jobs, models, outside = [], [], []
    for ident, height, floors, source, geom in footprints.records(AROUND):
        edit = overrides.get(ident, {})
        if edit.get("exclude"):
            continue
        h = buildings.estimate(height, floors)
        if "ring" in edit:
            geom = Polygon(edit["ring"])
        geom = shapely.affinity.translate(geom, *edit.get("shift", (0, 0)))
        for ring, poly in buildings.rings(geom, simplify=.18):
            if np.hypot(poly.centroid.x-CENTER[0], poly.centroid.y-CENTER[1]) > 3200:
                continue
            if DETAIL.intersects(box(*poly.bounds)) and poly.area > 3:
                # Large outlines that the LiDAR does not show are mostly buildings of the last fifteen years.
                if poly.area > 100 and not unlikely(poly, areas, roads):
                    edit = {"new": True, **edit}
                (models if ident in named else jobs).append((ident, poly, h, f"EUBUCCO v0.2:{source or 'height missing; fallback'}", edit))
            elif not LINK.intersects(poly):
                outside.append((poly, h))
    jobs.extend(buildings.additions(overrides, DETAIL))
    selected = buildings.assemble(jobs, RASTER, set(), pairs=True)
    # A model replaces the whole footprint and reads its height, so the footprint stays in one piece.
    # The roof planes of a model of ordinary size are kept as `parts`, for models that follow the LiDAR roofs.
    roof = np.nan_to_num(lidar.grid("last", RASTER, .5) - lidar.grid("dtm", RASTER, .5)) > 3
    models = [(i, aligned(p, roof), h, source, edit) for i, p, h, source, edit in models]
    polygons = [m[1] for m in models]
    # A model has few parts and needs the courtyards cut out.
    for (ident, poly, h, source, edit), top, found in zip(
            models, buildings.overall(polygons, [None]*len(models), RASTER), buildings.measure(polygons, RASTER, cut_cost=20)):
        item = {"id": ident, "ring": buildings.local_points(list(poly.exterior.coords)[:-1]),
                "source": "LiDAR" if top else source, "h": round(top if top else h, 1)}
        if poly.interiors:
            item["holes"] = [buildings.local_points(list(i.coords)[:-1]) for i in poly.interiors]
        if ident == STADIUM:
            item["stands"] = {k: [round(float(x), 2) for x in STANDS[k]] for k in ("r0", "h0", "r1", "h1")}
        if found and poly.area < 5000:
            item["h"] = max(extra["h"] for _, extra in found)
            item["parts"] = [{"ring": buildings.local_points(list(part.exterior.coords)[:-1]), "roof": extra["roof"],
                              **({"holes": [buildings.local_points(list(i.coords)[:-1]) for i in part.interiors]}
                                 if part.interiors else {})} for part, extra in found]
        selected.append(item)
    context = []
    if outside:
        polygons, estimates = zip(*outside)
        context = [[buildings.local_points(p.simplify(1).exterior.coords[:-1], integer=True), round(h)]
                   for p, h in zip(polygons, buildings.overall(polygons, estimates, SURROUNDINGS)) if h]
    return selected, context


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


def crowns(rings, roads, areas, stadium):
    """Trees as [x, z, height_dm + 1000 * kind]: the local maxima of the canopy height of the LiDAR."""
    bounds = (WEST, NORTH, EAST, SOUTH)
    height = np.nan_to_num(lidar.grid("first", bounds, 1) - lidar.grid("dtm", bounds, 1))
    # What the models and the houses already draw, and the decks of the bridges.
    zones = [Polygon(r).buffer(1.5) for r in rings]
    zones += [LineString(r["p"]).buffer(r["w"]/2 + 1.5) for r in roads if r["bridge"]]
    # The track and the pitches are of 2023: the trees of 2009 within 6 m of them are gone.
    zones += [Polygon(ring).buffer(6) for kind, ring, _, _ in areas if kind == "pitch" and len(ring) > 3]
    zones += [Polygon(stadium).buffer(6), capsule(-2600, -2114, 48, 42.2, 55.2)]
    zones += [capsule(-2430.6, -2243.5, -12, 42.2, 92),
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
    roads, areas, rivers, crossings = extract()
    houses, context = housing(areas, roads)
    rings = [b["ring"] for b in houses]
    stadium = next(b["ring"] for b in houses if b["id"] == STADIUM)
    vegetation, canopy = crowns(rings, roads, areas, stadium)
    zebra = ground(dem, rings, roads, areas, rivers, crossings, canopy)
    avenue = [i for i,r in enumerate(roads) if r["name"] == "Via degli Stadi" and r["w"] == 10 and not r["bridge"]]
    network = dict(avenue=avenue, zebra=zebra, trees=vegetation, roads=[[r["p"], r["w"]] for r in roads], rivers=rivers,
                   bridges=[r for r in roads if r["bridge"] and r["w"] > 3
                            and r["id"] not in (95411797,709668908,30504105)])
    data = dict(buildings=houses, context=context, network=network)
    (DATA / "ovest.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",",":"))+"\n")
    print(len(houses), "parti,", len(context), "di sfondo,", len(roads), "strade,", len(vegetation), "alberi")


if __name__ == "__main__":
    main()
