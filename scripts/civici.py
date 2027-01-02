# /// script
# requires-python = ">=3.11"
# dependencies = ["pyproj>=3.7,<4", "shapely>=2.1,<3", "pillow>=11", "numpy>=2", "scipy>=1.14", "rasterio>=1.4",
#                 "certifi>=2025.1", "duckdb>=1.2"]
# ///
"""House numbers of the explorable area (ANNCSU), under the street names of the game: public/data/civici.json."""
from collections import Counter, defaultdict
import json
import re

from shapely.geometry import MultiLineString, MultiPoint, Point
from shapely.strtree import STRtree

from coordinate import ORIGIN_E, ORIGIN_N
from stradario import key, kind, project, same_street, table
from streets import DATA
from vie import CITY

FAR = 120  # metres from the house numbers of a name to the street of the game with the same one
RENDE = "078102"
SMALL = set("di del della delle dei degli da e dalla al alla ai".split())
ROMAN = re.compile("^(?=[IVX])(X{0,3})(IX|IV|V?I{0,3})$")


def readable(official):
    """VIA CITTA' DI PATERNO => Via Città di Paterno."""
    text = re.sub(r"\b([A-Z]+)([AEIOU])'(?=\s|$)", lambda m: m[1] + m[2].translate(str.maketrans("AEIOU", "ÀÈÌÒÙ")), official)
    words = [w if ROMAN.match(w) else w.lower() if n and w.lower() in SMALL else re.sub(r"[^\W\d_]+", lambda m: m[0].capitalize(), w)
             for n, w in enumerate(text.split())]
    return re.sub(r"\bDell'", "dell'", " ".join(words)).replace("D'Oro", "d'Oro").replace("'", "’")


def main():
    date, rows = table("INDIR_CALA")
    groups = defaultdict(dict)
    for r in rows:
        if r["CODICE_ISTAT"][:3] != "078" or not r["COORD_X_COMUNE"].strip() or not r["CIVICO"].strip("0 "):
            continue
        e, n = project.transform(*(float(r[f"COORD_{c}_COMUNE"].replace(",", ".")) for c in "XY"))
        p = Point(e - ORIGIN_E, ORIGIN_N - n)
        if not CITY.contains(p):
            continue
        # One number per place: the plain one stands for the doors 12/A and 12/B beside it.
        spot, number = (round(p.x), round(p.y)), (int(r["CIVICO"]), r["ESPONENTE"].strip().upper())
        group = groups[r["ODONIMO"], r["CODICE_ISTAT"] == RENDE]
        group[spot] = min(number, group.get(spot, number))
    streets = [(v["nome"], MultiLineString(v["tratti"])) for v in json.loads((DATA / "vie.json").read_text())]
    lines, named, count = STRtree([g for _, g in streets]), Counter(), 0
    out = defaultdict(dict)
    for (official, rende), numbers in groups.items():
        plain = {(n, x // 25, z // 25) for (x, z), (n, letter) in numbers.items() if not letter}
        kept = {(x, z): (n, letter) for (x, z), (n, letter) in numbers.items()
                if not letter or not {(n, x // 25 + a, z // 25 + b) for a in (-1, 0, 1) for b in (-1, 0, 1)} & plain}
        for (x, z), (n, letter) in kept.items():
            near = [(kind(streets[i][0]) != kind(official), key(streets[i][0]) != key(official), streets[i][1].distance(Point(x, z)), streets[i][0])
                    for i in lines.query(Point(x, z), predicate="dwithin", distance=FAR) if same_street(streets[i][0], official)]
            name = min(near)[3] if near else readable(official)
            named[bool(near)] += 1
            out[name, rende][x, z] = f"{n}/{letter}" if letter else str(n)
    data = []
    for (name, rende), numbers in sorted(out.items()):
        # Neighbours follow each other, so that the steps between them are small.
        order = sorted(numbers, key=lambda s: (int(numbers[s].split("/")[0]) % 2, int(numbers[s].split("/")[0]), s))
        steps, last = [], (0, 0)
        for x, z in order:
            steps += [x - last[0], z - last[1]]
            last = x, z
        data.append({"via": name, **({"comune": "Rende"} if rende else {}), "numeri": " ".join(numbers[s] for s in order), "passi": steps})
        count += len(order)
    (DATA / "civici.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("ANNCSU", date, "·", count, "civici in", len(data), "vie ·", dict(named), (DATA / "civici.json").stat().st_size, "byte")


if __name__ == "__main__":
    main()
