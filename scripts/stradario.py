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
from shapely.geometry import MultiLineString, MultiPoint, Point
from shapely.strtree import STRtree

from coordinate import EPSG, ORIGIN_E, ORIGIN_N
from streets import DATA, ROOT, project
from vie import ADDITIONS, CITY, CORRECTIONS

URL = "https://anncsu.open.agenziaentrate.gov.it/age-inspire/opendata/anncsu/getds.php?"
CACHE = ROOT / ".cache/anncsu"
OUT = ROOT / "docs/vie-da-verificare.md"
NEAR, SAME = 25, 60  # metres from a house number to the street it belongs to, and to any street with its name
SPREAD = 300  # metres from the house numbers of a name to a street with the same one, however far apart they are
FEW, MANY = 3, 10  # house numbers that make another name worth a check: street unknown to the register, or listed in it
TYPES = set("""VIA VIALE PIAZZA PIAZZALE PIAZZETTA LARGO CORSO VICO VICOLO VICOLETTO TRAVERSA SALITA PONTE CONTRADA GRADONI
LUNGO STRADA ROTONDA LUNGOCRATI LUNGOBUSENTO RAMPA SOTTOPORTICO SOTTOPORTICI""".split())
FILLERS = set("DI DE DEL DELLA DELLE DEI DEGLI DA E D DELL DALLA LA IL I LO S".split())
NUMBERS = {"PRIMO": "I", "PRIMA": "I", "SECONDO": "II", "SECONDA": "II", "TERZO": "III", "TERZA": "III",
           "QUARTO": "IV", "QUARTA": "IV", "1": "I", "VENTITREESIMO": "XXIII"}
ORDINALS = {"I", "II", "III", "IV"}
SKIP = ("Ponte ", "Strada Provinciale ", "Strada Statale ", "piazzetta")
NOT_STREETS = ("CONTRADA ", "STRADA COMUNALE ", "STRADA PROVINCIALE ", "STRADA STATALE ")
MONTHS = "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre".split()
INTRO = """# Nomi delle vie da verificare

File generato da `uv run --script scripts/stradario.py`: non modificarlo a mano.

I nomi delle vie vengono da OpenStreetMap. Altri {added}, di strade che lì non hanno nome o non sono disegnate, vengono dallo stradario ufficiale ANNCSU del {date}. In tutto {good} nomi si ritrovano nello stradario, {alone} non hanno civici vicini con cui confrontarli e {count} non coincidono. Qui trovi questi ultimi. Anche lo stradario contiene errori, quindi decide la **targa sul posto**.

Dopo aver letto una targa, aggiungi una riga a `scripts/vie_correzioni.json`, anche quando il nome attuale è giusto:

```json
"Nome in OpenStreetMap": {{"nome": "Nome sulla targa", "motivo": "targa"}}
```

Poi esegui `uv run --script scripts/vie.py` e di nuovo `scripts/stradario.py`: la via esce dall’elenco.

**Civici** conta i numeri civici ufficiali con quel nome accanto alla via: più sono, più il dubbio è fondato. In fondo ci sono i {missing} nomi ufficiali che non hanno ancora una via nel gioco.

Quando invece la targa conferma uno dei [nomi senza una via](#nomi-senza-una-via), aggiungi il suo tracciato a `scripts/vie_aggiunte.json`: gli ID delle strade senza nome in OpenStreetMap o i punti disegnati sull’ortofoto, in metri locali.

Fonti: © OpenStreetMap contributors, ODbL 1.0. Stradario e indirizzario [ANNCSU](https://www.anncsu.gov.it/), Agenzia delle Entrate e Istat, CC BY 4.0.
"""
GROUPS = {
    "nome": ("Nome diverso", "I civici lungo la via portano un altro nome. Può anche essere una traversa senza civici propri."),
    "grafia": ("Grafia diversa", "La via è la stessa, il nome è scritto in due modi."),
    "tipo": ("Tipo diverso", "Cambia solo la prima parola: via, viale, traversa, largo."),
    "assente": ("Assente nello stradario", "Il Comune non registra questo nome e accanto ci sono pochi civici."),
}
MISSING = """
## Nomi senza una via

Nomi ufficiali con civici nell’area esplorabile, ma senza una via corrispondente nel gioco. Molti sono il nome vecchio o il secondo nome di una via già presente: accanto alla **via più vicina** c’è quanti dei civici le stanno vicino. Per gli altri i civici sono troppo pochi, sparsi fra più vicoli o tutti nello stesso **punto**, e non dicono dove passa la strada. Sono escluse le contrade e le strade statali, provinciali e comunali.

| Stradario | Civici | Punti | Via più vicina | Dove |
|---|---:|---:|---|---|
"""
back = Transformer.from_crs(EPSG, 4326, always_xy=True)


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


