# /// script
# requires-python = ">=3.11"
# dependencies = ["opencv-python-headless>=4.10", "numpy>=2.0"]
# ///
"""Straight edges of a photograph, for the search of the camera (@city3d/tools/foto/posa-spigoli).

uv run --script scripts/facciate/segmenti.py <image>...

Writes .cache/facciate/segmenti/<first 16 digits of the SHA-256>.json with [x0, y0, x1, y1] in pixels of the original file.
"""

import hashlib
import json
import os
import sys
from pathlib import Path

VERSION = 1
OUT = Path(__file__).resolve().parents[2] / ".cache/facciate/segmenti"


def segments(path: Path) -> dict:
    import cv2
    import numpy as np

    grey = cv2.imread(str(path), cv2.IMREAD_GRAYSCALE)
    if grey is None:
        raise SystemExit(f"Immagine non leggibile: {path}")
    h, w = grey.shape
    # Edges a thousand pixels wide say all there is to know about a camera, and the texture of the plaster stays out.
    scale = min(1, 1200 / max(w, h))
    small = cv2.resize(grey, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) if scale < 1 else grey
    lines = cv2.createLineSegmentDetector().detect(small)[0]
    lines = np.zeros((0, 4)) if lines is None else lines.reshape(-1, 4) / scale
    length = np.hypot(lines[:, 2] - lines[:, 0], lines[:, 3] - lines[:, 1])
    lines = lines[length > 0.012 * max(w, h)]
    order = np.lexsort(lines.T[::-1])
    return {"versione": VERSION, "size": [w, h], "segmenti": [[round(float(v), 1) for v in line] for line in lines[order]]}


for name in sys.argv[1:]:
    path = Path(name)
    out = OUT / f"{hashlib.sha256(path.read_bytes()).hexdigest()[:16]}.json"
    if out.exists() and json.loads(out.read_text()).get("versione") == VERSION:
        continue
    OUT.mkdir(parents=True, exist_ok=True)
    draft = out.with_suffix(f".{os.getpid()}")
    draft.write_text(json.dumps(segments(path)))
    draft.replace(out)
