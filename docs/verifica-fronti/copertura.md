# Copertura fotografica Bilotti–Kennedy

Ricognizione #95 del tratto da Piazza Bilotti a Piazza Kennedy e delle prime testate a sud. Il [catalogo Bilotti](../riferimenti/bilotti.json), verificato il 27 dicembre 2026, contiene 14 luoghi di tipo `isolato`, una volta esclusi `piazza`, `kennedy` e `corso-asse`. Le associazioni per foto e luogo sono nominali e provengono da `viste`. I punti `x, z` sono in metri locali e indicano il luogo. La posizione della camera, quando il catalogo la fornisce, compare a parte.

## Copertura nominale

**10 isolati su 14** hanno almeno una `frontale` o uno `scorcio`. **7 su 14** ne hanno almeno due. Tre ne hanno una sola (`angolo-sud-ovest`, `kennedy-ovest`, `kennedy-nord`). Quattro sono senza (`marini`, `corso-primo`, `corso-traversa`, `corso-corte`). Il solo dettaglio associato a `corso-corte` resta utile per orientarsi. Il dittico `harris-due-versi` conta una volta. Si contano anche le immagini storiche quando hanno uno dei due tipi. Due viste nominali possono mostrare la stessa campata o appartenere alla stessa sequenza.

```sh
jq '. as $c | [.luoghi | to_entries[] | select(.value.tipo == "isolato") | .key as $id
  | [$c.foto[] | select(.viste[$id] == "frontale" or .viste[$id] == "scorcio")] | length]
  | {luoghi:length, almenoUna:(map(select(. >= 1))|length), almenoDue:(map(select(. >= 2))|length)}' docs/riferimenti/bilotti.json
```

## Separazione delle foto

Usare come **lavoro** `bilotti-da-sud`, `kennedy-asse` e `kennedy-torre`. L’ultima coppia è della stessa serie dell’8 marzo 2026. Anche `bilotti-cantiere` può servire al lavoro. Ha già una posa nel [manifesto dei confronti](../riferimenti/confronti/issue-61.json), alla voce `bilotti-angolo`.

| Foto da tenere riservate | Impiego possibile e limite |
| --- | --- |
| `bilotti-dalla-vela` | Controllo candidato per il blocco ovest, l’angolo nord-est e la curva. La scena è anteriore alla pubblicazione, con piazza in una configurazione storica. Verificare che il singolo corpo e le campate di confronto coincidano. |
| `kennedy-assi-2026` | Controllo primario per il fronte nord della torre e la base commerciale, dopo aver accertato l’indipendenza rispetto alle due foto di lavoro. |
| `kennedy-monumento-2026` | Riserva per la torre. La testata e la vicinanza delle date nel catalogo richiedono un controllo di eventuali scatti della stessa sequenza di `kennedy-assi-2026`. |
| `kennedy-sera` | Controllo candidato dei balconi sul lato est o del fianco della torre, per sola geometria. La luce artificiale modifica i colori. |
| `farmacia-angolo` | Controllo candidato delle fasce sopra la Farmacia. La folla nasconde il basamento. |
| `bilotti-inaugurazione` | Esclusa dal lavoro assieme a `farmacia-angolo` per la comune provenienza dall’articolo sull’inaugurazione. Usare solo come riserva di contesto. |

I sei ID hanno digest distinti nel catalogo. Il revisore verifica per ogni coppia la continuità del fronte e la provenienza delle immagini, inclusi ritagli o fotogrammi contigui. Il censimento usa i soli metadati. I file riservati restano al revisore fino alla conclusione della prova, separati da misure, posa, correzioni e richieste di segmentazione. La presenza di più candidati per una foto ampia serve a orientare la scelta del tratto e lascia da verificare ogni assegnazione.

## Censimento per isolato

`F` frontale, `S` scorcio, `D` dettaglio, `A` vista dall’alto. Il numero prima degli ID è il totale F/S nominale, comprese le riserve. Per le sagome aggregate usare spigoli, stacchi di facciata, insegne e giunti per assegnare le campate prima delle misure. La stessa foto può avere un ruolo utile su un corpo e offrire solo contesto per quello accanto.

