# Andreotta, Castrolibero e Rende centro storico

Da via degli Stadi si entra ad Andreotta da via Puccini, poi via Provinciale e via Serra Micieli salgono al borgo di Castrolibero. Il percorso arriva a Piazza Pandosia, a via XX Settembre e alla Torre dell’Orologio. Lo svincolo della SS107 a Rende collega l’area già percorribile di Roges e Commenda al centro storico, anche seguendo via Pollino e la provinciale per Surdo. Il secondo foglio comprende Piazza degli Eroi, i vicoli e il Castello Normanno.

| Zona | Riquadro del terreno in metri `(x₀, z₀, x₁, z₁)` | Coordinate di riferimento `(x, z)` |
|---|---|---|
| Andreotta e Castrolibero | `(-6000, -2860, -2870, -1180)` | Andreotta `(-3522, -1938)`, Piazza Pandosia `(-5628, -2053)` |
| Rende centro storico | `(-7560, -5670, -2160, -3960)` | Piazza degli Eroi `(-6706.8, -4567.6)`, belvedere del Castello Normanno `(-6733, -4549.7)` |

La superficie navigabile cresce di circa 7,1 km². I bordi dei fogli continuano oltre il limite di volo per lasciare visibili pendii e case. Nei 140 m lungo il bordo esterno del foglio di Rende oltre `x = -6000` le quote passano dal rilievo ai triangoli già disegnati per i monti. Lo scarto ai 965 nodi del bordo è al massimo di 5 cm, dovuti alla codifica in decimetri. [Geometria dell’orizzonte](../orizzonte.md)

## Fonti e limiti

Il LiDAR MASE copre tutte le celle della griglia da 5 m. Le sagome vengono da EUBUCCO, strade, piazze e ponti dagli estratti OpenStreetMap del 1º gennaio 2027. Nei due fogli ci sono 3.740 parti di edificio, 3.661 con tetto misurato e 79 con altezza stimata. Dall’ortofoto AGEA 2024 vengono le classi del suolo e il colore di 3.488 coperture, comprese le prime 441 dei due borghi. Le facciate e le pietre delle strade sono stime. A Rende il castello, il Rosario e le case di [Piazza degli Eroi](rende-piazza.md) seguono anche le foto. [Fonti del rilievo](../rilievo.md) · [Lettura dei tetti](../edifici.md)

| Scarto medio assoluto dal LiDAR nell’area di volo | Castrolibero | Rende centro storico |
|---|---:|---:|
| Suolo fuori dagli edifici | 0,18 m | 0,16 m |
| Superficie delle case generate dal rilievo | 0,43 m | 0,44 m |

Le vedute aeree aiutano a controllare la forma del colle e le file di case di Rende. Le foto da terra mostrano il Castello Normanno e i prospetti delle chiese. [Panoramica di Fernando Santopaolo, 2022](https://commons.wikimedia.org/wiki/File:Panoramica_centro_storico_Rende.jpg) · [Volo di Air Drone Calabria, 2024](https://www.youtube.com/watch?v=dwTCCDBXuyE) · [Portale del centro storico](https://www.rendecentrostorico.it/chiese/)

A Castrolibero la guida del borgo documenta la successione di piazze e vicoli, dal Palazzotto alla Torre dell’Orologio. [Itinerario](https://www.laportacastrolibero.it/itinerari.aspx)

La prima selezione di 7.000 piante nel foglio di Castrolibero e 8.000 in quello di Rende tratteneva il 68% e il 74% della somma delle aree proiettate delle chiome misurate sui pendii confrontati. Le [chiome più piccole vicino alle case](realismo-estensioni.md) portano i due conteggi a 8.750 e 10.000. Lungo la strada a mezza costa di Rende il rilievo restituisce il pendio e la quota della carreggiata. Restano approssimati i muri di sostegno sottili, le soglie e le fasce del selciato.

Dal collegamento con via degli Stadi si vede il percorso che sale da Andreotta a Castrolibero. Le due catture del collegamento usano la stessa inquadratura. [Prima](../volo/borghi-ovest/raccordo-stadi-prima.jpg) · [Dopo](../volo/borghi-ovest/raccordo-stadi-dopo.jpg) · [Andreotta](../volo/borghi-ovest/andreotta.jpg) · [Castrolibero](../volo/borghi-ovest/castrolibero.jpg) · [Rende](../volo/borghi-ovest/rende.jpg)

## Rigenerazione

I comandi partono dalla radice del progetto e leggono il parquet della Calabria in `.cache/edifici/ITF6.parquet` e le tavole per l’ovest in `.cache/lidar/tavole/`.

```sh
uv run --script scripts/borghi-ovest.py
uv run --script scripts/profili.py --estensioni
uv run --script scripts/suolo-classi.py --estensioni castrolibero rende-borgo
uv run --script scripts/ortofoto-telefono.py castrolibero rende-borgo
```

Aggiungi `--scarica-lidar` al primo comando per chiedere al portale MASE le tavole che mancano. `--riserva` accetta il percorso di un ritaglio TINITALY georeferenziato quando la griglia contiene celle scoperte. Gli estratti OpenStreetMap vengono salvati in `.cache/osm/`.
