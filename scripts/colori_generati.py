# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2", "pillow>=11", "shapely>=2.1"]
# ///
"""Gives the walls that no photograph shows a tint drawn from those counted in scripts/colori_censimento.json.

profili.py calls it at the end. On its own it repaints the six sets of buildings without the EUBUCCO data:
uv run --script scripts/colori_generati.py
uv run --script scripts/colori_generati.py --letture             only the walls read on photographs, scripts/colori_muri.json
uv run --script scripts/colori_generati.py --estensioni          only the sheets of src/estensioni.json
uv run --script scripts/colori_generati.py --verifica [folder]   distance from the photos held out, for these or older data
"""

import json
import sys
from collections import Counter, defaultdict
from hashlib import blake2b
from math import floor
from pathlib import Path

import numpy as np
from shapely.geometry import MultiLineString, Polygon

from colori_censimento import CENSIMENTO, VICINI, gruppo, tavolozza
from colori_spazio import CLASSI, classe, da_lch, esadecimale, lch, oklab

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data"
MURI = ROOT / "scripts/colori_muri.json"
FILES = ("buildings", "ovest", "collegamento", "nord", "est", "rende")
ESTENSIONI = tuple(z["id"] for z in json.loads((ROOT / "src/estensioni.json").read_text()))
ZONE = dict(ovest="ovest", collegamento="moderna", nord="nord", est="est", rende="nord")
# These streets wait for their photographs: until then nothing about them changes (docs/foto-citta/loreto-misasi.md).
IN_ATTESA = ("Piazza Loreto", "Via Riccardo Misasi")


def dado(testo):
    return int.from_bytes(blake2b(testo.encode(), digest_size=6).digest()) / 2**48


def zona(nome, b, centro):
    if nome in ESTENSIONI:
        if b["profile"]["era"] <= 9:
            return "storico"
        if nome in ("rende-borgo", "quattromiglia-unical"):
            return "nord"
        return "ovest" if nome == "castrolibero" else "est"
    if nome != "buildings":
        return ZONE[nome]
    return "storico" if not b.get("modern") and abs(centro.x) < 500 and abs(centro.y) < 500 else "moderna"


def edifici(files):
    return [b for data in files.values() for b in (data if isinstance(data, list) else data["buildings"])
            if not b.get("profile", {}).get("campus")]


def estratti(estensioni):
    # Keep the original census allocation and the nearby colours stable as the map expands.
    names = ESTENSIONI if estensioni else FILES
    files = {name: json.loads((DATA / f"{name}.json").read_text()) for name in FILES + ESTENSIONI}
    letture(files)
    edits = json.loads((ROOT / "scripts/profili_correzioni.json").read_text())
    unknown = edits.keys() - {b["id"].split(":")[0] for b in edifici(files)}
    if unknown:
        raise ValueError(f"Sagome senza dati: {sorted(unknown)}")
    selected = {name: files[name] for name in names}
    keys = {b["id"].split(":")[0] for b in edifici(selected)}
    return selected, {k: v for k, v in edits.items() if k in keys}


def letture(files):
    """Copies the colours read on photographs to their walls. The parts of a façade share them, as in colori.py."""
    muri, parti = json.loads(MURI.read_text()), defaultdict(list)
    for b in edifici(files):
        parti[b["id"].split(":")[0], b.get("look", b["id"])].append(b)
    for facciata in parti.values():
        lette = [b["id"] for b in facciata if b["id"] in muri]
        for b in facciata if lette else ():
            letta = muri.get(b["id"])
            b["wall"] = (letta or muri[lette[-1]])["colore"]
            if "profile" in b:
                b["profile"]["wall"] = b["wall"]
                b["profile"]["origin"]["wall"] = "dedotto" if not letta else "misurato" if letta.get("luce") in ("sole", "diffusa") else "stimato"
    mancanti = set(muri) - {b["id"] for b in edifici(files)}
    if mancanti:
        raise ValueError(f"Sagome senza dati: {sorted(mancanti)}")


def contenuta(L, C, muro):
    """Dark greys and strong tints were read on small fronts: on a wall of `muro` square metres they would weigh far more than in the photos."""
    t = min(1, max(0, (muro - 500) / 900))
    return max(L, .62 + .13 * t), min(C, .1 - .045 * t)


