# Ponti della confluenza e del Crati

## Riferimenti e scala

I tracciati partono dalle geometrie OSM in `public/data/network.json`, corretti sul LiDAR a 1 m (scarto fra ritorno ultimo e suolo nudo lungo l'asse). Le foto di riferimento sono nel [catalogo](riferimenti/indice.md), nel gruppo dei ponti.

| Manufatto | Lunghezza OSM → misurata | Impalcato (LiDAR) | Geometria resa |
|---|---:|---:|---|
| Ferrovia Cosenza–Catanzaro Lido, ID 112628063 | 90 → 91 m; tag 3,1 m | da 231,5 a 233,1 m, quasi piano; l'asse OSM è spostato di circa 2 m | Impalcato 4,1 m; due travi a traliccio fitto alte circa 2,3 m, rotaie e traverse; due pile in pietra a sezione arrotondata ai terzi della luce. |
| Ponte Alarico, ID 36913600 | 115 → 126 m; tag 12,5 m | 238,4 m, orizzontale, 13,6 m sopra l'acqua | Tre arcate da 28 m con oculi sopra le pile, un arco minore a ovest, parapetto a blocchi. |
| Ponte dei Pignatari, ID 120661967 | 47 → 50 m; tag 5,1 m, resa 7,1 m | da 241,7 a 237,5 m | Arco in calcestruzzo da 21 m con colonne sul dorso e due campate piane ai lati; carreggiata a lastre fra due marciapiedi; scala verso il lungofiume. |
| Ponte Mario Martire, ID 460762026 | 35 m; resa 12,2 m fra le facce esterne dei parapetti | da 234,2 a 233,85 m, con un colmo di 234,75 m | Carreggiata di 6,1 m, marciapiedi in mattoni a spina di pesce, parapetti di calcestruzzo con quattro lastre orizzontali e un pilastro di mattoni a ogni estremità. |

## Quote e collisioni

`scripts/streets.py` ricava per ogni ponte `y`, le coppie [distanza dal primo vertice, quota] dell'impalcato: mediana su cinque corsie del ritorno ultimo, mediana mobile e semplificazione a 6 cm. Per il ponte ferroviario si sottraggono 0,3 m di rotaia. I tre ponti principali hanno anche l'asse spostato sull'impalcato visto dal LiDAR; i ponti lunghi (30 m o più) sono prolungati, per 15 m al massimo, fino a dove l'impalcato lascia il terreno, e la strada che continua Alarico a ovest parte dalla fine del ponte. Il Ponte di Calatrava è posteriore al rilievo e non ha dati.

I ponti generici sono diritti fra i due imbocchi. Se il tracciato se ne scosta di oltre 4 m lo seguono in curva, con conci di 12 m e collisioni divise in tratti di 14 m: è il caso del viadotto della SS107 sopra il cimitero, che si scosta di 28 m, di via dell'Unità d'Italia (17 m), via Torino (14 m), della strada provinciale 79 (7 m) e del viadotto ferroviario di via dei Martiri (5 m).

Il piano del ponte segue `y`. Senza `y` il codice ricade sul vecchio profilo dedotto dal terreno, con 0,30 m di margine. Le pile terminano su quote campionate lungo la loro impronta. Il Ponte Alarico e il ponte dei Pignatari hanno forme proprie, descritte sotto.

Le collisioni coprono l'impronta dell'impalcato allargata di 0,65 m per lato. La sommità conservativa è a circa 2,1 m sopra il binario per la travata ferroviaria, 1,45 m sopra l'impalcato di Alarico e 1,3 m sopra quello dei Pignatari. I rostri delle pile di Alarico hanno un ostacolo proprio, che arriva alla cima del cappuccio. Ai Pignatari il volume comincia dal muraglione della riva destra, dove comincia il parapetto, e quello della scala ha tre tratti che scendono con i gradini. Il volume di collisione è pieno: evita l'attraversamento dei manufatti e non consente di volare sotto l'impalcato.

## Peso e controllo

I ponti rifiniti sono due mesh colorate: la muratura di Alarico, con i conci disegnati dallo shader (`conci` in `src/materials.ts`), e tutto il resto; gli altri sono un instancing, con i nastri lunghi tagliati ogni 30 m per seguire la quota misurata (il viadotto Mancini è lungo 408 m). Alarico ha 7.124 triangoli e i Pignatari 5.324, compresa la scala; in origine erano 2.904 e 1.192. I 62 paletti dei Pignatari sono un instancing da 32 triangoli l’uno, visibile entro 120 m sul telefono e 350 m sul computer.

Il controllo geometrico usa il terreno effettivo di `landscape()` e verifica il campionamento lungo gli impalcati.

## Camminata

`footbridges()` in `src/impalcati.ts` calcola la quota del cammino sugli impalcati stradali e pedonali. Esclude autostrade e ferrovie, lascia 45 cm per lato ai parapetti e raccorda gli imbocchi al terreno. Fuori dall’impalcato e dai raccordi restituisce `-Infinity`. Il percorso a piedi usa quindi i controlli ordinari su argini e acqua.

Il test in `tests/world.test.mjs` attraversa il Ponte Alarico e il Ponte dei Pignatari a intervalli di 10 cm e controlla i raccordi su entrambe le sponde. Presso gli argini la pendenza può essere elevata perché l’impalcato segue il rilievo misurato.

## Ponte Mario Martire

Le foto sono `C3D-E014CA93`, 3 e 4. L’asse OSM è circa 2 m troppo a est e la strada è larga 9 m: asse, larghezza e quote misurati su LiDAR e ortofoto 2024 stanno in `src/martire.ts`, e `measuredBridge` in `src/impalcati.ts` li mette al posto di quelli di `network.json`. L’altezza del parapetto (circa 1,06 m sul marciapiede), lo spessore delle lastre e il passo dei pilastrini sono stimati.

Il rilievo ha il suolo nudo sotto l’impalcato: `martireGround` alza la strada fino al ponte negli ultimi 15 m a nord e 12 m a sud. Muri d’ala, ringhiera della piazzetta e canneto sono in `src/places/ponte-martire.place.ts`. Il muro della riva destra, la banchina erbosa e il camminamento ai suoi piedi vengono dal terzo numero di `r` in `network.json`, che `scripts/streets.py` prende da `WALLS_ON_PHOTOS`.

## Ponte Alarico

Verifica del 30 dicembre 2026. Le foto [`alarico-archi`](riferimenti/indice.md) ed `europa-orizzonte`, scattate il 23 aprile 2024, mostrano lo stato attuale. Quelle del 2008, 2009, 2011 e 2013 mostrano lo stesso ponte con meno vegetazione davanti e servono per le pile e per la vista frontale.

- **Come sono ricavate le misure.** Quindici punti della foto del 2024 (colmi, imposte e oculi delle tre arcate) e la cornice sono stati ricondotti a una sola camera, con il piano della facciata sull’asse del LiDAR e le tre luci uguali. Lo scarto è di 1–2 pixel su 960, fino a 3,5 nell’arcata più lontana. La camera trovata è in X 78,8, Z −372,5, a 1,6 m dal suolo del rilievo, e guarda a 322°. L’altezza da terra è plausibile per una persona e non era imposta.
- **Che cosa è fissato e non misurato.** Una sola foto non dà la scala. Le due estremità, 6 m fra lo spigolo est e la prima imposta e 100 m fino all’ultima, vengono dalla vista frontale del 2013 e dal profilo del terreno. Un errore di un metro sulle estremità sposta le luci dell’1%.
- **Misure adottate**, in metri dall’estremità est: arcate 5,95–34,1, 38,9–67,05 e 71,85–100; imposte a 229,5 m, colmi a 236,5 m; ghiere di 1,2 m; oculi di raggio 1,55 a 234,3 m, passanti; arco minore 107,9–116,3. Il parapetto alterna blocchi di 3,35 m, uno ogni 6,68 m, e tratti bassi con due tubi. I lampioni superano l’impalcato di circa 9 m: un palo sottile, una mensola a ricciolo verso la strada e una lanterna appesa.
- **Stimati:** sporgenza dei rostri (2,9 m), inclinazione delle pile, larghezza dell’arco minore, misure di mensola e lanterna, posizione dei lampioni oltre i primi due.

| Superficie | Foto (OKLCh) | Gioco, ore 10.21 |
|---|---|---|
| Pietra dei timpani | .66–.75 · .040–.072 · 63–78° | .58 · .051 · 72° |
| Ghiere | .66–.75 · .017–.034 | .57 · .020 |
| Pile | .53–.75 · .011–.029 | .62 · .021 |

Prima la pietra era grigia, a fasce verticali. A quell’ora il sole sfiora il fianco sud e nel gioco la pietra resta più scura che nelle foto.

[Prima](volo/ponti/alarico-prima.jpg) e [dopo](volo/ponti/alarico-dopo.jpg).

## Ponte dei Pignatari

Verifica del 30 dicembre 2026. Sullo scudo al centro dell’arco si legge, a bassa risoluzione, ANNO MCMXIV. La foto [`pignatari-alveo`](riferimenti/indice.md) e altre tre sono del 2008–2009: mostrano il ponte giusto, ma dipinto di **giallo ocra**. Nelle foto del 2017, del 2020 e del 2024 è **grigio chiaro**. Il gioco prende la forma dalle prime e il colore dalle seconde.

- **Come sono ricavate le misure.** Tre foto con 42 punti in comune sono state ricondotte alle rispettive camere. I pilastrini del parapetto hanno un passo costante di 2,25 m, e su quel passo cadono anche colonne, pilastri e centro dell’arco. Lo scarto mediano è di 2 pixel su 960. I peggiori sono l’imposta destra vista dal basso, che un lampione copre in parte (26 pixel), e l’ultimo pilastrino (14–20 pixel).
- **Che cosa è fissato e non misurato.** La scala viene dal LiDAR: il muraglione destro a circa 14 m dall’inizio del tracciato, il muro della riva sinistra a 43 m e la fine del ponte a 49,8 m. La pendenza dell’impalcato, 7,8%, è quella del rilievo.
- **Misure adottate:** pilastri a 20,6 e 43,1 m, arco fra imposte a 232,25 m, colmo a 237,3 m, spessore 0,72 m; colonne ai passi 1, 2, 3, 8 e 9; al passo 7 l’arco tocca la trave, perché l’impalcato scende.
- **Larghezza.** OpenStreetMap indica 5,1 m. Sul LiDAR a 1 m gli assi dei parapetti distano circa 6,7 m, quindi l’impalcato misura 7,1 m. Il valore è in `MEASURED_WIDTHS` di `scripts/streets.py`.
- **Impalcato.** La foto del 2020 mostra lastre scure, un cordolo chiaro per lato, marciapiedi rialzati e una fila di paletti in metallo. Nel gioco la carreggiata è larga 3,1 m e i marciapiedi sono 12 cm più alti. Chi cammina procede a metà fra i due piani, con uno scarto di 6 cm. I paletti non fermano il passo.
- **Lampioni.** La stessa foto mostra la lanterna in cima a un palo tornito sopra il pilastrino. La mensola curva è soltanto sul Ponte Alarico.
- **Stimati:** profondità di pilastri e colonne, basamenti sotto le imposte, passo e altezza dei paletti, misure di lastre e lampioni.

Il muraglione della riva destra attraversava l’impalcato, più alto del piano di cammino. Ora `riverbanks()` lo interrompe ai lati di ogni ponte pedonale o stradale che incontra e lo abbassa sotto l’impalcato.

**Strada e scala sulla riva sinistra.** Il terreno del gioco ha un nodo ogni 5 m e fra il lungofiume e la via alta formava una scarpata, che chiudeva la campata destra. `src/lungofiume.ts` la corregge: strada in piano a 232,4 m fino al muro sotto la fine del ponte, via alta a 237,2 m e, fra le due, la rampa coperta dalla scala. Le quote vengono dal LiDAR a 1 m, la posizione della scala lungo le case dalla foto `pignatari-alveo`. I 29 gradini e la larghezza, fra 2,2 e 3,2 m, sono stimati. `tests/lungofiume.test.mjs` percorre strada e scala.

Anche i due muri del Crati sotto l’impalcato erano sbagliati: il rilievo confondeva ponte, muro e strada, e il muro sinistro saliva fino al piano del ponte. `straight_walls` in `scripts/streets.py` li fa proseguire diritti fra i due lati.

Marciapiedi e classi del suolo non sono stati rigenerati. Sotto il ponte resta il bordo a zigzag fra asfalto e pavimentazione, che c’era già.

| Prima | Dopo |
|---|---|
| ![Il ponte dall’alveo prima](volo/ponti/pignatari-prima.jpg) | ![Il ponte dall’alveo dopo](volo/ponti/pignatari-dopo.jpg) |
| ![La campata destra chiusa dalla scarpata](volo/ponti/pignatari-strada-prima.jpg) | ![La strada sotto la campata e la scala](volo/ponti/pignatari-strada-dopo.jpg) |
| ![L’impalcato chiaro](volo/ponti/pignatari-lastre-prima.jpg) | ![Lastre, marciapiedi e paletti](volo/ponti/pignatari-lastre-dopo.jpg) |

## Ponte San Francesco di Paola

Verifica del 26 dicembre 2026. Il modello di Calatrava in `src/corso/calatrava.ts` usa l’asse di OpenStreetMap, compresi i raccordi alle rotatorie.

- Il [progetto esecutivo SGAI](https://www.sgai.net/projects/crati-bridge/) indica 20 coppie di stralli, un impalcato largo 24 m e una campata di 30 m sopra la ferrovia. La [variante Seteco, p. 67](https://www.provincia.imperia.it/sites/default/files/allegati/incarichi-professionali/Curriculum%20Vitae_65.pdf#page=67) specifica anche il passo di 5,50 m, il percorso centrale largo 6,20 m e le due carreggiate da 7 m.
- Le fonti divergono sull’altezza dell’antenna. Per la quota sopra l’impalcato il gioco usa gli 82 m indicati dal [costruttore Cimolai](https://www.cimolai.com/it/progetti/ponte-sul-crati/). Seteco riporta 79,60 m e SGAI oltre 90 m. I 64 m di arretramento della cima sono stimati dall’inclinazione di circa 51°.
- Nella [veduta dal Castello dell’8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_View_from_the_castle_-_1.jpg) di Benjamin Smith (CC BY-SA 4.0) si distinguono la curvatura in cima, il tirante posteriore con la traversa e gli attacchi sul piano stradale. L’[ortofoto Vantor del 10 ottobre 2025](places/corso-mazzini.md#fonti) aiuta a collocare il piede dell’antenna a est dei binari, circa 105 m dall’imbocco ovest. Sono approssimati i raccordi, il rialzo massimo di 8 m sulla linea fra gli imbocchi, i due tiranti di ritenuta e la geometria degli attacchi.

Il drone incontra l’impalcato alla quota di ogni tratto e, nella fascia centrale, un ostacolo che segue la coppia di stralli più alta. Rimangono libere le corsie laterali sopra i parapetti. Il modello protegge tutto il ventaglio e non consente di passare tra i singoli cavi.

Vista di profilo [prima](volo/calatrava-prima.jpg) e [dopo](volo/calatrava-dopo.jpg) con `node scripts/views.mjs .cache/viste "ponte=87,272,-834,12,0"`.
