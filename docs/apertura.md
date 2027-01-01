# Demo fra amici e apertura della raccolta

I passaggi per accendere la raccolta con una piccola cerchia di persone e ciò che manca prima di aprirla a tutti. Il funzionamento dei servizi è descritto in [Raccolta delle foto](raccolta.md). [Attività](https://github.com/CarloLucibello/Cosenza3d/issues/34)

| | Demo | Prima dell’apertura a tutti |
|---|---|---|
| Indirizzo | `https://www.cosenza3d.it/` | Dal 31 dicembre 2026. Il vecchio indirizzo rimanda qui. Chi aveva già un account deve accedere di nuovo e perde le bozze non inviate. |
| Email di accesso e avvisi | `cosenza3d@gmail.com`, tramite Gmail | Un servizio di invio con il dominio verificato |
| Accesso | Codice via email, poi [Google e Facebook](#google-e-facebook) | Anche la verifica del marchio su Google |
| Iscrizioni | Aperte | Aperte, con il [controllo anti-bot](#controllo-anti-bot) alla richiesta del codice |
| Informativa | [Bozza](informativa.env) da confermare | Testo riletto da una persona esperta |
| Backup | Copia giornaliera del database | Protezione anche dei file delle foto |
| Traffico | GitHub Pages ha un limite indicativo di [100 GB al mese](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), circa 5.600 avvii da telefono o 3.400 da computer | Decidere se serve un altro servizio |

## 1. Preparare l’accesso

1. Nell’account `cosenza3d@gmail.com` attiva la verifica in due passaggi e crea una [password per app](https://myaccount.google.com/apppasswords).
2. In Supabase, nelle impostazioni SMTP di **Authentication**, indica server `smtp.gmail.com`, porta `587`, utente e mittente `cosenza3d@gmail.com`, nome `Cosenza3d` e la password per app. Il limite iniziale è di [30 email all’ora](https://supabase.com/docs/guides/auth/rate-limits). [Gmail con Supabase](https://supabase.com/docs/guides/troubleshooting/using-google-smtp-with-supabase-custom-smtp-ZZzU4Y)
3. Copia il [modello del codice](../supabase/templates/codice.html) in **Magic link** e in **Confirm sign up**.
4. In **Sign In / Providers** lascia attivi **Allow new users to sign up**, il provider **Email** e la conferma dell’indirizzo.
5. Dopo il tuo primo accesso al sito, aggiungi il tuo account a `revisori`. [Revisionare i contributi](raccolta.md#revisionare-i-contributi)

Con le iscrizioni aperte chiunque trovi il sito può registrarsi e caricare foto. Valgono i [limiti per account](raccolta.md#registrazione-e-archivio) e un tetto complessivo di 50 GB sull’archivio: quando è raggiunto il sito rifiuta nuove foto e le bozze restano sul dispositivo. La revisione mostra lo spazio occupato e lo evidenzia oltre l’80%. Le email di accesso sono 30 all’ora, condivise fra tutti: pochi tentativi automatici bastano a esaurirle e a bloccare chi vuole entrare, perciò prima dell’apertura attiva il [controllo anti-bot](#controllo-anti-bot). Per ogni indirizzo Supabase aspetta comunque un minuto fra un codice e l’altro. In caso di abusi disattiva **Allow new users to sign up**: chi è già iscritto continua a entrare, gli altri leggono «Impossibile inviare il codice» e puoi aggiungerli da **Authentication → Users**.

### Google e Facebook

Il sito mostra solo i pulsanti elencati in `VITE_SUPABASE_PROVIDERS`: aggiungi un servizio dopo aver salvato le sue credenziali in Supabase. Chi usa la stessa email con più metodi [entra nello stesso account](https://supabase.com/docs/guides/auth/auth-identity-linking).

1. In Supabase, in **URL Configuration**, imposta come **Site URL** `https://www.cosenza3d.it/` e aggiungi ai **Redirect URLs** gli indirizzi `account.html` e `account.html?foto` sotto quel percorso.
2. **Google.** In [Google Auth Platform](https://console.cloud.google.com/auth/overview) crea un progetto con pubblico **External** e i soli ambiti `openid`, `email` e `profile`. Crea un client **Web application** con origine `https://www.cosenza3d.it` e indirizzo di ritorno `https://<codice-progetto>.supabase.co/auth/v1/callback`, poi pubblica l’app. Con questi ambiti [non serve un elenco di utenti di prova](https://support.google.com/cloud/answer/15549945). Finché il marchio non è verificato, Google mostra l’indirizzo di Supabase al posto di «Cosenza3d».
3. **Facebook.** In [Meta for Developers](https://developers.facebook.com/apps) crea un’app con il caso d’uso **Authenticate and request data from users with Facebook Login** e aggiungi il permesso `email`. Indica lo stesso indirizzo di ritorno in **Valid OAuth Redirect URIs**. Per pubblicarla usa come informativa `privacy.html`, come istruzioni per la cancellazione `privacy.html#cancellazione` e come icona [icona-1024.png](icona-1024.png). Prima della pubblicazione entra solo chi ha un ruolo nell’app. Per gli altri `email` e `public_profile` devono avere l’accesso avanzato, e [Meta può chiedere una verifica](https://developers.facebook.com/docs/graph-api/overview/access-levels/).
4. In Supabase, in **Sign In / Providers**, attiva ciascun servizio con ID e segreto.
5. Imposta i servizi attivi e ripubblica. Le variabili della build stanno nel repository pubblico, che [pubblica il sito](../AGENTS.md#pubblicazione).

   ```sh
   gh variable set VITE_SUPABASE_PROVIDERS -R CarloLucibello/cosenza3d-play --body 'google,facebook'
   gh workflow run pubblica.yml -R CarloLucibello/cosenza3d-play -f forza=true
   ```

### Controllo anti-bot

Senza un controllo, un programma può chiedere codici a ripetizione e consumare le 30 email all’ora. [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) è gratuito e quasi sempre invisibile. Il sito lo carica solo quando qualcuno usa il modulo email, e solo se esiste `VITE_TURNSTILE_SITE_KEY`. Senza la variabile non cambia nulla e il sito non contatta Cloudflare. Esegui i passaggi **in quest’ordine**.

1. In Cloudflare, nella pagina **Turnstile**, scegli **Add widget**. Indica un nome, per esempio `Cosenza3d`, come hostname `www.cosenza3d.it` e la modalità **Managed**. Copia la **site key**, che è pubblica, e la **secret key**, che resta fuori da Git, issue e chat.
2. Imposta la site key e ripubblica.

   ```sh
   gh variable set VITE_TURNSTILE_SITE_KEY -R CarloLucibello/cosenza3d-play --body '<site key>'
   gh workflow run pubblica.yml -R CarloLucibello/cosenza3d-play -f forza=true
   ```

   A pubblicazione finita apri `account.html`, scrivi un indirizzo nel modulo email e controlla che il sito carichi lo script da `challenges.cloudflare.com`.
3. Solo adesso, in Supabase, apri **Project Settings → Authentication → Bot and Abuse Protection**. Attiva **Enable CAPTCHA protection**, scegli **Cloudflare Turnstile**, incolla la secret key e salva. [Guida Supabase](https://supabase.com/docs/guides/auth/auth-captcha)
4. Prova la richiesta del codice con un indirizzo nuovo e l’accesso con Google.

**Perché questo ordine.** Dopo il passaggio 3 Supabase rifiuta ogni richiesta di codice senza token. Se il sito pubblicato non lo invia ancora, nessuno entra con l’email finché non lo pubblichi. Per spegnere il controllo fai il contrario: prima disattivalo in Supabase, poi esegui `gh variable delete VITE_TURNSTILE_SITE_KEY -R CarloLucibello/cosenza3d-play` e ripubblica.

- **Dove serve il token.** Solo nella richiesta del codice. Inserire il codice, entrare con Google o Facebook e rinnovare la sessione non lo richiedono, secondo il [codice di Supabase Auth](https://github.com/supabase/auth/blob/master/internal/api/api.go). Il sito chiede un token nuovo a ogni codice, perché vale una volta sola e per cinque minuti.
- **Se lo script non si carica**, per un blocco dei contenuti o perché Cloudflare non risponde, chi usa l’email legge un avviso e può entrare con Google o Facebook.
- **Nuovo dominio.** Aggiungilo agli hostname del widget in Cloudflare prima di pubblicare.
- **Informativa.** Chi usa l’email manda dati del browser a Cloudflare: aggiungilo ai fornitori e ai trasferimenti in [informativa.env](informativa.env).

## 2. Attivare il backup giornaliero

[La copia giornaliera](../scripts/raccolta/copia-giornaliera.sh) può salvare il database da solo o includere anche i file privati su R2. Indica prima nell’[informativa](#4-confermare-linformativa) dove conservi le copie e per quanto tempo. Se il computer appartiene a un ente, verifica di poterlo usare. Per la prova qui sotto servono Ubuntu, il repository in `~/Git/Cosenza3d`, `gh` autenticato e un client PostgreSQL almeno della versione del server.

### Solo database

1. Installa `postgresql-client` e `gnupg`. Con la CLI Supabase 3.8.0 già autenticata puoi usare il codice del progetto. La CLI prepara la connessione temporanea per [pg_dump](https://supabase.com/docs/reference/cli/introduction#supabase-db-dump). Lo script legge solo i cinque parametri di connessione dal risultato di `--dry-run` e si ferma se il formato cambia. Evita il log dei comandi con `set -x`.
2. Genera una volta la chiave per GnuPG. Conservala anche in un gestore di segreti separato dal computer. Il file `backup.cred` è legato all’utente e alla macchina. Da solo non basta per recuperare i dati dopo la perdita del disco.

   ```sh
   umask 077
   mkdir -p ~/.config/cosenza3d
   chiave=~/.config/cosenza3d/backup.cred
   test -e "$chiave" || head -c 36 /dev/urandom | base64 | systemd-creds encrypt --user --name=cosenza3d-backup - "$chiave"
   ```

3. In `~/.config/cosenza3d/backup.env` usa percorsi assoluti. Tieni copie e chiave fuori dal repository.

   ```sh
   BACKUP_CARTELLA=/home/<utente>/backup/cosenza3d
   BACKUP_FOTO=0
   BACKUP_SUPABASE_REF=<codice-progetto>
   BACKUP_CHIAVE=/home/<utente>/.config/cosenza3d/backup.cred
   ```

   Puoi sostituire `BACKUP_SUPABASE_REF` con `PGSERVICE=cosenza-raccolta`. Descrivi il servizio in `~/.pg_service.conf` con host e utente del **Session pooler** di Supabase, `port=5432`, `dbname=postgres` e `sslmode=require`. Inserisci la password in `~/.pgpass` con permessi 600. Su un volume cifrato puoi omettere `BACKUP_CHIAVE` per tenere il formato `.dump` leggibile direttamente da `pg_restore`.

### Aggiungere i file delle foto

Installa `rclone`, prepara un volume cifrato e crea un token R2 **Object Read only** limitato a `cosenza3d-foto`. Aggiorna l’informativa anche per le foto. Sostituisci `BACKUP_FOTO=0` con queste righe.

```sh
BACKUP_FOTO=1
R2_ENDPOINT=https://<account-id>.eu.r2.cloudflarestorage.com
R2_BUCKET=cosenza3d-foto
R2_ACCESS_KEY_ID=<token di sola lettura>
R2_SECRET_ACCESS_KEY=<segreto>
```

Senza `BACKUP_FOTO` resta attiva la copia completa, come per le installazioni precedenti. Se manca una credenziale R2 la copia completa fallisce. Con `BACKUP_FOTO=0` le cartelle `foto/` ed `eliminate/` già esistenti restano intatte, anche durante la pulizia. La cifratura con GnuPG riguarda solo il database.

### Avvio e controllo

```sh
chmod 600 ~/.config/cosenza3d/backup.env
mkdir -p ~/.config/systemd/user
cp scripts/raccolta/cosenza3d-backup.* ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user start cosenza3d-backup.service
journalctl --user -u cosenza3d-backup.service -n 20
gh variable get RACCOLTA_ULTIMO_BACKUP -R CarloLucibello/cosenza3d-play
systemctl --user enable --now cosenza3d-backup.timer
```

Il timer parte alle 4:30 locali e recupera un giro saltato a computer spento. Per eseguirlo anche senza una sessione aperta usa `loginctl enable-linger`. Per fermarlo usa `systemctl --user disable --now cosenza3d-backup.timer`.

Ogni dump in `database/` passa per `pg_restore`, che ne legge tutto il contenuto dopo l’eventuale decifratura. Con R2 si sincronizzano poi `foto/originali/` e `foto/revisione/`, spostando i file rimossi dal bucket in `eliminate/<data>/`. Se mancano più di 100 file per cartella il giro si ferma. Se la cancellazione è voluta, riprova con `BACKUP_MAX_ELIMINAZIONI` più alto.

Dopo una copia riuscita si eliminano i dump automatici più vecchi di 30 giorni. Per le copie complete la stessa scadenza vale anche per le cartelle in `eliminate/`. Su GitHub si registra solo la data UTC in `RACCOLTA_ULTIMO_BACKUP` per il [controllo automatico](#6-controllo-automatico). La data da sola non indica se sono incluse le foto. Per provare il [ripristino](raccolta.md#backup-e-ripristino) usa un database vuoto di prova. Per le foto configura in rclone un remoto `nuovo` con un token di scrittura ed esegui `rclone copy <cartella>/foto nuovo:<bucket>`.

## 3. Aggiornare i servizi online

Il 29 dicembre 2026 il database ha tutte le migrazioni fino a `20261229120000_raccolta_semplice`, la funzione della #123 e le regole CORS del bucket con `GET`, che serve per rivedere le foto dal sito.

A ogni modifica successiva, dal ramo `main` aggiornato fai una copia, poi applica le migrazioni, pubblica la funzione e aggiorna le regole CORS con i comandi di [Servizi online](raccolta.md#servizi-online). `npx supabase@3.8.0 migration list --remote=<codice-progetto>` mostra che cosa manca.

## 4. Confermare l’informativa

[informativa.env](informativa.env) contiene i quattro testi richiesti dalla build. È una bozza: il titolare deve confermare che descriva ciò che avviene davvero.

- **Copie di sicurezza.** La bozza descrive la [copia cifrata del solo database](#2-attivare-il-backup-giornaliero). Adattala se includi le foto, se cambia la conservazione o se la copia viene disattivata.
- **Volti e targhe.** Il testo promette che non compaiono nel gioco. L’oscuramento è ancora manuale.
- **Revoca del consenso.** Il testo promette di togliere le foto dall’archivio e dal gioco. La gestione dei dati personali resta distinta dalla scelta di [CC0](../privacy.html#cc0) per le nuove foto ordinarie. [Procedura di cancellazione](raccolta.md#che-cosa-contiene-il-database)
- **Durata.** La pagina dice che foto, originali e segnalazioni si conservano a tempo indeterminato, finché servono al progetto o ne viene chiesta la cancellazione.
- **Fornitori e trasferimenti.** Ricontrolla le fonti: [Supabase](https://supabase.com/legal/customer-resources/data-processing-addendum), [Cloudflare R2](https://developers.cloudflare.com/r2/reference/data-location/), [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), [IP su GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). L’adesione di Google e GitHub al Data Privacy Framework si verifica nell’[elenco ufficiale](https://www.dataprivacyframework.gov/list). Sul Framework è pendente un ricorso alla Corte di giustizia.

## 5. Accendere e spegnere la raccolta

Carica prima l’informativa, perché senza la build si ferma. La chiave pubblicabile è in **Project Settings → API Keys**. Indirizzo e chiave vanno in entrambi i repository: in quello pubblico per la build e per **Controlla la raccolta**, qui per la Regia.

```sh
gh variable set -f docs/informativa.env -R CarloLucibello/cosenza3d-play
for repo in CarloLucibello/cosenza3d-play CarloLucibello/Cosenza3d; do
  gh variable set VITE_SUPABASE_URL -R $repo --body 'https://<codice-progetto>.supabase.co'
  gh variable set VITE_SUPABASE_PUBLISHABLE_KEY -R $repo --body 'sb_publishable_…'
done
gh workflow run pubblica.yml -R CarloLucibello/cosenza3d-play -f forza=true
gh workflow run controlla-raccolta.yml -R CarloLucibello/cosenza3d-play
```

Prima di invitare qualcuno prova l’accesso con un indirizzo Gmail e uno di un altro servizio, controllando lo spam. Poi segui il [collaudo sui telefoni](raccolta.md#collaudo-su-android-iphone-e-servizi-online).

Per spegnerla esegui `gh variable delete VITE_SUPABASE_URL -R CarloLucibello/cosenza3d-play`, lo stesso senza `-R` per questo repository, e ripubblica. Il sito torna alla scheda scaricabile e i dati restano in archivio.

## 6. Controllo automatico

Con la raccolta attiva, `scripts/raccolta/controlla.mjs` segnala errore anche se `RACCOLTA_ULTIMO_BACKUP` manca o contiene una data illeggibile o futura. Controlla il servizio su arrakis e ripeti il backup prima di rilanciare il controllo.

Ogni sei ore il workflow **Controlla la raccolta** di `cosenza3d-play`, dove le Actions sono gratuite, interroga il database e la funzione e riprova gli avvisi non partiti. Serve anche a evitare la [sospensione per inattività](https://supabase.com/docs/guides/platform/free-project-pausing), che scatta quando in una settimana le richieste al database sono troppo poche. Il controllo fallisce se un servizio non risponde o se l’ultima copia riuscita ha più di 48 ore, anche perché il computer è spento. In quel caso GitHub manda un’email. I log sono pubblici e dicono solo se i servizi rispondono: per il motivo esegui `node scripts/raccolta/controlla.mjs` in locale con le stesse variabili. Finché la raccolta è spenta non fa nulla.

Anche questo workflow parte da un timer su arrakis, `cosenza3d-raccolta.timer`, perché [GitHub non fa scattare l’orario](../AGENTS.md#pubblicazione). Con arrakis spento il controllo non gira e l’email non arriva.

Nei repository pubblici, come `cosenza3d-play` e questo se lo diventa, GitHub disattiva i workflow programmati dopo 60 giorni senza attività. Si riattivano dalla scheda **Actions**.
