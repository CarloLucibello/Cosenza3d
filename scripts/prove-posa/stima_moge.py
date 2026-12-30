"""Export a MoGe-2 lens and central depth estimate for each original photograph."""

import argparse
import hashlib
import json
import math
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageOps

from moge.model.v2 import MoGeModel


def immagine(file, device):
    with Image.open(file) as foto:
        foto = ImageOps.exif_transpose(foto).convert("RGB")
        foto.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
        pixels = np.array(foto)
    return torch.as_tensor(pixels, device=device).permute(2, 0, 1).float() / 255


def stima(model, pixels):
    output = model.infer(pixels)
    fov = math.degrees(2 * math.atan(0.5 / float(output["intrinsics"][1, 1])))
    depth = output["depth"]
    h, w = depth.shape
    crop = depth[round(.45 * h):round(.55 * h), round(.45 * w):round(.55 * w)]
    finite = crop[torch.isfinite(crop) & (crop > 0)]
    distanza = float(finite.median()) if finite.numel() >= crop.numel() / 2 else None
    return fov, distanza


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkpoint", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("foto", type=Path, nargs="+")
    args = parser.parse_args()
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = MoGeModel.from_pretrained(args.checkpoint).to(device).eval()
    if device.type == "cuda":
        torch.cuda.reset_peak_memory_stats()
    esiti = {}
    with torch.inference_mode():
        stima(model, immagine(args.foto[0], device))
        for file in args.foto:
            pixels = immagine(file, device)
            if device.type == "cuda":
                torch.cuda.synchronize()
            start = time.perf_counter()
            fov, distanza = stima(model, pixels)
            esiti[file.stem] = {
                "sha256": hashlib.sha256(file.read_bytes()).hexdigest(),
                "fov": fov,
                "profondita": distanza,
                "inferenzaS": time.perf_counter() - start,
            }
    esito = {
        "modello": "microsoft/moge-2-vitl",
        "revisione": args.checkpoint.parent.name,
        "device": torch.cuda.get_device_name() if device.type == "cuda" else "CPU",
        "piccoAllocatoMiB": torch.cuda.max_memory_allocated() / 2**20 if device.type == "cuda" else None,
        "foto": esiti,
    }
    args.output.write_text(json.dumps(esito, indent=2, allow_nan=False) + "\n")
    print(args.output)


if __name__ == "__main__":
    main()
