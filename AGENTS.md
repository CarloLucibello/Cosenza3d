# Istruzioni per lavorare su Cosenza3d

Il gioco è un sito statico in TypeScript, Vite e Three.js con WebGL 2. L'interfaccia e la guida per chi gioca sono in italiano. Aggiorna il README quando cambiano l'avvio, i comandi o l'area esplorabile, e la [guida al gioco](docs/guida.md) per tutto il resto che riguarda chi gioca. [README](README.md) · [Attività aperte](https://github.com/CarloLucibello/Cosenza3d/issues)

## Git e worktree

Prima di iniziare un nuovo lavoro, verifica che il checkout principale sia su `main` e aggiornalo con `git pull --ff-only origin main`. Quando `main` e `origin/main` puntano allo stesso commit, crea il worktree con `git worktree add .claude/worktrees/cl+<nome> -b cl/<nome> origin/main`. Mantieni la sessione nella radice del repository e usa il percorso del worktree per ogni modifica e comando di lavoro.

## Avvio e collaudo

Usa Node.js 22.13 o successivo. Dalla radice del progetto, installa le dipendenze con `npm ci` e avvia il gioco con `npm run dev`. I dati in `public/data/` sono già pronti per l'uso.

| Comando | Uso |
|---|---|
| `npm run check:world` | Controlla geometrie, collisioni e pilotaggio in Node. |
| `npm run riferimenti` | Controlla il [catalogo fotografico](docs/riferimenti/README.md) e rigenera l’[indice](docs/riferimenti/indice.md) e l’[atlante](docs/riferimenti/atlante/README.md). |
| `npm run raccolta` | Dice che cosa è arrivato, quali foto nessuno ha ancora letto, che cosa mostrano e manca nel gioco, e quale fronte fare dopo. Con `-- giro` prepara da solo i lavori più utili. [Guida](docs/raccolta.md#un-giro-automatico) |
| `npm run regia` | Apre la pagina ausiliaria di chi cura il gioco, per le eccezioni: correggere o respingere un invio, rivedere i muri letti dalle foto, scegliere le vie da fotografare. [Guida](docs/regia.md) |
| `npm run ciclo -- <coppie> --nota "…"` | Costruisce solo il tratto delle foto indicate, affianca foto e gioco dalla stessa camera e misura gli scarti. [Guida](docs/foto-citta/README.md#un-giro) |
| `npm run ciclo -- <coppie> --misure-suolo <file.json>` | Confronta i punti annotati sulle foto con le sezioni della strada e stima l’incertezza in metri. [Guida](docs/foto-citta/README.md#misurare-uno-scarto-al-suolo) |
| `npm run posa -- <caso>` | Trova da dove è stata scattata una foto a partire da punti segnati sui muri. [Guida](docs/foto-citta/README.md#misurare-una-posa) |
| `npm run posa -- --ritrova <foto>` | Cerca la foto fra gli scatti già misurati del catalogo. Con un caso prima di `--ritrova` limita la ricerca a quel caso. [Guida](docs/foto-citta/README.md#ritrovare-i-punti-su-unaltra-foto) |
| `npm run tratto -- <coppia, luogo, via o x0,z0,x1,z1>` | Costruisce in pochi secondi un’anteprima del solo tratto. [Che cosa manca](docs/foto-citta/README.md#anteprima-del-tratto) |
| `npm run prima-dopo -- <tratto> <prima> <dopo>` | Affianca le catture di una strada e conta i metri verificati, descritti a mano e stimati. [Guida](docs/foto-citta/README.md#prima-e-dopo-una-strada) |
| `npm run metro` | Cattura le viste fisse su cui si giudicano gli strati e prepara la prova alla cieca. [Guida](docs/strati/README.md) |
| `npm run build` | Controlla i tipi e genera il sito statico in `dist/`. |
| `npm run preview` | Serve via HTTP il contenuto di `dist/`. |
| `npm run check:site` | Collauda le pagine del sito su desktop e touch dopo la build. |
| `npm test` | Esegue i controlli del mondo, la build e il collaudo desktop e touch emulato con Playwright. Serve Chrome installato, oppure `CHROME_PATH` con il percorso di un eseguibile Chromium. Se il contesto grafico si perde controlla lo spazio in `/tmp`, dove Chromium tiene la memoria condivisa, o indica un’altra cartella con `TMPDIR`. |

Su ogni pull request `.github/workflows/controlli.yml` esegue `check:world` e il controllo dei tipi. Se cambiano file del sito prova anche le pagine, con `SENZA_CITTA=1`: la build salta la città e `check:site` non avvia il gioco, che senza GPU richiederebbe troppi minuti. Le bozze e le PR di soli documenti si saltano. Prima di aprire una PR esegui in locale `npm test`, che prova anche il gioco.

Dopo una build puoi ripetere il collaudo nel browser con `npm run check:flight`. Aggiungi `-- --benchmark` per la misura di 90 secondi o `-- --soak` per quella di 10 minuti. Con `--corso` la misura segue Corso Mazzini. Con `--phone` misura chiamate di disegno, triangoli, memoria GPU stimata e avvio con le impostazioni da telefono. Con `--phone-load` salta i tempi di avvio, che richiedono un computer senza altri carichi. Con `--computer-load` misura solo le stesse grandezze, senza avvio, con le impostazioni da computer a 1440 × 900. Aggiungi `?dinamica` all'indirizzo per attivare la risoluzione dinamica anche nel collaudo, o `?scala=0.7` per fissarla. `node scripts/risoluzione-check.mjs` la prova con tempi simulati. Il collaudo si ferma se la scena da telefono o da computer supera i limiti in `scripts/phone.mjs`: abbassali quando la scena si alleggerisce, alzali solo per scelta. I risultati e le catture finiscono in `.cache/flight/`. [Rapporto di volo](docs/prova-di-volo.md)

Per catturare viste scelte dopo una build usa `node scripts/views.mjs <cartella> "nome=x,y,z,azimut,inclinazione"` oppure `"nome=secondi"` per un punto del volo guidato. Per il volo lungo il Corso usa `"nome=corso:secondi"`. Senza viste cattura tutto il percorso del centro storico. Con `ORA=17:30` e `GIORNO=2026-03-08` scegli la posizione del sole, altrimenti sono le 9 del 22 aprile, come sempre con `?check`: chi gioca parte invece alle 18:30. Con `PHONE=1` usa le impostazioni da telefono e con `DIST=<cartella>` un'altra build, per esempio quella precedente.

Per una pagina del sito usa `"nome=pagina:index.html"` oppure `"nome=pagina:fotografa.html?riferimento=settore-d1"`. Con `PHONE=portrait` catturi la pagina in verticale.

`node scripts/gif.mjs` gira la GIF del README, `docs/volo/volo.gif`, dalla build in `dist/`: rifalla quando cambiano la partenza o l’aspetto della prima vista.

Per confrontare due build usa `node scripts/confronta.mjs <cartella> <build A> <build B>`: cattura 72 viste in entrambe, misura le differenze e affianca le peggiori. La stessa build due volte dà zero. `DIST=<build> node scripts/volo-libero.mjs` misura il carico da telefono su 304 pose libere, con `DESKTOP=1` quello da computer. `DIST=<build> node scripts/flusso-check.mjs` prova voli, salti e giri lunghi con il processore rallentato e si ferma se la memoria cresce. `DIST=<build> node --experimental-strip-types scripts/pesi.mjs` mostra che cosa pesa in un fotogramma da telefono, strato per strato (`VOLO=corso` per un volo intero), e `node --experimental-strip-types scripts/scatti.mjs <build>` come il lavoro si distribuisce fra i fotogrammi. I parametri sono nell'intestazione di ogni script.

Per un confronto visivo, apri il gioco con `?check=1&tour&hud=0` per seguire il percorso di prova senza interfaccia o con `?t=39&hud=0` per partire da un'inquadratura precisa. Aggiungi `&corso` per usare il volo lungo Corso Mazzini. Per modifiche a comandi o interfaccia, controlla il volo sia con mouse e tastiera sia con i comandi touch, incluso il passaggio da verticale a orizzontale.

## Scena, coordinate e collisioni

- La home, `fotografa.html` e `crediti.html` usano `src/site/` senza caricare la scena. Il gioco è in `gioca.html`. I link al gioco lo aprono a schermo intero dentro la stessa pagina, con `src/site/schermo-intero.ts`: includilo nelle nuove pagine del sito, tranne dove si compila una scheda che andrebbe persa tornando indietro. La build genera `data/mappa-foto.json` dal catalogo in `docs/riferimenti/` tramite `scripts/mappa-foto.mjs`. I vecchi indirizzi di Contribuisci e Segnala passano da `src/site/rimandi.ts`. Ogni pagina nuova va tra gli input di `vite.config.ts` e ha bisogno di `<title>` e meta description: il plugin `linkPreview` ne ricava le anteprime dei link (`og:*`, con `public/anteprima.jpg` di 1200×630 sotto i 300 kB e l’indirizzo pubblico di `src/site/indirizzo.ts`). `crediti.html` riassume `public/data/README.txt`: ogni fonte nuova va in entrambi, e `tests/sito.test.mjs` controlla che i link coincidano e che home e crediti nel gioco dichiarino l’area di `city`. Il codice ha licenza MIT (`LICENSE`), il modello della città CC BY 4.0 (`LICENSE-MODELLO`). Le condizioni per chi usa il modello sono in `crediti.html#modello` e nel README, in breve nella home, nei crediti del gioco (`src/hud.ts`) e in `public/data/README.txt`: cambiale insieme. Le immagini della home sono WebP leggeri in `src/site/home/`, ricavati dalle catture di `scripts/views.mjs`: la home resta sotto 2 MB.
- La città si costruisce in Node, in fase di build, e il gioco la carica a blocchi attorno al giocatore. `src/citta.ts` assembla terreno, edifici, luoghi e arredi. Per aggiungere mesh, materiali o versioni lontane leggi [Città a blocchi](docs/blocchi.md).
- `src/main.ts` avvia il gioco e carica i blocchi. `src/flight.ts` gestisce pilotaggio e traiettoria guidata, `src/giro.ts` lo sguardo libero e la ripresa dei giri guidati. I comandi, l'interfaccia e la mappa sono in `src/input.ts`, `src/hud.ts` e `src/map.ts`. La Mappa 3D ha una camera propria: gesti e interfaccia in `src/mappa3d.ts`, geometria in `src/vistaMappa.ts`, tutorial e spiegazione dei comandi in `src/guidaMappa.ts`. Lo schermo intero del gioco e della mappa è in `src/schermo.ts`. La risposta delle leve touch è in `src/leve.ts`. La posa di partenza è `departure` in `src/flight.ts`. Alla prima partenza `src/introduzione.ts` mostra da fuori il drone di `src/drone.ts`: `?introduzione` la ripete, ogni altro parametro di partenza la salta. In volo la leva della quota inclina anche la vista: `?inclina=0` lo disattiva.
- Gli edifici sono raggruppati in settori da 250 m, il terreno vicino in settori da 320 m. La scena è continua fra centro storico, Corso Mazzini, zona ovest, zona nord, Rende e zona est. Ogni mesh del terreno ha i propri vertici, così la GPU riceve solo il suolo inquadrato. Da lontano terreno, fiumi, argini ed edifici passano a versioni semplificate. [Soglie](docs/prova-di-volo.md#memoria-e-triangoli-dimezzati)
- Ogni materiale può usare al massimo 16 texture, il limite di molti telefoni: `npm run check:flight` lo controlla. Il lavoro su immagini intere, come le foglie o le classi del suolo, va in `src/officina.worker.ts` per non bloccare la pagina.
- `src/compact.ts` comprime i vertici della scena finita, prima della scrittura dei blocchi. Le posizioni diventano relative alla mesh e i colori sono radici quadrate. Negli shader usa `(modelMatrix*vec4(position,1.)).xyz` per i metri nel mondo ed eleva al quadrato l'attributo `color`.
- Sul telefono le texture dipinte passano da `side()` e `freeAfterUpload()` di `src/telefono.ts`, che dimezzano il lato e liberano la tela.
- `src/join.ts` unisce le mesh dei luoghi vicini quando i materiali differiscono solo nel colore. Texture e parametri propri aggiungono chiamate di disegno: usali solo dove servono.
- `src/blocchi/lontano.ts` semplifica per la distanza ogni modello di luogo senza soglia: vicino in quadrati da 500 m, lontano una versione sempre in memoria, che fa anche l'ombra. Le case hanno un livello solo fino a 1200 m sul telefono e 2600 m sul computer, poi blocchi semplici dello stesso colore. Sul telefono `userData.shadow` dice in quale mappa delle ombre entra una mesh. [Ombre sul telefono](docs/blocchi.md#ombre-sul-telefono)
- `src/sun.ts` calcola la posizione del sole e della luna, `src/crepuscolo.ts` i colori sotto i 28° di altezza, diversi all'alba e al tramonto, e `src/daylight.ts` ne ricava luce, ombre, cielo e foschia. Sopra i 28° la luce è quella del giorno pieno: lì un confronto con `ORA=11:00` deve dare zero. L’ora si può cambiare durante il gioco: non fissare nei modelli o nelle texture ombre dirette o luci che dipendono dal sole. La mappa delle ombre si ridisegna quando cambiano la zona o l’ora, e quando arrivano blocchi che fanno ombra.
- Le luci della notte sono in un file della città scritto da `src/lampade.ts`: i lampioni dei modelli si aggiungono con `accendi()`, i fari di un monumento con `riflettori()`, solo dove esistono sul posto. Lungo le vie senza lampioni modellati la posizione è stimata: pali e bracci a muro stanno nelle mesh «Rilievi delle aperture», che si vedono solo da vicino, e non aggiungono chiamate. `src/luci.ts` le disegna su una mappa vista dall’alto, che ogni materiale legge una volta sola, e come punti da lontano: non aggiungere `PointLight`. Dopo un cambio alle tinte della notte misura con `node scripts/notte-misura.mjs`. Negli shader `uniform('notte')` va da 0 a 1 e `uniform('luci-accese')` dà le quote di finestre e vetrine accese.
- `userData` di una mesh, o di un gruppo con una `zone`, dice a quali distanze si vede: più vicino di `range`, da `beyond` in poi. Le versioni di uno stesso oggetto condividono `zone` e soglia, e una sola ha `castShadow`. Dopo `upload()` in `src/main.ts` le impostazioni di una texture non hanno più effetto.
- Le coordinate locali sono in metri a partire da WGS 84 / UTM 33N (EPSG:32633). Usa `x = E - 608550`, `z = 4349660 - N` e Y per la quota assoluta. Est è +X, sud +Z. L’area esplorabile `city` in `src/areas.ts` unisce quattro rettangoli: `south`, X da −3120 a 500 m e Z da −2760 a 500 m, `north`, X da −2000 a 500 m e Z da −4300 a −2760 m, `rende`, X da −2400 a 100 m e Z da −6700 a −4300 m, ed `east`, X da 500 a 1400 m e Z da −1100 a 500 m. I riquadri aggiunti sono registrati in `src/estensioni.json`, ciascuno con il terreno a 5 m, i rettangoli di volo e le partenze sulla mappa. I file `public/data/<id>.bin`, `.json`, `.webp` e `telefono/<id>.ktx2` si generano con `scripts/estensione.py` a partire dallo script della zona. Le texture dei riquadri entrano vicino al drone e si liberano quando si allontana. Per controllare le quote con `scripts/heights.mjs` e `scripts/heights.py` usa l’ID del riquadro. I rettangoli di dettaglio determinano la copertura dei modelli, delle texture e delle viste ravvicinate sulla mappa. Usa il terreno campionato nella scena per posizionare i modelli.
- Per ogni nuovo luogo, esporta un oggetto `Place` come export di default da `src/places/<nome>.place.ts`. Vite carica questi file tramite `src/places.ts`. In `replace` usa gli ID EUBUCCO delle sagome che il modello sostituisce in `public/data/buildings.json`. Per la zona ovest usa `src/places/ovest/<nome>.place.ts`, caricato da `src/west.ts`, e le sagome di `public/data/ovest.json`. Per la zona nord usa `src/places/nord/<nome>.place.ts`, caricato da `src/district.ts`, e le sagome di `public/data/nord.json` o, a sud di Z −3120, di `public/data/collegamento.json`. Per la zona est usa `src/places/est/<nome>.place.ts` e le sagome di `public/data/est.json` o, a ovest di X 750, di `public/data/collegamento.json`. Per Rende usa `src/places/rende/<nome>.place.ts` e le sagome di `public/data/rende.json` o, a sud di Z −4660, di `public/data/nord.json`. Per la fascia intermedia, con le sagome di `public/data/collegamento.json`, usa `src/places/collegamento/<nome>.place.ts`, caricato da `src/collegamento.ts`. L'ID senza suffisso vale per tutte le sue parti (`:1`, `:2`…). Per geometrie e materiali comuni usa `src/places/kit.ts`. La sostituzione vale per i modelli generici e per le loro collisioni. Se un modello disegna binari, elencane gli assi in `tracks` del `Place`.
- `src/district.ts` raccoglie edifici, ponti e luoghi di ciascuna delle zone nord, est e di Rende in un gruppo, `src/west.ts` quelli della zona ovest in due. Oltre 2600 m sul computer, e sul telefono oltre 900 m a nord e a Rende, 800 m a ovest e 400 m a est, li sostituiscono blocchi semplici con gli stessi colori, per non appesantire i voli sul centro.
- Le schede degli edifici generici guidano le facciate in `src/buildings.ts` e `src/palazzi.ts`. Ogni muro generato ha un `Prospetto` ([formato e letture da foto](docs/prospetti.md)) e lo shader di `src/prospettoShader.ts` disegna le sue campate. Tinte, campate, balconi e piani terra dei muri senza foto si pescano da `scripts/colori_censimento.json`: dopo averlo cambiato esegui `scripts/colori_generati.py` e `scripts/frequenze.mjs --esporta`. [Frequenze](docs/prospetti.md#campate-balconi-e-piani-terra-contati-sulle-foto). Le famiglie del centro storico restano dipinte in `src/facciate.ts`. Per le scritte dei luoghi a ovest usa `sign` o `poster` di `src/places/ovest/insegne.ts`. Stanno tutte su una texture e si disegnano insieme. [Facciate per epoca](docs/places/facciate-per-epoca.md)
- Il suolo di Piazza Duomo, le due scalinate e il selciato sono in `src/duomo/piazza.ts` e `src/duomo/selciato.ts`, le case attorno in `src/places/piazza-duomo/`. Terreno, gradini e percorso a piedi usano le stesse quote. [Piazza Duomo](docs/places/piazza-duomo.md)
- I palazzi di Corso Mazzini, in `src/corso/`, e di via Isonzo, in `src/isonzo/`, sono descritti come dati: contorno, piani, colori e una lettera per ogni campata, contata sulle foto. `src/corso/types.ts` spiega il formato, `src/corso/palazzo.ts` genera facciate, tetti e collisioni. Il formato vale in qualunque `Place`: nel centro storico usa `street` per le case in pendenza e l'opzione `aged` per gli intonaci. Per una nuova strada segui la [scheda di via Isonzo](docs/places/via-isonzo.md). I muri generici letti dalle foto arrivano invece dalla [Regia](docs/regia.md) in `public/data/prospetti.json`. I file generati, come `src/riforma/est.ts`, si cambiano dalla scheda in `docs/riferimenti/facciate/` e si riscrivono con `node --experimental-strip-types scripts/facciate/esporta.mjs`. Le misure lette sulle foto, come sporgenza dei balconi e rientro delle logge, sono campi facoltativi di `Look`.
- Mantieni geometrie visibili e collisioni allineate. Un `Obstacle` usa un contorno `ring` ed eventuali `holes` sul piano XZ. `top` è la quota assoluta superiore del volume, incluso il tetto. Verifica ingombri, quote e cortili sulle viste di gioco. [Monumenti](docs/monumenti.md) · [Ponti](docs/ponti.md) · [Confronti fotografici](docs/places/confronti.md)

## Realismo

Prima di una modifica che si vede nel gioco leggi [Rendere realistica una modifica](docs/realismo.md). In breve:

- **Studia prima di modellare.** Raccogli misure e spessori con la fonte e foto da lontano, a media distanza e da vicino. Segna ciò che è stimato e controlla che le foto mostrino lo stato di oggi.
- **Prima tutto semplice, poi i dettagli.** Completa l'intero fronte o l'intera piazza, anche quando parti dalle foto ricevute: un aggiornamento riguarda un [fronte](docs/raccolta.md#guardare-i-casi-dubbi), non una serie. Parti dalle superfici grandi (pavimento, tetti, intonaci) e rifinisci solo ciò che si vede da vicino.
- **Metti usura e sporco dove si formano**: sotto davanzali e gronde, alla base dei muri, lungo i pluviali. Le macchie casuali da sole sembrano finte. Usa solo luci che esistono sul posto.
- **Fai criticare le catture a chi non ha fatto la modifica.** Prima di aprire la PR passa foto e catture, senza spiegazioni, a un subagente o a una sessione nuova con il [testo pronto](docs/realismo.md#critica-indipendente). Basta una volta per PR.
- **Correggi da una lista precisa**, dal difetto più grande, scrivendo anche che cosa deve restare uguale.
- **Confronta prima e dopo** dalla stessa inquadratura, comprese le altre coppie della zona. Se una vista peggiora, tieni la versione precedente.
- **Niente persone né auto.** Nei confronti con le foto considera questa una scelta del gioco.

## Dati geografici

Quando serve rigenerare i dati, usa uv dalla radice. Consulta le istruzioni per il LiDAR e scarica il parquet EUBUCCO della Calabria prima di eseguire gli script nell'ordine indicato. [Rilievo](docs/rilievo.md) · [Edifici](docs/edifici.md)

```sh
uv run --script scripts/lidar.py
uv run --script scripts/terrain.py
uv run --script scripts/buildings.py
uv run --script scripts/colori.py
uv run --script scripts/streets.py
```

Per rigenerare la zona ovest usa `uv run --script scripts/ovest.py`. Dopo gli estratti di dettaglio, usa `uv run --script scripts/collegamento.py` per aggiornare la fascia intermedia e il contesto comune. [Rilievo e foto della zona ovest](docs/places/via-stadi.md)

La zona nord, oltre Z −3120, e la zona est, oltre X 750, si rigenerano con `uv run --script scripts/nord.py` e `uv run --script scripts/est.py`. Rende, oltre Z −4660, viene per ultima con `uv run --script scripts/rende.py`, che toglie anche le sue case dagli sfondi delle altre zone. Il codice comune è in `scripts/zone.py`. Dopo una modifica al terreno della valle, `scripts/terrain.py --valle` ne rifà la griglia. Suolo, case e alberi fra i riquadri della città e il bordo della valle si rifanno con `uv run --script scripts/dintorni.py`. [Oltre il limite](docs/dintorni.md) [Zona nord](docs/places/zona-nord.md) · [Zona est](docs/places/zona-est.md) · [Rende](docs/places/zona-rende.md)

Dopo aver rigenerato gli edifici di una o più zone o i colori del centro, esegui `uv run --script scripts/profili.py` sui sei estratti insieme. Le [correzioni per ID](docs/edifici.md#schede-degli-edifici) vanno in `scripts/profili_correzioni.json`.

Per i [riquadri aggiunti](docs/places/realismo-estensioni.md) usa invece `uv run --script scripts/profili.py --estensioni`, che tratta insieme i fogli di `src/estensioni.json` e conserva i Cubi UniCal. Rigenera classi e colore con `uv run --script scripts/suolo-classi.py --estensioni` seguito dagli ID dei fogli cambiati, poi le texture del telefono con `uv run --script scripts/ortofoto-telefono.py` e gli stessi ID. [Suolo dei riquadri](docs/suolo.md#i-riquadri-delle-estensioni)

Quando cambiano le parti, verifica il [registro degli edifici](docs/ontologia.md) con `node --experimental-strip-types scripts/registro.mjs`. Conserva gli ID degli edifici riconoscibili e usa `--aggiungi` per le nuove sagome. Nei modelli manuali puoi indicare `edificio` su un `Palazzo` o su un `Obstacle` quando la corrispondenza è documentata.

Le montagne oltre la valle, fino a 78 km, si rigenerano con `uv run --script scripts/orizzonte.py`, dopo una modifica al bordo di `valley.bin`. Se cambia solo `valley.webp` basta `--colore`. [Orizzonte](docs/orizzonte.md)

Quando cambiano le ortofoto (`city`, `corso`, `collegamento`, `ovest`, `nord`, `est` e `rende`), le immagini dell’orizzonte (`orizzonte` e `orizzonte-rilievo`) o il cielo (`sky.webp`), rigenera le versioni KTX2 per i telefoni in `public/data/telefono/` con `uv run --script scripts/ortofoto-telefono.py`. Al primo avvio lo script scarica il codificatore in `.cache/basisu/`.

Il suolo di Piazza Duomo si rigenera con `uv run --script scripts/piazza.py`, dopo una modifica ai contorni della piazza o dei gradini.

Suolo, facciate generate, arredo e alberi sono [strati su tutta la città](docs/strati/README.md): correggi la regola o il dato, non il singolo punto. Gli alberi si rileggono dall'ortofoto con `uv run --script scripts/alberi.py`, che scrive `public/data/alberi.bin`. Le specie e i filari di alberi letti sulle foto stanno in `scripts/alberi-rilievi.json`; dopo averlo cambiato basta `uv run --script scripts/alberi.py --specie`. [Alberi](docs/alberi.md)

I nomi e i tracciati delle vie, usati dalla Regia e da **Fotografa la città**, sono in `public/data/vie.json`: si rigenerano con `uv run --script scripts/vie.py`. Le correzioni ai nomi di OpenStreetMap vanno in `scripts/vie_correzioni.json`, le vie che lì mancano o sono senza nome in `scripts/vie_aggiunte.json`: gli ID delle strade senza nome, anche solo per la parte fra due punti, o i tracciati disegnati sull’ortofoto. Dopo averli cambiati, `uv run --script scripts/stradario.py` rifà il confronto con lo stradario ufficiale e l’elenco delle [vie da verificare sulle targhe](docs/vie-da-verificare.md), con i nomi ufficiali ancora senza una via.

I numeri civici della mappa sono in `public/data/civici.json`, con i nomi di `vie.json`: rigenerali con `uv run --script scripts/civici.py` quando cambiano le vie o l’indirizzario ANNCSU. `src/indirizzi.ts` sceglie l’indirizzo di un punto e `src/coordinate.ts` ne ricava le coordinate GPS.

Le file di stalli sono descritte in `public/data/stalli.json` e disegnate sul terreno. [Stalli](docs/stalli.md)

Dopo una modifica a strade, edifici, terreno o fiumi rigenera i marciapiedi con `uv run --script scripts/marciapiedi.py`. Il fondo delle strade in pietra sta in `scripts/fondi_rilievi.json`: dopo averlo cambiato basta `--fondi`. [Marciapiedi](docs/marciapiedi.md) · [Strade in pietra](docs/suolo.md#strade-in-pietra)

Dopo i marciapiedi, o quando cambiano strade, case o fiumi, rigenera le classi del suolo con `uv run --script scripts/suolo-classi.py`, e le mappe di dettaglio con `uv run --script scripts/suolo-dettagli.py`. [Suolo](docs/suolo.md)

Gli script aggiornano i file in `public/data/`. Le interrogazioni OpenStreetMap possono restituire dati diversi dall'estratto incluso. Conserva le correzioni EUBUCCO in `scripts/building_overrides.json`, i colori dei muri letti dalle foto in `scripts/colori_muri.json` e i download temporanei in `.cache/`. Documenta fonti, licenze e modifiche ai dati. [Attribuzioni](public/data/README.txt)

Dopo una modifica a quote, volumi o tetti confronta il gioco con il LiDAR: `node --experimental-strip-types scripts/heights.mjs`, poi `uv run --script scripts/heights.py`. Aggiungi `ovest`, `nord`, `est` o `rende` a entrambi per le altre zone. [Come leggere gli scarti](docs/rilievo.md#controllare-il-gioco-con-il-rilievo)

## Raccolta delle foto

Il flusso è automatico e non aspetta conferme da chi cura il gioco. Dopo ogni pubblicazione e ogni sei ore `decidi.yml` riconosce i palazzi di ogni foto, accoglie le serie e rivede le decisioni precedenti quando cambiano il metodo o i dati. [Come decide](docs/raccolta.md#decidere-che-cosa-mostra-una-foto)

Quando lavori sulle foto ricevute:

1. Parti da `npm run raccolta`. Se ci sono foto che nessuno ha ancora letto, leggile tutte con `npm run raccolta -- leggi`, rispondi per ogni muro e registra con `salva`. [Come si leggono](docs/raccolta.md#leggere-tutto-da-ogni-foto)
2. Controlla prima di tutto che le case del gioco esistano ancora. Per una demolizione usa `exclude` o `vuoti` in `scripts/building_overrides.json`. [Correzioni](docs/edifici.md)
3. Porta nel gioco ciò che manca con il [giro automatico](docs/raccolta.md#un-giro-automatico): `npm run raccolta -- giro` sceglie i posti e prepara foto, gioco di partenza e istruzioni. Non chiedere che cosa fare prima. Ripetilo finché trova lavori. Per rifare un singolo fronte c’è `npm run raccolta -- pronti`.
4. A lavoro finito confronta il gioco con gli scatti tenuti da parte: `npm run raccolta -- verifica`. Alcuni restano privati per sempre: di quelli non scrivere nulla nel repository. [Scatti di verifica](docs/raccolta.md#scatti-di-verifica)
5. Metti `letture.json` nella PR. `salva` cancella le foto scaricate, le altre cartelle private in `.cache/raccolta/` cancellale tu.

Gli appunti di `rivedi` sui casi dubbi non cambiano le decisioni: le correzioni operative passano dalla Regia.

La [Regia](docs/regia.md) serve solo in caso di necessità: non aggiungere passaggi che la richiedono. `public/data/richieste-foto.json` elenca le vie in cui il sito chiede foto.

Per i dati aggiornati esegui `node scripts/raccolta/consulta.mjs` per i totali, oppure aggiungi `account` o `contributi` per gli elenchi. Il comando interroga la produzione in sola lettura con la CLI Supabase già autenticata, anche da un worktree appena creato. Se il sandbox blocca la rete, ripeti lo stesso comando con l’accesso a Supabase autorizzato. [Filtri e conteggi](docs/raccolta.md#consultare-account-e-contributi)

Quando una modifica usa un contributo arrivato dal sito, aggiungilo a `public/data/contributi-usati.json` e carica il confronto privato. Dopo la pubblicazione chi l’ha inviato riceve una email. [Avvisare chi ha contribuito](docs/raccolta.md#avvisare-chi-ha-contribuito)

Lo schema del database è in `supabase/migrations/`, le regole del bucket fotografico in `r2/`. Per cambiare lo schema aggiungi una migrazione, con `GRANT` e regole di accesso esplicite per ogni nuova tabella, e verificala in `tests/database.test.mjs`. Non inserire credenziali nel repository. [Database e archivio fotografico](docs/raccolta.md) · [Demo, backup e apertura](docs/apertura.md)

## Pubblicazione

**Ciò che entra in `main` va online da solo e fa partire gli avvisi a chi ha contribuito.** Se una PR richiede modifiche al database o all’archivio delle foto, applicale prima di unirla: nessun passo lo controlla.

A ogni commit su `main` [`pubblica.yml`](.github/workflows/pubblica.yml) costruisce il sito, lo pubblica su GitHub Pages, avvisa chi ha contribuito e [decide che cosa mostrano le foto](docs/raccolta.md#decidere-che-cosa-mostra-una-foto). Se arrivano più commit durante una pubblicazione, la successiva riguarda solo l’ultimo. Il workflow riusa la città già costruita se non cambia nessuno dei file elencati da `sources()` in `scripts/citta.mjs`: per non ricostruirla a ogni ritocco, tieni comandi e interfaccia fuori dai moduli che la città importa.

Ogni commit pubblicato riceve l’etichetta `v0.0.N`, con N successivo all’ultima etichetta: non cancellarle, o la numerazione torna indietro. La versione arriva alla build in `VITE_VERSION`, senza il quale il gioco mostra «Versione di sviluppo». `src/aggiornamento.ts` la confronta con `versione.json` del sito per superare i dieci minuti di cache di GitHub Pages.

La build legge dalle variabili del repository `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROVIDERS`, le quattro `VITE_PRIVACY_*` e, se c’è, `VITE_TURNSTILE_SITE_KEY`. Se mancano la chiave pubblicabile o le etichette, il workflow non pubblica. Per ripubblicare senza un nuovo commit, per esempio dopo aver cambiato una variabile:

```sh
gh workflow run pubblica.yml -R CarloLucibello/Cosenza3d
```

Se una pubblicazione fallisce, resta online la versione precedente. I log sono pubblici e riportano l’errore: non stampare dati personali o credenziali.

- **`npm ci`, impronta della città o `npm run build`:** riproduci il passo in un clone pulito di quel commit con Node 24, la versione del workflow. Le variabili `VITE_*` (`gh variable list -R CarloLucibello/Cosenza3d`) vanno nell’ambiente o in `.env.local`.
- **Avvisi:** esegui `node scripts/raccolta/avvisa.mjs` con `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`. Spedisce solo le email non ancora partite e stampa i codici con un problema.

## Pull request

Se la modifica si vede nel gioco, la descrizione iniziale della PR deve contenere immagini che la spiegano, per esempio la stessa inquadratura prima e dopo. Catturale con `scripts/views.mjs`, salvale in `docs/volo/` e inseriscile con l'indirizzo completo `https://github.com/CarloLucibello/Cosenza3d/blob/<commit>/docs/volo/<file>?raw=true`: nelle descrizioni i percorsi relativi non funzionano. Aggiornale se la PR cambia aspetto. Ometti le immagini quando non c'è nulla da mostrare.
