# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=11", "wasmtime>=40"]
# ///
"""Writes the ground textures and the sky for phones, public/data/telefono/*.ktx2, from the full ones.

Each ground image is halved (sides rounded up to multiples of 4, which block formats need), the valley and the
sky keep their size. Compressed textures cannot be flipped when uploaded, so every image is stored
upside down. The encoder is the WASI build of Basis Universal in the Binomial repository, pinned to a
commit and run by wasmtime: the same few steps on Linux and macOS, with a single download into
.cache/basisu/. ETC1S with mipmaps and sRGB transfer: the browser transcodes it in a worker to ETC2
(BC7 or BC1 where ETC2 is missing) and keeps it compressed in GPU memory.
"""

import hashlib
import sys
import tempfile
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image
from wasmtime import Config, Engine, ExitTrap, Linker, Module, Store, WasiConfig

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
CACHE = ROOT / ".cache" / "basisu"
COMMIT = "c0a6c16fdc2bc1e0c8478d5834fec88af3550e6a"
ENCODER = CACHE / "basisu_st.wasm"
SHA256 = "bc5b376989524f585cea72ba12fec524c250780d1622d679c93f1aeb7cd60c16"
Image.MAX_IMAGE_PIXELS = None

GROUND = ("city", "corso", "collegamento", "ovest", "nord", "est", "rende", "orizzonte", "orizzonte-rilievo")
# Not colours: two numbers, which the format keeps apart as colour and transparency.
NORMALS = ("orizzonte-rilievo",)
# ETC1S quality 80, effort 6: about 1 MB more to download than the old WebP files. Quality 100 adds
# 6% of size for 0.3 dB; UASTC is 4 to 5 times larger at the same quality.
QUALITY, EFFORT = "80", "6"


def encoder() -> Path:
    if not ENCODER.exists() or hashlib.sha256(ENCODER.read_bytes()).hexdigest() != SHA256:
        CACHE.mkdir(parents=True, exist_ok=True)
        url = f"https://raw.githubusercontent.com/BinomialLLC/basis_universal/{COMMIT}/bin/basisu_st.wasm"
        print(f"downloading {url}")
        ENCODER.write_bytes(urllib.request.urlopen(url).read())
        assert hashlib.sha256(ENCODER.read_bytes()).hexdigest() == SHA256, "unexpected encoder build"
    return ENCODER


def basisu(folder: str, *args: str) -> None:
    config = Config()
    config.cache = True
    engine = Engine(config)
    linker = Linker(engine)
    linker.define_wasi()
    store = Store(engine)
    wasi = WasiConfig()
    wasi.argv = ["basisu", *args]
    wasi.preopen_dir(folder, "/work")
    log = Path(folder) / "log.txt"
    wasi.stdout_file = str(log)
    wasi.stderr_file = str(log)
    store.set_wasi(wasi)
    instance = linker.instantiate(store, Module.from_file(engine, str(encoder())))
    try:
        instance.exports(store)["_start"](store)
    except ExitTrap as stop:
        if stop.code:
            raise SystemExit(log.read_text()[-2000:] + f"basisu failed with code {stop.code}")


def write(image: Image.Image, target: Path, normals=False) -> str:
    """Compresses an image whose sides are multiples of 4."""
    with tempfile.TemporaryDirectory() as folder:
        image.transpose(Image.Transpose.FLIP_TOP_BOTTOM).save(Path(folder) / "in.png")
        # mip_clamp: the ground must not blend its opposite edges, nor the sky its zenith with its horizon
        kind = ("-linear", "-separate_rg_to_color_alpha") if normals else ("-srgb",)
        basisu(folder, "/work/in.png", "-ktx2", "-etc1s", *kind, "-mipmap", "-mip_clamp",
               "-quality", QUALITY, "-effort", EFFORT, "-output_file", "/work/out.ktx2")
        target.parent.mkdir(exist_ok=True)
        target.write_bytes((Path(folder) / "out.ktx2").read_bytes())
    return f"{target.relative_to(DATA)}: {image.size[0]}×{image.size[1]}, {target.stat().st_size / 1e6:.2f} MB"


def encode(name: str) -> str:
    image = Image.open(DATA / f"{name}.webp").convert("RGB")
    size = image.size
    if name in GROUND or (name != "valley" and (DATA / f"{name}.bin").is_file()):
        size = tuple(-(-side // 2) for side in size)
    size = tuple(-(-side // 4) * 4 for side in size)
    if size != image.size:
        image = image.resize(size, Image.Resampling.LANCZOS)
    return write(image, DATA / "telefono" / f"{name}.ktx2", name in NORMALS)


if __name__ == "__main__":
    encoder()
    names = sys.argv[1:] or [*GROUND, "valley", "sky"]
    with ProcessPoolExecutor() as pool:
        for line in pool.map(encode, names):
            print(line)
