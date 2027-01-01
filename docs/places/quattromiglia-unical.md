# Quattromiglia e Arcavacata

Da Villaggio Europa si prosegue verso via Marconi e la stazione di Castiglione Cosentino. A ovest si raggiungono Arcavacata e l’Università della Calabria, dal centro sportivo e dalle pensiline fino al Teatro Auditorium UniCal. Il nuovo perimetro di volo misura 7,48 km². Quattromiglia va da X −2550 a 100 m e da Z −7900 a −6700 m. Il campus e Arcavacata vanno da X −4700 a −2550 m e da Z −8900 a −6900 m. [Estensioni della mappa](https://github.com/CarloLucibello/Cosenza3d/issues/49)

[Da Villaggio Europa prima dell’estensione](../volo/quattromiglia-unical/raccordo-prima.jpg) · [La stessa vista dopo](../volo/quattromiglia-unical/raccordo-dopo.jpg) · [Quattromiglia](../volo/quattromiglia-unical/quattromiglia.jpg) · [Arcavacata](../volo/quattromiglia-unical/arcavacata.jpg) · [Campus UniCal](../volo/quattromiglia-unical/campus.jpg) · [A piedi sul Ponte Bucci](../volo/quattromiglia-unical/ponte.jpg)

## Fonti e misure

| Dato | Fonte |
|---|---|
| Terreno a 5 m, tetti e chiome | [LiDAR MASE](../rilievo.md), tavole dai voli del 2009, 2011 e 2014 |
| Sagome e altezze di riserva | [EUBUCCO v0.2](../edifici.md) |
| Strade, binari, verde e numeri dei Cubi | [OpenStreetMap](https://www.openstreetmap.org/#map=14/39.358/16.228), estratto del 1º gennaio 2027 |
| Disposizione e materiali del campus | [Censimento del Ministero della Cultura](https://censimentoarchitetturecontemporanee.cultura.gov.it/scheda-opera?id=446) e [piano UniCal](https://www.unical.it/media/medias/2024/PSCU_UNICAL_2023_rid.pdf#page=15) |

I Cubi hanno coperture piane e intonaco color terracotta. Da lontano si riconoscono le file di volumi e i tetti chiari. Le pareti trasversali sono trattate come superfici cieche, con una cornice sottile stimata in 16 cm. La tinta dell’intonaco è stimata dalle superfici in luce diffusa. Serramenti e aperture sui lati lunghi seguono le regole dei palazzi. [Panorama di Marco Linori, 2010](https://commons.wikimedia.org/wiki/File:Universit%C3%A0_della_Calabria_vista_dall%27alto.jpg) · [Ingresso di Fernando Santopaolo, 2017](https://commons.wikimedia.org/wiki/File:Ingresso_Ponte_Pietro_Bucci.jpg)

Il Ponte Pietro Bucci segue l’asse di OpenStreetMap e resta continuo ai cambi di pavimento. Nei tratti rialzati la quota di cammino e quella del modello provengono dallo stesso profilo LiDAR. Il passaggio largo 5 m segue la misura annotata su OpenStreetMap nei tratti più a sud. Nei tratti con grigliato in acciaio si vedono le fasce longitudinali e i giunti trasversali chiari. Il ritmo dei giunti e le dimensioni di travi, sostegni e parapetti sono stime dalle foto. Il modello rappresenta il piano superiore all’aperto e l’esterno dei Cubi. [Passerella di Omega94, 2013](https://commons.wikimedia.org/wiki/File:Unical-ponte.jpg) · [Piano dei percorsi UniCal](https://www.unical.it/media/medias/2024/PSCU_UNICAL_2023_rid.pdf#page=25)

A Quattromiglia il fabbricato della stazione e gli edifici di via Marconi seguono gli estratti geospaziali. Pensiline, ingressi e sottopassi della stazione richiedono un rilievo dedicato. [Stazione di Castiglione Cosentino](https://commons.wikimedia.org/wiki/Category:Castiglione_Cosentino_train_station) · [Quattromiglia](https://commons.wikimedia.org/wiki/Category:Quattromiglia)

## Rigenerazione

Dal worktree, prepara il parquet [EUBUCCO della Calabria](../edifici.md#rigenerazione). Il primo comando richiede al portale MASE le tavole per il nuovo foglio. Salta `--scarica-lidar` se le tavole sono già in `.cache/lidar/tavole`.

```sh
uv run --script scripts/quattromiglia-unical.py --scarica-lidar
uv run --script scripts/profili.py --estensioni
uv run --script scripts/suolo-classi.py --estensioni quattromiglia-unical
uv run --script scripts/ortofoto-telefono.py quattromiglia-unical
```

Il foglio di dettaglio va da X −4950 a 350 m e da Z −9200 a −6450 m. Nella sovrapposizione con Rende lo scarto assoluto medio sui nodi a 5 m è di 2,5 cm fra le nuove quote prima dell’arrotondamento e il foglio precedente. Il comando ammette `--tinitaly <dem.tif>` come riserva per le celle senza LiDAR. [Oltre il limite di volo](../dintorni.md)

Il confronto a 1 m con il rilievo dà uno scarto assoluto medio di 0,11 m sul terreno, 0,31 m sulle case di fonte LiDAR e 0,71 m sui ponti. Per le case misurate il 90º percentile è di 0,60 m. Le 200 parti dei Cubi mantengono le proprie schede quando si rigenerano le [altre 4.315 parti](realismo-estensioni.md). [Controllo delle quote](../rilievo.md#controllare-il-gioco-con-il-rilievo)

Con i 7,48 km² aggiunti, il file delle collisioni occupa 1,56 MB in gzip. Nel collaudo si apre in 107 ms. Il limite per le estensioni della mappa è di 2,2 MB. Il tempo di apertura deve restare sotto 400 ms nel collaudo locale e sotto 1 secondo sul runner GitHub, dove la misura avviene in parallelo agli altri test.
