# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.1"]
# ///
"""Fogli di Andreotta, Castrolibero e del centro storico di Rende."""

import argparse
import gzip
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import map_coordinates

import lidar
from collegamento import DATA, STEP, valley_colors
from colori import covers
from estensione import genera
from terrain import VALLEY


CASTROLIBERO = (-6000, -2860, -2870, -1180)
RENDE = (-7560, -5670, -2160, -3960)
VOLO_CASTROLIBERO = ((-5850, -2610, -3110, -1450),)
VOLO_RENDE = ((-5700, -5440, -2390, -4670), (-7100, -5150, -5450, -4210))


def raccorda_orizzonte(bounds, dem):
    """Sul lato esterno il terreno incontra la superficie triangolata dei monti, non il bordo della valle."""
    rim = 140
    x0, z0, x1, z1 = bounds
    xs = np.arange(x0, x1 + 1, STEP)
    zs = np.arange(z0, z1 + 1, STEP)
    x, z = np.meshgrid(xs, zs)
    edge = np.minimum(np.minimum(x-x0, x1-x), np.minimum(z-z0, z1-z))
    need = (x < VALLEY[0]) & (edge < rim)
    if not need.any():
        return dem

    data = gzip.decompress((DATA / "orizzonte.bin").read_bytes())
    vertices, houses = np.frombuffer(data, dtype="<u4", count=2).astype(int)
    size = 3*vertices + 4*houses
    points = np.frombuffer(data, dtype="<i2", count=3*vertices, offset=24).reshape(-1, 3) * (10., .1, 10.)
    triangles = np.frombuffer(data, dtype="<u2", offset=24+2*(size+(size&1))).reshape(-1, 3)
    heights = np.full(dem.shape, np.nan, np.float32)
    for tri in points[triangles]:
        lo, hi = tri.min(axis=0), tri.max(axis=0)
        left, right = xs.searchsorted(lo[0]), xs.searchsorted(min(hi[0], VALLEY[0]), side="right")
        top, bottom = zs.searchsorted(lo[2]), zs.searchsorted(hi[2], side="right")
        window = np.s_[top:bottom, left:right]
        if not need[window].any():
            continue
        a, b, c = tri
        u, v = b-a, c-a
        area = u[0]*v[2] - u[2]*v[0]
        if abs(area) < 1e-6:
            continue
        dx, dz = x[window]-a[0], z[window]-a[2]
        s, t = (dx*v[2] - dz*v[0])/area, (u[0]*dz - u[2]*dx)/area
        inside = need[window] & (s >= -1e-8) & (t >= -1e-8) & (s+t <= 1+1e-8)
        heights[window][inside] = (a[1] + s*u[1] + t*v[1])[inside]
    if not np.isfinite(heights[need]).all():
        raise ValueError(f"L’orizzonte non copre il bordo del foglio {bounds}")
    smooth = edge[need] / rim
    smooth = smooth*smooth*(3-2*smooth)
    dem[need] = heights[need] + (dem[need] - heights[need])*smooth
    return dem


def colori_orizzonte(sheet):
    """Fuori dalla valle la tinta al bordo del foglio viene dallo stesso atlante dei monti."""
    result = valley_colors(sheet).copy()
    x0, z0, x1, z1 = sheet.bounds
    cols, rows = sheet.size
    xs, zs = x0+np.arange(cols)*(x1-x0)/cols, z0+np.arange(rows)*(z1-z0)/rows
    west = VALLEY[0]
    cut = xs.searchsorted(west)
    if cut == 0:
        return result

    atlas = Image.open(DATA / "orizzonte.webp").convert("RGB")
    width, height = atlas.size

    def polar(image, x, z):
        u = (np.arctan2(x, -z)/(2*np.pi)+.5)*width
        v = (1-np.log(np.hypot(x, z)/5900)/np.log(78000/5900))*height
        values = np.asarray(image, np.float32)
        return np.stack([map_coordinates(values[..., i], [v, u], mode="nearest", order=1)
                         for i in range(3)], axis=-1)

    xs, zs = np.meshgrid(xs[:cut], zs+2250)
    outside_colour = polar(atlas, xs, zs)
    edge_colour = polar(atlas.filter(ImageFilter.GaussianBlur(14)), np.full_like(zs[:, :1], west), zs[:, :1])
    from_valley = result[:, cut:cut+1]
    correction = np.clip(from_valley-edge_colour, -40, 40)
    weight = np.clip(1 - (west-xs)/3500, 0, 1)
    result[:, :cut] = np.clip(outside_colour + correction*weight[..., None], 0, 255)
    return result


def coperture(id, bounds):
    path = DATA / f"{id}.json"
    data = json.loads(path.read_text())
    x0, z0, x1, z1 = bounds
    borgo = [b for b in data["buildings"] if x0 <= b["ring"][0][0] <= x1 and z0 <= b["ring"][0][1] <= z1]
    colours = covers(borgo)
    for building in borgo:
        measured = colours.get(building["id"])
        if measured:
            building["cover"], sheet = measured
            if sheet:
                building["sheet"] = True
    path.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scarica-lidar", action="store_true", help="chiede al MASE le tavole che mancano")
    parser.add_argument("--riserva", type=Path, help="ritaglio TINITALY georeferenziato per celle senza LiDAR")
    args = parser.parse_args()
    if args.scarica_lidar:
        west, north, east, south = (-7680, -5790, -2040, -1060)
        lidar.CITY = (lidar.ORIGIN_E+west, lidar.ORIGIN_N-south, lidar.ORIGIN_E+east, lidar.ORIGIN_N-north)
        lidar.download()
    genera("castrolibero", CASTROLIBERO, VOLO_CASTROLIBERO, fallback=args.riserva, alberi=4300)
    genera("rende-borgo", RENDE, VOLO_RENDE, fallback=args.riserva, alberi=4500,
           precedenti={"castrolibero": CASTROLIBERO}, base=colori_orizzonte, raccorda=raccorda_orizzonte)
    coperture("castrolibero", (-5840, -2280, -5360, -1650))
    coperture("rende-borgo", (-6980, -4990, -6300, -4280))


if __name__ == "__main__":
    main()
