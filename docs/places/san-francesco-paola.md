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
| Schede ICCD [chiesa](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14411791), [chiesa](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14412089), [convento](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14472187) | MiC, catalogo generale | non verificata | impianto, storia, foto d'epoca |
| Ortofoto AGEA 2012 (Geoportale Nazionale), EUBUCCO | vedi banco comune | | posizioni in pianta |

Non ho trovato una voce di Wikipedia italiana sulla chiesa né foto specifiche del SS. Salvatore oltre al portale visibile di taglio.

## Misure

| Grandezza | Valore | Origine |
|---|---|---|
| Campanile, pianta | 5,4 × 5,8 m, x 80–85,4, z −321,6…−315,8 | EUBUCCO `-3`, confermata dalla foto dal ponte |
| Campanile, croce | circa 29 m dalla base | stimata dalla foto d'epoca della facciata e dalla foto dal ponte |
| Facciata | 14 m, coronamento piano a circa 20 m | larghezza EUBUCCO, altezza stimata dalle proporzioni |
| Navata | gronda 16 m, colmo 19 m circa | stimata |
| Quote assolute | tutte alzate di 4,8 m (campanile, navata, ali e annessi) | LiDAR: scarto mediano 0,0 m, medio 1,7 m |
| Corpo nord, ali dell'Archivio, SS. Salvatore | gronde fra quota 254 e 258 m | stimate adattando una prospettiva alla foto panoramica (errore di pochi pixel sui punti noti) |
| Pianta degli annessi | | misurata su ortofoto ed EUBUCCO |

Il campanile coincide con la sagoma `-3`: la facciata guarda a sud, il campanile è al suo angolo ovest (schede ICCD e foto concordano). Gli 8,8 m di EUBUCCO sono errati.

## Sostituzioni

`9ad9ec5d3f2445cb-1`, `-2`, `-3`. La `-0` e gli altri vicini restano al generatore. Rispetto a `-2` il fianco ovest è arretrato a x=80: la sagoma fino a x=77,6 cade sulla strada. Il cortile è circa 2 m più largo verso est rispetto al buco EUBUCCO, secondo l'ortofoto.

## Limiti

- Dettagli scultorei (portali, capitelli, statua, scritta CHARITAS, affreschi) ridotti a volumi e nicchie.
- Forometria di ali, corpo nord e fianco ovest indicativa. Fronte est poco documentato.
- Chiostro a portici suggerito con archi ciechi scuri. La terrazza a nord degli annessi, fuori dalle sagome sostituite, non è modellata.
- Il sagrato è lasciato al terreno e alla strada del gioco. Ci sono solo pochi gradini sotto il campanile.
- La foto panoramica non ha dati di ripresa: la vista di confronto corrispondente è approssimata.
- Provato nel gioco (build di produzione, Chrome su MacBook Pro M1): modulo caricato, edifici sostituiti, test di volo e di tocco emulato superati. Nessuna prova su telefono.

## Viste

`obliqua.jpg`, `alto.jpg`, `ponte-alarico.jpg` (come `city.jpg`), `crati.jpg` (avvicinamento da sud-ovest).
