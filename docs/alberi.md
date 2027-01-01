# Alberi e erba vicina

Gli alberi del gioco sono quelli dell'ortofoto AGEA 2024, con chiome fatte di carte da vicino. L'erba vicina è un livello a parte, `src/erba.ts`.

## Chiome (`src/vegetation.ts`, `src/chioma.ts`, `src/foglie.ts`)

La distanza fra la camera e il piede di ciascuna pianta determina il dettaglio. Le fasce indicano dove un modello lascia gradualmente il posto al successivo.

| Passaggio | Computer | Telefono |
|---|---|---|
| Dal tronco ramificato con carte di foglie ai sette lobi con 68 ciuffi | 51–69 m | — |
| Dai sette lobi a un solo lobo con 22 ciuffi | 180–220 m | — |
| Dal tronco ramificato al nucleo con carte incrociate | — | 28–40 m |
| Dall’ultima chioma con carte alla sagoma senza carte | 450–510 m | 136–200 m |
| Scomparsa della sagoma negli ultimi 64 m | limite fra 1.500 e 1.850 m | limite fra 1.100 e 1.450 m |

Da vicino il computer usa 1.000–1.900 triangoli per pianta e un modello per specie (platano, pino a ombrello, cipresso, ulivo, pioppo, salice, arbusto, conifera a piramide). Il telefono usa 350–650 triangoli e riserva il modello vicino alle prime quattro specie e alla conifera. Le altre piante partono dal livello successivo. La conifera ha la stessa piramide a tutte le distanze e nelle ombre: da lontano lo shader la ricava dalla sfera delle altre chiome.

Il gioco sceglie le piante con una griglia di quadrati da 96 m. Di norma ricalcola l’elenco ogni 4 m sul computer e ogni 9 m sul telefono, o quando cambia la direzione dello sguardo. Prepara entrambi i modelli con un passo di anticipo. A ogni fotogramma lo shader li alterna a piccoli gruppi di foglie. Per ogni raggio di vista usa il punto più vicino al centro della chioma, comune ai due modelli anche quando i rami hanno profondità diverse. Così la trama segue la pianta durante il movimento.

Il modello vicino spetta al massimo alle 160 piante più vicine sul computer e alle 25 sul telefono. Il conteggio include le piante alle spalle della camera, così girarsi sul posto non cambia il dettaglio di quelle che restano in vista. Quando il limite si avvicina, il passo si accorcia fino a mezzo metro. Nei gruppi fitti la prima fascia finisce alla distanza della prima pianta esclusa.

**Atlante** (`public/data/branches.webp`, 210 kB, dipinto da `node scripts/alberi-atlante.mjs`): 16 riquadri da 256 px, ciascuno un ramo aperto a ventaglio su tutto il riquadro, con 40-100 foglie singole e a coppie, il cielo fra l'una e l'altra e un 20-50% di alfa pieno. Il WebP ha l'alfa con qualità 45: quello senza perdita da solo pesa 250 kB. Al caricamento `src/foglie.ts` riempie di colore le zone trasparenti e costruisce i mipmap con l'alfa riportata, riquadro per riquadro, alla copertura del primo livello; con il multicampionamento (computer) il bordo delle foglie tiene la sua parte di copertura anche da lontano.

**Luce.** La normale delle carte è piegata verso l'esterno della chioma, così le foglie si ombreggiano come un volume. Dentro la chioma e sotto resta un fondo verde più scuro. Il sole passa dalle foglie quando è dietro e sul lato che gli volta le spalle. Ogni mappa delle ombre usa un solo modello per pianta. La mappa larga usa le sagome, anche fuori dall’inquadratura. Quella nitida sceglie il dettaglio alla distanza dalla camera e include le carte e un volume che ferma il sole solo nelle ombre.

## Continuità in volo

Dopo la build esegui `node scripts/alberi-check.mjs`, oppure `DIST=<cartella> node scripts/alberi-check.mjs` per un’altra build. La prova parte da 24 posizioni sul Corso e nel centro storico, con acqua e vento fermi. Per ogni partenza verifica un aggiornamento dell’elenco e confronta i due fotogrammi a 0,1 mm di distanza, uno appena prima e uno appena dopo. Conta sull’intero schermo i pixel con una differenza assoluta media sui tre canali superiore a 25 su 255. La misura include anche i bordi che si spostano per il movimento della camera.

