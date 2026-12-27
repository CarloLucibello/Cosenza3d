# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=11"]
# ///
"""Writes the half-size ground textures for phones, public/data/telefono/, from the full ones."""

from pathlib import Path

from PIL import Image

DATA = Path(__file__).resolve().parent.parent / "public" / "data"
Image.MAX_IMAGE_PIXELS = None

(DATA / "telefono").mkdir(exist_ok=True)
for name in ("city", "corso", "collegamento", "ovest", "nord", "est", "valley"):
    image = Image.open(DATA / f"{name}.webp").convert("RGB")
    half = image.resize(((image.width + 1) // 2, (image.height + 1) // 2), Image.Resampling.LANCZOS)
    target = DATA / "telefono" / f"{name}.webp"
    half.save(target, quality=82, method=6)
    print(f"{name}: {image.width}×{image.height} → {half.width}×{half.height}, {target.stat().st_size / 1e6:.2f} MB")
