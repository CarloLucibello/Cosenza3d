# /// script
# requires-python = ">=3.11"
# dependencies = ["city3d-tools", "certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.1"]
# [tool.uv.sources]
# city3d-tools = { path = "../tools", editable = true }
# ///
"""Rigenera i tre fogli delle frazioni e delle contrade a sud di Cosenza."""

from argparse import ArgumentParser
from pathlib import Path

from estensione import genera


PRECEDENTI = {"portapiana": (-1140, 260, 1640, 1710), "casali-est": (1160, -1340, 2540, 1710)}


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--tinitaly", type=Path, help="Ritaglio TINITALY a 10 m per eventuali lacune del LiDAR")
    args = parser.parse_args()
    genera("diodato", (-640, 1480, 1060, 3340), [(-400, 1720, 820, 3100)],
           precedenti=PRECEDENTI, fallback=args.tinitaly, alberi=2400)
    genera("santippolito-partenope", (2510, 1430, 4520, 2940), [(2750, 1670, 4280, 2700)],
           precedenti=PRECEDENTI, fallback=args.tinitaly, alberi=2600)
    genera("donnici", (2040, 3360, 4560, 5180), [(2280, 3600, 3260, 4540), (3260, 4230, 4320, 4940)],
           fallback=args.tinitaly, alberi=2900)


if __name__ == "__main__":
    main()
