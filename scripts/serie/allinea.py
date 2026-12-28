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


def transform(previous, current):
    a = cv2.cvtColor(previous, cv2.COLOR_RGB2GRAY)
    b = cv2.cvtColor(current, cv2.COLOR_RGB2GRAY)
    best = None
    for name, detector, norm, ratio in (
        ("ORB", cv2.ORB_create(nfeatures=5000, fastThreshold=12), cv2.NORM_HAMMING, .72),
        ("SIFT", cv2.SIFT_create(nfeatures=5000), cv2.NORM_L2, .75),
    ):
        ka, da = detector.detectAndCompute(a, None)
        kb, db = detector.detectAndCompute(b, None)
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
        if best is None or inliers > best[1]["inlier"]:
            best = H, quality
    return best if best else (None, {"metodo": None, "match": 0, "inlier": 0, "erroreMedianoPx": None})


def color_summary(image, contour):
    if not contour or len(contour) < 3:
        return None
    mask = np.zeros(image.shape[:2], dtype=np.uint8)
    points = np.asarray(contour, dtype=np.int32)
    cv2.fillPoly(mask, [points], 255)
    pixels = image[mask > 0]
    if not len(pixels):
        return None
    rgb = np.median(pixels, axis=0).astype(int).tolist()
    return {"rgbMediano": rgb, "campioni": int(len(pixels))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--foto", nargs="+", required=True, type=Path)
    ap.add_argument("--maschere", nargs="*", type=Path, default=[])
    args = ap.parse_args()
    transforms = []
    sizes = []
    scales = []
    pairs = []
    previous = None
    for path in args.foto:
        small, size, scale = load_small(path)
        sizes.append(size)
        scales.append(scale)
        if previous is None:
            transforms.append(np.eye(3))
        else:
            H, quality = transform(previous, small)
            pairs.append(quality)
            accepted = (H is not None and quality["inlier"] >= 10 and quality["erroreMedianoPx"] <= 3
                        and quality["inlier"] / quality["match"] >= .22 and np.linalg.cond(H) < 1e10)
            quality["accettata"] = bool(accepted)
            matrix = transforms[-1] @ np.linalg.inv(H) if accepted and transforms[-1] is not None else None
            transforms.append(matrix / matrix[2, 2] if matrix is not None and abs(matrix[2, 2]) > 1e-10 else None)
        previous = small
        del small
    out = []
    anchor_w = round(sizes[0][0] * scales[0])
    anchor_h = round(sizes[0][1] * scales[0])
    for i, path in enumerate(args.foto):
        H = transforms[i]
        colors = []
        if i < len(args.maschere):
            data = json.loads(args.maschere[i].read_text())
            image, _, scale = load_small(path)
            for obj in data.get("oggetti", []):
                contour = [[round(x * scale), round(y * scale)] for x, y in obj.get("contorno", [])]
                colors.append({"classe": obj.get("classe"), "punteggio": obj.get("punteggio"),
                               "colore": color_summary(image, contour)})
            del image
        out.append({
            "size": list(sizes[i]),
            "trasformazione": H.reshape(-1).tolist() if H is not None else None,
            "scala": scales[i],
            "ancoraSize": [anchor_w, anchor_h],
            "coloreMaschere": colors,
        })
    print(json.dumps({"versione": 1, "ancora": 0, "coppie": pairs, "foto": out}, separators=(",", ":")))


if __name__ == "__main__":
    main()
