# Raccolta di segnalazioni e foto

Profili, segnalazioni e stati di revisione stanno in un database PostgreSQL su Supabase. Le foto stanno in un bucket privato di Cloudflare R2 e il database ne conserva solo i dati e i percorsi. La funzione `contributi` registra gli invii. Accesso e invio dal sito sono ancora da realizzare. [Attività](https://github.com/CarloLucibello/Cosenza3d/issues/34)

## Che cosa contiene il database

Lo schema è in [supabase/migrations](../supabase/migrations). Per cambiarlo aggiungi una nuova migrazione, senza modificare quelle già applicate.

| Tabella | Contenuto |
|---|---|
| `profili` | Nome o pseudonimo e link per i crediti. L’indirizzo email resta nell’area riservata di Supabase Auth. |
| `contributi` | Segnalazioni e proposte, con codice di conferma, luogo, vista nel gioco, stato e nota interna. |
| `foto` | Dati dello scatto, crediti, consenso e percorsi dei file in R2. |
| `testi_consenso` | Le versioni del testo accettato con l’invio. |
| `utilizzi` | Dove ogni foto è usata nel gioco. |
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

Le foto richiedono un account. I limiti nelle 24 ore sono 20 schede per account, 5 segnalazioni per rete e 200 in tutto per gli ospiti. Si cambiano nella funzione SQL `registra_contributo`, con una nuova migrazione.

Degli ospiti si conserva un’impronta con chiave della rete di provenienza, non l’indirizzo IP. Ogni ora il database elimina le impronte più vecchie di un giorno e le schede rimaste `in_attesa` da più di due.

## Provare in locale

`npm run check:world` applica le migrazioni a un PostgreSQL temporaneo e verifica le regole di accesso e la funzione, con un archivio simulato. Non servono Docker né un account.

Per avviare Supabase completo su un Mac con Apple silicon o su Linux:

```sh
export SUPABASE_EXPERIMENTAL_STACK_ENABLED=1
npx supabase@3.8.0 start --runtime native
npx supabase@3.8.0 stop
```

Il runtime nativo è sperimentale. Con Docker installato puoi omettere la prima riga e `--runtime native`.

## Servizi online

Il database è nel progetto Supabase [Cosenza3d](https://supabase.com/dashboard/project/epttyqtylxahxhyhyhxu), in Irlanda (`eu-west-1`). Le foto andranno nel bucket R2 `cosenza3d-foto`, in giurisdizione UE. Per applicare una nuova migrazione esegui il passaggio 2, per pubblicare la funzione il 6.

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
