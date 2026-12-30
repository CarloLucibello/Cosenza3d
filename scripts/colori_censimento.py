# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2", "pillow>=11"]
# ///
"""Census of the wall colours in the catalogue photos: prints the frequencies, or reads the points again.

uv run --script scripts/colori_censimento.py            frequencies from scripts/colori_censimento.json
uv run --script scripts/colori_censimento.py --misura   reads the colours again from .cache/riferimenti/
"""

import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from PIL import Image

from colori_spazio import CLASSI, classe, esadecimale, lch, lineare, oklab

ROOT = Path(__file__).resolve().parents[1]
CENSIMENTO = ROOT / "scripts/colori_censimento.json"
# Reflectance assumed for the neutral surfaces. An overcast sky is about 1.6 times brighter than a white wall under it.
NEUTRI = dict(bianco=.78, serranda=.6, marmo=.62, pietra=.42, striscia=.55, asfalto=.13, cemento=.36, coperto=.64, nuvola=None)
VICINI = {"storico": ("moderna",), "moderna": ("storico", "ovest"), "ovest": ("moderna", "nord"),
          "nord": ("ovest", "moderna"), "est": ("storico", "moderna")}
LUMA = np.array([.2126, .7152, .0722])


def box(a, r):
    p = np.pad(a, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (a.ndim - 2), mode="edge").cumsum(0).cumsum(1)
    k = 2 * r + 1
    return (p[k:, k:] - p[:-k, k:] - p[k:, :-k] + p[:-k, :-k]) / k / k


class Foto:
    def __init__(self, path):
        im = Image.open(path).convert("RGB")
        if im.width > 1600:
            im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
        self.rgb = lineare(np.asarray(im, float) / 255)
        self.lab = oklab(self.rgb)

    def leggi(self, x, y, raggio, chiaro=False, foglie=True):
        """Median of the flattest plausible patch near a point given in percent of the photo."""
        h, w = self.lab.shape[:2]
        r, q, X, Y = max(2, round(w * .0045)), round(w * raggio), x / 100 * w, y / 100 * h
        x0, x1, y0, y1 = max(0, int(X - q)), min(w, int(X + q) + 1), max(0, int(Y - q)), min(h, int(Y + q) + 1)
        t = self.lab[y0:y1, x0:x1]
        m = box(t, r)
        rough = np.sqrt(np.clip(box(t * t, r) - m * m, 0, None)).sum(2)
        yy, xx = np.mgrid[y0:y1, x0:x1]
        away = np.hypot(xx - X, yy - Y) / q
        L, C, H = m[..., 0], np.hypot(m[..., 1], m[..., 2]), np.degrees(np.arctan2(m[..., 2], m[..., 1])) % 360
        light = np.quantile(L, .9 if chiaro else .6)
        cost = rough + .035 * away + (.9 if chiaro else .45) * np.clip(light - L - (.02 if chiaro else .05), 0, None)
        if chiaro:
            cost += 1.2 * C
        elif foglie:  # neither sky nor leaves
            cost += ((H > 215) & (H < 280) & (C > .035) | (H > 112) & (H < 160) & (C > .035) & (L < .75)) * .3
        cost[away > 1] = 9
        j, i = np.unravel_index(cost.argmin(), cost.shape)
        cy, cx = j + y0, i + x0
        return np.median(self.rgb[max(0, cy - r):cy + r + 1, max(0, cx - r):cx + r + 1].reshape(-1, 3), axis=0)


