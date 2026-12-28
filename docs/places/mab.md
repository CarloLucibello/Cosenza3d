# Pavimento, arredo e sculture del MAB su Corso Mazzini (`mab`)

Sorgente: `src/corso/pavimento.ts`, `arredo.ts`, `sculture.ts`, `sculture-forme.ts`; ingressi `src/places/corso-pavimento.place.ts`, `corso-arredo.place.ts`, `mab.place.ts`, `mab-bifrontale.place.ts` (`corso-arredo` sostituisce la sagoma sotto il chiosco, `749928c791e44890-0`; gli altri `replace: []`).

## Che cosa è modellato

- **Pavimento** (1 mesh, circa 21.300 triangoli): cubetti di porfido bruno-grigio, caldo, su tutta l'area pedonale da piazza Carratelli (z -462) al piede di piazza Bilotti (z -1366), compresi piazza XI Settembre (stessa pietra del resto), piazza Kennedy (lastre grigie) e il tratto di Via Arabia con i Paracarri, meno le sagome (tagliate 25 cm sotto i muri) e Viale Trieste. Corsia centrale di lastre grigie fra Via Isonzo e piazza XI. Fasce di pietra chiara (`#d8cfbf`). Fasce chiare lette sull'ortofoto 2025-10: catena di celle con tessera quadrata e bordo a gradini in piazza Carratelli (z -545..-505), due cornici a U in piazza Carratelli, striscia dritta con tessere e trattini (z -703..-648), catena di tessere e fascia lungo il fronte ovest (z -770..-720, -894..-720), trattini tattili a Via Arabia, cerchi, reticolo e archi concentrici in piazza Kennedy. Fra Viale Trieste e Via Piave (z -640..-565) il disegno viene da cinque foto del 28 dicembre 2026, raddrizzate sul piano del suolo, e dall'ortofoto AGEA 2024: due catene di celle con passo di 8,98 m, corsia di lastre fra le due, porfido squadrato lungo i fronti, nelle rientranze e attorno alle tessere. I toni seguono una foto diurna di marzo 2026.
- **Sculture** (1 mesh, 12.212 triangoli, 30 ostacoli): le 32 opere del Corso con plinto, colore e sagoma da foto; Spirale '82 alta 10,2 m, Metafisico, Cardinale, Paracarri, colonne di Sosno, Guerrieri rossi, 7 di Cuori, Modigliani, Ettore e Andromaca sono ostacoli. Il [Bifrontale](consagra.md) è in `mab-bifrontale.place.ts`.
- **Arredo** (5 mesh istanziate, circa 11.900 triangoli, più le piante): 196 lampade a globo su braccio (opale 0,40 m, a 3,2 m, ogni 6,8 m lungo i fronti), 53 panche, 6 aiuole tonde, 5 fioriere, 18 ombrelloni, un chiosco. Alberelli (14, latifoglie rosso-porpora), arbusti delle aiuole e cipressini delle fioriere sono piante del gioco (`addPlants`); le vasche di piazza Kennedy sono cordoli bassi con una massa fitta di arbusti grigio-verdi. Gli alberi di piazza XI Settembre sono nella [scheda del tratto centrale](corso-mazzini-centro.md). Con `mobile` si dimezzano le lampade.

## Misurato e stimato

| Elemento | Origine |
|---|---|
| Contorno del pavimento | OSM (poligoni 169611572, 169611574, 169611573, 127284913, 169613444, Via Arabia 128268963) e sagome EUBUCCO; misurato |
| Celle, cornici, striscia, tessere (z -703..-470) | lette sull'ortofoto 2025-10-10 (0,4 m/px, ritaglio con contrasto), scarto circa 0,5 m |
| Lastre e fasce lungo il fronte ovest, tratti in ombra | lette dove si vedono, altrove assenti: il Corso a nord di Via Arabia è in ombra nell'ortofoto |
| Piazza Kennedy: cerchi, reticolo, archi | letti sull'ortofoto; le vasche tonde sono stimate dalle foto |
| Posizione delle opere | Dalí e Modigliani da OSM; le altre da indirizzo della guida, foto 2026 e ortofoto, precisione 3-8 m; [Spirale](spirale.md) e [Bifrontale](consagra.md) da catalogo ministeriale, foto e ortofoto |
| Misure delle opere | dalla guida (2023); plinti, colori e forme da foto |
| Lampade, panche, platani | posizioni da fronti EUBUCCO e nodi OSM; quote e misure da foto |
| Alberelli, ombrelloni, aiuole tonde | schema da foto, posizioni stimate |
| Colori del pavimento | [Confronto fra i due corsi](../materiali.md#le-due-pavimentazioni-dei-corsi) con foto e dimensioni indicative |
| Dalí, Modigliani, Cardinale, Ettore e Andromaca | sagome riviste su foto della guida (2023) e Commons 2017 e 2026; Dalí con fronte a sud e cavallo rivolto a ovest |

## Fonti fotografiche

Solo come riferimento visivo (mai texture), tutte dal 2015. Pagine su `https://commons.wikimedia.org/wiki/File:<nome>`.

| File | Autore | Licenza | Data | Uso |
|---|---|---|---|---|
| `Cosenza - Corso Mazzini - 1` … `4`, `Cosenza - Piazza Kennedy - 1`, `2`, `Cosenza - Piazza Carlo Bilotti` | Benjamin Smith | CC BY-SA 4.0 | 2026-03-08 | confronti, pavimento, plinti, arredo |
| `Il Cardinale in Piedi.jpg` | Vittorio martire | CC BY-SA 4.0 | 2017-09-06 | Cardinale, plinto di vetro, colonne di Sosno |
| `CORSO MAZZINI Cosenza NOVEMBRE 2019`, `Corso mazzini - Cosenza` (2021), `Corso mazzini 2019 Cosenza`, `Corso Mazzini Cosenza 2020`, `Corso mazzini Cosenza dicembre 2019`, `Piazza XI settembre 2022 Cosenza`, `San Giorgio e il Drago - Cosenza`, `Testa di cariatide - Cosenza` | Lupo silano 1914 | CC BY-SA 4.0 | 2015-10-17 … 2022-10-21 | celle del Corso sud, alberelli, plinti, fioriere, ombrelloni |

Altre fonti: Enzo Le Pera, *Guida alle sculture di Cosenza*, Pellegrini, stampata il 10 ottobre 2023 ([PDF](https://www.icsaicstoria.it/wp-content/uploads/2024/08/Enzo-Le-Pera-Guida-alle-sculture-di-Cosenza-Pellegrini-volume-5.pdf)): misure, luoghi, foto delle opere; la foto della Spirale non ha una data propria e serve solo per la sagoma. [museionline.info](https://museionline.info/tipologie-museo/museo-allaperto-bilotti): date di installazione. [Il Sole 24 Ore, 20 giugno 2025](https://en.ilsole24ore.com/art/removed-cosenza-statue-giacomo-mancini-space-the-mab-exhibition-AHyToYLB): spostata la statua di Mancini (non del MAB), nessuna opera del MAB spostata.

## Limiti noti

- Le geolocalizzazioni delle foto 2026 sono sbagliate di 5-15 m (una cade dentro un edificio): i confronti usano posizioni corrette a mano.
- Ettore e Andromaca sta sul lato ovest come nella foto 2026, non all'angolo di Via Molinella come dice la guida.
- Il chiosco ha la pianta della sagoma EUBUCCO che sostituisce, con altezza stimata di 3,4 m.
