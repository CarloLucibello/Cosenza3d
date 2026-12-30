"""Export Depth Anything 3 poses using the same cohorts as the VGGT comparison."""

import argparse
import json
import statistics
import time
from pathlib import Path

import numpy as np
import torch
from omegaconf import OmegaConf
from PIL import Image, ImageOps
from safetensors.torch import load_file

from depth_anything_3.cfg import create_object
from depth_anything_3.utils.io.input_processor import InputProcessor


ROOT = Path(__file__).resolve().parents[2]
LATO = 504


def immagini_originali(processor, foto, intero):
    # The identity matrices record the resize and crop. The model receives no camera parameters.
    input_foto = [str(file) for file in foto]
    originali = np.repeat(np.eye(3)[None], len(foto), axis=0)
    if intero:
        for i, file in enumerate(foto):
            with Image.open(file) as foto_aperta:
                immagine = ImageOps.exif_transpose(foto_aperta).convert("RGB")
            w, h = immagine.size
            lato = max(w, h)
            sinistra, alto = (lato - w) // 2, (lato - h) // 2
            input_foto[i] = ImageOps.expand(immagine, (sinistra, alto, lato - w - sinistra, lato - h - alto))
            originali[i, :2, 2] = [sinistra, alto]
    frames, _, trasformate = processor(
        input_foto, intrinsics=originali, process_res=LATO, num_workers=4,
    )
    return frames[None], trasformate.numpy()


def carica_pesi(model, file):
    pesi = {nome.removeprefix("model."): v for nome, v in load_file(file).items()}
    # Safetensors stores the shared auxiliary LayerNorm only once.
    parametri = tuple(model.named_parameters(remove_duplicate=False))
    condivisi = {id(p): pesi[nome] for nome, p in parametri if nome in pesi}
    for nome, p in parametri:
        if nome not in pesi and id(p) in condivisi:
            pesi[nome] = condivisi[id(p)]
    model.load_state_dict(pesi)


def gruppo(model, processor, foto, device, ray, intero):
    frames, trasformate = immagini_originali(processor, foto, intero)
    frames = frames.to(device)
    tempi = []
    with torch.inference_mode(), torch.autocast(device.type, torch.bfloat16, enabled=device.type == "cuda"):
        for i in range(4):
            torch.manual_seed(149)
            if device.type == "cuda":
                torch.cuda.synchronize()
                if i == 1:
                    torch.cuda.reset_peak_memory_stats()
            start = time.perf_counter()
            pred = model(frames, use_ray_pose=ray)
            if device.type == "cuda":
                torch.cuda.synchronize()
            if i:
                tempi.append(time.perf_counter() - start)
            if i < 3:
                del pred
    esterne = pred["extrinsics"][0, :, :3].float().cpu().numpy()
    interne = np.linalg.solve(trasformate, pred["intrinsics"][0].float().cpu().numpy())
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
    parser.add_argument("--ray", action="store_true")
    parser.add_argument("--intero", action="store_true", help="Conserva l’inquadratura con bordi neri")
    args = parser.parse_args()
    dati = json.loads((ROOT / "docs/prove-posa/duomo.json").read_text())
    cfg = json.loads((args.checkpoint / "config.json").read_text())
    model = create_object(OmegaConf.create(cfg["config"]))
    carica_pesi(model, args.checkpoint / "model.safetensors")
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model.to(device).eval()
    processor = InputProcessor()
    radice_foto = ROOT / ".cache/riferimenti/duomo"
    esiti = {"revisione": args.checkpoint.name, "checkpoint": args.checkpoint.parents[1].name,
             "ray": args.ray, "intero": args.intero}
    for nome, foto in dati["gruppi"].items():
        if dati["verifica"] in foto:
            raise ValueError("La foto di verifica deve restare fuori dalla stima")
        print(nome, flush=True)
        esiti[nome] = gruppo(model, processor, [radice_foto / (id + ".jpg") for id in foto], device, args.ray, args.intero)
    args.output.write_text(json.dumps(esiti, indent=2, allow_nan=False) + "\n")
    print(args.output)


if __name__ == "__main__":
    main()
