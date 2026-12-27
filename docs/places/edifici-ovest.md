# Scuole, chiese e distributori della zona ovest

![San Giovanni Battista vista dalla fontana](../volo/ovest-battista-dopo.jpg)

Otto edifici fuori serie fra via Panebianco, Serra Spiga e Castrolibero. Volumi e tetti seguono il [LiDAR del 2009](../rilievo.md) dove l'edificio esisteva già. La vista aerea Esri del 2025 aiuta per le coperture, le foto per colori e prospetti. L'[indice fotografico](../riferimenti/indice.md#edifici-ovest) raccoglie le immagini, che non sono usate come texture.

| Edificio | Fonte dell'aspetto | Da verificare sul posto |
|---|---|---|
| [Istituto Valentini-Majorana](../../src/places/ovest/valentini-majorana.place.ts) | Foto del Comune di Castrolibero e della scuola: fasce rosse, pilastri in cemento, torretta vetrata, palestra con volta verde | Prospetti nord, testate, ala est, porte |
| [Istituto Agrario Tommasi](../../src/places/ovest/istituto-agrario.place.ts) | Foto della scuola: convitto con iscrizione e bandiere, corpo grigio delle aule. Serre dalla vista aerea | Quale prospetto porta l'iscrizione, numero delle finestre |
| [Scuola primaria Scipione Valentini](../../src/places/ovest/scipione-valentini.place.ts) | Solo LiDAR e vista aerea: cinque padiglioni a due falde scure | Tutti i prospetti |
| [San Giuseppe](../../src/places/ovest/san-giuseppe.place.ts) | Foto di Parola di Vita e servizio di CAM Tele 3 del 2009: lame bianche, pilastri in mattoni, pannelli nervati | Fianco nord, retro, disegno della vetrata |
| [San Giovanni Battista](../../src/places/ovest/san-giovanni-battista.place.ts) | Video da drone del 2025: falde piegate rosa e grigie, croce alta 32 m, capriate bianche | Pareti nord e ovest, controventi |
| [Esso](../../src/places/ovest/distributore-esso.place.ts), [IP](../../src/places/ovest/distributore-ip.place.ts) e [Tamoil](../../src/places/ovest/distributore-tamoil.place.ts) | Marchi da OpenStreetMap, pensiline da LiDAR e vista aerea. Per l'Esso c'è [una foto](../riferimenti/indice.md#quartieri-ovest) del 2015 | Colonnine, pilastri, insegne |

Fonti usate e non presenti nell'indice: il [servizio di CAM Tele 3](https://www.youtube.com/watch?v=osEUS2nnIwI) su San Giuseppe, caricato il 12 ottobre 2009, e la [visita del cardinale Parolin](https://www.cosenzachannel.it/notizie/cosenza-il-cardinale-parolin-visita-la-parrocchia-di-san-giovanni-battista-u82347wm) a San Giovanni Battista, giugno 2022, dove si vede il mattone da vicino.

Sotto le pensiline si cammina, ma il drone non passa: per il volo ogni ostacolo sospeso è pieno fino a terra. I capanni e il bar dell'IP non compaiono nel LiDAR, quindi la loro altezza è stimata.

## Palazzi, case e capannoni

Gli altri edifici della zona sono generati da [`src/palazzi.ts`](../../src/palazzi.ts) con le facciate disegnate in [`src/facciate.ts`](../../src/facciate.ts). Il tipo dipende dalle misure della sagoma:

| Tipo | Regola | Aspetto |
|---|---|---|
| Palazzo | Alto almeno 11 m e largo almeno 150 m² | Una di cinque famiglie: mattone con balconi continui, intonaco pastello, fasce color terracotta, finestre a nastro, grigio chiaro con tapparelle. Al piano terra negozi, autorimesse o ingressi |
| Capannone | Più basso di 8 m e oltre 400 m² | Pannelli, finestre alte a nastro, portoni |
| Casa | Tutto il resto | Finestre con persiane, pochi balconi, autorimesse |

Famiglia e colore di ogni edificio sono estratti a caso, sempre allo stesso modo: **nessun palazzo riproduce il suo prospetto reale**. La quota di tetti a tegole per fascia d'altezza (dal 25% oltre i 25 m all'80% fra 9 e 13 m) viene invece da un conteggio sulla vista aerea del 2025. Gli altri tetti hanno guaina o lamiera.

I balconi sporgono fino a 1,25 m oltre la sagoma usata per le collisioni.

[Via degli Stadi e dati della zona](via-stadi.md) · [Città 2000](citta2000.md) · [Edifici](../edifici.md)
