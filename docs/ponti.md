# Ponti della confluenza

## Riferimenti e scala

Le proporzioni di massima seguono i tracciati e le larghezze in `public/data/network.json` (geometrie OSM) e i riferimenti visivi del progetto in `.cache/refs/water.jpg`, `.cache/refs/city.jpg` e `.cache/flight/confluenza.jpg`. Le misure sotto sono stime del modello, non rilievi sul posto.

| Manufatto | Tracciato OSM approssimato | Geometria resa |
|---|---:|---|
| Ferrovia Cosenza–Catanzaro Lido, ID 112628063 | 90 m; larghezza tag 3,1 m | Impalcato 4,1 m; due travi a traliccio fitto alte circa 2,3 m, corrente superiore grigio chiaro e parte bassa color ruggine come nelle [foto recenti](https://commons.wikimedia.org/wiki/File:Cosenza20231.jpg), rotaie e traverse; due pile in pietra a sezione arrotondata ai terzi della luce (circa 30 e 60 m). |
| Ponte Alarico, ID 36913600 | 115 m; larghezza tag 12,5 m | Impalcato continuo con quattro campate ad arco in muratura, pile arrotondate e parapetti in pietra. |
| Ponte dei Pignatari, ID 120661967 | 47 m; larghezza tag 5,1 m | Impalcato continuo con due campate ad arco in muratura e parapetti bassi. |

## Quote e collisioni

I tre tracciati usano tutti i punti della polilinea OSM. Il piano del ponte segue un profilo interpolato fra le quote di bordo, con 0,30 m di margine nominale sul terreno campionato lungo la larghezza dell'impalcato. Un campionamento più fitto dà un margine minimo di 0,26 m. Alle due estremità il profilo si raccorda alla quota locale; non sono aggiunte rampe indipendenti. Le pile terminano su quote campionate lungo la loro impronta, così la base segue il terreno.

Per il ponte ferroviario, la quota d'imbocco calcolata sui bordi è circa 229,6 m a ovest e 234,2 m a est: la pendenza complessiva è circa il 5%. Alarico raccorda circa 231,2–226,4 m; Pignatari circa 245,9–238,1 m. Il profilo locale si alza dove il terreno sale sotto il ponte, mantenendo il raccordo senza coprire terreno con l'impalcato.

Le collisioni coprono l'impronta dell'impalcato allargata di 0,65 m per lato. La sommità conservativa è a circa 2,1 m sopra il binario per la travata ferroviaria e 1,35 m sopra l'impalcato per i ponti ad arco. Il volume di collisione è pieno: evita l'attraversamento dei manufatti e non consente di volare sotto l'impalcato.

## Peso e controllo

Con i 21 elementi attuali di `network.json`, `crossings` produce due mesh: una mesh colorata unica per i tre ponti rifiniti e un instancing per gli altri ponti, lasciati invariati. Il conteggio generato è 43.684 triangoli complessivi, sotto il limite di 45.000; i buffer delle due mesh occupano circa 0,61 MB. Le collisioni restano 57 poligoni, includendo i raccordi dei ponti secondari.

Il controllo geometrico in locale usa il terreno effettivo di `landscape()` e verifica il campionamento lungo gli impalcati. La generazione visuale della pagina completa resta dipendente dal caricamento degli altri moduli della demo.

## Camminata

`footbridges()` in `src/bridges.ts` calcola la quota del cammino sugli impalcati stradali e pedonali. Esclude autostrade e ferrovie, lascia 45 cm per lato ai parapetti e raccorda gli imbocchi al terreno. Fuori dall’impalcato e dai raccordi restituisce `-Infinity`. Il percorso a piedi usa quindi i controlli ordinari su argini e acqua.

Il test in `tests/world.test.mjs` attraversa il Ponte Alarico e il Ponte dei Pignatari a intervalli di 10 cm e controlla i raccordi su entrambe le sponde. Presso gli argini la pendenza può essere elevata perché l’impalcato segue il rilievo sottostante.
