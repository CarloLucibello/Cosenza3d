# Cosenza3d

**[Gioca a Cosenza3d nel browser](https://carlolucibello.github.io/cosenza3d-play/)**

Pilota un drone sopra Cosenza direttamente nel browser: il centro storico, Corso Mazzini, Città 2000 e via degli Stadi. Puoi esplorare in volo libero o seguire due percorsi di 90 secondi: dalla confluenza del Crati e del Busento al Castello normanno-svevo, e lungo Corso Mazzini da Piazza dei Bruzi a Piazza Bilotti.

![Vista dal drone alla partenza, sopra la confluenza del Crati e del Busento](docs/volo/partenza.jpg)

## Come giocare

Serve un browser con WebGL 2. Si parte in volo libero dalla confluenza. Seleziona **Volo guidato** per seguire il percorso della zona in cui ti trovi. Puoi riprendere i comandi in qualsiasi momento usando i controlli di volo o selezionando **Interrompi**. Apri la mappa per scegliere uno dei diciassette punti di partenza.

Dal centro storico puoi volare senza interruzioni fino a Corso Mazzini e Piazza Bilotti, oppure raggiungerli dalla mappa.

Per volare nella zona ovest apri la **mappa** con **M** o tocca la minimappa. Seleziona **Città 2000 e via degli Stadi**, poi scegli la rotatoria di Città 2000, via degli Stadi, lo stadio San Vito-Gigi Marulla o il Campo Scuola. Usa la stessa mappa per tornare nel centro storico. **R** e l’icona della casa riportano alla confluenza.

![Corso Mazzini, prima e dopo il modello di palazzi, piazze e sculture](docs/volo/corso-mazzini.jpg)

[Corso Mazzini, fonti e dettagli](docs/places/corso-mazzini.md)

![La rotatoria di Città 2000 vista verso il sottopasso](docs/volo/citta-2000.jpg)

[Via degli Stadi](docs/volo/via-degli-stadi.jpg) · [Stadio, torri e Campo Scuola](docs/volo/marulla.jpg) · [Riferimenti fotografici](docs/places/via-stadi.md)

### Da computer

| Comando | Azione |
|---|---|
| W / S | Avanti e indietro |
| A / D | Spostamento laterale |
| E / Q | Sali e scendi |
| Trascinamento del mouse o frecce | Gira e inclina la visuale |
| Rotella | Inclina la visuale |
| Maiusc | Accelera |
| G | Avvia o interrompi il volo guidato |
| R | Torna alla confluenza |
| M / L | Apri la mappa / mostra o nascondi le etichette |
| P / Esc | Metti in pausa o riprendi |
| F / ? | Schermo intero, dove disponibile / guida ai comandi |

### Da telefono

Tieni il telefono **in orizzontale**. Se lo giri in verticale, il volo si ferma e riprende dallo stesso punto quando torni in orizzontale.

- Tocca **Schermo intero** (l’icona con quattro angoli in alto a destra) per entrare e toccala di nuovo per uscire, nei browser che offrono il comando.
- Su iPhone, apri il gioco in Safari e seleziona **Condividi → Aggiungi alla schermata Home**. Attiva **Apri come app web** se compare, poi avvia Cosenza3d dalla sua icona per giocare senza la barra del browser. [Guida Apple](https://support.apple.com/it-it/guide/iphone/iphea86e5236/ios)
- Muovi la leva sinistra per spostarti e quella destra per salire, scendere o ruotare. Rilascia le leve per fermarti in aria.
- Trascina un dito sul paesaggio per orientare la visuale. Tocca la mappa per cambiare partenza o l'icona della casa per tornare alla confluenza.
- Apri **Pausa → Prova prestazioni** per misurare la fluidità sul tuo dispositivo durante il volo guidato.

## Avvio in locale

Scarica il progetto da **Code → Download ZIP** ed estrai la cartella. Per avviare la demo in locale servono Node.js 22.13 o successivo, npm e un browser con WebGL 2. I dati della città sono già inclusi.

Apri un terminale nella cartella estratta ed esegui questi comandi.

```sh
npm ci
npm run dev
```

Apri nel browser l'indirizzo stampato nel terminale. Per iniziare direttamente a ovest aggiungi `?luogo=citta-2000`, `?luogo=via-degli-stadi`, `?luogo=marulla` o `?luogo=campo-scuola`.

Per provare la build locale sul telefono, collegalo alla stessa rete Wi-Fi privata del computer. Dalla cartella del progetto, dopo `npm ci`, esegui i comandi qui sotto sul computer e apri sul telefono l'indirizzo indicato accanto a **Network**.

```sh
npm run build
npm run preview -- --host 0.0.0.0
```

## Stato della demo

Il centro storico e Corso Mazzini formano un'unica area di **circa 1,8 km²**. La zona ovest aggiunge **circa 2,6 km²** e viene caricata alla prima visita. La zona ovest è separata e vi si passa dalla mappa. Intorno si vedono il resto della città e i rilievi della valle. Oltre al Duomo e al Castello, puoi raggiungere San Domenico, San Francesco di Paola, Palazzo Arnone e il Teatro Rendano dalla mappa.

Le altezze degli edifici sono stimate e molte facciate e coperture sono generate a partire dalle sagome. Le collisioni tengono conto di terreno, acqua, edifici, ponti e muri di sponda. Alberi, auto in sosta e piccoli arredi sono attraversabili.

I comandi touch sono stati collaudati in emulazione. Le prove su iPhone e Android fisici sono ancora in programma. [Rapporto di volo](docs/prova-di-volo.md)

[Vista su Piazza Duomo](docs/volo/piazza.jpg) · [Vista sulla corte del Castello](docs/volo/corte.jpg) · [Prima e dopo](docs/volo/materiali.jpg) · [Luce, materiali e riferimenti fotografici](docs/materiali.md)

## Prossimi obiettivi

- Rifinire edifici, monumenti e spazi pubblici per rendere riconoscibili i quartieri anche senza le etichette.
- Caricare i dettagli della città man mano che ci si avvicina e verificare la fluidità del volo su telefoni reali.

[Piano di lavoro](PIANO-COSENZA.md) · [Fonti e crediti](public/data/README.txt) · [Guida per chi contribuisce](AGENTS.md)