| Luogo e punto `x, z` | Copertura di lavoro e contesto | Controllo candidato, lacuna e ripresa da chiedere |
| --- | --- | --- |
| `palazzo-ovest`, blocco rosa e verde, `−648, −1421` | **6**. `bilotti-da-sud` S per il ritmo delle campate. `bilotti-bretella` F per la coda del fronte. `filosofi-ovest` e `filosofi-vela` S con figure e parapetto davanti. `bilotti-neve` D e ortofoto Bilotti A. | `bilotti-dalla-vela` S e `bilotti-inaugurazione` S in riserva di contesto. Chiedere il fronte est da sud a nord, con due androni verdi e uno scorcio di riscontro lungo la testata. |
| `angolo-nord-est`, `−551, −1452` | **3**. `bilotti-da-sud` S oltre il padiglione. `bilotti-cantiere` F con pick-up e transenne. `bilotti-bretella` e `bilotti-angolo` D, ortofoto Bilotti A. L’ala delle verande va confermata. | `bilotti-dalla-vela` F. Chiedere fronte lungo, fianco sulla bretella e attico, con lo spigolo comune leggibile in due scatti. |
| `palazzo-curvo`, `−514, −1342` | **7**. `kennedy-asse`, `harris-in-fila`, `harris-due-versi`, `filosofi-farmacia` e `filosofi-arco` S. Le foto delle sedute e delle sculture privilegiano il primo piano. Le fasce e gli attacchi aiutano a situare la curva. `bilotti-cantiere` D, ortofoto Bilotti A. | `bilotti-dalla-vela` S, `farmacia-angolo` D di contesto e `bilotti-inaugurazione` S in riserva. Chiedere una sequenza continua dalla curva B1 al Corso, con singoli corpi B2–B5 e accessi sul retro. Le insegne del B6 in `kennedy-asse` localizzano la salita. Il legame con la sagoma della curva va verificato. |
| `farmacia`, `−576, −1333` | **3**. `filosofi-vela` e `filosofi-farmacia` F della stessa serie del 2017, con figure e vela davanti. Si legge il coronamento arretrato. Ortofoto Bilotti A. | `farmacia-angolo` S con folla sul basamento. Chiedere due viste attuali, dal lato della vela e verso l’angolo, con negozi, campate superiori e attico nello stesso quadro. |
| `angolo-sud-ovest`, `−639, −1346` | **1**. `bilotti-neve` S legge fasce ai lati della vela, sotto neve. L’ortofoto Bilotti A indica le falde. | Da acquisire. Chiedere fronte nord per intero e risvolto a est oltre la vela, con inquadratura pulita al piede. |
| `kennedy-ovest`, verso la Farmacia, `−543, −1281` | **1**. `kennedy-asse` S, sequenza di negozi e balconi vista di sbieco fra lampioni. Ortofoto Bilotti A. | Da acquisire. Chiedere frontali della salita, rientri delle traverse e controcampo da nord con estremi del blocco. |
| `kennedy-mattoni`, torre e case basse, `−497, −1129` | **6**. `kennedy-torre` e `kennedy-asse` F mostrano il fronte nord, il piano terra e l’alternanza logge e finestre. `kennedy-cariatide` S storico per l’angolo, ortofoto Bilotti e Kennedy A. L’attribuzione delle unità basse resta aperta. | `kennedy-assi-2026` F, `kennedy-monumento-2026` F di scorta, `kennedy-sera` S per il fianco. Chiedere il giro dell’angolo verso sud, con ingressi bassi, collegamento alla torre e vista del retro. |
| `kennedy-giallo`, case a ovest, `−528, −1209` | **2**. `kennedy-torre` e `kennedy-asse` S della stessa serie, `kennedy-risalita` D storico, ortofoto Kennedy A. I colori sono indizi per la sequenza, da associare a corpi e sagome. | Da acquisire. Dal margine est fotografare la sequenza giallo, rosa e bianco con gli stacchi, poi gli arretramenti a sud e nei cortili. |
| `marini`, isolato bianco verso via Marini Serra, `−551, −1137` | **0**. Ortofoto Kennedy A, utile per isolato bianco, falde e ali. | Da acquisire. Chiedere prospetto nord dalla strada, due ali della corte e ingresso comune come punto di raccordo. |
| `kennedy-est`, palazzo ocra e corti, `−457, −1193` | **3**. `kennedy-torre` S, `kennedy-cariatide` S storico, `kennedy-asse` e `kennedy-risalita` D, ortofoto Kennedy A. I balconi laterali e i cortili indicano più corpi. | `kennedy-sera` S con luce artificiale. Chiedere frontali in sequenza nord–sud e retro delle corti per distinguere palazzo ocra e ali. |
| `kennedy-nord`, palazzo giallo a nord-est, `−478, −1242` | **1**. `kennedy-asse` S, negozi, tende e campate strette lungo la discesa. Ortofoto Kennedy A. La corrispondenza tra negozi e corpo va verificata. | Da acquisire. Chiedere campate strette dalla base alla copertura, testata sulla piazza e secondo scatto sul fronte laterale. |
| `corso-primo`, `−459, −1147` | **0**. Ortofoto Kennedy A. Il punto catalogato individua l’angolo a sud, con rilievo delle aperture ancora da fare. | Da acquisire. Dalla fontana riprendere la prima campata est, l’angolo, gli affacci e l’ingresso nel medesimo quadro. |
| `corso-traversa`, `−438, −1128` | **0**. Ortofoto Kennedy A utile per la testata e l’imbocco della traversa. | Da acquisire. Chiedere la testata intera dal lato ovest del Corso e il fianco della traversa, entrambi con lo spigolo comune. |
| `corso-corte`, `−432, −1103` | **0**. `corso-verso-kennedy` D, da lontano e con sovrapposizione dei fronti. Ortofoto Kennedy A per il rapporto con la corte. | Da acquisire. Riprendere da sud la fila di vetrine quasi di fronte, poi di scorcio l’aggetto dei balconi e il punto di accesso alla corte. |

