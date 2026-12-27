# Ponti della confluenza e del Crati

## Riferimenti e scala

I tracciati partono dalle geometrie OSM in `public/data/network.json`, corretti sul LiDAR a 1 m (scarto fra ritorno ultimo e suolo nudo lungo l'asse). I riferimenti visivi del progetto sono in `.cache/refs/Cosenza20231.jpg`, `.cache/refs/Crati_River_and_Busento_River_Cosenza.jpg` e `.cache/refs/Centro_storico_Fiume_Crati_panoramio.jpg`.

| Manufatto | Lunghezza OSM → misurata | Impalcato (LiDAR) | Geometria resa |
|---|---:|---:|---|
| Ferrovia Cosenza–Catanzaro Lido, ID 112628063 | 90 → 91 m; tag 3,1 m | da 231,5 a 233,1 m, quasi piano; l'asse OSM è spostato di circa 2 m | Impalcato 4,1 m; due travi a traliccio fitto alte circa 2,3 m, rotaie e traverse; due pile in pietra a sezione arrotondata ai terzi della luce. |
| Ponte Alarico, ID 36913600 | 115 → 126 m; tag 12,5 m | 238,4 m, orizzontale, 13,6 m sopra l'acqua | Impalcato continuo con quattro campate ad arco in muratura, pile arrotondate e parapetti in pietra. |
| Ponte dei Pignatari, ID 120661967 | 47 → 50 m; tag 5,1 m | da 241,7 a 237,5 m | Impalcato continuo con due campate ad arco in muratura e parapetti bassi. |

## Quote e collisioni

`scripts/streets.py` ricava per ogni ponte `y`, le coppie [distanza dal primo vertice, quota] dell'impalcato: mediana su cinque corsie del ritorno ultimo, mediana mobile e semplificazione a 6 cm. Per il ponte ferroviario si sottraggono 0,3 m di rotaia. I tre ponti principali hanno anche l'asse spostato sull'impalcato visto dal LiDAR; i ponti lunghi (30 m o più) sono prolungati, per 15 m al massimo, fino a dove l'impalcato lascia il terreno, e la strada che continua Alarico a ovest parte dalla fine del ponte. Il Ponte di Calatrava è posteriore al rilievo e non ha dati.

I ponti generici sono diritti fra i due imbocchi. Se il tracciato se ne scosta di oltre 4 m lo seguono in curva, con conci di 12 m e collisioni divise in tratti di 14 m: è il caso del viadotto della SS107 sopra il cimitero, che si scosta di 28 m, di via dell'Unità d'Italia (17 m), via Torino (14 m), della strada provinciale 79 (7 m) e del viadotto ferroviario di via dei Martiri (5 m).

Il piano del ponte segue `y`. Senza `y` il codice ricade sul vecchio profilo dedotto dal terreno, con 0,30 m di margine. Le pile terminano su quote campionate lungo la loro impronta. Con l'impalcato a 10–14 m dall'acqua gli archi sono ribassati secondo la luce (rapporto 0,2, al massimo 6,5 m) e partono da pile più basse, come nelle foto.

Le collisioni coprono l'impronta dell'impalcato allargata di 0,65 m per lato. La sommità conservativa è a circa 2,1 m sopra il binario per la travata ferroviaria e 1,35 m sopra l'impalcato per i ponti ad arco. Il volume di collisione è pieno: evita l'attraversamento dei manufatti e non consente di volare sotto l'impalcato.

## Peso e controllo

I ponti rifiniti sono una mesh colorata unica; gli altri sono un instancing, con i nastri lunghi tagliati ogni 30 m per seguire la quota misurata (il viadotto Mancini è lungo 408 m). In totale `crossings` produce due mesh con circa 52.000 triangoli e 63 collisioni; prima del rilievo i triangoli documentati erano 43.684.

Il controllo geometrico usa il terreno effettivo di `landscape()` e verifica il campionamento lungo gli impalcati.

## Camminata

`footbridges()` in `src/bridges.ts` calcola la quota del cammino sugli impalcati stradali e pedonali. Esclude autostrade e ferrovie, lascia 45 cm per lato ai parapetti e raccorda gli imbocchi al terreno. Fuori dall’impalcato e dai raccordi restituisce `-Infinity`. Il percorso a piedi usa quindi i controlli ordinari su argini e acqua.

Il test in `tests/world.test.mjs` attraversa il Ponte Alarico e il Ponte dei Pignatari a intervalli di 10 cm e controlla i raccordi su entrambe le sponde. Presso gli argini la pendenza può essere elevata perché l’impalcato segue il rilievo misurato.

## Ponte San Francesco di Paola

Verifica del 26 dicembre 2026. Il modello di Calatrava in `src/corso/calatrava.ts` usa l’asse di OpenStreetMap, compresi i raccordi alle rotatorie.

- Il [progetto esecutivo SGAI](https://www.sgai.net/projects/crati-bridge/) indica 20 coppie di stralli, un impalcato largo 24 m e una campata di 30 m sopra la ferrovia. La [variante Seteco, p. 67](https://www.provincia.imperia.it/sites/default/files/allegati/incarichi-professionali/Curriculum%20Vitae_65.pdf#page=67) specifica anche il passo di 5,50 m, il percorso centrale largo 6,20 m e le due carreggiate da 7 m.
- Le fonti divergono sull’altezza dell’antenna. Per la quota sopra l’impalcato il gioco usa gli 82 m indicati dal [costruttore Cimolai](https://www.cimolai.com/it/progetti/ponte-sul-crati/). Seteco riporta 79,60 m e SGAI oltre 90 m. I 64 m di arretramento della cima sono stimati dall’inclinazione di circa 51°.
- Nella [veduta dal Castello dell’8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_View_from_the_castle_-_1.jpg) di Benjamin Smith (CC BY-SA 4.0) si distinguono la curvatura in cima, il tirante posteriore con la traversa e gli attacchi sul piano stradale. L’[ortofoto Vantor del 10 ottobre 2025](places/corso-mazzini.md#fonti) aiuta a collocare il piede dell’antenna a est dei binari, circa 105 m dall’imbocco ovest. Sono approssimati i raccordi, il rialzo massimo di 8 m sulla linea fra gli imbocchi, i due tiranti di ritenuta e la geometria degli attacchi.

Il drone incontra l’impalcato alla quota di ogni tratto e, nella fascia centrale, un ostacolo che segue la coppia di stralli più alta. Rimangono libere le corsie laterali sopra i parapetti. Il modello protegge tutto il ventaglio e non consente di passare tra i singoli cavi.

Vista di profilo [prima](volo/calatrava-prima.jpg) e [dopo](volo/calatrava-dopo.jpg) con `node scripts/views.mjs .cache/viste "ponte=87,272,-834,12,0"`.
