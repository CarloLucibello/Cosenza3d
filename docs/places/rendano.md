# Teatro Alfonso Rendano e monumenti di piazza XV Marzo (`rendano`)

Sorgente: `src/places/rendano/` (ingresso `src/places/rendano.place.ts`, modello in `model.ts`).

## Fonti

Il [catalogo](../riferimenti/storico-rendano.json) rimanda alle fonti. Dalla [foto di Benjamin Smith](https://commons.wikimedia.org/wiki/File:Cosenza_-_Teatro_Comunale.jpg) dell'8 marzo 2026 provengono quattro ritagli dei fregi. Le altre foto servono al confronto visivo.

| File su Wikimedia Commons | Autore | Licenza | Uso |
|---|---|---|---|
| `Cosenza - Teatro Comunale.jpg` | Benjamin Smith | CC BY-SA 4.0 | fronte, campate, colori, altezze, fregi |
| `Teatro Rendano Cosenza 01.jpg` … `03.jpg`, `Piazza XVI Marzo (Cosenza) 01.jpg` | Superchilum | CC BY-SA 4.0 | pose, quote, disegno della piazza |
| `Cosenza, teatro Rendano e monumento a Telesio 2.jpg`, `rendano-ali` | M&A | CC BY-SA 4.0 | pose, quote, basamento |
| `Cosenza, teatro alfonso rendano.jpg` | Sailko | CC BY-SA 4.0 | muri laterali sulla piazza, pendio |
| `Teatro Rendano visto dal Palazzo di Provincia.JPG` | Settimioma | CC BY-SA 3.0 | fronte |
| `Cosenza vista dal castello.jpg` | non verificato | CC BY-SA 3.0 | confronto dall'alto da sud-ovest |
| `Monumenti piazza Prefettura - panoramio.jpg` | Salvatore Migliari | CC BY 3.0 | monumento all'Italia, iscrizione |
| `Monumento alla Indipendenza e Unità d'Italia, Cosenza 01.jpg`, `Monumento a Telesio, Cosenza 01.jpg` | Superchilum | CC BY-SA 4.0 | monumenti |

Altro: ortofoto PCN 2012 ed EUBUCCO v0.2 (copie nel banco), [voce Wikipedia](https://it.wikipedia.org/wiki/Teatro_di_tradizione_Alfonso_Rendano) (portico, bugnato, ricostruzione riaperta nel 1967).

## Pose e misure

[Sei foto del 1° maggio 2022](../verifica-fronti/isolati/rendano.json) sono misurate insieme: spigoli del portico e delle ali dalle sagome, campo visivo dalla focale, quote lasciate libere. Lo scarto medio va da 1,7 a 3,1 px su 1.280, le posizioni sono incerte fra 0,15 e 0,84 m. Tre punti tenuti fuori dal calcolo, i rilievi sopra le finestre, cadono nello stesso posto in tutte e sei le foto entro 0,28 m. La gronda della biblioteca, a 68 m, torna con il LiDAR entro 0,31 m in altezza, ma lo spigolo della sua sagoma è spostato di circa 1,2 m: non basta per dichiarare metri verificati.

| Grandezza | Valore | Origine |
|---|---|---|
| Azimut dell'asse, verso il fronte | 52° | spigoli EUBUCCO |
| Fronte del portico e avancorpo con le ali | 21,2 e 32,8 m | EUBUCCO, ortofoto |
| Pianerottolo dei vasi, pavimento del portico | 266,5 e 267,1 m | foto, ±0,35 m come tutte le quote |
| Imposta e chiave degli archi, luce | 272,66 e 274,4 m, 3,48 m | foto |
| Bugnato | 17 filari da 45 cm da 268,3 m, con 15 conci per arco | foto raddrizzate |
| Marcapiano, trabeazione, gronda, parapetto | 275,92, 284,36, 286,42 e 288,05 m | foto. Prima gronda e parapetto erano 1,2–1,4 m più alti |
| Stemma e corona | fino a 291 m | foto |
| Sala a ferro di cavallo, torre scenica | raggio 12,5 m, 16,5 × 26 m | pianta EUBUCCO, quote LiDAR |
| Muri delle terrazze, pannelli, balaustre, muretti delle rampe | posizione lungo il muro ±0,4 m | foto, sul piano dei muri della vecchia pianta |
| Sporgenze di cornici, lesene e capitelli | 5–94 cm | stimate |

Dietro il parapetto il LiDAR legge il tetto a 287,5 m, coerente con le quote nuove.

## Colori

Fra febbraio 2023 e marzo 2026 il teatro è stato ridipinto e il parapetto ripulito. Le foto del 2022 mostrano un rosa sbiadito e una pietra grigia, quelle di [Benjamin Smith dell’8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_Teatro_Comunale.jpg) un rosso mattone pieno e una pietra crema. Le tinte seguono lo stato di oggi, lette in rapporto al bianco degli infissi e un po’ meno sature delle foto, che sono molto lavorate. Le coppie di confronto usano le foto del 2022, senza auto davanti: per il colore contano meno.

## Dettagli

[Stemma e rilievi sopra le finestre](../../src/places/rendano/fregi.ts) vengono dalla foto del 2026 con [questa ricetta](../../scripts/materiali/centro.mjs) e si vedono solo su computer. Rosoni, volute, capitelli ionici, timpani spezzati, cancelli, lampioni e vasi con le agavi sono modellati. Sul telefono le stesse forme hanno meno lati.

La scalinata ha otto alzate scure fino al pianerottolo e quattro di travertino fra i pilastri, tutte da 15 cm. Le pedate da 28–29 cm sono stimate dalla lunghezza totale. I due blocchi rosa portano i lampioni a quattro lanterne. Ai lati, dietro un muretto rosa, due rampe salgono alle porte delle ali e delle terrazze: la quota del muretto è letta, la pendenza del piano dietro è stimata.

## Piazza XV Marzo

Il suolo è di ciottoli con fasce di basalto e file di sassi bianchi attorno al monumento. Il disegno viene da quattro foto raddrizzate sul terreno: due ottagoni con apotema 5,4 e 8,1 m, otto linee dagli spigoli e due fasce più larghe verso i lati del teatro. Le fasce verso il giardino si vedono male e sono simmetriche a quelle verso la biblioteca. Sta in `src/piazzali.ts`, tipo `quindici-marzo`. Le lastre che nel gioco seguivano Corso Telesio fino alla statua non esistono e sono state tolte.

**Telesio** siede con la penna e il libro su un basamento di 4,9 m di lato. Base, gradini e dado sono misurati con due foto al centimetro fra loro, sul centro letto dal LiDAR. La figura, alta 2,55 m, è scolpita come campo di distanze in [`telesio.ts`](../../src/places/rendano/telesio.ts): i contorni vengono da tre foto, le profondità sono stimate. Il rilievo in bronzo sui fianchi ha sagome generiche, perché le foto non lo mostrano leggibile.

**L’Italia** di Giuseppe Pacchioni, 1878, è legata alla spedizione dei fratelli Bandiera. Statua, stele e recinto seguono le [due foto](../riferimenti/storico-rendano.json) del 2022 e del 2026. L’altezza totale, 8,3 m, è letta da `piazza-xvi-marzo-cosenza-01`. L’iscrizione è resa con righe piene, senza lettere.

## Sostituzioni

`ab7965ad4c674ad8-1` (teatro), `e4d789a1a0674007-0` e `1e56d489a69349ab-0` (basi dei monumenti). I vicini restano al generatore standard. I muri con balaustra ai lati del fronte non hanno un ID nel dataset.

## Limiti

- Il colle dietro il teatro è più spoglio che nelle foto: gli alberi vengono dallo strato di tutta la città.
- Mancano le lanterne e i manifesti sotto il portico e gli altri lampioni della piazza.
- I fianchi bassi e il retro della torre scenica sono ricostruiti dall’ortofoto. I tre finestroni dei fianchi delle ali sono contati su una sola foto.
- Da lontano i ciottoli sfumano in una tinta unica prima che nelle foto.
- Nessuna prova su telefono reale.
