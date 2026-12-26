# /// script
# requires-python = ">=3.11"
# dependencies = ["pyproj>=3.7,<4", "shapely>=2.1,<3", "pillow>=11", "numpy>=2"]
# ///
"""Prepare ground materials, waterways, roads, vegetation and crossings."""
from pathlib import Path
import json
import subprocess

from PIL import Image, ImageDraw, ImageFilter
import numpy as np
from pyproj import Transformer
from shapely.geometry import LineString, Point, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/osm"
DATA = ROOT / "public/data"
QUERY = """[out:json][timeout:60][bbox:39.267,16.229,39.316,16.293];
(way[highway];way[waterway];way[landuse];way[natural~"^(water|wood|scrub|grassland)$"];
way[leisure~"^(park|garden|pitch)$"];way[railway=rail];way[place=square];);
out geom;"""
RAIL = '[out:json][timeout:60];way["railway"](39.28,16.245,39.30,16.27);out geom;'
project = Transformer.from_crs(4326, 32633, always_xy=True)
rng = np.random.default_rng(87036)
# West, north, east, south of the two detailed ground textures: `oldTownTile` and `corsoTile` in src/areas.ts.
OLD, NEW, VALLEY = (-750, -750, 750, 750), (-990, -1740, 240, -450), (-6000, -6000, 6000, 6000)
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
    wood="#4a5c36", wood_dark="#37492c", wood_light="#667640",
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


def draw_ground(name, bounds, scale, roads, areas, rivers, footprints, under=None):
    """Paint one ground texture at `scale` pixels per metre. `under` is a finished neighbour to fade into."""
    close = bounds != VALLEY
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
        dem = np.fromfile(DATA / "valley.bin", "<i2").reshape(401, 401) / 10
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
    canopy = mix(P["wood"], P["wood_dark"],
                 smooth(-n_fine, -.4, 1.2))
    canopy = mix(canopy, P["wood_light"], smooth(n_tiny + .5 * n_fine, .6, 1.8) * .8)
    col = mix(col, canopy, crown)
    # Terraces follow the contour lines; their risers are darker than the flats.
    phase = (height / 2.6 + .35 * n_mid) % 1
    riser = (1 - smooth(np.abs(phase - .5) * 2, .0, .1)) * terrace
    col = col * (1 - .2 * riser[..., None]) * (1 + .05 * terrace[..., None] * (phase[..., None] - .5))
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
    fields = dict(wood=wood, grove=grove, garden=garden, urban=urban, bank=bank, shore=shore,
                  dry=dry, bare=bare, density=density, blocked=blocked, slope=slope,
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


def main():
    roads, areas, rivers = extract(download("cosenza.json", QUERY) + download("rail.json", RAIL))
    footprints = [b["ring"] for b in json.loads((DATA / "buildings.json").read_text())]
    footprints.extend(p for p, _ in json.loads((DATA / "context.json").read_text()))
    assert max(map(abs, footprints[0][0])) < 1000
    data = {"rivers": rivers, "roads": [], "bridges": []}
    for r in roads:
        for path in clipped(r["p"], NEAR):
            data["roads"].append([path, r["w"]])
            if r["bridge"]:
                data["bridges"].append(dict(r, p=path))
    scene = roads, areas, rivers, footprints
    city, data["trees"] = draw_ground("city", OLD, 4096 / 1500, *scene)
    draw_ground("valley", VALLEY, 2048 / 12000, *scene)
    _, trees = draw_ground("corso", NEW, 4096 / 1500, *scene, under=(city, OLD))
    data["trees"] += [t for t in trees if not (abs(t[0]) < 750 and t[1] > -750)]
    data["trees"] = [t for t in data["trees"] if all(np.hypot(t[0] - x, t[1] - z) > r for x, z, r in CLEARED)]
    for path, step in AVENUES:
        line = LineString(path)
        for d in np.arange(0, line.length, step):
            p = line.interpolate(d + rng.uniform(-.8, .8))
            data["trees"].append((round(p.x, 1), round(p.y, 1), int(rng.integers(75, 105))))
    (DATA / "network.json").write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
    print({k: len(v) for k, v in data.items()})


if __name__ == "__main__":
    main()
