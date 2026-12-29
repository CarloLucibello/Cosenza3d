# Accessi sulle strade in pendenza

[I palazzi](../src/palazzi.ts) registrano i portoni e le campate commerciali delle facciate stimate affacciate sulla strada. La quota parte dallo stesso valore arrotondato a 1/16 m che legge lo shader. Restano esclusi cortili, garage, capannoni, modelli speciali e [piani terra descritti dalle foto](prospetti.md).

## Riferimenti e stime

- [Corso Telesio](riferimenti/telesio.json), `telesio-balconi` dell’8 marzo 2026, mostra quanto poco spazio rimane tra le case e la via nel centro storico.
- [Via Isonzo](riferimenti/via-isonzo.json), `isonzo-vista-strada-edifici-2026` e `isonzo-alimentari-2026`, pubblicate il 3 maggio 2026, mostrano la fila dei negozi e da vicino le soglie chiare sotto le serrande.
- [Via degli Stadi](riferimenti/via-degli-stadi.json), `civico-140`, pubblicata il 28 aprile 2022, mostra la fascia pavimentata davanti agli accessi. [Piazza Duomo](riferimenti/duomo.json), `duomo-gradini` del 1º maggio 2022, mostra come i gradini orizzontali emergano dal pendio. Nel [modello della piazza](../src/duomo/piazza.ts) un’alzata misura 13,9 cm.

Le immagini orientano la scelta di forme e materiali. Posizione, numero dei gradini e corrimano di ogni nuova scala sono stime. Per le distanze si usano le sagome degli edifici, gli assi stradali e i [marciapiedi](marciapiedi.md) della scena. Le quote vengono dal [terreno](rilievo.md) già raccordato alle strade.

## Regole

Se tra 50 cm e 3 m davanti a un portone stimato il terreno cambia quota di oltre 2 m, il generatore usa una finestra. È una pendenza media superiore all’80%, limite per [chi cammina](../src/walk/footway.ts). Questo filtro riguarda 26 portoni.

[Il generatore degli accessi](../src/accessi.ts) cerca la strada di fronte e si ferma al marciapiede o al margine della carreggiata. Campate contigue con soglie distanti meno di 28 cm in quota condividono la scala e conservano ciascuna la propria quota sul pianerottolo.

- Una rampa intera copre da 1,15 a 8 m in pianta, con almeno 56 cm di dislivello. La pendenza ammessa è fra il 34% e il 62%. Per un pianerottolo condiviso o una soglia oltre il salto massimo a piedi basta il 28%. Se manca spazio si prova a superare solo il salto iniziale entro 1,65 m.
- Il pianerottolo è profondo almeno 58 cm e sale 4,5 cm sopra la base dell’apertura. Seguono fino a 17 alzate uguali di al massimo 18,6 cm con pedata di circa 25–46 cm. Una pedata di arrivo può allungarsi sul lato alto. Dove c’è spazio, oltre 1,65 m di dislivello fra i gradini estremi, si aggiungono due corrimano.
- Prima di costruire si campiona l’ingombro per scartare sovrapposizioni a edifici, arredi, auto, alberi e suoli modellati. Le soglie alte possono ripiegare sulla prima scala corta che supera questo controllo, provando da 85 a 165 cm a passi di 10 cm. La mesh e le collisioni delle scale usano gli stessi quadrilateri. I contorni percorribili delle pedate hanno un margine di 1 cm per evitare fessure dopo la compressione. Per i corrimani si arrotondano i vertici della collisione al centimetro già in fase di costruzione, così la compressione conserva il passaggio accanto ai montanti. Ogni tratto del corrimano blocca fino alla quota dell’estremo superiore.
- L’ultimo gradino può proseguire con una fascia di lastre fino al marciapiede o al ciglio entro 5 m. Si verifica il bordo su tre linee, lungo l’asse e ai due lati. Terra, ghiaia, erba e incolto devono coprire almeno metà dei campioni lungo la fascia e almeno metà nei primi 40 cm. Le lastre seguono il terreno con pendenze fino al 40% lungo il percorso e al 32% di traverso. La larghezza arriva a 1,24 m. Posizione, materiale e misure dei raccordi sono stime orientate dalle foto delle soglie e dei passaggi pavimentati.

## Controllo ripetibile

```sh
node --experimental-strip-types scripts/accessi.mjs
node --experimental-strip-types scripts/accessi.mjs --telefono
node --experimental-strip-types tests/accessi.test.mjs
```

[La misura](../scripts/accessi.mjs) apre due volte le collisioni compresse della stessa città, con e senza i nuovi accessi. Tiene fissi il terreno, le finestre sulle scarpate e tutti gli altri ostacoli. Per ciascuna delle 33.200 aperture stimate nell’area di gioco prova un punto a 55 cm dal muro, al centro della campata.

| Misura | Senza raccordi | Prima, computer · telefono | Ora, computer · telefono |
|---|---:|---:|---:|
| Punto impraticabile | 710 | 709 · 709 | 709 · 709 |
| Punto praticabile con salto alla soglia oltre 36 cm | 733 | 563 · 562 | 551 · 551 |
| Scale | 0 | 189 · 190 | 200 · 200 |
| Aperture servite | 0 | 292 · 293 | 304 · 304 |

La prova segue l’asse delle 200 scale da 50 cm davanti alla porta fino a 35 cm oltre l’ultimo gradino, con passi di massimo 14 cm. Il salto massimo misurato è di 26 cm, entro i 36 cm ammessi dal [movimento a piedi](../src/walk/motion.ts). Da lì, cercando marciapiede o ciglio entro 5 m, il controllo trova 141 arrivi percorribili in linea retta su computer e 142 su telefono. Le tre fasce di lastre coprono 9,9 m, con due arrivi al marciapiede e uno al ciglio. Il controllo percorre ogni raccordo anche sui due lati.

Le geometrie sommano 31.992 triangoli su computer e 31.342 su telefono nell’intera città e sono visibili rispettivamente entro 150 e 85 m dai settori. Le collisioni occupano circa 11 kB in più su computer e 10 kB su telefono rispetto alla stessa città senza raccordi.

La misura fino alla strada segue la direzione del portone. Un punto occupato, per esempio da un’auto, può avere un passaggio di lato. Restano da verificare le scale parallele alle facciate e le soglie su terreni troppo ripidi o con ostacoli.
