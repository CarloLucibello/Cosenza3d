# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "huggingface-hub>=1.0", "numpy>=2.0", "opencv-python-headless>=4.10", "pillow>=11",
#   "torch==2.12.1", "torchvision==0.27.1", "transformers==5.22.2",
# ]
# ///
"""Openings and obstacles on a photo or a rectified elevation, as instance masks, with SAM 3.1.

uv run --script scripts/facciate/proposte.py <image>... [--soglia 0.3] [--rifai]

One JSON per image in .cache/facciate/proposte/<sha256[:16]>-<revision[:8]>.json, keyed by the file bytes and the model
revision. It is reused when it was made with the same threshold and prompts; --rifai recomputes it. The model loads only
when some image needs computing, and fetches the checkpoint (about 1.7 GB, license on its model card) when it is not
in the Hugging Face cache. Pixels are those of the image as displayed (EXIF orientation applied), origin top left.
"""

import argparse
import hashlib
import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / ".cache/facciate/proposte"
MODEL = "unsloth/sam3.1"
REVISION = "cd3538905f98152ba184d2791fc5aa5d06e2ae45"
FILES = ["config.json", "merges.txt", "model.safetensors", "processor_config.json",
         "special_tokens_map.json", "tokenizer.json", "tokenizer_config.json", "vocab.json"]

# One English prompt per class, picked among several wordings on photos with a known wall. "entrance door" because
# plain "door" also fires on cars and windows; "roller shutter" fires on window blinds too, but scores them lower.
# The order is the tie-break in the output.
CLASSES = {
    "finestra": "window",
    "porta": "entrance door",
    "balcone": "balcony",
    "vetrina": "storefront",
    "serranda": "roller shutter",
    "tenda": "awning",
    "arco": "arched opening",
    "auto": "car",
    "albero": "tree",
    "persona": "person",
    "palo": "pole",
}
# The sky is one region, not an instance: only its lower edge is kept, column by column, for the search of the camera.
SKY = "sky"
PROMPTS = CLASSES | {"cielo": SKY}
COLUMNS = 160
SOGLIA = 0.3
# Duplicates of one class: mask IoU above DUP_IOU, or a mask almost inside a larger one of comparable size
# (a window and its shutter box, a balcony and its railing).
DUP_IOU, DUP_INSIDE, DUP_RATIO = 0.5, 0.85, 0.3
VERTICES = (4, 24)
WORK_SIDE = 1024  # contours are traced on a copy no larger than this, then scaled back


