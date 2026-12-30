# Chiesa di Santa Teresa

Il modello sostituisce le parti EUBUCCO `e9560df3869547a5-0:*` e i corpi `-1` e `-2`: i due ultimi ID sono i volumi alti di circa 32 m che coincidono con le torri quadrate del prospetto. La facciata guarda la piazza verso est. Il modello mantiene le impronte delle singole parti LiDAR, con il settore centrale più basso, la grande vetrata sotto l’arco, tre portali e la scalinata larga. La facciata è un disegno a parte, con una sola linea d’asse, appoggiato alle sagome.

## Riferimenti e colori

- [Catalogo delle architetture contemporanee del Ministero della Cultura](https://censimentoarchitetturecontemporanee.cultura.gov.it/scheda-opera?id=2112) e [foto diurna del prospetto principale di M. R. Caniglia, 2017](https://censimentoarchitetturecontemporanee.cultura.gov.it/img/1/3/1/5/6/13156.jpg): descrivono e mostrano le due torri con aperture alte, il settore centrale più basso, la vetrata in onice, il travertino dei portali e il rivestimento in laterizio. La fotografia è registrata nell'[atlante F4](../riferimenti/indice.md#quartieri-centro_santa).
- [Veduta di Piazza Santa Teresa, 23 giugno 2015](https://commons.wikimedia.org/wiki/File:Piazza_Santa_Teresa_-_Cosenza.jpg): vista a colori diurna dell’intera chiesa e della piazza, pubblicata con licenza CC BY-SA 4.0.
- Foto 13 del catalogo del progetto, [qc-294639](../riferimenti/indice.md#quartieri-centro_santa): riferimento ravvicinato notturno per la vetrata, le porte e i gradini.

I colori si leggono sulla foto del 2017, con il sole di fronte come nella vista di gioco. Chiarezza, croma e tinta sono in OKLCh.

| Superficie | Foto del 2017 | Gioco prima | Gioco adesso |
|---|---|---|---|
| Laterizio | .64 · .077 · 64° | .72 · .123 · 65° | .65 · .083 · 61° |
| Pietra rosata del portale | .72 · .040 · 50° | assente, bianca | .74 · .048 · 55° |
| Scalinata al sole | .59 · .022 | non misurata | .57 · .027 |
| Pavimento della piazza, di controllo | .80 · .016 | .82 · .024 | .82 · .024 |

Il laterizio varia da una foto all’altra: nel 2015 è `#a27f5f`, nel 2006 `#a88b6d`. La pietra dei portali è rosata, non bianca, con cornici di porfido scuro. La foto 13 è notturna e serve soltanto per le forme.

## Misure e stime

La scala della foto viene dalla larghezza della facciata nel LiDAR, 26,8 m, che dà 21,1 px/m. Con la stessa scala le torri risultano alte 31,7 m, in accordo con la quota 280,1 m del rilievo.

- **Lette sulla foto:** corpo centrale largo 13 m, alto 22,2 m; arco grande di raggio 3,85 m, con il colmo a 16,25 m; vetrata a nove campi; cuspide con le spalle a 8,2 m e il vertice a 11,9 m; nove inserti di porfido; ingressi laterali larghi 3,6 m, con il colmo a 7,5 m; tre aperture per torre, larghe 1,24 m; fasce di laterizio da 25 cm chiuse da un corso rientrante.
- **Dal LiDAR:** quote, larghezza della facciata, dislivello di 2 m fra piazza e pianerottolo. Sulla foto si contano dodici alzate, che con questo dislivello sono alte 17 cm.
- **Stimati:** profondità dell’arco (1,5 m), delle torri e delle porte, rientro delle torri di 35 cm, pedata di 90 cm (segue la pendenza del rilievo), profondità del pianerottolo, altezza dello zoccolo e dei tre gradini davanti alle porte (45 cm).

La vetrata riprende i campi esagonali allungati e le tinte ambra, ruggine e oliva, non il disegno originale. Statua, stemmi e formelle delle porte sono semplificati. Nel modello precedente il portale era fuori asse di circa 2 m.

## Scala, collisioni e verifica

Le dodici parti selezionate hanno la facciata orientale tra circa `z = -1011` e `z = -972`. Pareti e tetti seguono le falde LiDAR delle sagome, raccordate ai giunti. La scalinata, larga 29,5 m, ha gradini orizzontali che emergono dal terreno per tutta la larghezza, due muretti ai lati e uno zoccolo chiaro interrotto davanti ai tre ingressi. Pedate, zoccolo e muretti hanno le collisioni delle forme visibili. Il test percorre in salita e in discesa le corsie dei tre portoni.

[Prima](../volo/santa-teresa/prima.jpg) e [dopo](../volo/santa-teresa/dopo.jpg), dalla camera della foto del 2017: `npm run ciclo -- santa-teresa`. Restano da rifare il disegno della vetrata, le figure delle porte e gli arredi della piazza (lampioni, vasi, panche).

La foto 14 del catalogo (`qc-279444`) riprende il lato alberato e gli edifici residenziali, senza mostrare la chiesa: per verificare alberi, panchine e allineamento delle quinte serve un’ulteriore vista dal lato opposto della piazza verso ovest, orientata circa a `270°`.
