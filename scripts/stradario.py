# /// script
# requires-python = ">=3.11"
# dependencies = ["pyproj>=3.7,<4", "shapely>=2.1,<3", "pillow>=11", "numpy>=2", "scipy>=1.14", "rasterio>=1.4",
#                 "certifi>=2025.1", "duckdb>=1.2"]
# ///
"""Compare the street names of vie.json with the official ones (ANNCSU) and list those to check on the street signs."""
from collections import Counter, defaultdict
from difflib import SequenceMatcher
import csv
import io
import json
import re
import subprocess
import unicodedata
import zipfile

from pyproj import Transformer
from shapely.geometry import MultiLineString, Point
from shapely.strtree import STRtree

from streets import DATA, ROOT, project
from vie import CITY, CORRECTIONS

URL = "https://anncsu.open.agenziaentrate.gov.it/age-inspire/opendata/anncsu/getds.php?"
CACHE = ROOT / ".cache/anncsu"
OUT = ROOT / "docs/vie-da-verificare.md"
NEAR, SAME = 25, 60  # metres from a house number to the street it belongs to, and to any street with its name
FEW, MANY = 3, 10  # house numbers that make another name worth a check: street unknown to the register, or listed in it
TYPES = set("""VIA VIALE PIAZZA PIAZZALE PIAZZETTA LARGO CORSO VICO VICOLO VICOLETTO TRAVERSA SALITA PONTE CONTRADA GRADONI
LUNGO STRADA ROTONDA LUNGOCRATI LUNGOBUSENTO""".split())
FILLERS = set("DI DE DEL DELLA DELLE DEI DEGLI DA E D DELL DALLA LA IL I LO S".split())
NUMBERS = {"PRIMO": "I", "PRIMA": "I", "SECONDO": "II", "SECONDA": "II", "TERZA": "III", "QUARTA": "IV", "1": "I",
           "VENTITREESIMO": "XXIII"}
SKIP = ("Ponte ", "Strada Provinciale ", "Strada Statale ", "piazzetta")
MONTHS = "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre".split()
INTRO = """# Nomi delle vie da verificare

File generato da `uv run --script scripts/stradario.py`: non modificarlo a mano.

I nomi delle vie vengono da OpenStreetMap. Di questi, {good} si ritrovano nello stradario ufficiale ANNCSU del {date}, {alone} non hanno civici vicini con cui confrontarli e {count} non coincidono. Qui trovi questi ultimi. Anche lo stradario contiene errori, quindi decide la **targa sul posto**.

Dopo aver letto una targa, aggiungi una riga a `scripts/vie_correzioni.json`, anche quando il nome attuale è giusto:

```json
"Nome in OpenStreetMap": {{"nome": "Nome sulla targa", "motivo": "targa"}}
```

Poi esegui `uv run --script scripts/vie.py` e di nuovo `scripts/stradario.py`: la via esce dall’elenco.

**Civici** conta i numeri civici ufficiali con quel nome accanto alla via: più sono, più il dubbio è fondato. Altri {missing} nomi ufficiali, soprattutto vicoli, salite e traverse, non hanno ancora una via corrispondente nel gioco.

Fonti: © OpenStreetMap contributors, ODbL 1.0. Stradario e indirizzario [ANNCSU](https://www.anncsu.gov.it/), Agenzia delle Entrate e Istat, CC BY 4.0.
"""
GROUPS = {
    "nome": ("Nome diverso", "I civici lungo la via portano un altro nome. Può anche essere una traversa senza civici propri."),
    "grafia": ("Grafia diversa", "La via è la stessa, il nome è scritto in due modi."),
    "tipo": ("Tipo diverso", "Cambia solo la prima parola: via, viale, traversa, largo."),
    "assente": ("Assente nello stradario", "Il Comune non registra questo nome e accanto ci sono pochi civici."),
}
back = Transformer.from_crs(32633, 4326, always_xy=True)


def table(name):
    path = CACHE / f"{name}.zip"
    if not path.is_file():
        CACHE.mkdir(parents=True, exist_ok=True)
        subprocess.run(["curl", "--fail", "--retry", "2", "-sS", URL + name, "-o", str(path)], check=True)
    with zipfile.ZipFile(path) as z:
        file = z.namelist()[0]
        return file[-12:-4], list(csv.DictReader(io.TextIOWrapper(z.open(file), "utf-8-sig"), delimiter=";"))


def words(name):
    plain = unicodedata.normalize("NFD", name.upper()).encode("ascii", "ignore").decode()
    return [NUMBERS.get(w, w) for w in re.sub("[^A-Z0-9]+", " ", plain.replace("LUNGO CRATI", "LUNGOCRATI")
                                              .replace("LUNGO BUSENTO", "LUNGOBUSENTO")).split()]


