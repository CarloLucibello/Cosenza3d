# Rilievo del terreno e delle superfici

## Fonti

**LiDAR del Ministero dell'Ambiente e della Sicurezza Energetica.** Il Piano Straordinario di Telerilevamento Ambientale copre tutta Cosenza con celle di circa 1 m. Le tavole derivano da voli del 18 marzo 2009, del 10 dicembre 2011 e del 13 agosto 2014. Per ogni tavola esistono tre prodotti:

| Nome in `scripts/lidar.py` | Contenuto | Uso nel gioco |
|---|---|---|
| `dtm` | Suolo nudo | Terreno, argini, livello dei fiumi |
| `first` | Primo ritorno: tetti e chiome | Alberi |
| `last` | Ultimo ritorno: tetti, con meno chiome | Case, monumenti, ponti |

**TINITALY 1.1 di INGV**, a 10 m, resta per i rilievi lontani, dove le tavole non arrivano.

**Quello che è cambiato dopo i voli non compare nel LiDAR**: per esempio Piazza Bilotti nella forma attuale e il Ponte di Calatrava. Lì valgono i modelli fatti dalle foto.

## Quanto è fedele

| Suolo fuori dagli edifici | Errore medio | 95° percentile |
|---|---:|---:|
| TINITALY, usato fino a dicembre 2026 | 5,05 m | 12,80 m |
| LiDAR ridotto alla griglia di gioco da 5 m | 0,17 m | 0,65 m |

Il confronto è con il `dtm` a 1 m nell'area centrale. Muretti e gradini più stretti di 5 m non si vedono nel terreno: li disegnano i modelli. Lungo le rive del centro la griglia è tre volte più fitta.

In Piazza Duomo il suolo viene da `src/duomo/rilievo.ts`, con un punto ogni metro, e si abbassa sotto scalinate e bordi modellati. `scripts/piazza.py` lo ricava dal `dtm`. [Piazza Duomo](places/piazza-duomo.md).

Sotto le case il laser tocca terra di rado e il `dtm` ha punte spurie. `scripts/terrain.py` ignora quelle celle e raccorda il suolo dalle strade intorno.

### Edifici, monumenti e ponti

