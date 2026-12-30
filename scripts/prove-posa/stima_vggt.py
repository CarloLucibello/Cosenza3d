"""Export VGGT poses and intrinsics in the pixel coordinates of the original images."""

import argparse
import json
import statistics
import time
from pathlib import Path

import torch
from safetensors.torch import load_file

from vggt.models.vggt import VGGT
from vggt.utils.load_fn import load_and_preprocess_images_square
from vggt.utils.pose_enc import pose_encoding_to_extri_intri


ROOT = Path(__file__).resolve().parents[2]
LATO = 518


def predici(model, immagini, device):
    with torch.inference_mode(), torch.autocast(device.type, torch.bfloat16, enabled=device.type == "cuda"):
        tokens, indici = model.aggregator(immagini[None])
        enc = model.camera_head(tokens)[-1]
    return pose_encoding_to_extri_intri(enc.float(), (LATO, LATO))


def gruppo(model, foto, device):
    immagini, ritagli = load_and_preprocess_images_square(foto, target_size=LATO)
    immagini = immagini.to(device)
    tempi = []
    for i in range(4):
        if device.type == "cuda":
            torch.cuda.synchronize()
            if i == 1:
                torch.cuda.reset_peak_memory_stats()
        start = time.perf_counter()
        esterne, interne = predici(model, immagini, device)
        if device.type == "cuda":
            torch.cuda.synchronize()
        if i:
            tempi.append(time.perf_counter() - start)
    esterne, interne = esterne[0].cpu().numpy(), interne[0].cpu().numpy()
    pose = {}
    for file, E, K, ritaglio in zip(foto, esterne, interne, ritagli, strict=True):
        x, y, _, _, w, h = ritaglio.tolist()
        scala = LATO / max(w, h)
        K[0, 2] -= x
        K[1, 2] -= y
        K[:2] /= scala
        pose[file.name] = {"esterne": E.tolist(), "interne": K.tolist()}
    return {
        "secondi": statistics.median(tempi),
        "piccoAllocatoMiB": torch.cuda.max_memory_allocated() / 2**20 if device.type == "cuda" else None,
        "pose": pose,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkpoint", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = VGGT()
    pesi = load_file(args.checkpoint) if args.checkpoint.suffix == ".safetensors" else torch.load(
        args.checkpoint, map_location="cpu", weights_only=True
    )
    model.load_state_dict(pesi)
    del pesi
    model.to(device).eval()
    dati = json.loads((ROOT / "docs/prove-posa/duomo.json").read_text())
    foto = ROOT / ".cache/riferimenti/duomo"
    esiti = {"revisione": args.checkpoint.parent.name, "checkpoint": args.checkpoint.parents[2].name}
    for nome, immagini in dati["gruppi"].items():
        if dati["verifica"] in immagini:
            raise ValueError("La foto di verifica deve restare fuori dalla stima")
        print(nome, flush=True)
        esiti[nome] = gruppo(model, [foto / (id + ".jpg") for id in immagini], device)
    args.output.write_text(json.dumps(esiti, indent=2, allow_nan=False) + "\n")
    print(args.output)


if __name__ == "__main__":
    main()