def tinte(files, correzioni):
    """Paints the estimated walls in place. Parts of one façade share the tint, near neighbours differ."""
    palazzi = json.loads(CENSIMENTO.read_text())["palazzi"]
    vie = {v["nome"]: v["tratti"] for v in json.loads((DATA / "vie.json").read_text())}
    attesa = MultiLineString([t for nome in IN_ATTESA for t in vie[nome]]).buffer(30)
    carte = {}
    for z in VICINI:
        for e in "ABCD":
            colori = tavolozza(palazzi, z, e)
            carte[z, e] = [q for q, _ in colori], np.cumsum([w for _, w in colori]) / sum(w for _, w in colori)
    facciate = defaultdict(list)
    for nome, data in files.items():
        for b in data if isinstance(data, list) else data["buildings"]:
            if b["profile"].get("campus"):
                continue
            facciate[b["id"].split(":")[0], b.get("look")].append((nome, b, Polygon(b["ring"], b.get("holes"))))
    griglia, conti = defaultdict(list), defaultdict(Counter)
    for (chiave, look), parti in sorted(facciate.items(), key=lambda f: (f[0][0], str(f[0][1]))):
        nome, main, forma = max(parti, key=lambda p: p[2].area)
        z = zona(nome, main, forma.centroid)
        ferma = any(p[2].intersects(attesa) for p in parti)
        for _, b, _ in parti:
            if nome in ESTENSIONI:
                b["profile"]["zone"] = z
            b["profile"].pop("hold", None)
            if ferma:
                b["profile"]["hold"] = True
        libera = not (ferma or any(b.get("wall") for _, b, _ in parti) or "wall" in correzioni.get(chiave, {})
                      or main["profile"]["use"] in ("industrial", "agricultural"))
        centro = forma.centroid
        i, j = floor(centro.x / 30), floor(centro.y / 30)
        vicini = [q for u in (-1, 0, 1) for v in (-1, 0, 1) for k, p, q in griglia[i + u, j + v] if k != chiave and p.distance(centro) < 30]
        if libera:
            e = gruppo(main["profile"]["era"])
            colori, soglie = carte[z, e]
            muro = sum(p.length * b["h"] for _, b, p in parti)
            for giro in range(5):
                L, C, H = colori[min(len(colori) - 1, int(np.searchsorted(soglie, dado(f"{chiave}|{look}|{giro}"))))]
                L, C = contenuta(L, C, muro)
                lab = oklab(da_lch(L, C, H))
                if all(np.linalg.norm(lab - q) > .03 for q in vicini):
                    break
            for _, b, _ in parti:
                b["profile"]["wall"] = esadecimale(da_lch(L, C, H))
            conti[z, e][classe((L, C, H))] += 1
        griglia[i, j].append((chiave, centro, oklab(da_lch(*lch(main["profile"]["wall"])))))
    print("Tinte assegnate · classi in %", *CLASSI)
    for (z, e), c in sorted(conti.items()):
        print(f"  {z:8}{e} {c.total():5}", " ".join(f"{100 * c[k] / c.total():4.0f}" for k in CLASSI))


def distanza(x, y, w):
    """Wasserstein distance between plain samples and weighted ones."""
    punti = np.sort(np.concatenate([x, y]))
    ordine = np.argsort(y)
    pesi = np.concatenate([[0], np.cumsum(w[ordine]) / w.sum()])
    f = np.searchsorted(np.sort(x), punti[:-1], side="right") / len(x)
    return float(np.sum(np.abs(f - pesi[np.searchsorted(y[ordine], punti[:-1], side="right")]) * np.diff(punti)))


def verifica(folder):
    """Compares the estimated walls with the buildings held out, at equal zone and period."""
    famiglie = dict(neutri=CLASSI[:2], tenui=CLASSI[2:5], gialli=CLASSI[5:7], caldi=CLASSI[7:9], altri=CLASSI[9:])
    foto = [p for p in json.loads(CENSIMENTO.read_text())["palazzi"] if p.get("verifica") and not p.get("mattone")]
    celle = Counter((p["zona"], p["epoca"]) for p in foto)
    muri, dove = [], []
    for nome in FILES:
        data = json.loads((folder / f"{nome}.json").read_text())
        for b in data if isinstance(data, list) else data["buildings"]:
            p = b["profile"]
            cella = zona(nome, b, Polygon(b["ring"]).centroid), gruppo(p["era"])
            if cella in celle and p["origin"]["wall"] == "stimato" and not b.get("wall") and p["use"] not in ("industrial", "agricultural"):
                muri.append(lch(p["wall"]))
                dove.append(cella)
    quanti = Counter(dove)
    pesi, viste, muri = np.array([celle[c] / quanti[c] for c in dove]), np.array([lch(p["muro"]) for p in foto]), np.array(muri)
    quote = lambda v, w: {k: sum(w[i] for i, q in enumerate(v) if classe(tuple(q)) in c) / w.sum() for k, c in famiglie.items()}
    a, b = quote(viste, np.ones(len(viste))), quote(muri, pesi)
    print(len(foto), "palazzi in foto,", len(muri), "muri")
    print("Famiglie in %, foto e gioco:", ", ".join(f"{k} {100 * a[k]:.0f} e {100 * b[k]:.0f}" for k in famiglie))
    print(f"Distanze: chiarezza {distanza(viste[:, 0], muri[:, 0], pesi):.3f}, croma {distanza(viste[:, 1], muri[:, 1], pesi):.4f},",
          f"famiglie {sum(abs(a[k] - b[k]) for k in famiglie) / 2:.2f}")


def main():
    if "--verifica" in sys.argv:
        return verifica(Path((sys.argv + [DATA])[sys.argv.index("--verifica") + 1]))
    files, edits = estratti("--estensioni" in sys.argv)
    if "--letture" not in sys.argv:
        tinte(files, edits)
    for nome, data in files.items():
        (DATA / f"{nome}.json").write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
