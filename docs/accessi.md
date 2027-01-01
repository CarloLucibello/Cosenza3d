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
- Dove nessuna di queste scale entra si provano dei [gradini bassi davanti alla porta](#gradini-bassi-davanti-alla-porta).
- L’ultimo gradino può proseguire con una fascia di lastre fino al marciapiede o al ciglio entro 5 m. Si verifica il bordo su tre linee, lungo l’asse e ai due lati. Terra, ghiaia, erba e incolto devono coprire almeno metà dei campioni lungo la fascia e almeno metà nei primi 40 cm. Le lastre seguono il terreno con pendenze fino al 40% lungo il percorso e al 32% di traverso. La larghezza arriva a 1,24 m. Posizione, materiale e misure dei raccordi sono stime orientate dalle foto delle soglie e dei passaggi pavimentati.

## Gradini bassi davanti alla porta

Il ripiego per portoni, portali, ingressi e portici la cui soglia resta oltre 36 cm sopra il terreno. Si costruisce dopo le altre scale, che restano identiche. Forme e misure sono stime, non un rilievo di queste case.

- Uno o due gradini larghi quanto la porta disegnata, più 20 cm per lato dove c’è posto, profondi 60 o 90 cm in tutto. Le alzate sono uguali, da 8 a 18,6 cm, e contano fino a 4,5 cm sopra la base dell’apertura, come il pianerottolo delle altre scale. Nessuna faccia scoperta supera 35 cm e a 55 cm dal muro si sta entro 35 cm dalla soglia.
- Il terreno, sia calpestato sia disegnato a maglie di 5 m, non può coprire una pedata per più di 3 cm: dove sale di traverso al fronte il gradino non si fa, invece di lasciare un cuneo.
- Stanno a 8 cm o più dalla carreggiata, non coprono per 1,3 m il fronte di altre aperture dei muri generati e non attraversano edifici, arredi, alberi, suoli modellati o altre scale.
- La pietra è grigia e mai di tono più chiaro del muro, con il bordo consumato e le alzate scure perché si leggano all’ombra.

Misure su `main` a `eb78b9e`, senza e con questa modifica.

| Stesse 40.124 aperture stimate, computer · telefono | Senza i gradini bassi | Con |
|---|---:|---:|
| Salto alla soglia oltre 36 cm | 676 · 676 | 546 · 546 |
| Punto impraticabile | 207 · 207 | 207 · 207 |
| Scale | 233 · 233 | 363 · 363 |
| Aperture servite | 419 · 419 | 549 · 549 |
| Triangoli | 63.574 · 62.614 | 68.212 · 67.252 |
| Collisioni compresse, byte | 6.763 · 9.872 | 11.332 · 11.386 |

Apertura per apertura 130 soglie rientrano nei 36 cm, nessuna ne esce o perde il varco e le 1.656 pedate delle altre scale restano identiche. [Quattro porte prima e dopo](volo/gradini-bassi/gradini.jpg), le prime di un’estrazione con seme 2028.

Restano dei limiti. Il gradino porta alla porta, non alla strada: per 120 dei 130 non si trova un marciapiede o un ciglio entro 5 m in linea retta. Sui muri ocra o scuri, col sole radente, la pedata può risultare più chiara del muro.

## Controllo ripetibile

```sh
node --experimental-strip-types scripts/accessi.mjs
node --experimental-strip-types scripts/accessi.mjs --telefono
node --experimental-strip-types tests/accessi.test.mjs
```

[La misura](../scripts/accessi.mjs) apre due volte le collisioni compresse della stessa città, con e senza i nuovi accessi. Tiene fissi il terreno, le finestre sulle scarpate e tutti gli altri ostacoli. Prova un punto a 55 cm dal muro, al centro di ogni campata. La tabella riporta la misura sulle 33.200 aperture precedenti all’estensione a Rende.

| Misura | Senza raccordi | Prima, computer · telefono | Ora, computer · telefono |
|---|---:|---:|---:|
| Punto impraticabile | 710 | 709 · 709 | 709 · 709 |
| Punto praticabile con salto alla soglia oltre 36 cm | 733 | 563 · 562 | 551 · 551 |
| Scale | 0 | 189 · 190 | 200 · 200 |
| Aperture servite | 0 | 292 · 293 | 304 · 304 |

La prova segue l’asse delle 200 scale da 50 cm davanti alla porta fino a 35 cm oltre l’ultimo gradino, con passi di massimo 14 cm. Il salto massimo misurato è di 26 cm, entro i 36 cm ammessi dal [movimento a piedi](../src/walk/motion.ts). Da lì, cercando marciapiede o ciglio entro 5 m, il controllo trova 141 arrivi percorribili in linea retta su computer e 142 su telefono. Le tre fasce di lastre coprono 9,9 m, con due arrivi al marciapiede e uno al ciglio. Il controllo percorre ogni raccordo anche sui due lati.

Le geometrie sommano 31.992 triangoli su computer e 31.342 su telefono nell’intera città e sono visibili rispettivamente entro 150 e 85 m dai settori. Le collisioni occupano circa 11 kB in più su computer e 10 kB su telefono rispetto alla stessa città senza raccordi.

Con i piani terra [contati sulle foto](prospetti.md#campate-balconi-e-piani-terra-contati-sulle-foto) le scale diventano 216 per 386 aperture. Con le regole precedenti la stessa città ne ha 213 per 327. Nessuna è interrotta e il salto massimo è di 25 cm su computer e telefono. I lampioni stanno ad almeno 60 cm dai vialetti lastricati.

La misura sulle scale segue la direzione del portone. Restano da verificare le scale parallele alle facciate e le soglie su terreni troppo ripidi o con ostacoli.

## Dalla soglia al marciapiede

### Città senza auto

La scena è senza auto su computer e telefono, anche nelle vie con file inserite a mano e sul piazzale di Vaglio Lise. Le 97 file di stalli e le corsie di manovra escono nella stessa tabella delle strade della v0.0.95. I lampioni generici ora vengono posizionati indipendentemente dalle file di sosta. [Stalli](stalli.md)

| Stesse aperture e stessi limiti di ricerca | v0.0.95 | Senza auto |
|---|---:|---:|
| Punti centrali impraticabili su 39.563 aperture | 407 | 194 |
| Aperture senza varco laterale o centrale | 533 | 426 |
| Arrivi su 2.352 aperture, entro 10 m in avanti e 5,04 m per lato | 1.451 | 1.566 |
| Arrivi su 2.352 aperture, entro 18 m in avanti e 8,04 m per lato | 1.717 | 1.826 |
| Portoni raggiungibili fra i 130 del campione, con la ricerca estesa | 56 | 108 |

I risultati coincidono sui due profili. Tutti i percorsi e i passi carrabili già percorribili nella v0.0.95 superano di nuovo la verifica. Il generatore dei raccordi ora serve 331 aperture, contro 318. Restano 267 soglie con dislivello centrale oltre 36 cm e senza varco laterale, rispetto a 268 sulla base. [Ricerca dei percorsi](../scripts/percorsi-accessi.mjs) · [Misura della base](https://github.com/CarloLucibello/Cosenza3d/issues/16#dal-portone-alla-strada)

Sono state ricatturate le 64 viste fisse. Nelle tre coppie fotografiche esaminate da un revisore indipendente, le vedute senza auto rendono più visibili difetti già presenti. In via Isonzo l’asfalto è troppo uniforme, a Città 2000 la vegetazione dell’aiuola è troppo regolare e al civico 140 il portico ha ancora pannelli senza scritte e campate troppo simili. [Via Isonzo](volo/senza-auto/via-isonzo.jpg) · [Città 2000](volo/senza-auto/citta-2000.jpg) · [Piazzale di Vaglio Lise](volo/senza-auto/vaglio-lise.jpg)

### Controllo della sosta nella v0.0.95

Questo controllo è ripetibile dal commit della v0.0.95, quando le auto erano ancora nella scena. [Archivio](https://github.com/CarloLucibello/Cosenza3d/blob/d1b9ee404c33e53f410241d3f552abf3a3a4573f/scripts/sosta.mjs)

```sh
node --experimental-strip-types scripts/sosta.mjs
node --experimental-strip-types scripts/sosta.mjs --telefono
```

Il controllo costruisce la città due volte, prima con le posizioni iniziali e poi con la [correzione della sosta](https://github.com/CarloLucibello/Cosenza3d/blob/d1b9ee404c33e53f410241d3f552abf3a3a4573f/docs/auto-e-arredo.md#sosta-davanti-alle-aperture). Usa le collisioni compresse del gioco, comprese le scale di ciascuna versione. Salva le posizioni, gli spostamenti e gli esiti per apertura in `.cache/sosta/computer/` o `.cache/sosta/telefono/`. Si ferma con errore se si perde una soglia praticabile o un percorso trovato prima.

Il campione parte dalle 39.563 aperture stimate, incluse quelle di Rende. Prima della correzione 815 punti centrali sono impraticabili. Per isolare **621 casi** in cui l’auto fa la differenza, il controllo toglie le sole collisioni delle auto e tiene i punti che tornano liberi. In 607 casi il dislivello rispetto alla soglia è entro 36 cm. Di questi, 245 erano privi anche di un passaggio laterale con le auto presenti, fra cui 130 portoni dei tipi P, Q e F.

La [ricerca](../scripts/percorsi-accessi.mjs) riparte con tutte le collisioni. Prova il centro e i due lati ogni 8 cm, lasciando 45 cm dagli stipiti. Cerca prima un arrivo diretto al marciapiede o al ciglio della strada. Se serve una deviazione esplora una griglia con passi di 12 cm nelle quattro direzioni, fino a circa 10 m in avanti e 5 m per lato. Ogni passo deve essere praticabile e superare al massimo 36 cm di dislivello. Un esito negativo può dipendere dai limiti della ricerca o dalla distanza della strada.

#### Risultati del 29 dicembre 2026

Su computer e telefono i punti centrali impraticabili scendono **da 815 a 407**. Dei 408 liberati, 401 hanno anche un dislivello entro 36 cm. In Chromium, sugli stessi 621 punti, il gioco consente di atterrare alle coordinate richieste in 408 casi contro zero nella build precedente, sia su computer sia con telefono emulato. Le aperture senza un varco praticabile, nemmeno di lato, passano da 682 a 533. Le prime tre righe della tabella sono una dentro l’altra.

| Aperture | Totale | Con varco prima | Con varco dopo | Con arrivo prima | Con arrivo dopo |
|---|---:|---:|---:|---:|---:|
| Campione | 621 | 362 | 511 | 249 | 350 |
| Di cui in quota senza auto e senza varco iniziale | 245 | 0 | 146 | 0 | 95 |
| Di cui portoni P, Q e F | 130 | 0 | 76 | 0 | 47 |
| Altre aperture entro 15 m dalla vecchia o nuova posizione | 1.731 | 1.708 | 1.708 | 1.097 | 1.101 |

Sulle 2.352 aperture controllate si guadagnano **105 collegamenti** e si conservano tutti i precedenti. Dei nuovi arrivi, 58 sono al marciapiede e 47 alla strada. In 11 casi il punto liberato è già sulla superficie di arrivo. Nel campione restano 102 aperture con ostacolo, 8 con una soglia troppo alta e 161 con un varco da cui la ricerca non trova l’arrivo.

Le 16.733 autorimesse si controllano a parte. A 55 cm, 1 m, 1,5 m, 2 m e 2,5 m dal muro, lungo l’asse della serranda, si prova la quota a piedi. Tutti i 15.642 accessi inizialmente liberi sul computer e i 15.643 sul telefono restano liberi nei cinque punti. Questa prova non simula la manovra di un veicolo.
