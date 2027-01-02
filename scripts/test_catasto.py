# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "numpy>=2", "pillow>=10", "pyproj>=3.7,<4", "rasterio>=1.4,<2",
#                 "scipy>=1.14", "shapely>=2.1,<3"]
# ///
"""Verifiche sintetiche, senza rete né dati del gioco."""
import json
import unittest
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import numpy as np
from shapely import Point, Polygon, box
from shapely.affinity import rotate, translate

import catasto
import catasto_fonti as src


class Corrispondenze(unittest.TestCase):
    def cases(self, game, refs):
        city = box(-50, -50, 100, 100)
        a, b = np.array(game), np.array(refs)
        rows = list(catasto.compare(city, a, b, catasto.links(a, b)))
        self.assertEqual(sorted(i for _, a, _ in rows for i in a), list(range(len(game))))
        self.assertEqual(sorted(i for _, _, b in rows for i in b), list(range(len(refs))))
        return [r for r, _, _ in rows]

    def test_graph(self):
        block = box(0, 0, 20, 10)
        pair = [box(0, 0, 10, 10), box(10, 0, 20, 10)]
        self.assertEqual(self.cases([block], pair)[0]["tipo"], "1:N")
        self.assertEqual(self.cases(pair, [block])[0]["tipo"], "N:1")
        self.assertEqual([r["tipo"] for r in self.cases(pair, pair)], ["1:1", "1:1"])
        crossed = [box(0, 0, 20, 5), box(0, 5, 20, 10)]
        r, = self.cases(pair, crossed)
        self.assertEqual((r["tipo"], r["iou"]), ("N:M", 1))

    def test_courtyard_and_border(self):
        outer = box(0, 0, 40, 40).difference(box(5, 5, 35, 35))
        r, s = self.cases([outer], [box(10, 10, 20, 20)])
        self.assertEqual((r["tipo"], s["tipo"], s["cop_mappa"]), ("solo gioco", "solo mappa", 0))
        left = box(91, 10, 99, 40)
        r, = self.cases([left], [translate(left, -2)])
        self.assertEqual(r["bordo"], 1)
        self.assertFalse(catasto.priority(r, [left]))

    def test_buildings_and_models(self):
        graph = dict(edifici={"E1": {}, "E2": {}, "E3": {}},
                     parti={"a": {"edificio": "E1"}, "b": {"edificio": "E1"}},
                     modelli={"stazione": {"nome": "Stazione", "edifici": ["E2", "E3"]}},
                     impronte={"a b": {"parti": ["a", "b"]}, "@S#1": {"modello": "stazione", "edifici": ["E3"]}})
        rows = [dict(caso="C1"), dict(caso="C2")]
        inventory = [dict(caso="C1", fonte="gioco", id=k, m2=30, particelle=[("P", .8)]) for k in graph["impronte"]]
        links = [dict(gioco="a b", mappa="F1", comuni_m2=12), dict(gioco="a b", mappa="F2", comuni_m2=15)]
        index = catasto.annotate(graph, rows, inventory, links)
        self.assertEqual(rows[0]["edifici"], ["E1", "E3"])
        self.assertEqual(rows[0]["modelli"], ["stazione"])
        self.assertEqual(rows[1]["edifici"], [])
        self.assertEqual(index["modelli"]["stazione"]["senzaImpronta"], ["E2"])
        self.assertEqual(graph["edifici"]["E3"]["impronte"], ["@S#1"])
        self.assertEqual(graph["edifici"]["E1"]["impronte"], ["a b"])
        self.assertNotIn("impronte", graph["edifici"]["E2"])
        self.assertEqual(graph["impronte"]["a b"]["particelle"], {"P": .8})
        self.assertEqual([link["mappa"] for link in graph["impronte"]["a b"]["legami"]], ["F1", "F2"])
        self.assertEqual(graph["impronte"]["@S#1"]["legami"], [])

    def test_weak_overlap_and_ties(self):
        p = box(0, 0, 10, 10)
        r, = self.cases([p], [translate(p, 14)])
        self.assertEqual((r["tipo"], r["indizi"], r["dx_m"]), ("vicini", "traslazione", -14))
        a, b, c = self.cases([p], [translate(p, -9), translate(p, 9)])
        self.assertEqual([a["tipo"], b["tipo"], c["tipo"]], ["solo gioco", "solo mappa", "solo mappa"])
        self.assertAlmostEqual(a["cop_gioco"], .2)
        r, = self.cases([p, p], [p])
        self.assertEqual(r["cop_mappa"], 1)

    def test_alignment(self):
        p = box(0, 0, 30, 10)
        for q, flag in [(translate(p, 0, 4), "traslazione"), (rotate(p, 30), "rotazione"),
                        (box(0, 0, 30, 5), "forma"), (p, "")]:
            r, = self.cases([q], [p])
            self.assertEqual(r["indizi"], flag)
        self.assertIsNone(catasto.axis(box(0, 0, 10, 10)))


