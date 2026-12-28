# Alberi e erba vicina

Gli alberi del gioco sono quelli dell'ortofoto AGEA 2024, con chiome fatte di carte da vicino. L'erba vicina è un livello a parte, `src/erba.ts`.

## Chiome (`src/vegetation.ts`, `src/chioma.ts`, `src/foglie.ts`)

Quattro livelli, scelti per distanza dalla camera:

| Livello | Computer | Telefono | Che cosa è |
|---|---|---|---|
| vicino | sotto 60 m, al massimo 160 piante, 1000-1900 triangoli | sotto 28 m, 25 piante, 350-650 triangoli | tronco rastremato, rami, 200-400 carte curve di rami con foglie; una forma per tipo (platano, pino a ombrello, cipresso, ulivo, pioppo, salice, arbusto) |
| medio | 60-200 m, 7 lobi e 68 carte | 28-120 m, cinque coppie incrociate di carte grandi attorno a un nucleo scuro (circa 60 triangoli) | |
| lontano | fino a 480 m, lobo unico e 22 carte | oltre 120 m, ottaedro | |
| sagoma | fino a 1500 m | fino a 1100 m | un volume solo, senza carte |

Le piante vicine si scelgono per distanza, non per ordine dei quadrati. L'elenco si scorre con una griglia di quadrati da 96 m, con le scatole delle piante: i quadrati fuori dal campo si saltano, quelli interi dentro si copiano senza controllare le piante una per una.

**Atlante** (`public/data/branches.webp`, 210 kB, dipinto da `node scripts/alberi-atlante.mjs`): 16 riquadri da 256 px, ciascuno un ramo aperto a ventaglio su tutto il riquadro, con 40-100 foglie singole e a coppie, il cielo fra l'una e l'altra e un 20-50% di alfa pieno. Il WebP ha l'alfa con qualità 45: quello senza perdita da solo pesa 250 kB. Al caricamento `src/foglie.ts` riempie di colore le zone trasparenti e costruisce i mipmap con l'alfa riportata, riquadro per riquadro, alla copertura del primo livello; con il multicampionamento (computer) il bordo delle foglie tiene la sua parte di copertura anche da lontano.

**Luce.** La normale delle carte è piegata verso l'esterno della chioma, così le foglie si ombreggiano come un volume. Dentro la chioma e sotto è più scuro, ma mai nero: un fondo verde. Il sole passa dalle foglie quando è dietro e sul lato che gli volta le spalle. Le ombre: la mappa larga prende tutte le piante dal livello lontano, con un volume quasi pieno e buchi; la mappa nitida attorno alla camera le prende dal livello da cui sono viste, carte comprese, più un volume che ferma il sole solo nelle mappe delle ombre.

## Alberi del 2024 (`scripts/alberi.py` → `public/data/alberi.bin`)

```sh
uv run --script scripts/alberi.py                       # tutto: 215 blocchi da 300 m, circa 12 minuti con la GPU
uv run --script scripts/alberi.py --figura mancini -307 -1403 90   # chiome sull'ortofoto, in .cache/alberi/figure
```

1. SAM 3.1 («tree») sull'ortofoto a 0,2 m/px, ritagli di 200 m; unione delle maschere a 0,5 m.
2. Registrazione sulle sagome delle case (come `scripts/colori.py`) su una griglia di 50 m, con scarti mediani di 1,6 m.
3. Chiome: massimi della distanza dal bordo come semi, spartiacque; le regioni oltre 150 m² (boschi, filari le cui chiome si toccano) si tagliano in quadrati di circa 55 m².
4. Altezza: LiDAR 2009-14 dove la chioma c'è ancora (almeno il 40% delle celle ha vegetazione), 31% dei casi. Altrimenti stimata da raggio e altezze dei vicini: **stima**, scarto tipico di 4 m.
5. Specie: quella del vecchio albero entro 3,5 m se era pino, cipresso, ulivo, pioppo o salice; poi forma, colore e luogo (fiume, pendio, campagna aperta, case). Resta una congettura.
6. Tronchi fuori da strade e case (spostati se la via d'uscita è breve, altrimenti l'albero cade), fuori dai fiumi e dalla passeggiata guidata.

Fuori dall'area esplorabile restano gli alberi del rilievo. Le piante messe a mano nei luoghi restano; un albero dei dati entro la loro chioma è lo stesso albero e non si ripete (`forest()`). I tronchi che bloccano il cammino sono quelli di `trunks()`, come prima.

Risultato: 60.849 alberi (52.365 latifoglie, 5.996 ulivi, 1.018 salici, 717 pini, 441 arbusti, 278 cipressi), 260 kB. I dischi coprono il 77% della chioma 2024 in città (blocchi con più dell'8% di case) e l'80% fuori.

Limiti: SAM conta come chioma anche siepi e arbusti, e il suolo sotto un bosco fitto non si vede; la specie si indovina; nel bosco le chiome sono tagli regolari, non individui. Fonte e licenza dell'ortofoto in `public/data/README.txt`.

## Erba (`src/erba.ts`)

Ciuffi istanziati (12 fili, 36 triangoli) attorno alla camera: fino a 22 m e circa 9000 sul computer, fino a 12 m e 1500 sul telefono, con dissolvenza di 6 m al bordo. Quadrati da 8 m fatti una volta e tenuti finché servono: muovendosi si copiano soltanto, con al più 1,5 ms per fotogramma per farne di nuovi.

Posizione da `public/data/suolo.webp` (classi del suolo, `src/classi.ts`): erba, incolto, terra e ghiaia hanno ciuffi di quattro tipi (prato, erba secca alta, foglie larghe, pochi fiori); nulla su asfalto, lastre, cemento o case, né entro 0,9 m da una strada o da un sentiero delle tavole di `src/roadSurface.ts`, né sotto ostacoli (case, auto, lampioni). Lungo bordi e muri crescono erbacce. Il colore segue la classe sotto il ciuffo; l'ondeggiare usa `uniform('secondi')`.
