# Prove sulla posa delle foto

## MoGe sulle facciate

La prova usa MoGe-2 ViT-L per suggerire la posa. La variante aggiunge il campo verticale alle focali da tentare e favorisce all’inizio le pose compatibili con la profondità mediana del centro della foto. Sagome, LiDAR, rifinitura e punteggio finale sono gli stessi della prova base. I punti annotati entrano nel calcolo dell’errore dopo la stima. [#146](https://github.com/CarloLucibello/Cosenza3d/issues/146)

| Foto | Scarto massimo base / MoGe | Fiducia in entrambe | Ricerca base / MoGe |
|---|---:|---|---:|
| Kennedy, asse | 153,9 / 153,9 px | incerta | 15,0 / 15,3 s |
| Kennedy, torre | 86,6 / 86,6 px | sicura | 14,4 / 16,3 s |
| Riforma, fronte est | 205,5 / 197,9 px | probabile | 13,0 / 12,7 s |

Il gruppo di Kennedy sceglie la stessa foto e conferma gli stessi 20 centri. A Kennedy, quattro estremi su quattro nella vista in asse e due su quattro nella vista della torre superano i 48 px ammessi in entrambe le prove. La torre conserva fiducia «sicura» anche con questo scarto. Alla Riforma lo scarto sul riferimento sud del marcapiano sale da 11,6 a 14,5 px. La prova della Riforma usa l’unica foto verificata nella scheda corrente, con la ricerca sul muro noto. [Guide di Kennedy](../verifica-fronti/isolati/vista-kennedy.json) · [Scheda della Riforma](../riferimenti/facciate/riforma-est.json)

Le pose sono state ricalcolate due volte e coincidono fra le ripetizioni. I tempi in tabella sono quelli della seconda, su otto thread. L’inferenza warm sulla RTX 5090 prende 40–48 ms per foto e il picco di memoria allocata è 2,26 GiB. La prova misura il tempo di calcolo e i punti oltre tolleranza. Il tempo di revisione da parte di una persona resta da misurare. Il suggerimento rimane disponibile per la prova ripetibile, dato che qui la lettura automatica avrebbe richiesto le stesse correzioni.

## Pose multivista sul Duomo

La prova confronta COLMAP 4.2.1, le pose stimate dai modelli e il loro rifinimento con bundle adjustment. I gruppi da cinque e sei foto sono ricostituiti dai crediti del rapporto precedente usando le copie del catalogo. Sul nuovo gruppo da cinque COLMAP registra tutte le foto. La serie «dettagli» usa due viste d’insieme e tre viste ravvicinate, con minore sovrapposizione. La foto ravvicinata di verifica rimane fuori dalla ricostruzione e dal bundle adjustment. [Manifesto delle foto](duomo.json) · [Rapporto precedente](../duomo-fotogrammetria.md) · [#149](https://github.com/CarloLucibello/Cosenza3d/issues/149)

Il riscontro allinea le ricostruzioni a tre punti annotati sulle gronde e sull’archivolto. Usa poi il timpano e la soglia per controllare l’altezza di 19,4 m del modello del progetto. Per la prova in pixel, una parte delle corrispondenze della foto riservata serve a localizzarla e le rimanenti misurano lo scarto. [Misure del Duomo](../duomo.md)

| Gruppo | COLMAP | VGGT pubblico | VGGT con rifinimento |
|---|---|---|---|
| Cinque viste | 5 pose, 1.463 punti 3D | 5 pose, 193 punti 3D | 4,43 px su 4 punti della foto riservata |
| Sei viste | 6 pose, circa 1.600 punti 3D | 6 pose, 314 punti 3D | 2,36 px su 9 punti |
| Dettagli | 4 pose, 81 punti 3D | 5 pose, 7 punti 3D, due pose senza osservazioni triangolate | Corrispondenze insufficienti per verificare la foto riservata |

Con sei viste COLMAP ha 57 punti per il controllo della foto riservata, con mediana di circa 3,3 px. Sui 9 pixel di verifica in comune con VGGT la mediana è 5,61 px per COLMAP e 2,36 px per VGGT rifinito. Il campione comune è piccolo. L’altezza ricostruita da VGGT passa da 18,01 a 19,98 m dopo il rifinimento e lo scarto della soglia scende da 3,34 a 1,09 m. COLMAP restituisce circa 19,99 m e 0,67 m di scarto alla soglia.

### Depth Anything 3 e Pi3-X

Per una prova successiva sceglierei **Depth Anything 3 Large 1.1 con inquadratura intera e bundle adjustment**. Sul gruppo da sei, rispetto a VGGT-1B pubblico, la stima scende da 182 a 120 ms e il picco di memoria allocata da 5,24 a 4,57 GiB. La triangolazione SIFT ricava 840 punti rispetto a 314 e la foto riservata ha 38 punti di verifica rispetto a 9. I due insiemi di verifica hanno copertura diversa. Sui 38 pixel condivisi da DA3 Large e COLMAP, le mediane sono rispettivamente 2,80 e 2,95 px. [Depth Anything 3 Large 1.1](https://huggingface.co/depth-anything/DA3-LARGE-1.1) · [Benchmark di posa degli autori](https://arxiv.org/html/2511.10647v1#S7.T2)

| Stima · sei viste | Inferenza warm | Picco GPU | Punti triangolati | Scarto mediano dopo bundle adjustment |
|---|---:|---:|---:|---:|
| VGGT-1B pubblico | 182 ms | 5,24 GiB | 314 | 2,36 px su 9 |
| DA3 Large 1.1, intera | 120 ms | 4,57 GiB | 840 | 2,80 px su 38 |
| DA3 Giant 1.1, raggi e ritaglio predefinito | 180 ms | 7,21 GiB | 697 | 3,68 px su 30 |
| Pi3-X, intera | 236 ms | 5,45 GiB | 445 | 4,95 px su 22 |

La tabella usa la mediana di tre inferenze dopo il riscaldamento sulla RTX 5090. Il picco GPU è la memoria allocata da PyTorch, pesi compresi. SIFT, triangolazione e rifinimento girano sulla CPU e hanno tempi separati nei JSON. Pi3-X usa il ramo PyTorch di RoPE2D disponibile sulla macchina. Le foto e i riferimenti di Cosenza3d sono quelli del commit `c2fa1ce`. [Pi3-X](https://github.com/yyfz/Pi3)

Sulle foto di dettaglio mantenere l’inquadratura intera porta DA3 Giant da 14 a 50 punti triangolati e permette di localizzare la foto riservata. Dopo il rifinimento lo scarto mediano è **15,69 px su 8 punti**. Sui 6 pixel di verifica condivisi con COLMAP, la mediana è 11,62 px per Giant e 3,30 px per COLMAP. Large e Pi3-X hanno corrispondenze insufficienti per localizzare lo stesso scatto.

## Ripetere le prove

I comandi si eseguono dalla radice con Node e `uv`. I checkpoint e le ricostruzioni restano in `.cache/prove-posa/`. I pesi con accesso pubblico si scaricano con `hf`.

```sh
npm ci
out=.cache/prove-posa
mkdir -p "$out/sorgenti"
uv venv --python 3.13 "$out/venv"
uv pip install --python "$out/venv/bin/python" -r scripts/prove-posa/requirements.txt

scarica_codice() {
  mkdir -p "$out/sorgenti/$1"
  gh api "repos/$2/tarball/$3" > "$out/sorgenti/$1.tar.gz"
  tar -xzf "$out/sorgenti/$1.tar.gz" --strip-components=1 -C "$out/sorgenti/$1"
}
scarica_codice moge microsoft/MoGe 7ff472ddecc2f05fa2efc5396337b3e0de5f7247
scarica_codice vggt facebookresearch/vggt a288dd0f14786c93483e45524328726ab7b1b4ce
scarica_codice da3 ByteDance-Seed/Depth-Anything-3 3d835ec1a5802d64a8b8b15f817a1ab54809bfe4
scarica_codice pi3 yyfz/Pi3 a65e87ee9fb84ee4fd7a15ff8d8a26d16119da99
python="$out/venv/bin/python"
```

Per MoGe prepara i segmenti e le maschere con gli stessi strumenti usati da `npm run serie`.

```sh
for id in kennedy-asse kennedy-torre qc-95968; do
  npm run riferimenti -- --scarica "$id"
done
set -- .cache/riferimenti/bilotti/kennedy-asse.jpg \
  .cache/riferimenti/bilotti/kennedy-torre.jpg .cache/riferimenti/quartieri-centro/qc-95968.jpg
uv run --script scripts/facciate/segmenti.py "$@"
uv run --script scripts/facciate/proposte.py "$@"
modello=$(hf download microsoft/moge-2-vitl model.pt \
  --revision 5d29d9b5bfe84bf9bb6426e0222894818865d5a8 --cache-dir "$out/hub" --format quiet)
PYTHONPATH="$out/sorgenti/moge" "$python" scripts/prove-posa/stima_moge.py "$modello" "$out/moge.json" "$@"
node --experimental-strip-types scripts/prove-posa/moge.mjs
```

Per il Duomo scarica le foto dei tre gruppi e quella riservata.

```sh
node --input-type=module - <<'JS'
import { readFileSync } from 'node:fs'
import { catalogo, scarica } from './scripts/riferimenti.mjs'
const { gruppi, verifica } = JSON.parse(readFileSync('docs/prove-posa/duomo.json'))
const zone = catalogo()
for (const id of new Set([...Object.values(gruppi).flat(), verifica])) await scarica(zone, id)
JS

modello=$(hf download facebook/VGGT-1B model.pt \
  --revision 860abec7937da0a4c03c41d3c269c366e82abdf9 --cache-dir "$out/hub" --format quiet)
PYTHONPATH="$out/sorgenti/vggt" "$python" scripts/prove-posa/stima_vggt.py "$modello" "$out/vggt.json"
OMP_NUM_THREADS=4 OPENBLAS_NUM_THREADS=2 "$python" scripts/prove-posa/confronta_duomo.py "$out/vggt.json" "$out/duomo-vggt"
```

Per il checkpoint Commercial usa lo stesso comando con `facebook/VGGT-1B-Commercial`, il file `model.safetensors` e la revisione `ebb29a532abe92960eeb6903a5530f16990ef4ab`. Il download richiede l’[approvazione di Meta](https://huggingface.co/facebook/VGGT-1B-Commercial).

Per confrontare le alternative usa i checkpoint seguenti. La variante Giant sui dettagli usa anche `--intero`.

```sh
modello=$(hf download depth-anything/DA3-LARGE-1.1 config.json model.safetensors \
  --revision 0e109ae307c5982f319a67cf6f9f99ccdc0ec97c --cache-dir "$out/hub" --format quiet)
PYTHONPATH="$out/sorgenti/da3/src" "$python" scripts/prove-posa/stima_da3.py \
  "$modello" "$out/da3-large.json" --intero
OMP_NUM_THREADS=4 OPENBLAS_NUM_THREADS=2 "$python" scripts/prove-posa/confronta_duomo.py \
  "$out/da3-large.json" "$out/duomo-da3-large"

modello=$(hf download depth-anything/DA3-GIANT-1.1 config.json model.safetensors \
  --revision 72ee9f89ce4e50d704e9d55ee9c646ec8dc25a19 --cache-dir "$out/hub" --format quiet)
PYTHONPATH="$out/sorgenti/da3/src" "$python" scripts/prove-posa/stima_da3.py \
  "$modello" "$out/da3-giant.json" --ray
OMP_NUM_THREADS=4 OPENBLAS_NUM_THREADS=2 "$python" scripts/prove-posa/confronta_duomo.py \
  "$out/da3-giant.json" "$out/duomo-da3-giant"

modello=$(hf download yyfz233/Pi3X config.json model.safetensors \
  --revision bb1deea4d7423de5b30691739cb451a3f57dc1d5 --cache-dir "$out/hub" --format quiet)
PYTHONPATH="$out/sorgenti/pi3" "$python" scripts/prove-posa/stima_pi3x.py "$modello" "$out/pi3x.json"
OMP_NUM_THREADS=4 OPENBLAS_NUM_THREADS=2 "$python" scripts/prove-posa/confronta_duomo.py "$out/pi3x.json" "$out/duomo-pi3x"
```
