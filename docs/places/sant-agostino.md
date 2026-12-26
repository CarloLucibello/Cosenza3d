# Chiesa e convento di Sant'Agostino, Museo dei Brettii e degli Enotri (`sant-agostino`)

Sorgente: `src/places/sant-agostino/` (ingresso `src/places/sant-agostino.place.ts`, modello in `model.ts`). 7 mesh, circa 2.000 triangoli. Le foto sono poche: la facciata è fedele, il resto è un modello semplice.

## Fonti

Foto solo come riferimento (copie in `.cache`, non versionate). Pagine: `https://commons.wikimedia.org/wiki/File:<nome>`.

| File su Wikimedia Commons | Autore | Licenza | Uso |
|---|---|---|---|
| `Museo Brettii Enotri - Complesso di Sant'Agostino, sede del museo dal 2009.jpg` | Museo dei Brettii e degli Enotri (voce Wikidata Q3867894) | CC0 | facciata, portale, campanile, ala del convento |
| `Complesso monumentale San'Agostino- Cosenza.jpg` | Lupo silano 1914 | CC BY-SA 4.0 | chiostro a due ordini di archi |

Scartata: `Sant'Agostino - panoramio.jpg`, che ritrae un'altra chiesa. Nessuna foto dall'alto o dell'abside.

Pianta: OpenStreetMap, way 259751324 (chiesa) e relazione 19255873 (museo, con il chiostro come buco interno), ODbL. Case a nord-ovest: sagome EUBUCCO v0.2 spostate di 3,2 m a est e 1,4 m a nord per farle combaciare con la chiesa OSM.

## Misure

Riferimento: asse della navata (azimut 65,1°), origine nell'angolo destro della facciata in (446,4; −14,9), quota 244,9 m. Il LiDAR ha spostato la chiesa di 3,8 m verso ovest e girata di 2,5° rispetto alla sagoma OSM.

| Grandezza | Valore | Origine |
|---|---|---|
| Navata | 25,2 × 12,3 m, facciata a ovest-sud-ovest | misurata (OSM) |
| Abside | poligonale, raggio circa 6,1 m | misurata (OSM) |
| Convento | anello di ali di 5–10 m attorno al chiostro di 13 × 10,7 m; ala occidentale che sporge di 4,7 m davanti alla facciata | misurata (OSM, relazione del museo) |
| Gronda e colmo della navata | 13,1 e 15,3 m | dal LiDAR, ±0,5 m (la foto della facciata dava 12,2 e 14,4) |
| Abside, gronda e cuspide | 8,6 e 11,6 m | stimate, ±2 m |
| Convento, gronda | 11,4 m (ala sulla facciata 12,4 m) | stimata, ±1,5 m |
| Campanile | 4,2 × 4,2 m, 11,4 m al cornicione | posizione dalla sagoma `-3`, altezza stimata |
| Case a nord-ovest | gronde a 6,6–7,8 m | stimate, una sola foto |

## Identificazione delle sagome

- `ccb03441614c4674-1`: convento e museo (anello attorno al chiostro).
- `ccb03441614c4674-2`: chiesa più le case addossate al fianco nord-ovest.
- `-3` e `-4`: due piccoli corpi dentro l'area della `-2`. La `-3` coincide con il campanile; la `-4` (circa 3 m²) è un annesso minimo, più a nord, coperto dalle case.
- `-0` è un altro edificio, più a nord-ovest, e resta al generatore.

`replace` contiene `-1`, `-2`, `-3` e `-4`. Il modello segue OSM (1.553 m² contro 1.492 sostituiti): restano scoperti circa 300 m² della sagoma sostituita, soprattutto la striscia occidentale della `-1` (EUBUCCO è 2–3 m più a ovest di OSM) e il lato nord delle case. Nessuna sovrapposizione con le case vicine.

## Limiti

- Dell'abside e dei fianchi della chiesa si conosce solo la sagoma OSM; tetti e finestre alte sono convenzionali.
- Le case a nord-ovest sono semplificate a tre blocchi con tetti a falde, solo il fronte sulla facciata ha finestre, ispirate alla foto.
- Portale e finestra della facciata sono semplificati; le tracce di decorazione ai lati sono due pannelli di pietra. Mancano lampione, targhe e striscione.
- Il chiostro ha due ordini di arcate con aperture scure fra i piedritti, senza portico in profondità e senza il pozzo.
- Le ali del convento hanno finestre regolari per ogni lato, non rilevate.
- Provato nel gioco (build di produzione, Chrome senza interfaccia su Linux): modulo caricato, sagome sostituite, `npm run check:world` e `npm run check:flight` superati. Nessuna prova su telefono.

Anteprime in `docs/places/sant-agostino/`: `facciata.jpg` (resa dal punto di vista della foto), `obliqua.jpg`, `alto.jpg`.
