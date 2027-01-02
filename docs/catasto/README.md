# Edifici del gioco e Catasto

**La corrispondenza uno a uno è parziale.** Nell'area interna del gioco, 3.031 delle 7.389 sagome lette sulla mappa formano una coppia con una sola sagoma del gioco. Le altre possono rappresentare corpi ad altezze diverse, fabbricati contigui, costruzioni assenti da una delle fonti o differenze nel modo di disegnare la pianta.

[Registro completo dei casi](casi.csv) · [37 controlli sull'ortofoto](riscontri.csv) · [Come aprire la mappa locale](#ripetere-il-confronto)

La verifica riguarda le impronte sul piano orizzontale. Per altezze e volumi in metri cubi resta il [confronto con il LiDAR](../rilievo.md). Il [download vettoriale dell'Agenzia delle Entrate](https://agenziaentrate.gov.it/portale/download-massivo-cartografia-catastale) identifica le particelle. Le sagome dei fabbricati sono ricavate dall'immagine del [livello WMS](https://agenziaentrate.gov.it/portale/schede/fabbricatiterreni/consultazione-cartografia-catastale/servizio-consultazione-cartografia). Una coppia 1:1 indica una corrispondenza geometrica secondo le soglie sotto, senza identificare un'unità immobiliare o un subalterno.

## Risultati del 30 dicembre 2026

Il confronto usa la stessa cartografia prima delle [correzioni dei volumi](https://github.com/CarloLucibello/Cosenza3d/pull/176) e dopo, con il nuovo stradario. Le prime due colonne numeriche contano **gruppi**. Le ultime due contano le singole sagome che li compongono dopo le correzioni.

| Gioco rispetto alla mappa | Prima [00d0c6f](https://github.com/CarloLucibello/Cosenza3d/commit/00d0c6f0e4ecc9fdb0bc78573b1960955d49467d) | Dopo [fa2f342](https://github.com/CarloLucibello/Cosenza3d/commit/fa2f3429715d487c6cb472afde8705f4fd6e1eec) | Gioco | Mappa |
|---|---:|---:|---:|---:|
| 1:1 · coppia isolata | 3.007 | 3.031 | 3.031 | 3.031 |
| 1:N · possibile accorpamento | 526 | 528 | 528 | 1.405 |
| N:1 · possibile suddivisione | 1.212 | 1.220 | 3.527 | 1.220 |
| N:M · gruppo complesso | 179 | 179 | 451 | 507 |
| Vicini · abbinamento ipotetico | 39 | 39 | 39 | 39 |
| Solo sulla mappa | 1.225 | 1.187 | 0 | 1.187 |
| Solo nel gioco | 1.647 | 1.669 | 1.669 | 0 |
| **Totale interno** | **7.835** | **7.853** | **9.245** | **7.389** |

La superficie delle campiture interne coperta dal gioco passa dall'81,8% all'82,5%. Nel verso opposto, la superficie del gioco coperta dalla mappa passa dal 69,8% al 69,7%. Sono medie di `cop_mappa` e `cop_gioco` pesate con le rispettive aree. Le correzioni danno un riscontro a 38 sagome prima isolate sulla mappa. Crescono anche le sagome isolate nel gioco.

Nel registro ci sono altri 118 gruppi indicati con `bordo=1`. Almeno una sagoma esce da `city` o arriva a meno di 2 m dal limite. Includendoli si contano 9.386 sagome del gioco e 7.502 sulla mappa. Queste ultime ricadono per più della metà in 7.013 particelle distinte. In 348 particelle ci sono più campiture, fino a dieci. In ciascuna delle due serie ogni sagoma compare in un solo gruppo.

### Dove controllare sul posto

Le 1.187 sagome isolate sulla mappa comprendono 773 casi con copertura nulla. Nell'altro verso sono 1.096 su 1.669. Gli altri casi hanno qualche sovrapposizione debole. Il filtro di priorità porta a 263 casi sulla mappa e 526 nel gioco. Fra questi ultimi in 412 casi il LiDAR supera 2,2 m su almeno il 70% dell'impronta.

Delle 263 possibili assenze nel gioco, 37 superano lo stesso controllo LiDAR. Nelle [letture delle 37 ortofoto AGEA del 2024](riscontri.csv) si distingue un tetto in 11 casi, una porzione o raccordo in altri 11. Nove sono dubbi e sei mostrano soprattutto vegetazione o infrastrutture. Le voci `tetto` meritano un controllo per prime. Il LiDAR risale al 2009–2014 e può rilevare chiome e ponti. Edifici più recenti possono sfuggire a questa selezione.

| Caso | Osservazione |
|---|---|
| C07607 · via Monte Grappa | Tetto stretto visibile tra due corpi sulla particella `D086_001700.521`. Su 189 m² la copertura del gioco è l'1,8%. Il LiDAR supera la soglia su tutta la sagoma. |
| C02444 · via Alcide de Gasperi | Il capannone del gioco è visibile sull'ortofoto. Sulla particella `D086_000400.31` il livello fabbricati lascia scoperti tutti i suoi 2.569 m². |
| C05179 · strada provinciale 79 | Un'unica copertura del gioco attraversa due campiture su due particelle. L'intersezione occupa il 94,6% dell'unione. Verificare la continuità del tetto prima di dividere. |
| C00386 · via Monte Grappa | Due corpi del gioco seguono la stessa campitura sulla particella `D086_001700.245`. L'intersezione occupa il 94,1% dell'unione. Gli eventuali gradini di quota vanno conservati. |
| C01921 · via Metaponto | I centri distano 3,6 m. L'intersezione sull'unione passa dal 70,1% al 97,8% riallineando le sagome. Verificare anche la posizione degli edifici intorno. |
| C07799 · ponte Pietro Mancini | Il rilievo intercetta l'impalcato. Aggiungere una casa sulla base del solo dato d'altezza sarebbe fuorviante. |

![Via Monte Grappa, caso C00386. In blu i due corpi del gioco, in arancio l'unica sagoma sulla mappa.](../volo/catasto-monte-grappa.jpg)

## Come si leggono le misure

1. **Gioco.** [Lo script Node](../../scripts/catasto.mjs) usa i sei estratti dopo le sostituzioni di `addPlaces`, nello stesso ordine della scena vicina. Conserva i cortili e unisce solo le parti connesse della stessa `houseKey` (ID di base e gruppo di facciata). Per il Duomo, il Castello e i luoghi che sostituiscono case usa le collisioni alte almeno 2 m sul terreno medio ai vertici. Esclude i piani calpestabili e gli elementi sospesi larghi al massimo 1 m. Include le pensiline, come a Vaglio Lise. I 365 gruppi interni che comprendono un modello manuale hanno `modello=1`. L'ingombro di un modello può comprendere più edifici o strutture aperte.
2. **Mappa.** [La lettura delle fonti](../../scripts/catasto_fonti.py) unisce 30 immagini WMS da 1 km di lato prima di cercare le componenti connesse per lato, a 0,5 m per pixel. Usa i riempimenti con alfa almeno 140 e rosso almeno 130 per distinguere i bordi scuri anche tra fabbricati adiacenti. Il bordo sottrae superficie e linee sottili possono interrompersi. Rifacendo il confronto con rosso 100 e 180 si trovano rispettivamente 3.019 e 3.041 coppie 1:1 interne. Per limitare i frammenti, 157 sagome del gioco e 1.282 della mappa sotto 12 m² restano nel solo inventario.
3. **Particelle.** I GML di sette comuni con fabbricati nell'area provengono dall'archivio Calabria del 22 settembre 2026. Lo script legge l'intera provincia di Cosenza. Ogni sagoma riporta i codici `NATIONALCADASTRALREFERENCE` delle particelle che ne coprono almeno il 20%. Nel registro del gruppo compaiono i codici di entrambi i lati. I confini delle particelle non tagliano gli edifici.

Il [riferimento della città](../../dati/coordinate.json) determina il fuso e l'origine. Lo script proietta in questo fuso sia i GML in EPSG:6706 (latitudine, longitudine) sia i GeoJSON in EPSG:4326 (longitudine, latitudine). Per filtrare le particelle riporta i limiti del gioco in EPSG:6706. Al [WMS catastale](https://wms.cartografia.agenziaentrate.gov.it/inspire/wms/ows01.php?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetCapabilities) chiede il fuso ETRS89 corrispondente, approssimando ETRS89 e WGS84 alla scala del confronto. Per Cosenza usa EPSG:25833, per Torino EPSG:25832. La scelta dell'archivio regionale e provinciale resta specifica della città.
4. **Legami.** [Il confronto](../../scripts/catasto.py) collega due impronte se l'intersezione copre almeno il 40% della minore. Le componenti connesse di questi legami danno i gruppi. Fra le sagome rimaste isolate cerca anche coppie con centri entro 15 m e somiglianza dopo allineamento almeno 0,75. La scelta deve essere reciproca e superare di almeno 0,10 la seconda scelta da entrambi i lati. Queste proposte restano tra i `vicini`.
5. **Misure.** `cop_gioco` e `cop_mappa` misurano la frazione di ogni lato coperta dall'unione di tutte le sagome dell'altro, anche fuori dal gruppo. `iou` misura l'area dell'intersezione divisa per quella dell'unione **nel gruppo**. Le tre misure vanno da 0 a 1. `x,z` sono il centro dell'unione in metri locali. La via più vicina è un riferimento per la ricerca, senza valore di indirizzo.

### Spostamenti, angoli e forma

Per le coppie si misura il vettore dalla mappa al gioco (`dx_m` positivo a est, `dz_m` positivo a sud). `centrata` è la nuova IoU facendo coincidere i centri. `allineata` tiene anche il miglioramento ottenuto ruotando la sagoma secondo il lato lungo del rettangolo minimo. L'angolo `gradi` è positivo in senso orario. Resta vuoto se almeno uno dei rettangoli ha rapporto fra i lati inferiore a 1,2. Queste trasformazioni servono solo a misurare gli scarti.

Tra le 3.031 coppie 1:1 interne ci sono 1.445 coppie senza segnalazioni e i seguenti indizi.

| Indizio | Criterio | Coppie |
|---|---|---:|
| Traslazione | Almeno 3 m, IoU allineata almeno 0,65 e guadagno di almeno 0,12 rispetto all'originale | 403 |
| Rotazione | Almeno 10° in valore assoluto, IoU allineata almeno 0,65 e guadagno di almeno 0,10 rispetto alla centrata | 8 |
| Forma | IoU ancora sotto 0,65 dopo allineamento | 951 |
| Scarto | IoU iniziale sotto 0,60 senza gli altri indizi | 226 |

Due coppie segnalano sia traslazione sia rotazione. Nelle 892 coppie con IoU allineata almeno 0,80 la distanza mediana fra i centri è 1,58 m. Queste differenze possono dipendere anche dalla registrazione della mappa o da un abbinamento sbagliato.

Il filtro **Solo prioritari** seleziona 1.770 gruppi interni senza modelli manuali e con ogni sagoma di almeno 40 m². Per gli isolati richiede almeno 80 m² e copertura al massimo del 15%. Nei gruppi multipli richiede IoU almeno 0,75. Per le coppie include i vicini, le rotazioni, le traslazioni con IoU allineata almeno 0,80 e i residui di forma sotto 0,50. La priorità orienta l'ispezione e non autorizza correzioni automatiche.

## Ripetere il confronto

Servono Node.js 22.13 o successivo, uv e curl. I comandi vanno eseguiti dalla radice del progetto.

```sh
npm ci
uv run --script scripts/test_catasto.py
uv run --script scripts/catasto.py
```

I test sintetici funzionano senza scaricare dati geografici. Il confronto scarica una volta le immagini WMS e l'archivio regionale di circa 734 MB in `.cache/catasto/`. I nomi delle immagini includono il sistema di riferimento e le coordinate assolute del vertice nord-ovest. Le vecchie immagini con le sole coordinate locali vengono scaricate di nuovo al primo confronto. Per confrontare due versioni conservare la stessa cache. Con dati nuovi anche gli identificativi locali possono cambiare.

Aprire `.cache/catasto/rapporto/index.html` nel browser. Si può cercare per via, particella, ID o codice del caso e alternare i due strati. Quando sono presenti le tessere AGEA in `.cache/agea/`, la mappa le legge da lì. L'ortofoto è georiferita senza compensare localmente lo spostamento dei tetti. Per ripetere anche il controllo sulle altezze servono le [tavole LiDAR](../rilievo.md) in `.cache/lidar/tavole/`.

```sh
uv run --script scripts/catasto.py --lidar
uv run --script scripts/catasto.py --lidar --progetto /percorso/al/checkout-precedente --output .cache/catasto/prima
```

`--progetto` esegue il codice del checkout locale indicato, con le sue dipendenze installate. Usare un checkout fidato. Con `--rosso 100` o `--rosso 180` si ripetono le prove di sensibilità. Con `--fabbricati file.geojson` si può usare direttamente uno strato vettoriale completo di fabbricati al posto del WMS. Serve una FeatureCollection WGS84, longitudine prima della latitudine, con geometrie Polygon o MultiPolygon e `id` univoco su ogni Feature. Fuori dalla copertura del file le assenze non sarebbero interpretabili.

Nel gioco con il [registro degli edifici](../ontologia.md), la mappa permette anche di cercare il nome o l’ID di un edificio o di un complesso. Prova `E000003` per via Monte Grappa e `E000030` per l’ex clinica Santoro. Il pannello distingue le identità riconosciute nelle impronte da quelle note solo per il modello nel suo insieme. Gli ID persistenti restano validi anche se cambia la numerazione dei casi rispetto all’edizione pubblicata qui.

Il file locale `edifici.json` collega ciascuna impronta del gioco alle parti o al modello di origine, al caso, alle frazioni per particella e alle sovrapposizioni dirette. Quando l’impronta racchiude più edifici, le superfici misurate valgono per l’insieme. Per le revisioni precedenti al registro questo file contiene `null` e restano disponibili la mappa e i tre CSV.

- `casi.csv` è il registro completo, incluso il bordo. Le barre verticali separano sagome diverse. Gli spazi separano le parti di una stessa sagoma generica. I codici C e F sono locali al confronto. Il simbolo @ indica il nome di un modello.
- `sagome.csv` contiene ogni impronta e, per quelle confrontate, le frazioni per particella. Le sagome piccole hanno il caso vuoto.
- `legami.csv` elenca le coppie che superano la soglia di sovrapposizione e la superficie in comune. Serve a distinguere i legami diretti all'interno di un gruppo complesso.

Con `--lidar` la colonna `lidar` degli isolati interni misura la frazione di campioni validi a 1 m dove l'ultimo ritorno supera il terreno di oltre 2,2 m. Occorrono almeno cinque campioni validi e almeno l'80% di copertura. Il campo resta vuoto quando la misura manca. Il file `riscontri.csv` documenta la lettura visiva manuale di questa edizione.

## Fonti

Cartografia catastale © Agenzia delle Entrate, [WMS](https://agenziaentrate.gov.it/portale/schede/fabbricatiterreni/consultazione-cartografia-catastale/servizio-consultazione-cartografia) e [GML](https://agenziaentrate.gov.it/portale/download-massivo-cartografia-catastale), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Estrazione dei contorni, riproiezione, raggruppamento e misure del progetto. Ortofoto [© AGEA 2024](https://geoportale.agea.gov.it/) e [LiDAR MASE](../rilievo.md), CC BY 4.0. Sagome e vie da [EUBUCCO](https://docs.eubucco.com/latest/license/) e [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, con le integrazioni descritte nei [crediti dei dati](../../public/data/README.txt).