![Prima a sinistra e dopo a destra. Dall'alto: la vista dal Ponte Alarico, il colle del Castello, il Castello, il centro storico](volo/lidar.jpg)

Confronto storico dello scarto medio fra la superficie del gioco e l'ultimo ritorno del LiDAR, in metri. "Prima" è la versione pubblicata il 26 dicembre 2026.

| | Prima | Dopo |
|---|---:|---:|
| Case generate, centro e Corso, con balconi | 6,76 | 0,88 |
| Case generate, zona ovest, senza balconi | 8,51 | 0,61 |
| Castello | 22,44 | 2,05 |
| Duomo | 5,22 | 1,09 |
| Rendano | 3,73 | 1,05 |
| Palazzo Arnone | 4,58 | 1,44 |
| San Francesco di Paola | 4,65 | 1,68 |
| Cappuccinelle | 6,36 | 1,13 |
| Palazzi di Corso Mazzini, quattro gruppi | 4,26–7,67 | 1,74–1,86 |
| Ponti del centro | 6,04 | 0,34 |

Lo scarto che resta viene soprattutto dai bordi dei tetti, che a 1 m sfumano, dagli alberi sopra i tetti e dalle parti cambiate dopo i voli. Nel Castello pesava l'ala est, che nel rilievo è senza tetto. Con il [modello rifatto sulle foto](castello.md#quanto-coincide) la media scende da 2,06 a 0,99 m.

Con le [schede degli edifici](edifici.md#schede-degli-edifici) lo scarto del centro e del Corso passa da 0,79 a 0,88 m rispetto a `099aa06`. Il confronto include i balconi aggiunti fuori sagoma. Togliendo dalle due scene i dettagli come nelle zone esterne, la media è 0,70 m in entrambe e il 90° percentile è 1,66 m. Le altre zone misurano 0,61 m a ovest, 0,72 m a nord e 0,39 m a est.

**Verifica con una foto.** La posizione da cui è stata scattata [Cosenza20231](https://commons.wikimedia.org/wiki/File:Cosenza20231.jpg) si ricava dal profilo del colle nel LiDAR, da cupola e campanile di San Domenico e dalla quota del Ponte Alarico. Il profilo coincide entro 11 pixel su un'immagine larga 1.512. Per rivedere il punto apri `?view=57.6,240.4,-412.4,209.7,-0.3&hud=0`.

## File e convenzioni

Sequenze di interi a 16 bit con segno, little endian, quote assolute in decimetri. Le righe vanno da nord a sud, le colonne da ovest a est. In coordinate locali `E = 608550 + x` e `N = 4349660 − z`, in WGS 84 / UTM 33N (EPSG:32633).

| File | Campioni | Passo | Origine |
|---|---:|---:|---|
| `terrain.bin` | 349 × 499 | 5 m | (−990, −1740) |
| `valley.bin` | 401 × 551 | 30 m | (−6000, −10500) |
| `ovest.bin` | 577 × 361 | 5 m | (−3420, −3120) |
| `collegamento.bin` | 835 × 775 | 5 m | (−3420, −3120) |
| `nord.bin` | 611 × 421 | 5 m | (−2300, −4660) |
| `est.bin` | 253 × 421 | 5 m | (420, −1380) |
| `rende.bin` | 611 × 601 | 5 m | (−2700, −7060) |

In `valley.bin` il LiDAR sfuma in TINITALY negli ultimi 300 m della sua copertura.

## Rigenerazione

```sh
uv run --script scripts/lidar.py
uv run --script scripts/terrain.py
```

Il primo comando chiede al portale le tavole che mancano in `.cache/lidar/tavole`. Il portale prepara ogni pacchetto in qualche minuto e lo script aspetta. Servono circa 1,2 GB. In alternativa scarica le tavole a mano dal [portale PST](https://sim.mase.gov.it/pst) e copia i `.tiff` in quella cartella. Per `terrain.py` occorre anche il [file degli edifici](edifici.md#rigenerazione). Usa poi `scripts/collegamento.py` per il rilievo continuo fra i quartieri, `scripts/nord.py` per la zona nord, `scripts/est.py` per la zona est e `scripts/rende.py` per Rende. Con `--valle` `terrain.py` rifà soltanto `valley.bin`.

## Controllare il gioco con il rilievo

```sh
node --experimental-strip-types scripts/heights.mjs
uv run --script scripts/heights.py
uv run --script scripts/heights.py .cache/lidar/gioco -20,-150,230,100 .cache/confronto.png
```

Il primo comando misura dall'alto la geometria del gioco. Il secondo stampa, per ogni luogo, lo scarto dal LiDAR. Il terzo disegna un riquadro (ovest, nord, est, sud) con rilievo, gioco e differenza. Usalo dopo ogni modifica a quote o volumi. Con `collegamento`, `ovest`, `nord`, `est` o `rende` i primi due comandi misurano la zona con quel nome.

La misura usa la vista ravvicinata. Includere anche i blocchi semplificati per la distanza copriva i tetti bassi. In tutte le zone le case con altezza stimata o da altra fonte sono ora misurate a parte. Prima il centro le comprendeva, quindi la nuova media del centro ha un campione diverso.

Dopo le [correzioni dei volumi](edifici.md#volumi-a-confronto), lo scarto medio assoluto di quota delle case generate con fonte `LiDAR` è 0,76 m nel centro e sul Corso, 0,61 m nella fascia intermedia, 0,62 m a ovest, 0,71 m a nord e 0,62 m a Rende. Il centro include i balconi. Nelle altre zone si escludono i dettagli.

### Volume per sagoma

Per conservare la misura di partenza, prima di cambiare i dati esegui ad esempio

```sh
node --experimental-strip-types scripts/heights.mjs .cache/prima-collegamento collegamento
```

Dopo la modifica ripeti la misura sulla stessa zona ed esporta il confronto in CSV.

```sh
node --experimental-strip-types scripts/heights.mjs collegamento
uv run --script scripts/heights.py collegamento
uv run --script scripts/volumi.py .cache/lidar/gioco-collegamento --prima .cache/prima-collegamento > .cache/volumi.csv
```

Senza `--prima` si misura la sola versione corrente. Per il centro ometti il nome della zona e usa `.cache/lidar/gioco`. Per traversa Luigi Pellegrini usa `nord`, che include anche la parte di `collegamento.json` disegnata in quel quartiere.

[`volumi.py`](../scripts/volumi.py) raggruppa le parti dello stesso ID e somma su celle da 1 m² le altezze positive fra falde e suolo del gioco, escludendo balconi, gronde e comignoli. Sul rilievo usa la differenza fra `last` e `dtm`. Con due versioni considera gli ID comuni sull’unione delle due impronte. Una cella liberata da un edificio vale zero nel gioco. Il confronto richiede un tetto ricavato dal LiDAR, una sagoma intera nel rettangolo di misura e la copertura del rilievo su tutte le celle.

Per verificare tagli, falde e cortili su esempi sintetici senza scaricare il rilievo, esegui `uv run --script scripts/test_volumi.py`.

## Licenze e attribuzione

- **LiDAR**: Ministero dell'Ambiente e della Sicurezza Energetica, Piano Straordinario di Telerilevamento. [GEOmedia](https://www.rivistageomedia.it/geodata/portale-pst-mase-aggiornamento-lidar-interferometria-2026) riporta la licenza CC BY 4.0, la stessa indicata nei metadati di altre regioni. Il servizio WMS della Calabria dichiara «nessuna condizione applicata». La scheda ufficiale della Calabria non era raggiungibile il 26 dicembre 2026 e resta da controllare.
- **TINITALY**: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), con questa attribuzione richiesta da INGV:

> Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023). TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1). Istituto Nazionale di Geofisica e Vulcanologia (INGV). https://doi.org/10.13127/tinitaly/1.1
