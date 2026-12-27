# Teatro Alfonso Rendano e monumenti di piazza XV Marzo (`rendano`)

Sorgente: `src/places/rendano/` (ingresso `src/places/rendano.place.ts`, modello in `model.ts`).

## Fonti

Le foto sono solo riferimenti visivi, scaricate in `.cache/claude/rendano/foto/`. Pagine: `https://commons.wikimedia.org/wiki/File:<nome>`.

| File su Wikimedia Commons | Autore | Licenza | Uso |
|---|---|---|---|
| `Cosenza - Teatro Comunale.jpg` | Benjamin Smith | CC BY-SA 4.0 | fronte, campate, colori, altezze |
| `Teatro Rendano Cosenza 01.jpg` … `05.jpg` | Superchilum | CC BY-SA 4.0 | fianchi del portico, tetti, sala, scena |
| `Cosenza, teatro alfonso rendano.jpg` | Sailko | CC BY-SA 4.0 | muri laterali sulla piazza, pendio |
| `Teatro Rendano visto dal Palazzo di Provincia.JPG` | Settimioma | CC BY-SA 3.0 | fronte |
| `Cosenza vista dal castello.jpg` | non verificato | CC BY-SA 3.0 | confronto dall'alto da sud-ovest |
| `Monumenti piazza Prefettura - panoramio.jpg` | Salvatore Migliari | CC BY 3.0 | monumento all'Italia, iscrizione |
| `Monumento alla Indipendenza e Unità d'Italia, Cosenza 01.jpg`, `Monumento a Telesio, Cosenza 01.jpg` | Superchilum | CC BY-SA 4.0 | monumenti |

Altro: ortofoto PCN 2012 ed EUBUCCO v0.2 (copie nel banco), [voce Wikipedia](https://it.wikipedia.org/wiki/Teatro_di_tradizione_Alfonso_Rendano) (portico, bugnato, ricostruzione riaperta nel 1967).

## Misure

| Grandezza | Valore | Origine |
|---|---|---|
| Azimut dell'asse, verso il fronte | 52° | misurata (spigoli EUBUCCO) |
| Fronte del portico | 21,2 m × 7 m di profondità | misurata (EUBUCCO, ortofoto) |
| Larghezza dell'avancorpo con le ali | 32,8 m | misurata |
| Lunghezza complessiva | 60,5 m | misurata |
| Arcate frontali | 3, luce 3,5 m, chiave 7,3 m; una per fianco | numero da foto, misure stimate |
| Finestre ad arco sul fronte | 3, fra coppie di lesene | da foto |
| Cornice principale / attico / stemma | circa 18,5 / 20,5 / 23 m sul portico | stimate da foto, allungate di 1,235 volte |
| Sala a ferro di cavallo | raggio 12,5 m, tetto a circa 19 m sul portico | pianta misurata, quota dal LiDAR (±0,5 m) |
| Torre scenica | 16,5 × 26 m, colmo a circa 27,5 m sul portico | pianta misurata, quota dal LiDAR (±0,5 m) |
| Quota del portico | 265,3 m | scelta dal terreno del gioco |
| Altezze | un solo fattore verticale di 1,235 su tutto il prospetto, arcate comprese (era 1,06): corpo anteriore 288,5 m, scena 292,7 m, sala 285,0 m; corridoi (282,8–283,6 m) e annesso (287,4 m) misurati a parte | LiDAR; scarto mediano 0,1 m, medio 1,1 m |
| Monumenti | circa 7–9 m dal piano della piazza | stimate |

## Identificazione dei monumenti

- `(280,7; 325,1)`, sull'asse del teatro: statua in bronzo seduta di Bernardino Telesio (foto).
- `(296,2; 348,2)`: monumento in marmo con la figura dell'Italia e la bandiera (categoria Commons «Monumento alla Indipendenza e Unità d'Italia»). L'iscrizione leggibile nella foto lo firma «Giuseppe Pacchioni di Bologna, della spedizione dei Bandiera superstite»: è quindi il monumento legato ai fratelli Bandiera. L'abbinamento del monumento alla seconda sagoma è dedotto dalla posizione nelle foto e dall'ortofoto.

## Sostituzioni

`ab7965ad4c674ad8-1` (teatro), `e4d789a1a0674007-0` e `1e56d489a69349ab-0` (basi dei monumenti). I vicini restano al generatore standard. I muri con balaustra ai lati del fronte non hanno un ID nel dataset.

## Limiti

- Il terreno sale di circa 12 m verso il retro e scende di circa 0,2 m/m sulla piazza. Il portico è a quota unica con nove gradini, il retro della scena emerge poco dal pendio.
- Rosoni, capitelli, stemma, iscrizione e statue sono stilizzati.
- Lo stato dei colori segue le foto recenti (salmone e crema); non è stato verificato sul posto.
- I fianchi bassi e il retro della torre scenica sono ricostruiti soprattutto dall'ortofoto.
- Provato nel gioco (build di produzione, Chrome su MacBook Pro M1): modulo caricato, edifici sostituiti, test di volo e di tocco emulato superati. Nessuna prova su telefono.

Anteprime in `docs/places/rendano/`: `obliqua.jpg`, `alto.jpg`, `piazza.jpg`, `castello.jpg`.
