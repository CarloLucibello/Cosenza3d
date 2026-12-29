# Chiesa e convento di Sant'Agostino, Museo dei Brettii e degli Enotri (`sant-agostino`)

Il [modello](../../src/places/sant-agostino/model.ts) ha 15 mesh e 2.902 triangoli prima dell’unione dei materiali. Le foto documentano soprattutto la facciata e il chiostro.

## Dal piazzale al portale

La [foto del museo del settembre 2023](../riferimenti/storico-agostino.json) mostra la scala che si allarga verso il basso, i due stipiti e le ghiere, il portone a doghe, il finestrone ad arco ribassato e l’ingresso del museo sulla destra. Rimangono stime le larghezze di 5,2 e 11,8 m agli estremi della scala, il rilievo della pietra e l’inclinazione della rampa laterale.

Lungo l’asse della navata, a 2,5, 3, 3,5 e 4 m dal muro, l’ultimo ritorno del LiDAR scende da 244,15 a 243,90, 243,66 e 243,41 m. Il modello approssima questo profilo con sette alzate da 20 cm fino a quota 244,71 m. Il ripiano superiore è profondo 1,36 m, le altre sei pedate 48 cm. Davanti alla scala, sei metri di lastricato raccordano il piede dei gradini al terreno che scende più rapidamente a sinistra.

[Confronto dalla piazza](../volo/scale-agostino-facciata.jpg) · [Prove sui tre percorsi a piedi](scale-terrazze.md)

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
- Le tracce di decorazione accanto al finestrone sono due pannelli di pietra. La campana è un rilievo sulla parete del campanile. Mancano il lampione a muro e lo striscione.
- Il chiostro ha due ordini di arcate con aperture scure fra i piedritti, senza portico in profondità e senza il pozzo.
- Le ali del convento hanno finestre regolari per ogni lato, non rilevate.
- Le prove di cammino usano le due versioni dei dati di gioco. Resta da provare il percorso su un telefono fisico.

La cartella `docs/places/sant-agostino/` conserva le anteprime della prima versione.
