# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2", "opencv-python-headless>=4.10"]
# ///
"""Photographs of the catalogue that are the same shot, cropped or saved again, or a burst from one spot: docs/riferimenti/confronti/doppioni.json.

Two crops of one shot are one observation: they must not confirm each other. Run after `npm run riferimenti -- --scarica`.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from itertools import combinations
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
CACHE, OUT = ROOT / ".cache/riferimenti", ROOT / "docs/riferimenti/confronti/doppioni.json"
SIDE = 800  # working size, px
SAME, BURST = .98, .93  # correlation of the overlap: one shot, or shots a moment apart from the same spot
images, features = {}, {}


def load(item):
    name, path = item
    grey = cv2.imread(str(path), cv2.IMREAD_GRAYSCALE)
    if grey is None:
        return name, None, None
    k = SIDE / max(grey.shape)
    grey = cv2.resize(grey, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    points, marks = cv2.SIFT_create(700).detectAndCompute(grey, None)
    if marks is None or len(marks) < 30:
        return name, grey, None
    marks = np.sqrt(marks / (marks.sum(1, keepdims=True) + 1e-7))
    return name, grey, (np.float32([p.pt for p in points]), marks.astype(np.float32))


def correlation(a, b, move):
    """How alike the two pictures are where they overlap, once one is laid on the other."""
    warped = cv2.warpAffine(a, move, b.shape[::-1], borderValue=0)
    mask = cv2.warpAffine(np.full(a.shape, 255, np.uint8), move, b.shape[::-1]) == 255
    if mask.mean() < .08:
        return 0, 0
    p, q = (cv2.GaussianBlur(v, (0, 0), 1.2)[mask].astype(np.float32) for v in (warped, b))
    return (float(np.corrcoef(p, q)[0, 1]) if p.std() and q.std() else 0), float(mask.mean())


def compare(pair):
    a, b = pair
    (pa, da), (pb, db) = features[a], features[b]
    near = np.argsort(-(da @ db.T), axis=1)[:, :2]
    best = np.take_along_axis(da @ db.T, near, 1)
    good = np.sqrt(np.maximum(0, 2 - 2 * best[:, 0])) < .75 * np.sqrt(np.maximum(1e-9, 2 - 2 * best[:, 1]))
    if good.sum() < 25:
        return None
    src, dst = pa[good], pb[near[good, 0]]
    move, kept = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=2.5)
    if move is None or kept.sum() < 25:
        return None
    turn = abs(np.degrees(np.arctan2(move[1, 0], move[0, 0])))
    same, shared = correlation(images[a], images[b], move)
    if turn < 2 and same > BURST:
        return {"foto": [a, b], "tipo": "stesso scatto" if same > SAME else "raffica", "correlazione": round(same, 3), "comune": round(shared, 2)}
    return None


def main():
    zones = [json.loads(p.read_text()) for p in sorted((ROOT / "docs/riferimenti").glob("*.json"))]
    known = {f["id"]: z for z in zones for f in z.get("foto", [])}
    files = {p.stem: p for p in CACHE.glob("*/*") if p.stem in known}
    print(f"{len(files)} foto su {len(known)}", file=sys.stderr)
    with ProcessPoolExecutor() as pool:
        for name, grey, found in pool.map(load, sorted(files.items()), chunksize=8):
            images[name] = grey
            if found:
                features[name] = found
    with ProcessPoolExecutor() as pool:  # forked now: the workers see the features
        groups = [g for g in pool.map(compare, combinations(sorted(features), 2), chunksize=400) if g]
    groups.sort(key=lambda g: (g["tipo"], g["foto"]))
    OUT.write_text("[\n" + ",\n".join("  " + json.dumps(g, ensure_ascii=False) for g in groups) + "\n]\n")
    for g in groups:
        print(g)


if __name__ == "__main__":
    main()
