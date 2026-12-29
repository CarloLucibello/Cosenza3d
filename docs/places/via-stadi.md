# Via degli Stadi, da Città 2000 al Campagnano

![Via degli Stadi verso il Marulla, con la Cittadella del Volontariato a destra e le torri a sinistra](../volo/via-degli-stadi.jpg)

Da Piazza Bilotti si raggiunge Città 2000 volando verso nord-ovest. La mappa offre una partenza dalla [rotatoria di Città 2000](citta2000.md). Seguendo la via verso ovest si incontrano le due carreggiate dell’A2, la Cittadella del Volontariato, le torri, lo [stadio San Vito-Gigi Marulla e il Campo Scuola](marulla.md). Scuole, chiese, distributori e il disegno dei palazzi hanno una [scheda propria](edifici-ovest.md).

## Il civico 140

L’[indice di via degli Stadi](../riferimenti/indice.md#via-degli-stadi) affianca alle viste del civico 140 due viste dall’alto delle torri. Le schermate Street View delle torri sono state rimosse; per i prospetti e il basamento manca una verifica fotografica a livello strada.

La [mappa del centro servizi per il volontariato di Cosenza](https://csvcosenza.it/contatti/cittadella-del-volontariato/) indica la Cittadella a 39,309745° N e 16,233604° E. Il punto cade sul prospetto meridionale del complesso EUBUCCO `31cc62d6124e4f94-0`, a nord della via. La posizione del civico sulla strada da sola lascia ambiguità fra i due lati.

| Riferimento fotografico | Elementi usati nel modello |
|---|---|
| [Gazzetta del Sud, 1 maggio 2021](https://cosenza.gazzettadelsud.it/foto/cronaca/2021/05/01/vax-day-a-cosenza-assembramenti-al-centro-vaccinale-di-via-degli-stadi-2a668055-d0d4-43f3-9870-bcc62f665a9b/) | La vista di scorcio mostra il corpo a due livelli, la finitura rosso mattone, le finestre alte e la pensilina grigia. |
| [Gazzetta del Sud, 28 aprile 2022](https://cosenza.gazzettadelsud.it/articoli/cronaca/2022/04/28/cosenza-polizia-municipale-pronta-a-trasferirsi-in-via-degli-stadi-a5b04047-0ae5-4ea7-8740-d414d1604b47/) | La foto frontale mostra il numero 140, tre ingressi con cancelli metallici, serrande chiare, due insegne e finestre al piano superiore. |
| [QuiCosenza, 28 gennaio 2022](https://quicosenza.it/news/440349-cosenza-individuate-le-strutture-per-lhub-vaccinale-pediatrico-il-118-e-la-misericordia/) | La vista dal cancello laterale documenta il muretto, la recinzione metallica e il varco verso la corte. |

La sagoma conserva i rientri delle ali sul retro. Il tetto è quello misurato dal LiDAR del 2009: è piano, a più livelli, e nella parte alta arriva a circa 11 m dal suolo, dove la stima del dato edifici dava 11,6 m per tutto il corpo. Le pareti e la fascia grigia seguono i livelli del tetto. Sul fronte meridionale, alto circa 7,3 m sul terreno, le cinque finestre stanno sopra la fascia delle due targhe; la pensilina copre i tre ingressi. I pilastri hanno collisioni proprie e il passaggio sotto la pensilina è percorribile a piedi.

Il muretto della recinzione nord è alto circa 0,66 m, con barre metalliche fino a 2,06 m e un varco di 4,8 m. Il tracciato è stimato dalla foto del cancello e dalle due ali riconoscibili nei settori B2 e C2 dell'[atlante](../riferimenti/atlante/README.md#b2). Il test della zona ovest verifica il passaggio attraverso il varco e le collisioni lungo la recinzione. Lo scarto medio delle quote della Cittadella rispetto al LiDAR è 0,21 m. Sul posto occorre rilevare la posizione e la larghezza del cancello, oltre alla profondità della pensilina e alle aperture laterali.

La [pagina contatti del CSV Cosenza](https://csvcosenza.it/contatti/cittadella-del-volontariato/) conferma il nome della sede. Nel 2024 il Comune ha approvato lo schema preliminare per la vendita dell’immobile all’ASP e nel 2026 il Consiglio ha approvato lo schema del contratto preliminare ([elenco delle delibere di Consiglio](https://www.buongiornocosenza.it/index.php/consiglio-comunale/consiglio-16-22/delibere-di-consiglio-2024), [aggiornamento del 2026](https://www.ildispaccio.it/calabria/cosenza/2026/12/16/cosenza-il-consiglio-comunale-approva-lo-schema-di-contratto-preliminare-di-compravendita-dellimmobile-di-via-degli-stadi-ceduto-dal-comune-allasp-via-libera-anche-al-regolamento-di-esercizio-de/)). Le due targhe sono rappresentate con superfici neutre in attesa di una fotografia che confermi le diciture attuali.

## Dati e riproducibilità

Nel sistema locale di Cosenza3d la zona ovest misura 2.280 × 1.140 m, da −3.120 a −840 m su X e da −2.760 a −1.620 m su Z. Il riquadro di terreno è più ampio per mantenere il contesto oltre il limite di volo.

**Terreno.** Viene dal [LiDAR a 1 m](../rilievo.md) del Ministero dell’Ambiente, mediato su celle di 5 m e raccordato alla valle lungo una fascia di 60 m. Fuori da case e modelli lo scarto medio dal rilievo è 0,17 m (5,8 m con il vecchio rilievo TINITALY). I livellamenti a mano sono spariti. Restano tre interventi, in `relief()` di `scripts/ovest.py`:

- sotto lo stadio il suolo segue la superficie del rilievo, senza le due coperture, ma ribassata di 2 m sotto le file che il modello costruisce; il filtro del Ministero lascia fuori dal terreno nudo le gradinate, che sono cemento su riporto;
- il Campo Scuola poggia su una piattaforma piana a 235,1 m, che la media a 5 m arrotonderebbe sul bordo;
- il fosso delle fondamenta delle torri, profondo 4–6 m nel 2009, è colmato fino al livello della strada.

**Edifici.** Le case seguono i tetti misurati dal LiDAR: piani e falde per ogni parte, come nel centro. Le sagome che il rilievo non mostra e che coprono meno di 100 m², o cadono su strade, campi e parcheggi, sono scartate: 88. Le altre restano come [edifici costruiti dopo il volo](#sagome-senza-lidar). I modelli (stadio, condomini, Cittadella, torri, scuole, chiese e distributori) restano interi e hanno i loro tetti misurati. Le sagome si dividono con lo stesso criterio del centro. Lo scarto medio delle case generate dal LiDAR è 0,61 m.

**Alberi.** Sono i massimi locali della chioma, cioè il primo ritorno meno il suolo, fuori da edifici, ponti e modelli: 13.425 contro i 20.879 casuali di prima. Entro 6 m da pista, campi da gioco e stadio i viali del 2009 sono tolti, perché la pista è del 2023. Il viale di via degli Stadi c’è davvero nel rilievo e non serve più disegnarlo a parte. La specie si ricava dalla forma della chioma e resta approssimata.

Per rigenerare i dati servono le tavole LiDAR e il parquet [EUBUCCO](../edifici.md#rigenerazione). Esegui `uv run --script scripts/ovest.py` e poi `uv run --script scripts/collegamento.py`, che legge `ovest.json`. I tre file `public/data/ovest.*` contengono quote, superfici e dati vettoriali. Nell’estratto del 26 dicembre 2026 ci sono 2.644 parti di dettaglio, 3.073 edifici sullo sfondo oltre il tile di collegamento e 808 tratti stradali. Il programma usa i tracciati OpenStreetMap per disegnare la viabilità e colloca in 3D i 19 attraversamenti rilevati lungo via degli Stadi. La cartografia [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) ha aiutato a controllare gli allineamenti. Le [attribuzioni dei dati](../../public/data/README.txt) indicano sorgenti e licenze.

Per confrontare il gioco con il rilievo:

```sh
node --experimental-strip-types scripts/heights.mjs ovest
uv run --script scripts/heights.py ovest
uv run --script scripts/heights.py ovest -2580,-2400,-2280,-2090 .cache/stadio.png
```

## Le nove sagome più lontane dal rilievo

Nella vista aerea del 2025 questi edifici sono gli stessi del 2009. Lo scarto veniva dalla sagoma spostata o disegnata male, oppure da un corpo basso fra due torri letto come un tetto unico. Nessuno è stato ricostruito. I valori sono scarti medi in metri sui soli volumi, senza balconi.

| ID EUBUCCO | Prima | Ora | Causa e correzione |
|---|---:|---:|---|
| `1ffa239e8bea4489-0` | 8,02 | 2,22 | Due torri unite da un corpo basso: due tagli insieme e sagoma spostata di 1,5 m |
| `07b8d124930b4e01-0` | 5,82 | 2,07 | Più torri su una piastra: due tagli insieme e sagoma spostata di 1 m |
| `87e0c8e6443f4994-0` | 4,46 | 0,97 | Sagoma sbagliata: contorno tracciato sul LiDAR |
| `5d0db7299cfb4d16-0` | 3,47 | 0,65 | Corpo basso fra due alti: due tagli insieme |
| `e65e26d0093d4d84-0` | 2,84 | 2,84 | La torre sporge di circa 5 m nel corpo basso, i tagli dritti non la seguono. **Non corretto** |
| `ff45948ef8dd418a-0` | 2,71 | 1,36 | Sagoma spostata di 1 e 2 m |
| `bfe2ee01e192450c-0` | 2,64 | 1,85 | Corpo basso fra due alti: due tagli insieme |
| `c6cbb1c626674a16-0` | 2,51 | 2,05 | Sagoma spostata di 1 m, resta lo scarto sui bordi |
| `2bd05eb912504bd2-0` | 2,20 | 1,73 | Sagoma spostata di 1 e 1 m |

In tutta la zona le sagome oltre 2 m passano da 18 a 11.

## Sagome senza LiDAR

Le sagome sopra i 100 m² che il rilievo non mostra sono state confrontate una per una con la vista aerea del 2025. Dieci non sono edifici: `211b6ededff146b9-0` è una platea abbandonata, le altre sono cortili, piazzali, alberi, un campo e una piscina. Sono in `exclude`.

Per gli edifici veri l’altezza è **stimata** dall’ombra, dalla facciata visibile e dall’inclinazione dell’immagine, con un errore di qualche metro per i più alti:

| ID EUBUCCO | Altezza | Forma |
|---|---:|---|
| `260ade81a72e496d-0` | 30 m | Circa 10 piani, tetto piano |
| `6a63005f23d34982-0` | 28 m | Torre a tre lobi, circa 9 piani |
| `d1d03a69740a41e1-0` | 6,5 m | Tetto piano |
| `5935c0cd990842bc-0` | 4,5 m | Tetto piano |
| `55f0c91cdd2b45d7-0` | 4,5 m | Tetto piano |
| `fd67f085f2024477-0` | 4,3 m | Tetto piano |
| `a4efe7d98c3d4095-0` | 3 m | Tetto piano |

`81b30bd5cf7a4402-0` è il supermercato ai piedi della quinta torre: un piano sotto una fascia grigia, con altezza di circa 5,6 m. È un modello stimato; basamento, campate commerciali, fascia grigia e aperture delle torri richiedono una verifica con foto ammesse a livello strada.

## Cosa è cambiato dopo il volo del 2009

Il LiDAR è del 2009. Dove la zona è cambiata prevale la situazione di oggi, documentata dalle foto.

- Le torri e i due edifici bassi accanto: nel 2009 il sito era un cantiere con la buca delle fondamenta.
- La rotatoria di Città 2000, aperta il 21 novembre 2024.
- La pista del Campo Scuola, rifatta nel 2023, e la copertura a botte.
- Le torri faro dello stadio e il cantiere della curva sud, ripreso nel gioco nella fase documentata nell’autunno 2026. [Scheda del Marulla](marulla.md#curva-sud-e-lavori-del-2026)
- Gli edifici che il rilievo non mostra, ma che hanno sagoma sopra i 100 m².

Le fotografie usate per la ricostruzione iniziale sono associate a pubblicazioni o lavori del 2021–2024. L’[indice fotografico](../riferimenti/indice.md) distingue la data di scatto da quella della pubblicazione o del progetto e segnala le date ignote. Le foto servono a scegliere forme e colori e restano fuori dai dati del gioco. Auto, gran parte dei prospetti e piccoli arredi sono generati proceduralmente. I ponti e l’imbocco della galleria sono semplificati. Il drone può sorvolarli, mentre il passaggio sotterraneo e lo spazio sotto gli impalcati sono chiusi al volo.

## Campo Scuola

Nel [catalogo del Marulla](../riferimenti/marulla.json), `campo-curva` e `campo-rettilineo` di Polytan documentano il rifacimento del 2023. Il 21 giugno è la data associata all’intervento. La vista da oltre la siepe mostra la pedana blu che attraversa il settore rosso e raggiunge la fascia interna della curva. L’ortofoto AGEA del giugno 2024 permette di situare la corda fra le due superfici, la striscia di rincorsa e i due materassini. La vista Esri del 10 ottobre 2025 e `campo-verso-sud`, pubblicata nel novembre 2026, danno il contesto dell’impianto.

La [pista](../../src/places/ovest/pista.ts) conserva due rettilinei da 84,4 m, raggio interno di 36,5 m e sei corsie da 1,22 m. Nel sistema locale con asse a 48° la corda cade a circa 68 m dal centro e la pedana larga 4 m è spostata di circa 4 m verso sud-est. Le righe di corsia di 9 cm, i materassini alti 52 cm, la siepe con rete e cordolo e la larghezza di 2,4 m del percorso esterno sono stime. Anche il profilo della copertura bianca sopra lo zoccolo verde è approssimato.

La piattaforma è a circa 235,10 m. L’anello e il settore colorato stanno 14 cm più in alto, il prato 11 cm. Il bordo in salita interpolato sulla griglia a 5 m affiorava nelle corsie. La correzione abbassa 12 vertici attorno all’anello. Lascia intatti quelli che superano la piattaforma di 10 cm o meno e conserva fino a mezzo metro di rialzo sulla fascia più esterna. Il percorso dietro la siepe segue la pendenza del terreno. Il gioco usa la stessa griglia per terreno e collisioni. [Verifica a piedi e viste di confronto](pista-banchine.md)
