# Chiesa e convento di San Francesco d'Assisi

Modulo `san-francesco-assisi`: chiesa a tre navate con facciata neoclassica, braccio a padiglione, abside con cupola a gradoni di coppi, campanile e convento intorno al chiostro. Ingresso `src/places/san-francesco-assisi.place.ts`, modello in `src/places/san-francesco-assisi/model.ts`, facciata in `facciata.ts`.

## Fonti

- OSM relazione 19271527 (membri scaricati da Overpass con `out geom`, ODbL): contorno esterno e cortile. Sagome EUBUCCO: posizioni in pianta. Terreno di gioco: quote.
- Per i volumi mi sono basato solo sulle foto: non ho letto voci o schede sulla chiesa.
- Foto da Wikimedia Commons, usate solo come riferimento (copie in `.cache`, non nel repository):

| File | Autore | Licenza |
| --- | --- | --- |
| [veduta da corso Vittorio Emanuele II, 02 San Francesco](https://commons.wikimedia.org/wiki/File:Cosenza,_veduta_da_corso_vittorio_emanuele_II,_02_san_francesco.jpg), [03](https://commons.wikimedia.org/wiki/File:Cosenza,_veduta_da_corso_vittorio_emanuele_II,_03.jpg) | Sailko | CC BY-SA 4.0 |
| [Tetto San Francesco d'Assisi](https://commons.wikimedia.org/wiki/File:Tetto_San_Francesco_d%27Assisi_-_panoramio.jpg) | Salvatore Migliari | CC BY 3.0 |
| [Chiesa di San Francesco d'Assisi (Cosenza) 01](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Francesco_d%27Assisi_(Cosenza)_01.jpg) | Superchilum | CC BY-SA 4.0 |
| [Cosenza20231](https://commons.wikimedia.org/wiki/File:Cosenza20231.jpg) | Pianopera | CC BY-SA 4.0 |
| [Facciata 01](https://commons.wikimedia.org/wiki/File:Cosenza,_san_francesco,_esterno,_facciata_01.jpg) | Sailko, 15 febbraio 2023 | CC BY-SA 4.0 |
| [Chiesa di San Francesco d'Assisi](https://commons.wikimedia.org/wiki/File:Chiesa_san_Francesco_d%27Assisi_-_Cosenza.jpg) | Lupo silano 1914, 25 novembre 2015 | CC BY-SA 4.0 |

## Misure

La facciata è **misurata** su due foto insieme (Benjamin Smith, 8 marzo 2026, e Sailko, 15 febbraio 2023): 4,2 e 6,5 px di scarto medio su 1280 con 15 punti, vertice del timpano a 294,45 m dal LiDAR. Il campo della prima foto resta incerto e con lui la sua posizione (± 2,8 m); quote e larghezze sul muro cambiano di meno di 0,2 m fra le soluzioni provate. L'altezza è però appesa a due soli punti, il colmo del LiDAR e il suolo sotto la prima lesena: tolto il secondo, il calcolo lo mette a 1,1 m dal suo posto. ([caso](../verifica-fronti/isolati/san-francesco-assisi.json)) Tutto il resto è **stimato** dalle foto, con un errore di 2–3 m.

- Sulle sagome: facciata larga 18,3 m, chiesa lunga 35 m, braccio nord-est di circa 13 × 15 m, campanile di 7,3 × 6,3 m.
- Facciata, in metri sopra 275: asse a v = 2,05, sulla navata; corpo alto largo 11,9 m; capitelli bassi a 6,4, cornice annerita a 8,1, base dell'ordine alto a 9,1, capitelli ionici a 14,9, punte del timpano a 16,9 e vertice a 19,45. Porta di 2,3 × 4,4 m, finestra di 1,46 × 2,96 m, nicchie larghe 1,04 m con statue alte 1,55 m. Navate laterali fino a v = −9,1 e 12,45, con copertina da 9,7 a 8 m. Prima l'asse era a v = 0, la porta larga 4,4 m e la cornice bassa mezzo metro più giù.
- Navata larga quanto il corpo alto, con gronda a 291 m e colmo a 293,7 m come nel LiDAR. Il braccio nord-est ha gronda a 15,8 m sopra il piano della facciata.
- Abside con raggio di 7,3 m, otto gradoni alti 0,95 m, lanterna con apertura ad arco e cappello a coppi. Campanile con cella a 19,5 m e cuspide a 27,4 m sopra il suo terreno. Il braccio nord-est ha un tetto a padiglione.
- Convento: gronda del lato nord-est a circa 11 m sul terreno del centro dell'ala (più alta verso il fiume), striscia accanto alla navata a 9,4 m sopra il piano della facciata, altre ali 5,5–8 m sopra il loro punto più alto. File di finestre ogni 3,4 m, la più alta ad arco sul fronte nord-est come nella foto dal fiume.
- Colori: facciata crema con fascia ocra, convento grigio-crema, coppi come le case ordinarie.
- Le profondità di cornici e nicchie sono stimate. Sul computer la trabeazione in arenaria e la cornice della finestra sono la foto di Smith stesa sul rilievo; le due statue sono modellate, lette sulla stessa foto.

## Sagome

`replace`: `73eb9917fa60403b-0` (sei parti), `-2` e `-3`. La `-2` (799 m²) è la chiesa, la `-3` (46 m²) è il campanile, la `-0:3` contiene l'abside e l'ala sud-ovest, la `-0:5` l'ala nord e nord-est, la `-0:6` la striscia accanto alla navata, la `-0:2` e la `-0:1` l'ala lunga verso ovest.

La `-0` esce dalla relazione OSM per circa 700 m² (30 % dei 2322 m²), verso ovest e nord-ovest: le parti `:1` e `:2` sono un'ala lunga 60 m lungo la strada, che ho modellato come parte del convento senza una foto che la mostri. La `73eb9917fa60403b-1` (217 m², a (−80, −85)) è fuori dalla relazione e non è sostituita.

Collisioni: 15 ingombri (facciata, navata, navate laterali, braccio, abside a 16 lati, campanile e le ali del convento), ciascuno con la propria quota.

## Limiti

- Quote del convento convenzionali: il terreno scende di circa 20 m verso il fiume e la sagoma non dice come l'edificio lo segue. La facciata nord-est ha più file di finestre sotto quella ad arco; nelle foto dal fiume sono nascoste da altre case.
- Il terreno di gioco scende di 2,6 m lungo la facciata, più che nel LiDAR: i basamenti di destra risultano alti. Mancano vasi, dissuasori, cartello e manifesto. L'interno del chiostro è solo un cortile con pareti lisce.
- Navate laterali, braccio e campanile sono letti da foto oblique: gli errori di quota possono arrivare a 2–3 m.
- Il campanile ha una cuspide a piramide semplice; nelle foto sembra più massiccio.
- Nessun albero. L'ala lunga verso ovest non è verificata.
- Provato con `npm run check:world` (7 prove superate, margine minimo del volo guidato 7,56 m a 39,6 s, 22,4 m fra 46 e 60 s; il punto più vicino del percorso ai due moduli dista circa 112 m dal centro) e `npm run check:flight` (desktop e touch emulato superati, Chromium su Linux). Nessuna prova su telefono.

## Anteprime

In `san-francesco-assisi/`: `da-sudovest.jpg` (come la foto 02 da corso Vittorio Emanuele II), `obliqua.jpg` (da nord-est, verso il fiume), `facciata.jpg` (da sud-est).
