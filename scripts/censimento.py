"""ISTAT 2011. Assign local points to census sections in the original CRS of the polygons."""

import csv
import io
import shutil
import urllib.request
from pathlib import Path
from zipfile import ZipFile

import shapefile
from pyproj import CRS, Transformer
from shapely import STRtree
from shapely.geometry import Point, shape

from coordinate import EPSG, ORIGIN_E, ORIGIN_N

CACHE = Path(__file__).resolve().parents[1] / ".cache/istat"
BASE = "https://www.istat.it/storage/cartografia/"
POLYGONS = "basi_territoriali/WGS_84_UTM/2011/R18_11_WGS84.zip"
INDICATORS = "variabili-censuarie/dati-cpa_2011.zip"


def archive(name):
    path = CACHE / Path(name).name
    if not path.is_file():
        CACHE.mkdir(parents=True, exist_ok=True)
        temporary = path.with_suffix(".part")
        with urllib.request.urlopen(BASE + name, timeout=120) as response, temporary.open("wb") as target:
            shutil.copyfileobj(response, target)
        with ZipFile(temporary) as zipped:
            if zipped.testzip():
                raise ValueError(f"Archivio ISTAT danneggiato: {name}")
        temporary.replace(path)
    return ZipFile(path)


def sections(points):
    """For each footprint give SEZ2011, E8–E16 (construction periods) and E17–E20 (storeys)."""
    if not points:
        return {}
    with archive(POLYGONS) as zipped:
        stem = "R18_11_WGS84/R18_11_WGS84."
        crs = CRS.from_wkt(zipped.read(stem + "prj").decode())
        convert = Transformer.from_crs(EPSG, crs, always_xy=True).transform
        xy = {k: Point(*convert(ORIGIN_E + x, ORIGIN_N - z)) for k, (x, z) in points.items()}
        xs, ys = zip(*(p.coords[0] for p in xy.values()))
        bounds = min(xs), min(ys), max(xs), max(ys)
        files = {ext: io.BytesIO(zipped.read(stem + ext)) for ext in ("shp", "shx", "dbf")}
        with shapefile.Reader(**files, encoding="latin-1") as reader:
            polygons = {int(r.record["SEZ2011"]): shape(r.shape.__geo_interface__)
                        for r in reader.iterShapeRecords(bbox=bounds)}

    counts = {}
    with archive(INDICATORS) as zipped, zipped.open("Sezioni di Censimento/R18_indicatori_2011_sezioni.csv") as data:
        for record in csv.DictReader(io.TextIOWrapper(data, encoding="latin-1"), delimiter=";"):
            key = int(record["SEZ2011"])
            if key in polygons:
                counts[key] = tuple(int(record[f"E{i}"].strip() or 0) for i in range(8, 21))

    ids = list(polygons)
    tree = STRtree(list(polygons.values()))
    result = {}
    for key, point in xy.items():
        matches = tree.query(point, predicate="intersects")
        if len(matches):
            section = min(ids[i] for i in matches)
            values = counts.get(section, (0,) * 13)
            result[key] = section, values[:9], values[9:]
    return result
