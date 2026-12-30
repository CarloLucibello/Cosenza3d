# Prospetti dei muri generati

Ogni muro dei palazzi generici, in tutta la città, ha una descrizione in dati: il `Prospetto` di `src/prospetto.ts`. Il generatore la inventa da epoca, uso, piani, lunghezza, strade e vicini. Una lettura da foto sostituisce **solo i campi osservati**: gli altri restano inventati.

## Da dove viene un muro

1. `classificaMuri` guarda la rete stradale e gli altri edifici. Un muro è un **fronte** se dà su una strada entro 16 m, oppure se è lungo (14 m o più) e dà su una strada entro 60 m o su 20 m di spazio aperto. Se nessun muro ha una strada davanti, il più lungo è il fronte. Gli altri sono **retri** se sono lunghi o opposti a un fronte, **fianchi** se sono corti. Un muro che guarda un altro muro entro 8 m può avere molte campate cieche. I cortili sono retri.
2. `completa(osservato, contesto)` produce il `Prospetto`: prima ciò che la foto ha letto, poi il resto inventato con lo stesso seme, che dipende dall'edificio e dal lato. Lo stesso contesto dà sempre lo stesso muro.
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
| `floors` | piani alti disegnati |
| `stair` | campata del vano scale, `-1` se manca |
| `shutter`, `shutterColor`, `frame` | persiane, tapparelle o niente; colore nella tavolozza dello shader; telaio bianco, crema, legno o metallo scuro |
| `balcony`, `depth` | `pietra`, `ferro`, `barre`, `pieno`, `mattoni` o `vetro`; sporgenza in metri |
| `plinth`, `plinthHeight` | `nessuno`, `pietra` (lastre sottili), `fascia`, `bugnato` (tutto il piano terra) |
| `cornice`, `top`, `bands`, `pilasters`, `sill`, `hood`, `dirt` | cornice, ultimo piano, fasce marcapiano, lesene, davanzali, architravi e sporco da 0 a 7 |

Le lettere sono quelle di `Row` in `src/corso/types.ts`. Piani alti: `W` finestra, `D` portafinestra con ringhiera a filo, `B` portafinestra con balcone proprio, `C` balcone continuo con le `C` vicine, `L` loggia, `S` nastro di vetro, `A` finestra ad arco, `.` muro cieco, `-` cieco dietro un balcone condiviso. Aggiunte: `N` finestrella del vano scale, `V` veranda chiusa. Piano terra: `S` vetrina, `P` portone, `Q` portone ad arco, `A` vetrina ad arco, `G` serranda, `H` serranda con lunetta, `O` portico, `W` finestra con grata, `F` portale, `.` muro cieco. Aggiunte: `R` autorimessa, `E` androne aperto, `X` negozio chiuso.

Le lettere di una colonna restano uguali ai vari piani, come nei palazzi veri. Lo shader riceve per ogni campata la lettera della colonna, quella dell'ultimo piano e due bit per ognuno dei sette piani sotto, che dicono se quel piano fa eccezione: la stessa, la variante (`B` diventa `D`), cieca, finestra. Una lettura da foto con piani diversi fra loro viene ridotta così.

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

## Cosa può correggere una foto

La [Regia](regia.md) ricava dalle foto `floors`, `bayWidths` e `rows` e li aggiunge al file dopo la tua conferma. Il generatore usa il numero di piani osservato per calcolare l’interpiano e mantiene il limite imposto dal terreno in salita. Dispone le campate nell’ordine della foto anche quando il contorno è percorso al contrario. Se manca `ground`, restano attivi i controlli sulle soglie e sulle ripetizioni degli ingressi.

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

Il primo fronte mantiene il disegno originale. Riordinare le sagome può quindi spostare la variante da un edificio all’altro. Il computer e il telefono visitano i fronti nello stesso ordine. A ogni nuova costruzione della città `usaStrade` svuota il registro degli ingressi.

I riferimenti sono gli archi di [Piazza Duomo](riferimenti/duomo.json) (`piazza-duomo-balconi`, 2022), il portone fra le finestre con grata in [via degli Stadi](riferimenti/quartieri-ovest.json) (`qc-218404`, pubblicata nel 2023) e gli ingressi di [via Isonzo](riferimenti/via-isonzo.json) (`isonzo-fronte-negozi-chiusi-2026` e `isonzo-corte-androne-2026`). Le dimensioni sono stimate. Nelle classi E8–E10 si alternano portoni ad arco e rettangolari. Per il portale vetrato a due ante si stimano 35 cm di muro per lato e una luce fra 1,70 e 3,40 m, per l’androne una luce di 1,70 m in una campata di almeno 2,50 m. Gli ingressi non sono attraversabili.

Su 20.418 fronti generati, 12.533 risultano su strada e appartengono a 3.450 sagome. Cambia l’ingresso di 18 fronti. Su 97.881 coppie, quelle con le stesse lettere scendono da 493 a **459**, quelle con le stesse lettere e larghezze da 23 a **4**. Le quattro coppie rimaste hanno solo finestre. La pendenza o l’altezza utile escludono un ingresso. In tre coppie manca anche il piano superiore. **L’obiettivo di zero ripetizioni resta aperto.**

Il conteggio esclude le facciate fatte a mano e non verifica se alberi, altri edifici o arredi nascondono un muro. Le vie senza vertici condivisi restano separate anche dove si incrociano in pianta.

## Punti da tenere d'occhio

- Una campata larga più di 7,9 m non entra nella scheda: il ritmo inventato non la produce, una foto sì, e va divisa.
- I piani alti dell'edificio sono contati dall'alto: sulle pendenze il terreno nasconde i piani in basso, non quelli in alto, e le campate più a valle ne mostrano di più.
- Sul computer le copertine dei tetti piani hanno rilievo fino a 70 m dai settori.
- Le coordinate `uv` sono in metri dal bordo sinistro della campata e dal soffitto del piano terra. L’attributo `setback` dà la distanza dal filo del muro del vetro o dell’anta arretrata.
