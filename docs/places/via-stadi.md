# Via degli Stadi, da Città 2000 al Campagnano

![Via degli Stadi verso il Marulla, con la Cittadella del Volontariato a destra e le torri a sinistra](../volo/via-degli-stadi.jpg)

Dalla mappa scegli **Città 2000 e via degli Stadi**. A est si parte dalla [rotatoria di Città 2000](citta2000.md). Seguendo la via verso ovest si passa sotto le due carreggiate dell’A2 e si raggiungono la Cittadella del Volontariato, le torri, lo [stadio San Vito-Gigi Marulla e il Campo Scuola](marulla.md). Per spostarsi tra questa zona e il centro storico si usa la mappa. Il limite di volo resta attivo intorno a ciascuna zona.

## Il civico 140

La [mappa del centro servizi per il volontariato di Cosenza](https://csvcosenza.it/contatti/cittadella-del-volontariato/) indica la Cittadella a 39,309745° N e 16,233604° E. Il punto cade sul prospetto meridionale del complesso EUBUCCO `31cc62d6124e4f94-0`, a nord della via. La posizione del civico sulla strada da sola lascia ambiguità fra i due lati.

| Riferimento fotografico | Elementi usati nel modello |
|---|---|
| [Gazzetta del Sud, 1 maggio 2021](https://cosenza.gazzettadelsud.it/foto/cronaca/2021/05/01/vax-day-a-cosenza-assembramenti-al-centro-vaccinale-di-via-degli-stadi-2a668055-d0d4-43f3-9870-bcc62f665a9b/) | La vista di scorcio mostra il corpo a due livelli, la finitura rosso mattone, le finestre alte e la pensilina grigia. |
| [Gazzetta del Sud, 28 aprile 2022](https://cosenza.gazzettadelsud.it/articoli/cronaca/2022/04/28/cosenza-polizia-municipale-pronta-a-trasferirsi-in-via-degli-stadi-a5b04047-0ae5-4ea7-8740-d414d1604b47/) | La foto frontale mostra il numero 140, tre ingressi con cancelli metallici, serrande chiare e fascia grigio-blu in sommità. |

La sagoma conserva i rientri delle ali sul retro. L’altezza di riferimento è la stima di 11,6 m del dato edifici. Le aperture laterali e le proporzioni della pensilina sono approssimate.

## Dati e riproducibilità

Nel sistema locale di Cosenza3d la zona ovest misura 2.280 × 1.140 m, da −3.120 a −840 m su X e da −2.760 a −1.620 m su Z. Il riquadro di terreno è più ampio per mantenere il contesto oltre il limite di volo. Il modello digitale del terreno è campionato ogni 5 m e raccordato alla valle lungo una fascia di 60 m. I piani di gioco dello stadio e del Campo Scuola e il centro della rotatoria sono livellati per evitare avvallamenti dovuti all’interpolazione.

Dopo aver preparato le sorgenti [TINITALY](../rilievo.md) ed [EUBUCCO](../edifici.md), esegui `uv run --script scripts/ovest.py`. I tre file `public/data/ovest.*` contengono quote, superfici e dati vettoriali. Nell’estratto del 26 dicembre 2026 ci sono 974 sagome di dettaglio, 6.546 edifici sullo sfondo e 808 tratti stradali. Il programma usa i tracciati OpenStreetMap per disegnare la viabilità e colloca in 3D i 19 attraversamenti rilevati lungo via degli Stadi. La cartografia [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) ha aiutato a controllare gli allineamenti. Le [attribuzioni dei dati](../../public/data/README.txt) indicano sorgenti e licenze.

Le fotografie di riferimento sono associate a pubblicazioni o lavori del 2021–2024. Dove manca una data di scatto verificabile è indicata quella della pubblicazione o del progetto. Le immagini restano presso le fonti e fuori dai dati del gioco. Le foto servono a scegliere forme e colori. Auto, vegetazione, gran parte dei prospetti e piccoli arredi sono generati proceduralmente. I ponti e l’imbocco della galleria sono semplificati. Il drone può sorvolarli, mentre il passaggio sotterraneo e lo spazio sotto gli impalcati sono chiusi al volo.
