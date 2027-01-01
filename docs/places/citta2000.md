# Città 2000 e la rotatoria

![Vista di gioco della rotatoria verso il sottopasso](../volo/citta-2000.jpg)

Il centro della rotatoria è a circa (−1.381, −2.259) m nel piano XZ, a 253,3 m sul mare. Il suolo non è piano, ma inclinato di circa 0,7 m, e dischi, bordi e aiuole lo seguono. La disposizione dei rami segue l’incrocio di via degli Stadi con via Edoardo Galli e via Enrico De Nicola.

La rampa del sottopasso segue il profilo misurato dal LiDAR lungo l’asse: la carreggiata scende di 9,3 m in 108 m, circa l’8,5%, da 253,0 a 243,8 m, e finisce nel portale sotto l’A2, con 5 m di luce libera. Il portale e i muri di contenimento accompagnano la discesa. Ai lati, le due strade rimangono alla quota del quartiere, cioè a quella del bordo della trincea.

A destra della rampa, per i primi 68 m, un muro di sostegno regge il terreno delle case, da 3,6 a 6,1 m sopra la strada laterale. Il terreno a maglia di 5 m spalmava il gradino sulla strada, che risultava ondulata. Ora strada e terrapieno seguono due profili letti dal LiDAR a 1 m ogni 12 m, in `src/westRoads.ts`. Finitura e copertina del muro sono indicative.

## Le fotografie di novembre 2024

