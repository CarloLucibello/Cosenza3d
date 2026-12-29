# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "huggingface-hub>=1.0", "numpy>=2.0", "opencv-python-headless>=4.10", "pillow>=11",
#   "torch==2.12.1", "torchvision==0.27.1", "transformers==5.22.2",
#   "certifi>=2025.1", "pyproj>=3.7", "rasterio>=1.4", "scipy>=1.14", "affine", "shapely>=2.0",
# ]
# ///
"""The parked cars of the whole explorable area, read on the AGEA orthophoto of June 2024 (CC BY 4.0).

uv run --script scripts/auto.py rileva [--limite N]   # SAM 3.1 "car" on the orthophoto, block by block (about 12 minutes, 3 GB of GPU)
uv run --script scripts/auto.py spostamenti           # shift of the orthophoto against the building outlines, block by block (colori.py)
uv run --script scripts/auto.py esporta               # registers the cars on the roads of the game and writes public/data/auto.bin and auto.json
uv run --script scripts/auto.py tutto

`rileva` writes one JSON per block of 300 m in .cache/auto/rilievi/, so that it can be stopped and resumed. Every detection has its
position in the orthophoto frame (metres, x = E - 608550, z = 4349660 - N), the long axis, the length, the score and the colour
of the roof. `esporta` moves them into the frame of the game (the shift of the block, then a second shift that puts the cars on the
kerbs), drops those that cannot be parked cars, aligns the rest to the street or to their row, and writes six bytes for each:
x and z in steps of 0.125 m from the north-west corner of the area (two bytes each), the heading in 1.4 degree steps, and the body and the paint in the last byte.
"""
import json
import math
import sys
import time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
CACHE = ROOT / ".cache/auto"
DETECTIONS = CACHE / "rilievi"
DATA = ROOT / "public/data"
ORIGIN_E, ORIGIN_N = 608550, 4349660
CORE, MARGIN, SCALE, CROP = 300, 25, 0.1, 1000
MIN_SCORE = 0.3
# West, north, east, south of the four rectangles of src/areas.ts.
RECTS = {"south": (-3120, -2760, 500, 500), "north": (-2000, -4300, 500, -2760), "east": (500, -1100, 1400, 500),
         "rende": (-2400, -6700, 100, -4300)}


def blocks():
    for name, (w, n, e, s) in RECTS.items():
        for z0 in range(n, s, CORE):
            for x0 in range(w, e, CORE):
                yield name, x0, z0, min(x0 + CORE, e), min(z0 + CORE, s)


# ---------------------------------------------------------------------------------------------------------------- detection

def ortho(west, north, east, south, step=SCALE):
    """sRGB uint8 orthophoto on a local grid with `step` metres per pixel (cubic resampling), rows north to south."""
    from affine import Affine
    from pyproj import Transformer
    from rasterio.enums import Resampling
    from rasterio.warp import reproject
    import colori
    zoom, edge = colori.ZOOM, colori.EDGE
    size = 2 * edge / 2 ** zoom
    to_web = Transformer.from_crs(32633, 3857, always_xy=True)
    xs, ys = to_web.transform([ORIGIN_E + x for x in (west, east, west, east)], [ORIGIN_N - z for z in (north, north, south, south)])
    c0, c1 = (math.floor((v + edge) / size) for v in (min(xs), max(xs)))
    r0, r1 = (math.floor((edge - v) / size) for v in (max(ys), min(ys)))
    sheet = np.concatenate([np.concatenate([colori.tile(r, c) for c in range(c0, c1 + 1)], 1) for r in range(r0, r1 + 1)])
    out = np.zeros((3, round((south - north) / step), round((east - west) / step)), np.float32)
    pixel = size / 256
    reproject(np.moveaxis(sheet.astype(np.float32), 2, 0), out, src_crs="EPSG:3857", dst_crs="EPSG:32633", resampling=Resampling.cubic,
              src_transform=Affine(pixel, 0, c0 * size - edge, 0, -pixel, edge - r0 * size),
              dst_transform=Affine(step, 0, ORIGIN_E + west, 0, -step, ORIGIN_N - north))
    return np.clip(np.moveaxis(out, 0, 2), 0, 255).astype(np.uint8)


