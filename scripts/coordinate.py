"""Local reference shared by the data preparation scripts and the game."""

import json
from pathlib import Path

_origin = json.loads((Path(__file__).resolve().parents[1] / "dati/coordinate.json").read_text())
EPSG = _origin["epsg"]
UTM_CRS = f"EPSG:{EPSG}"
ORIGIN_E, ORIGIN_N = _origin["east"], _origin["north"]
