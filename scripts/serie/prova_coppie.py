# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2.0", "opencv-python-headless>=4.10", "pillow>=11"]
# ///
"""Prova offline di sovrapposizione sul campione pubblico di docs/foto-citta."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from itertools import combinations
import hashlib
import json
import math
from pathlib import Path
import subprocess

import cv2
import numpy as np
from PIL import __version__ as pil_version

from allinea import features, load_small, transform

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache/foto-citta"


def leggi(foto):
    image, _, _ = load_small(foto["path"])
    estrattori = {"ORB": cv2.ORB_create(nfeatures=5000, fastThreshold=12), "SIFT": cv2.SIFT_create(nfeatures=5000)}
    return foto["id"], features(image, estrattori)


def candidati(viste):
    vicine, controlli = [], []
    for a, b in combinations(viste, 2):
        comuni = {s["id"] for s in a["soggetti"]} & {s["id"] for s in b["soggetti"]}
        dist = min((math.dist(x["punto"], y["punto"]) for x in a["soggetti"] for y in b["soggetti"]
                    if x["punto"] and y["punto"]), default=math.inf)
        ids = sorted([a["id"], b["id"]])
        if comuni:
            vicine.append(("stesso", *ids))
        elif dist <= 100:
            vicine.append(("vicino", *ids))
        elif 1000 < dist < math.inf:
            controlli.append(("lontano", *ids))
    controlli.sort(key=lambda x: hashlib.sha256(" ".join(x[1:]).encode()).digest())
    return vicine + controlli[:250]


def copertura(punti, size):
    return len(np.unique(np.clip(np.floor(3 * punti / size), 0, 2), axis=0))


def proietta(punti, h):
    return cv2.perspectiveTransform(punti[:, None, :], h)[:, 0, :]


def distribuita(esito, punti, size):
    return (esito["accettata"] and esito["erroreMedianoPx"] <= 2 and esito["spostamentoRelativo"] >= .01
            and len(np.unique(punti, axis=0)) >= 8 and copertura(punti, size) >= 4)


def verifica(coppia, dati):
    tipo, a, b = coppia
    ha, va = transform(dati[a], dati[b])
    p = np.float32(va.pop("punti", []))
    out = dict(tipo=tipo, a=a, b=b, andata=va, distribuita=False, verificata=False)
    if not distribuita(va, p, dati[a]["size"]) or copertura(proietta(p, ha), dati[b]["size"]) < 4:
        return out
    out["distribuita"] = True
    hb, vb = transform(dati[b], dati[a])
    q = np.float32(vb.pop("punti", []))
    out["ritorno"] = vb
    if not distribuita(vb, q, dati[b]["size"]):
        return out
    errori = [float(np.median(np.linalg.norm(proietta(r, h) - r, axis=1))) for r, h in ((p, hb @ ha), (q, ha @ hb))]
    out.update(erroriCicloPx=errori, verificata=max(errori) <= 3)
    return out


def main():
    subprocess.run(["node", "--experimental-strip-types", "scripts/serie/ricognizione.mjs", "--campione"],
                   cwd=ROOT, check=True)
    viste = json.loads((CACHE / "campione.json").read_text())
    coppie = candidati(viste)
    cv2.setNumThreads(1)
    print("OpenCV", cv2.__version__, "NumPy", np.__version__, "Pillow", pil_version, flush=True)
    print("Coppie", Counter(c[0] for c in coppie), flush=True)
    with ThreadPoolExecutor(6) as pool:
        dati = dict(pool.map(leggi, viste))
        esiti = []
        for i, esito in enumerate(pool.map(lambda c: verifica(c, dati), coppie), 1):
            esiti.append(esito)
            if i % 100 == 0:
                print(i, "di", len(coppie), flush=True)
    (CACHE / "coppie.json").write_text(json.dumps(esiti, indent=2, allow_nan=False) + "\n")
    print("Gruppo | coppie | base | distribuite | verificate | foto verificate distinte")
    for tipo in ("stesso", "vicino", "lontano", "totale"):
        gruppo = [e for e in esiti if tipo == "totale" or e["tipo"] == tipo]
        valide = [e for e in gruppo if e["verificata"]]
        foto = {e[k] for e in valide for k in ("a", "b")}
        print(tipo, len(gruppo), sum(e["andata"]["accettata"] for e in gruppo),
              sum(e["distribuita"] for e in gruppo), len(valide), len(foto), sep=" | ")


if __name__ == "__main__":
    main()
