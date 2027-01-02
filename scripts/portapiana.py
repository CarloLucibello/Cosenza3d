# /// script
# requires-python = ">=3.11"
# dependencies = ["city3d-tools", "certifi>=2025.1", "duckdb>=1.2", "numpy>=2", "pillow>=11", "pyproj>=3.7", "rasterio>=1.4",
#                 "scipy>=1.14", "shapely>=2.1"]
# [tool.uv.sources]
# city3d-tools = { path = "../tools", editable = true }
# ///
"""Rigenera i fogli di Portapiana, Cozzo Piscopani e della strada per le piscine di Casali."""

from estensione import genera


PORTAPIANA = (-1140, 260, 1640, 1710)
CASALI = (1160, -1340, 2540, 1710)


if __name__ == "__main__":
    genera("portapiana", PORTAPIANA, [(-900, 500, 1400, 950), (780, 950, 1400, 1470)])
    genera("casali-est", CASALI, [(1400, -1100, 2300, 1470)], precedenti={"portapiana": PORTAPIANA})
