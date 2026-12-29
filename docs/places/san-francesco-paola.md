# Chiesa di San Francesco di Paola e fabbricati annessi

Modulo in `src/places/san-francesco-paola/` (ingresso `src/places/san-francesco-paola.place.ts`, modello in `model.ts`).

## Fonti

Foto usate come riferimento visivo (copie in `.cache/claude/san-francesco-paola/foto/`, nessuna inclusa nel modello).

| Fonte | Autore | Licenza | Uso |
|---|---|---|---|
| [Cosenza, centro storico](https://commons.wikimedia.org/wiki/File:Cosenza,_centro_storico.jpg) | Giorgio Grano | CC0 | campanile dal ponte, proporzioni |
| [Archivio di Stato di Cosenza](https://commons.wikimedia.org/wiki/File:Cosenza,_Calabria,_Italia_%F0%9F%87%AE%F0%9F%87%B9_-_Archivio_di_Stato_di_Cosenza.jpg) | Sharon Hahn Darlin | CC BY 2.0 | facciata attuale |
| [Centro storico Fiume Crati](https://commons.wikimedia.org/wiki/File:Centro_storico_Fiume_Crati_-_panoramio.jpg) | Salvatore Migliari | CC BY 3.0 | volumi, falde, altezze relative |
| [Archivio di Stato 01](https://commons.wikimedia.org/wiki/File:Archivio_di_Stato_(Cosenza)_01.jpg), [02](https://commons.wikimedia.org/wiki/File:Archivio_di_Stato_(Cosenza)_02.jpg) | Superchilum | CC BY-SA 4.0 | muro d'ingresso, SS. Salvatore |
| [Portale](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Francesco_di_Paola_(Cosenza)_05.jpg) | Superchilum, 2022 | CC BY-SA 4.0 | intagli e lunetta |
| [Facciata](https://commons.wikimedia.org/wiki/File:Cosenza,_san_francesco_di_paola,_esterno,_facciata_01.jpg) | Sailko, 2023 | CC BY-SA 4.0 | proporzioni dell’ingresso |
| Schede ICCD [chiesa](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14411791), [chiesa](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14412089), [convento](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14472187) | MiC, catalogo generale | non verificata | impianto, storia, foto d'epoca |
| Ortofoto AGEA 2012 (Geoportale Nazionale), EUBUCCO | vedi banco comune | | posizioni in pianta |

Per il [Santissimo Salvatore](#chiesa-del-santissimo-salvatore) si usano anche le foto del vicolo, del fronte e del portale.

## Misure

| Grandezza | Valore | Origine |
|---|---|---|
| Campanile, pianta | 5,4 × 5,8 m, x 80–85,4, z −321,6…−315,8 | EUBUCCO `-3`, confermata dalla foto dal ponte |
| Campanile, croce | circa 29 m dalla base | stimata dalla foto d'epoca della facciata e dalla foto dal ponte |
| Facciata | 14 m, coronamento piano a circa 20 m | larghezza EUBUCCO, altezza stimata dalle proporzioni |
| Navata | gronda 16 m, colmo 19 m circa | stimata |
| Quote assolute | tutte alzate di 4,8 m (campanile, navata, ali e annessi) | LiDAR: scarto mediano 0,0 m, medio 1,7 m |
| Corpo nord, ali dell'Archivio | gronde fra quota 254 e 258 m | stimate adattando una prospettiva alla foto panoramica (errore di pochi pixel sui punti noti) |
| Pianta degli annessi | | misurata su ortofoto ed EUBUCCO |
| Portale principale | luce modellata 2,5 m, cornice esterna 3,2 m, altezza porta 4,1 m | stima dalla foto frontale di Sailko |

Il campanile coincide con la sagoma `-3`: la facciata guarda a sud, il campanile è al suo angolo ovest (schede ICCD e foto concordano). Gli 8,8 m di EUBUCCO sono errati.

## Sostituzioni

`9ad9ec5d3f2445cb-1`, `-2`, `-3`. La `-0` e gli altri vicini restano al generatore. Rispetto a `-2` il fianco ovest è arretrato a x=80: la sagoma fino a x=77,6 cade sulla strada. Il cortile è circa 2 m più largo verso est rispetto al buco EUBUCCO, secondo l'ortofoto.

## Limiti

- Dettagli scultorei (portali, capitelli, statua, scritta CHARITAS, affreschi) ridotti a volumi e nicchie.
- La posa `paola-ante` mostra i pannelli delle due ante e i piccoli rosoni metallici. Il disegno della lunetta e gli intagli figurati sono ridotti a motivi geometrici.
- Forometria di ali, corpo nord e fianco ovest indicativa. Fronte est poco documentato.
- Chiostro a portici suggerito con archi ciechi scuri. La terrazza a nord degli annessi, fuori dalle sagome sostituite, non è modellata.
- Il sagrato è lasciato al terreno e alla strada del gioco. Ci sono solo pochi gradini sotto il campanile.
- La foto panoramica non ha dati di ripresa: la vista di confronto corrispondente è approssimata.
- Provato nel gioco (build di produzione, Chrome su MacBook Pro M1): modulo caricato, edifici sostituiti, test di volo e di tocco emulato superati. Nessuna prova su telefono.

## Viste

`obliqua.jpg`, `alto.jpg`, `ponte-alarico.jpg` (come `city.jpg`), `crati.jpg` (avvicinamento da sud-ovest).

## Chiesa del Santissimo Salvatore

La chiesa chiude a est lo spazio davanti all’Archivio. Il [fronte](../../src/places/san-francesco-paola/salvatore.ts) è largo 8,8 m e guarda a ovest. Il corpo conserva il contorno del modello precedente, la gronda a 260 m e il colmo a 262,7 m. La piccola croce arriva a quota 263,18 m.

Le [foto 28–31, 40 e 41](../riferimenti/indice.md#arenella-e-spirito-santo_salvatore) su Wikimedia Commons coprono il periodo 2018–2022. La vista frontale di M&A e lo scorcio di Samuele1607 (CC BY-SA 4.0) distinguono la bifora dalle due finestre rettangolari più alte. I dettagli di Superchilum (CC BY-SA 4.0) e Asia (CC0) permettono di contare le scanalature degli stipiti e leggere i due intarsi sui battenti.

Dal confronto con la larghezza della facciata stimiamo la luce del portale a 2,22 m, l’imposta dell’arco a 3,22 m sopra il suolo e la larghezza della cornice della bifora a 2,62 m. Gli archivolti sporgono fra 24 e 36 cm. Sopra l’architrave corre una lunetta cieca. Il lastricato del sagrato arriva a tutta la soglia.

Restano stimate le campate sul fianco e la distribuzione delle chiazze d’intonaco. Le sculture e le iscrizioni sono semplificate. L’arco con le due campane nella foto 30 si trova in fondo al vicolo. La sua posizione in pianta resta da verificare.

![Santissimo Salvatore dal sagrato, prima e dopo](../volo/pilota-salvatore.jpg)

Dopo la build usa `npm run confronti -- salvatore-facciata salvatore-vicolo salvatore-portale`.
