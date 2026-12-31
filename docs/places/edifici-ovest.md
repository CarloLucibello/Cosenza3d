# Scuole, chiese e distributori della zona ovest

![San Giovanni Battista vista dalla fontana](../volo/ovest-battista-dopo.jpg)

Otto edifici fuori serie fra via Panebianco, Serra Spiga e Castrolibero. Volumi e tetti seguono il [LiDAR del 2009](../rilievo.md) dove l'edificio esisteva già. La vista aerea Esri del 2025 aiuta per le coperture, le foto per colori e prospetti. L'[indice fotografico](../riferimenti/indice.md#edifici-ovest) raccoglie le immagini, che non sono usate come texture.

| Edificio | Fonte dell'aspetto | Da verificare sul posto |
|---|---|---|
| [Istituto Valentini-Majorana](../../src/places/ovest/valentini-majorana.place.ts) | Fronte dell'ala ovest misurato sulla [posa](../verifica-fronti/isolati/valentini-majorana.json) della foto del Comune (1,2 px, ±0,66 m): sei campate con i cassoni in alto, fasce rosse a tre quote, due campate aperte su due piani, scala, torretta vetrata sospesa. Tetti e terrazze dal LiDAR | Prospetti nord, testate, ala est, fondo del pianterreno, prima riga dell'insegna |
| [Istituto Agrario Tommasi](../../src/places/ovest/istituto-agrario.place.ts) | Foto della scuola: convitto con iscrizione e bandiere, corpo grigio delle aule. Serre dalla vista aerea | Quale prospetto porta l'iscrizione, numero delle finestre |
| [Scuola primaria Scipione Valentini](../../src/places/ovest/scipione-valentini.place.ts) | Solo LiDAR e vista aerea: cinque padiglioni a due falde scure | Tutti i prospetti |
| [San Giuseppe](../../src/places/ovest/san-giuseppe.place.ts) | Facciata misurata sulla [posa](../verifica-fronti/isolati/san-giuseppe.json) della foto di Parola di Vita (1,3 px, ±0,19 m, focale supposta): lame bianche larghe 7,03 m, pilastri di mattoni a vista, vetrata, atrio, pannelli nervati. Per il resto il servizio di CAM Tele 3 del 2009 | Fianco nord, retro, disegno della vetrata |
| [San Giovanni Battista](../../src/places/ovest/san-giovanni-battista.place.ts) | Video da drone del 2025: falde piegate rosa e grigie, croce alta 32 m, capriate bianche | Pareti nord e ovest, controventi |
| [Esso](../../src/places/ovest/distributore-esso.place.ts), [IP](../../src/places/ovest/distributore-ip.place.ts) e [Tamoil](../../src/places/ovest/distributore-tamoil.place.ts) | Marchi da OpenStreetMap, pensiline da LiDAR e vista aerea. Per l'Esso c'è [una foto](../riferimenti/indice.md#quartieri-ovest) del 2015 | Colonnine, pilastri, insegne |

Fonti usate e non presenti nell'indice: il [servizio di CAM Tele 3](https://www.youtube.com/watch?v=osEUS2nnIwI) su San Giuseppe, caricato il 12 ottobre 2009, e la [visita del cardinale Parolin](https://www.cosenzachannel.it/notizie/cosenza-il-cardinale-parolin-visita-la-parrocchia-di-san-giovanni-battista-u82347wm) a San Giovanni Battista, giugno 2022, dove si vede il mattone da vicino.

Sotto le pensiline si cammina, ma il drone non passa: per il volo ogni ostacolo sospeso è pieno fino a terra. I capanni e il bar dell'IP non compaiono nel LiDAR, quindi la loro altezza è stimata.

## Palazzi, case e capannoni

Gli altri edifici della zona sono generati da [`src/palazzi.ts`](../../src/palazzi.ts) con le facciate disegnate in [`src/facciate.ts`](../../src/facciate.ts). La [scheda](../edifici.md#schede-degli-edifici) fornisce epoca, uso, piani e colori.

| Tipo | Regola | Aspetto |
|---|---|---|
| Palazzo | Abitazioni su più piani, secondo epoca e area | Mattone con balconi continui, intonaco pastello, fasce color terracotta o tapparelle. Al piano terra negozi, autorimesse o ingressi |
| Servizi e commercio | Uso pubblico, commerciale o altro | Avvolgibili o finestre a nastro, vetrine nei negozi |
| Capannone | Uso industriale o agricolo, oppure altro uso fino a due piani su più di 400 m² | Pannelli, finestre alte a nastro, portoni |
| Casa | Abitazioni basse o di piccola superficie | Finestre con persiane e pochi balconi |

Le [famiglie di facciate](facciate-per-epoca.md) approssimano l’aspetto dei palazzi. A ovest 2.491 coperture su 2.644 hanno un colore letto sull’ortofoto AGEA. Il colore aiuta a distinguere i coppi dalle lamiere. Anche i blocchi lontani usano la tinta della singola copertura.

I balconi sporgono fino a 1,25 m oltre la sagoma usata per le collisioni.

[Via degli Stadi e dati della zona](via-stadi.md) · [Città 2000](citta2000.md) · [Edifici](../edifici.md)
