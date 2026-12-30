"""Compare feed-forward camera poses with COLMAP, holding one photograph out."""

import argparse
import json
import time
from collections import defaultdict
from pathlib import Path

import cv2
import numpy as np
import pycolmap as colmap


ROOT = Path(__file__).resolve().parents[2]
FOTO = ROOT / ".cache/riferimenti/duomo"
THREAD = 8
SEED = 149


def estrai(file, foto):
    colmap.extract_features(
        file, FOTO, image_names=foto, camera_mode=colmap.CameraMode.PER_IMAGE,
        reader_options=colmap.ImageReaderOptions(camera_model="SIMPLE_RADIAL"),
        extraction_options=colmap.FeatureExtractionOptions(max_image_size=2400, num_threads=THREAD),
        device=colmap.Device.cpu,
    )


def ricostruisci(database, out, opzioni):
    out.mkdir()
    modelli = colmap.incremental_mapping(database, FOTO, out, options=opzioni)
    return max(modelli.values(), key=lambda r: (r.num_reg_images(), r.num_points3D()), default=colmap.Reconstruction())


def pose_in_colmap(database, pose):
    ricostruzione = colmap.Reconstruction()
    for immagine in database.read_all_images():
        id_camera = immagine.camera_id
        originale = database.read_camera(id_camera)
        dati = pose[immagine.name]
        k = np.array(dati["interne"])
        camera = colmap.Camera(
            camera_id=id_camera, model="SIMPLE_RADIAL", width=originale.width, height=originale.height,
            params=[(k[0, 0] + k[1, 1]) / 2, k[0, 2], k[1, 2], 0],
        )
        ricostruzione.add_camera_with_trivial_rig(camera)
        ricostruzione.add_image_with_trivial_frame(immagine, colmap.Rigid3d(np.array(dati["esterne"])))
    return ricostruzione


def descrittori(database, immagine):
    return np.asarray(database.read_descriptors(immagine.image_id).data, dtype=np.float32)


def confronti(database, riservata):
    bf = cv2.BFMatcher(cv2.NORM_L2)
    for immagine in database.read_all_images():
        altri = descrittori(database, immagine)
        for coppia in bf.knnMatch(riservata, altri, k=2):
            if len(coppia) == 2:
                a, b = coppia
                if a.distance < .75 * b.distance:
                    yield a.queryIdx, immagine.image_id, a.trainIdx, a.distance


def riscontri_foto(ricostruzione, confronti, pixel, dimensioni):
    indizi = defaultdict(dict)
    for q, immagine, i, distanza in confronti:
        if immagine not in ricostruzione.images or not ricostruzione.images[immagine].has_pose:
            continue
        punto = ricostruzione.images[immagine].point2D(i)
        if not punto.has_point3D():
            continue
        id_punto = punto.point3D_id
        count, best = indizi[q].get(id_punto, (0, float("inf")))
        indizi[q][id_punto] = count + 1, min(best, distanza)
    coppie = sorted(
        (-count, distanza, q, id_punto)
        for q, candidati in indizi.items() for id_punto, (count, distanza) in candidati.items()
    )
    assegnati, usati = {}, set()
    for _, _, q, id_punto in coppie:
        if q not in assegnati and id_punto not in usati:
            assegnati[q] = ricostruzione.points3D[id_punto].xyz
            usati.add(id_punto)
    stima = sorted(q for q in assegnati if q % 4)
    verifica = sorted(q for q in assegnati if not q % 4)
    risultato = {"corrispondenze": len(assegnati), "stima": len(stima), "verifica": len(verifica)}
    if len(stima) < 8 or not verifica:
        return risultato
    w, h = dimensioni
    camera = colmap.Camera(model="SIMPLE_RADIAL", width=w, height=h, params=[1.2 * max(w, h), w / 2, h / 2, 0])
    opzioni = colmap.AbsolutePoseEstimationOptions(estimate_focal_length=True)
    opzioni.ransac.max_error = 6.
    opzioni.ransac.random_seed = SEED
    posa = colmap.estimate_and_refine_absolute_pose(
        pixel[stima], np.array([assegnati[q] for q in stima]), camera, opzioni,
        colmap.AbsolutePoseRefinementOptions(refine_focal_length=True, refine_extra_params=True),
    )
    if posa is None:
        return risultato
    E = posa["cam_from_world"].matrix()
    mondo = np.array([assegnati[q] for q in verifica])
    proiettati = camera.img_from_cam(mondo @ E[:, :3].T + E[:, 3])
    scarti = np.linalg.norm(proiettati - pixel[verifica], axis=1)
    validi = np.isfinite(scarti)
    risultato.update({
        "concordiInStima": posa["num_inliers"],
        "focalePx": camera.params[0],
        "scartiPx": {str(q): float(d) if valido else None for q, d, valido in zip(verifica, scarti, validi, strict=True)},
    })
    return risultato