def misura(p, foto):
    neutri = []
    for q in p.get("neutri", "").split():
        tipo, at = q.split("@")
        c = foto.leggi(*map(float, at.split(",")), .012, chiaro=tipo != "asfalto")
        if lch(c)[1] <= (.045 if tipo in ("bianco", "striscia", "nuvola", "coperto") else .035):
            neutri.append((tipo, c))
    cast = np.ones(3)
    if neutri:
        peso = np.array([.5 if t in ("pietra", "marmo", "cemento", "asfalto") else 1. for t, _ in neutri])
        cast = np.exp((np.log(np.array([c / (c @ LUMA) for _, c in neutri])) * peso[:, None]).sum(0) / peso.sum())
    # Only the warm-cool axis of daylight is corrected, and in part: a neutral read slightly wrong must not repaint the wall.
    rg, bg = np.log(cast[0] / cast[1]), np.log(cast[2] / cast[1])
    t = np.clip((.6 * rg - bg) / 1.36, -.16, .16) * .7
    cast = np.exp(np.array([.6 * t, 0, -t]))
    cast /= cast @ LUMA

    def media(punti, raggio, foglie):
        letti = [foto.leggi(*map(float, q.split(",")), raggio, foglie=foglie) for q in punti.split()]
        return np.exp(np.median(np.log(np.clip(letti, 1e-4, None)), axis=0))

    raw = media(p["punti"], p.get("raggio", .02), not p.get("freddo"))
    base = .6 if p["luce"] == "ombra" else .95
    letti = [c @ LUMA / NEUTRI[t] for t, c in neutri if NEUTRI[t] and c @ LUMA < .93]
    esposizione = (float(np.clip(np.mean(letti), base * .4, base * 1.5)) * base) ** .5 if letti else base

    def albedo(c):
        c = c / cast / esposizione
        return np.maximum(c * min(1, .86 / max(c)), .02)

    p.update(muro=esadecimale(albedo(raw)), lettura=esadecimale(raw), metodo="neutro" if letti else "esposizione")
    if np.sort(raw)[1] > .93:
        p["sovraesposta"] = True
    for campo in ("basamento", "cornici", "seconda"):
        p.pop(campo, None)
        if campo + "_punti" in p:
            c = albedo(media(p[campo + "_punti"], .013, False))
            L, C, H = lch(c)
            if L >= .35 and not (C > .035 and 200 < H < 300):  # neither a shadow nor the sky
                p[campo] = esadecimale(c)


def regolare(colore):
    """The lightness read on a photo depends on its exposure: shrink it towards the buildings described by hand."""
    L, C, H = lch(colore)
    if C < .03 and 130 < H < 340:
        C *= .5  # blue of the shade on a neutral wall
    return min(.91, max(.62, .805 + .7 * (L - .77))), C, H


def gruppo(era):
    return "A" if era <= 9 else "B" if era <= 11 else "C" if era <= 14 else "D"


def tavolozza(palazzi, zona, epoca, mattone=False):
    """Colours seen in a zone and period with their weights. Eight observations of the neighbours fill the thin cells."""
    own, near = [], []
    for p in palazzi:
        if p.get("verifica") or bool(p.get("mattone")) != mattone:
            continue
        q = {"alta": 1, "media": .8, "bassa": .4}[p["certezza"]]
        step = abs("ABCD".index(p["epoca"]) - "ABCD".index(epoca))
        if p["zona"] == zona and not step:
            own.append((p, q))
        else:
            near.append((p, q * (1 if p["zona"] == zona else .5 if p["zona"] in VICINI[zona] else .15) * (1, .25, .06, .02)[step]))
    total = sum(w for _, w in near)
    return [(regolare(p["muro"]), w) for p, w in own] + [(regolare(p["muro"]), 8 * w / total) for p, w in near]


def main():
    data = json.loads(CENSIMENTO.read_text())
    palazzi = data["palazzi"]
    if "--misura" in sys.argv:
        aperta = nome = None
        for p in palazzi:
            path = next((ROOT / ".cache/riferimenti" / p["cartella"]).glob(p["foto"] + ".*"), None)
            if not path:
                print("manca", p["foto"])
                continue
            if nome != p["foto"]:
                nome, aperta = p["foto"], Foto(path)
            misura(p, aperta)
        righe = ",\n".join("  " + json.dumps(p, ensure_ascii=False) for p in palazzi)
        testa = json.dumps({k: v for k, v in data.items() if k != "palazzi"}, ensure_ascii=False, indent=1)
        CENSIMENTO.write_text(testa[:-2] + ',\n "palazzi": [\n' + righe + "\n ]\n}\n")
    celle = defaultdict(Counter)
    for p in palazzi:
        celle[p["zona"], p["epoca"]][bool(p.get("verifica"))] += 1
    print(len(palazzi), "palazzi,", len({p["foto"] for p in palazzi}), "foto,", sum(bool(p.get("verifica")) for p in palazzi), "tenuti da parte")
    print("Usate + tenute da parte · classi in %", *CLASSI)
    for z in VICINI:
        for e in "ABCD":
            colori = tavolozza(palazzi, z, e)
            total, c = sum(w for _, w in colori), Counter()
            for q, w in colori:
                c[classe(q)] += w
            print(f"  {z:8}{e} {celle[z, e][False]:3}+{celle[z, e][True]:<3}", " ".join(f"{100 * c[k] / total:4.0f}" for k in CLASSI))


if __name__ == "__main__":
    main()