class Segmenter:
    def __init__(self, prompt="car"):
        import torch
        from transformers import Sam3Model, Sam3Processor
        sys.path.insert(0, str(ROOT / "scripts/facciate"))
        import proposte
        folder = proposte.checkpoint()
        self.torch = torch
        self.proc = Sam3Processor.from_pretrained(folder, local_files_only=True)
        self.model = Sam3Model.from_pretrained(folder, local_files_only=True, use_safetensors=True, dtype=torch.bfloat16).to("cuda").eval()
        self.text = self.proc(text=prompt, return_tensors="pt").to("cuda")

    def __call__(self, image):
        torch = self.torch
        w, h = image.size
        with torch.inference_mode():
            pix = self.proc(images=image, return_tensors="pt").pixel_values.to("cuda", self.model.dtype)
            vis = self.model.get_vision_features(pixel_values=pix)
            pred = self.model(vision_embeds=vis, input_ids=self.text.input_ids, attention_mask=self.text.attention_mask)
            scores = pred.pred_logits[0].float().sigmoid() * pred.presence_logits[0].float().sigmoid()
            keep = (scores > MIN_SCORE).nonzero().flatten()
            out = []
            if not len(keep):
                return out
            boxes = pred.pred_boxes[0][keep].float() * torch.tensor([w, h, w, h], device="cuda")
            masks = pred.pred_masks[0][keep].float().sigmoid()
            for k, i in enumerate(keep.tolist()):
                out.append({"score": float(scores[i]), "box": [float(v) for v in boxes[k].tolist()], "mask": masks[k]})
            return out


