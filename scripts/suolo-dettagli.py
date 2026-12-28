#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2.0", "pillow>=11", "scipy>=1.14"]
# ///
"""Detail maps of the ground: public/data/suolo-dettaglio.webp, read by src/suolo.ts and src/roadShader.ts.

uv run --script scripts/suolo-dettagli.py

Four tileable grey maps of 512 px packed in the channels of one image, each repeating every metre or so. They hold the
variation of brightness only: the colour comes from the class of the ground. R lawn, G dry grass and bare earth,
B gravel, A asphalt and concrete. They are taken from the Color maps of ambientCG (CC0, https://ambientcg.com):
Grass004, Ground037, Gravel005 and Asphalt031, flattened so that no large patch repeats, with their mean at 0.5.
"""

import io
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/suolo/cc0"
OUT = ROOT / "public/data/suolo-dettaglio.webp"
SIDE = 512
# material, high-pass radius in source pixels, how many standard deviations fill half of the range
MAPS = [("Grass004", 48, 3.6), ("Ground037", 64, 3.2), ("Gravel005", 40, 3.0), ("Asphalt031", 40, 3.4)]


def colour_map(name):
    path = CACHE / name / f"{name}_1K-JPG_Color.jpg"
    if not path.is_file():
        url = f"https://ambientcg.com/get?file={name}_1K-JPG.zip"
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=120) as r:
            zipfile.ZipFile(io.BytesIO(r.read())).extractall(CACHE / name)
    return np.asarray(Image.open(path).convert("RGB"), np.float32) / 255


def flat(name, radius, spread):
    rgb = colour_map(name)
    linear = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)
    light = linear @ np.array([.2126, .7152, .0722], np.float32)
    # The maps tile, so the blur wraps around.
    ratio = np.log(light + .01) - np.log(ndi.gaussian_filter(light, radius, mode="wrap") + .01)
    ratio -= ratio.mean()
    out = .5 + ratio / (spread * ratio.std()) * .5
    small = np.asarray(Image.fromarray(np.clip(out * 255, 0, 255).astype(np.uint8)).resize((SIDE, SIDE), Image.Resampling.BOX))
    return small


def main():
    channels = [flat(*m) for m in MAPS]
    image = Image.fromarray(np.stack(channels, -1), "RGBA")
    image.save(OUT, quality=80, alpha_quality=70, method=6)
    print(f"{OUT.name}: {OUT.stat().st_size / 1024:.0f} kB, means {[round(float(c.mean()), 1) for c in channels]}")


if __name__ == "__main__":
    main()
