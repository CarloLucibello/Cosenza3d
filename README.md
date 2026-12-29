# Cosenza3d

**[Visita il sito di Cosenza3d](https://carlolucibello.github.io/cosenza3d-play/)** · [Gioca](https://carlolucibello.github.io/cosenza3d-play/gioca.html) · [Contribuisci](https://carlolucibello.github.io/cosenza3d-play/contribuisci.html)

Esplora Cosenza in volo o a piedi direttamente nel browser. Pilota un drone sul centro storico, lungo Corso Mazzini, su Città 2000, lungo via degli Stadi, a nord fino a Vaglio Lise e a Rende, e a est fino a Casali e al cimitero, oppure scendi a terra e percorri i vicoli fino a Piazza Duomo.

![Vista dal drone alla partenza, sopra la confluenza del Crati e del Busento](docs/volo/partenza.jpg)

## Come giocare

Dal sito scegli **Gioca**. Serve un browser con WebGL 2. La barra di caricamento avanza mentre il gioco scarica i dati e costruisce la città. Scompare quando la prima vista è pronta.

Si parte in volo libero dalla confluenza del Crati e del Busento. **Volo guidato** segue uno dei due percorsi di 90 secondi in base alla zona di partenza. Dal centro storico si arriva al Castello normanno-svevo passando davanti al Duomo. Sul Corso si va da Piazza dei Bruzi a Piazza Bilotti. Durante un giro guidato puoi guardarti intorno: dopo qualche secondo la vista torna sul percorso. Se ti muovi o premi **Interrompi** il giro si ferma, e finché resti entro 300 m **Riprendi** lo continua da dove l’hai lasciato.

Apri la mappa con **M** o tocca la minimappa per vedere tutta l’area esplorabile, passare al dettaglio di un quartiere e scegliere se andare in volo o a piedi. Tocca un luogo, sulla mappa o nell’elenco, per raggiungerlo. Se tocchi un altro punto qualsiasi il drone ti ci porta davanti, mentre a piedi parti dal punto libero più vicino.

In volo il mirino indica la direzione in cui il drone avanza a quota costante. Scompare quando quella direzione esce dall’inquadratura.

### Parti dalla tua posizione

Se sei a Cosenza, apri la **mappa** con **M** o tocca la minimappa, scegli **Localizzami a piedi** e consenti al browser di leggere la posizione. Parti dal punto rilevato o, se c’è un ostacolo, da un punto libero entro 45 m. Il gioco indica la precisione della posizione e l’eventuale spostamento. Fuori dall’area esplorabile o se la ricerca fallisce, resti dove eri.

Il gioco legge la posizione una volta per ogni richiesta e la converte sul dispositivo. Serve HTTPS o `localhost`. Per confrontare la vista con una foto, orientati verso il soggetto e scegli **Pausa → Segnala qui**. La scheda include la posizione e la direzione nel gioco. Puoi poi [allegare una foto](#contribuire-alla-ricostruzione).

[Localizzami sulla mappa](docs/volo/localizzami-mappa.jpg) · [Esempio con posizione simulata a Piazza Bilotti](docs/volo/localizzami-bilotti.jpg)

### Ora del giorno

Si parte alle 9 di mattina, con il sole che illumina la confluenza e il colle del Castello. Tocca il **sole** in alto a destra o premi **O**, poi sposta il cursore fra le 8 e le 18. Il sole segue il percorso reale su Cosenza il 22 aprile.

![La partenza alle 9, alle 13, alle 16 e alle 18](docs/volo/ora-del-giorno/ore.jpg)

### Passeggiata nel centro storico

Seleziona **A piedi** o premi **T** alla partenza per scendere sul lungofiume. Altrove, lo stesso comando cerca un punto libero vicino a dove ti trovi. Puoi camminare a **20 km/h**, attraversare i ponti Alarico e dei Pignatari e salire le scalinate del Duomo e del Teatro Rendano. **Vola** o **T** fa ripartire il drone dalla tua posizione.

Segui la linea verde sulla minimappa o seleziona **Passeggiata**. Il percorso di **823 m** risale il Busento, imbocca Corso Telesio, passa davanti al Duomo e termina in Piazza XV Marzo, davanti al Rendano. Dura circa due minuti e mezzo. Muoviti o premi **Interrompi** per riprendere i comandi. **G** riprende la guida dal punto più vicino sul tracciato o, se te ne sei allontanato, da dove l’avevi interrotta. Se sei lontano o hai raggiunto il teatro, riparti dalla confluenza.

![Piazza Duomo vista a piedi dal Corso](docs/volo/piedi-duomo.jpg)

[Lungofiume](docs/volo/piedi-busento.jpg) · [Botteghe di Corso Telesio](docs/volo/piedi-telesio.jpg) · [Arrivo al Rendano](docs/volo/piedi-rendano.jpg)

### Corso Mazzini

Il centro storico e Corso Mazzini si possono esplorare senza interruzioni, in volo e a piedi. Nella mappa scegli **Corso Mazzini → A piedi** per partire da Piazza dei Bruzi, dal Corso o da una delle piazze XI Settembre, Kennedy e Bilotti. Qui la camminata è libera.

![Corso Mazzini, prima e dopo il modello di palazzi, piazze e sculture](docs/volo/corso-mazzini.jpg)

[Corso Mazzini, fonti e dettagli](docs/places/corso-mazzini.md)

### Città 2000 e via degli Stadi

Da Piazza Bilotti puoi raggiungere Città 2000 volando verso nord-ovest. Nella mappa trovi partenze rapide dalla rotatoria di Città 2000, da via degli Stadi, dallo stadio San Vito-Gigi Marulla e dal Campo Scuola. Con **A piedi** puoi partire direttamente a centrocampo o sulla pista di atletica. A ovest la camminata è libera. **R** e l’icona della casa riportano alla confluenza mantenendo la modalità scelta.

![La rotatoria di Città 2000 vista verso il sottopasso](docs/volo/citta-2000.jpg)

[Via degli Stadi](docs/volo/via-degli-stadi.jpg) · [Stadio, torri e Campo Scuola](docs/volo/marulla.jpg) · [Riferimenti fotografici](docs/places/via-stadi.md)

### Torre Alta e Vaglio Lise

A nord del centro la mappa continua oltre il Tribunale, fra il Campagnano e il Crati. Nella mappa scegli **Torre Alta e Vaglio Lise** per partire dal quartiere di Torre Alta, dal Parco Nicholas Green, dalla piscina comunale o dal piazzale della stazione. Anche qui la camminata è libera.

![La stazione di Vaglio Lise vista dal drone](docs/volo/vaglio-lise.jpg)

[Zona nord, fonti e dettagli](docs/places/zona-nord.md)

### Rende

Oltre Torre Alta la mappa entra a Rende, fra l’autostrada A2 e il Crati, da Commenda a Villaggio Europa. Nella mappa scegli **Rende** per partire da via Pietro Mascagni, dal municipio, dal PalaPirossigeno o dallo stadio Marco Lorenzon. Anche qui la camminata è libera.

![Via Pietro Mascagni e Villaggio Europa visti dal drone](docs/volo/rende.jpg)

[Zona di Rende, fonti e dettagli](docs/places/zona-rende.md)

### Casali e il cimitero

Dal centro storico puoi risalire il Crati verso est. Nella mappa scegli **Casali e cimitero** per partire dall'ingresso del cimitero, dal palasport o dalla stazione di Casali. Anche qui la camminata è libera.

![L'ingresso del cimitero di Cosenza visto dal drone](docs/volo/cimitero.jpg)

[Zona est, fonti e dettagli](docs/places/zona-est.md)

### Da computer

| Comando | Azione |
|---|---|
| W / S | Avanti e indietro |
| A / D | Spostamento laterale |
| T | Scendi a piedi o torna in volo |
| E / Q | Sali e scendi in volo |
| Trascinamento del mouse o frecce | Gira e inclina la visuale |
| Rotella | Inclina la visuale |
| Maiusc | Accelera in volo o corri a 30 km/h |
| G | Avvia, interrompi o riprendi il volo guidato o la passeggiata |
| R | Torna alla confluenza |
| M / L | Apri la mappa / mostra o nascondi le etichette in volo |
| O, poi ← → | Cambia l’ora del giorno |
| P / Esc | Metti in pausa o riprendi |
| F / ? | Schermo intero, dove disponibile / guida ai comandi |

Quando apri il gioco da un collegamento del sito, per esempio **Gioca**, parte **a schermo intero** nei browser che lo permettono. Per uscire premi F o Esc. Dalla pagina delle segnalazioni il gioco si apre nella finestra, così tornando indietro ritrovi la scheda che stavi scrivendo.

### Da telefono

Il gioco si carica anche con il telefono in verticale. Per giocare, tienilo **in orizzontale**. Se lo giri in verticale durante l’esplorazione, il gioco si ferma e riprende dallo stesso punto quando torni in orizzontale. Se lo schermo non gira, attiva la rotazione automatica. Il gioco indica dove trovarla su iPhone e su Android.

- Se apri direttamente l’indirizzo del gioco, nei browser compatibili passa **a schermo intero** al primo tocco sul paesaggio o sui comandi. Per uscire o rientrare, tocca l’icona con i quattro angoli in alto a destra.
- Sui dispositivi compatibili, l’app installata si apre a schermo intero fin dall’avvio.
- Su iPhone, seleziona **Gioca**, quindi in Safari scegli **Condividi → Aggiungi alla schermata Home**. Attiva **Apri come app web** se compare, poi avvia Cosenza3d dalla sua icona per giocare senza la barra del browser. [Guida Apple](https://support.apple.com/it-it/guide/iphone/iphea86e5236/ios)
- Tocca l’icona del pedone per scendere a terra o quella del drone per tornare in volo.
- Con la leva sinistra ti muovi. Spingila **oltre il bordo** per accelerare in volo o correre a 30 km/h.
- Con la leva destra ruoti e, in volo, sali e scendi. Se la spingi quasi di lato ruoti soltanto, se la spingi quasi in verticale cambi solo quota. A piedi inclina lo sguardo.
- In volo la vista si inclina verso i tetti quando sali e torna verso l’orizzonte quando scendi. Trascina un dito sul paesaggio per correggerla: la correzione resta. Per tenerla ferma aggiungi `?inclina=0` all’indirizzo del gioco.
- Durante un giro guidato la leva destra serve solo a guardarti intorno.
- Tocca la minimappa per scegliere dove andare o l'icona della casa per tornare alla confluenza.
- Tocca il sole in alto a destra per cambiare l’ora del giorno.
- Per sapere quale **versione** stai usando apri **Pausa**, oppure guarda in basso durante il caricamento, con il telefono in verticale o in fondo alla pagina iniziale del sito. Il gioco controlla da solo se ne è uscita una più recente: all’avvio la carica subito, mentre giochi mostra **Aggiorna** quando torni nell’app. Toccalo per riaprire il gioco dallo stesso punto.
- Apri **Pausa → Prova prestazioni** e lascia terminare il volo di 90 secondi. Il riepilogo mostra le misure, la versione e il commit del gioco e i dati che il browser rende disponibili su modello, sistema e versione del browser. Con **Copia risultati** puoi incollare il testo nella [raccolta delle prove](https://github.com/CarloLucibello/Cosenza3d/issues/20). Il gioco non invia questi dati.

## Avvio in locale

Scarica il progetto da **Code → Download ZIP** ed estrai la cartella. Per avviare la demo in locale servono Node.js 22.13 o successivo, npm e un browser con WebGL 2. I dati della città sono già inclusi.

Apri un terminale nella cartella estratta ed esegui questi comandi.

```sh
npm ci
npm run dev
```

Apri nel browser l'indirizzo stampato nel terminale. Il sito funziona anche senza WebGL. Seleziona **Gioca** o apri direttamente `gioca.html`. Per partire da un altro punto aggiungi `?luogo=piazza-bilotti`, `?luogo=citta-2000`, `?luogo=via-degli-stadi`, `?luogo=marulla`, `?luogo=campo-scuola`, `?luogo=torre-alta`, `?luogo=parco-green`, `?luogo=piscina`, `?luogo=vaglio-lise`, `?luogo=cimitero`, `?luogo=palasport` o `?luogo=stazione-casali`. I collegamenti alla radice del sito con i parametri del gioco continuano ad aprire la scena.

Per partire a piedi aggiungi `?piedi`, `?piedi=telesio`, `?piedi=duomo` o `?piedi=rendano`. Con `?piedi&tour` la passeggiata parte da sola. Per partire da Piazza dei Bruzi usa `?corso&piedi`, per il campo del Marulla `?luogo=marulla&piedi`.

Per scegliere l’ora di partenza aggiungi `?ora=17:30`. Con `&giorno=2026-03-08` il sole è quello di un’altra data, per esempio quella di una foto.

Per provare la build locale sul telefono, collegalo alla stessa rete Wi-Fi privata del computer. Dalla cartella del progetto, dopo `npm ci`, esegui i comandi qui sotto sul computer e apri sul telefono l'indirizzo indicato accanto a **Network**.

```sh
npm run build
npm run preview -- --host 0.0.0.0
```

## Contribuire alla ricostruzione

Dal sito apri **Contribuisci** e scegli da dove cominciare.

- **Trova cosa fotografare** porta alla mappa dei luoghi che hanno bisogno di foto.
- **Fotografa la città** apre la mappa, la fotocamera e la galleria per inviare le foto.
- **Segnala un errore o un’idea** raccoglie correzioni, problemi tecnici e suggerimenti.

![Pagina Contribuisci, con le tre strade e la mappa fotografica](docs/volo/sito-contribuisci.jpg)

La mappa mostra i 124 settori dell’atlante. I numeri indicano le foto frontali e di scorcio dei soggetti localizzati in ciascun settore. Ingrandisci uno dei riquadri per distinguere le sagome degli isolati censiti in base alle viste mancanti. Gli altri edifici sono in grigio. Il filtro **Dove servono foto** evidenzia i settori senza riprese da terra o con soggetti da documentare.

Attiva **Punti di scatto** per vedere dove sono state riprese le foto con una posizione pubblicata. Quando la direzione è documentata, la freccia indica verso dove puntava la fotocamera. Seleziona un punto per aprire il riferimento e la fonte.

I riferimenti con **Posizione di zona** aprono un’inquadratura di orientamento. Per precisare il soggetto puoi partire dai riferimenti fotografici o dal sopralluogo suggerito nella scheda.

![Mappa dei riferimenti fotografici, con la copertura dei settori di Cosenza](docs/volo/sito-mappa.jpg)

Seleziona un luogo per consultare le fonti, vedere la stessa zona nel gioco, aprire **Fotografa qui** o segnalare un errore. Dal gioco usa **Pausa → Segnala qui** per includere posizione, direzione e modalità della vista corrente in una segnalazione. La segnalazione è solo testo: si invia come ospite o con un account, e con la raccolta spenta si scarica o si copia. Per le foto c’è un solo percorso, **Fotografa la città**. In **I miei contributi** trovi le schede inviate, lo stato della revisione e quante foto sono state approvate o usate nel gioco. [Privacy e condizioni d’uso](privacy.html) · [Come funziona la raccolta](docs/raccolta.md)

### Fotografare un palazzo o una strada

Da [Fotografa la città](fotografa.html) puoi iniziare senza account. Consenti la posizione per centrare la mappa o tocca un palazzo. Quelli in ambra hanno bisogno di foto. La fotocamera richiede HTTPS o `localhost`. Evita volti, targhe e interni privati. Agli attraversamenti fermati e abbassa il telefono. Per il metodo di ripresa segui la [guida alle riprese](docs/riprese.md).

- **Libera** parte con uno scatto. Puoi aggiungere un altro angolo.
- **Palazzo** ti guida in quattro viste, da sinistra, di fronte, da destra e vicino al piano terra. **Strada** propone una passeggiata di 100 m. Con un buon segnale GPS il telefono può scattare mentre ti sposti, ogni 2–3 m in Strada e quando ti fermi in Palazzo. Puoi sempre scattare a mano e terminare prima.
- **Carica dalla galleria** raggruppa le foto per data, ora e luogo. Se manca la posizione, scegli il palazzo una volta per serie, o una volta per tutte. Puoi inviare anche foto di data ignota.

Per inviare accedi con un codice email o, dove attivo, con Google o Facebook. La bozza resta nel browser per sette giorni e il sistema riserva una foto ogni otto alla verifica. Se l’invio è disattivato scarichi uno ZIP privato di copie JPEG e metadati. [Schermata su telefono](docs/volo/fotografa.jpg) · [Invio e revisione](docs/raccolta.md#serie-fotografiche) · [Lettura con `npm run serie`](docs/serie.md)

Per elaborare insieme le serie estratte, `npm run serie -- .cache/raccolta/` cerca il muro e misura piani e campate su più foto. [La guida](docs/serie.md) spiega come leggere le eccezioni e usare `--applica` per aggiungere i nuovi prospetti agli edifici generici. [Risultati e limiti sui contributi di Corso Mazzini e piazzetta dei Due Leoni](docs/serie-contributi.md)

### Confrontare il gioco con le foto

Nell’[atlante fotografico](docs/riferimenti/atlante/README.md) puoi esplorare tutta l’area di gioco in 124 settori, confrontare i tetti dall’alto e individuare le zone ancora da fotografare a livello della strada. Se cerchi un monumento, una via o un isolato, parti dall’[indice per luogo](docs/riferimenti/indice.md). La [guida al catalogo](docs/riferimenti/README.md) spiega come scaricare le immagini e affiancarle alle viste del gioco nella galleria locale. Per riprendere la stessa foto dopo una modifica al gioco, usa il [comando per aggiornare le coppie](docs/riferimenti/README.md#ripetere-le-inquadrature-di-un-confronto).

Per ricavare una texture da una foto autorizzata, prova la [selezione assistita dei materiali a Piazza Kennedy](docs/volo/materiali-facciate/README.md). Per misurare il lavoro di ricostruzione e confrontare due build senza indicare quale sia la nuova, segui la [procedura di verifica delle facciate](docs/verifica-fronti/README.md).

Per misurare quanto si ripetono i [fronti generati entro 100 m di strada](docs/prospetti.md#ripetizioni-entro-100-m-di-strada) esegui `npm run metro -- facciate`. Per confrontare un cambiamento in tutta la città, usa le [64 viste fisse e il giudizio alla cieca](docs/strati/README.md). Il comando `npm run metro -- esito <cartella>` riunisce i voti dei revisori.

Quando una foto comprende più case, usa `npm run isolati -- controlla docs/verifica-fronti/isolati/bilotti-kennedy.json` per confrontare la larghezza dei muri con le sagome. Puoi [verificare la scala](docs/verifica-fronti/riscontri.md) sulla gronda di un altro edificio. La [guida per isolati](docs/verifica-fronti/isolati/README.md) spiega come separare i corpi, correggere file di aperture e verificare il risultato su un’altra foto.

## Stato della demo

L’area esplorabile copre **circa 23,1 km²** e include il centro storico, Corso Mazzini, Piazza Bilotti, Città 2000, via degli Stadi, Torre Alta, Vaglio Lise, Rende da Commenda a Villaggio Europa, Casali e il cimitero. Il rilievo della valle continua oltre il limite di volo. Oltre al Duomo e al Castello, puoi raggiungere San Domenico, San Francesco di Paola, Palazzo Arnone e il Teatro Rendano dalla mappa.

Terreno, fiumi, ponti, altezze, tetti e alberi derivano da un [rilievo laser del 2009–2014](docs/rilievo.md). Per le [facciate generate](docs/places/facciate-per-epoca.md) il gioco usa epoca, uso e numero di piani. Il censimento indica le epoche per zona, quindi quella attribuita a una singola casa può essere imprecisa. Le [strade](docs/places/strade.md) seguono il rilievo, con strisce pedonali agli attraversamenti segnalati in mappa. I [marciapiedi](docs/marciapiedi.md) seguono OpenStreetMap dove li segnala e una regola nel resto della città moderna. Alcune botteghe di Corso Telesio sono ricostruite dalle foto. Altre botteghe e gli arredi lungo la passeggiata sono indicativi. Gli interni sono chiusi. Le collisioni tengono conto di terreno, acqua, edifici, ponti e muri di sponda. A piedi occorre aggirare anche tronchi, auto in sosta, panchine e lampioni. Alcuni dislivelli del terreno e piccoli elementi decorativi sono approssimati. [Corso Telesio](docs/places/corso-telesio.md)

Sul Pixel 10a con Chrome il volo guidato ha raggiunto **59,9 FPS mediani** in 90 secondi. Restano da verificare la fluidità su iPhone con Safari, i comandi touch e la stabilità durante partite più lunghe su telefoni reali. [Rapporto di volo](docs/prova-di-volo.md#prove-su-telefoni-reali)

[Vista su Piazza Duomo](docs/volo/piazza.jpg) · [Vista sulla corte del Castello](docs/volo/corte.jpg) · [Prima e dopo](docs/volo/materiali.jpg) · [Luce, materiali e riferimenti fotografici](docs/materiali.md)

## Prossimi obiettivi

- Rifinire edifici, monumenti e spazi pubblici per rendere riconoscibili i quartieri anche senza le etichette.
- Verificare la fluidità del volo e il caricamento della città su altri telefoni.

[Attività aperte](https://github.com/CarloLucibello/Cosenza3d/issues) · [Fonti e crediti](public/data/README.txt) · [Guida per chi contribuisce](AGENTS.md)

## Licenza

Il codice di Cosenza3d è distribuito con [licenza MIT](LICENSE). Dati geografici, immagini e altri materiali di terzi seguono le licenze indicate nelle [attribuzioni](public/data/README.txt) e nel [catalogo fotografico](docs/riferimenti/README.md).