class Fonti(unittest.TestCase):
    def test_torino(self):
        lon, lat = 7.68238649963, 45.06810079990
        with patch.multiple(src, EPSG=32632, ORIGIN_E=396275, ORIGIN_N=4991360):
            for epsg, point in [(4326, Point(lon, lat)), (6706, Point(lat, lon))]:
                self.assertLess(src.local([point], epsg)[0].distance(Point(0, 0)), .01)
            bounds = src.parcel_bounds(box(-5, -5, 5, 5))
            self.assertTrue(box(*bounds).contains(Point(lat, lon)))

    def test_wms_tiles(self):
        url, path = src.wms_tile(-500, -500)
        self.assertEqual(parse_qs(urlsplit(url).query)["CRS"], ["EPSG:25833"])
        with patch.multiple(src, EPSG=32632, ORIGIN_E=396275, ORIGIN_N=4991360):
            url, other = src.wms_tile(-500, -500)
            query = parse_qs(urlsplit(url).query)
            self.assertEqual(query["CRS"], ["EPSG:25832"])
            self.assertEqual(query["BBOX"], ["395775,4990860,396775,4991860"])
            self.assertNotEqual(path, other)

    def test_mosaic(self):
        red = np.full((12, 24), 236, np.uint8)
        red[:, 15] = 15
        red[4:8, 4:8] = 0
        (_, a), (_, b) = src.fills(red, -10, -5, 130)
        self.assertEqual(len(a.interiors), 1)
        self.assertEqual(a.bounds, (-10, -5, -2.5, 1))
        self.assertEqual(b.bounds, (-2, -5, 2, 1))
        self.assertEqual(a.area, 41)

    def test_parcel(self):
        gml = b"""<root xmlns:g="urn:gml">
        <g:Envelope srsName="urn:ogc:def:crs:EPSG::6706">
          <g:lowerCorner>39 16</g:lowerCorner><g:upperCorner>40 17</g:upperCorner>
        </g:Envelope>
        <g:CadastralParcel>
          <g:Envelope srsName="urn:ogc:def:crs:EPSG::6706">
            <g:lowerCorner>39 16</g:lowerCorner><g:upperCorner>40 17</g:upperCorner>
          </g:Envelope>
          <g:NATIONALCADASTRALREFERENCE>p1</g:NATIONALCADASTRALREFERENCE>
          <g:Polygon><g:posList>39 16 39 17 40 17 40 16 39 16</g:posList></g:Polygon>
        </g:CadastralParcel></root>"""
        self.assertFalse(list(src.parse(BytesIO(gml), (41, 12, 42, 13))))
        parcels = list(src.parse(BytesIO(gml), (39, 16, 40, 17)))
        refs = np.array([box(39, 16, 39.5, 16.5), box(39.6, 16, 40, 17)])
        self.assertEqual(catasto.register(refs, parcels), [[("p1", 1)], [("p1", 1)]])

    def test_geojson(self):
        ring = [[16.25, 39.29], [16.251, 39.29], [16.251, 39.291], [16.25, 39.29]]
        feature = {"id": "A", "type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]}}
        with TemporaryDirectory() as d:
            path = Path(d) / "sagome.geojson"
            path.write_text(json.dumps({"features": [feature]}))
            (key, p), = src.vector(path)
            self.assertEqual(key, "A")
            self.assertTrue(p.within(box(-3000, -6700, 1400, 500)))
            self.assertTrue(p.equals_exact(src.local([Polygon([a[::-1] for a in ring])], 6706)[0], .1))
            path.write_text(json.dumps({"features": [feature, feature]}))
            with self.assertRaises(ValueError):
                src.vector(path)


if __name__ == "__main__":
    unittest.main()
