# Regia

La Regia è la pagina di chi cura Cosenza3d: rivede le foto ricevute, controlla i muri letti dalle foto e decide in quali vie chiederne altre. Gira solo sul computer che la avvia. Il gioco cambia quando unisci la pull request che la Regia apre.

```sh
npm run regia
```

Apri l’indirizzo stampato nel terminale. Contiene una chiave: chi usa lo stesso computer senza la chiave non entra. Da VS Code in remoto l’editor inoltra la porta da solo. Con `-- --porta 5000` cambi porta. Servono le dipendenze del progetto, [uv](https://docs.astral.sh/uv/) e `gh` già autenticato. Alla prima lettura si scarica il modello, circa 1,6 GB.

## Che cosa fai tu

| Sezione | Che cosa vedi | Che cosa decidi |
|---|---|---|
| **Foto** | Un invio alla volta, con luogo, note e palazzo indicato | **Approva** o **Respingi**. Se il palazzo è sbagliato tocca quello giusto sulla mappa |
| **Muri** | Un muro alla volta: contorno e aperture sulla foto, schema di come sarà nel gioco | **Va bene** o **Scarta**. Le correzioni sono facoltative |
| **Raccolta** | Le vie con più facciate senza foto | **Scegli le 10 più utili**, oppure accendi e spegni le singole vie |

**Pubblica** raccoglie tutto in una pull request. Prima di aprirla elenca che cosa contiene e quante email partiranno. Dopo ogni decisione c’è **Annulla**.

Al primo avvio collega la raccolta con l’email di un [account abilitato](raccolta.md#revisionare-i-contributi) e il codice ricevuto.

### Una passeggiata per il confronto

In **Fotografa → Strada** scegli **Riserva la passeggiata alla verifica** prima del primo scatto. Ripeti la scelta per ogni serie della seconda uscita, anche se cambi lato della via.

In **Foto** la Regia mostra prima gli invii ordinari. Per le passeggiate di verifica vedi solo luogo, data, codice e numero di foto. Completa le correzioni, salva le viste del gioco e solo allora scegli **Mostra** per quella serie. Se usi il confronto per correggere ancora il gioco, serviranno foto nuove per giudicare la correzione.

Puoi nascondere le foto o decidere se approvarle o respingerle. L’approvazione registra le impronte delle copie di revisione ed elimina le copie locali. La Regia esclude tutta la serie dalle misure dei muri e dal conteggio dei palazzi fotografati. Riconosce in seguito le copie identiche, ma un ritaglio o una ricompressione possono cambiare l’impronta.

![Un muro del Lungo Crati letto da una sola foto](volo/regia/muri.jpg)

Foto di [Sharon Hahn Darlin](https://commons.wikimedia.org/wiki/File:Cosenza,_Calabria,_Italia_%F0%9F%87%AE%F0%9F%87%B9_-_Urban_River.jpg), CC BY 2.0, con il contorno e le aperture della Regia.

### Correggere un muro

- **Il contorno è fuori posto:** trascina gli angoli gialli. Le aperture si rileggono subito e i tuoi ritocchi restano.
- **Un’apertura è sbagliata:** toccala e scegli il tipo, oppure **Togli**. Se manca, tocca il punto vuoto.
- **I piani non tornano:** usa − e +. Il conto è dei piani sopra il piano terra.
- **È un altro lato:** toccalo sulla mappa piccola.

| Tasto | Azione |
|---|---|
| `A` o `Invio` | Approva |
| `R` nelle foto, `X` nei muri | Respingi, scarta |
| `S` | Salta il muro |
| `Z` | Annulla l’ultimo ritocco |
| `1`–`5`, `Canc` | Tipo dell’apertura scelta, togli |
| `←` `→` | Foto precedente e successiva |

La rotella ingrandisce la foto, trascinandola la sposti, `0` la rimette intera.

### Controllare larghezza e scala

Apri **Larghezza e scala** nella scheda del muro. Con **Segna la prima coppia** tocca il bordo sinistro e quello destro del fronte alla stessa altezza. Ripeti almeno un metro sopra o sotto. Scegli la tolleranza in pixel in base a quanto sono leggibili i bordi. La larghezza riguarda l’intero lato della sagoma selezionato sulla mappa. Se vedi solo una porzione del lato, per esempio una delle campate di Piazza Bilotti, lascia la coppia vuota. Lo stesso vale se uno spigolo è coperto. Durante la marcatura il contorno e le aperture spariscono dalla foto.

Con **Valuta e salva riscontri** la Regia interseca i raggi dei punti segnati con il piano del muro. Mostra la larghezza della sagoma, quella letta per ogni coppia, il suo intervallo dato dalla tolleranza e lo scarto dagli spigoli attesi. Una coppia basta a rilevare un’incompatibilità. Per un esito compatibile ne servono due ben separate. Se le misure fanno sospettare un lato sbagliato, prova un altro lato sulla mappa e rivaluta gli stessi punti. Spostare gli angoli gialli cambia la lettura delle aperture, mentre i riscontri usano la posa originale.

Per la scala usa **Lato di riscontro LiDAR** o **Scegli la gronda sulla mappa**. Cerca un altro edificio e indica come lo hai riconosciuto, per esempio da uno spigolo oltre una traversa. Segna due punti ben distanti all’attacco della gronda al muro. Fissa la tolleranza in metri in base alla leggibilità dei punti e alla precisione del rilievo prima di salvare. La scheda mostra la quota ricavata da ciascun punto accanto alla quota del profilo LiDAR. Un raggio che manca il lato o una gronda coperta lascia la scala incerta.

La posa automatica legge anche il cielo. Se le quote automatiche rientrano nella tolleranza, per confermare la scala serve anche una posa documentata che abbia escluso quella gronda. Oggi la Regia riconosce le pose della Santoro e di tre foto di San Gaetano e Palazzo Valdesi, legate all’impronta delle immagini di lavoro e al lato di riscontro già controllato. Le altre foto possono mostrare uno scarto incompatibile, oppure un accordo ancora incerto. [Misure e fonti dei casi di lavoro](verifica-fronti/riscontri.md#misure-sui-tre-casi-di-lavoro)

Le misure salvate restano nella scheda locale. Un’incompatibilità blocca sia **Va bene** sia l’approvazione in gruppo. Se hai toccato il punto sbagliato, risegna la coppia e salva il nuovo riscontro. Un riscontro incerto o assente consente la revisione consueta, anche per le schede precedenti prive di posa.

### Fronti bassi da verificare

In **Muri**, la Regia disegna a tratteggio le aperture a terra confermate da due foto. Controlla che il contorno tocchi la base, la gronda e i due estremi del muro. Se sposti gli angoli o cambi lato, i tratteggi della misura iniziale spariscono. **Va bene** resta disattivato finché i piani alti sono da determinare. Se la foto mostra un piano in più, puoi indicarlo con **+** dove l’altezza lo consente. Altrimenti salta o scarta la proposta. Il piano terra resta al generatore.

La prova riguarda muri alti fra 2,40 e 9,50 m quando manca una lettura ordinaria. Richiede quote LiDAR, posa sicura, visuale libera e due foto allineate che comprendano il muro intero con un margine dell’1% del lato corto. Le stesse due viste devono confermare almeno due aperture, distanti fra loro almeno 2 m. I centri devono concordare entro 60 cm, con punteggio almeno 0,5 e senza dubbi su tipo, bordi o ostacoli. Almeno una porta, vetrina o serranda deve essere alta almeno 1,60 m e avere la soglia entro 55 cm dalla base.

Per proporre un primo piano servono almeno due aperture alte, ben separate dal piano terra, allineate e compatibili con la gronda. Una finestra isolata lascia il conto in sospeso. Queste proposte richiedono sempre la verifica individuale. Le prove su [cinque lati di Loreto e via Misasi](../tests/serie-bassi.test.mjs) usano le sagome reali e aperture simulate.

## Che cosa fa da sola

1. **Legge.** Quando approvi un invio scarica le copie di revisione, trova le aperture con SAM 3.1, cerca da dove è stata scattata ogni foto confrontandola con sagome e quote LiDAR, e ricava piani e campate. Un invio di due foto richiede circa mezzo minuto. Le foto del [catalogo](riferimenti/README.md) si leggono quando non ci sono invii.
2. **Confronta.** Se il lettore ordinario conferma le file complete e tutte le aperture che finirebbero nel gioco, il muro porta l’etichetta **Due foto concordano** e si può approvare insieme agli altri confermati. Se concordano i piani ma manca il riscontro su qualche apertura, compare **Serie da verificare**.
3. **Scarta il rumore.** Con una sola foto un muro arriva in coda se ha almeno tre aperture su almeno metà dei piani. Per un invio senza letture buone resta al massimo una proposta, segnata **Lettura incerta**.
4. **Lascia stare i modelli dedicati.** Un muro già disegnato a mano non entra in coda. La Regia lo dice nella nota dell’invio.
5. **Ordina le vie.** Conta i metri di facciata senza foto né modello e dà più peso a ciò che è vicino a Corso Mazzini. Le vie scelte compaiono in **Fotografa la città**, sulla mappa e come scorciatoie.

### Preparare una passeggiata

In **Raccolta** cerca una via per nome, anche fuori dalle prime 40. Per [piazza Loreto e via Misasi](foto-citta/loreto-misasi.md), **Prima delle riprese** mostra la pianta del tratto, gli scatti da fare e i riferimenti del catalogo. Puoi aprirli senza cambiare le richieste del sito. La classifica e **Scegli le 10 più utili** considerano sempre tutte le vie. Le note di orientamento restano separate dal conto dei metri di facciata.

In **Sezioni ogni metro** sposta il cursore o usa **−** e **+**. Il segno arancione sulla pianta mostra dove passa il taglio. Sinistra e destra si leggono da A verso B. Le quote orizzontali vengono dai bordi e dalle sagome del gioco. Il rialzo del cordolo è quello previsto dal modello. Una quota vuota segnala un bordo incerto, un incrocio o un dato mancante. La scheda indica dove il marciapiede arriva a filo muro o supera il margine del modello. Sotto il disegno trovi cosa misurare sul posto. [Tratti e riscontri](foto-citta/loreto-misasi.md#sezioni-stradali-prima-del-sopralluogo)

## Dove finiscono le decisioni

| File | Contenuto |
|---|---|
| `public/data/prospetti.json` | Piani, campate e aperture dei muri approvati, nel [formato dei prospetti](prospetti.md). Colori e altri campi già presenti restano |
| `public/data/richieste-foto.json` | Vie in cui il sito chiede foto |
| `public/data/contributi-usati.json` | Invii usati. Dopo la pubblicazione chi li ha mandati riceve [una email](raccolta.md#avvisare-chi-ha-contribuito), qui senza confronto fotografico |

La pull request nasce in una copia temporanea di `origin/main`, su un ramo `cl/regia-<data>`. Il tuo checkout resta com’è.

Decisioni, sessione e copie delle foto stanno in `.cache/regia/`, leggibile solo dal tuo utente ed esclusa da Git. Le copie di un invio si cancellano quando i suoi muri sono pubblicati, quando lo respingi, o al riavvio se li hai scartati tutti. Le foto ricevute non escono dal computer. La Regia esclude dalle misure anche uno scatto ogni otto delle serie ordinarie e le foto dei [controlli](verifica-fronti/README.md).

## Limiti

- **Una sola foto può ingannare.** Il programma può riconoscere il palazzo sbagliato e dichiararsi sicuro, soprattutto se il soggetto non è fra le sagome. Per questo legge solo foto legate a un palazzo o a un punto di scatto e ti mostra sempre il contorno. Guarda che gli angoli cadano sugli spigoli veri.
- **Il catalogo web offre poco alla lettura.** Mostra quasi solo edifici con un modello dedicato. Nella prova del 30 dicembre 2026, 53 foto erano legate a un luogo noto. Hanno dato 16 muri, 3 dei quali leggibili. I muri nuovi verranno soprattutto dagli invii.
- **Si leggono i piani alti.** Piano terra, colori, profondità di balconi e logge restano al generatore. Il tipo si corregge a mano.
- **Le foto senza posizione** si fermano finché non indichi il palazzo. Le trovi nella sezione **Foto**.

## Come è fatta

| File | Compito |
|---|---|
| `scripts/regia/server.mjs` | Serve la pagina su `127.0.0.1`, controlla ogni richiesta e mette in fila le letture |
| `scripts/regia/leggi.mjs` | Legge le foto in un processo a parte, a bassa priorità |
| `scripts/regia/muro.mjs` | Dai quattro angoli al prospetto. Lo usano sia il server sia la pagina |
| `scripts/regia/vie.mjs` | Classifica le vie di `public/data/vie.json`, che `uv run --script scripts/vie.py` ricava da OpenStreetMap. I nomi incerti sono fra le [vie da verificare](vie-da-verificare.md) |
| `scripts/regia/raccolta.mjs`, `deposito.mjs`, `pubblica.mjs` | Servizio della raccolta, stato locale, pull request |
| `scripts/regia/app/` | La pagina, senza librerie |
| `scripts/facciate/`, `scripts/serie/` | Segmentazione, ricerca della fotocamera, confronto fra viste |

Indirizzo e chiave pubblica del servizio vengono da `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` nell’ambiente o in `.env.local`, altrimenti dalle variabili del repository GitHub. `tests/regia.test.mjs` e `tests/regia-browser.mjs` provano tutto il percorso con un servizio finto.

Le [schede dei fronti misurati a mano](riferimenti/facciate/) restano nel repository. Dopo averne corretta una, `node --experimental-strip-types scripts/facciate/esporta.mjs` riscrive il file di gioco che ne deriva.

La Regia sostituisce i comandi `facciate`, `isolati`, `serie` e `foto-citta` e la revisione da `account.html`. Le loro guide si leggono nel [commit f2e91d0](https://github.com/CarloLucibello/Cosenza3d/tree/f2e91d0/docs).
