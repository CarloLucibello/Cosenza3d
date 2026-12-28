# Accessi sulle strade in pendenza

[I palazzi](../src/palazzi.ts) registrano i portoni e le campate commerciali delle facciate stimate affacciate sulla strada. La quota parte dallo stesso valore arrotondato a 1/16 m che legge lo shader. Restano esclusi cortili, garage, capannoni, modelli speciali e [prospetti letti dalle foto](prospetti.md).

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
- Prima di costruire si campiona l’ingombro per scartare sovrapposizioni a edifici, arredi, auto, alberi e suoli modellati. La mesh e le collisioni usano gli stessi quadrilateri. I contorni percorribili delle pedate hanno un margine di 1 cm per evitare fessure dopo la compressione. Per i corrimani si arrotondano i vertici della collisione al centimetro già in fase di costruzione, così la compressione conserva il passaggio accanto ai montanti. Ogni tratto del corrimano blocca fino alla quota dell’estremo superiore.

## Controllo ripetibile

```sh
node --experimental-strip-types scripts/accessi.mjs
node --experimental-strip-types scripts/accessi.mjs --telefono
node --experimental-strip-types tests/accessi.test.mjs
```

[La misura](../scripts/accessi.mjs) apre due volte le collisioni compresse della stessa città, con e senza i nuovi accessi. Tiene fissi il terreno, le finestre sulle scarpate e tutti gli altri ostacoli. Per ciascuna delle 33.200 aperture stimate nell’area di gioco prova un punto a 55 cm dal muro, al centro della campata.

| Misura | Senza raccordi | Con raccordi |
|---|---:|---:|
| Punto impraticabile | 710 | 709 |
| Punto praticabile con salto alla soglia oltre 36 cm | 733 | 563 |
| Punto impraticabile fra le 292 aperture servite | 1 | 0 |
| Salto oltre 36 cm fra le 292 aperture servite | 170 | 0 |

La tabella si riferisce al computer, con 189 raccordi e 1.363 pedate inclusi i pianerottoli. Sul telefono gli ostacoli presenti sono diversi. Si riesce a realizzare una scala in più, per 190 raccordi, 1.376 pedate e 293 aperture servite. Le soglie con un salto oltre 36 cm scendono da 733 a 562. La prova segue l’asse di ciascuna scala da 50 cm davanti alla porta fino a 35 cm oltre l’ultimo gradino, con passi di massimo 14 cm. Si ferma con errore se il percorso è interrotto o supera i 36 cm ammessi dal [movimento a piedi](../src/walk/motion.ts). Nessuna interruzione, salto massimo 25 cm compreso l’arrivo al suolo.

Le geometrie sommano 30.858 triangoli su computer e 30.280 su telefono nell’intera città, visibili rispettivamente entro 150 e 85 m dai settori. Le collisioni compresse crescono di 11 kB su computer e 9 kB sul telefono.

Il controllo misura l’accesso immediato. Un punto occupato, per esempio da un’auto, può avere un passaggio di lato. Restano da verificare i percorsi fino all’altro lato della strada, le scale parallele alle facciate e le soglie su terreni troppo ripidi o con ostacoli. Le porte restano chiuse.