def types(name):
    return [w for w in words(name) if w in TYPES]


def kind(name):
    found = types(name)
    return next((w for w in found if w.startswith("LUNGO") and w != "LUNGO"), found[0] if found else "")


def alike(a, b):
    """0 different, 1 similar spelling, 2 the same words or a shortened name."""
    if key(a) <= key(b) or key(b) <= key(a):
        return 2
    a, b = ("".join(w for w in words(n) if w not in TYPES | FILLERS) for n in (a, b))
    return int(SequenceMatcher(None, a, b).ratio() >= .8)


def same_street(name, official):
    """The same words or a similar spelling, and the same number for the lanes that differ only by it."""
    return key(name) & ORDINALS == key(official) & ORDINALS and alike(name, official)


def link(p):
    lon, lat = back.transform(p.x + ORIGIN_E, ORIGIN_N - p.y)
    return f"[mappa](https://www.openstreetmap.org/?mlat={lat:.5f}&mlon={lon:.5f}#map=19/{lat:.5f}/{lon:.5f})"


def without_street(numbers, streets, lines):
    """The official names that no street of the game carries, town by town: distant streets share the same name."""
    names = defaultdict(list)
    for p, official, town in numbers:
        if not official.startswith(NOT_STREETS):
            names[official, town].append(p)
    listed = {(town, kind(official), key(official)) for official, town in names}
    for (official, town), points in names.items():
        near = Counter(i for p in points if p.distance(streets[i := lines.nearest(p)][1]) < NEAR)
        spots = MultiPoint(points)
        for i in lines.query(spots, predicate="dwithin", distance=SPREAD):
            name, line = streets[i]
            same = same_street(name, official)
            if key(name) == key(official) and (kind(name) == kind(official) or set(types(name)) == set(types(official))):
                break
            if kind(name) == kind(official) and same and line.distance(spots) < SAME:
                break
            if same and near[i] >= .4 * len(points) and (town, kind(name), key(name)) not in listed:
                break
        else:
            yield official, points, near.most_common(1)


def main():
    date, rows = table("INDIR_CALA")
    numbers = []
    for r in rows:
        if r["CODICE_ISTAT"][:3] != "078" or not r["COORD_X_COMUNE"].strip():
            continue
        e, n = project.transform(*(float(r[f"COORD_{c}_COMUNE"].replace(",", ".")) for c in "XY"))
        p = Point(e - ORIGIN_E, ORIGIN_N - n)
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

    doubts, good, alone = defaultdict(list), 0, 0
    for (name, line), here in zip(streets, own):
        around = [numbers[i] for i in points.query(line, predicate="dwithin", distance=SAME)]
        close = Counter(o for _, o, _ in around)
        match = {o: alike(name, o) for o in close}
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
        doubts[group].append((n if group == "nome" else close[official], name, official, link(spot)))
    missing = sorted(without_street(numbers, streets, lines), key=lambda m: (-len(m[1]), m[0]))
    count = sum(map(len, doubts.values()))
    text = INTRO.format(added=len(ADDITIONS), good=good, alone=alone, count=count, missing=len(missing), date=f"{'1°' if date[6:] == '01' else int(date[6:])} {MONTHS[int(date[4:6]) - 1]} {date[:4]}")
    for group, (title, note) in GROUPS.items():
        text += f"\n## {title}\n\n{note}\n\n| Nome nel gioco | Stradario | Civici | Dove |\n|---|---|---:|---|\n"
        for n, name, official, where in sorted(doubts[group], key=lambda d: (-d[0], d[1])):
            text += f"| {name} | {official or '—'} | {n or '—'} | {where} |\n"
    text += MISSING
    for official, points, near in missing:
        nearest = f"{streets[near[0][0]][0]}, {near[0][1]} su {len(points)}" if near else "—"
        middle = MultiPoint(points).centroid
        text += (f"| {official} | {len(points)} | {len({(round(p.x), round(p.y)) for p in points})} | {nearest} | "
                 f"{link(min(points, key=middle.distance))} |\n")
    OUT.write_text(text)
    print("ANNCSU", date, "·", good, "nomi concordi,", alone, "senza civici vicini ·", {k: len(v) for k, v in doubts.items()}, "·", len(missing),
          "nomi ufficiali assenti")


if __name__ == "__main__":
    main()
