# Raccolta di segnalazioni e foto

Profili, segnalazioni e stati di revisione stanno in un database PostgreSQL su Supabase. Le foto stanno in un bucket privato di Cloudflare R2 e il database ne conserva i dati e i percorsi. La funzione `contributi` registra gli invii. Accesso, scheda e storico si possono provare in locale con il sito Vite. [Attività](https://github.com/CarloLucibello/Cosenza3d/issues/34)

## Che cosa contiene il database

Lo schema è in [supabase/migrations](../supabase/migrations). Per cambiarlo aggiungi una nuova migrazione, senza modificare quelle già applicate.

| Tabella | Contenuto |
|---|---|
| `profili` | Nome o pseudonimo e link per i crediti. L’indirizzo email resta nell’area riservata di Supabase Auth. |
| `contributi` | Segnalazioni e proposte, con codice di conferma, luogo, vista nel gioco, stato e nota interna. |
| `foto` | Dati dello scatto, crediti, consenso e percorsi dei file in R2. |
| `testi_consenso` | Le versioni del testo accettato con l’invio. |
| `utilizzi` | Dove ogni foto è usata nel gioco. |
| `revisori` | Account autorizzati ad aprire i file privati. |
| `invii_ospiti` | Impronte delle reti da cui scrivono gli ospiti, per limitare gli abusi. |

- **Ospiti** non leggono e non scrivono direttamente nel database.
- **Chi ha un account** modifica il proprio profilo e legge i propri contributi, senza la nota interna e i percorsi in R2.
- **La funzione `contributi`** è l’unica a registrare gli invii.
- **I responsabili** cambiano `stato` e `nota_interna` da Supabase Studio.

Quando cambi il testo del consenso in `segnala.html`, aggiungi la nuova versione a `testi_consenso` con una migrazione. Il collaudo confronta i due testi.

Per eliminare un account che ha inviato foto, cancella prima i file da R2 e le righe corrispondenti di `contributi`. Il database rifiuta l’operazione finché restano foto. Se una foto è usata nel gioco, toglila prima dal gioco e da `utilizzi`. Le segnalazioni solo testuali restano, senza autore.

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

Degli ospiti si conserva un’impronta con chiave della rete di provenienza, non l’indirizzo IP. Ogni ora il database elimina le impronte più vecchie di un giorno e le schede rimaste `in_attesa` da più di due.

Durante l’accesso, il browser conserva la bozza con la foto in IndexedDB e ne conserva l’identificativo in `sessionStorage`. **Torna alla scheda** recupera i campi e la foto e rimuove la copia dal database del browser. Le bozze abbandonate scadono dopo un giorno e vengono rimosse al prossimo utilizzo dell’archivio locale.

## Revisionare i contributi

1. In Supabase Studio, apri **Authentication → Users** e copia l’ID dell’account Cosenza3d da abilitare. Nel **Table Editor** aggiungi una riga in `revisori` con quell’ID nel campo `utente`. Rimuovi la riga per bloccare il rilascio di nuovi link all’account.
2. In `contributi`, filtra per `stato = ricevuto` o cerca il `codice` comunicato da chi ha fatto l’invio. Puoi passare a `in_revisione` e usare `nota_interna` per le osservazioni. Per una scheda con foto, filtra `foto.contributo` per l’ID della scheda e copia `foto.id`. La data `caricata_il` indica che i due file sono stati archiviati.
3. Apri `account.html?revisione` sul sito configurato, accedi con l’account abilitato e incolla l’ID della foto. **Carica foto** mostra la copia JPEG e permette di salvarla. Per scaricare il file con i metadati ricevuti, scegli **Originale con eventuali metadati**. La funzione firma ciascuna lettura per cinque minuti. Chi ottiene il link può usarlo fino alla scadenza, quindi tienilo privato. [URL firmati R2](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
4. In `contributi` imposta `approvato` o `respinto`. Quando la foto viene usata nel gioco, aggiungi in `utilizzi` una riga con `foto.id` nel campo `foto` e l’ID del luogo o il percorso della texture in `elemento`. Per i crediti usa `foto.credito`, salvato al momento dell’invio. Lo stato e i conteggi delle foto approvate e usate compaiono in **I miei contributi**.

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

3. Usa `npx supabase@3.8.0 status -o env --stack contributi-dev` per ricavare `API_URL`, `PUBLISHABLE_KEY` e `MAILPIT_URL` dello stack. Con le prime due avvia Vite su `http://localhost:5173`, origine ammessa dal bucket di prova. Usa sempre la chiave pubblicabile nel sito.

   ```sh
   VITE_SUPABASE_URL='<API_URL>' VITE_SUPABASE_PUBLISHABLE_KEY='<PUBLISHABLE_KEY>' npm run dev -- --host localhost
   ```

4. In **Accedi** usa un indirizzo fittizio e leggi il codice nella casella locale Mailpit. Il collaudo può ripetere il flusso in Chromium con due account fittizi e una foto sintetica. Passa a `COLLECTION_STACK` il nome dello stack di prova per includere anche la revisione.

   ```sh
   COLLECTION_MAIL_URL='<MAILPIT_URL>' COLLECTION_STACK=contributi-dev \
     npx --package=supabase@3.8.0 -- npm run check:collection
   ```

   Il collaudo prova una risposta persa, la ripresa della bozza, il limite di 20 schede per account e i due storici. Per la revisione abilita e revoca il secondo account nel database locale e verifica il download e i conteggi dopo l’approvazione. Nel browser simula la risposta di R2 a un link scaduto, così può provare un nuovo tentativo sia per il caricamento sia per la lettura. `npm test` verifica le durate di 15 e 5 minuti facendo avanzare l’orologio dell’archivio simulato. [CORS di R2](https://developers.cloudflare.com/r2/buckets/cors/)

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

Supabase sospende i progetti gratuiti dopo una settimana senza attività e non ne fa copie di sicurezza. Prima di aprire la raccolta al pubblico scegli il piano a pagamento oppure prepara un’esportazione periodica del database. R2 include 10 GB al mese. [Prezzi Supabase](https://supabase.com/pricing) · [Prezzi R2](https://developers.cloudflare.com/r2/pricing/)

## Attivare la raccolta sul sito pubblico

La build pubblica usa il modulo scaricabile finché le variabili Vite della raccolta sono assenti. Prima di configurarle per la pubblicazione, prepara l’informativa della raccolta con i tempi di conservazione e il contatto per il diritto di cancellazione. Configura inoltre il servizio di invio delle email e copia il modello del codice nei due modelli Supabase **Confirm sign up** e **Magic link**. [Modello del codice](../supabase/templates/codice.html) · [Accesso con codice](https://supabase.com/docs/guides/auth/auth-email-passwordless)

Per abilitare i pulsanti social, imposta `VITE_SUPABASE_PROVIDERS=google,facebook` dopo aver configurato entrambi i provider in Supabase Auth. Registra `account.html` e `account.html?revisione` del sito pubblico tra gli URL di reindirizzamento ammessi. Collauda ciascun accesso e l’invio di una foto fittizia al bucket R2 prima di aprire la raccolta. [Google](https://supabase.com/docs/guides/auth/social-login/auth-google) · [Facebook](https://supabase.com/docs/guides/auth/social-login/auth-facebook)
