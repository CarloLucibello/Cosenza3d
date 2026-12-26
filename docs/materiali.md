# Luce e materiali del centro storico

[Confronto fra la versione `1e3739f` a sinistra e la nuova scena a destra](volo/materiali.jpg). Le riprese usano la stessa posizione, l'ottica del gioco e una finestra di 1440 × 900 pixel. L'acqua è animata anche a drone fermo.

| Vista, dall'alto in basso | Parametri da aggiungere all'indirizzo del gioco |
|---|---|
| Confluenza | `?t=0&hud=0` |
| Briglia sul Crati | `?view=21,238,-425,176,-10&hud=0` |
| Piazza Duomo | `?t=39&hud=0` |
| Castello | `?t=75&hud=0` |

## Riferimenti fotografici

Le [vedute aeree di Italia.it](https://www.italia.it/en/calabria/things-to-do/cosenza-what-to-see-in-the-athens-of-italy) e di [LaC News24](https://www.lacnews24.it/cultura/cosenza-una-mappa-interattiva-per-far-conoscere-le-bellezze-del-centro-storico-wdgc1oys) hanno guidato la scelta delle tonalità dei coppi e del contrasto nei vicoli. La [veduta verso il centro della Gazzetta del Sud](https://assets.gazzettadelsud.it/2023/12/cosenza-panorama.jpg) aiuta a confrontare il profilo dei colli e degli isolati.

Per i massi, il muro di sponda e la vegetazione vicino all'acqua sono utili la [confluenza del FAI](https://fondoambiente.it/luoghi/confluenza-dei-fiumi-crati-e-busento?ldc), la [vista di myTour](https://italy.mytour.eu/en/city/tours-cosenza) e quella di [Italy Magazine](https://www.italymagazine.com/cosenza). Per i particolari architettonici si vedano anche le [foto del Duomo e del Castello](monumenti.md).

Le fotografie di Cosenza servono al confronto visivo. Le otto texture distribuite nel sito derivano dai [materiali CC0 di Poly Haven](../public/data/README.txt). Il cielo è un panorama generico. Le posizioni di arredi, auto, tende, lucernari e singole piante sono stimate.

## Resa durante il volo

La direzione del sole è allineata al punto più luminoso del panorama. Il gioco disegna una volta le ombre dirette e a ogni fotogramma usa la profondità per scurire i punti di contatto, per esempio sotto una gronda, e velare i rilievi più lontani. Su desktop usa un bersaglio HDR se disponibile. I riflessi sull'acqua dipendono da ciò che è visibile sullo schermo e sfumano ai bordi. Per controllarli da vicino usa `?view=30,231,-391,177,-5&hud=0`.

Su telefono il gioco riduce da 24 a 6 i campioni per le ombre di contatto e usa il riflesso del cielo sull'acqua. Evita il multisampling e il caricamento delle due mappe di normali. Le texture pesano in totale 991.364 byte su desktop e 857.226 byte su telefono. Durante il volo tutti i dati vengono letti dallo stesso sito.

## Rigenerare le texture

I WebP necessari al gioco sono già in `public/data/`. Per rigenerarli esegui questi comandi dalla radice dopo `npm ci`. Serve lo stesso browser usato per il [collaudo](prova-di-volo.md). La compressione WebP può variare con la versione del browser.

```sh
dir=.cache/foto/assets
mkdir -p "$dir"
base=https://dl.polyhaven.org/file/ph-assets
sky=kloofendal_48d_partly_cloudy_puresky_4k.hdr
curl -fsSL "$base/HDRIs/hdr/4k/$sky" -o "$dir/$sky"
for texture in roof_09 medieval_wall_02 worn_mossy_plasterwall grass_path_2
do
  file=${texture}_diff_1k.jpg
  curl -fsSL "$base/Textures/jpg/1k/$texture/$file" -o "$dir/$file"
done
for texture in roof_09 medieval_wall_02
do
  file=${texture}_nor_gl_1k.jpg
  curl -fsSL "$base/Textures/jpg/1k/$texture/$file" -o "$dir/$file"
done
file=island_tree_03_leaves_diff_1k.png
curl -fsSL "$base/Models/png/1k/island_tree_03/$file" -o "$dir/$file"
node scripts/textures.mjs "$dir"
```