def riassumi(scarti):
    validi = [v for v in scarti if v is not None]
    return {
        "punti": len(scarti), "proiettabili": len(validi),
        "medianaPx": float(np.median(validi)) if validi else None,
        "p90Px": float(np.percentile(validi, 90)) if validi else None,
        "entro5Px": sum(v <= 5 for v in validi),
    }


def triangola(ricostruzione, osservazioni):
    immagini = {i.name: i for i in ricostruzione.images.values() if i.has_pose}
    righe, camere = [], []
    for foto, pixel in osservazioni.items():
        immagine = immagini.get(foto + ".jpg")
        if immagine is None:
            continue
        q = ricostruzione.cameras[immagine.camera_id].cam_from_img(pixel)
        if q is None:
            continue
        E = immagine.cam_from_world().matrix()
        camere.append(E)
        righe.extend([q[0] * E[2] - E[0], q[1] * E[2] - E[1]])
    if len(righe) < 4:
        return None
    p = np.linalg.svd(righe)[2][-1]
    if abs(p[3]) < 1e-8:
        return None
    p = p / p[3]
    return p[:3] if all(E[2] @ p > 0 for E in camere) else None


def allinea(ricostruzione, riferimenti):
    misurati = {nome: triangola(ricostruzione, dati["pixel"]) for nome, dati in riferimenti.items()}
    controlli = [nome for nome, dati in riferimenti.items() if dati["uso"] == "controllo"]
    if not controlli or any(misurati[nome] is None for nome in controlli):
        return None
    x = np.array([misurati[nome] for nome in controlli])
    y = np.array([riferimenti[nome]["xyz"] for nome in controlli])
    a, b = x - x.mean(axis=0), y - y.mean(axis=0)
    if np.linalg.matrix_rank(a) < 2:
        return None
    U, valori, Vt = np.linalg.svd(a.T @ b)
    orienta = np.array([1., 1., np.linalg.det(U @ Vt)])
    rotazione = U @ np.diag(orienta) @ Vt
    scala = (valori @ orienta) / np.sum(a * a)
    traslazione = y.mean(axis=0) - scala * x.mean(axis=0) @ rotazione
    punti = {k: scala * v @ rotazione + traslazione for k, v in misurati.items() if v is not None}
    return {
        "metriPerUnita": float(scala),
        "scartiM": {k: float(np.linalg.norm(v - riferimenti[k]["xyz"])) for k, v in punti.items()},
        "altezzaTimpanoM": float(punti["timpano"][1] - punti["soglia"][1])
        if {"timpano", "soglia"} <= punti.keys() else None,
    }


def valuta(ricostruzione, confronti, pixel, dimensioni, riferimenti, secondi):
    immagini = {i.name: i.num_points3D for i in ricostruzione.images.values() if i.has_pose}
    return {
        "registrate": dict(sorted(immagini.items())),
        "punti3D": ricostruzione.num_points3D(),
        "secondi": secondi,
        "riproiezioneMediaPx": ricostruzione.compute_mean_reprojection_error() if ricostruzione.num_points3D() else None,
        "fotoRiservata": riscontri_foto(ricostruzione, confronti, pixel, dimensioni),
        "scala": allinea(ricostruzione, riferimenti),
    }