- Le [riprese dall’alto di QuiCosenza del 16 novembre](https://quicosenza.it/news/in-settimana-apertura-della-rotatoria-di-via-degli-stadi-che-si-colleghera-a-san-vito-e-serra-spiga/) mostrano il diametro esterno di circa 21 m, la corona di masselli, i due bordi chiari, la ghiaia rosa e bianca e il lampione centrale. Il 16 novembre 2024 è la data di pubblicazione. Il campo EXIF `DateTime` dei file elaborati non basta a stabilire la data di scatto.
- Nella [vista verso la rampa](https://quicosenza.it/news/wp-content/uploads/2024/11/Rotatoria-di-Citta-2000-ok3.jpg) si distinguono lo spartitraffico, le auto in sosta a pettine, l’insegna G22, la siepe e il cancello sul lato opposto. Una [seconda angolazione](https://quicosenza.it/news/wp-content/uploads/2024/11/Rotatoria-di-Citta-2000-ok5.jpg) permette di confrontare le vetrine e il parcheggio.
- Il [servizio del 20 novembre](https://quicosenza.it/news/cosenza-domani-apertura-e-inaugurazione-della-nuova-rotonda-di-via-degli-stadi/) e la [foto dell’inaugurazione del 21 novembre](https://quicosenza.it/news/wp-content/uploads/2024/11/rotonda-citta-2000-01.jpg) documentano i triangoli di precedenza, i cordoli bianchi e rossi e le frecce azzurre su sostegni gialli. Al piano strada si vedono la tenda azzurra e i balconi con ringhiere e fioriere.

## Verifica del 27 dicembre 2026

L’ortofoto del 10 ottobre 2025 conferma l’anello, la corsia in trincea, le due strade laterali e la sosta a pettine davanti al fronte G22. In pianta si leggono le file di auto, mentre le strisce dei singoli stalli rimangono indistinte. Nel gioco la sosta segue i due tratti della siepe, con un varco fra le file, e la corona di masselli raccorda all’asfalto con il cordolo esterno smussato. [Ortofoto e riferimenti](../riferimenti/indice.md#citta-2000_rotatoria)

Le viste oblique del 2024 permettono di riprodurre le due tabelle sul portale della rampa e le vetrate divise da montanti, con una soglia bassa, sul fronte G22 verso la rotatoria. I colori della segnaletica sono leggibili; le destinazioni, le larghezze dei vetri e l’altezza della soglia restano da misurare da terra. Il programma del 17 novembre 2025 conferma la localizzazione della cappella Mollo presso G22. La fotografia mostra il fronte della cappella con l’edificio alle spalle. Per verificare l’intero fronte stradale dopo il 2024 serve ancora una vista continua dalla rotatoria verso il sottopasso. [Vista verso la rampa](https://quicosenza.it/news/wp-content/uploads/2024/11/Rotatoria-di-Citta-2000-ok3.jpg) · [Accesso al parcheggio](https://quicosenza.it/news/wp-content/uploads/2024/11/Rotatoria-di-Citta-2000-ok5.jpg) · [Programma del 17 novembre 2025](https://www.infosibari.it/attachments/article/6374/De%20Cardona%20Day%20Programma.pdf#page=2)

## Gli arredi della rotatoria

Ghiaia bianca e rosa, cordoli a lastre, ciuffi scuri e gialli, lampione a tre bracci e siepi seguono le due viste dall'alto del 16 novembre. Le foto sono state scattate dalla cima del condominio ovest: i cerchi dell'anello danno la posizione, ma con uno scarto di circa 7 px la posa della vista su G22 non basta per misurare. L'aiuola e la siepe alta accanto alla casa a nord hanno quindi circa 2 m di incertezza. `apertura-rotatoria` è riservata al controllo e non è stata usata.

## I condomini

Nel [primo tratto in salita](../volo/tre-fronti/README.md#città-2000) del condominio ovest, due foto del 2024 guidano le vetrine, le tende e le prime due file di balconi. I livelli superiori ripetono lo stesso ritmo per stima.

L’[indice per isolato](../riferimenti/indice.md#citta-2000) distingue le due viste dello spigolo del condominio ovest dai dettagli di G22. Per riconoscere gli altri tre edifici si può partire dai tetti nella vista zenitale del 2025. Per verificare finestre e balconi servono ancora riprese da terra lungo la rampa e nelle traverse a nord.

I modelli di [Città 2000](../../src/places/ovest/citta2000.place.ts) usano le stesse sagome EUBUCCO per le facciate e le collisioni, spostate di 1–2 m dove il tetto del LiDAR sta altrove. I tetti sono quelli misurati dal rilievo del 2009: a falde, con pendenze fra 11° e 33°, e non piani come nelle stime di partenza. Le pareti salgono fino alla linea di gronda e seguono i frontoni. Il numero di piani si ricava dalla gronda. Il ritmo delle finestre, le tapparelle e i balconi sono ricostruzioni indicative.

| ID EUBUCCO | Colmo sul suolo | Piani | Elementi riconoscibili |
|---|---:|---:|---|
| `d55791979e084427-0` | 25,7 m | 7 | Condominio a ovest, vetrine e tende azzurre |
| `43b8c3926c5849eb-0` | 27,6 m | 7 | Isolato a nord-est bianco e grigio, falde sulle ali e negozio G22 |
| `15b40722f63d4939-0` | 12,4 m | 3 | Corpo lineare con balconi e fasce marcapiano |
| `3a037557a04d4dbd-0` | 26,7 m | 7 | Isolato residenziale a più corpi |
| `42e5a7e5e7b64fcc-0` | 29,8 m | 8 | Blocco residenziale articolato |

Le stime precedenti, da 15,6 a 20,5 m, erano troppo basse di 4–12 m. Lo scarto medio dal LiDAR dei cinque modelli è 1,1 m.

La segnalazione `C3D-DE2D8446` mostrava una fessura nel tetto del condominio ovest, sopra il negozio in salita. I muri ora chiudono i dislivelli fra le 14 parti del tetto, da 60 a 80 cm nella vista segnalata. Sul cortile i balconi e il cornicione arretrano di circa 4 m sopra il corpo basso. Le quote delle falde e le collisioni restano quelle del rilievo.

[Via degli Stadi e dati della zona](via-stadi.md) · [Stadio, torri e Campo Scuola](marulla.md)
