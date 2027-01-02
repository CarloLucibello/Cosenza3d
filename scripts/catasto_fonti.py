"""Ingombri del gioco, riempimenti WMS e particelle GML nel piano XZ."""
import json
import os
import subprocess
import time
from collections import defaultdict
from io import BytesIO
from pathlib import Path
from urllib.parse import urlencode
from xml.etree import ElementTree as ET
from zipfile import ZipFile

import numpy as np
import shapely as sh
from PIL import Image
from pyproj import Transformer
from rasterio import Affine
from rasterio.features import shapes
from scipy import ndimage
from shapely.geometry import shape

from coordinate import EPSG, ORIGIN_E, ORIGIN_N

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/catasto"
WMS = "https://wms.cartografia.agenziaentrate.gov.it/inspire/wms/ows01.php?"
BULK = "https://wfs.cartografia.agenziaentrate.gov.it/inspire/wfs/GetDataset.php?dataset=CALABRIA.zip"


def game(project):
    raw = subprocess.check_output(["node", "--experimental-strip-types", ROOT / "scripts/catasto.mjs", project])
    data = json.loads(raw)
    city = sh.union_all([sh.box(*bounds) for bounds in data["bounds"]])
    groups = defaultdict(list)
    for b in data["shapes"]:
        poly = sh.Polygon(b["ring"], b.get("holes")).buffer(0)
        # Tieni le pensiline, senza collegarle tra loro con i portali dei cavi ferroviari.
        if b.get("overhead") and poly.buffer(-.5).is_empty:
            continue
        groups[b["id"], b.get("model", False), b.get("modello")].append((poly, b.get("part") or b.get("edificio")))
    houses = []
    graph = data.get("relazioni")
    if graph is not None:
        graph["impronte"] = {}
    for (name, model, model_id), items in groups.items():
        polys = [p for p, _ in items]
        parts = sh.get_parts(sh.union_all(polys, grid_size=.01))
        if model:
            identified = [(sh.set_precision(g, .01), code) for g, code in items if code]
        for i, p in enumerate(parts):
            if model:
                key = f"@{name}#{i+1}"
                ids = sorted({code for g, code in identified if g.intersection(p).area > 0})
                origin = dict(modello=model_id, edifici=ids)
            else:
                members = [k for g, k in items if g.intersection(p).area > 0]
                key = " ".join(members)
                origin = dict(parti=members)
            if graph is not None:
                if key in graph["impronte"]:
                    raise ValueError(f"Impronta del gioco ambigua: {key}")
                graph["impronte"][key] = origin
            houses.append((key, p))
    return city, houses, graph


def download(url, path):
    if path.exists():
        return
    print("Scarico", path.name, flush=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".part")
    subprocess.run(["curl", "-fsSL", "--retry", "2", "--max-time", "480", url, "-o", tmp], check=True)
    if path.suffix == ".png":
        with Image.open(tmp) as im:
            im.verify()
    else:
        with ZipFile(tmp) as archive:
            archive.getinfo("CS.zip")
    tmp.replace(path)
    time.sleep(1.2)


def fills(red, x, z, threshold):
    # Le linee scure tra due campiture sono visibili anche dove l'alfa resta opaco.
    labels, _ = ndimage.label(red >= threshold)
    transform = Affine(.5, 0, x, 0, .5, z)
    for geom, label in shapes(labels, mask=labels > 0, transform=transform, connectivity=4):
        yield f"F{int(label)}", shape(geom).buffer(0)


def wms_tile(x, z):
    # Il WMS offre gli stessi fusi UTM italiani in ETRS89.
    crs = {32632: 25832, 32633: 25833, 32634: 25834}.get(EPSG)
    if crs is None:
        raise ValueError(f"Fuso non supportato dal WMS catastale: EPSG:{EPSG}")
    west, north = ORIGIN_E + x, ORIGIN_N - z
    params = dict(SERVICE="WMS", VERSION="1.3.0", REQUEST="GetMap", LAYERS="fabbricati",
                  STYLES="default", CRS=f"EPSG:{crs}", BBOX=f"{west},{north-1000},{west+1000},{north}",
                  WIDTH=2000, HEIGHT=2000, FORMAT="image/png", TRANSPARENT="TRUE")
    return WMS + urlencode(params), CACHE / "fabbricati" / f"{crs}_{west}_{north}.png"


