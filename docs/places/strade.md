# Strade di Cosenza

I confronti mostrano le [pavimentazioni](../volo/strade-pavimentazioni.jpg) e gli [attraversamenti](../volo/strade-attraversamenti.jpg) prima e dopo, con la stessa camera e lo stesso sole. Le fotografie sono consultabili presso le fonti nell’[indice](../riferimenti/indice.md#strade). Le misure sotto sono stime per il modello.

## Che cosa si vede nelle foto

| Luogo | Riferimento e scelta per il gioco |
|---|---|
| Corso Umberto I | La vista su cui era fatto il tratto è uscita dal catalogo perché probabile schermata di un panorama stradale. La [foto del 2009](https://commons.wikimedia.org/wiki/File:Comune_Piazza_dei_Bruzi_-_panoramio.jpg) mostra i dissuasori di acciaio e i blocchi di pietra grigia lungo la piazza. Altezza di circa 90 cm, passo di 1,75 m e arretramento dei blocchi di 4,6 m restano stime, come la fascia di sosta in pietra scura. |
| Viale Mancini | La [foto del 2020](https://commons.wikimedia.org/wiki/File:Viale_Mancini_Cosenza_2020.jpg) mostra la pista rossa, due strisce bianche continue, il tratteggio centrale e i filari. La fascia rossa è larga 2,7 m. Sul lato pedonale ci sono lastre di cemento, sull’altro un bordo stretto. Il tracciato segue la [ciclopedonale nel parco](https://www.openstreetmap.org/way/120802304). |
| Viale Magna Grecia | Nelle immagini del [2023](https://cosenza.gazzettadelsud.it/articoli/cronaca/2023/12/06/cosenza-viale-magna-grecia-autodromo-in-tutte-le-ore-637badda-01d2-4509-9067-e0ed91f639fe/) e del [2024](https://cosenza.gazzettadelsud.it/articoli/cronaca/2024/10/08/cosenza-rischi-su-viale-magna-grecia-trasformato-in-un-autodromo-b7ec62ae-d0f4-42df-af79-9848cfbd9b9c/) si distinguono asfalto chiaro, segnaletica bianca, alberi giovani nello spartitraffico e lampioni alti. La posizione della foto è indicativa. Il tratteggio è esteso per analogia alle carreggiate separate, anche dove le indicazioni sul numero di corsie non concordano. |
| Via degli Stadi | La [foto del civico 140](https://cosenza.gazzettadelsud.it/articoli/cronaca/2022/04/28/cosenza-polizia-municipale-pronta-a-trasferirsi-in-via-degli-stadi-a5b04047-0ae5-4ea7-8740-d414d1604b47/) distingue il fondo scuro dalla sosta trasversale sul piazzale. I 19 passaggi lungo la via conservano i cartelli esistenti. |
| Viale della Repubblica e via XXIV Maggio | Il [dettaglio dell’incrocio](https://www.cosenzachannel.it/cronaca/cosenza-non-rispettano-la-segnaletica-e-si-scontrano-incidente-su-via-della-repubblica-s72mobqn) mostra sosta laterale e segnale di attraversamento. La [fresatura del 2024](https://www.corrieredellacalabria.it/2024/04/10/cosenza-pronta-la-rivoluzione-della-viabilita-su-via-misasi-da-lunedi-caos-e-disagi/) documenta la sezione tra gli edifici durante i lavori. La disposizione attuale degli stalli rimane da verificare. |

Per ripetere i confronti ravvicinati dopo la build usa `npm run confronti -- mancini-pista magna-spartitraffico stadi-civico-140`. In `.cache/confronti/README.md` ogni cattura è affiancata alla foto e alla sua fonte. Le inquadrature sono stimate. Le posizioni delle auto e dei singoli alberi, l’usura, i rappezzi e i tombini sono indicativi.

## Rete e attraversamenti

Il 27 dicembre 2026 Overpass ha restituito 523 nodi `highway=crossing`. Di questi, 456 riportano `crossing:markings=yes` o `zebra`. Lo [script dei marciapiedi](../../scripts/marciapiedi.py) mantiene i nodi che appartengono a una via carrabile disegnata e distano al massimo mezzo metro dall’asse semplificato. A un incrocio condiviso privilegia la strada più larga, poi il tratto più lungo.

| Estratto | Tratti nella rete | Tratti con materiale di dettaglio | Attraversamenti |
|---|---:|---:|---:|
| Centro | 933 | 719 | 177 |
| Collegamento | 594 | 477 | 53 |
| Ovest | 808 | 684 | 100 |
| Nord | 960 | 637 | 80 |
| Est | 70 | 57 | 3 |
| **Totale** | **3.365** | **2.574** | **413** |

I confini degli estratti differiscono dai limiti di volo. **394** passaggi ricadono nell’area esplorabile e **19** nella fascia di contesto. Per esempio, i sei passaggi nell’area est, fra via Casali e via Donato Bendicenti, appartengono all’estratto del centro. Le sovrapposizioni identiche tra centro e ovest vengono disegnate una volta sola.

In `marciapiedi.json`, `styles` segue l’ordine delle strade nei cinque file in tabella. Ogni coppia di `crossings` indica l’indice della strada a partire da zero e la distanza in metri lungo la polilinea. Per aggiornare entrambe le serie segui la procedura dei [marciapiedi](../marciapiedi.md#come-si-generano). L’estratto degli attraversamenti resta in `.cache/osm/attraversamenti-citta.json`.

La segnaletica segue il terreno, anche lungo le curve e sulle pendenze. Le bande pedonali misurano circa 50 cm per 3,1 m. La stessa posizione guida il ribasso del cordolo a 3 cm dove c’è un marciapiede e tiene i lampioni fuori dalle strisce. A distanza prevale il colore del terreno di sfondo. Il disegno di Corso Telesio, Corso Mazzini e delle piazze pedonali è nei rispettivi modelli.

## Ripetere le viste della PR

Le sei viste usano l’ottica del gioco alle 9 del 22 aprile. Per provare un’altra build anteponi `DIST=<cartella>` al comando.

```sh
node scripts/views.mjs .cache/strade/viste \
  bruzi=-262,239,-443,73,-13 bici=-306,234,-1398,350,-20 magna=-1981,247,-2565,240,-22 \
  cosmai=-900,230,-3289,345,-24 bendicenti=693,256,317,121,-23 stadi=-2050,246,-2245,249,-18
```
