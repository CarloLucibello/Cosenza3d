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

Il confronto è con il `dtm` a 1 m nell'area centrale. Muretti e gradini più stretti di 5 m non si vedono nel terreno: li disegnano i modelli.

Sotto le case il laser tocca terra di rado e il `dtm` ha punte spurie. `scripts/terrain.py` ignora quelle celle e raccorda il suolo dalle strade intorno.

## File e convenzioni

Sequenze di interi a 16 bit con segno, little endian, quote assolute in decimetri. Le righe vanno da nord a sud, le colonne da ovest a est. In coordinate locali `E = 608550 + x` e `N = 4349660 − z`, in WGS 84 / UTM 33N (EPSG:32633).

| File | Campioni | Passo | Origine |
|---|---:|---:|---|
| `terrain.bin` | 349 × 499 | 5 m | (−990, −1740) |
| `valley.bin` | 401 × 401 | 30 m | (−6000, −6000) |
| `ovest.bin` | 577 × 361 | 5 m | (−3420, −3120) |
| `collegamento.bin` | 835 × 775 | 5 m | (−3420, −3120) |

In `valley.bin` il LiDAR sfuma in TINITALY negli ultimi 300 m della sua copertura.

## Rigenerazione

```sh
uv run --script scripts/lidar.py
uv run --script scripts/terrain.py
```

Il primo comando chiede al portale le tavole che mancano in `.cache/lidar/tavole`. Il portale prepara ogni pacchetto in qualche minuto e lo script aspetta. Servono circa 750 MB. In alternativa scarica le tavole a mano dal [portale PST](https://sim.mase.gov.it/pst) e copia i `.tiff` in quella cartella. Per `terrain.py` occorre anche il [file degli edifici](edifici.md#rigenerazione). Usa poi `scripts/collegamento.py` per il rilievo continuo fra i quartieri.

## Controllare il gioco con il rilievo

```sh
node --experimental-strip-types scripts/heights.mjs
uv run --script scripts/heights.py
uv run --script scripts/heights.py .cache/lidar/gioco -20,-150,230,100 .cache/confronto.png
```

Il primo comando misura dall'alto la geometria del gioco. Il secondo stampa, per ogni luogo, lo scarto dal LiDAR. Il terzo disegna un riquadro (ovest, nord, est, sud) con rilievo, gioco e differenza. Usalo dopo ogni modifica a quote o volumi.

## Licenze e attribuzione

- **LiDAR**: Ministero dell'Ambiente e della Sicurezza Energetica, Piano Straordinario di Telerilevamento. [GEOmedia](https://www.rivistageomedia.it/geodata/portale-pst-mase-aggiornamento-lidar-interferometria-2026) riporta la licenza CC BY 4.0, la stessa indicata nei metadati di altre regioni. Il servizio WMS della Calabria dichiara «nessuna condizione applicata». La scheda ufficiale della Calabria non era raggiungibile il 26 dicembre 2026 e resta da controllare.
- **TINITALY**: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), con questa attribuzione richiesta da INGV:

> Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023). TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1). Istituto Nazionale di Geofisica e Vulcanologia (INGV). https://doi.org/10.13127/tinitaly/1.1