## Schede rapide delle foto citate

Le date di pubblicazione o caricamento restano distinte dallo scatto. La posizione descrittiva segue il catalogo, salvo i punti espliciti in metri locali e gli azimut disponibili. `ND` indica una licenza priva di indicazione nel catalogo.

| ID | Data e fonte | Licenza | Posizione e direzione catalogate |
| --- | --- | --- | --- |
| `bilotti-da-sud` | 08.03.2026, scatto, Benjamin Smith, Wikimedia Commons | CC BY-SA 4.0 | Imbocco del Corso, `−574, −1375`, 318°. |
| `kennedy-torre` | 08.03.2026, scatto, Benjamin Smith, Wikimedia Commons | CC BY-SA 4.0 | Dalla piazza verso sud, in asse con la torre. |
| `kennedy-asse` | 08.03.2026, scatto, Benjamin Smith, Wikimedia Commons | CC BY-SA 4.0 | `−525, −1276`, verso sud lungo il Corso. |
| `bilotti-cantiere` | 17.12.2026, pubblicazione, QuiCosenza | ND | Dal piano verso nord, fra padiglione e rampa est. |
| `harris-in-fila` | 30.07.2026, pubblicazione, QuiCosenza | ND | Dal lato est verso nord, lungo le sedute. |
| `harris-due-versi` | 30.07.2026, pubblicazione, QuiCosenza | ND | Dittico dal bordo est verso rampa e Corso. |
| `bilotti-dalla-vela` | 25.04.2026, pubblicazione di scena precedente, QuiCosenza | ND | Dal lato sud sopra la vela, verso nord. |
| `bilotti-bretella` | 22.04.2025, pubblicazione, QuiCosenza | ND | Dalla bretella nord-est verso ovest. |
| `bilotti-angolo` | 22.04.2025, pubblicazione, QuiCosenza | ND | Dalla bretella verso l’incrocio presso il portale dei negozi. |
| `filosofi-ovest` | 06.09.2017, scatto, Vittorio martire, Wikimedia Commons | CC BY-SA 4.0 | Attraverso le sculture verso il fronte ovest. |
| `filosofi-vela` | 06.09.2017, scatto, Vittorio martire, Wikimedia Commons | CC BY-SA 4.0 | Dall’estremità nord verso la Farmacia e il margine ovest. |
| `filosofi-farmacia` | 06.09.2017, scatto, Vittorio martire, Wikimedia Commons | CC BY-SA 4.0 | Dal parapetto occidentale verso sud. |
| `filosofi-arco` | 06.09.2017, scatto, Vittorio martire, Wikimedia Commons | CC BY-SA 4.0 | Sotto l’arco verso la rampa est. |
| `bilotti-neve` | 11.01.2017, scatto, Fabio Zimbo, Meteo in Calabria | ND | Dal piano verso l’angolo sud-ovest. |
| `farmacia-angolo` | 17.12.2016, pubblicazione, il Lametino.it | ND | Dalla piazza verso sud-est, lungo l’imbocco del Corso. |
| `bilotti-inaugurazione` | 17.12.2016, pubblicazione, il Lametino.it | ND | Dalla zona sud verso nord. |
| `ortofoto-piazza-bilotti-kennedy` | 10.10.2025, ripresa, Vantor, Esri World Imagery | ND | Zenitale con nord in alto. Da Bilotti alla torre di Kennedy. |
| `kennedy-sera` | 30.06.2019, scatto, Lupo silano 1914, Wikimedia Commons | CC BY-SA 4.0 | Da Ettore e Andromaca verso sud-est. |
| `kennedy-cariatide` | 17.10.2015, scatto storico, Lupo silano 1914, Wikimedia Commons | CC BY-SA 4.0 | Dalla Testa di cariatide verso sud. |
| `corso-verso-kennedy` | 08.03.2026, scatto, Benjamin Smith, Wikimedia Commons | CC BY-SA 4.0 | Dall’Accoccolata, `−436, −998`, 337,5°. |
| `kennedy-risalita` | 15.08.2013, scatto storico, Salvatore Migliari, Wikimedia Commons | CC BY 3.0 | Da sud verso la salita, lungo l’asse pedonale. |
| `ortofoto-kennedy` | 10.10.2025, ripresa, Vantor, Esri World Imagery | ND | Zenitale con nord in alto. Piazzale, cortili orientali e primi isolati del Corso. |
| `kennedy-assi-2026` | 18.04.2026, caricamento, QuiCosenza | ND | Da piazza Kennedy verso la torre in mattoni. |
| `kennedy-monumento-2026` | 20.04.2026, pubblicazione, QuiCosenza | ND | Dalla scultura davanti al lato destro della torre. |

Per il sopralluogo, partire dai quattro isolati privi di frontali o scorci e proseguire con i tre che hanno una sola vista utile. Per ogni corpo riprendere un fronte intero dalla strada e uno scorcio indipendente che ripeta uno spigolo, includendo basamento e copertura. Annotare data di scatto, posizione, direzione, ingressi visibili, ostacoli e licenza. Destinare la seconda serie al controllo già al momento della raccolta.
