# Prospetti dei muri generati

Ogni muro dei palazzi generici, in tutta la città, ha una descrizione in dati: il `Prospetto` di `src/prospetto.ts`. Il generatore la inventa da epoca, uso, piani, lunghezza, strade e vicini. Una lettura da foto sostituisce **solo i campi osservati**: gli altri restano inventati.

## Da dove viene un muro

1. `classificaMuri` guarda la rete stradale e gli altri edifici. Un muro è un **fronte** se dà su una strada entro 16 m, oppure se è lungo (14 m o più) e dà su una strada entro 60 m o su 20 m di spazio aperto. Se nessun muro ha una strada davanti, il più lungo è il fronte. Gli altri sono **retri** se sono lunghi o opposti a un fronte, **fianchi** se sono corti. Un muro che guarda un altro muro entro 8 m può avere molte campate cieche. I cortili sono retri.
2. `completa(osservato, contesto)` produce il `Prospetto`: prima ciò che la foto ha letto, poi il resto inventato con lo stesso seme, che dipende dall'edificio e dal lato. Lo stesso contesto dà sempre lo stesso muro. I fronti delle case pescano campate, balconi e piano terra dalle [facciate contate sulle foto](#campate-balconi-e-piani-terra-contati-sulle-foto). Fianchi, retri, capannoni e uffici seguono regole scritte a mano, perché le foto mostrano il lato della strada.
3. `apartmentBlock` (`src/palazzi.ts`) ne fa una fila di campate, con la scheda di quattro numeri in `bay`. Lo shader disegna materiali, serrande, insegne, zoccolo, cornice, riflessi e sporco in metri di muro. [Da vicino](#rilievo-da-vicino) le campate hanno pareti forate, imbotti e infissi in geometria. Anche i balconi seguono le lettere della descrizione.

## Il formato

| Campo | Significato |
|---|---|
| `side` | `fronte`, `fianco` o `retro` |
| `wall`, `brick` | colore dell'intonaco, o del mattone; `brick` disegna i corsi |
| `pale` | cornici, davanzali e zoccolo di pietra o intonaco chiaro su un muro colorato |
| `bayWidths` | larghezze delle campate in metri, da sinistra a destra guardando il muro da fuori; la somma è la lunghezza del muro |
| `ground` | una lettera per campata, piano terra |
| `rows` | una stringa per piano alto, dal primo in su, una lettera per campata |
| `aperture` | misure facoltative dei vani ai piani alti, con quote e distanze in metri |
| `floors` | piani alti disegnati |
| `stair` | campata del vano scale, `-1` se manca |
| `shutter`, `shutterColor`, `frame` | persiane, tapparelle o niente; colore nella tavolozza dello shader; telaio bianco, crema, legno o metallo scuro |
| `balcony`, `depth` | `pietra`, `ferro`, `barre`, `pieno`, `mattoni` o `vetro`; sporgenza in metri |
| `plinth`, `plinthHeight` | `nessuno`, `pietra` (lastre sottili), `fascia`, `bugnato` (tutto il piano terra) |
| `cornice`, `top`, `bands`, `pilasters`, `sill`, `hood`, `dirt` | cornice, ultimo piano, fasce marcapiano, lesene, davanzali, architravi e sporco da 0 a 7 |
| `gable` | facoltativo: colore del triangolo di muro sopra la gronda, dove non ha l’intonaco dell’edificio |

Le lettere sono quelle di `Row` in `src/corso/types.ts`. Piani alti: `W` finestra, `D` portafinestra con ringhiera a filo, `B` portafinestra con balcone proprio, `C` balcone continuo con le `C` vicine, `L` loggia, `S` nastro di vetro, `A` finestra ad arco, `.` muro cieco, `-` cieco dietro un balcone condiviso. Aggiunte: `N` finestrella del vano scale, `V` veranda chiusa, `l` la loggia come viene costruita, con parapetto e muro di fondo (`L` nelle descrizioni). Piano terra: `S` vetrina, `P` portone, `Q` portone ad arco, `A` vetrina ad arco, `G` serranda, `H` serranda con lunetta, `O` portico, `W` finestra con grata, `F` portale, `.` muro cieco. Aggiunte: `R` autorimessa, `E` androne aperto, `X` negozio chiuso.

Le lettere di una colonna restano uguali ai vari piani, come nei palazzi veri. Lo shader riceve per ogni campata la lettera della colonna, quella dell'ultimo piano e due bit per ognuno dei sette piani sotto, che dicono se quel piano fa eccezione: la stessa, la variante (`B` diventa `D`), cieca, finestra. Una lettura da foto con piani diversi fra loro viene ridotta così.

Una misura in `aperture` identifica il vano con `piano` (dal primo piano alto) e `campata` (da zero). `sinistra` e `destra` sono le distanze dal bordo sinistro del muro visto dalla strada. `basso` e `alto` sono quote assolute nel gioco. Se presente, `out` è la distanza del vano dal piano della facciata, con segno negativo per un rientro. Per un balcone isolato (`B`), `sporgenza` misura la distanza del bordo dal piano della facciata.

Per una loggia (`L`), i quattro bordi e `out` descrivono il vano sulla parete di fondo. Il campo `parapetto` contiene i quattro bordi della ringhiera a filo facciata, nello stesso sistema di coordinate. L’apertura esterna comprende entrambi i rettangoli. La quota dell’architrave esterno resta stimata.

Il prospetto piatto e la geometria vicino al muro usano le stesse misure, anche sul telefono. Il vano può attraversare la divisione stimata tra due piani o stare del tutto al di sotto. Sostituisce la stima del suo piano e lascia intatte le altre finestre che non interseca. Se il vano esce dalla campata, si sovrappone a un’altra misura o a un’apertura del piano terra, oppure è nascosto dal terreno, conserva la resa generata. Il rettangolo di una finestra ad arco dà l’ingombro dell’apertura, mentre la curva rimane quella del tipo `A`.

Per ripetere il controllo WebGL di `npm test` basta `node --experimental-strip-types tests/aperture-misurate-browser.mjs`. Costruisce una parete sintetica con due finestre da 90 × 120 e 165 × 180 cm e una loggia, salva i blocchi e li rilegge nel browser. Controlla i bordi e le cornici delle finestre e la posizione del vetro sul fondo della loggia in entrambe le versioni. Salva le immagini in `.cache/aperture-misurate/`.

## Tinte contate sulle foto

Il colore dei muri che nessuna foto mostra viene da un [censimento](../scripts/colori_censimento.json): 287 palazzi riconoscibili in 120 foto del catalogo, ognuno contato una volta. Ogni riga ha foto, zona, epoca stimata dall’aspetto, luce, certezza, tinta del muro e, dove si vedono, basamento, cornici, balconi, persiane o tapparelle, piano terra e stato dell’intonaco. I palazzi descritti a mano sono una seconda fonte, usata solo per la chiarezza.

```sh
uv run --script scripts/colori_censimento.py            # frequenze per zona ed epoca, con il numero di osservazioni
uv run --script scripts/colori_censimento.py --misura   # rilegge i colori dalle foto in .cache/riferimenti/
uv run --script scripts/colori_generati.py              # applica le letture e riassegna le tinte ai muri stimati
uv run --script scripts/colori_generati.py --letture    # applica soltanto le letture di scripts/colori_muri.json
uv run --script scripts/colori_generati.py --verifica   # distanza dalle foto tenute da parte
```

**Lettura.** Attorno al punto scelto a mano si cerca la zona di muro più liscia e se ne prende la mediana. Le superfici neutre della stessa foto correggono solo l’asse caldo-freddo della luce, in parte. La tinta è attendibile a circa ±10°, la chiarezza solo a ±0,06 in OKLab perché dipende dall’esposizione. Per questo si avvicina a quella dei palazzi descritti a mano.

**Dalle foto al muro.** Ogni edificio pesca una tinta osservata nella sua zona ed epoca. Otto osservazioni equivalenti arrivano dalle zone e dalle epoche vicine, così le caselle con poche foto somigliano alle altre invece di essere inventate. La zona est ha solo 9 palazzi, quella nord quasi soltanto l’epoca 1971–2000. Tre regole tengono la città entro la saturazione delle foto:

- una tinta vista su meno di cinque palazzi si smorza finché altri quattro le somigliano;
- oltre 0,05 di croma si conserva il 60% dell’eccesso, perché il sole delle 9 ne aggiunge fino a 0,03;
- i neutri sono appena caldi e i verdi si fermano a 0,045. Azzurro e viola in foto sono quasi sempre ombra o foschia.

Una tinta scura o satura che regge su una casa pesa troppo su un palazzo intero. Fra 500 e 1400 m² di muro la chiarezza minima sale quindi da 0,62 a 0,75 e la croma massima scende da 0,1 a 0,055. Le soglie sono scelte a occhio sulle viste fisse, non contate.

Due edifici entro 30 m non ricevono la stessa tinta, se la zona ne offre altre. Letture da foto, correzioni per ID, capannoni e tetti restano com’erano. Piazza Loreto e via Misasi (`profile.hold`) conservano le regole precedenti in attesa delle [riprese](foto-citta/loreto-misasi.md).

**Anche i dettagli** seguono il conteggio: persiane marroni in quattro casi su cinque e bianche in uno su cinquanta, tapparelle marroni in circa metà, parapetti pieni nel 45% dei balconi 1946–1970 e nel 75% dopo il 1971, cornici chiare su quattro muri colorati su dieci e su tutti quelli molto saturi. Le persiane bianche erano l’8%: viste da lontano sembravano riquadri vuoti. Ogni anta ha ora un telaio più chiaro delle stecche e un’ombra sul muro. Oltre una trentina di metri si distingue il telaio, non la singola stecca. Nei palazzi in mattoni il laterizio riempie le campate, mentre fianchi, pilastri e parapetti pieni sono di intonaco chiaro.

**Verifica.** Un quarto delle foto, scelto prima di leggere i colori, non entra nelle frequenze: 74 palazzi. La distanza è quella di Wasserstein fra le distribuzioni, a parità di zona ed epoca. Per le famiglie di tinte è metà della somma degli scarti fra le quote.

| Distanza dalle foto tenute da parte | Prima | Dopo |
|---|---|---|
| Chiarezza dei dati | 0,100 | 0,041 |
| Croma dei dati | 0,0047 | 0,0056 |
| Famiglie di tinte nei dati | 0,09 | 0,06 |
| Chiarezza resa al sole, 61 muri | 0,150 | 0,095 |
| Croma resa al sole, 61 muri | 0,0078 | 0,0050 |
| Famiglie di tinte rese al sole, 61 muri | 0,15 | 0,19 |

Il limite sui muri grandi allontana un poco i dati dalle foto: prima di introdurlo la chiarezza distava 0,031 e la croma 0,0036. È una scelta per l’aspetto delle vie. Le tre righe della resa al sole sono precedenti e non sono state rimisurate.

Il difetto principale era la chiarezza, non la mancanza di colore: i muri avevano chiarezza mediana 0,88 contro 0,79 nelle foto. In pieno sole la compressione delle luci di `src/daylight.ts` schiarisce ancora i muri chiari e ne dimezza la croma. L’ultima riga peggiora perché la luce calda del mattino tinge i neutri: nelle foto il bilanciamento della fotocamera la toglie.

| Prima | Dopo |
|---|---|
| ![Via Galluppi prima](volo/tinte/galluppi-alto-prima.jpg) | ![Via Galluppi dopo](volo/tinte/galluppi-alto-dopo.jpg) |
| ![Città moderna prima](volo/tinte/piedi-corso-1-prima.jpg) | ![Città moderna dopo](volo/tinte/piedi-corso-1-dopo.jpg) |
| ![Dall’alto prima](volo/tinte/volo-corso-1-prima.jpg) | ![Dall’alto dopo](volo/tinte/volo-corso-1-dopo.jpg) |

Dove una foto mostra bene la casa, il suo colore prende il posto di quello estratto. Sul Crati, a valle del ponte dei Pignatari, il primo palazzo era arancio e nella [foto del 2024](https://commons.wikimedia.org/wiki/File:Cosenza,_Calabria,_Italia_%F0%9F%87%AE%F0%9F%87%B9_-_Urban_River.jpg) è grigio e consumato; quello accanto è giallo. [Come aggiungere un muro](materiali.md#coperture-e-acque-dei-fiumi)

| Tinta estratta | Tinta letta nella foto |
|---|---|
| ![Lungo Crati con le tinte estratte](volo/tinte/crati-prima.jpg) | ![Lungo Crati con le tinte lette](volo/tinte/crati-dopo.jpg) |

Il campo `escluse` del censimento elenca le foto scartate: schermate di panorami stradali e un fotoinserimento.

## Campate, balconi e piani terra contati sulle foto

Lo stesso [censimento](../scripts/colori_censimento.json) dice come sono fatte le facciate: per ogni palazzo la fila di aperture di un piano tipico (`alzato`), quella dell’ultimo piano se è diversa, il piano terra, il numero di piani e, dove la foto è abbastanza frontale, la larghezza di una campata e l’altezza del piano terra. Sono leggibili 244 file e 155 piani terra su 287 palazzi. La seconda fonte sono 140 fronti di 92 palazzi già descritti a mano fra Corso Mazzini, via Isonzo, piazza della Riforma e piazza Duomo (`descritti`), con la lunghezza in metri.

```sh
node --experimental-strip-types scripts/frequenze.mjs              # frequenze per zona ed epoca
node --experimental-strip-types scripts/frequenze.mjs --esporta    # scrive src/osservati.ts, da cui pesca il generatore
npm run metro -- facciate                                          # salva i muri generati in .cache/metro/muri.json
node --experimental-strip-types scripts/frequenze.mjs --verifica   # distanza dalle foto tenute da parte
node --experimental-strip-types scripts/frequenze.mjs --prova      # palazzi già descritti, nascosti e inventati di nuovo
```

| Epoca | Palazzi | Campate con balcone | Logge | Finestre | Cieche | Fronti con piano terra | Negozi | Ingressi | Finestre |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Fino al 1945 | 117 | 65% | 0 | 30% | 3% | 92 | 53% | 14% | 24% |
| 1946–1970 | 84 | 56% | 5% | 35% | 2% | 63 | 73% | 8% | 17% |
| 1971–2000 | 27 | 46% | 14% | 26% | 7% | 12 | 55% | 4% | 37% |
| Dopo | 8 | 11% | 43% | 37% | 6% | 3 | 44% | 13% | 31% |

Media dei fronti principali, senza le foto tenute da parte e senza uffici, scuole e chiese. Il resto sono finestrelle, portefinestre a filo, portici e tratti ciechi. Nel centro storico i negozi sono il 35% delle aperture a terra. Una campata è larga in media quanto è alto un piano, in tutte le epoche. Il piano terra è più alto degli altri del 20–29%. Sui fronti fotografati non ci sono autorimesse.

**Lettura.** Quattro lettori, agenti che non vedevano le annotazioni del censimento, si sono divisi le 120 foto e hanno contato sui ritagli ingranditi. Undici palazzi riletti a parte danno lo stesso numero di campate in cinque casi e una di differenza in sei, con uno scarto medio di 0,11 sulla quota di balconi. I balconi annotati insieme alle tinte concordano in 212 palazzi su 239. Molte differenze sono logge e ringhiere a filo. Angoli e proporzioni sono stimati a occhio: la larghezza delle campate si usa solo entro 50° dalla perpendicolare e il suo scostamento dalla media si riduce del 40%.

**Dalle foto al muro.** Un fronte pesca un’osservazione della sua zona ed epoca, con otto equivalenti dalle caselle vicine come per le tinte. Contano di più i palazzi con un numero di piani simile e le file abbastanza lunghe. I palazzi descritti a mano valgono metà, perché molti compaiono anche nelle foto. La fila osservata si accorcia, si ripete o si specchia sulle campate del muro.

- **Fronte principale e secondari.** Nei palazzi descritti i fronti sulle vie laterali hanno meno balconi (37% contro 50% prima del 1945, 31% contro 52% dopo) e meno negozi. Il fronte principale è quello più lungo, o sulla strada più larga, e ha sempre un ingresso. Prima ogni fronte ne aveva uno.
- **Negozi per via.** Fra due palazzi descritti della stessa epoca la quota di negozi differisce di 0,19 entro 150 m e di 0,47 oltre 400 m. Sette volte su dieci un edificio segue quindi la sua via. Le foto ritraggono soprattutto strade commerciali: sulle strade sotto i 6,4 m e per i fronti a più di 8 m dal ciglio il peso dei negozi si riduce. **Questi fattori sono una stima.** Nel centro storico due archi su tre diventano porte di bottega chiuse e le vetrine non superano 4 m.
- **Altezza dei piani.** Il piano terra osservato è lo stesso su tutti i muri di un edificio, così le solette si incontrano agli angoli.
- **Tratti ciechi.** Mai due campate cieche accanto, al massimo una su cinque.

Le letture da foto hanno sempre la precedenza. Piazza Loreto e via Misasi conservano le regole precedenti: i loro 229 volumi, costruiti da soli, hanno gli stessi triangoli di prima su computer e telefono.

**Verifica.** Il confronto usa gli stessi 74 palazzi tenuti da parte per i colori, scelti prima di leggere: 57 file, 38 piani terra e 37 larghezze di edifici residenziali. Ognuna si confronta con i fronti principali generati su strada della sua zona ed epoca, con al più un piano di differenza.

| Distanza dalle foto tenute da parte | Foto | Prima | Dopo | Distanza prima | Distanza dopo |
|---|---:|---:|---:|---:|---:|
| Larghezza delle campate, in piani | 1,06 | 0,93 | 1,03 | 0,140 | 0,090 |
| Tipi di campata | | | | 0,174 | 0,059 |
| Quota di campate con balcone | 51% | 40% | 53% | 0,143 | 0,022 |
| Fronti senza balconi né logge | 23% | 24% | 25% | 0,011 | 0,027 |
| Tipi di apertura a terra | | | | 0,299 | 0,302 |
| Gli stessi, su strade da 6,4 m in su | | | | 0,302 | 0,209 |
| Quota di negozi | 44% | 25% | 26% | 0,184 | 0,182 |
| Altezza del piano terra, in piani | 1,19 | 0,99 | 1,06 | 0,205 | 0,131 |

**Il piano terra non si avvicina alle foto nell’insieme**, solo sulle strade larghe: senza ridurre i negozi nelle vie minori la distanza scenderebbe a circa 0,26, ma quasi metà dei fronti su strade residenziali diventerebbe commerciale. L’altezza del piano terra resta sotto quella osservata dove il volume è basso. I conteggi di prova sono stati consultati più volte durante il lavoro, quindi non sono una verifica alla cieca.

**Prova sui vicini.** Per la [#158](https://github.com/CarloLucibello/Cosenza3d/issues/158) cinque palazzi già descritti, scelti prima di vedere i risultati, sono stati nascosti e inventati di nuovo in quattro varianti. A è il generatore di prima, B pesca dai palazzi descritti più vicini della stessa epoca (il peso scende a un terzo in 150 m), F dalle frequenze per zona ed epoca.

| Scarto medio dal vero | Campate | Quota di balconi | Piano terra |
|---|---:|---:|---:|
| Cinque palazzi, A | 0,17 | 0,39 | 0,23 |
| Cinque palazzi, B | 0,13 | 0,35 | 0,37 |
| Cinque palazzi, F | 0,16 | 0,41 | 0,37 |
| Tutti i 91 descritti, A | 0,29 | 0,37 | 0,48 |
| Tutti i 91 descritti, B | 0,17 | 0,38 | 0,36 |
| Tutti i 91 descritti, F | 0,17 | 0,42 | 0,45 |

**Sui cinque palazzi i vicini non vincono**: si avvicinano un poco su campate e balconi, ma sbagliano di più il piano terra in tutti e cinque i casi. Per questo il peso dei vicini non è nel gioco. Estesa a tutti i descritti la prova dà ragione a B su campate e piano terra, non sui balconi: due palazzi della stessa epoca entro 150 m hanno quote di balconi diverse quanto due lontani. Va ripetuta quando ci saranno altre strade descritte.

**Nemmeno F vince la prova sui cinque.** Lo scarto dal singolo palazzo premia chi disegna sempre la facciata media. Togliendo metà della differenza fra due varianti, sui 91 palazzi F scende a 0,11, 0,21 e 0,25 contro 0,29, 0,29 e 0,40 di A. Le frequenze sono nel gioco perché la città nel suo insieme somiglia di più alle foto, non perché indovinano la facciata di un singolo edificio.

| Prima | Dopo |
|---|---|
| ![Corso Telesio prima](volo/campate/telesio-prima.jpg) | ![Corso Telesio dopo](volo/campate/telesio-dopo.jpg) |
| ![Via Panebianco prima](volo/campate/panebianco-prima.jpg) | ![Via Panebianco dopo](volo/campate/panebianco-dopo.jpg) |
| ![Zona ovest prima](volo/campate/ovest-4-prima.jpg) | ![Zona ovest dopo](volo/campate/ovest-4-dopo.jpg) |

**Difetti corretti insieme.** Le logge hanno un parapetto, un muro di fondo e una portafinestra: prima il fondo era tutto vetro. Le case vecchie hanno portoni di legno pieno, con vetro e ferro solo nella lunetta. Sui fronti fra 4 e 7,5 m, e sul telefono in tutte le case basse, le portefinestre si aprivano nel vuoto: ora hanno il balcone, sul telefono solo le case su strada. Un balcone a meno di 2,1 m dal suolo diventa una ringhiera a filo. Le insegne delle vetrine ad arco non sono più tutte uguali.

**Limiti.** Le zone est e nord hanno 3 e 13 file, l’epoca dopo il 2000 otto palazzi: lì i fronti somigliano alle caselle vicine. Le finestre davanti a un balcone condiviso diventano portefinestre e due balconi accostati si uniscono. Sul posto, una via laterale fotografata di rado può essere diversa da ciò che si vede qui.

## Cosa può correggere una foto

Se una fila fotografata contiene un balcone singolo o continuo, il gioco lo disegna anche dove la scheda dell’edificio suggeriva una parete senza aggetti. Fra i piani sotto l’ultimo, la lettera del balcone ha la precedenza nella colonna. I bit delle eccezioni permettono così di conservare ai singoli piani anche finestre, ringhiere a filo e tratti ciechi. Resta il limite di luce libera sopra la strada. [Le prime 25 pareti](places/piazze-e-botteghe.md)

La [Regia](regia.md) ricava dalle foto `floors`, `bayWidths` e `rows` e li aggiunge al file dopo la tua conferma. Per i [fronti bassi letti da due pose](regia.md#fronti-bassi-da-verificare) può aggiungere anche `ground`. Il solo piano terra ha `floors: 0` e `rows: []`. Il generatore usa il numero di piani osservato per calcolare l’interpiano e mantiene il limite imposto dal terreno in salita. Dispone le campate nell’ordine della foto anche quando il contorno è percorso al contrario. Se manca `ground`, restano attivi i controlli sulle soglie e sulle ripetizioni degli ingressi.

Il file facoltativo `public/data/prospetti.json` ha la forma

```json
{ "1b6a9a1c1e584bd9-0": { "1": { "wall": "#c9a27a", "floors": 4, "ground": "SPSGW", "rows": ["WBWBW", "WBWBW", "WBWBW", "WDWDW"] } } }
```

La chiave esterna è l'id della sagoma (vale anche per le sue parti `:1`, `:2`), la chiave interna l'indice del lato nel contorno. Ogni campo si può dare da solo.

- Il **colore** (`wall`) cambia subito il muro, e i muri vicini restano diversi.
- I **piani** (`floors`) fissano il numero di file; senza `rows` le lettere sono inventate.
- Il **piano terra** (`ground`) e le **file di aperture** (`rows`) fissano il numero di campate: le larghezze, se mancano, sono rese uguali e scalate alla lunghezza del muro.
- Con `bayWidths` si dà il ritmo misurato.

Il gioco legge il file quando costruisce la città (`scripts/cantiere.mjs`, `leggiProspetti` in `src/citta.ts`): dopo averlo cambiato basta ripetere la build. Se un campo è fuori misura (lettere mancanti, larghezze che non sommano alla lunghezza) viene completato o riscalato.

Anche le case con una bottega di Corso Telesio usano questo generatore e le sue letture. I modelli delle botteghe di [`shops.ts`](../src/walk/shops.ts) stanno al centro del muro, davanti a campate lasciate cieche, e spariscono dove una foto ha letto il piano terra o dove il fronte ha un modello suo. Restano le botteghe documentate.

Il record di una campata contiene piani fino a 3,95 m. Per i palazzi con piani più alti serve un fronte in [`prospetti.ts`](../src/places/fronti/prospetti.ts), altrimenti sopra il piano terra resta una fascia vuota.

## Rilievo da vicino

[`prospettoAperture.ts`](../src/prospettoAperture.ts) ricava i contorni dalla campata già impacchettata. Quote, verso del muro, altezze interpiano e soglie vengono quindi dalle stesse misure usate dallo shader. Le aperture che escono dalla parete della campata si disegnano con lo shader. Le campate cieche restano piene.

[`rilievi.ts`](../src/rilievi.ts) ritaglia le pareti e costruisce stipiti, archi, architravi, fondi delle logge, telai e davanzali. Vetri e ante stanno in fondo all’imbotte. Sul vetro il materiale disegna riflessi, tende e interni a partire dalla nuova posizione. Davanti a un androne il primo mezzo metro di pareti e soglia ha geometria, poi lo shader prosegue fino al fondo del vano. Le collisioni seguono la sagoma esterna del fabbricato.

| Parte | Stima |
|---|---|
| Finestre | Vetro arretrato di 24 cm nei palazzi, 34 cm nelle case più vecchie, 12 cm nei capannoni e 5 cm nelle verande |
| Telaio | Fino a 5,2 cm di larghezza, con vetro circa 2 cm dietro lo spigolo |
| Davanzale e soglia | Sporgenza fra 6 e 10 cm e spessore di circa 6 cm |
| Vetrine e portoni | Cavità fra 18 e 22 cm per vetrine e porte, 17 cm per le autorimesse |
| Loggia | 1,35 m dal filo della facciata al telaio di fondo |

Le stime seguono gli scorci delle finestre e delle serrande in [via Galluppi](riferimenti/quartieri-centro.json) (`qc-230500`, pubblicata nel 2024). Per le soglie in pietra, le logge e le pareti degli androni si usano le foto [di via Isonzo](riferimenti/via-isonzo.json) (`isonzo-alimentari-2026`, `isonzo-clinica-santoro-2026` e `isonzo-corte-androne-2026`, pubblicate il 3 maggio 2026). I [portoni in pendenza](accessi.md#riferimenti-e-stime) usano le fasce orizzontali definite dal terreno della scena. Le nuove misure sono stime di tipo costruttivo, valide per i muri generici. Le letture fotografiche regolano i campi del prospetto già disponibili.

Sul computer il passaggio al rilievo inizia a 115 m dal settore da 250 m, e a 130 m dal blocco da 1 km le campate si dividono nei settori più piccoli. Sul telefono il rilievo arriva a 70 m in celle da 83 m: attorno, i muri restano piatti nei quadrati più grandi che non contengono celle vicine, da 250 m, 500 m e 1 km, con soglie a 74, 78 e 82 m. Oltre 600 m, dove una finestra è più piccola di un pixel, il telefono disegna muri nudi del colore medio (`bareWalls` in [`buildings.ts`](../src/buildings.ts)). Quando arrivano pareti forate e imbotti, i [passaggi graduali dei blocchi](blocchi.md#passaggi-di-dettaglio) li fanno comparire insieme. Durante l’attesa si vede il prospetto calcolato dallo shader. Le ombre della città usano la mesh da 1 km, sul telefono i muri nudi, e il materiale legge l’ombra esterna all’imbocco della cavità. [Costo sul telefono](prova-di-volo.md#facciate-in-rilievo)

## Vetrine, portoni e serrande

Guardando una vetrina di scorcio si vedono la parete laterale, il fondo, il soffitto o il pavimento. Lo shader segue il raggio di vista dal vetro fino alla prima superficie del vano. Le merci sugli scaffali, i banconi e gli oblò delle lavanderie restano solidali con quella superficie. La porta vetrata arriva alla soglia e il pannello alto 36 cm copre solo la parte fissa. Anche il telefono calcola la prospettiva. Si riusano le campate e le insegne esistenti, senza aggiungere texture o geometria.

Le [foto di via Isonzo](riferimenti/via-isonzo.json) pubblicate il 3 maggio 2026 mostrano guide e lamelle, portoni tra le serrande, soglie e telai metallici (`isonzo-fronte-negozi-chiusi-2026`, `isonzo-alimentari-2026`). Lo [scorcio di via XXIV Maggio](riferimenti/traverse-del-corso.json) del 25 ottobre 2009 (`maggio-serrande`) serve a confrontare le proporzioni lungo la strada. Gli esercizi e gli arredi interni sono di fantasia. Si stimano soglia di 7 cm, telaio di 5,8 cm, rientro di 22 cm per i vetri, 20 cm per i portoni e 17 cm per i garage. La profondità del vano varia fra 2,8 e 4,4 m. Gli ingressi restano chiusi e le collisioni delle case rimangono quelle delle sagome.

I quattro numeri interi di una campata occupano fino a 24 bit ciascuno. Passano al frammento senza interpolazione. Sommando 0,5 prima della conversione a intero si perdeva il bit meno significativo per i valori dispari da 8.388.609 in su. Potevano cambiare l’insegna o la lettera di un’apertura. Ora la conversione è diretta.

## Balconi, vetri e androni

I piccoli aggetti in pietra con ringhiere scure di [via Isonzo](riferimenti/via-isonzo.json) (`isonzo-vista-strada-edifici-2026`) e il ritmo di frontalini chiari e corrimani in [via Galluppi e via Misasi](riferimenti/quartieri-centro.json) (`qc-230500`, `misasi-traffico-2018`) guidano le proporzioni. La foto di via Galluppi è del 2024, quella di via Misasi del 2018. Servono per le [famiglie di facciate](places/facciate-per-epoca.md). Misure, disegno dei ferri e materiali sono stime, possono differire da quelli sul posto.

La [maschera dei parapetti](../src/parapetti.ts) vale anche per le ombre. Tre disegni di ferro si distinguono per passo delle aste, anelli e traversi. I parapetti in cemento e in mattoni hanno una copertina, uno spazio sotto il corrimano e colature lungo i giunti. Il vetro lascia intravedere il balcone. Il modulo si ripete un numero intero di volte su ogni lato, così agli estremi rimane un montante. Sui palazzi si stimano 19 cm per la soletta, 1,02 m per la protezione, circa 13–20 cm fra le aste e corsi di 6,5 cm per il laterizio.

Sul telefono i balconi generati che prima diventavano pieni conservano questi sei disegni. Restano le semplificazioni nella scelta dei balconi da costruire. Per i balconcini delle case con facciate dipinte, la stessa maschera sostituisce le singole aste. Le solette e i muretti scrivono la profondità. I ferri e i vetri la leggono soltanto, altrimenti le ombre calcolate sullo schermo lasciano una trama a scacchi sul muro dietro le aste.

I vetri riprendono il panorama del cielo già in memoria con la rotazione dell'ora di gioco. Le tende arretrano di 15 cm rispetto all'infisso. Il riflesso della strada resta approssimato da una tinta. Nei portali a due ante e negli androni il pavimento, lo zoccolo e la porta sul fondo seguono la prospettiva dietro la soglia. Si stimano 8 cm per la soglia e 1,85 m fino alla porta. Il riferimento per pareti e pavimento è `isonzo-corte-androne-2026`. Il vano resta chiuso alla vista sul fondo e le collisioni restano sul muro esterno.

## Ripetizioni entro 100 m di strada

`npm run metro -- facciate` costruisce la città su computer e registra le campate che entrano effettivamente nei blocchi, con le correzioni per pendenza. Confronta i fronti di [identità diverse](ontologia.md), anche quando condividono la sagoma di origine. Esclude le parti di uno stesso edificio. Salva in `.cache/metro/facciate.json` gli ID degli edifici e delle parti delle coppie ripetute, i lati, le proiezioni sulla strada e la distanza.

- Si proietta il centro di ogni fronte verso la strada più vicina fra quelle larghe almeno 3,5 m. Si cerca da 2 m davanti al muro. Il bordo deve trovarsi entro 16 m dal muro e l’asse entro 60° dalla normale uscente.
- Si seguono le polilinee stradali nelle due direzioni, anche attraverso incroci con un vertice comune. Contano le coppie a distanza al massimo 100 m lungo la rete, anche su lati opposti della strada. Un muro può comparire in più coppie.
- Si confrontano da sinistra a destra le colonne di aperture dal suolo all’ultimo piano, comprese le eccezioni decodificate dallo shader. A parità di lettere si confrontano le larghezze delle campate arrotondate al decimetro. Colore, posizione delle tapparelle e insegne diverse non bastano a distinguere due fronti.

Su un fronte di una o due campate, `ingresso` confronta il disegno con quelli già costruiti entro 100 m di strada. Se trova una ripetizione, conserva l’asse dell’ingresso e cerca una variante compatibile con l’epoca e la larghezza della campata. Rispetta le letture da foto, le pareti cieche e le soglie in pendenza. Se le varianti sono esaurite conserva il portone iniziale.

Se un fronte di una sola campata non ha un ingresso si varia la sua unica apertura.

Il primo fronte mantiene il disegno originale. Riordinare le sagome può quindi spostare la variante da un edificio all’altro. Il computer e il telefono visitano i fronti nello stesso ordine. A ogni nuova costruzione della città `usaStrade` svuota il registro degli ingressi.

I riferimenti sono gli archi di [Piazza Duomo](riferimenti/duomo.json) (`piazza-duomo-balconi`, 2022), il portone fra le finestre con grata in [via degli Stadi](riferimenti/quartieri-ovest.json) (`qc-218404`, pubblicata nel 2023) e gli ingressi di [via Isonzo](riferimenti/via-isonzo.json) (`isonzo-fronte-negozi-chiusi-2026` e `isonzo-corte-androne-2026`). Le dimensioni sono stimate. Nelle classi E8–E10 si alternano portoni ad arco e rettangolari. Per il portale vetrato a due ante si stimano 35 cm di muro per lato e una luce fra 1,70 e 3,40 m, per l’androne una luce di 1,70 m in una campata di almeno 2,50 m. Gli ingressi non sono attraversabili.

Con le [facciate contate sulle foto](#campate-balconi-e-piani-terra-contati-sulle-foto), su 25.129 fronti generati 14.937 risultano su strada e appartengono a 4.230 edifici. Su 109.333 coppie, quelle con le stesse lettere scendono da 610 a **484**, quelle con le stesse lettere e larghezze da 3 a **zero**.

Il conteggio esclude le facciate fatte a mano e non verifica se alberi, altri edifici o arredi nascondono un muro. Le vie senza vertici condivisi restano separate anche dove si incrociano in pianta.

## Punti da tenere d'occhio

- Una campata larga più di 7,9 m non entra nella scheda: il ritmo inventato non la produce, una foto sì, e va divisa.
- I piani alti dell'edificio sono contati dall'alto: sulle pendenze il terreno nasconde i piani in basso, non quelli in alto, e le campate più a valle ne mostrano di più.
- Sul computer le copertine dei tetti piani hanno rilievo fino a 70 m dai settori.
- Le coordinate `uv` sono in metri dal bordo sinistro della campata e dal soffitto del piano terra. L’attributo `setback` dà la distanza dal filo del muro del vetro o dell’anta arretrata.
