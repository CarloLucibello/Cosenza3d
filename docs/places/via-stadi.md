# Via degli Stadi, da Città 2000 al Campagnano

![Via degli Stadi verso il Marulla, con la Cittadella del Volontariato a destra e le torri a sinistra](../volo/via-degli-stadi.jpg)

Da Piazza Bilotti si raggiunge Città 2000 volando verso nord-ovest. La mappa offre una partenza dalla [rotatoria di Città 2000](citta2000.md). Seguendo la via verso ovest si incontrano le due carreggiate dell’A2, la Cittadella del Volontariato, le torri, lo [stadio San Vito-Gigi Marulla e il Campo Scuola](marulla.md).

## Il civico 140

L’[indice di via degli Stadi](../riferimenti/indice.md#via-degli-stadi) affianca alle viste del civico 140 le foto dei portici e delle torri, con due viste dall’alto separate per controllare cortili e distanze dalla strada.

La [mappa del centro servizi per il volontariato di Cosenza](https://csvcosenza.it/contatti/cittadella-del-volontariato/) indica la Cittadella a 39,309745° N e 16,233604° E. Il punto cade sul prospetto meridionale del complesso EUBUCCO `31cc62d6124e4f94-0`, a nord della via. La posizione del civico sulla strada da sola lascia ambiguità fra i due lati.

| Riferimento fotografico | Elementi usati nel modello |
|---|---|
| [Gazzetta del Sud, 1 maggio 2021](https://cosenza.gazzettadelsud.it/foto/cronaca/2021/05/01/vax-day-a-cosenza-assembramenti-al-centro-vaccinale-di-via-degli-stadi-2a668055-d0d4-43f3-9870-bcc62f665a9b/) | La vista di scorcio mostra il corpo a due livelli, la finitura rosso mattone, le finestre alte e la pensilina grigia. |
| [Gazzetta del Sud, 28 aprile 2022](https://cosenza.gazzettadelsud.it/articoli/cronaca/2022/04/28/cosenza-polizia-municipale-pronta-a-trasferirsi-in-via-degli-stadi-a5b04047-0ae5-4ea7-8740-d414d1604b47/) | La foto frontale mostra il numero 140, tre ingressi con cancelli metallici, serrande chiare e fascia grigio-blu in sommità. |

La sagoma conserva i rientri delle ali sul retro. Il tetto è quello misurato dal LiDAR del 2009: è piano, a più livelli, e nella parte alta arriva a circa 11 m dal suolo, dove la stima del dato edifici dava 11,6 m per tutto il corpo. Le pareti seguono i livelli del tetto, mentre le aperture laterali e le proporzioni della pensilina sono approssimate.

## Dati e riproducibilità

Nel sistema locale di Cosenza3d la zona ovest misura 2.280 × 1.140 m, da −3.120 a −840 m su X e da −2.760 a −1.620 m su Z. Il riquadro di terreno è più ampio per mantenere il contesto oltre il limite di volo.

**Terreno.** Viene dal [LiDAR a 1 m](../rilievo.md) del Ministero dell’Ambiente, mediato su celle di 5 m e raccordato alla valle lungo una fascia di 60 m. Fuori da case e modelli lo scarto medio dal rilievo è 0,17 m (5,8 m con il vecchio rilievo TINITALY). I livellamenti a mano sono spariti. Restano tre interventi, in `relief()` di `scripts/ovest.py`:

- sotto lo stadio il suolo segue la superficie del rilievo, senza le due coperture, ma ribassata di 2 m sotto le file che il modello costruisce; il filtro del Ministero lascia fuori dal terreno nudo le gradinate, che sono cemento su riporto;
- il Campo Scuola poggia su una piattaforma piana a 235,1 m, che la media a 5 m arrotonderebbe sul bordo;
- il fosso delle fondamenta delle torri, profondo 4–6 m nel 2009, è colmato fino al livello della strada.

**Edifici.** Le case seguono i tetti misurati dal LiDAR: piani e falde per ogni parte, come nel centro. Delle 962 sagome di dettaglio, 91 non compaiono nel rilievo e sono scartate: alberi, parcheggi e piazzali. Le sagome sopra i 100 m² che non cadono su strade, campi o parcheggi restano come edifici costruiti dopo il volo, con l’altezza stimata dal dato edifici: sono 25 con quelle che il rilievo copre solo in parte, due delle quali accanto alle torri. I modelli (stadio, condomini, Cittadella, torri) restano interi e hanno i loro tetti misurati. Le sagome si dividono con lo stesso criterio del centro. Lo scarto medio delle case generate dal LiDAR è 0,79 m.

**Alberi.** Sono i massimi locali della chioma, cioè il primo ritorno meno il suolo, fuori da edifici, ponti e modelli: 13.414 contro i 20.879 casuali di prima. Entro 6 m da pista, campi da gioco e stadio i viali del 2009 sono tolti, perché la pista è del 2023. Il viale di via degli Stadi c’è davvero nel rilievo e non serve più disegnarlo a parte. La specie si ricava dalla forma della chioma e resta approssimata.

Per rigenerare i dati servono le tavole LiDAR e il parquet [EUBUCCO](../edifici.md#rigenerazione). Esegui `uv run --script scripts/ovest.py` e poi `uv run --script scripts/collegamento.py`, che legge `ovest.json`. I tre file `public/data/ovest.*` contengono quote, superfici e dati vettoriali. Nell’estratto del 26 dicembre 2026 ci sono 2.644 parti di dettaglio, 3.073 edifici sullo sfondo oltre il tile di collegamento e 808 tratti stradali. Il programma usa i tracciati OpenStreetMap per disegnare la viabilità e colloca in 3D i 19 attraversamenti rilevati lungo via degli Stadi. La cartografia [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) ha aiutato a controllare gli allineamenti. Le [attribuzioni dei dati](../../public/data/README.txt) indicano sorgenti e licenze.

Per confrontare il gioco con il rilievo:

```sh
node --experimental-strip-types scripts/heights.mjs ovest
uv run --script scripts/heights.py ovest
uv run --script scripts/heights.py ovest -2580,-2400,-2280,-2090 .cache/stadio.png
```

## Cosa è cambiato dopo il volo del 2009

Il LiDAR è del 2009. Dove la zona è cambiata prevale la situazione di oggi, documentata dalle foto.

- Le torri e i due edifici bassi accanto: nel 2009 il sito era un cantiere con la buca delle fondamenta.
- La rotatoria di Città 2000, aperta il 21 novembre 2024.
- La pista del Campo Scuola, rifatta nel 2023, e la copertura a botte.
- Le torri faro dello stadio e i lavori alla curva sud, che il modello non riproduce.
- Gli edifici che il rilievo non mostra, ma che hanno sagoma sopra i 100 m².

Le fotografie usate per la ricostruzione iniziale sono associate a pubblicazioni o lavori del 2021–2024. L’[indice fotografico](../riferimenti/indice.md) distingue la data di scatto da quella della pubblicazione o del progetto e segnala le date ignote. Le foto servono a scegliere forme e colori e restano fuori dai dati del gioco. Auto, gran parte dei prospetti e piccoli arredi sono generati proceduralmente. I ponti e l’imbocco della galleria sono semplificati. Il drone può sorvolarli, mentre il passaggio sotterraneo e lo spazio sotto gli impalcati sono chiusi al volo.
