"""Export Pi3X poses with the original field of view of every photograph."""

import argparse
import json
import statistics
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image, ImageOps
from safetensors.torch import load_file

from pi3.models.pi3x import Pi3X
from pi3.utils.geometry import recover_intrinsic_from_rays_d, se3_inverse


ROOT = Path(__file__).resolve().parents[2]
LATO = 504


def immagini_originali(foto):
    immagini, trasformate = [], []
    for file in foto:
        with Image.open(file) as foto_aperta:
            immagine = ImageOps.exif_transpose(foto_aperta).convert("RGB")
        w, h = immagine.size
        lato = max(w, h)
        sinistra, alto = (lato - w) // 2, (lato - h) // 2
        quadrata = ImageOps.expand(immagine, (sinistra, alto, lato - w - sinistra, lato - h - alto))
        immagini.append(np.array(quadrata.resize((LATO, LATO), Image.Resampling.BICUBIC)))
        scala = LATO / lato
        trasformate.append([[scala, 0, scala * sinistra], [0, scala, scala * alto], [0, 0, 1]])
    return torch.as_tensor(np.array(immagini)).permute(0, 3, 1, 2)[None].float() / 255, np.array(trasformate)


def gruppo(model, foto, device):
    frames, trasformate = immagini_originali(foto)
    frames = frames.to(device)
    tempi = []
    with torch.inference_mode(), torch.autocast(device.type, torch.bfloat16, enabled=device.type == "cuda"):
        for i in range(4):
            if device.type == "cuda":
                torch.cuda.synchronize()
                if i == 1:
                    torch.cuda.reset_peak_memory_stats()
            start = time.perf_counter()
            pred = model(imgs=frames)
            rays = F.normalize(pred["local_points"].float(), dim=-1)
            interne = recover_intrinsic_from_rays_d(rays, force_center_principal_point=True)
            esterne = se3_inverse(pred["camera_poses"].float())[0, :, :3]
            if device.type == "cuda":
                torch.cuda.synchronize()
            if i:
                tempi.append(time.perf_counter() - start)
            del pred, rays
    esterne = esterne.cpu().numpy()
    interne = np.linalg.solve(trasformate, interne[0].cpu().numpy())
    return {
        "secondi": statistics.median(tempi),
        "piccoAllocatoMiB": torch.cuda.max_memory_allocated() / 2**20 if device.type == "cuda" else None,
        "pose": {f.name: {"esterne": E.tolist(), "interne": K.tolist()}
                 for f, E, K in zip(foto, esterne, interne, strict=True)},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkpoint", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    dati = json.loads((ROOT / "docs/prove-posa/duomo.json").read_text())
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = Pi3X()
    model.load_state_dict(load_file(args.checkpoint / "model.safetensors"))
    model.disable_multimodal()
    model.to(device).eval()
    radice_foto = ROOT / ".cache/riferimenti/duomo"
    esiti = {"revisione": args.checkpoint.name, "checkpoint": args.checkpoint.parents[1].name}
    for nome, foto in dati["gruppi"].items():
        if dati["verifica"] in foto:
            raise ValueError("La foto di verifica deve restare fuori dalla stima")
        print(nome, flush=True)
        esiti[nome] = gruppo(model, [radice_foto / (id + ".jpg") for id in foto], device)
    args.output.write_text(json.dumps(esiti, indent=2, allow_nan=False) + "\n")
    print(args.output)


if __name__ == "__main__":
    main()
