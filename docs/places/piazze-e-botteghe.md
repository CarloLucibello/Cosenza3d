# Piazze e botteghe dalle foto ricevute

Le dodici serie arrivate dal sito mostrano i muri da strada, per lo più di sera. Le larghezze dei fronti vengono dalle sagome EUBUCCO, le gronde e i salti di quota dal LiDAR. Dalle foto abbiamo contato i piani, le aperture e gli aggetti. Tinte diurne, spessori, parti nascoste dalle tende e interni delle botteghe sono stime. Le immagini originali e i confronti con le foto restano privati.

## Dove guardare

| Luogo | Che cosa si vede | Misure e stime |
|---|---|---|
| Piazza Nicola Misasi | Due case sotto una falda, le balconate sovrapposte, il corpo basso color ocra e il portone oltre il vicolo | Il muro di 14,69 m è diviso a 6,65 m dal margine destro. Di fronte alla piazza, su 18,76 m, cinque campate con balconcini profondi circa 51 cm. |
| Piazza Francescantonio Nolè | Il risvolto della casa d’angolo, i portoni ad arco e le finestre a gruppi della casa bassa | Fronti di 13,11 e 22,76 m. Sul secondo le finestre sono larghe circa 94 cm. |
| Piazza Eugenio Cenisio | La chiesa in mattoni, la fascia scura che gira sui tre tratti della facciata, la porta a due battenti e il passaggio a lato dei gradini | Dal 2 gennaio 2027 la facciata è [curva](piazza-dei-bruzi.md#viale-trieste-municipio-e-piazza-cenisio-2-gennaio-2027). Scala stimata in 13 alzate da 15 cm. Il telaio laterale ha uno spessore stimato di 76 cm. |
| San Domenico e piazza dei Valdesi | Sul Busento la casa chiara davanti alla cupola, sulla piazza i balconi singoli e quelli continui del palazzo ocra | Il primo fronte misura 23,18 m. Sulla piazza le sporgenze stimate vanno da 54 cm a circa un metro. |
| Piazza San Giovanni Gerosolimitano e via Gaeta | Portale in pietra, finestra e campanile a vela a due luci. Di fronte, ingresso ad arco, bugnato, mensole e finestre del sottotetto | Il muro della chiesa è largo 11,16 m, quello del palazzo 17,63 m. La cornice sporge fino a 45 cm sul portale. |
| Via San Tommaso e piazzetta del Pesce | Quattro serrande, lampade a braccio, scala, terrazza e casa d’angolo con due balconi sovrapposti | Il muro misura circa 17 m e il fianco della casa 5,84 m. Il piano della terrazza è a circa 245,4 m sul mare. Le tinte e i motivi sulle serrande sono indicativi. |
| Corso Telesio e piazza Duomo | Insegna, vetrina e tenda a righe di OROfish, fioriere sul palazzo giallo e su Palazzo Campagna | La tenda è larga circa 1,56 m. Per i sette assi di Palazzo Campagna abbiamo conservato le larghezze misurate in precedenza e stimato uno sbalzo di 61 cm. |
| Corso Mazzini verso piazza dei Bruzi | Palazzo dell’Enel, casa con i balconi alle estremità e, di fronte, il portone con la balaustra di pietra | Due piani sopra le botteghe all’angolo con viale Trieste. La quota di gronda è rimasta la stessa. La balaustra è larga circa 4,5 m. |

In via Domenico Milelli la foto guarda lungo la strada e il palazzo resta al margine. Sul tratto di Corso Telesio vicino a via Gaeta lo scatto mostra un muro alto, mentre la sagoma proposta corrisponde a un corpo basso. Per entrambi i lati abbiamo conservato le facciate già presenti.

## Come ripetere il confronto

Le viste sono in [contributi-usati.json](../../public/data/contributi-usati.json). Dopo la build si possono catturare con `scripts/views.mjs`, per esempio con `node scripts/views.mjs .cache/piazze "cenisio=-169,235.6,-335,266,20" "scala=50.4,242.6,-89.7,218,10"`. Per vedere le lampade aggiungere `ORA=21:00` prima del comando. Le inquadrature sono stimate. I confronti pubblici mostrano soltanto il gioco.

In [prospetti.json](../../public/data/prospetti.json) ci sono 25 pareti. Cinque facciate più articolate usano il generatore dei palazzi in [prospetti.ts](../../src/places/fronti/prospetti.ts). Le due chiese sono in [chiese.ts](../../src/places/fronti/chiese.ts). I muri seguono le falde esistenti, con nuovi ingombri per gradini, passaggio coperto, campanile e croce.

In via San Tommaso la griglia del terreno a 5 m spalmava il dislivello sulle serrande. Le [quote locali](../../src/sanTommaso.ts) ricavate dal rilievo a 1 m tengono il suolo basso davanti al muro. Le [pedate](../../src/places/san-tommaso.place.ts) usano lo stesso contorno per la pietra e per l’appoggio dei piedi. La scala prende il posto dei gradini ricavati dalla pendenza della via.

| Luogo | Prima | Dopo |
|---|---|---|
| Via San Tommaso | [Pendio](../volo/piazze/terrazza-prima.jpg) | [Scala e terrazza](../volo/piazze/terrazza-dopo.jpg) |
| Piazzetta del Pesce | [Soglie coperte dal terreno](../volo/piazze/pesce-prima.jpg) | [Due ingressi e balconi d’angolo](../volo/piazze/pesce-dopo.jpg) |
| Piazza Cenisio | [Edificio generico](../volo/piazze/cenisio-prima.jpg) | [Chiesa in mattoni](../volo/piazze/cenisio-dopo.jpg) |
| Piazza Misasi | [Fronte unico](../volo/piazze/misasi-prima.jpg) | [Due case sotto la stessa falda](../volo/piazze/misasi-dopo.jpg) |
| Corso Telesio | [Serranda](../volo/piazze/telesio-prima.jpg) | [Vetrina e tenda](../volo/piazze/telesio-dopo.jpg) |
| Via Gravina | [Strada contro il muro](../volo/piazze/gravina-prima.jpg) | [Curva e marciapiede](../volo/piazze/gravina-dopo.jpg) |
| Città 2000 | [Balconi fuori sagoma](../volo/piazze/balconi-prima.jpg) | [Piani rientranti](../volo/piazze/balconi-dopo.jpg) |

## Due segnalazioni di chi gioca

In **via Gian Vincenzo Gravina** l’asse della strada tagliava lo spigolo di un palazzo. La correzione in [streets.py](../../scripts/streets.py) segue la curva tra quel muro e il pendio sull’ortofoto AGEA 2024 e sul modello del terreno. Sono stati ricalcolati marciapiedi e classi del suolo.

A **Città 2000** il perimetro del piano dei negozi proseguiva anche ai piani rientranti. Nel [fabbricato G22](../../src/places/ovest/citta2000.place.ts) i balconi ora seguono il bordo della parte di tetto che si trova sopra ogni piano. Sul lato sud le due terrazze sono a 257,42 e 271,38 m. Restano le coperture e le collisioni misurate in precedenza.