def key(name):
    return frozenset(w for w in words(name) if w not in TYPES | FILLERS) or frozenset(words(name))


def kind(name):
    found = [w for w in words(name) if w in TYPES]
    return next((w for w in found if w.startswith("LUNGO") and w != "LUNGO"), found[0] if found else "")


def alike(a, b):
    """0 different, 1 similar spelling, 2 the same words or a shortened name."""
    if key(a) <= key(b) or key(b) <= key(a):
        return 2
    a, b = ("".join(w for w in words(n) if w not in TYPES | FILLERS) for n in (a, b))
    return int(SequenceMatcher(None, a, b).ratio() >= .8)


def main():
    date, rows = table("INDIR_CALA")
    numbers = []
    for r in rows:
        if r["CODICE_ISTAT"][:3] != "078" or not r["COORD_X_COMUNE"].strip():
            continue
        e, n = project.transform(*(float(r[f"COORD_{c}_COMUNE"].replace(",", ".")) for c in "XY"))
        p = Point(e - 608550, 4349660 - n)
        if CITY.contains(p):
            numbers.append((p, r["ODONIMO"], r["CODICE_ISTAT"]))
    register = defaultdict(set)
    for r in table("STRAD_CALA")[1]:
        register[r["CODICE_ISTAT"]].add(r["ODONIMO"])
    streets = [(v["nome"], MultiLineString(v["tratti"])) for v in json.loads((DATA / "vie.json").read_text())]
    signs = {c["nome"] for c in CORRECTIONS.values() if c["motivo"] == "targa"}
    lines, points = STRtree([g for _, g in streets]), STRtree([p for p, *_ in numbers])
    own = [Counter() for _ in streets]
    for p, official, _ in numbers:
        i = lines.nearest(p)
        if p.distance(streets[i][1]) < NEAR:
            own[i][official] += 1

    doubts, good, alone, found = defaultdict(list), 0, 0, set()
    for (name, line), here in zip(streets, own):
        around = [numbers[i] for i in points.query(line, predicate="dwithin", distance=SAME)]
        close = Counter(o for _, o, _ in around)
        match = {o: alike(name, o) for o in close}
        found.update(o for o in close if match[o])
        if name.startswith(SKIP):
            continue
        same = [o for o in close if match[o] == 2]
        if name in signs or any(kind(o) == kind(name) for o in same):
            good += 1
            continue
        if not around:
            alone += 1
            continue
        town = Counter(t for *_, t in around).most_common(1)[0][0]
        listed = any(key(o) == key(name) or kind(o) == kind(name) and alike(name, o) == 2 for o in register[town])
        official, n = (here.most_common(1) or [("", 0)])[0]
        if same:
            group, official = "tipo", max(same, key=close.get)
        elif any(match.values()):
            group, official = "grafia", max((o for o in close if match[o]), key=close.get)
        elif n >= (MANY if listed else FEW):
            group = "nome"
        elif not listed:
            group, official = "assente", ""
        else:
            good += 1
            continue
        spot = line.interpolate(.5, normalized=True)
        lon, lat = back.transform(spot.x + 608550, 4349660 - spot.y)
        doubts[group].append((n if group == "nome" else close[official], name, official, lat, lon))
    missing = {o for _, o, _ in numbers if not o.startswith("CONTRADA")} - found
    count = sum(map(len, doubts.values()))
    text = INTRO.format(good=good, alone=alone, count=count, missing=len(missing), date=f"{'1°' if date[6:] == '01' else int(date[6:])} {MONTHS[int(date[4:6]) - 1]} {date[:4]}")
    for group, (title, note) in GROUPS.items():
        text += f"\n## {title}\n\n{note}\n\n| Nome nel gioco | Stradario | Civici | Dove |\n|---|---|---:|---|\n"
        for n, name, official, lat, lon in sorted(doubts[group], key=lambda d: (-d[0], d[1])):
            text += (f"| {name} | {official or '—'} | {n or '—'} | [mappa](https://www.openstreetmap.org/?mlat={lat:.5f}"
                     f"&mlon={lon:.5f}#map=19/{lat:.5f}/{lon:.5f}) |\n")
    OUT.write_text(text)
    print("ANNCSU", date, "·", good, "nomi concordi,", alone, "senza civici vicini ·", {k: len(v) for k, v in doubts.items()}, "·", len(missing),
          "nomi ufficiali assenti")


if __name__ == "__main__":
    main()
