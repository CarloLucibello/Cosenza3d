# Piscina, palazzetto e parco della zona nord

Tre luoghi pubblici fra Campagnano e via Popilia. Volumi e quote vengono dal [LiDAR del 2009](../rilievo.md), la disposizione dalla vista aerea Esri del 2025, colori e particolari dalle foto. L'[indice fotografico](../riferimenti/indice.md#zona-nord-sport) raccoglie le immagini, che non sono usate come texture.

| Luogo | Fonte dell'aspetto | Da verificare sul posto |
|---|---|---|
| [Piscina comunale](../../src/places/nord/piscina.place.ts) | Vasca di 25 per 50 m da OpenStreetMap con dieci corsie, tribuna, pensiline e arredi dalle foto del 2025 e di InPiscina. Tetto della vasca coperta e torre dei tuffi dal LiDAR | Fronti della vasca coperta, lato ovest sotto la tribuna, piattaforme dei tuffi |
| [Palazzetto dello sport PalaFerraro](../../src/places/nord/palazzetto.place.ts) | Profilo dal LiDAR. Diciotto campate, vetrate, costoloni, colori e canna fumaria dalle foto da ovest del 2009 e 2010 | Orientamento esatto dei costoloni, ingressi, lati sud, est e nord |
| [Agenzia delle Entrate](../../src/places/nord/agenzia-entrate.place.ts), dietro il palazzetto | Due ali di vetro azzurro, griglia bianca davanti ai vetri e torre ottagonale di mattoni rosa, misurate su due foto del 2009 | Pianterreno, fronti verso il cortile e a nord |
| [Parco Nicholas Green e sponde del Campagnano](../../src/places/nord/parco-green.place.ts) | Castello accessibile e giochi dalle foto del 2023, targa dell'8 aprile dalle foto del 2025, laghetti da OpenStreetMap e vista aerea, passerella in ferro dal drone del 2026 | Targa o monumento a Nicholas Green, posizione di giochi e panchine, acqua nei laghetti |

## Che cosa è misurato e che cosa è stimato

**Piscina.** Sono misurati la sagoma e le falde della vasca coperta, l'altezza della gradinata (da circa 2,5 a 7 m) e la posizione della torre dei tuffi. Il LiDAR vi arriva fino a circa 14 m, mentre il modello si ferma alla piattaforma più alta, a 10 m: le quote di 5, 7,5 e 10 m sono stimate, come le finestre della vasca coperta, le porte sotto la tribuna, lettini e ombrelloni. L'acqua è disegnata turchese come nelle foto, anche se nella vista aerea appare verde.

**Palazzetto.** Il tamburo è un poligono di 18 lati con raggio di circa 24 m, alto 13,5 m. Le foto mostrano solo il lato ovest: sugli altri lati il ritmo delle campate continua uguale. Pensiline, scala e rampa seguono la vista aerea, con altezze stimate. OpenStreetMap lo chiama "Palazzetto dello sport". La [Gazzetta del Sud](https://cosenza.gazzettadelsud.it/articoli/cronaca/2023/02/10/strutture-sportive-a-cosenza-la-mappa-tra-contratti-scaduti-e-debito-milionari-d520a742-0dfb-42ab-a63a-562589f013bb/) ricorda la dedica del 2001 a Domenico Ferraro.

**Conifere attorno al palazzetto.** Le foto del 2009 e 2010 mostrano un filare fitto di conifere a piramide fra il campo e il palazzetto, e le punte di altre sopra il tetto, verso l’Agenzia delle Entrate. Nel gioco sono tre filari di [`alberi-rilievi.json`](../../scripts/alberi-rilievi.json), che sostituiscono le chiome lette sull’[ortofoto AGEA 2024](../alberi.md#alberi-del-2024-scriptsalberipy--publicdataalberibin): a ovest 21 conifere alte 7,5–11 m e larghe 5 m, a est 12 alte 11–14 m e larghe 5,6 m. Specie, passo e dimensioni sono stimati dalle foto. A ovest le 21 piante seguono le sole chiome del 2024. Circa 6 m più a ovest altre 33, alte 7–11 m, rimettono il filare fitto delle foto sull’asse del LiDAR 2009-2014. È una scelta: nell’ortofoto del 2024 quel filare non c’è più. Si ferma al bordo nord del campetto che nell’ortofoto ne occupa il tratto a sud. A est l’ortofoto mostra ancora una fascia di chiome continue. A nord e a sud del piazzale le piante restano latifoglie: nelle foto non si riconoscono.

**Agenzia delle Entrate.** Le [pose](../verifica-fronti/isolati/palazzetto-nord.json) delle foto dal parcheggio (1,0 px) e dallo stadio (1,4 px) poggiano sui tetti del LiDAR e danno griglia (passo 4,30 m, piani di 3,42 m, cima a 215,27 m), torre e pianterreno sporgente. La posizione di scatto è incerta di 4–5 m, ma il colmo del palazzetto torna entro 0,2 m. Dopo il 2009 due palazzi hanno coperto il punto di scatto da ovest: la coppia usa una camera più avanti sullo stesso asse. Le macchine sul tetto hanno profondità stimata. Il volume conico che il LiDAR vede nel cortile non è modellato, e nemmeno la torre bianca e gialla a est, che resta un palazzo generico.

**Parco.** Alberi, viali e colore del suolo vengono dai dati comuni a tutta la zona. Nel Parco Nicholas Green la vista aerea non mostra laghetti: i due specchi d'acqua stanno a nord del Campagnano, nel Parco Robinson di Rende. Quello inferiore segue il contorno di OpenStreetMap, quello superiore è ricalcato sulla vista aerea. Il getto che si vede in una foto del 2002 non è modellato. Panchine, altalene e lampioni sono in posizione stimata.

Non abbiamo trovato foto della targa a Nicholas Green collocata nel 1994 all'ingresso, di cui parla [AdnKronos](http://www1.adnkronos.com/Archivio/AdnAgenzia/1994/10/06/Cronaca/NICHOLAS-SCOPERTA-TARGA-A-COSENZA_145500.php), quindi non è nel modello.

## Limiti nel gioco

Il ponticello sul laghetto inferiore si attraversa a piedi. La passerella ciclopedonale sul Campagnano si vede ma non si percorre: il piede attraversa i fiumi solo sui ponti della rete stradale. Sotto pensiline e passerella il drone non passa.

[Zona nord](zona-nord.md) · [Edifici](../edifici.md)