def gruppo(nome, foto, out, stima, verifica, riferimenti):
    cartella = out / nome
    cartella.mkdir()
    dbfile = cartella / "sift.db"
    start = time.perf_counter()
    estrai(dbfile, foto)
    matching = colmap.FeatureMatchingOptions(num_threads=THREAD)
    colmap.match_exhaustive(dbfile, matching_options=matching, device=colmap.Device.cpu)
    sift_s = time.perf_counter() - start
    database = colmap.Database.open(dbfile)
    riservata, pixel, dimensioni = verifica
    abbinamenti = list(confronti(database, riservata))
    opzioni = colmap.IncrementalPipelineOptions(num_threads=THREAD, random_seed=SEED, min_model_size=3)
    start = time.perf_counter()
    base = ricostruisci(dbfile, cartella / "colmap", opzioni)
    base_s = time.perf_counter() - start
    raw_dir = cartella / "stima"
    raw_dir.mkdir()
    seed = pose_in_colmap(database, stima["pose"])
    database.close()
    start = time.perf_counter()
    raw = colmap.triangulate_points(
        seed, dbfile, FOTO, raw_dir, options=opzioni, refine_intrinsics=False,
    )
    raw_s = time.perf_counter() - start
    grezzo = valuta(raw, abbinamenti, pixel, dimensioni, riferimenti, raw_s)
    esito = {
        "siftS": sift_s, "inferenzaS": stima["secondi"], "inferenzaPiccoMiB": stima["piccoAllocatoMiB"],
        "colmap": valuta(base, abbinamenti, pixel, dimensioni, riferimenti, base_s),
        "stima": grezzo,
    }
    if raw.num_points3D() >= 10:
        ba = colmap.BundleAdjustmentOptions(print_summary=False)
        ba.ceres.solver_options.num_threads = THREAD
        start = time.perf_counter()
        colmap.bundle_adjustment(raw, ba)
        esito["stimaBa"] = valuta(raw, abbinamenti, pixel, dimensioni, riferimenti, time.perf_counter() - start)
        (cartella / "stima-ba").mkdir()
        raw.write(cartella / "stima-ba")
    verifiche = [esito[k]["fotoRiservata"] for k in ("colmap", "stima", "stimaBa") if k in esito]
    riuscite = [v["scartiPx"] for v in verifiche if "scartiPx" in v]
    comuni = set.intersection(*(set(v) for v in riuscite)) if riuscite else set()
    for v in verifiche:
        if "scartiPx" in v:
            v["tutti"] = riassumi(list(v["scartiPx"].values()))
            v["comuni"] = riassumi([v["scartiPx"][q] for q in sorted(comuni)])
            del v["scartiPx"]
    return esito


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stima", type=Path)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    dati = json.loads((ROOT / "docs/prove-posa/duomo.json").read_text())
    stima = json.loads(args.stima.read_text())
    args.out.mkdir(parents=True)
    file = args.out / "verifica.db"
    estrai(file, [dati["verifica"] + ".jpg"])
    db = colmap.Database.open(file)
    immagine, = db.read_all_images()
    camera = db.read_camera(immagine.camera_id)
    verifica = (descrittori(db, immagine), db.read_keypoints(immagine.image_id)[:, :2], (camera.width, camera.height))
    db.close()
    esito = {k: stima[k] for k in ("checkpoint", "revisione")}
    for nome, immagini in dati["gruppi"].items():
        foto = [id + ".jpg" for id in immagini]
        if set(foto) != set(stima[nome]["pose"]) or immagine.name in foto:
            raise ValueError("Le pose devono corrispondere alle sole foto di lavoro")
        esito[nome] = gruppo(nome, foto, args.out, stima[nome], verifica, dati["punti"])
    (args.out / "confronto.json").write_text(json.dumps(esito, indent=2, allow_nan=False) + "\n")


if __name__ == "__main__":
    main()