| Profilo in Chromium, 29 dicembre 2026 | Pixel cambiati su 24 passaggi con `86c6790` | Con le fasce | Massimo per passaggio, prima → dopo |
|---|---:|---:|---:|
| Computer | 76.270 | 5.637 | 29.995 → 825 |
| Telefono emulato | 75.625 | 1.482 | 21.259 → 182 |

Con `npm run check:flight -- --phone-load` il picco di triangoli passa da 721.243 a 724.691 sul centro e da 922.264 a 925.082 sul Corso. I massimi di chiamate di disegno restano 253 e 259. Il costo su un telefono fisico resta da misurare.

Le catture sul Corso mostrano uno spostamento di 10 cm verso nord con il profilo da telefono. Guarda il margine destro della chioma sopra la panchina bianca.

| Versione | Partenza | 10 cm più avanti | Pendio del Castello |
|---|---|---|---|
| Prima | [Corso 1](volo/alberi/corso-prima-1.jpg) | [Corso 2](volo/alberi/corso-prima-2.jpg) | [Pendio](volo/alberi/castello-prima.jpg) |
| Dopo | [Corso 1](volo/alberi/corso-dopo-1.jpg) | [Corso 2](volo/alberi/corso-dopo-2.jpg) | [Pendio](volo/alberi/castello-dopo.jpg) |

```sh
PHONE=1 node scripts/views.mjs .cache/alberi/volo corso1=-404,251,-890.38,324,-28 corso2=-404,251,-890.48,324,-28 castello=54.9
```

### Il fotogramma che ridisegna le ombre

Per disegnare le ombre servono anche piante fuori campo. Three.js 0.180 memorizza per ogni geometria l’ultimo fotogramma in cui ha aggiornato i dati sulla GPU. Il disegno delle ombre e la preparazione della vista del giocatore hanno lo stesso numero di fotogramma. Con una geometria sola la GPU conservava per un fotogramma l’elenco delle ombre, mentre il gioco aveva già impostato il numero di alberi della vista. Sulle rive sparivano interi gruppi di piante e restavano le loro ombre.

Ogni modello usa ora due geometrie che condividono gli stessi attributi e indici. Così Three.js invia l’elenco giusto in entrambi i passaggi senza duplicare i dati sulla GPU.

Nelle stesse 24 posizioni `node scripts/alberi-check.mjs` misura anche questo caso. A camera ferma confronta il fotogramma del ricalcolo con quello subito dopo, con la stessa soglia di 25 su 255. In Chromium con `77ceace` cambiavano in totale 487.385 pixel su computer e 141.818 su telefono emulato. Con le due geometrie il conteggio è zero su entrambi. `npm run check:flight` ripete la prova alla confluenza dei fiumi.

Con il prefisso `ombre:` si cattura la vista proprio durante il ricalcolo.

```sh
node scripts/views.mjs .cache/alberi/ombre rive=ombre:0
PHONE=1 node scripts/views.mjs .cache/alberi/ombre pendio=ombre:54.9
```

| Vista | Prima | Dopo |
|---|---|---|
| Confluenza su computer | [Rive](volo/alberi/rive-ombre-prima.jpg) | [Rive](volo/alberi/rive-ombre-dopo.jpg) |
| Castello su telefono emulato | [Pendio](volo/alberi/pendio-ombre-prima.jpg) | [Pendio](volo/alberi/pendio-ombre-dopo.jpg) |

## Alberi del 2024 (`scripts/alberi.py` → `public/data/alberi.bin`)

```sh
uv run --script scripts/alberi.py                       # tutto: 287 blocchi da 300 m, circa 15 minuti con la GPU
uv run --script scripts/alberi.py --figura mancini -307 -1403 90   # chiome sull'ortofoto, in .cache/alberi/figure
uv run --script scripts/alberi.py --specie               # solo specie e filari di alberi-rilievi.json, senza SAM né GPU
```

