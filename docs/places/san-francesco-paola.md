# Chiesa di San Francesco di Paola e fabbricati annessi

Modulo in `src/places/san-francesco-paola/` (ingresso `src/places/san-francesco-paola.place.ts`): chiesa, campanile e case verso il fiume in `chiesa.ts`, convento in `model.ts`.

## Fonti

Foto usate come riferimento visivo (copie in `.cache/claude/san-francesco-paola/foto/`, nessuna inclusa nel modello).

| Fonte | Autore | Licenza | Uso |
|---|---|---|---|
| [Cosenza, centro storico](https://commons.wikimedia.org/wiki/File:Cosenza,_centro_storico.jpg) | Giorgio Grano | CC0 | campanile dal ponte, proporzioni |
| [Archivio di Stato di Cosenza](https://commons.wikimedia.org/wiki/File:Cosenza,_Calabria,_Italia_%F0%9F%87%AE%F0%9F%87%B9_-_Archivio_di_Stato_di_Cosenza.jpg) | Sharon Hahn Darlin | CC BY 2.0 | facciata attuale |
| [Centro storico Fiume Crati](https://commons.wikimedia.org/wiki/File:Centro_storico_Fiume_Crati_-_panoramio.jpg) | Salvatore Migliari | CC BY 3.0 | volumi, falde, altezze relative |
| [Archivio di Stato 01](https://commons.wikimedia.org/wiki/File:Archivio_di_Stato_(Cosenza)_01.jpg), [02](https://commons.wikimedia.org/wiki/File:Archivio_di_Stato_(Cosenza)_02.jpg) | Superchilum | CC BY-SA 4.0 | muro d'ingresso, SS. Salvatore |
| [Portale](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Francesco_di_Paola_(Cosenza)_05.jpg) | Superchilum, 2022 | CC BY-SA 4.0 | intagli e lunetta |
| [Fianco dal fiume](https://commons.wikimedia.org/wiki/File:Cosenza_-_Chiesa_di_San_Francesco_di_Paola.jpg) | Benjamin Smith, 2026 | CC BY-SA 4.0 | campanile, navata, cappella |
| [Facciata](https://commons.wikimedia.org/wiki/File:Cosenza,_san_francesco_di_paola,_esterno,_facciata_01.jpg) | Sailko, 2023 | CC BY-SA 4.0 | proporzioni dell’ingresso |
| Schede ICCD [chiesa](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14411791), [chiesa](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14412089), [convento](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14472187) | MiC, catalogo generale | non verificata | impianto, storia, foto d'epoca |
| Ortofoto AGEA 2012 (Geoportale Nazionale), EUBUCCO | vedi banco comune | | posizioni in pianta |

Per il [Santissimo Salvatore](#chiesa-del-santissimo-salvatore) si usano anche le foto del vicolo, del fronte e del portale.

## Pose e misure

[Cinque foto](../verifica-fronti/isolati/san-francesco-paola.json) sono misurate insieme: spigoli dalle sagome, soglia a 244,85 m dal terreno, gronda della navata a 262,5 m dal LiDAR. Scarti medi fra 1,4 e 5 px su 1.280.

| Foto | Posa | Verifica |
|---|---|---|
| `…archivio-di-stato…`, dalla strada (coppia `paola-facciata`) | incerta di 0,63 m | la gronda del Salvatore dista 0,53 m dal LiDAR, che lì si legge a ±0,5 m: appena oltre la soglia |
| `…cosenza-05`, portale | 0,21 m | nessun punto indipendente |
| `…di-paola-jpg` e `…cosenza-01`, dal fiume | 8 e 2 m lungo lo sguardo, da 100 e 210 m di distanza | gronda della navata entro 4 px in altezza |
| `…facciata-01-jpg` di Sailko | cade dentro la casa di fronte: la foto è raddrizzata e non ha una camera semplice | usata solo per leggere la facciata |

La facciata misura 13,4–13,5 m contro i 13,31 della sagoma. Le quattro quote annotate distano dal gioco al massimo 0,21 m. Prima la trabeazione dorica era 1 m più alta.

| Grandezza | Valore | Origine |
|---|---|---|
| Primo e secondo ordine, parapetto | trabeazioni a 252,02 e 262,64 m, sommità 265,8 m | foto |
| Portale | 2,60 × 4,75 m | foto frontale |
| Campanile | 5,2 × 6,3 m, cornici a 252,1 e 259,9 m, cella 262,2–267,2 m, cupola 268,9–271,4 m, croce a 275,2 m | sagoma e foto, cupola anche dal LiDAR |
| Navata | gronda 262,5 e 261,6 m, colmo 265 m, fino a Z −351,2 | LiDAR |
| Cappella, casa a gradoni, casa bassa, blocco nord | quote dalle foto, piante da LiDAR ed EUBUCCO | la casa bassa manca in EUBUCCO |
| Muro sul fiume e ciglio della strada | 242,5–244,1 m | LiDAR: la griglia del terreno a 5 m arrotonda il ciglio fino a 4 m |
| Sporgenze di cornici e lesene, retro, lato est | | stimati |

Le ante e l’affresco della lunetta sono la foto `chiesa-di-san-francesco-di-paola-cosenza-05` raddrizzata, solo su computer. [Ricetta](../../scripts/materiali/portali.mjs)

## Sostituzioni

`9ad9ec5d3f2445cb-1`, `-2`, `-3`. La `-0` e gli altri vicini restano al generatore. Rispetto a `-2` il fianco ovest è arretrato a x=80: la sagoma fino a x=77,6 cade sulla strada. Il cortile è circa 2 m più largo verso est rispetto al buco EUBUCCO, secondo l'ortofoto.

## Limiti

- Le vetrate, l’iscrizione della lapide e la statuetta nella nicchia del campanile sono generiche.
- Fronte est e finestre del convento restano indicativi. Il chiostro ha archi ciechi scuri.
- Mancano i lampioni in ferro battuto davanti alla chiesa e gli alberi sotto il muro.
- La striscia di strada lungo il muro ha un asfalto liscio, senza le crepe di quello accanto.
- Nessuna prova su telefono reale.

## Viste

`obliqua.jpg`, `alto.jpg`, `ponte-alarico.jpg` (come `city.jpg`), `crati.jpg` (avvicinamento da sud-ovest).

## Chiesa del Santissimo Salvatore

La chiesa chiude a est lo spazio davanti all’Archivio. Il [fronte](../../src/places/san-francesco-paola/salvatore.ts) è largo 8,8 m e guarda a ovest. Il corpo conserva il contorno del modello precedente, la gronda a 260 m e il colmo a 262,7 m. La piccola croce arriva a quota 263,18 m.

Le [foto 28–31, 40 e 41](../riferimenti/indice.md#arenella-e-spirito-santo_salvatore) su Wikimedia Commons coprono il periodo 2018–2022. La vista frontale di M&A e lo scorcio di Samuele1607 (CC BY-SA 4.0) distinguono la bifora dalle due finestre rettangolari più alte. I dettagli di Superchilum (CC BY-SA 4.0) e Asia (CC0) permettono di contare le scanalature degli stipiti e leggere i due intarsi sui battenti.

Dal confronto con la larghezza della facciata stimiamo la luce del portale a 2,22 m, l’imposta dell’arco a 3,22 m sopra il suolo e la larghezza della cornice della bifora a 2,62 m. Gli archivolti sporgono fra 24 e 36 cm. Sopra l’architrave corre una lunetta cieca. Il lastricato del sagrato arriva a tutta la soglia.

Restano stimate le campate sul fianco e la distribuzione delle chiazze d’intonaco. Le sculture e le iscrizioni sono semplificate. L’arco con le due campane nella foto 30 si trova in fondo al vicolo. La sua posizione in pianta resta da verificare.

![Santissimo Salvatore dal sagrato, prima e dopo](../volo/pilota-salvatore.jpg)

Dopo la build usa `npm run confronti -- salvatore-facciata salvatore-vicolo salvatore-portale`.
