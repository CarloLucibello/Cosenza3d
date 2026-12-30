# Teatro Alfonso Rendano e monumenti di piazza XV Marzo (`rendano`)

Sorgente: `src/places/rendano/` (ingresso `src/places/rendano.place.ts`, modello in `model.ts`).

## Fonti

Il [catalogo](../riferimenti/storico-rendano.json) rimanda alle fonti. Dalla [foto di Benjamin Smith](https://commons.wikimedia.org/wiki/File:Cosenza_-_Teatro_Comunale.jpg) dell'8 marzo 2026 provengono quattro ritagli dei fregi. Le altre foto servono al confronto visivo.

| File su Wikimedia Commons | Autore | Licenza | Uso |
|---|---|---|---|
| `Cosenza - Teatro Comunale.jpg` | Benjamin Smith | CC BY-SA 4.0 | fronte, campate, colori, altezze, fregi |
| `Teatro Rendano Cosenza 01.jpg` … `05.jpg` | Superchilum | CC BY-SA 4.0 | fianchi del portico, tetti, sala, scena |
| `Cosenza, teatro alfonso rendano.jpg` | Sailko | CC BY-SA 4.0 | muri laterali sulla piazza, pendio |
| `Teatro Rendano visto dal Palazzo di Provincia.JPG` | Settimioma | CC BY-SA 3.0 | fronte |
| `Cosenza vista dal castello.jpg` | non verificato | CC BY-SA 3.0 | confronto dall'alto da sud-ovest |
| `Monumenti piazza Prefettura - panoramio.jpg` | Salvatore Migliari | CC BY 3.0 | monumento all'Italia, iscrizione |
| `Monumento alla Indipendenza e Unità d'Italia, Cosenza 01.jpg`, `Monumento a Telesio, Cosenza 01.jpg` | Superchilum | CC BY-SA 4.0 | monumenti |

Altro: ortofoto PCN 2012 ed EUBUCCO v0.2 (copie nel banco), [voce Wikipedia](https://it.wikipedia.org/wiki/Teatro_di_tradizione_Alfonso_Rendano) (portico, bugnato, ricostruzione riaperta nel 1967).

## Portico e fregi

Sulla foto del 2026 si distinguono lo stemma, i rosoni di due dimensioni e un mascherone su ciascuna delle tre finestre. [La ricetta](../../scripts/materiali/centro.mjs) corregge luce e colore dei quattro campioni. [Le sagome](../../src/places/rendano/fregi.ts) seguono i rilievi e lasciano un margine di 4 px fra ciascun campione e il bordo del suo riquadro. Sul telefono restano le forme semplificate.

Le foto del 2022 mostrano i giunti del bugnato anche nelle imbotti, gli archi in fondo al portico e la divisione orizzontale delle finestre. Il passo di circa 42 cm dei filari, i dentelli del cornicione e le modanature sono stimati. La porta centrale era scura nel 2022. Per il disegno dei vetri seguiamo la foto del 2026. [Confronti e limiti](../foto-citta/cinque-zone.md)

## Misure

| Grandezza | Valore | Origine |
|---|---|---|
| Azimut dell'asse, verso il fronte | 52° | misurata (spigoli EUBUCCO) |
| Fronte del portico | 21,2 m × 7 m di profondità | misurata (EUBUCCO, ortofoto) |
| Larghezza dell'avancorpo con le ali | 32,8 m | misurata |
| Lunghezza complessiva | 60,5 m | misurata |
| Arcate frontali | 3, luce 3,5 m, chiave circa 6,8 m sul portico; una per fianco | numero da foto, misure stimate |
| Finestre ad arco sul fronte | 3, fra coppie di lesene | da foto |
| Cornice superiore / attico / stemma | circa 287,7 / 289,4 / 292,5 m assoluti | quote del modello calibrato sul LiDAR |
| Sala a ferro di cavallo | raggio 12,5 m, tetto a circa 18,5 m sul portico | pianta misurata, quota dal LiDAR (±0,5 m) |
| Torre scenica | 16,5 × 26 m, colmo a circa 26 m sul portico | pianta misurata, quota dal LiDAR (±0,5 m) |
| Quota del portico | 267,28 m | raccordo fra la piazza, il terreno sotto il portico e i gradini delle foto |
| Nove pedate | profondità 0,42 m, alzata 0,225 m; prima 267,28 m, ultima 265,48 m | stimate dalle foto e dal raccordo col rilievo |
| Altezze | il piano del portico è alzato di 2 m, il piano delle arcate è compresso fino alla cornice; il fattore 1,235 e le quote assolute da quella cornice in su sono conservati | LiDAR; confronto delle quote dei tetti |
| Monumenti | circa 7–9 m dal piano della piazza | stimate |

## Identificazione dei monumenti

- `(280,7; 325,1)`, sull'asse del teatro: statua in bronzo seduta di Bernardino Telesio (foto).
- `(296,2; 348,2)`: monumento in marmo con la figura dell'Italia e la bandiera (categoria Commons «Monumento alla Indipendenza e Unità d'Italia»). L'iscrizione leggibile nella foto lo firma «Giuseppe Pacchioni di Bologna, della spedizione dei Bandiera superstite»: è quindi il monumento legato ai fratelli Bandiera. L'abbinamento del monumento alla seconda sagoma è dedotto dalla posizione nelle foto e dall'ortofoto.

## Sostituzioni

`ab7965ad4c674ad8-1` (teatro), `e4d789a1a0674007-0` e `1e56d489a69349ab-0` (basi dei monumenti). I vicini restano al generatore standard. I muri con balaustra ai lati del fronte non hanno un ID nel dataset.

## Scala e portico

Sul rilievo DTM a 1 m il terreno sull'asse della scala è a circa 265,1 m a 4 m dal fronte, 266,1 m sul fronte e 267,2 m a 5 m all'interno. Le quote sotto l'arcata sono indicative, perché il tetto copre il pavimento. Le [foto 2–5 dell'atlante H7](../riferimenti/indice.md#storico-rendano_teatro) mostrano le pedate scure, i bordi chiari e i due muretti rosa con copertina in pietra.

Le collisioni distinguono pedate e pianerottolo calpestabili, pilastri e parete delle porte, e volume soprastante le arcate. `tests/world.test.mjs` confronta le nove pedate visibili col suolo e verifica la salita e la discesa lungo i tre passaggi, fino a sotto il portico. Sul posto resta da misurare il profilo dei gradini e la quota delle due estremità dei muretti.

## Piazza XV Marzo

La [vista frontale](https://commons.wikimedia.org/wiki/File:Piazza_XVI_Marzo_(Cosenza)_01.jpg) e lo [scorcio laterale](https://commons.wikimedia.org/wiki/File:Piazza_XVI_Marzo_(Cosenza)_03.jpg) di Superchilum e la [vista con Telesio](https://commons.wikimedia.org/wiki/File:Cosenza_teatro_Rendano_e_monumento_a_Telesio_2.jpg) di M&A risalgono al 1° maggio 2022 (CC BY-SA 4.0). I primi due file riportano «XVI» nel titolo su Commons.

Le nove pedate, profonde 42 cm con alzata di 22,5 cm, e il basamento del monumento riprendono il grigio della pietra nelle fotografie. Le quote e le collisioni restano invariate. Sulle tre finestre centrali le lunette hanno raggi chiari. La scritta «TEATRO COMUNALE A. RENDANO» usa la stessa tela delle altre insegne della città. Le pose `xv-monumento` e `xv-piazza` mostrano questi dettagli e l’insieme della piazza.

## Limiti

- Il terreno sale di circa 12 m verso il retro e scende di circa 0,2 m/m sulla piazza. Il portico è a quota unica con nove gradini, il retro della scena emerge poco dal pendio.
- Rosoni, capitelli, stemma, iscrizione e statue sono stilizzati.
- Lo stato dei colori segue le foto recenti (salmone e crema); non è stato verificato sul posto.
- I fianchi bassi e il retro della torre scenica sono ricostruiti soprattutto dall'ortofoto.
- Provato nel gioco (build di produzione, Chrome su MacBook Pro M1): modulo caricato, edifici sostituiti, test di volo e di tocco emulato superati. Nessuna prova su telefono.

Anteprime in `docs/places/rendano/`: `obliqua.jpg`, `alto.jpg`, `piazza.jpg`, `castello.jpg`.
