# Raccolta di segnalazioni e foto

Profili, segnalazioni e stati di revisione stanno in un database PostgreSQL su Supabase. Le foto stanno in un bucket privato di Cloudflare R2 e il database ne conserva i dati e i percorsi. La funzione `contributi` registra gli invii. Accesso, scheda e storico si possono provare in locale con il sito Vite. [Attività](https://github.com/CarloLucibello/Cosenza3d/issues/34)

## Che cosa contiene il database

Lo schema è in [supabase/migrations](../supabase/migrations). Per cambiarlo aggiungi una nuova migrazione, senza modificare quelle già applicate.

| Tabella | Contenuto |
|---|---|
| `profili` | Nome o pseudonimo e link per i crediti. L’indirizzo email resta nell’area riservata di Supabase Auth. |
| `contributi` | Segnalazioni e proposte, con codice di conferma, luogo, vista nel gioco, stato e nota interna. Nei rilievi include misure, lacune e condizioni d’uso. |
| `foto` | Dati dello scatto, crediti, consenso e percorsi dei file in R2. Nei rilievi indica anche ordine e ruolo. |
| `testi_consenso` | Le versioni del testo accettato con l’invio. |
| `utilizzi` | Dove ogni foto è usata nel gioco. |
| `revisori` | Account autorizzati ad aprire i file privati. |
| `invii_ospiti` | Impronte delle reti da cui scrivono gli ospiti, per limitare gli abusi. |

- **Ospiti** non leggono e non scrivono direttamente nel database.
- **Chi ha un account** modifica il proprio profilo e legge i propri contributi, senza la nota interna e i percorsi in R2.
- **La funzione `contributi`** è l’unica a registrare gli invii.
- **I responsabili** cambiano `stato` e `nota_interna` da Supabase Studio.

Quando cambi il testo del consenso in `segnala.html`, aggiungi la nuova versione a `testi_consenso` con una migrazione. Il collaudo confronta i due testi.

Per cancellare un contributo con foto, rimuovi gli eventuali utilizzi dal gioco e da `utilizzi`. Rimuovi i file associati da R2, poi elimina la riga da `contributi` per cancellare anche i dati in `foto`. Per cancellare anche l’account intervieni in **Authentication → Users** dopo le foto. Le eventuali segnalazioni testuali che non hai cancellato perdono il collegamento al profilo. Se il contributo compariva nell’atlante, genera di nuovo i conteggi.

Per un rilievo applica la procedura all’intero gruppo. Cerca tutte le righe in `foto` filtrando per `contributo`. Elimina entrambe le chiavi definitive di ciascuna foto, anche se `caricata_il` è vuota, ed eventuali file temporanei sotto `in-arrivo/<ID foto>/`. Per cancellare una sessione ancora aperta, imposta prima `respinto` e attendi la scadenza degli URL di caricamento e delle richieste già in corso. Il record della sessione conserva i percorsi finché la cancellazione dei file non è completata.

## Come è organizzato il bucket

| Prefisso | Contenuto |
|---|---|
| `in-arrivo/` | Caricamenti da verificare. R2 li elimina dopo un giorno. |
| `originali/` | File ricevuti, con i loro metadati. |
| `revisione/` | Copie JPEG senza metadati. |

La funzione sposta le foto da `in-arrivo/` alle altre due cartelle dopo averle verificate. Le regole sono in [r2/cors.json](../r2/cors.json) e [r2/scadenze.json](../r2/scadenze.json).

## Come funziona l’invio

Il codice è in [supabase/functions/contributi](../supabase/functions/contributi). Il browser sceglie l’identificativo della scheda, così può ripetere un invio interrotto senza creare doppioni.

1. `POST /functions/v1/contributi` registra la scheda e restituisce il codice di conferma. Se c’è una foto, la scheda resta `in_attesa` e la risposta contiene due URL di caricamento validi 15 minuti, uno per l’originale e uno per la copia.
2. Il browser carica i due file direttamente su R2.
3. `POST /functions/v1/contributi/conferma` controlla dimensione e formato dei file, li sposta in archivio e segna la scheda come `ricevuto`.

Il sito mostra il codice a invio completato. Se un passaggio si interrompe, si può riprovare dalla stessa scheda. Un nuovo tentativo con gli stessi dati usa lo stesso identificativo e, se necessario, ottiene nuovi URL di caricamento.

Le foto richiedono un account. I limiti nelle 24 ore sono 20 schede per account, 5 segnalazioni per rete e 200 in tutto per gli ospiti. Si cambiano nella funzione SQL `registra_contributo`, con una nuova migrazione.

Degli ospiti si conserva un’impronta con chiave della rete di provenienza. Ogni ora il database elimina le impronte più vecchie di un giorno e le schede singole rimaste `in_attesa` da più di due.

Durante l’accesso, il browser conserva la bozza con la foto in IndexedDB e ne conserva l’identificativo in `sessionStorage`. **Torna alla scheda** recupera i campi e la foto e rimuove la copia dal database del browser. Le bozze abbandonate scadono dopo un giorno e vengono rimosse al prossimo utilizzo dell’archivio locale.

### Invio di un rilievo

La [guida alle riprese](riprese.md) spiega come preparare una sequenza. Per provare l’interruzione e la ripresa in un’altra scheda dello stesso browser usa `node tests/rilievo-browser.mjs` con Chrome o `CHROME_PATH`. Il collaudo usa immagini e risposte simulate su un server locale. I test di database e funzione in `npm run check:world` coprono registrazione, limiti, permessi, revisione e cancellazione.

Il percorso manuale registra una scheda con un unico codice e da 2 a 60 foto in ordine, con almeno una foto di rilievo e una di verifica. Il nuovo percorso per le serie registra da 1 a 60 foto: una serie interrotta è valida anche con un solo scatto. La scheda conserva luogo, modo, eventuale ID EUBUCCO, misure e lacune dichiarate, condizioni d’uso e consenso. Ogni foto conserva il credito dichiarato per la sequenza, anche se l’autore modifica il profilo dopo l’invio.

### Serie fotografiche

La pagina `fotografa.html` apre la mappa in zona Loreto o, se il permesso è già concesso, vicino al telefono. Richiede l’accesso per l’invio. Il ritorno da `account.html?foto` ripristina la bozza. Si entra con un codice email o, se abilitato, Google. Il primo invio crea il profilo con lo pseudonimo proposto. Il consenso `2026-12-28-serie` copre le foto proprie di chi ha almeno 18 anni, la revisione privata, le misure e la pubblicazione di modelli e texture derivati. È una scelta per il prototipo che va verificata prima dell’apertura al pubblico.

**Galleria** ordina per ora locale EXIF. Separa giornate diverse, intervalli oltre 30 secondi, spostamenti oltre 45 m e immagini prive di orario. Usa il fuso dello scatto solo quando è specificato. Non usa la data di modifica del file né il GPS del telefono per le foto importate. Se mancano coordinate utili, si indica un edificio per il gruppo. Lo ZIP locale ha lo stesso formato di quello per i revisori.

**Palazzo** e **Strada** propongono lo scatto automatico dopo il primo scatto manuale con segnale GPS sufficiente. **Rilievo** si sblocca dopo tre serie Palazzo complete inviate dallo stesso browser con quell’account. Per 20–60 scatti di un dettaglio offre una stima della sovrapposizione se sono note posizione e direzione, e una misura facoltativa. Il browser chiede la camera posteriore e lo zoom 1× quando può controllarlo. L’orientamento relativo da solo dà l’inclinazione. Il GPS viene spento alla chiusura della fotocamera e all’uscita dalla pagina.

La bozza locale contiene al massimo 60 foto e 600 MB in totale. Il browser prepara gli scatti uno per volta. Per mostrare l’elenco usa miniature con lato lungo fino a 320 pixel, conservate solo nella bozza locale in IndexedDB. L’invio comprende l’originale e la copia di revisione fino a 4096 pixel. Il conto dei byte si riferisce ai file da inviare.

**Solo con il Wi-Fi** compare quando il browser indica il tipo di connessione. L’app lo controlla prima dei trasferimenti. Un trasferimento già iniziato può finire su un’altra rete. Finché resta aperta, la pagina segue il progresso. Se la chiudi, riaprila e premi **Riprendi invio**. La bozza con invio iniziato mantiene la sequenza e il consenso iniziali.

#### Registrazione e archivio

I percorsi seguenti sono richieste POST sotto `/functions/v1/contributi` con accesso autenticato.

| Percorso | Dati e risposta |
|---|---|
| `/rilievo` | Registra `id`, `luogo`, `credito`, `consenso`, eventuali `descrizione`, `riferimento`, `misure`, `lacune` e `condizioni`, e l’elenco `foto`. Il percorso nuovo richiede `consenso: "2026-12-28-serie"` e `modo` pari a `libera`, `palazzo`, `strada`, `galleria` o `rilievo`; `edificio` è facoltativo e contiene l’ID EUBUCCO della sagoma. Per conservare il percorso manuale precedente sono ancora accettati `consenso: "2026-12-28-rilievi"`, da 2 a 60 scatti e almeno un ruolo per tipo. Ripetere l’ID restituisce il progresso del gruppo già registrato. |
| `/rilievo/stato` | Con `id` restituisce il codice, lo stato e l’elenco ordinato delle foto, ciascuna con `id`, `ordine`, `ruolo` e `caricata_il`. |
| `/rilievo/carica` | Con `id` e `foto_id` restituisce lo stato e, per uno scatto ancora da archiviare, i due URL firmati di caricamento. |
| `/rilievo/conferma` | Con gli stessi identificativi verifica e archivia un solo scatto, poi restituisce il progresso aggiornato. Dopo l’ultimo scatto la scheda passa a `ricevuto`. |

Ogni versione ha un massimo di 30 MB. Originali e copie di revisione contano insieme nel limite di 600 MB per gruppo. Il rilievo manuale mantiene il tetto di tre rilievi e 600 MB nelle 24 ore per account, oltre al limite complessivo preesistente di venti schede. Le serie nuove ammettono fino a 30 invii e 2 GB nelle 24 ore per account. Le quote si riservano alla registrazione. R2 riceve richieste firmate per il tipo e la lunghezza esatti e il servizio ricontrolla i byte prima di copiare i file. Se una copia si interrompe, i file della bozza permettono di riprendere con gli stessi identificativi. Gli scatti già confermati vengono saltati.

Ogni scatto della serie può includere `scattata_il` (data), `istante` (data e ora ISO con fuso), `latitudine`, `longitudine`, `gps_precisione`, `gps_origine`, `direzione`, `nord` e `inclinazione` in gradi da −90 a 90. Le coordinate richiedono origine e coppia completa; la precisione richiede le coordinate. La funzione rifiuta metadati fuori intervallo e assegna il ruolo `verifica` a ogni ottavo scatto, `rilievo` agli altri. Il browser deve inviare già quei ruoli e il server li ricontrolla.

La revisione privata di una serie restituisce, insieme all’URL temporaneo della foto, un oggetto `metadati` con i dati della serie e dello scatto. Per il consenso `2026-12-28-serie`, `metadati.serie.scatti` contiene gli UUID di tutte le foto della stessa serie, in ordine di scatto. Il campo è disponibile solo a un revisore autenticato quando tutta la serie è archiviata; i metadati includono coordinate e restano privati. Il percorso attuale conserva gli originali. Una loro eliminazione futura richiede prima una copia derivata verificata e una procedura che la registri. La raccolta non cancella originali in automatico.

La ripresa è disponibile per sette giorni dalla registrazione. La pulizia oraria elimina dopo otto giorni i rilievi incompleti che non hanno raggiunto il passaggio in archivio. Per gli altri filtra `rilievo = true`, `stato = in_attesa` e `creato_il < now() - interval '8 days'`, poi applica periodicamente la procedura di cancellazione. Questo filtro include anche i casi in cui una copia si è interrotta prima della conferma.

## Revisionare i contributi

1. In Supabase Studio, apri **Authentication → Users** e copia l’ID dell’account Cosenza3d da abilitare. Nel **Table Editor** aggiungi una riga in `revisori` con quell’ID nel campo `utente`. Rimuovi la riga per bloccare il rilascio di nuovi link all’account.
2. In `contributi`, filtra per `stato = ricevuto` o cerca il `codice` comunicato da chi ha fatto l’invio. Puoi passare a `in_revisione` e usare `nota_interna` per le osservazioni. Per una scheda con foto, filtra `foto.contributo` per l’ID della scheda e copia `foto.id`. La data `caricata_il` indica che i due file sono stati archiviati.
3. Apri `account.html?revisione` sul sito configurato, accedi con l’account abilitato e incolla l’ID della foto. **Carica foto** mostra la copia JPEG e permette di salvarla. Per una serie completa di **Fotografa la città** compare anche **Scarica serie in ZIP**. Lo ZIP contiene i JPEG e `serie.json` con le coordinate disponibili. Esclude originali, profilo, crediti e link firmati. Conservalo in privato e oscura volti e targhe prima della [lettura assistita](serie.md). Per scaricare il file con i metadati ricevuti, scegli **Originale con eventuali metadati**. La funzione firma ciascuna lettura per cinque minuti. Chi ottiene il link può usarlo fino alla scadenza, quindi tienilo privato. [URL firmati R2](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
4. In `contributi` imposta `approvato` o `respinto`. Quando la foto viene usata nel gioco, aggiungi in `utilizzi` una riga con `foto.id` nel campo `foto` e l’ID del luogo o il percorso della texture in `elemento`. Per i crediti usa `foto.credito`, salvato al momento dell’invio. Lo stato e i conteggi delle foto approvate e usate compaiono in **I miei contributi**.

Per un rilievo ricevuto, ordina le righe di `foto` per `ordine`, leggi le misure, le lacune e le condizioni d’uso della scheda e controlla che ogni foto abbia `caricata_il`. Tieni da parte le foto con ruolo `verifica` per confrontare il risultato finale. Registra un utilizzo per ogni foto usata in un modello o in una texture, con il percorso o l’identificativo del prodotto derivato.

## Aggiornare la copertura dell’atlante

Dopo la revisione, esegui questa richiesta nel **SQL Editor** di Supabase Studio. Copia il valore JSON della cella `conteggi` in un file nella cartella `.cache/`.

```sql
select public.copertura_raccolta() as conteggi;
```

```sh
npm run riferimenti -- --importa-raccolta .cache/copertura-raccolta.json
git diff -- docs/riferimenti/atlante/raccolta.json
```

La funzione conta le foto verificate in archivio e approvate da un revisore. Restituisce coppie come `"duomo_facciata": 2`. L’importazione ammette soltanto identificativi pubblici dell’atlante e numeri interi positivi. Conserva in Git il riepilogo `raccolta.json`. La build lo pubblica nelle schede dei luoghi e dei settori. Il riepilogo non contiene file, URL, profili, contatti, coordinate o metadati degli invii. Le conte per frontale e scorcio continuano a usare i riferimenti pubblici classificati. Ripeti l’esportazione dopo correzioni di stato o cancellazioni.

## Provare in locale

`npm test` include i controlli delle migrazioni, delle regole di accesso e della funzione con un archivio simulato, oltre al collaudo del sito e del gioco. Per provare l’accesso e l’invio con servizi locali occorrono Supabase, Mailpit e un endpoint S3 di sviluppo.

1. Dalla radice del progetto esegui `npm ci`, poi avvia uno stack Supabase locale dedicato. Il runtime nativo è disponibile su macOS con Apple silicon e su Linux. Con Docker, usa `--runtime docker`.

   ```sh
   export SUPABASE_EXPERIMENTAL_STACK_ENABLED=1
   npx supabase@3.8.0 start --stack contributi-dev --runtime native
   ```

2. In un altro terminale avvia l’archivio S3 simulato. Con il runtime nativo la funzione può raggiungerlo su loopback.

   ```sh
   uvx --from 'moto[server]' moto_server -H 127.0.0.1 -p 54380
   ```

   Crea il bucket di prova e avvia la funzione con le credenziali fittizie.

   ```sh
   node scripts/archivio-locale.mjs
   SUPABASE_EXPERIMENTAL_STACK_ENABLED=1 npx supabase@3.8.0 functions serve \
     --stack contributi-dev --env-file .cache/r2-local.env
   ```

   Con Docker serve un endpoint raggiungibile anche dal container delle funzioni. L’URL di caricamento firmato deve funzionare sia dal container sia dal browser e usare lo stesso host.

3. Usa `npx supabase@3.8.0 status --env --output-format json --stack contributi-dev` per ricavare `API_URL`, `PUBLISHABLE_KEY` e `MAILPIT_URL` dello stack. Con le prime due avvia Vite su `http://localhost:5173`, origine ammessa dal bucket di prova. Usa sempre la chiave pubblicabile nel sito.

   ```sh
   VITE_SUPABASE_URL='<API_URL>' VITE_SUPABASE_PUBLISHABLE_KEY='<PUBLISHABLE_KEY>' npm run dev -- --host localhost
   ```

4. In **Accedi** usa un indirizzo fittizio e leggi il codice nella casella locale Mailpit. Il collaudo può ripetere il flusso in Chromium con due account fittizi e una foto sintetica. Passa a `COLLECTION_STACK` il nome dello stack di prova per includere anche la revisione.

   ```sh
   COLLECTION_MAIL_URL='<MAILPIT_URL>' COLLECTION_STACK=contributi-dev \
     npx --package=supabase@3.8.0 -- npm run check:collection
   ```

   Il collaudo prova una risposta persa, la ripresa della bozza, il limite di 20 schede per account e i due storici. Un ulteriore account importa una foto senza EXIF, sceglie la sagoma sulla mappa, entra con il codice email e invia la serie con uno pseudonimo automatico. Per la revisione abilita e revoca il secondo account nel database locale e verifica il download e i conteggi dopo l’approvazione. Nel browser simula la risposta di R2 a un link scaduto, così può provare un nuovo tentativo sia per il caricamento sia per la lettura. `npm test` verifica le durate di 15 e 5 minuti facendo avanzare l’orologio dell’archivio simulato. [CORS di R2](https://developers.cloudflare.com/r2/buckets/cors/)

   Le catture sono in `.cache/collection/`. Per la suite `npm test` lascia vuote le variabili Vite della raccolta. Quando hai finito, ferma Vite, la funzione e Moto, poi esegui `npx supabase@3.8.0 stop --stack contributi-dev` con il runtime sperimentale attivo.

## Servizi online

Il database è nel progetto Supabase [Cosenza3d](https://supabase.com/dashboard/project/epttyqtylxahxhyhyhxu), in Irlanda (`eu-west-1`). Le foto andranno nel bucket R2 `cosenza3d-foto`, in giurisdizione UE. Per abilitare la revisione applica la migrazione (passaggio 2), aggiorna le regole CORS del bucket per la lettura dal sito (comando `cors set` del passaggio 3) e pubblica la funzione (passaggio 6).

Per ricreare tutto da zero servono un account Supabase e uno Cloudflare.

1. Crea su [Supabase](https://supabase.com/dashboard) un progetto in una regione dell’Unione europea e conserva la password del database in un gestore di password.
2. Collega il repository e applica le migrazioni. Il codice del progetto è nell’indirizzo della dashboard.

   ```sh
   npx supabase@3.8.0 login
   npx supabase@3.8.0 link --project-ref <codice-progetto>
   npx supabase@3.8.0 db push --remote --dry-run
   npx supabase@3.8.0 db push --remote
   ```

3. Attiva R2 dalla dashboard di Cloudflare, poi crea il bucket. La giurisdizione UE non si può cambiare in seguito.

   ```sh
   npx wrangler@4.177.0 login
   npx wrangler@4.177.0 r2 bucket create cosenza3d-foto --jurisdiction eu
   npx wrangler@4.177.0 r2 bucket cors set cosenza3d-foto --jurisdiction eu --file r2/cors.json
   npx wrangler@4.177.0 r2 bucket lifecycle set cosenza3d-foto --jurisdiction eu --file r2/scadenze.json
   ```

4. In **R2 → API Tokens** crea un **Account API token** con permesso **Object Read & Write**, limitato a `cosenza3d-foto`. Conservalo fuori dal repository e non incollarlo in issue o chat.
5. Scrivi in un file temporaneo fuori dal repository `R2_ENDPOINT` (`https://<account-id>.eu.r2.cloudflarestorage.com`), `R2_BUCKET`, `R2_ACCESS_KEY_ID` e `R2_SECRET_ACCESS_KEY`. Salvali tra i segreti di Supabase, dove li leggerà la funzione `contributi`, poi cancella il file.

   ```sh
   npx supabase@3.8.0 secrets set --env-file <file>
   ```
6. Pubblica la funzione.

   ```sh
   npx supabase@3.8.0 functions deploy contributi --use-api
   ```

## Limiti del piano gratuito

I progetti Supabase gratuiti possono essere sospesi dopo una settimana di inattività. Quando la raccolta è attiva, un [controllo automatico](apertura.md#6-controllo-automatico) la interroga ogni sei ore. La raccolta usa un’esportazione propria per avere una copia recuperabile anche sul piano gratuito. [Copie di sicurezza Supabase](https://supabase.com/docs/guides/platform/backups) · [Prezzi R2](https://developers.cloudflare.com/r2/pricing/)

## Backup e ripristino

Prima dell’apertura, pianifica una copia giornaliera su una macchina che resta accesa ed eseguine una prima di ogni migrazione. [Attivare il backup giornaliero](apertura.md#2-attivare-il-backup-giornaliero). Conserva i dump in uno spazio privato cifrato, accessibile a chi ripristina la raccolta. Usa `pg_dump` della stessa versione maggiore del server o più recente, una connessione diretta o il pooler in modalità sessione e una password libpq fuori da Git. [Connessione a PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres)

```sh
PGSERVICE=cosenza-raccolta bash scripts/backup-raccolta.sh /percorso/backup/raccolta-AAAA-MM-GG.dump
```

Il dump comprende dati applicativi, identità e account. Le migrazioni ricreano lo schema e il testo del consenso. Le sessioni, i codici di accesso e le impronte delle reti degli ospiti scadono e non entrano nella copia. Mantieni una copia separata e privata di `originali/` e `revisione/`, con gli stessi percorsi delle foto. Conserva a parte la configurazione dei servizi e i segreti. Registra le cancellazioni da riapplicare se devi recuperare un dump più vecchio.

Per verificare un ripristino, prepara un progetto di prova vuoto con la stessa versione di Supabase Auth e le stesse migrazioni. Controlla la destinazione prima di importare.

```sh
PGSERVICE=cosenza-ripristino pg_restore --exit-on-error --single-transaction \
  --data-only --no-owner --no-acl --dbname=postgres /percorso/backup/raccolta-AAAA-MM-GG.dump
```

Controlla profili, schede, conteggi, identità e revisori. Nell’ambiente recuperato riconfigura SMTP e OAuth, collega la copia del bucket e prova un nuovo accesso e la lettura di una foto. Chi aveva una sessione deve accedere di nuovo. Abbiamo verificato il ripristino del database su un secondo stack locale con account, foto e utilizzi fittizi. [Guida Supabase al ripristino](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)

## Attivare la raccolta sul sito pubblico

### Informativa e conservazione

La build pubblica usa il modulo scaricabile finché le variabili Vite della raccolta sono assenti. Quando la raccolta è online, **Segnala** e **Accedi** rimandano all’informativa di Carlo Lucibello e al contatto per esercitare i diritti. La scadenza per segnalazioni, foto e relativi metadati è a 10 anni dall’invio. Durante il controllo periodico, cerca in `contributi` le schede con `creato_il <= now() - interval '10 years'` e applica la [procedura di cancellazione](#che-cosa-contiene-il-database). Controlla anche le scadenze delle copie di sicurezza.

Prima di attivare il servizio, completa il testo nelle variabili della build con le condizioni effettive.

| Variabile | Testo pubblico |
|---|---|
| `VITE_PRIVACY_BASI` | Basi giuridiche per gli invii, gli account, l’uso delle fotografie e i limiti antiabuso, con la finalità di ciascun trattamento. |
| `VITE_PRIVACY_CONSERVAZIONE` | Durata degli account, dei profili e delle copie di sicurezza. |
| `VITE_PRIVACY_FORNITORI` | Fornitore SMTP e altri destinatari effettivi dei dati, con i collegamenti ai loro siti se necessari. |
| `VITE_PRIVACY_TRASFERIMENTI` | Paesi in cui sono trattati i dati ed eventuali garanzie per i trasferimenti fuori dallo Spazio economico europeo. |

Vite richiede queste informazioni e un indirizzo API HTTPS per una raccolta online. Per le prove in locale sono sufficienti l’API su loopback e la chiave pubblicabile. [Informazioni da fornire alla raccolta dei dati](https://www.garanteprivacy.it/diritti/diritto_essere_informati)

### Accesso e pubblicazione

1. In Supabase Auth configura un servizio SMTP per le email di accesso. Copia il [modello del codice](../supabase/templates/codice.html) in **Confirm sign up** e **Magic link** e prova entrambi gli invii. Il modulo accetta codici numerici da 6 a 10 cifre. [SMTP personalizzato](https://supabase.com/docs/guides/auth/auth-smtp) · [Accesso con codice](https://supabase.com/docs/guides/auth/auth-email-passwordless)
2. Crea un client OAuth web con Google e un’app con Facebook Login. Nei due servizi registra `https://<codice-progetto>.supabase.co/auth/v1/callback`. In **Authentication → Providers** attiva ciascun provider con il suo ID e segreto. In **URL Configuration** aggiungi gli indirizzi HTTPS completi di `account.html`, `account.html?revisione` e `account.html?foto` del sito e dell’ambiente di prova. Il login avviato da `account.html?foto` offre codice email e Google; Facebook resta disponibile nel login generale, non in questo percorso. Usa `VITE_SUPABASE_PROVIDERS=google,facebook` quando entrambi sono attivi. [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Facebook](https://supabase.com/docs/guides/auth/social-sign-in/auth-facebook)
3. Esegui il collaudo con un’origine HTTPS di prova e abilita quella origine nel CORS del bucket di prova. Applica le [migrazioni e la funzione](#servizi-online) nell’ambiente usato per il collaudo.
4. Dopo il collaudo, imposta `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, i provider attivi e le quattro variabili dell’informativa nelle **Actions variables** di GitHub. Esegui **Pubblica Cosenza3d** da `main`. Il workflow mostra il link al codice in **Contribuisci** quando il repository sorgente è pubblico.

### Collaudo su Android, iPhone e servizi online

Usa Chrome su un Android fisico e Safari su un iPhone fisico. Annota modello, versione del sistema e del browser, esito e codice delle sole schede fittizie.

1. Apri **Contribuisci**, scegli un luogo ed entra nel modulo. Prova **Scatta una foto** e la selezione di un’immagine dalla libreria. Accedi con il codice ricevuto per email e controlla che luogo, foto e testo tornino nella scheda. Ripeti l’accesso con ciascun provider social abilitato.
2. Nega la posizione, rimuovi eventuali coordinate importate, ruota lo schermo e invia una foto. Prova anche un allegato non supportato e controlla che l’errore permetta di scegliere un altro file. Il sistema può rimuovere i metadati prima di consegnare la foto al sito.
3. Interrompi la connessione durante un invio e riprova dalla stessa scheda. Controlla il codice e verifica in **I miei contributi** che esista una sola proposta.
4. Sul bucket di prova verifica che arrivino originale e copia senza metadati. Controlla che il caricamento con lo stesso URL venga rifiutato dopo 15 minuti e che il link di lettura del revisore scada dopo 5. Riprova dal sito per ottenerne di nuovi. Tieni i link temporanei fuori dalle catture e dai rapporti. Elimina i dati di prova al termine.

Per ripetere parte della prova Android con lo stack locale del [collaudo](#provare-in-locale), collega il telefono via USB e inoltra con `adb reverse` la porta TCP 5173, la porta dell’API e quella di Moto (54380). Apri `http://localhost:5173` sul telefono e leggi i codici in Mailpit sul computer. Questo percorso usa servizi fittizi e permette di verificare la fotocamera e il selettore del dispositivo.