def fingerprint(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def target(sha):
    return OUT / f"{sha[:16]}-{REVISION[:8]}.json"


def fresh(file, soglia):
    try:
        data = json.loads(file.read_text())
    except (OSError, ValueError):
        return False
    return (data.get("modello", {}).get("revisione") == REVISION and data.get("soglia") == soglia
            and data.get("prompt") == PROMPTS)


def checkpoint():
    os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
    from huggingface_hub import snapshot_download
    for offline in (True, False):
        try:
            folder = Path(snapshot_download(MODEL, revision=REVISION, allow_patterns=FILES,
                                            local_files_only=offline, token=False))  # public model: send no credentials
        except Exception:
            if not offline:
                raise
            continue
        if all((folder / f).exists() for f in FILES):
            return folder
    raise SystemExit(f"checkpoint {MODEL}@{REVISION[:8]} incompleto")


class Segmenter:
    def __init__(self):
        os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
        import torch
        from transformers import Sam3Model, Sam3Processor

        t = time.perf_counter()
        self.torch = torch
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        folder = checkpoint()
        self.processor = Sam3Processor.from_pretrained(folder, local_files_only=True)
        # bfloat16 is the checkpoint precision; CPUs run float32 faster
        dtype = torch.bfloat16 if self.device == "cuda" else torch.float32
        self.model = Sam3Model.from_pretrained(folder, local_files_only=True, use_safetensors=True, dtype=dtype)
        self.model.to(self.device).eval()
        self.text = {c: self.processor(text=p, return_tensors="pt").to(self.device) for c, p in PROMPTS.items()}
        self.load_s = time.perf_counter() - t

    def sync(self):
        if self.device == "cuda":
            self.torch.cuda.synchronize()

    def run(self, image, soglia):
        """Objects of one RGB PIL image, best first, and the lower edge of its sky, in pixels of the image."""
        torch = self.torch
        w, h = image.size
        found = []
        regions = {}
        with torch.inference_mode():
            pixels = self.processor(images=image, return_tensors="pt").pixel_values
            vision = self.model.get_vision_features(pixel_values=pixels.to(self.device, self.model.dtype))
            for classe, text in self.text.items():
                pred = self.model(vision_embeds=vision, input_ids=text.input_ids, attention_mask=text.attention_mask)
                scores = pred.pred_logits[0].float().sigmoid()
                if pred.presence_logits is not None:
                    scores = scores * pred.presence_logits[0].float().sigmoid()
                if classe in ("cielo", "albero"):
                    sure = pred.pred_masks[0][scores > 0.3].float().sigmoid()
                    regions[classe] = sure.amax(0) if len(sure) else torch.zeros_like(pred.pred_masks[0][0]).float()
                if classe == "cielo":
                    continue
                keep = (scores > soglia).nonzero().flatten()
                if not len(keep):
                    continue
                scores, boxes = scores[keep], pred.pred_boxes[0][keep].float()
                probs = pred.pred_masks[0][keep].float().sigmoid()
                for i in dedupe(scores, probs > 0.5):
                    found.append(describe(self, classe, scores[i], boxes[i], probs[i], w, h))
        found.sort(key=lambda o: (-o["punteggio"], list(CLASSES).index(o["classe"]), o["riquadro"]))
        return found, horizon(self, regions["cielo"], regions["albero"], h)


def horizon(seg, sky, trees, h):
    """Lowest sky of every column, 0 without sky, and whether a tree stands under it."""
    size = (min(h, WORK_SIDE), COLUMNS)
    grow = lambda m: seg.torch.nn.functional.interpolate(m[None, None], size=size, mode="bilinear", align_corners=False)[0, 0].cpu().numpy()
    sky, trees = grow(sky) > 0.5, grow(trees) > 0.5
    rows = [int(c.nonzero()[0][-1]) + 1 if c.any() else 0 for c in sky.T]
    under = [bool(trees[r : r + max(4, size[0] // 50), i].mean() > 0.4) if r < size[0] else False for i, r in enumerate(rows)]
    return {"y": [round(r * h / size[0], 1) for r in rows], "albero": [int(v) for v in under]}


def dedupe(scores, masks):
    """Indices to keep, best score first; masks are boolean (n, H, W)."""
    flat = masks.flatten(1).float()
    inter = (flat @ flat.T).cpu().numpy()
    area = flat.sum(1).cpu().numpy()
    best = scores.cpu().numpy()
    keep = []
    for i in sorted(range(len(best)), key=lambda i: (-best[i], i)):
        for j in keep:
            small, large = sorted((area[i], area[j]))
            if not large:
                continue
            if inter[i, j] > DUP_IOU * (area[i] + area[j] - inter[i, j]) or (
                    small > DUP_RATIO * large and inter[i, j] > DUP_INSIDE * small):
                break
        else:
            keep.append(i)
    return keep


def describe(seg, classe, score, box, prob, w, h):
    import numpy as np

    torch = seg.torch
    x0, y0, x1, y1 = (float(v) for v in (box * torch.tensor([w, h, w, h], device=box.device)).clamp(min=0).tolist())
    x0, x1, y0, y1 = min(x0, w), min(x1, w), min(y0, h), min(y1, h)
    scale = min(1.0, WORK_SIDE / max(w, h))
    size = (max(round(h * scale), 1), max(round(w * scale), 1))
    soft = torch.nn.functional.interpolate(prob[None, None], size=size, mode="bilinear", align_corners=False)[0, 0]
    contour = trace((soft > 0.5).cpu().numpy().astype(np.uint8))
    solo_riquadro = contour is None
    if solo_riquadro:
        contour = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    else:
        contour = [(x / scale, y / scale) for x, y in contour]
    return {"classe": classe, "punteggio": round(float(score), 3),
            "riquadro": [round(v, 1) for v in (x0, y0, x1, y1)], "soloRiquadro": solo_riquadro,
            "contorno": [[min(max(round(x), 0), w), min(max(round(y), 0), h)] for x, y in contour]}


def trace(mask):
    """Largest outer component of a 0/1 mask as a simplified clockwise polygon, or None when the mask is empty."""
    import cv2
    import numpy as np

    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None
    outline = max(contours, key=cv2.contourArea)
    perimeter = cv2.arcLength(outline, True)
    if perimeter < 4:
        return None
    eps = 0.012 * perimeter
    while True:
        poly = cv2.approxPolyDP(outline, eps, True)[:, 0, :]
        if len(poly) <= VERTICES[1]:
            break
        eps *= 1.15
    if len(poly) < VERTICES[0]:
        poly = cv2.boxPoints(cv2.minAreaRect(outline))
    poly = np.asarray(poly, dtype=np.float64)
    x, y = poly[:, 0], poly[:, 1]
    if np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)) < 0:
        poly = poly[::-1]
    start = min(range(len(poly)), key=lambda i: (poly[i][1], poly[i][0]))
    poly = np.roll(poly, -start, axis=0)
    return [tuple(p) for p in poly.tolist()]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("immagini", nargs="+", type=Path)
    ap.add_argument("--soglia", type=float, default=SOGLIA, help="punteggio minimo (default %(default)s)")
    ap.add_argument("--rifai", action="store_true", help="ricalcola anche se la cache è valida")
    args = ap.parse_args()
    if not 0 < args.soglia < 1:
        sys.exit("--soglia deve stare fra 0 e 1")
    missing = [p for p in args.immagini if not p.is_file()]
    if missing:
        sys.exit("non trovo: " + ", ".join(map(str, missing)))

    jobs = {}
    for path in args.immagini:
        sha = fingerprint(path)
        file = target(sha)
        if file.exists() and not args.rifai and fresh(file, args.soglia):
            print(f"{path.name}: in cache ({file.name})")
        else:
            jobs.setdefault(sha, (path, file))
    if not jobs:
        return

    from PIL import Image, ImageOps

    seg = Segmenter()
    print(f"modello caricato in {seg.load_s:.1f} s su {seg.device}")
    OUT.mkdir(parents=True, exist_ok=True)
    first = True
    for sha, (path, file) in jobs.items():
        try:
            image = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
        except OSError as e:
            sys.exit(f"{path}: immagine non leggibile ({e})")
        if first and seg.device == "cuda":  # CUDA initialisation stays out of the timer
            seg.run(Image.new("RGB", (64, 64)), args.soglia)
            seg.torch.cuda.reset_peak_memory_stats()
        first = False
        seg.sync()
        t = time.perf_counter()
        objects, cielo = seg.run(image, args.soglia)
        seg.sync()
        ms = round(1000 * (time.perf_counter() - t))
        data = {"sha256": sha, "modello": {"id": MODEL, "revisione": REVISION}, "soglia": args.soglia,
                "prompt": PROMPTS, "size": list(image.size), "ms": ms, "cielo": cielo, "oggetti": objects}
        tmp = file.with_name(f".{file.name}.{os.getpid()}.tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
        os.replace(tmp, file)
        print(f"{path.name}: {len(objects)} oggetti, {ms} ms ({file.name})")
    if seg.device == "cuda":
        print(f"memoria GPU massima {seg.torch.cuda.max_memory_allocated() / 2**20:.0f} MiB")


if __name__ == "__main__":
    main()
