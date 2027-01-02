# Le officine tra viale Giacomo Mancini e via Popilia

Il [modello](../../src/places/officine-mancini.place.ts) comprende i capannoni sul percorso pedonale del Parco del Benessere e i quattro lati del cortile retrostante. La fila di finestroni e la scala esterna appartengono allo stesso edificio. Nel cortile la vetrata colorata guarda a sud-est e la rimessa le gira accanto verso via Popilia.

## Fonti

| Contributo privato di gennaio 2027 | Scatti disponibili per la ricostruzione | Parti riconoscibili |
|---|---:|---|
| `C3D-71F8A555` | 9 | Lato parco, testata dei capannoni, muretto, vegetazione e palo della luce |
| `C3D-3EE0F3FE` | 18 | Vetrata con cinque telai colorati, rimessa in curva, scale metalliche, aperture e luci nel cortile |

Uno scatto della prima serie e due della seconda restano riservati alla verifica. I disegni sui muri sono approssimazioni dipinte nel gioco. Le foto restano private.

## Misure e stime

Le 28 parti conservano i contorni [EUBUCCO](../edifici.md), le falde e le quote ricavate dal [LiDAR](../rilievo.md). L’ortofoto AGEA del giugno 2024 aiuta a distinguere i tetti in tegole dalle coperture chiare e a delimitare lo sterrato. Le lunghezze nella seconda colonna seguono il contorno. Nella terza colonna le misure sono stime dalle proporzioni nelle foto notturne.

| Parte | Lunghezza | Stime |
|---|---:|---|
| Lato parco, `a7a43e1eb5c84b5f-1:18` | 47,06 m | Dodici campate a passo di 3,92 m. Finestre larghe 2,07 m con tamponamento in mattoni alto 1,25 m e profili metallici da 4 a 7 cm |
| Scala nel cortile, `a7a43e1eb5c84b5f-1:7` | 19,56 m | Due rampe larghe 1,32 m, ciascuna con dieci alzate da 18 cm. Il pianerottolo raggiunge la porta a 3,60 m dal suolo |
| Vetrata, `f0028e0c67944e99-0:1` | 16,92 m | Pannelli bassi alti 1,25 m, vetri alti 3,03 m e gronda sporgente circa 60 cm |
| Fianco della rimessa, `780f36f8e3614382-0:3` | 9,71 m | Vetrata a due file, pensilina profonda 1,06 m. Sulla curva una scala a rampa unica raggiunge la porta a 3,38 m |
| Fondo del cortile, `5f0433231ecd418c-0:3` | 39,64 m | Sette finestroni con griglie e pannelli inferiori, secondo il ritmo visibile a distanza |

Colori diurni, condizioni degli intonaci, intensità delle luci e posizione precisa degli arredi restano incerti. I tratti coperti dalla vegetazione o appena visibili nelle foto riprendono gli infissi vicini. Le due scale si possono salire a piedi fino alle porte. Il [controllo](../../tests/officine-mancini.test.mjs) confronta la quota dei gradini con la geometria visibile e verifica il passaggio attraverso il cortile.

## Secondo passaggio, 2 gennaio 2027

Il confronto muro per muro con le stesse foto ha corretto:

- **Testata verso il parco** (`C3D-71F8A555`, foto 5): intonaco grigio scrostato, finestra a nastro sopra una mensola di ferro e portone tamponato. Il disegno sul muro accanto è un volto con uno scudo, non un pesce (foto 3).
- **Fronte sul cortile** (`C3D-3EE0F3FE`, foto 2 e 3): tratto con piastrelle verdi e quadro, due finestre larghe con insegna, vetrata a blocchi di telai colorati su lamiera ondulata.
- **Suolo**: sterrato a chiazze nel cortile, marciapiede in ghiaia a vista con fascia di mattoni lungo il viale.

Il volto è un'interpretazione a tratto. Dietro i capannoni manca un corpo rosso salmone: da una sola direzione non se ne ricavano posizione e quota.
