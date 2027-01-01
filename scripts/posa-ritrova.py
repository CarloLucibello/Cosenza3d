# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2.0", "opencv-python-headless>=4.10", "pillow>=11"]
# ///
"""Transfer marked details with locally supported image transformations."""

import json
import sys

import cv2
import numpy as np

from serie.allinea import load_small


def leggi(foto, sift):
    image, size, scala = load_small(foto["file"])
    if "size" in foto and list(size) != foto["size"]:
        raise ValueError(f'{foto["id"]}: immagine di {size[0]}×{size[1]} px, il caso indica {foto["size"]}')
    grigio = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
    maschera = np.full(grigio.shape, 255, np.uint8)
    for a, b in foto.get("esclusi", []):
        p, q = (tuple(np.rint(np.asarray(c) * scala).astype(int)) for c in (a, b))
        cv2.line(maschera, p, q, 0, 64)
    punti, vettori = sift.detectAndCompute(grigio, maschera)
    pixel = np.float32([p.pt for p in punti]).reshape(-1, 2)
    if vettori is not None:
        if foto.get("esclusi"):
            distanza = cv2.distanceTransform(maschera, cv2.DIST_L2, 5)
            x, y = pixel.astype(int).T
            conserva = distanza[y, x] > 4 * np.asarray([p.size for p in punti])
            pixel, vettori = pixel[conserva], vettori[conserva]
        vettori = np.sqrt(vettori / np.maximum(vettori.sum(axis=1, keepdims=True), 1e-8))
    dettagli = grigio.astype(np.float32)
    dettagli -= cv2.GaussianBlur(dettagli, (0, 0), 2)
    dettagli[maschera == 0] = np.nan
    return pixel, vettori, size, scala, dettagli


def abbina(a, b):
    p, va, *_ = a
    q, vb, *_ = b
    if va is None or vb is None or min(len(va), len(vb)) < 2:
        return p[:0], q[:0]
    matcher = cv2.BFMatcher(cv2.NORM_L2)

    def vicini(da, db):
        return {m.queryIdx: m.trainIdx for m, n in matcher.knnMatch(da, db, k=2)
                if m.distance < .78 * n.distance}

    ritorno = vicini(vb, va)
    coppie = [(i, j) for i, j in vicini(va, vb).items() if ritorno.get(j) == i]
    if not coppie:
        return p[:0], q[:0]
    i, j = np.asarray(coppie).T
    # SIFT can give multiple orientations to the same corner. Count it once.
    _, unici = np.unique(np.concatenate([p[i], q[j]], axis=1).round(1), axis=0, return_index=True)
    return p[i[unici]], q[j[unici]]


def riscontro(a, b, h, pixel):
    # A model of the wall may still predict a point hidden behind a statue or a tree.
    r, margine = 11, 5
    u, v = pixel
    x, y = np.rint(pixel).astype(int)
    s = r + margine
    if not (s <= x < b.shape[1] - s and s <= y < b.shape[0] - s):
        return None
    sposta = np.array([[1, 0, r - u], [0, 1, r - v], [0, 0, 1]])
    campione = cv2.warpPerspective(a, sposta @ h, (2 * r + 1, 2 * r + 1), borderValue=float("nan"))
    if not np.isfinite(campione).all() or campione.std() < 1:
        return None
    zona = b[y - s:y + s + 1, x - s:x + s + 1]
    esito = cv2.matchTemplate(zona, campione, cv2.TM_CCOEFF_NORMED)
    return round(float(esito.max()), 2)


def trasforma(p, q, punto, size, scala, immagini):
    if len(p) < 10:
        return {"motivo": "pochi abbinamenti locali"}
    h, mask = cv2.findHomography(p, q, cv2.RANSAC, 3.0, maxIters=2000, confidence=.995)
    n = int(mask.sum()) if mask is not None else 0
    if h is None or n < max(10, .45 * len(p)):
        return {"motivo": "abbinamenti locali discordi", "concordi": n}
    p, q = p[mask.ravel() != 0], q[mask.ravel() != 0]
    if cv2.pointPolygonTest(cv2.convexHull(p), tuple(punto), True) < -3:
        return {"motivo": "punto fuori dagli abbinamenti", "concordi": n}
    if min(cv2.contourArea(cv2.convexHull(v)) for v in (p, q)) < 80:
        return {"motivo": "abbinamenti quasi allineati", "concordi": n}

    def proietta(pixel):
        return cv2.perspectiveTransform(np.float32(pixel).reshape(-1, 1, 2), h)[:, 0]

    pixel, dx, dy = proietta([punto, punto + [1, 0], punto + [0, 1]])
    jacobiana = np.column_stack((dx - pixel, dy - pixel))
    if not np.isfinite(jacobiana).all() or np.linalg.det(jacobiana) <= 0:
        return {"motivo": "trasformazione degenerata", "concordi": n}
    massimo, minimo = np.linalg.svd(jacobiana, compute_uv=False)
    if minimo < .12 or massimo > 8 or massimo / minimo > 5:
        return {"motivo": "trasformazione degenerata", "concordi": n}
    if not np.all((0 <= pixel) & (pixel < np.multiply(size, scala))):
        return {"motivo": "punto fuori foto", "concordi": n}
    correlazione = riscontro(*immagini, h, pixel)
    if correlazione is None or correlazione < .45:
        return {"motivo": "dettaglio locale non riconosciuto", "concordi": n, "correlazione": correlazione}
    errori = np.linalg.norm(proietta(p) - q, axis=1) / scala
    return {"pixel": (pixel / scala).round(2).tolist(), "concordi": n, "medianaPx": round(float(np.median(errori)), 2),
            "correlazione": correlazione}


def ritrova(p, q, punto, size, scala, immagini):
    dist = np.linalg.norm(p - punto, axis=1)
    prove = [trasforma(p[dist < r], q[dist < r], punto, size, scala, immagini) for r in (90, 160)]
    vicina, larga = prove
    if "pixel" in vicina and "pixel" in larga:
        if np.linalg.norm(np.subtract(vicina["pixel"], larga["pixel"])) * scala > 5:
            return {"motivo": "trasformazioni locali discordi", "concordi": vicina["concordi"]}
    return vicina if "pixel" in vicina else larga


def main():
    cv2.setNumThreads(4)
    cv2.setRNGSeed(0)
    dati = json.load(sys.stdin)
    sift = cv2.SIFT_create(nfeatures=5000, contrastThreshold=.025)
    destinazione = leggi(dati["destinazione"], sift)
    _, _, size, scala, dettagli = destinazione
    esiti = []
    for foto in dati["riferimenti"]:
        esito = {"foto": foto["id"], "caso": foto.get("caso"), "abbinamenti": 0, "punti": []}
        esiti.append(esito)
        try:
            riferimento = leggi(foto, sift)
        except (OSError, ValueError) as errore:
            if "caso" not in foto:
                raise
            esito["motivo"] = str(errore)
            continue
        p, q = abbina(riferimento, destinazione)
        immagini = riferimento[4], dettagli
        punti = [{"nome": pto["nome"], "origine": pto["pixel"],
                  **ritrova(p, q, np.asarray(pto["pixel"]) * riferimento[3], size, scala, immagini)} for pto in foto["punti"]]
        esito.update(abbinamenti=len(p), punti=punti)
    print(json.dumps({"size": size, "confronti": esiti}, allow_nan=False))


if __name__ == "__main__":
    main()
