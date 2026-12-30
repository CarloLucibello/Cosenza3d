# Quanta città possiamo già leggere dalle foto?

> I comandi e le pagine citati qui esistevano fino al [commit f2e91d0](https://github.com/CarloLucibello/Cosenza3d/tree/f2e91d0). Oggi c’è la [Regia](../regia.md).

[Guida alla pipeline](README.md) · Catalogo del [30 dicembre 2026](https://github.com/CarloLucibello/Cosenza3d/tree/362fd26c9fe1c6e7e7787fb3dd31e87a692cbecc/docs/riferimenti) · Solo riferimenti pubblici. Ogni prova usa un campione diverso. Nessuna misura entra nel gioco.

## 1. Copertura nominale

Delle 1.216 immagini, 124 sono le viste verticali dell’atlante. Delle altre 1.092, 351 sono marcate storiche e 203 hanno solo viste dall’alto o dettagli. Rimangono 538 immagini con almeno un tag `frontale` o `scorcio`. Escludendo sei foto riservate ai controlli per ID o impronta, **532** entrano nello studio. L’assenza del tag storico non garantisce che l'edificio sia ancora così.

| Che cosa sappiamo di queste 532 foto | Foto distinte |
|---|---:|
| Almeno un soggetto con punto preciso nel catalogo | 401 |
| Almeno un soggetto collegato a una sagoma | 151 |
| Punto di scatto documentato | 43 |
| Anche direzione dello scatto documentata | 17 |

Le categorie si sovrappongono. La posizione del soggetto e quella della fotocamera hanno usi diversi. I 310 soggetti comprendono anche piazze e monumenti. 123 hanno almeno due viste di lavoro, 39 di questi citano sagome. Solo **2 su 39** comprendono almeno un lato ammesso dal [filtro dei prospetti generici](../../scripts/serie/generici.mjs), anche contando quelli corti o in aderenza. Questo è un limite dell’associazione per etichetta. Resta da controllare quale lato si veda, quanto e con che precisione.

| [Griglia dell’atlante](../riferimenti/atlante/README.md) | Settori con soggetto localizzato | Foto distinte |
|---|---:|---:|
| A–H, rettangolo sud con centro storico, Corso e ovest | 34 / 56 | 332 |
| I–N, nord | 11 / 24 | 28 |
| O–P, est | 4 / 8 | 21 |
| Q–V, Rende | 5 / 36 | 20 |
| Totale | **54 / 124** | **401** |

G6, G7, H6 e H7 insieme raccolgono 180 delle 401. Una foto può contare in più settori. Una sola foto basta per conteggiare un settore, quindi questa tabella sovrastima la copertura utile per ricostruire intere strade. Le celle vuote possono contenere palazzi visibili sullo sfondo di altre foto.

## 2. Cosa possiamo recuperare cercando oltre le etichette?

[Campione fisso](campione.txt) di 213 foto su 532, scelte per disponibilità locale con SHA-256 corrispondente. È sbilanciato verso il centro. Su 22.578 coppie possibili, 245 condividono almeno un soggetto frontale o di scorcio. Per altre 264 la distanza minima fra due soggetti localizzati è al massimo 100 m. Ci sono 172 immagini in queste due classi e 41 senza compagni. Come controllo esplorativo prendiamo le prime 250 coppie con distanza minima nota oltre 1 km, ordinate per SHA-256 dei due ID ordinati e separati da uno spazio.

| Coppie | Provate | Primo allineamento | Punti distribuiti | Andata e ritorno |
|---|---:|---:|---:|---:|
| Stesso soggetto | 245 | 97 | 65 | 59 |
| Soggetti diversi e vicini | 264 | 41 | 17 | 11 |
| Soggetti diversi e lontani | 250 | 25 | 0 | 0 |
| Totale | 759 | 163 | 82 | **70** |

1. [Lettore delle serie](../../scripts/serie/allinea.py) con lato lungo massimo 1.200 px, ORB e SIFT, omografia stimata con RANSAC dal primo ID al secondo. Lo usiamo qui fuori dal suo caso abituale di scatti consecutivi.
2. Richiediamo errore mediano al massimo 2 px, spostamento relativo almeno 0,01, almeno 8 punti distinti arrotondati e presenza in almeno 4 celle su 9 sia all’origine sia dopo proiezione.
3. Stimiamo da zero l’omografia nell’altro verso. Chiediamo le stesse soglie di errore, spostamento, punti e celle d’origine anche nell’altro scatto. Applicando le due trasformazioni in sequenza ai punti di ciascuna origine lo scarto mediano di ritorno deve restare entro 3 px in entrambi i versi.

Le 59 coppie confermate con lo stesso soggetto riguardano 53 immagini distinte. Le 11 in più estendono l’insieme a **57 foto**. All’ispezione visiva hanno parti comuni al Duomo (7), al Castello (3) e al Rendano (1). Tutte e sette quelle del Duomo coinvolgono `cosenza-duomo-2`. Fra le sei eliminate al terzo passaggio c’erano una vetrina e un palazzo diversi, ma anche due viste simili della salita al Castello.

Abbiamo scelto i controlli dopo aver visto degli errori. Le coppie lontane sono un controllo imperfetto e le soglie vanno provate su altre strade. Un piano comune può essere un’insegna, la chiesa sullo sfondo o una superficie diversa da quella che interessa. Questi risultati non misurano precisione, profondità, scala né velocità di aggiornamento.

## 3. Che cosa mostrano le viste già disponibili?

Per 73 delle 532 foto abbiamo 76 viste: 7 con [posa misurata](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/docs/foto-citta/README.md#posa-misurata-o-indicativa), 69 con l’inquadratura usata per confrontare il gioco. Per ognuna cerchiamo gli edifici entro 60 m e 65° dall’asse, con lati esterni lunghi almeno 5 m e alti almeno 2 m. Ogni lato è diviso in 10 × 6 celle. Ne contiamo i centri che cadono nell’immagine, senza altri edifici né un’altra ala dello stesso edificio davanti in pianta, con 6 cm per pixel o meglio su entrambi gli assi. Alberi, ponteggi e tende non sono considerati.

La lettura delle serie cerca fra i cinque edifici meglio classificati per foto, la [scheda di strada](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/docs/foto-citta/README.md#scheda-di-strada) fra tutti.

| Almeno 12 celle su 60 | Foto | Coppie foto–lato | Lati distinti | In almeno due foto |
|---|---:|---:|---:|---:|
| Tutti i lati, primi cinque edifici | 45 | 95 | 77 | 16 |
| Tutti i lati, tutti gli edifici | 45 | 100 | 81 | 17 |
| Su sagome non indicate dai tag della foto, primi cinque | 21 | 39 | 33 | 6 |
| Su sagome non indicate dai tag della foto, tutti | 22 | 43 | 36 | 7 |
| Ammessi dal filtro generico, in entrambi i casi | 10 | 13 | 12 | **1** |

Una coppia foto–lato conta una volta anche con più viste. Con almeno 24 celle restano 64 lati, di cui 10 in almeno due foto. I generici sono 7 e **nessuno** ricorre in due foto. I lati sono quelli delle sagome, che non coincidono sempre con i prospetti architettonici.

### Quanto sbagliano le inquadrature del gioco?

Sulle sette foto con posa misurata possiamo confrontare le due fotocamere.

| Foto | Distanza fra le due | Muri: gioco · misura · comuni | Celle: gioco · misura · comuni |
|---|---:|---:|---:|
| San Gaetano, dalla scala | 16,6 m | 2 · 3 · 2 | 74 · 133 · 74 |
| San Gaetano, dalla piazza | 7,2 m | 4 · 4 · 4 | 161 · 141 · 106 |
| Palazzo Valdesi, dalla piazza | 21,3 m | 1 · 1 · 1 | 60 · 60 · 60 |
| Palazzo Valdesi, dal lungofiume | 22,1 m | 1 · 1 · 1 | 60 · 60 · 60 |
| Piazza Bilotti, da sud | 16,2 m | 2 · 3 · 2 | 54 · 161 · 54 |
| Torre di Piazza Kennedy | 0 | 2 · 4 · 2 | 30 · 149 · 24 |
| Clinica Santoro | 0 | 3 · 3 · 3 | 125 · 125 · 125 |
| **Totale** | | **15 · 19 · 15** | **564 · 829 · 503** |

**In queste foto il muro è sempre quello giusto, la parte visibile solo in tre su sette.** Le inquadrature del gioco indicano 15 muri, tutti presenti. Ne saltano quattro e trovano 503 delle 829 celle visibili. A Kennedy e alla Santoro la posa misurata parte dalla posizione del gioco, quindi lo zero non è una conferma. Sono esclusi i muri su cui le guide smentiscono la posa.

Lo spostamento si vede ancora meglio proiettando sul muro lo stesso dettaglio, come lo spigolo di una finestra, da due foto diverse.

| Muro | Dettagli | Distanza con le camere del gioco | Con le pose misurate |
|---|---:|---:|---:|
| San Gaetano, casa a sinistra | 11 | 10,9 m, fino a 14,2 | 5 cm, fino a 13 |
| San Gaetano, chiesa | 7 | 11,5 m, fino a 14,2 | 9 cm, fino a 18 |
| San Gaetano, casa a destra | 10 | 7,2 m, fino a 8,8 | 5 cm, fino a 9 |
| Palazzo Valdesi, metà sinistra | 8 | 5,5 m, fino a 7,3 | 2 cm, fino a 3 |
| Palazzo Valdesi, metà destra | 8 | 3,9 m, fino a 4,9 | 1 cm, fino a 2 |

Il primo valore è la mediana. Gli stessi dettagli sono serviti a calcolare le pose: provano che le due foto sono coerenti fra loro, non che la posa sia [giusta](#come-sono-state-misurate-le-quattro-pose). Un [test](../../tests/foto-pose.test.mjs) ripete il controllo sui tre muri senza guide nel manifesto.

### Due foto, tre muri a San Gaetano

| Muro della [scheda](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/docs/foto-citta/README.md#scheda-di-strada) | Dalla scala | Dalla piazza | In comune | Che cosa fare |
|---|---:|---:|---:|---|
| 05 · Casa a sinistra, prospetto generico, `fcc7662e4a8c46dd-0:1` lato 2 | 31 | 22 | **22** | Misurare la parte destra. Riprendere i primi 10,4 m da sinistra |
| 06 · Chiesa, modello dedicato, `fcc7662e4a8c46dd-2:3` lato 1 | 60 | 19 | **19** | Correggere le quote del modello, come si vede sotto |
| 07 · Casa a destra, modello dedicato, `fcc7662e4a8c46dd-2:5` lato 0 | 42 | 60 | **42** | Controllare finiture e aperture attuali |

Con le inquadrature del gioco le celle comuni risultano 3 sulla casa a sinistra e 58 sulla chiesa. Il consiglio si rovescia: la casa sembra da rifotografare e la chiesa già pronta. Entrambi gli scatti sono del 2022, [prima dei lavori](../places/fronti-storici.md#san-gaetano), quindi le finiture vanno verificate.

### Che cosa si vede con la camera giusta

![Foto, gioco dalla stessa fotocamera e sovrapposizione. In alto San Gaetano, in basso Palazzo Valdesi.](../volo/camera-misurata.jpg)

A sinistra le foto di Superchilum, [San Gaetano](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Gaetano,_Cosenza_01.jpg) e [Palazzo Valdesi](https://commons.wikimedia.org/wiki/File:Palazzo_Valdesi,_Cosenza_02.jpg), al centro il gioco dalla stessa fotocamera, a destra le due immagini sovrapposte. Originali e immagine derivata [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

A Palazzo Valdesi spigoli, arco e portone coincidono. Restano visibili le differenze vere: tetto, larghezza delle finestre, aiuola. A San Gaetano coincidono spigoli, rosone e soglia, ma nel gioco la gronda è **1,5 m troppo bassa** e la porta **1,1 m troppo alta**.

| Quota sulla chiesa, in metri | Dalla scala | Dalla piazza | Nel gioco | Differenza |
|---|---:|---:|---:|---:|
| Colmo del timpano | 261,3 | 261,4 | 260,6 | −0,7 |
| Gronda, media dei due spigoli | 258,9 | 258,9 | 257,4 | −1,5 |
| Centro del rosone | 255,8 | 255,8 | 255,6 | −0,1 |
| Cornice del portale | 250,9 | 250,9 | 251,4 | +0,5 |
| Colmo della porta | 249,4 | 249,3 | 250,5 | +1,1 |
| Soglia, in parte coperta dalle piante | 245,1 | – | 245,2 | +0,1 |

Le differenze sono calcolate prima di arrotondare. Il LiDAR dà ragione alla foto: gronda a circa 259,1 m, tetto fino a 260,9 m. Nel gioco quella gronda segue un tetto stimato su una striscia profonda 1,4–3,4 m dietro la facciata, dove il bordo del rilievo è sfumato. Fra gronda e colmo della porta la foto misura 9,5 m, il gioco 7,0, e questa differenza non dipende dalla quota della fotocamera. La correzione del modello resta fuori da questa prova.

### La correzione, e che cosa ha corretto la correzione

Il modello è stato rifatto in tre [giri](README.md#un-giro) sulle stesse due foto. Prima di cominciare le pose sono state ricalcolate insieme su 42 dettagli comuni alle due foto, lasciando libera la rotazione del muro: la fotocamera arretra di 2,5 m e si inclina di 2,5°. Le quote in alto cambiano di pochi centimetri, quelle in basso scendono di 0,4–0,9 m. La tabella qui sopra le dava quindi troppo alte.

| Quota sulla chiesa, in metri | Prima posa | Posa attuale | Gioco di partenza | Gioco corretto | Scarto rimasto |
|---|---:|---:|---:|---:|---:|
| Colmo del timpano | 261,3–261,4 | 261,4 | 260,6 | 261,35 | −0,06 |
| Gronda | 258,9 | 258,8–258,9 | 257,4 | 259,0 | +0,06 e +0,20 |
| Centro del rosone | 255,8 | 255,8 | 255,6 | 255,9 | +0,06 e +0,11 |
| Cornice del portale | 250,9 | 250,4 | 251,4 | 250,4 | −0,03 e −0,07 |
| Colmo della porta | 249,3–249,4 | 248,9 | 250,5 | 248,9 | −0,03 e −0,06 |
| Soglia | 245,1 | 244,2 | 245,2 | 244,2 | −0,04 |

Due quote del primo giro segnalavano errori inesistenti: il timpano a −4 m perché la ricerca si fermava alla bifora, diventata un’apertura vera, e la soglia a −0,35 m perché leggeva il pianerottolo. Era sbagliata la misura, non il modello. Le case a sinistra hanno invece resistito fino al terzo giro: le finestre cadevano a 20–60 px dal loro posto finché i loro spigoli, ritrovati in entrambe le foto, non hanno mostrato che il muro piega e sta fino a 1,5 m più indietro della sagoma.

### Come sono state misurate le quattro pose

Le foto vengono dalla stessa Canon PowerShot SX620 HS. Le copie del catalogo non hanno più i dati di scatto, la fonte su Commons sì. Dalla focale, 7,8 e 4,5 mm a San Gaetano, 12,0 e 9,9 mm a Valdesi, si ricava il campo visivo. Le due fotocamere di ogni coppia sono calcolate insieme: i dettagli comuni stanno sul piano del muro, gli spigoli su quelli della sagoma, l’occhio a 1,6 m dal terreno, alcune gronde alla quota letta sul LiDAR a 1 m. Il calcolo usa uno script di prova, non nel progetto. Qui restano [pose, guide e gronde di controllo](../verifica-fronti/isolati/gaetano-valdesi.json).

**Le guide da sole non bastano.** Un primo calcolo prendeva le gronde dal tetto del gioco invece che dal rilievo, per la chiesa 257,4 m invece di 259,1. Gli estremi dei muri tornavano entro 25 px e lo stesso dettaglio cadeva entro 17 cm nelle due foto, eppure tutte le quote della chiesa erano sbagliate di 1–2 m. L’errore si vede solo sulla gronda di un edificio che il calcolo non ha usato.

| Gronda esclusa dal calcolo | Primo calcolo | Pose attuali | Ammesso |
|---|---:|---:|---:|
| Convento, da San Gaetano dalla piazza | 1,58 m | 0,78 m | 1 m |
| Casa bassa, da Valdesi dal lungofiume | 0,77 m | 0,35 m | 0,5 m |
| Casa bassa, da Valdesi dalla piazza | Raggi fuori dal muro | 0,38 m | 0,5 m |

È lo scarto massimo dal profilo LiDAR del tetto, come lo riporta `npm run isolati -- controlla`. Le tolleranze, più larghe dove si guarda più dal basso, sono state scelte conoscendo gli scarti. Per la foto dalla scala il controllo manca: la casa a sinistra è troppo vicina per rivelare un errore di inclinazione.

**Quanto valgono.** Le guide tornano con scarti massimi fra 8 e 29 px su immagini di 1.280 × 960 e 1.280 × 1.707. Sulla chiesa le linee orizzontali pendono di 0,7–1 m da uno spigolo all’altro, probabilmente perché il muro vero è ruotato di 2–3° rispetto alla sagoma. Lasciando ruotare i muri fino a 4° le linee tornano orizzontali, la fotocamera arretra di 2,5 m e le quote al centro della facciata cambiano al massimo di 0,4 m. Una singola quota vale quindi circa ±0,5 m.

### Quanto aiuta la focale

La ricerca automatica della fotocamera prova otto campi visivi e poi li ritocca. L’abbiamo ripetuta sulle stesse foto, indicando il muro, prima così e poi con il campo visivo ricavato dalla focale. La seconda prova usa una copia modificata, non ancora nel progetto.

| Foto | Focale ignota | Focale nota |
|---|---:|---:|
| San Gaetano, dalla scala | 16,6 m, «probabile» | 2,3 m, «incerta» |
| San Gaetano, dalla piazza | 4,3 m, «sicura» | 3,5 m, «incerta» |
| Palazzo Valdesi, dal lungofiume | 118 m, «incerta» | 1,9 m, «incerta» |
| Palazzo Valdesi, dalla piazza | Foto specchiata, «incerta» | 2,3 m, «incerta» |

Il valore è l’errore mediano su dieci punti del muro, rispetto alla posa misurata. Con la focale tutte e quattro le foto partono abbastanza vicine da correggere gli angoli a mano, e nessuna è pronta da sola. È una sola prova per foto, in due luoghi. Delle 538 viste frontali o di scorcio del catalogo 265 vengono da Commons: 220 conservano la focale e per 206 si può ricavare il campo visivo.

## Ripetere

Dalla radice del progetto, con le dipendenze installate, i primi due comandi usano solo metadati e geometria. Il terzo verifica il campione e scarica le sole foto mancanti. Il quarto ricontrolla tutte le impronte prima dell’allineamento.

```sh
npm run foto-citta
npm run isolati -- controlla docs/verifica-fronti/isolati/gaetano-valdesi.json
npm run foto-citta -- --scarica-campione
uv run --script scripts/serie/prova_coppie.py
```

In `.cache/foto-citta/`, `ricognizione.json` riporta settori, viste, lati, celle e il confronto fra le camere, `campione.json` i percorsi locali e `coppie.json` gli esiti per coppia. Per rifare la figura aggiungi al [manifesto dei confronti](../riferimenti/README.md#ripetere-le-inquadrature-di-un-confronto) una coppia con la `camera` misurata e `soloConfronto`. [Inventario](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/scripts/serie/ricognizione.mjs) · [Pose e proiezione](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/scripts/serie/pose.mjs) · [Confronto delle foto](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/scripts/serie/prova_coppie.py). Prova su arrakis con OpenCV 5.1.0, NumPy 2.6.0 e Pillow 13.0.0. Sorgenti e impronte nel [catalogo](../riferimenti/README.md). Il confronto esaustivo dei metadati è limitato a questo campione.
