# Quattro campioni per la torre di Piazza Kennedy

Per il [fronte nord](../../places/corso-nord.md#torre-di-piazza-kennedy-verifica-del-28-dicembre-2026) bastano **quattro ritagli iniziali** per proporre una tavola da 25 tessere. La ricerca individua le altre 21 nella stessa fotografia. La revisione alla cieca ha preferito di poco le solette scelte a mano nelle due viste vicine. Per questo la tavola installata nel gioco rimane quella della [prima prova](../kennedy-e-soglie/README.md). La nuova scelta si può provare fuori dal gioco senza toccare i dati pubblici.

![Selezione dei campioni sulla torre. I contorni distinguono laterizi, pannelli, architravi e solette.](revisione.jpg)

Foto di Benjamin Smith, [Cosenza – Piazza Kennedy – 2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg), 8 marzo 2026. Ritaglio, riduzione e sovrapposizione delle maschere nella pagina di revisione. Foto, ritaglio e tavole derivate con [licenza CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Come provare e correggere la proposta

Dalla radice del progetto, dopo `npm ci`, scarica la foto e ricava le tessere.

```sh
npm run riferimenti -- --scarica kennedy-torre
node --experimental-strip-types scripts/kennedy.mjs --proponi
```

1. Apri `.cache/materiali/kennedy/proposta/rivedi.html`. Ogni numero indica la posizione tra le tessere della stessa finitura. Controlla in particolare i bordi, le chiazze di luce, le colature e gli elementi sovrapposti.
2. Clicca un riquadro per toglierlo o ripristinarlo. Da tastiera usa Tab e Invio o Spazio. La selezione conserva almeno un esempio per finitura. **Scarica la selezione** salva le maschere come `kennedy.json`.
3. Passa il file scaricato al comando seguente adattando il percorso. Il programma controlla l'identificativo e l'impronta SHA-256 della foto, rilegge l'originale e scrive una nuova anteprima in `.cache/materiali/kennedy/rivista/`. Per le caselle rimaste libere riusa a rotazione le tessere accettate della stessa finitura.

```sh
node --experimental-strip-types scripts/kennedy.mjs --rivedi ~/Download/kennedy.json
```

In entrambe le cartelle trovi `maschere.json`, `foto.jpg`, `rivedi.html` e `kennedy.webp`. Conserva a parte le selezioni che vuoi confrontare, perché ogni esecuzione aggiorna la sua cartella. Per provare una versione nel gioco, in un worktree pulito copia la tavola scelta in `public/data/kennedy.webp` e ripeti la build. Il comando senza opzioni rigenera la tavola manuale pubblicata.

```sh
cp .cache/materiali/kennedy/rivista/kennedy.webp public/data/kennedy.webp
npm run build
node scripts/pagine-check.mjs
# Per tornare alla versione manuale
node --experimental-strip-types scripts/kennedy.mjs
npm run build
```

## Come sceglie i campioni

Il [selettore](../../../scripts/materiali/campioni.mjs) riceve i pixel RGBA, un trapezio di esempio e il numero desiderato di ritagli, incluso l'esempio. Le sei coordinate in pixel sono le due ascisse, poi alto e basso a sinistra e alto e basso a destra. Nel caso della torre, la finestra di ricerca parte da (2200, 310) e misura 1650 × 2070 px. La ricerca usa il primo dei [ritagli manuali](../../../scripts/kennedy.mjs) di ogni gruppo. Il numero di tessere viene dal [modello Three.js](../../../src/corso/kennedy.ts).

- Prova tre scale e tre pendenze. Confronta luminosità, tinta, contrasto, direzione della trama e variazione di luce dall'alto al basso. Scarta i ritagli troppo diversi e le sovrapposizioni. I quattro campioni iniziali e i gruppi già estratti hanno la precedenza.
- Un vetro, una foglia o un'ombra possono somigliare al materiale cercato. La ricerca valuta l'aspetto dei pixel. Se conosci già la posizione di un ostacolo, passa uno o più trapezi da evitare con `escludi`.
- La [rettifica](../../../scripts/materiali/tavola.mjs) stima un piano di luce per canale, compensa le variazioni graduali e riporta il colore medio alla tinta scelta. Lascia i giunti e le tracce locali. Le ombre nette vanno escluse in revisione. Il margine di quattro pixel protegge le tessere durante il filtraggio.

### Un secondo muro

Sulla [facciata del Duomo](https://commons.wikimedia.org/wiki/File:Cosenza_-_Duomo_di_Santa_Maria_Assunta_-_09.jpg) di Benjamin Smith (8 marzo 2026, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) la stessa ricerca trova quattro riquadri su sei richiesti, incluso il campione iniziale. Il quarto sfiora il bordo dell'arco. Escludendo quel tratto ne restano tre. Ripeti la prova su questa foto o su un'altra immagine autorizzata, scegliendo coordinate e scala adatte.

```sh
npm run riferimenti -- --scarica duomo-smith
node --input-type=module <<'JS'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { cercaCampioni } from './scripts/materiali/campioni.mjs'
const foto = await loadImage('.cache/riferimenti/duomo/duomo-smith.jpg')
const g = createCanvas(foto.width, foto.height).getContext('2d')
g.drawImage(foto, 0, 0)
const pixel = g.getImageData(0, 0, foto.width, foto.height)
const pietra = [366, 424, 328, 365, 328, 365]
const arco = [517, 527, 400, 416, 400, 416]
console.log(cercaCampioni(pixel, pietra, 6))
console.log(cercaCampioni(pixel, pietra, 6, { escludi: [arco] }))
JS
```

## Risultati del 28 dicembre 2026

Il riferimento è [9b51c09](https://github.com/CarloLucibello/Cosenza3d/commit/9b51c097ed2111635afb7e1f95a5cc6b0f055117). Nella build di prova abbiamo usato la proposta intera, senza correzioni. Le 25 tessere distinte comprendono dieci pilastri, sei pannelli, tre architravi e sei bordi di soletta. La scelta dei quattro esempi e la regolazione delle soglie hanno usato la foto di Kennedy. Questa è una prova di taratura.

| Scelta manuale | Proposta da quattro esempi |
|---|---|
| ![Dettaglio con frontalini manuali al mattino](dettaglio-manuale.jpg) | ![Macchie più larghe sul frontalino centrale inferiore](dettaglio-assistita.jpg) |
| ![Logge con le colature manuali alla sera](logge-manuale.jpg) | ![Logge con la proposta alla sera](logge-assistita.jpg) |

Su 14 inquadrature per build, un revisore indipendente ha ricevuto quattro coppie anonime e le due foto del catalogo. Ha indicato parità per la torre intera e la vista dal Corso. Ha preferito di poco la selezione manuale per il frontalino centrale del dettaglio e le colature sul balcone destro delle logge. Le vetrine opache, le tapparelle senza lamelle e la luce uniforme dentro le logge rimangono limiti di entrambe le versioni.

Le catture con [views.mjs](../../../scripts/views.mjs) ripetono le [12 viste di Kennedy](../kennedy-e-soglie/README.md#materiale-e-riproducibilità) e aggiungono il dettaglio da `[-497, 249, -1173, 172, 3]` a 38° verticali, 1000 × 800 px, sia l'8 marzo alle 10:02 sia il 22 aprile alle 17:30.

| Misura sulla stessa macchina | Manuale | Assistita |
|---|---:|---:|
| Ritagli iniziali indicati a mano | 25 | 4 |
| Tempo mediano del comando | 1,38 s | 2,62 s |
| Anteprima WebP nella build | 48.336 B | 48.088 B |
| Pagina KTX2 nella build | 625.845 B | 619.889 B |

Tempi su arrakis con Node 26.13.1 e foto già scaricata. Una prima esecuzione di ciascun comando ha scaldato la cache. Sono seguite cinque coppie a ordine alternato. La proposta comprende anche la ricerca e la pagina di revisione. I tempi escludono il disegno dei campioni, il controllo visivo e la build. Il calo dell'84% riguarda i ritagli da indicare a mano. Il tempo fino all'approvazione resta da misurare sui [fronti della verifica indipendente](../../verifica-fronti/README.md).

Le due build di prova differiscono nei dati della città solo per l'anteprima, la pagina e l'indice del computer. La geometria, la tavola 512 × 1024 e il suo formato hanno le stesse dimensioni. L'indice e tutti i blocchi del telefono rimangono identici. Ripristinata la selezione manuale, l'intera build coincide byte per byte con quella di partenza.
