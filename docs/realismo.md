# Rendere realistica una modifica

Metodo per le modifiche che si vedono nel gioco: studiare il luogo vero, costruire tutto in forma semplice, far criticare le catture a chi non le ha prodotte, correggere senza peggiorare il resto.

## Prima di modellare

- **Misure.** Per ogni parte annota dimensione, spessore e fonte. Cornici, telai, davanzali e lastre troppo sottili o troppo spessi si notano subito. Se un valore è stimato, scrivilo.
- **Tre distanze.** Cerca foto da lontano, a media distanza e da vicino. Da lontano si leggono volumi e colori, da vicino materiali, giunti, usura e sporco.
- **Data.** Controlla che la foto mostri lo stato di oggi: insegne, intonaci e cantieri cambiano.
- **Intorno.** Elenca ciò che nelle foto sta attorno al soggetto, come auto, vasi, fili, tende e condizionatori, e da dove arriva il sole.
- **Dettaglio.** Decidi da quale distanza si vedrà. A piedi contano pavimento, soglie, vetrine e infissi. In volo contano tetti, volumi e colori. Ciò che resta lontano può restare semplice.

## Mentre modelli

- Completa prima tutto il fronte o tutta la piazza in forma semplice, poi rifinisci. Un solo palazzo perfetto accanto a volumi vuoti non rende credibile la strada. Un aggiornamento dalle foto ricevute riguarda un fronte intero, non una serie: scegli con [`npm run raccolta -- pronti`](raccolta.md#guardare-i-casi-dubbi).
- Parti dalle superfici grandi. Un pavimento o un tetto del colore sbagliato si nota prima di qualunque particolare.
- Metti usura e sporco dove si formano: sotto davanzali e gronde, alla base dei muri, lungo i pluviali, negli angoli. Le macchie casuali servono solo a variare la tinta.
- Schiarisci appena gli spigoli consumati. Se una superficie ha riflessi strani, guarda separatamente colore e normali: sugli spigoli vivi della pietra servono normali piatte.
- Usa solo luci che esistono sul posto.

## Critica indipendente

Chi ha costruito un modello è indulgente. Prima di aprire la PR fai valutare le catture **una volta** a un subagente o a una sessione nuova. Dagli solo foto e catture, senza la descrizione della modifica e senza le note del manifesto, che compaiono anche in `.cache/confronti/README.md`.

Prepara le immagini dopo la build. L'identificativo della foto è il campo `foto` della coppia nel [manifesto](riferimenti/confronti/issue-61.json).

```sh
npm run confronti -- duomo                      # .cache/confronti/duomo.jpg
npm run riferimenti -- --scarica duomo-smith    # .cache/riferimenti/duomo/duomo-smith.jpg
```

Se il luogo non ha ancora una coppia, [aggiungila al manifesto](riferimenti/README.md#ripetere-le-inquadrature-di-un-confronto). Poi usa questo testo, seguito dall'elenco delle coppie di file:

```text
Non hai costruito tu questa scena: giudicala con severità.
Per ogni coppia confronta la foto reale con la cattura del gioco.

1. Qual è la prima cosa che rivela che l'immagine è generata?
2. Che cosa ha forma, dimensione, colore o spessore diversi dalla foto?
3. Che cosa non va nella luce?
4. Che cosa manca, che nella foto reale c'è?

Indica ogni volta il punto esatto dell'immagine e metti prima i difetti peggiori.
Niente complimenti. Non modificare nulla.
L'inquadratura è stimata: ignora i piccoli spostamenti. Se ora, stagione o
bianco e nero spiegano una differenza, dillo e non contarla come difetto.
La città è priva di persone e di auto per scelta. Ignora entrambe le assenze.
```

## Dalla critica alla correzione

1. Trasforma ogni osservazione in modifiche precise, dalla più grande. «La vetrina sembra finta» non basta: scrivi per esempio «insegna dentro la cornice, scritta in corsivo, porta fino a terra, scaffali visibili dietro il vetro».
2. Scrivi anche che cosa deve restare uguale.
3. Ripeti la stessa inquadratura e affiancala alla precedente. Ricattura anche le altre coppie della zona, perché una correzione spesso rovina qualcosa accanto.
4. Se una vista peggiora, tieni la versione precedente.
5. Riporta nell'issue i difetti che non correggi.

## Fonti

Adattato al gioco da due lavori fatti con Blender: la guida di Paul, [I Told Claude What to Build and It Made a 3D Film](https://x.com/PaulHonestly/status/2136895987386024084) (26 dicembre 2026), e le [note di lavorazione di Edinburgh Through the Lens](https://github.com/w1379/Edinburgh-Through-the-Lens/blob/main/docs/process.md), da cui viene il controllo separato di colore e normali.
