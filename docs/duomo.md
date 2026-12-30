# Duomo di Cosenza

## Impronta e riferimenti

Il [modello](../src/duomo.ts) sostituisce le sagome EUBUCCO `2b4525ede96e4b17-3` (2.168 m², chiesa e corpo a nord-est) e `2b4525ede96e4b17-1` (1.100 m², annesso). Il codice è diviso in `src/duomo/`: `plan.ts` (impronte e asse), `facade.ts`, `church.ts` (navate, transetto, tiburio, abside), `annex.ts`, `build.ts` (geometria, materiali e texture). La piazza ha la propria [scheda](places/piazza-duomo.md).

L'origine è il punto locale (130,4 m, 70,7 m), l'asse della navata ha azimut circa 303° e +u guarda a nord-est. Il fronte segue il lato anteriore della sagoma EUBUCCO, che ruota di 4,1° rispetto all'asse: così facciata e collisioni coincidono. Il poligono OSM della cattedrale è più stretto (18,5 m) e non è usato per le misure.

Foto di riferimento: [frontale](https://commons.wikimedia.org/wiki/File:Facciata_del_Duomo_di_Cosenza.JPG), Duomo_di_Cosenza_01, _03 e _05, la facciata del XIII secolo, il tiburio, e le due vedute dall'alto dal Corso Vittorio Emanuele II e da Cosenza Vecchia. Vedi anche la [scheda del Ministero della Cultura](https://catalogo.beniculturali.it/detail/ArchitecturalOrLandscapeHeritage/1800006714).

La superficie della facciata è calcarenite a cromaticità variabile dal biancastro al rossastro; lo studio diagnostico rileva anche erosione, depositi e tracce discontinue di scialbatura a calce. Perciò il modello usa conci chiari con variazione moderata e patina irregolare. Sul lato destro del timpano un piccolo campione di conci usa un ritaglio rettificato della foto frontale di Benjamin Smith; la foto è quasi in asse, la zona scelta è illuminata in modo uniforme e la scala è ricavata da una larghezza della navata di 10,7 m, circa il 10% inferiore a quella misurata in seguito. Il campione copre circa 1,6 × 1,55 m e sfuma sul bordo per raccordarsi alla pietra procedurale, usata anche per le modanature e sui fianchi. Il crop non rimuove del tutto l'illuminazione fotografica e non fornisce una misura colorimetrica calibrata. [Donato et al., *Decay Assessment of Stone-Built Cultural Heritage: The Case Study of the Cosenza Cathedral Façade*, Remote Sensing 13 (2021), 3925, CC BY 4.0](https://doi.org/10.3390/rs13193925).

## Forma

**Quota.** La soglia (pianerottolo davanti ai portali) è a 251,65 m, come nel LiDAR; tutte le altezze qui sotto sono sopra di essa.

**Facciata.** Le proporzioni vengono dalla foto frontale di Benjamin Smith dell'8 marzo 2026, raddrizzata sul piano del muro con la camera ricostruita. La navata è larga 12 m e il timpano arriva a 19,4 m sopra la soglia, con gronda a 17,3 m. La sezione LiDAR a 4 m dalla facciata dà la stessa larghezza e un colmo a 19,6–19,9 m. Gli spioventi laterali scendono da 11,75 a 9,95 m. Le altre quote, dalla soglia:

| Elemento | Centro o quota | Misura |
|---|---|---|
| Rosone maggiore | 12,2 m | vetro di 4 m di diametro, arco esterno di raggio 3,9 m |
| Rosoni laterali | 7,0 m, a 7,75 m dall'asse | raggio 1,6 m, apertura a quattro lobi |
| Portale maggiore | porta fino a 5,2 m | archivolto largo 5,9 m, alto 6,7 m |
| Portali laterali | porta fino a 3,7 m | archivolto largo 3,4 m, alto 4,75 m |
| Contrafforti | 8,05 m | due ordini, con cornice a 5,35 m e parte alta annerita |
| Cornici | 9,2 m e 7,0 m | la seconda solo fra i contrafforti interni |

I due stemmi ovali sono semplificati. La croce è in ferro, su un piccolo piedistallo.

**Coperture.** Navata a due falde (colmo a 19,75 m sopra la soglia, gronda a 17,1 m), più ripida del timpano come nel LiDAR, con lesene e finestre ad arco sotto la gronda; navate laterali a una falda più bassa, scure; bracci del transetto e abside a padiglione. Ogni falda è piana. Come per le case intorno, i coppi usano `surface('roof')` con `weather`.

**Tiburio.** Quadrato di 11,8 m di lato sopra la crociera, centrato in (−1,1; 16,4) del riferimento locale, intonaco color pesca, quattro archi per lato con fusti, fregio a mensole, tetto a piramide bassa con sporgenza. Gronda a 25,0 m, colmo a 28,4 m.

**Transetto e coro.** Il braccio sinistro e un tratto di quello destro (fino a u = 9,8) hanno un tetto a due falde con colmo a 20,3 m e gronda a 16,8 m, alto come la navata; la parte destra più a est resta bassa (gronda a 10,4 m). Il coro riprende il colmo della navata (20 m) per 12 m, con una falda bassa a destra.

**Annesso.** Sette case con muri a intonaco (atlante delle finestre dei vicini), tetti a due e quattro falde e camini: sei sulla sagoma -1 e una su quella -3. Due cortili. Quello a nord-est della navata ha muri di macerie bassi e pavimento scuro.

## Collisioni

Diciotto volumi: navata centrale (20 m sopra la soglia), due navate laterali, i due bracci del transetto (il destro in due pezzi), il tiburio (28,5 m), coro e abside, le sette case e le mura del cortile (con vuoto). Le quote sono quelle dei tetti, a meno del camino. Le pedate delle due scalinate hanno le quote delle superfici visibili. I test le confrontano con raggi sulla maglia e simulano la salita da Corso Telesio ai portali. Il margine minimo del volo guidato, misurato con `npm run check:world`, è 9,25 m (a 39,78 s).

## Misure e limiti

Le altezze degli edifici derivano dal LiDAR a 1 m.

Il LiDAR ha risoluzione limitata per la croce e il colmo sottile. Scarto dal LiDAR su tutto il gruppo: mediano +0,02 m, errore assoluto medio 1,09 m. L'abside è rettangolare come la sagoma, senza la parte semicircolare.

Le immagini e i crediti sono nell'[indice fotografico](riferimenti/indice.md#duomo_facciata).

La texture procedurale di `src/duomo/build.ts` usa il campione del timpano come riferimento per la scala dei conci anche di scorcio. Sulla tavola da 1024 px, ripetuta ogni 8 m, i corsi misurano 24–36 px e i conci 42–110 px. Corrispondono a circa 19–28 cm per corso e 33–86 cm per concio.

Sul timpano centrale, il campione di circa 1,6 × 1,55 m in `public/data/duomo-stone.webp` deriva da una foto di Benjamin Smith dell’8 marzo 2026. La rettifica usa la larghezza stimata del corpo centrale per riportare i conci in scala. La dominante calda è attenuata e l’opacità arriva al 32% al centro per mantenere leggibili le fughe. Il WebP pesa 8,7 kB. La foto frontale di Superchilum del 1º maggio 2022 permette di confrontare visivamente il passo dei corsi sulle ali. Le misure sulle pareti laterali restano stimate, data la prospettiva e la distanza degli scatti. [Foto di Smith, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Cosenza_-_Duomo_di_Santa_Maria_Assunta_-_09.jpg) · [Foto di Superchilum, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Duomo_di_Cosenza_02.jpg) · [Attribuzione del campione](../public/data/README.txt)

Sul computer il paramento usa quattro campioni della pietra a lato del [portale di Sailko](https://commons.wikimedia.org/wiki/File:Cosenza,_duomo,_esterno,_facciata_del_xiii_secolo,_portale_01.jpg), 15 febbraio 2023, CC BY-SA 4.0. In [centro.mjs](../scripts/materiali/centro.mjs) le quattro maschere diventano una tavola di 384 × 352 px. Il passo di 2,52 m è stimato dalla larghezza del battente. La luce radente, le colature e il riflesso del cielo nel vetro sono calcolati nel gioco. L'anello del rosone si appoggia sulla cornice, come nella foto frontale del 2026. La [scheda della piazza](places/piazza-duomo.md) descrive il legno del portone e la scalinata.

La prova sul portale maggiore confronta la registrazione di una foto ravvicinata con la ricostruzione sparsa da viste pubbliche. [Verifica fotogrammetrica](duomo-fotogrammetria.md)

[Piazza Duomo prima e dopo](places/piazza-duomo.md#confronti) · [Dati e attribuzioni](../public/data/README.txt)