1. SAM 3.1 («tree») sull'ortofoto a 0,2 m/px, ritagli di 200 m; unione delle maschere a 0,5 m.
2. Registrazione sulle sagome delle case (come `scripts/colori.py`) su una griglia di 50 m, con scarti mediani di 1,6 m.
3. Chiome: massimi della distanza dal bordo come semi, spartiacque; le regioni oltre 150 m² (boschi, filari le cui chiome si toccano) si tagliano in quadrati di circa 55 m².
4. Altezza: LiDAR 2009-14 dove la chioma c'è ancora (almeno il 40% delle celle ha vegetazione), 31% dei casi. Altrimenti stimata da raggio e altezze dei vicini: **stima**, scarto tipico di 4 m.
5. Specie: quella del vecchio albero entro 3,5 m se era pino, cipresso, ulivo, pioppo o salice; poi forma, colore e luogo (fiume, pendio, campagna aperta, case). Resta una congettura. Dove le foto mostrano altro comanda [`scripts/alberi-rilievi.json`](../scripts/alberi-rilievi.json): le piante dentro il contorno `ring` prendono la specie `kind`, con le foto in `fonti`; posizione, altezza e raggio non cambiano. Dove SAM ha fuso le chiome di un filare, i campi `tratti`, `passo`, `altezza` e `raggio` sostituiscono le piante del contorno con conifere messe circa ogni `passo` metri lungo i tratti, con le altezze a turno. Lo applicano sia la rigenerazione completa sia `--specie`, che riscrive il file esistente. Togliendo o restringendo un contorno, `--specie` non ritrova le piante di prima: si riparte dal file di prima. Le piante sostituite restano nel file con raggio 0, perché `forest()` estrae i suoi numeri a caso pianta per pianta e il resto della città non deve cambiare. Le conifere stanno in fondo al file, e il telefono, che dirada le piante dei dati, le tiene tutte.
6. Tronchi fuori da strade e case (spostati se la via d'uscita è breve, altrimenti l'albero cade), fuori dai fiumi e dalla passeggiata guidata.

Fuori dall'area esplorabile restano gli alberi del rilievo. Le piante messe a mano nei luoghi restano; un albero dei dati entro la loro chioma è lo stesso albero e non si ripete (`forest()`). I tronchi che bloccano il cammino sono quelli di `trunks()`, come prima.

