# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2.0", "opencv-python-headless>=4.10", "pillow>=11"]
# ///
"""Estimate adjacent-view image transforms and per-mask color summaries for a private photo series."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps


def load_small(path):
    with ImageOps.exif_transpose(Image.open(path)) as opened:
        image = opened.convert("RGB")
        w, h = image.size
        scale = min(1.0, 1200 / max(w, h))
        small = np.asarray(image.resize((round(w * scale), round(h * scale)), Image.Resampling.BILINEAR)) if scale < 1 else np.asarray(image)
    return small, (w, h), scale


def features(image, detectors):
    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
    return {"size": gray.shape[::-1], **{name: detector.detectAndCompute(gray, None) for name, detector in detectors.items()}}


def transform(previous, current):
    best = None
    for name, norm, ratio in (("ORB", cv2.NORM_HAMMING, .72), ("SIFT", cv2.NORM_L2, .75)):
        ka, da = previous[name]
        kb, db = current[name]
        if da is None or db is None or len(da) < 12 or len(db) < 12:
            continue
        pairs = cv2.BFMatcher(norm).knnMatch(da, db, k=2)
        good = [m for m, n in pairs if m.distance < ratio * n.distance]
        if len(good) < 10:
            continue
        p = np.float32([ka[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
        q = np.float32([kb[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
        H, mask = cv2.findHomography(p, q, cv2.RANSAC, 3.0, maxIters=3000, confidence=.995)
        inliers = int(mask.sum()) if mask is not None else 0
        errors = []
        if H is not None and mask is not None:
            projected = cv2.perspectiveTransform(p, H)
            errors = np.linalg.norm(projected[:, 0] - q[:, 0], axis=1)[mask[:, 0].astype(bool)]
        quality = {
            "metodo": name,
            "match": len(good),
            "inlier": inliers,
            "erroreMedianoPx": round(float(np.median(errors)), 2) if len(errors) else None,
        }
        quality["accettata"] = bool(H is not None and inliers >= 10 and quality["erroreMedianoPx"] <= 3
                                    and inliers / len(good) >= .22 and np.isfinite(H).all() and np.linalg.cond(H) < 1e10)
        if quality["accettata"]:
            use = mask[:, 0].astype(bool)
            points = p[use, 0]
            quality["punti"] = np.rint(points).astype(int).tolist()
            delta = points / previous["size"] - q[use, 0] / current["size"]
            quality["spostamentoRelativo"] = round(float(np.median(np.linalg.norm(delta, axis=1))), 4)
        if best is None or (quality["accettata"], inliers) > (best[1]["accettata"], best[1]["inlier"]):
            best = H, quality
    return best if best else (None, {"metodo": None, "match": 0, "inlier": 0, "erroreMedianoPx": None, "accettata": False})


def color_summary(image, contour):
    if not contour or len(contour) < 3:
        return None
    points = np.asarray(contour, dtype=np.int32)
    x, y, w, h = cv2.boundingRect(points)
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(image.shape[1], x + w), min(image.shape[0], y + h)
    if x0 >= x1 or y0 >= y1:
        return None
    mask = np.zeros((y1 - y0, x1 - x0), dtype=np.uint8)
    cv2.fillPoly(mask, [points], 255, offset=(-x0, -y0))
    pixels = image[y0:y1, x0:x1][mask > 0]
    if not len(pixels):
        return None
    rgb = np.median(pixels, axis=0).astype(int).tolist()
    return {"rgbMediano": rgb, "campioni": int(len(pixels))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--foto", nargs="+", required=True, type=Path)
    ap.add_argument("--maschere", nargs="*", type=Path, default=[])
    args = ap.parse_args()
    detectors = {
        "ORB": cv2.ORB_create(nfeatures=5000, fastThreshold=12),
        "SIFT": cv2.SIFT_create(nfeatures=5000),
    }
    out = []
    pairs = []
    previous = None
    group = 0
    relative = np.eye(3)
    for i, path in enumerate(args.foto):
        image, size, scale = load_small(path)
        if i == 0:
            anchor_size = [image.shape[1], image.shape[0]]
        current = features(image, detectors) if len(args.foto) > 1 else None
        if previous is not None:
            H, quality = transform(previous, current)
            matrix = relative @ np.linalg.inv(H) if quality["accettata"] else None
            if matrix is None or not np.isfinite(matrix).all() or abs(matrix[2, 2]) <= 1e-10:
                quality["accettata"] = False
                group = i
                relative = np.eye(3)
            else:
                relative = matrix / matrix[2, 2]
            pairs.append(quality)
        previous = current
        colors = []
        if i < len(args.maschere):
            data = json.loads(args.maschere[i].read_text())
            for obj in data.get("oggetti", []):
                contour = [[round(x * scale), round(y * scale)] for x, y in obj.get("contorno", [])]
                colors.append({"classe": obj.get("classe"), "punteggio": obj.get("punteggio"),
                               "colore": color_summary(image, contour)})
        del image
        flat = relative.reshape(-1).tolist()
        out.append({
            "size": list(size),
            "trasformazione": flat if group == 0 else None,
            "gruppo": group,
            "relativa": flat,
            "scala": scale,
            "ancoraSize": anchor_size,
            "coloreMaschere": colors,
        })
    print(json.dumps({"versione": 1, "ancora": 0, "coppie": pairs, "foto": out}, separators=(",", ":")))


if __name__ == "__main__":
    main()
