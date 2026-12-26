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
from shapely.geometry import LineString, box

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


def clipped(points, radius, tolerance=0.25):
    geom = LineString(points).intersection(box(-radius, -radius, radius, radius))
    for part in getattr(geom, "geoms", [geom]):
        if not part.is_empty and part.length >= 0.1:
            yield [(round(x, 1), round(z, 1)) for x, z in part.simplify(tolerance).coords]


WIDTHS = dict(primary=9, secondary=8, tertiary=7.6, residential=5.1, pedestrian=4,
              footway=1.9, service=3.7, path=1.4, steps=2, cycleway=2, track=2.8,
              trunk=10, living_street=4.5, rail=3.8, narrow_gauge=3.1)
LAND = dict(residential="#bbae99", commercial="#b6ae9f", industrial="#b1aa9c",
            meadow="#a0aa6a", forest="#657d47", wood="#668045", park="#92a85e",
            recreation_ground="#97aa67", garden="#88a55c", grass="#99ad65",
            scrub="#8a995d", farmland="#b7ad75", orchard="#a5ab6c", pitch="#88a35e",
            square="#d5c6ae", water="#709e95", cemetery="#94a474")


def extract(ways):
    roads, areas, rivers = [], [], []
    for way in ways:
        t = way["tags"]
        if t.get("tunnel", "no") != "no" or t.get("covered") == "yes":
            continue
        p = [local(n) for n in way["geometry"]]
        name = t.get("name", "")
        if t.get("waterway") == "river" and name in ("Busento", "Crati"):
            for path in clipped(p, 2150, 0.1):
                rivers.append(dict(name=name, p=path, w=15 if name == "Busento" else 19))
        kind = t.get("highway") or t.get("railway")
        if p[0] == p[-1] and len(p) > 3:
            category = next((t[k] for k in ("place", "leisure", "landuse", "natural")
                             if t.get(k) in LAND), None)
            if t.get("area") == "yes" and kind in ("pedestrian", "footway"):
                category = "square"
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
        for path in clipped(p, 2250):
            roads.append(dict(p=path, w=width, kind=kind, id=way["id"],
                              bridge=t.get("bridge", "no") != "no", name=name))
    assert {r["name"] for r in rivers} == {"Busento", "Crati"}
    assert any(r["id"] == 112628063 for r in roads)
    return roads, areas, rivers