Risultato: 79.632 alberi (68.203 latifoglie, 7.944 ulivi, 1.537 salici, 951 pini, 561 arbusti, 322 cipressi, 48 pioppi e 66 conifere dei filari), 339 kB. I dischi coprono il 77% della chioma 2024 in città (blocchi con più dell'8% di case) e l'80% fuori.

Limiti: SAM conta come chioma anche siepi e arbusti, e il suolo sotto un bosco fitto non si vede; la specie si indovina; nel bosco le chiome sono tagli regolari, non individui. Fonte e licenza dell'ortofoto in `public/data/README.txt`.

## Siepi, bordure e arbusti

```sh
uv run --script scripts/verde-basso.py --debug
```

Il comando riusa maschere e registrazione prodotte da `scripts/alberi.py` in `.cache/alberi/`. Da un worktree si può indicare la cache già pronta con `--maschere <cartella>`. Servono anche le tavole LiDAR elencate nella [guida al rilievo](rilievo.md). Il comando scrive `public/data/verde-basso.bin`, contorni e altezze in JSON compresso. Con `--debug` salva anche i raster di lavoro e i contorni leggibili in `.cache/verde-basso/`.

1. Le 287 maschere AGEA 2024 vengono riportate sulla griglia a 50 cm con la stessa registrazione degli alberi. Il verde dell’ortofoto e i ritorni LiDAR fra 60 cm e 2 m confermano le masse basse. Dove manca il riscontro LiDAR, il rilevatore tiene solo fasce strette, allungate e verdi vicino alla strada o all’acqua.
2. Il generatore esclude le chiome alte più compatte, le strade, i marciapiedi, le aree pavimentate, i fiumi, i ponti e gli edifici. Lungo Mancini e il Busento quattro contorni letti sull’ortofoto usano le altezze stimate dalle foto indicate in `scripts/verde-basso-rilievi.json`. Il campo `measured` distingue i contorni con un riscontro nel rilievo storico. Lo scarto mediano di registrazione è di 1,6 m, importante per una siepe stretta.
3. La build verifica i contorni ai bordi e all’interno contro la scena e le classi del suolo, escludendo anche asfalto, lastre e cemento. Scarta i tratti dove la chioma scavalcherebbe un salto del terreno. La stessa sagoma dirada l’erba e sostituisce gli arbusti puntuali dei dati che ricadono al suo interno. Le siepi misurate di almeno 90 cm entrano anche nelle collisioni. I getti delle altre piante si distribuiscono entro i contorni e riusano l’atlante dei rami. Il dettaglio sfuma al limite della fascia vicina, a 84 m sul telefono e 175 m sul computer dal settore.

La build conserva circa 7.100 contorni su 18 ettari. Di questi, 259 sono classificati come siepi, 46 come fasce riparie e 2 come bordure. Le altre superfici sono masse di arbusti, più frequenti sui pendii e nella zona di collegamento. Le altezze con riscontro LiDAR si riferiscono ai voli del 2009–2014. I percorsi di controllo e le aree verdi troppo strette per la registrazione possono lasciare interruzioni.

[Catture a confronto](strati/README.md#verde-basso-29-dicembre-2026) · [Misure su telefono emulato](prova-di-volo.md#verde-basso)

## Erba (`src/erba.ts`)

Ogni ciuffo è una coppia di carte incrociate che mostra 25-40 fili sottili dipinti in `public/data/erba.webp` (68 kB, `node scripts/erba-atlante.mjs`, 16 riquadri da 128 px): prato fitto, erba secca alta con le spighe e il piede ancora verde, erba verde alta, rosette di foglie larghe, fiori e steli secchi per la terra. Un filo è largo 2-4 mm sulla carta. Alfa a soglia con multicampionamento sul computer; la stessa copertura dei mipmap degli alberi (`src/foglie.ts`).

Attorno alla camera: fino a 22 m e circa 15.000 ciuffi sul computer (a passi di 30 cm), fino a 12 m e circa 2.000 sul telefono (40 cm), 4 triangoli ciascuno; a 8 m dal bordo si abbassano fino a sparire nel suolo. Quadrati da 8 m fatti una volta e tenuti finché servono: muovendosi si copiano soltanto, con al più 1,5 ms per fotogramma per farne di nuovi.

Che cosa cresce lo dice la classe del suolo (`public/data/suolo.webp`, `src/classi.ts`): sull'erba prato di 4-9 cm con poche altre cose; sull'incolto erba secca di 22-45 cm, prato giallo e steli; sulla terra qualche stelo e rosetta; sulla ghiaia quasi niente. Lungo i bordi pavimentati e ai piedi dei muri crescono erbacce, rosette soprattutto. Il colore dipinto è quello dell'erba verde; il tono dato dalla classe lo porta a paglia o a polvere dove il suolo è secco.

Nel sottobosco le rosette e gli steli sono più radi e lasciano visibile la lettiera. Dopo una modifica a posizione o raggio delle chiome, `uv run --script scripts/suolo-classi.py --sottobosco` rifà questa copertura. [Suolo del sottobosco](suolo.md#il-sottobosco)

Dove non cresce nulla: asfalto, lastre, cemento e case secondo la classe; entro 0,9 m da una strada o da un sentiero delle tavole di `src/roadSurface.ts`; sotto ostacoli (case, auto, lampioni) e masse di arbusti; sui marciapiedi rialzati vicino alle strade (altezza del cammino sopra il terreno). Ai bordi pavimentati le erbacce restano a mezzo metro. Il lettore delle classi occupa circa 5 MB e si legge una volta, in blocchi di righe.

## Misure (28 dicembre 2026)

Le 28 viste a piedi del [metro](strati/README.md), fotogramma fermo, con tutti gli strati uniti (auto e suolo compresi), prima e dopo:

| | Chiamate, mediana / massimo | Triangoli, mediana / massimo |
|---|---|---|
| Computer, prima | 275 / 413 | 1,26 M / 1,92 M |
| Computer, dopo | 313 / 454 | 1,73 M / 2,27 M |
| Telefono, prima | 157 / 265 | 563 k / 770 k |
| Telefono, dopo | 180 / 278 | 657 k / 778 k |

Voli guidati da telefono: 243 chiamate e 699 k triangoli sul centro, 225 e 885 k sul Corso; texture 112-115 MB, geometrie 46-71 MB. Download nuovi: `branches.webp` +157 kB, `erba.webp` 68 kB, file delle piante +245 kB sul computer e +119 kB sul telefono. L'aggiornamento della partizione dei livelli costa in media 1,9 ms con un salto di 150-200 m, 3,5 ms al 95° percentile; in cammino scatta ogni 4 m (computer) o 9 m (telefono).
