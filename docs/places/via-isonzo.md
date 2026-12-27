# Via Isonzo, da via Monte Santo alla scalinata dei Leoni

Verifica del 27 dicembre 2026 · [Foto per isolato](../riferimenti/indice.md#via-isonzo) · [Formato delle descrizioni](../../src/corso/types.ts)

Prima strada descritta palazzo per palazzo fuori da Corso Mazzini. È lunga circa 220 m e sale da est a ovest, da 233 a 242 m. I dati sono in `src/isonzo/`: `nord.ts` e `sud.ts` per i palazzi, `inps.ts` per l'ex INPS, `scalinata.ts` per il fondo della via, `dettagli.ts` per lampade, pluviali, portali e alberelli. Il luogo è `src/places/via-isonzo.place.ts`.

## Perché questa strada

Un fronte è leggibile se in almeno una foto dal 2015 in poi si contano piani e campate, anche solo di una parte.

| Strada | Fronti leggibili | Lunghezza | Nota |
|---|---:|---:|---|
| **Via Isonzo** | 9 su 13 | 220 m | Foto del maggio 2026 a 2048 pixel, più una di agosto |
| Piazza della Riforma | circa 9 su 12 | 120 m | È una piazza. Buona candidata per il prossimo turno |
| Viale degli Alimena | 5 | 700 m | Ex INAM su due lati, Eurospar e i due palazzi vicini |
| Piazza Loreto e via Misasi | circa 10 | 900 m | Chiome fitte davanti ai fronti di via Misasi |
| Viale Mancini | circa 7 | 2 km | Palazzi lontani dalla camera, tratti da localizzare |
| Città 2000 e via degli Stadi | già modellate come luoghi | — | Mancano frontali recenti dei condomini |

## Fonti

| Fonte | Data | Uso |
|---|---|---|
| [Corriere della Calabria, «Una strada, tante storie»](https://www.corrieredellacalabria.it/2026/05/03/una-strada-tante-storie-cosi-via-isonzo-e-cambiata-come-lanima-di-cosenza/), otto foto | 3 mag 2026 | Quasi tutti i fronti, scalinata, marciapiede |
| [QuiCosenza, perdita idrica](https://quicosenza.it/news/cosenza-perdita-idrica-via-isonzo-acqua/) | 3 ago 2026 | Palazzi rosa e arancione, palazzo a corte |
| [Gazzetta del Sud, ex INPS](https://cosenza.gazzettadelsud.it/articoli/cronaca/2023/10/29/fitti-passivi-lasp-di-cosenza-mette-fine-agli-affari-doro-32e33bbe-b72c-43c9-8bf6-964c0686b802/) | 29 ott 2023 | Fronte dell'ex INPS prima dei ponteggi |
| [QuiCosenza, scalinata](https://quicosenza.it/news/cosenza-scalinata-dei-due-leoni-progetto/) e [Cosenza Post, araucaria](https://www.cosenzapost.it/cosenza-una-tac-per-salvare-la-storica-araucaria-della-scalinata-dei-due-leoni-controlli-a-25-metri-daltezza/) | feb e nov 2026 | Vasca, leoni, albero, palazzo ocra |
| [LiDAR del Ministero dell'Ambiente](../rilievo.md) | 2009-2014 | Gronde, tetti, corti e suolo |

Le foto sono riferimenti e non sono nel repository. **La foto di agosto è specchiata alla fonte**: la P del parcometro e la marca dell'escavatore si leggono al contrario. Raddrizzata, la sequenza dei palazzi coincide con quella di maggio.

## Come sono state misurate le campate

La posizione della fotocamera si ricava dagli spigoli dei palazzi, noti dalle sagome EUBUCCO e dal LiDAR. Da lì ogni pixel di una facciata diventa una distanza lungo il muro e una quota.

| Foto | Punti noti | Errore | Posizione |
|---|---:|---|---|
| Vista verso ovest | 7 spigoli | fino a 12 pixel su 2048 | (−491, −652), azimut 254° |
| Ex INPS | fascia, portico e uno spigolo | circa 0,2 m sulle quote | (−495, −656), azimut 201° |
| Ex clinica | gronda e allineamento delle finestre | circa 0,5 m | (−631, −597), azimut 24° |
| Agosto, raddrizzata | 6 spigoli | circa 1 m in orizzontale, quote incerte | (−585, −620), azimut 59° |

Le prime tre pose sono nel [manifesto dei confronti](../riferimenti/confronti/issue-61.json). Per ripeterle: `npm run confronti -- isonzo-ovest isonzo-inps isonzo-clinica`.

La stessa vista dà la sezione della strada: marciapiede nord di circa 2 m, carreggiata di 9-9,5 m con sosta sui due lati, marciapiede sud di circa 3 m. Il gioco usa 9,2 m, con l'asse spostato di 1 m verso sud rispetto a OpenStreetMap. Prima la carreggiata era di 5,1 m.

## Visto e stimato

| Isolato | Visto | Stimato |
|---|---|---|
| Ex INPS `7dae…` | Fronte su via Isonzo: portico, travertino, mattoni, balconi curvi | Gli altri tre lati |
| Palazzo bugnato `8cc1…` | Cinque campate su sei, bugnato, colori, persiane, zoccolo | Campata est, portone, fianchi e retro |
| Palazzo rosa `b690…` est | Sette campate, portale, marcapiani, prima campata sul fianco | Resto del fianco, retro |
| Palazzo arancione `b690…` ovest | Metà est del fronte, portale, attico | Metà ovest, ultimi due piani |
| Ex clinica Santoro, civico 38 `7d9e…` | Tutto il fronte | Piano terra dietro le auto, corpi interni |
| Condominio a balconi `7d9e…` ovest | Bordo dei balconi | Campate e piano terra |
| Palazzo arancio a corte `42a4…` | Metà ovest del fronte, prima campata su via Monte San Michele | Metà est, portone, altri lati |
| Casa salmone, civico 65 `d527…` | Piano terra | Piani alti |
| Condominio con logge crema `7666…` | Primo piano e serrande, balconi in alto. L'attribuzione è probabile | Fianchi, campate sopra il secondo piano |
| Isolato verso la scalinata `52d2…` | Spigolo su via Monte Grappa | Tutto il resto |
| Casa chiara `0005…` | Colore, da lontano | Campate e aperture |
| Angoli con via Monte Santo `932e…`, `4cda…`, `7666…` est | Nulla | Tutto, con piani e volumi dal LiDAR |

I due angoli a est di via Monte Santo verso il Corso restano quelli di [Corso sud](corso-mazzini-sud.md) e [Corso centro](corso-mazzini-centro.md).

SCALINATA

## Costo

COSTO

## Differenze note

- I ponteggi sull'ex INPS e la recinzione di cantiere, visti nel 2026, sono temporanei e non ci sono.
- Il bugnato ha solo i giunti orizzontali. I timpani sopra le finestre sono cornici piatte.
- Le auto in sosta sono quelle generiche del gioco.
