# Castello normanno-svevo

Il Castello è disegnato da `addCastle` in [`src/castle.ts`](../src/castle.ts). Muri, finestre e quote vengono da undici foto con la posa misurata, i volumi che nessuna foto mostra dal LiDAR.

| File in `src/castle/` | Che cosa contiene |
|---|---|
| `nord.ts` | Portico, corpo ovest e corpo con le due grandi finestre |
| `corte.ts` | Muro nord della corte, prato, archi agli angoli, ruderi a fasce, ascensore |
| `ali.ts` | Ala est, ala sud, torre ottagonale |
| `piazzale.ts` | Passerella, discese, torre a nord-est, muri merlati |
| `salita.ts`, `terreno.ts` | Ultimo tratto della strada, e suolo del fossato, della strada e del prato |
| `terraces.ts` | Pendio, muro di sostegno e lampioni sotto la torre |
| `attrezzi.ts`, `batch.ts`, `build.ts`, `tavola.ts`, `stone.ts` | Colori, primitive, materiali e riquadri delle foto |

## Sistema di riferimento

Origine (−78,62; 346,31), rotazione di 11° come la [sagoma OSM 1271724657](https://www.openstreetmap.org/way/1271724657). In coordinate locali x va verso est, z verso sud e y = 0 è il prato della corte, a 384,0 m. Il fronte nord sta a z −35,6, quello del corpo con le grandi finestre a z −36,3.

## Foto e pose

Dieci foto sono di Superchilum, 1° maggio 2022. Quella della torre è di Benjamin Smith, 8 marzo 2026. Tutte CC BY-SA 4.0.

| Vista | Foto | Posa `x, y, z, azimut, inclinazione` | Campo | Rollio |
|---|---|---|---:|---:|
| Portico | [131](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_131.jpg) | −94,75, 382,87, 295,74, 168,92, 17,5 | 54,76° | −0,54° |
| Passerella | [137](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_137.jpg) | −98,62, 383,83, 296,02, 152,44, 16,22 | 54,75° | 0,96° |
| Fronte nord da est | [138](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_138.jpg) | −85,31, 382,22, 294,47, 192,44, 21,02 | 54,68° | −2,8° |
| Arcate | [01](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_01.jpg) | −93,82, 384,14, 299,63, 170,99, 19,51 | 54,72° | −1,66° |
| Salita | [133](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_133.jpg) | −97,16, 376,48, 270,65, 160,64, 21,68 | 54,73° | 0,93° |
| Corte | [57](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_57.jpg) | −83,22, 385,83, 364,47, 345,64, 6,78 | 54,62° | 0,22° |
| Corte dall’alto | [119](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_119.jpg) | −84,28, 395,4, 371,24, 348,18, −17,46 | 54,75° | −0,23° |
| Muro nord della corte | [120](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_120.jpg) | −84,39, 396,15, 371,53, 351,27, −10,68 | 38,02° | 0,75° |
| Ruderi a fasce | [36](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_36.jpg) | −75,75, 386,02, 357,38, 208,3, 6,76 | 54,65° | −2,8° |
| Ascensore | [112](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_112.jpg) | −73,97, 394,76, 350,81, 206,08, −15,3 | 54,73° | 1,39° |
| Torre ottagonale | [Smith](https://commons.wikimedia.org/wiki/File:Cosenza_-_Castello_Normanno-Svevo_-_2.jpg) | −13,59, 362,55, 400,04, 306,49, 0 | 43,1° | 0° |

- **Come sono misurate.** Per le foto di Superchilum il campo visivo viene dalla focale scritta su Commons. Le foto 131, 137 e 138 sono calcolate insieme su 36 dettagli del fronte nord, con la scala fissata da spigoli e gronde del LiDAR. Lo stesso per le coppie 57–120 e 36–112. Lo scarto tipico è di 1–3 px su 1.280, i peggiori di 9 px a nord e 13 px sul coronamento sbrecciato dei ruderi.
- **Una verifica.** La foto 01 non ha contribuito alle misure. I suoi 18 punti tornano entro 1 px spostando i dettagli di 11 cm al massimo.
- **La torre.** La foto ha le verticali raddrizzate: l’asse ottico cade fuori dall’immagine, al 51% della larghezza e al 104% dell’altezza. Lo dice il campo `centro` della camera, che catture, ciclo e rettifica conoscono.
- La foto 112 guarda verso il basso. Le altre sono scattate da circa 1,6 m dal suolo o dal camminamento.

## Quanto coincide

Ventitré quote e bordi letti nelle foto e poi nel modello, con lo stesso metodo del [ciclo](foto-citta/README.md#un-giro). [`tests/castello.test.mjs`](../tests/castello.test.mjs) ne ricontrolla venti entro 20 cm.

| Muro | Punti | Scarto massimo |
|---|---:|---:|
| Fronte nord: colmo, gronde, tre finestre, due monofore | 11 | 9 cm |
| Muro nord della corte: colmo, gronde, porta e finestra | 6 | 3 cm |
| Parapetto dell’ala est | 2 | 17 cm |
| Ruderi a fasce: arco e finestra | 3 | 12 cm |
| Ruderi a fasce: punto più alto del coronamento | 1 | 36 cm |

Scarto dal LiDAR su tutto il Castello, con [`heights.py`](rilievo.md#controllare-il-gioco-con-il-rilievo): mediana da +0,22 a 0,00 m, media da 2,06 a 0,99 m. Il LiDAR è del 2008–2014, prima di ascensore, vetrata e passerella: lì valgono le foto.

![Foto, versione pubblicata e versione corretta dalla stessa fotocamera](volo/castello-misurato.jpg)

A sinistra le foto, al centro il gioco prima della correzione, a destra dopo. Dall’alto: 131, 01, 133, 57 e la torre. Originali e immagine derivata [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Che cosa è misurato e che cosa è stimato

| Parte | Dalle foto | Stimato |
|---|---|---|
| Fronte nord | Finestre, archi, monofore, gronde, falde, pluviale | Volte interne del portico, semplificate in tre botti separate |
| Passerella | Larghezza 2 m al portico e 2,5 m al piazzale, pendenza dell’11,4%, lunghezza 12,8 m | Le due discese: le foto 131 e 137 danno posizioni diverse di 40 cm. I gradini a est girano a nord, dove la foto 138 non mostra nulla |
| Fossato | Profondità ai lati della passerella | Il fondo sotto la passerella, dove il LiDAR vede ancora la vecchia rampa di terra |
| Corte | Muro nord, archi agli angoli, muro ovest alto 4,2–4,8 m, cordolo, vialetti | Altezza dell’albero |
| Ruderi | Vani, spessore 95 cm, coronamento | Il lato verso l’ala sud |
| Ala est | Parapetti e sommità del muro sulla corte, linea del coronamento a est | Vetrata sulla sala, nicchie del muro est |
| Torre ottagonale | Pianta e sommità a 9,85 m, due facce a est | Le altre sei facce, che ripetono quelle due |
| Piazzale e salita | Muri merlati, fasce del selciato, profilo della strada dal LiDAR | Lati nascosti della torre a nord-est, canneto sul pendio |

## Materiali

[`scripts/materiali/castello.mjs`](../scripts/materiali/castello.mjs) scarica quattro originali da Commons, ne controlla l’impronta e li raddrizza dalla posa misurata. [Attribuzioni](../public/data/README.txt)

```sh
node scripts/materiali/castello.mjs
```

| Tavola | Contenuto | Peso |
|---|---|---:|
| `castello.webp` | Fronte nord, corpo con le grandi finestre, muro nord della corte, ruderi, due facce della torre | 461 kB |
| `castello-muro.webp` | Pietrame del corpo ovest, ripetuto ogni 5 m | 160 kB |
| `castello-intonaco.webp` | Muro della corte, ripetuto ogni 8 m | 53 kB |

La luce della foto è tolta su scala larga e le superfici sono schiarite fino al colore dell’originale. Con lo stesso sole, sulla torre il rapporto fra foto e gioco è 1,14 sul rosso, 1,02 sul verde e 0,78 sul blu: il gioco è un po’ più freddo in luce radente. Sul telefono le tavole non si caricano: restano muratura comune, tinte e cornici modellate.

## Collisioni

Muri, ringhiere, torri e ruderi hanno ingombri propri. A piedi si sale dal piazzale alla passerella, si passa sotto il portico e ci si ferma al portone. Strada, passerella e discese usano gli stessi triangoli che si vedono. Archi e chioma dell’albero lasciano passare sotto. Il ponte OSM `1271724653` è sostituito dal modello.

## Tre giri di correzione

Ogni [giro](foto-citta/README.md#un-giro) cattura dieci viste dalle camere delle foto in 31–35 s. La verifica finale ne ripete quattro in 19 s.

| Giro | Dopo | Che cosa è cambiato | Che cosa restava |
|---|---:|---|---|
| 1 | 26 min | Pose misurate, fronti raddrizzati dalle foto, corte e piazzale riscritti | Muri a nord fino a 2,3 volte più scuri della foto, fossato e passerella alla quota sbagliata |
| 2 | 13 min | Fossato, passerella e salita rimisurati, intonaco della corte dalla foto 120 | Strada che si gonfiava, arco a sud-est chiuso da un muro, torre senza la sua pietra |
| 3 | 7 min | Torre dalla foto del 2026, suolo dedicato, muri a ponente, discese della passerella | Sassi finti sotto il pianerottolo e gradini dove la foto non ne ha, tolti nella verifica |

Il tempo è quello passato dal giro precedente. I muri a nord restano 1,5–1,7 volte più scuri delle foto, scattate sotto un cielo coperto: alle 9 del mattino nel gioco sono in ombra.

## Costi

Rispetto a `88d3414` il Castello passa da 14.796 a 15.982 triangoli sul computer e a 16.336 sul telefono, da 7 a 8 mesh sul computer. Nel volo da telefono sul centro storico le geometrie passano da 80 a 81 MB e i triangoli da 922.472 a 930.006, con le stesse 324 chiamate. Sul Corso le geometrie restano a 115 MB su 120.

## Limiti

- L’interno del portico è più scuro e più semplice del vero: nella foto 01 le tre volte comunicano e la luce arriva fino in fondo.
- Il masso di muratura all’estrema destra della foto 137 manca: da una foto sola non si sa quanto sia lontano.
- La scarpa sotto la torre ottagonale è più larga che in foto. Il canneto e gli arbusti sul pendio sono radi. Pergola, teli del palco e cestini mancano per scelta.
- La Cittadella a ovest e il rivellino non sono modellati.
- Le fasce scure della salita piegano un po’ vicino al tornante. Sulla strada sotto la torre restano strisce chiare fra i ciottoli.
- Il terreno dentro le sagome EUBUCCO `10d8a800217e4421-0` e `-1` è riempito dai bordi e scende fino a 3 m sotto quello del LiDAR. Non si vede, ma `terrain.py` dovrebbe escluderle dalla maschera.