def buildings(city, threshold):
    x0, z0, x1, z1 = city.bounds
    west, north = [int((v+500)//1000)*1000-500 for v in (x0, z0)]
    xs, zs = range(west, int(x1), 1000), range(north, int(z1), 1000)
    red = np.zeros((2000*len(zs), 2000*len(xs)), np.uint8)
    for j, z in enumerate(zs):
        for i, x in enumerate(xs):
            if city.intersection(sh.box(x, z, x+1000, z+1000)).area == 0:
                continue
            url, path = wms_tile(x, z)
            download(url, path)
            with Image.open(path) as im:
                rgba = np.asarray(im.convert("RGBA"))
            if rgba.shape != (2000, 2000, 4) or not np.any(np.all(rgba == [236, 128, 19, 255], axis=2)):
                raise ValueError(f"{path}: verificare dimensioni, copertura e stile WMS")
            red[j*2000:(j+1)*2000, i*2000:(i+1)*2000] = np.where(rgba[:, :, 3] >= 140, rgba[:, :, 0], 0)
    return list(fills(red, west, north, threshold))


def local(polys, epsg):
    tr = Transformer.from_crs(epsg, EPSG, always_xy=epsg == 4326)

    def convert(x, y):
        east, north = tr.transform(x, y)
        return east-ORIGIN_E, ORIGIN_N-north

    return sh.transform(polys, convert, interleaved=False)


def vector(path):
    features = json.loads(path.read_text())["features"]
    keys = [str(f["id"]) if f.get("id") is not None else "" for f in features]
    polys = [shape(f["geometry"]) for f in features]
    if not keys or not all(keys) or len(set(keys)) != len(keys) or not all(
        p.is_valid and p.area > 0 and p.geom_type in ("Polygon", "MultiPolygon") for p in polys
    ):
        raise ValueError("Servono poligoni validi con ID univoci")
    return list(zip(keys, local(polys, 4326), strict=True))


def parse(stream, bounds):
    a, b, c, d = bounds
    collection, inside = True, None
    for _, node in ET.iterparse(stream):
        if node.tag.endswith("}Envelope"):
            if not node.attrib["srsName"].endswith("::6706"):
                raise ValueError("CRS delle particelle diverso da EPSG:6706")
            x, y = map(float, node.findtext("{*}lowerCorner").split())
            X, Y = map(float, node.findtext("{*}upperCorner").split())
            inside = X >= a and Y >= b and x <= c and y <= d
            if collection and not inside:
                return
            collection = False
        elif node.tag.endswith("}CadastralParcel"):
            if inside is None:
                raise ValueError("Estensione mancante per la particella")
            if inside:
                key = node.findtext("{*}NATIONALCADASTRALREFERENCE")
                polygons = node.findall(".//{*}Polygon")
                if not key or not polygons:
                    raise ValueError("Identificativo o geometria mancante per la particella")
                for poly in polygons:
                    rings = [np.fromstring(r.text, sep=" ").reshape(-1, 2)
                             for r in poly.iterfind(".//{*}posList")]
                    yield key, sh.Polygon(rings[0], rings[1:])
            inside = None
            node.clear()


def parcel_bounds(city):
    x, z, X, Z = city.bounds
    return Transformer.from_crs(EPSG, 6706).transform_bounds(ORIGIN_E+x, ORIGIN_N-Z, ORIGIN_E+X, ORIGIN_N-z)


def parcels(city):
    path = CACHE / "CALABRIA.zip"
    download(BULK, path)
    bounds = parcel_bounds(city)
    items = []
    with ZipFile(path) as region, ZipFile(BytesIO(region.read("CS.zip"))) as province:
        for town in province.namelist():
            with ZipFile(BytesIO(province.read(town))) as archive:
                name = next(n for n in archive.namelist() if n.endswith("_ple.gml"))
                with archive.open(name) as stream:
                    items.extend(parse(stream, bounds))
    keys, geoms = zip(*items)
    polygons = sh.buffer(local(geoms, 6706), 0)
    return [(k, p) for k, p in zip(keys, polygons) if p.intersects(city)]


def streets(project, points):
    streets = json.loads((project / "public/data/vie.json").read_text())
    lines = [sh.MultiLineString(s["tratti"]) for s in streets]
    return [streets[i]["nome"] for i in sh.STRtree(lines).nearest(points)]


def photos(out):
    """Trasformazione affine locale di ogni tessera AGEA già disponibile."""
    from colori import EDGE, TILES, ZOOM

    size = 2*EDGE / 2**ZOOM
    transform = Transformer.from_crs(3857, EPSG, always_xy=True)
    for path in sorted(TILES.glob(f"{ZOOM}-*-*.jpg")):
        _, row, col = map(int, path.stem.split("-"))
        x, y = col*size-EDGE, EDGE-row*size
        east, north = transform.transform([x, x+size, x], [y, y, y-size])
        a, b, c = east
        u, v, w = north
        yield os.path.relpath(path, out), a-ORIGIN_E, ORIGIN_N-u, b-a, u-v, c-a, u-w


def survey(city):
    import lidar

    bounds = tuple(map(int, city.bounds))
    x0, z0 = bounds[:2]
    h = lidar.grid("last", bounds, 1) - lidar.grid("dtm", bounds, 1)

    def above(poly):
        a, b, c, d = poly.bounds
        z, x = np.mgrid[max(0, int(b-z0)):min(h.shape[0], int(d-z0)+1),
                        max(0, int(a-x0)):min(h.shape[1], int(c-x0)+1)]
        mask = sh.contains_xy(poly, x+x0, z+z0)
        values = h[z[mask], x[mask]]
        good = values[np.isfinite(values)]
        if len(good) >= max(5, .8*len(values)):
            return float(np.mean(good > 2.2))

    return above
