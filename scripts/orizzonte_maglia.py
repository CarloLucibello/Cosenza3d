"""Read the mountain mesh and close the holes between its measured faces."""

import gzip

import numpy as np
import shapely


def leggi_orizzonte(path):
    data = gzip.decompress(path.read_bytes())
    header = np.frombuffer(data, dtype="<u4", count=6).copy()
    vertices, houses = (int(value) for value in header[:2])
    size = 3*vertices + 4*houses
    start = 24+2*(size+(size&1))
    points = np.frombuffer(data, dtype="<i2", count=3*vertices, offset=24).reshape(-1, 3) * (10., .1, 10.)
    triangles = np.frombuffer(data, dtype="<u2", offset=start).reshape(-1, 3)
    return data, header, points, triangles


def chiudi_fori(path, valley):
    data, header, points, triangles = leggi_orizzonte(path)
    polygons = shapely.polygons(points[triangles][:, :, [0, 2]])
    ground = shapely.union_all(polygons[shapely.area(polygons) > 0])
    # The rim also has lower vertices for its vertical wall. The repair uses the ones at the surface.
    top = {(points[i, 0], points[i, 2]): i for i in np.argsort(points[:, 1])}
    hole_of_valley = shapely.box(*valley)
    west, north, east, south = valley
    extras = [[], [], [], []]
    for surface in shapely.get_parts(ground):
        for ring in surface.interiors:
            hole = shapely.Polygon(ring)
            if hole.intersection(hole_of_valley).area > 0:
                continue
            for triangle in shapely.get_parts(shapely.constrained_delaunay_triangles(hole)):
                corners = [top[tuple(point)] for point in list(triangle.exterior.coords)[:3]]
                x, _, z = points[corners].mean(axis=0)
                side = 0 if z <= north else 1 if z >= south else 2 if x >= east else 3
                extras[side].append(corners)
    count = sum(map(len, extras))
    if count:
        sides = np.split(triangles, np.cumsum(header[2:])[:-1])
        header[2:] += np.array([len(extra) for extra in extras], dtype="<u4")
        tail = b"".join(side.tobytes()+np.asarray(extra, dtype="<u2").tobytes() for side, extra in zip(sides, extras))
        body = header.tobytes()+data[24:-triangles.nbytes]+tail
        path.write_bytes(gzip.compress(body, 9, mtime=0))
    return count