def draw_ground(radius, n, roads, areas, rivers, footprints):
    close = radius == 750
    scale = n / (2 * radius)

    def xy(path):
        return [(round((x + radius) * scale), round((z + radius) * scale)) for x, z in path]

    def stroke(draw, path, color, width):
        draw.line(xy(path), fill=color, width=max(1, round(width * scale)), joint="curve")

    im = Image.new("RGB", (n, n), "#96a362" if close else "#768e53")
    land = ImageDraw.Draw(im)
    mask = Image.new("L", (n, n), 135)
    growth = ImageDraw.Draw(mask)
    for category, p in sorted(areas, key=lambda a: a[0] not in ("residential", "commercial")):
        land.polygon(xy(p), fill=LAND[category])
        growth.polygon(xy(p), fill=25 if category in ("residential", "commercial", "industrial")
                       else 0 if category in ("square", "pitch", "water") else 225)

    for ring in footprints:
        if max(map(abs, ring[0])) < radius + 150:
            outline = xy(ring)
            land.polygon(outline, fill="#b5ac99")
            stroke(land, ring + [ring[0]], "#b5ac99", 5)
            growth.polygon(outline, fill=0)
            stroke(growth, ring + [ring[0]], 0, 5)
    for x, z, r in [(141, 74, 37), (-75, 345, 50)]:
        growth.ellipse(xy([(x-r,z-r), (x+r,z+r)]), fill=0)

    for r in rivers:
        stroke(land, r["p"], "#7d9655", r["w"] + 14)
        stroke(growth, r["p"], 255, r["w"] + 14)
        stroke(land, r["p"], "#b8ab8d", r["w"] + 6)
        stroke(land, r["p"], "#558c82", r["w"] - 0.5)
        stroke(growth, r["p"], 0, r["w"] + 4)

    for r in roads:
        stroke(growth, r["p"], 0, r["w"] + 3.2)
        if not r["bridge"]:
            stroke(land, r["p"], "#ccc1aa", r["w"] + (2.6 if r["w"] >= 4 else 0.7))
    for r in sorted(roads, key=lambda r: r["w"]):
        if r["bridge"]:
            continue
        p, w, kind = r["p"], r["w"], r["kind"]
        paved = kind not in ("path", "pedestrian", "footway", "steps", "track", "cycleway")
        if kind in ("rail", "narrow_gauge"):
            stroke(land, p, "#736554", w)
            stroke(land, p, "#ac9a84", 1.5)
        elif paved:
            stroke(land, p, "#85817a" if w < 6 else "#736f69", w)
            if close and w >= 6.5:
                line = LineString(p)
                for d in np.arange(2, line.length - 4, 7):
                    stroke(land, [line.interpolate(m).coords[0] for m in (d, d+3)], "#c5bca3", 0.24)
        else:
            stroke(land, p, "#c8baa2" if kind != "path" else "#ae9e79", w)
            if close and kind == "steps":
                line = LineString(p)
                for d in np.arange(0, line.length, 1.2):
                    stroke(land, [line.interpolate(m).coords[0] for m in (d,d+0.38)], "#9c8b70", w)

    # Multiscale variation is baked once, so the ground needs one sample per fragment.
    noise = np.zeros((n, n), dtype=np.float32)
    for size, strength in [(25, 13), (120, 10), (480, 7), (n//2, 4), (n, 4)]:
        layer = Image.fromarray(rng.normal(128, 31, (size, size)).clip(0, 255).astype("uint8"))
        noise += (np.asarray(layer.resize((n, n), Image.Resampling.BICUBIC), np.float32)-128) * (strength/31)
    pixels = np.asarray(im, dtype=np.int16).copy()
    noise *= 0.4 + np.asarray(mask, np.float32) / 210
    for i, multiplier in enumerate((1.1, 0.92, 0.68)):
        pixels[:, :, i] += (noise * multiplier).astype(np.int16)
    out = Image.fromarray(pixels.clip(0, 255).astype(np.uint8))
    out.save(DATA / ("city.webp" if close else "valley.webp"), quality=82 if close else 72, method=5)
    if not close:
        return []
    trees = []
    m = np.asarray(mask)
    step = 7
    for iz in range(-radius+5, radius-5, step):
        for ix in range(-radius+5, radius-5, step):
            x, z = (np.array((ix, iz)) + rng.uniform(-3.2, 3.2, 2)).round(1)
            px, pz = xy([(x, z)])[0]
            density = int(m[pz, px])
            if not density or rng.random() > (density/255)**1.35 * 0.84:
                continue
            if max(abs(x), abs(z)) > 550 and rng.random() < 0.45:
                continue
            trees.append((float(x), float(z), int(rng.integers(30, 95) if density == 255 else rng.integers(48, 132))))
    return trees


def main():
    roads, areas, rivers = extract(download("cosenza.json", QUERY) + download("rail.json", RAIL))
    footprints = [b["ring"] for b in json.loads((DATA / "buildings.json").read_text())]
    footprints.extend(p for p, _ in json.loads((DATA / "context.json").read_text()))
    assert max(map(abs, footprints[0][0])) < 1000
    data = {"rivers": rivers, "roads": [], "bridges": []}
    for r in roads:
        for path in clipped(r["p"], 860):
            data["roads"].append([path, r["w"]])
            if r["bridge"]:
                data["bridges"].append(dict(r, p=path))
    data["trees"] = draw_ground(750, 4096, roads, areas, rivers, footprints)
    draw_ground(6000, 2048, roads, areas, rivers, footprints)
    (DATA / "network.json").write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
    print({k:len(v) for k,v in data.items()})


if __name__ == "__main__":
    main()