def car_shape(det, tile, scale):
    """Rotated rectangle of the 0.5 mask inside its box and the colour of the sunlit paint, in crop pixels."""
    import cv2
    torch = sys.modules["torch"]
    h, w = tile.shape[:2]
    x0, y0, x1, y1 = det["box"]
    bx0, by0, bx1, by1 = max(int(x0) - 3, 0), max(int(y0) - 3, 0), min(int(x1) + 4, w), min(int(y1) + 4, h)
    if bx1 <= bx0 or by1 <= by0:
        return None
    full = torch.nn.functional.interpolate(det["mask"][None, None], size=(h, w), mode="bilinear", align_corners=False)[0, 0]
    sub = (full[by0:by1, bx0:bx1] > 0.5).cpu().numpy().astype(np.uint8)
    contours, _ = cv2.findContours(sub, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None
    biggest = max(contours, key=cv2.contourArea)
    if len(biggest) < 3:
        return None
    (cx, cy), (rw, rh), angle = cv2.minAreaRect(biggest)
    pixels = tile[by0:by1, bx0:bx1][sub > 0].astype(np.float32)
    if len(pixels) < 8:
        return None
    light = pixels @ np.array([.2126, .7152, .0722], np.float32)
    # Not the dark glass and shadows below, nor the glints above.
    lo, hi = np.percentile(light, [35, 92])
    paint = pixels[(light >= lo) & (light <= hi)]
    rgb = np.median(paint if len(paint) else pixels, 0)
    long_side, short_side = max(rw, rh) * scale, min(rw, rh) * scale
    return {"cx": cx + bx0, "cy": cy + by0, "len": long_side, "wid": short_side, "ang": (angle if rw >= rh else angle + 90) % 180,
            "rgb": [int(round(v)) for v in rgb]}


def tile_positions(n, crop, stride):
    positions = list(range(0, max(n - crop, 0) + 1, stride))
    if positions[-1] + crop < n:
        positions.append(n - crop)
    return positions


def overlap(a, b):
    ax0, az0, ax1, az1 = a["bx"]
    bx0, bz0, bx1, bz1 = b["bx"]
    w, h = min(ax1, bx1) - max(ax0, bx0), min(az1, bz1) - max(az0, bz0)
    if w <= 0 or h <= 0:
        return 0.0
    return w * h / ((ax1 - ax0) * (az1 - az0) + (bx1 - bx0) * (bz1 - bz0) - w * h)


def merge(dets, threshold=0.4, near=1.2):
    """Crops overlap by half: the same car is found twice. Keep the best of each."""
    kept = []
    for d in sorted(dets, key=lambda d: -d["score"]):
        if any(overlap(d, k) > threshold or math.hypot(d["x"] - k["x"], d["z"] - k["z"]) < near for k in kept):
            continue
        kept.append(d)
    return kept


def rileva(limit=None):
    from PIL import Image
    DETECTIONS.mkdir(parents=True, exist_ok=True)
    todo = [b for b in blocks() if not (DETECTIONS / f"{b[0]}_{b[1]}_{b[2]}.json").exists()]
    print(len(todo), "blocchi da rilevare", flush=True)
    if limit is not None:
        todo = todo[:limit]
    if not todo:
        return
    segment = Segmenter()
    started = time.time()
    for done, (name, x0, z0, x1, z1) in enumerate(todo, 1):
        t0 = time.time()
        w, n, e, s = x0 - MARGIN, z0 - MARGIN, x1 + MARGIN, z1 + MARGIN
        picture = ortho(w, n, e, s)
        t1 = time.time()
        image = Image.fromarray(picture)
        width, height = image.size
        dets, crops = [], 0
        for cy in tile_positions(height, CROP, CROP // 2):
            for cx in tile_positions(width, CROP, CROP // 2):
                crops += 1
                window = image.crop((cx, cy, cx + CROP, cy + CROP))
                tile = picture[cy:cy + CROP, cx:cx + CROP]
                for d in segment(window):
                    bx0, by0, bx1, by1 = d["box"]
                    # An object cut by the edge of a crop is found whole in the next one.
                    if (bx0 < 3 and cx > 0) or (by0 < 3 and cy > 0) or (bx1 > CROP - 3 and cx + CROP < width) or (by1 > CROP - 3 and cy + CROP < height):
                        continue
                    g = car_shape(d, tile, SCALE)
                    if g is None:
                        continue
                    dets.append({"score": round(d["score"], 3), "x": round(w + (cx + g["cx"]) * SCALE, 2), "z": round(n + (cy + g["cy"]) * SCALE, 2),
                                 "len": round(g["len"], 2), "wid": round(g["wid"], 2), "ang": round(g["ang"], 1), "rgb": g["rgb"],
                                 "bx": [round(w + (cx + b) * SCALE, 2) if i % 2 == 0 else round(n + (cy + b) * SCALE, 2) for i, b in enumerate(d["box"])]})
        dets = [d for d in merge(dets) if x0 <= d["x"] < x1 and z0 <= d["z"] < z1]
        t2 = time.time()
        (DETECTIONS / f"{name}_{x0}_{z0}.json").write_text(json.dumps({"block": [name, x0, z0, x1, z1], "ortho_s": round(t1 - t0, 2),
                                                                      "sam_s": round(t2 - t1, 2), "crops": crops, "dets": dets}))
        print(f"{name} {x0} {z0}: ortofoto {t1 - t0:.1f} s, SAM {t2 - t1:.1f} s ({crops} ritagli), {len(dets)} auto; {done}/{len(todo)}, {time.time() - started:.0f} s", flush=True)


# ---------------------------------------------------------------------------------------------------------------- registration

def spostamenti():
    """Metres east and south from the outlines of the game to the orthophoto, on a grid of 50 m over every block (colori.py)."""
    import colori
    out = CACHE / "spostamenti.json"
    result = json.loads(out.read_text()) if out.exists() else {}
    houses = json.loads((DATA / "buildings.json").read_text())
    for name in ("collegamento", "ovest", "nord", "est", "rende"):
        houses += json.loads((DATA / f"{name}.json").read_text())["buildings"]
    centres = np.array([np.mean(h["ring"], 0) for h in houses])
    started = time.time()
    for name, x0, z0, x1, z1 in blocks():
        key = f"{name}_{x0}_{z0}"
        if key in result:
            continue
        xs, zs = np.arange(x0, x1 + 1, 50.0), np.arange(z0, z1 + 1, 50.0)
        grid = np.array([[x, z] for z in zs for x in xs])
        near = [houses[i] for i in np.flatnonzero((centres[:, 0] > x0 - 170) & (centres[:, 0] < x1 + 170) & (centres[:, 1] > z0 - 170) & (centres[:, 1] < z1 + 170))]
        offsets = colori.Sheet(near).offsets(grid) if len(near) >= 8 else np.full((len(grid), 2), np.nan)
        result[key] = {"x": xs.tolist(), "z": zs.tolist(), "houses": len(near),
                       "e": [None if np.isnan(v) else round(float(v), 2) for v in offsets[:, 0]], "s": [None if np.isnan(v) else round(float(v), 2) for v in offsets[:, 1]]}
        out.write_text(json.dumps(result))
        print(key, len(near), "case", f"{time.time() - started:.0f} s", flush=True)
    out.write_text(json.dumps(result))


# ---------------------------------------------------------------------------------------------------------------- export

BODIES = ["utilitaria", "compatta", "crossover", "familiare", "furgoncino"]
# Half length of the bodies of src/auto/modelli.ts, and their width.
LENGTH = [3.65, 4.30, 4.30, 4.57, 4.40]
WIDTH = [1.66, 1.80, 1.82, 1.80, 1.85]
PAINTS = ["bianco", "argento", "grigio", "grigio scuro", "nero", "blu", "rosso", "verde", "beige", "marrone", "giallo", "arancio", "bordeaux"]
KERB = {"street", "single", "avenue", "magna", "stadi", "umberto"}
PARKED = KERB | {"service", "aisle", "bus", "roundabout", "mancini"}
WEST, NORTH, UNIT = -3120, -6700, .125  # corner of `city` and step of the file, m


def load_game():
    """Roads with their style, and the outlines of the buildings, as the game has them."""
    from shapely.geometry import Polygon
    nets = [json.loads((DATA / "network.json").read_text())]
    houses = [h["ring"] for h in json.loads((DATA / "buildings.json").read_text())]
    outlines = list(houses)
    for name in ("collegamento", "ovest", "nord", "est", "rende"):
        zone = json.loads((DATA / f"{name}.json").read_text())
        nets.append(zone["network"])
        outlines += [h["ring"] for h in zone["buildings"]]
        outlines += [r[0] for r in zone.get("context", [])]
    styles = json.loads((DATA / "marciapiedi.json").read_text())["styles"]
    roads = [(np.array(path, float), width) for net in nets for path, width in net["roads"]]
    assert len(roads) == len(styles), (len(roads), len(styles))
    return roads, styles, [Polygon(r) for r in outlines if len(r) >= 3]


def shift_field():
    """The shift of the orthophoto at any point, from the grids of the blocks; holes are filled from the nearest valid node."""
    from scipy.spatial import cKDTree
    data = json.loads((CACHE / "spostamenti.json").read_text())
    nodes, values = [], []
    for block in data.values():
        for k, (x, z) in enumerate((x, z) for z in block["z"] for x in block["x"]):
            e, sft = block["e"][k], block["s"][k]
            if e is not None and sft is not None:
                nodes.append((x, z))
                values.append((e, sft))
    nodes, values = np.array(nodes), np.array(values)
    tree = cKDTree(nodes)

    def at(points):
        # Weighted by distance over the nearest nodes, so that the field is continuous across the blocks.
        d, i = tree.query(points, k=6)
        w = 1 / (d + 20) ** 2
        return (values[i] * w[..., None]).sum(1) / w.sum(1)[:, None]
    return at, len(nodes), len(data) * 49


def paint_classes(dets):
    """A paint for each car from the colour of its roof. Hue where there is some, else the lightness by quantiles, block by block.

    The orthophoto shows blue well (and the haze of the air is taken away first), but red and the rarer colours hardly: the share of
    those that the data lacks is made up by turning cars chosen by chance into them, so that the paints keep the proportions of the traffic.
    """
    rgb = np.array([d["rgb"] for d in dets], float)
    grey = np.median(rgb[(rgb.max(1) - rgb.min(1)) / np.maximum(rgb.max(1), 1) < .08], 0)
    rgb = rgb / (grey / grey.mean())
    peak, low = rgb.max(1), rgb.min(1)
    chroma = (peak - low) / np.maximum(peak, 1)
    hue = np.degrees(np.arctan2(np.sqrt(3) * (rgb[:, 1] - rgb[:, 2]), 2 * rgb[:, 0] - rgb[:, 1] - rgb[:, 2])) % 360
    light = rgb @ np.array([.2126, .7152, .0722])
    out = np.zeros(len(dets), int)
    colored = np.zeros(len(dets), bool)
    for i in np.flatnonzero((chroma > .22) & (peak > 70)):
        h = hue[i]
        cls = 6 if (h < 20 or h >= 330) else 11 if h < 45 else 10 if h < 70 else 7 if 70 <= h < 170 else 5 if 190 <= h < 260 else None
        if cls is not None:
            out[i], colored[i] = cls, True
    # The grey ones, by lightness: the shares of white, silver, grey, dark grey and black among the cars without a colour.
    shares = np.cumsum([30, 14, 10, 4, 17]) / 75
    keys = np.array([d["block"] for d in dets])
    for key in set(keys):
        mine = np.flatnonzero((keys == key) & ~colored)
        group = mine if len(mine) >= 40 else np.flatnonzero(~colored)
        rank = dict(zip(group, np.argsort(np.argsort(light[group])) / max(len(group) - 1, 1)))
        for i in mine:
            out[i] = min(int(np.searchsorted(shares, 1 - rank[i], side="right")), 4)
    # What the orthophoto does not show: red and the rarer colours, to the shares of the traffic.
    target = {6: .08, 7: .03, 8: .02, 9: .01, 10: .01, 11: .005, 12: .005}
    rng = np.random.default_rng(11)
    pool = np.flatnonzero(out <= 4)
    draw = rng.random(len(dets))
    edge = 0.0
    for cls, share in target.items():
        want = max(0.0, share - (out == cls).mean())
        chance = want * len(dets) / max(len(pool), 1)
        take = pool[(draw[pool] >= edge) & (draw[pool] < edge + chance)]
        out[take] = cls
        edge += chance
    return out


def esporta():
    from shapely import STRtree
    from shapely.geometry import LineString, Point, Polygon, box
    from scipy.spatial import cKDTree
    from rasterio.features import rasterize
    from affine import Affine
    started = time.time()
    roads, styles, buildings = load_game()
    field, valid, total = shift_field()
    print(f"spostamenti validi {valid}/{total} nodi", flush=True)
    dets = []
    for f in sorted(DETECTIONS.glob("*.json")):
        block = json.loads(f.read_text())
        for d in block["dets"]:
            d["block"] = f.stem
            dets.append(d)
    print(len(dets), "rilevamenti", flush=True)
    dets = [d for d in dets if d["score"] >= .4 and 2.3 <= d["len"] <= 7.2 and 1.1 <= d["wid"] <= 3.6]
    pts = np.array([[d["x"], d["z"]] for d in dets])
    base = pts - field(pts)
    print(len(dets), "auto plausibili; spostamento medio", np.median(field(pts), 0).round(2), flush=True)

    # The roads, as short pieces with their direction, half width and style.
    pieces = []
    for (path, width), style in zip(roads, styles):
        if style not in PARKED or width < 3:
            continue
        for a, b in zip(path[:-1], path[1:]):
            length = np.hypot(*(b - a))
            if length > 0:
                pieces.append((a, (b - a) / length, length, width / 2, style))
    A = np.array([p[0] for p in pieces]); D = np.array([p[1] for p in pieces]); Ln = np.array([p[2] for p in pieces])
    HW = np.array([p[3] for p in pieces]); KIND = np.array([p[4] in KERB for p in pieces])
    samples, owner = [], []
    for i, (a, d, length, *_ ) in enumerate(pieces):
        for t in np.arange(0, length + 1.5, 1.5):
            samples.append(a + d * min(t, length)); owner.append(i)
    tree = cKDTree(np.array(samples)); owner = np.array(owner)

    def nearest(points):
        """Piece, distance along it, signed distance to its axis (positive to the right of its direction)."""
        _, k = tree.query(points, k=4)
        best = np.full(len(points), -1); lateral = np.zeros(len(points)); gap = np.full(len(points), np.inf); direction = np.zeros(len(points), int)
        for j in range(k.shape[1]):
            i = owner[k[:, j]]
            u = points - A[i]
            t = np.clip((u * D[i]).sum(1), 0, Ln[i])
            off = u - D[i] * t[:, None]
            dist = np.hypot(*off.T)
            side = D[i][:, 0] * u[:, 1] - D[i][:, 1] * u[:, 0]
            better = dist < gap
            best[better], gap[better], lateral[better] = i[better], dist[better], np.where(side[better] >= 0, dist[better], -dist[better])
        return best, lateral

    # Rasters of the lanes where cars park and of the buildings, for the second shift.
    def lanes(x0, z0, x1, z1):
        shapes = []
        for i in np.flatnonzero(KIND & (HW >= 2.6)):
            a, d = A[i], D[i]
            if not (x0 - 20 < a[0] < x1 + 20 and z0 - 20 < a[1] < z1 + 20):
                continue
            line = LineString([a, a + d * Ln[i]])
            band = line.buffer(HW[i] - .25, cap_style=2).difference(line.buffer(max(HW[i] - 2.5, .5), cap_style=2))
            shapes.append((band, 1))
        return shapes
    tree_b = STRtree(buildings)

    keys = sorted({d["block"] for d in dets})
    shifts = {}
    for key in keys:
        name, bx, bz = key.rsplit("_", 2)[0], *map(int, key.rsplit("_", 2)[1:])
        idx = [i for i, d in enumerate(dets) if d["block"] == key and d["score"] >= .5]
        if len(idx) < 25:
            continue
        x0, z0, x1, z1 = bx - 8, bz - 8, bx + CORE + 8, bz + CORE + 8
        res = .5
        transform = Affine(res, 0, x0, 0, res, z0)
        shape = (int((z1 - z0) / res), int((x1 - x0) / res))
        band = rasterize(lanes(x0, z0, x1, z1) or [(box(0, 0, 1, 1), 0)], shape, transform=transform, dtype="uint8")
        local = box(x0, z0, x1, z1)
        built = rasterize([(buildings[j], 1) for j in tree_b.query(local)] or [(box(0, 0, 1, 1), 0)], shape, transform=transform, dtype="uint8")
        q = base[idx]
        best, score0 = (0, 0), None
        table = {}
        for dx in np.arange(-3, 3.01, .5):
            for dz in np.arange(-3, 3.01, .5):
                c = np.floor((q + [dx, dz] - [x0, z0]) / res).astype(int)
                ok = (c[:, 0] >= 0) & (c[:, 0] < shape[1]) & (c[:, 1] >= 0) & (c[:, 1] < shape[0])
                v = np.zeros(len(q))
                v[ok] = band[c[ok, 1], c[ok, 0]] - 2.0 * built[c[ok, 1], c[ok, 0]]
                table[(dx, dz)] = v.sum() - .08 * len(q) * (dx * dx + dz * dz) / 9
        score0 = table[(0.0, 0.0)]
        best = max(table, key=table.get)
        if table[best] - score0 > max(4, .03 * len(idx)):
            shifts[key] = best
    print(f"secondo spostamento in {len(shifts)} blocchi di {len(keys)}:", {k: v for k, v in list(shifts.items())[:6]}, flush=True)
    if shifts:
        print("   mediana", np.median(np.array(list(shifts.values())), 0), "p90", np.percentile(np.hypot(*np.array(list(shifts.values())).T), 90).round(2), flush=True)
    block_centres = np.array([[int(k.rsplit("_", 2)[1]) + CORE / 2, int(k.rsplit("_", 2)[2]) + CORE / 2] for k in shifts])
    if len(shifts):
        sv = np.array(list(shifts.values()))
        extra_tree = cKDTree(block_centres)

        def second(points):
            d, i = extra_tree.query(points, k=min(4, len(sv)))
            w = 1 / (d + 60) ** 2
            return (sv[i] * w[..., None]).sum(1) / w.sum(1)[:, None]
        q = base + second(base)
    else:
        q = base
    print("registrate", len(q), f"{time.time() - started:.0f} s", flush=True)

    # Where do they stand now?
    piece, lateral = nearest(q)
    along = np.array([D[i] for i in piece]); roadangle = np.degrees(np.arctan2(along[:, 1], along[:, 0])) % 180
    half = HW[piece]; kerbed = KIND[piece]
    inside = np.array([any(b.contains(Point(p)) for b in (buildings[j] for j in tree_b.query(Point(p).buffer(.5)))) for p in q])
    print("dentro gli edifici:", int(inside.sum()), flush=True)
    keep = ~inside
    angle = np.array([d["ang"] for d in dets], float)
    delta = (angle - roadangle + 90) % 180 - 90
    near = np.abs(lateral) < half + 4
    kerb_zone = near & kerbed & (np.abs(lateral) >= half - 2.9) & (np.abs(lateral) <= half + 1.0)
    middle = near & (np.abs(lateral) < half - 2.9) & (half >= 3.0)
    print("sul bordo:", int((kerb_zone & keep).sum()), " in mezzo alla carreggiata:", int((middle & keep).sum()), flush=True)
    keep &= ~middle
    # Roundabouts, their aprons included, and the junctions: a car is there only when it is parked along the kerb of one of the arms.
    along_kerb = kerb_zone & (np.abs(delta) < 16)
    circles = []
    for (path, width), style in zip(roads, styles):
        if style == "roundabout" and len(path) > 2:
            circles.append(Polygon(path).buffer(width / 2))
    in_circle = np.zeros(len(q), bool)
    if circles:
        tree_c = STRtree(circles)
        for i, p in enumerate(q):
            in_circle[i] = any(circles[j].contains(Point(p)) for j in tree_c.query(Point(p)))
    # The three round places of the west, drawn by hand in src/streets.ts.
    for cx, cz, radius in ((-1381, -2259, 34), (-1810, -2340, 24), (-2285, -2155, 25)):
        in_circle |= np.hypot(q[:, 0] - cx, q[:, 1] - cz) < radius
    meeting = {}
    for k, ((path, width), style) in enumerate(zip(roads, styles)):
        if style in PARKED | {"motorway"} and width >= 3:
            for v, p in enumerate(path):
                meeting.setdefault((round(p[0] * 2), round(p[1] * 2)), []).append(1 if v in (0, len(path) - 1) else 2)
    junctions = np.array([[a / 2, b / 2] for (a, b), hits in meeting.items() if sum(hits) >= 3])
    near_junction = cKDTree(junctions).query(q)[0] < 6.0 if len(junctions) else np.zeros(len(q), bool)
    print("nelle rotatorie:", int((in_circle & keep).sum()), " agli incroci (senza essere in fila al bordo):", int((near_junction & ~along_kerb & keep).sum()), flush=True)
    keep &= ~in_circle
    keep &= ~(near_junction & ~along_kerb)
    heading = angle.copy()
    parallel = kerb_zone & (np.abs(delta) < 16)
    crossed = near & (np.abs(np.abs(delta) - 90) < 16) & ~parallel & (np.abs(lateral) < half + 4)
    heading[parallel] = roadangle[parallel]
    heading[crossed] = (roadangle[crossed] + 90) % 180
    # Front: along the lane on the right of the direction of the road, against it on the left.
    front = heading.copy()
    left = lateral < 0
    front[parallel] = np.where(left[parallel], heading[parallel] + 180, heading[parallel])
    qq = q.copy()
    # A car on the kerb stands inside the lane: 1.1 m from the kerb line.
    for i in np.flatnonzero(parallel & keep):
        want = np.sign(lateral[i]) * np.clip(abs(lateral[i]), half[i] - 2.2, half[i] - 1.0)
        # `lateral` is positive to the right of the direction (dx, dz), which is towards (-dz, dx).
        qq[i] = q[i] + np.array([-along[i][1], along[i][0]]) * (want - lateral[i])
    # Rows in a lot or across a street share their heading.
    free = keep & ~parallel
    pts_free = np.flatnonzero(free)
    row = cKDTree(qq[pts_free])
    parent = {int(i): int(i) for i in pts_free}

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for a, b in row.query_pairs(6.0):
        i, j = int(pts_free[a]), int(pts_free[b])
        if abs((heading[i] - heading[j] + 90) % 180 - 90) < 20:
            parent[find(i)] = find(j)
    groups = {}
    for i in pts_free:
        groups.setdefault(find(int(i)), []).append(int(i))
    rng = np.random.default_rng(7)
    for members in groups.values():
        if len(members) >= 3:
            mean = np.degrees(np.arctan2(np.mean(np.sin(np.radians(2 * heading[members]))), np.mean(np.cos(np.radians(2 * heading[members]))))) / 2 % 180
            heading[members] = mean
        flip = 180 * rng.integers(0, 2)
        for i in members:
            front[i] = heading[i] + flip
    # Body from the length, paint from the roof.
    length = np.array([d["len"] for d in dets])
    paint = paint_classes(dets)
    order = np.argsort(np.argsort(length)) / (len(length) - 1)
    body = np.zeros(len(dets), int)
    for i in range(len(dets)):
        u, r = order[i], (hash((round(dets[i]["x"] * 10), round(dets[i]["z"] * 10))) % 1000) / 1000
        if u < .34:
            body[i] = 0
        elif u < .77:
            body[i] = 1 if r < .61 else 2
        else:
            van = paint[i] in (0, 1, 2) and r < .62
            body[i] = 4 if van else 3
    # Clearance: the best detection first, 0.3 m between the rectangles.
    chosen = []
    candidates = [i for i in np.argsort([-d["score"] for d in dets]) if keep[i]]
    cells = {}
    def rectangle(i):
        a = math.radians(front[i]); c, sn = math.cos(a), math.sin(a)
        h, w = LENGTH[body[i]] / 2 + .15, WIDTH[body[i]] / 2 + .15
        return qq[i], np.array([c, sn]), np.array([-sn, c]), h, w
    def apart(i, j):
        pi, ui, vi, hi, wi = rectangle(i); pj, uj, vj, hj, wj = rectangle(j)
        for axis in (ui, vi, uj, vj):
            ri = hi * abs(axis @ ui) + wi * abs(axis @ vi); rj = hj * abs(axis @ uj) + wj * abs(axis @ vj)
            if abs(axis @ (pj - pi)) > ri + rj:
                return True
        return False
    for i in candidates:
        key = (int(qq[i][0] // 6), int(qq[i][1] // 6))
        if any(not apart(i, j) for dx in (-1, 0, 1) for dz in (-1, 0, 1) for j in cells.get((key[0] + dx, key[1] + dz), [])):
            continue
        cells.setdefault(key, []).append(i)
        chosen.append(i)
    print(f"dopo gli spazi di 0,3 m: {len(chosen)} auto di {int(keep.sum())}", flush=True)

    chosen = np.array(sorted(chosen, key=lambda i: (int(qq[i][1] // 60), int(qq[i][0] // 60), qq[i][0])))
    x = np.round((qq[chosen, 0] - WEST) / UNIT).astype(int); z = np.round((qq[chosen, 1] - NORTH) / UNIT).astype(int)
    ok = (x >= 0) & (x < 65536) & (z >= 0) & (z < 65536)
    chosen, x, z = chosen[ok], x[ok], z[ok]
    heading_byte = (np.round((front[chosen] % 360) / 360 * 256).astype(int)) % 256
    flags = body[chosen] | (paint[chosen] << 3)
    blob = np.concatenate([np.frombuffer(x.astype("<u2").tobytes(), np.uint8), np.frombuffer(z.astype("<u2").tobytes(), np.uint8),
                           heading_byte.astype(np.uint8), flags.astype(np.uint8)])
    (DATA / "auto.bin").write_bytes(blob.tobytes())
    np.savez(CACHE / "auto.npz", position=qq[chosen], front=front[chosen], body=body[chosen], paint=paint[chosen], seen=np.array([[d["x"], d["z"]] for d in dets])[chosen])
    meta = {"version": 1, "cars": int(len(chosen)), "origin": [WEST, NORTH], "step_m": UNIT, "heading_steps": 256, "bodies": BODIES, "paints": PAINTS,
            "layout": "x:u16, z:u16, heading:u8, flags:u8 (body in bits 0-2, paint in bits 3-6); one column after the other",
            "source": "AGEA orthophoto 2024 (CC BY 4.0), SAM 3.1 prompt 'car', score >= 0.4; see scripts/auto.py",
            "counts": {"bodies": np.bincount(body[chosen], minlength=5).tolist(), "paints": np.bincount(paint[chosen], minlength=13).tolist()}}
    (DATA / "auto.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False))
    print("scritte", len(chosen), "auto,", len(blob), "byte;", f"{time.time() - started:.0f} s", flush=True)


AREAS = [("galluppi", -885, -1150), ("misasi", -833, -1483), ("caloprese", -845, -1824), ("bilotti", -586, -1418), ("corso", -432, -1000),
         ("isonzo", -500, -650), ("telesio", 100, 250), ("centro storico est", 150, -100), ("mancini autostazione", -295, -1450),
         ("mancini popilia", -372, -1917), ("citta 2000 centro", -1390, -2250), ("citta 2000 sud", -1300, -2350), ("stadi", -2244, -2191),
         ("serra spiga", -1993, -1582), ("popilia", -270, -2640), ("vaglio lise", -101, -3143), ("torre alta", -700, -3500),
         ("caduti di razza", -300, -3800), ("casali", 700, 150), ("casali palasport", 879, 169)]


def confronto(positions=None):
    """Cars of the export against the detections of score 0.5 in the 20 squares of 150 m of the review of the detector."""
    field, _, _ = shift_field()
    seen = np.array([[d["x"], d["z"]] for f in DETECTIONS.glob("*.json") for d in json.loads(f.read_text())["dets"] if d["score"] >= .5])
    detected = seen - field(seen)
    cars = np.load(CACHE / "auto.npz")["position"] if positions is None else np.array(positions)
    inside = lambda p, x, z: (abs(p[:, 0] - x) <= 75) & (abs(p[:, 1] - z) <= 75)
    total = [0, 0]
    for name, x, z in AREAS:
        a, b = int(inside(detected, x, z).sum()), int(inside(cars, x, z).sum())
        total[0] += a; total[1] += b
        print(f"{name:24s} rilevate {a:4d}  nel gioco {b:4d}  {100 * (b - a) / max(a, 1):+5.0f}%")
    print(f"{'totale':24s} rilevate {total[0]:4d}  nel gioco {total[1]:4d}  {100 * (total[1] - total[0]) / total[0]:+5.0f}%")


def scarti(moves):
    """Displacement from the same detection on the registered orthophoto, before and after clearing the entrances."""
    observed = [m for m in moves if "detection" in m]
    if not observed:
        print("Nessuna auto rilevata fra quelle spostate")
        return
    with np.load(CACHE / "auto.npz") as data:
        indices = [m["detection"] for m in observed]
        seen = data["seen"][indices]
        packed = np.fromfile(DATA / "auto.bin", "<u2", count=2 * len(data["seen"])).reshape(2, -1).T
        if not np.allclose(packed * UNIT + [WEST, NORTH], data["position"], rtol=0, atol=UNIT / 2):
            raise ValueError("auto.npz e auto.bin non corrispondono")
    field, _, _ = shift_field()
    registered = seen - field(seen)
    for key, label in [("before", "prima"), ("after", "dopo")]:
        distance = np.linalg.norm(np.array([m[key] for m in observed]) - registered, axis=1)
        print(f"{label} · {len(distance)} auto · mediana {np.median(distance):.2f} m · 90° percentile {np.quantile(distance, .9):.2f} m")


def vista(cx, cz, half=70):
    """The orthophoto with the roads and outlines of the game and the exported cars drawn over it, to look at the registration."""
    from PIL import Image, ImageDraw
    roads, styles, buildings = load_game()
    field, _, _ = shift_field()
    data = np.load(CACHE / "auto.npz")
    scale = 8
    picture = Image.fromarray(ortho(cx - half, cz - half, cx + half, cz + half, 1 / scale)).convert("RGB")
    draw = ImageDraw.Draw(picture, "RGBA")
    shift = field(np.array([[cx, cz]]))[0]
    to_px = lambda p: ((p[0] + shift[0] - (cx - half)) * scale, (p[1] + shift[1] - (cz - half)) * scale)
    for b in buildings:
        x0, z0, x1, z1 = b.bounds
        if x1 > cx - half and x0 < cx + half and z1 > cz - half and z0 < cz + half:
            draw.polygon([to_px(p) for p in b.exterior.coords], outline=(255, 160, 0, 255))
    for (path, width), style in zip(roads, styles):
        if style in ("steps", "paving", "base") or not ((path[:, 0] > cx - half - 30) & (path[:, 0] < cx + half + 30) & (path[:, 1] > cz - half - 30) & (path[:, 1] < cz + half + 30)).any():
            continue
        draw.line([to_px(p) for p in path], fill=(0, 200, 255, 220), width=2)
        for sgn in (-1, 1):
            d = np.gradient(path, axis=0); n = np.stack([-d[:, 1], d[:, 0]], 1); n /= np.maximum(np.hypot(*n.T), 1e-9)[:, None]
            draw.line([to_px(p) for p in path + sgn * n * width / 2], fill=(0, 120, 255, 160), width=1)
    for p, f, b, pc in zip(data["position"], data["front"], data["body"], data["paint"]):
        if abs(p[0] - cx) > half or abs(p[1] - cz) > half:
            continue
        a = math.radians(f); u = np.array([math.cos(a), math.sin(a)]); v = np.array([-u[1], u[0]])
        h, w = LENGTH[b] / 2, WIDTH[b] / 2
        corners = [p + u * h + v * w, p + u * h - v * w, p - u * h - v * w, p - u * h + v * w]
        draw.polygon([to_px(c) for c in corners], outline=(0, 255, 0, 255))
        draw.line([to_px(p), to_px(p + u * h)], fill=(255, 0, 0, 255), width=2)
    picture.save(CACHE / "vista.png")
    print("scritto", CACHE / "vista.png")


if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) > 1 else "tutto"
    limit = int(sys.argv[sys.argv.index("--limite") + 1]) if "--limite" in sys.argv else None
    if command in ("rileva", "tutto"):
        rileva(limit)
    if command in ("spostamenti", "tutto"):
        spostamenti()
    if command in ("esporta", "tutto"):
        esporta()
    if command == "confronto":
        confronto(json.loads(Path(sys.argv[2]).read_text()) if len(sys.argv) > 2 else None)
    if command == "scarti":
        scarti(json.loads(Path(sys.argv[2]).read_text()))
    if command == "vista":
        vista(float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]) if len(sys.argv) > 4 else 70)
