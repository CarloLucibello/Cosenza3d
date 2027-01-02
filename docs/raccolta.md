# Raccolta delle foto

Profili, segnalazioni e stati di revisione stanno in un database PostgreSQL su Supabase. Le foto stanno in un bucket privato di Cloudflare R2 e il database ne conserva i dati e i percorsi. La funzione `contributi` registra gli invii. Accesso, scheda e storico si possono provare in locale con il sito Vite. [Attività](https://github.com/CarloLucibello/Cosenza3d/issues/34)

## Che cosa contiene il database

Lo schema è in [supabase/migrations](../supabase/migrations). Per cambiarlo aggiungi una nuova migrazione, senza modificare quelle già applicate.

| Tabella | Contenuto |
|---|---|
| `profili` | Nome o pseudonimo e link per i crediti. L’indirizzo email resta nell’area riservata di Supabase Auth. |
| `contributi` | Segnalazioni e proposte, con codice di conferma, luogo, vista nel gioco, stato e nota interna. Gli invii dal menu di pausa includono la cattura. Nei rilievi include misure, lacune e condizioni d’uso. |
| `foto` | Dati dello scatto, crediti, consenso e percorsi dei file in R2. Nei rilievi indica anche ordine e ruolo. Negli scatti dal vivo `byte_revisione` è vuoto: il file è uno solo e fa anche da copia per la revisione. |
| `viste` | I palazzi e i luoghi che ogni foto mostra, ciascuno con la sua vista. Uno solo è il principale. La scrivono soltanto la Regia, con `approva_catalogo`, e la funzione `avvisi`. |
| `testi_consenso` | Le versioni del testo accettato con l’invio. |
| `accettazioni` | Le versioni che ogni account ha accettato anche per gli invii successivi, con la data. |
| `utilizzi` | Dove ogni foto è usata nel gioco. |
| `avvisi` | A chi abbiamo scritto che il suo contributo è nel gioco. |
| `revisori` | Account autorizzati ad aprire i file privati. |
| `invii_ospiti` | Impronte delle reti da cui scrivono gli ospiti, per limitare gli abusi. |

- **Ospiti** non leggono e non scrivono direttamente nel database.
- **Chi ha un account** modifica il proprio profilo e legge i propri contributi, senza la nota interna e i percorsi in R2.
- **La funzione `contributi`** è l’unica a registrare gli invii.
- **I responsabili** cambiano `stato` dalla [Regia](regia.md) e `nota_interna` da Supabase Studio.

Quando cambi le condizioni in `fotografa.html`, aggiungi una versione a `testi_consenso` con una migrazione. Il collaudo confronta ciascun testo con la pagina e con la regola sugli scatti riservati collegata nell’informativa. La colonna `foto.consenso` identifica le condizioni della serie. Per sapere quali usi sono ammessi controlla anche `foto.ruolo` e `contributi.solo_verifica`.

Per cancellare un contributo con foto, rimuovi gli eventuali utilizzi dal gioco, da `contributi-usati.json` e da `utilizzi`, nell’ordine. Rimuovi i file associati da R2, compreso un eventuale `confronti/<codice>.jpg`, poi elimina la riga da `contributi` per cancellare anche i dati in `foto` e `viste`. Per cancellare anche l’account intervieni in **Authentication → Users** dopo le foto. Le eventuali segnalazioni testuali che non hai cancellato perdono il collegamento al profilo. La mappa rilegge i [conteggi aggiornati](#aggiornare-la-copertura-dellatlante) all’apertura. Se il contributo compariva anche nel vecchio riepilogo statico, aggiorna quel file.

Per un rilievo applica la procedura all’intero gruppo. Cerca tutte le righe in `foto` filtrando per `contributo`. Elimina le chiavi definitive di ciascuna foto, anche se `caricata_il` è vuota: sono due, oppure una sola quando `byte_revisione` è vuoto (`chiave_originale` e `chiave_revisione` coincidono). Elimina anche gli eventuali file temporanei sotto `in-arrivo/<ID foto>/`. Per cancellare una sessione ancora aperta, imposta prima `respinto` e attendi la scadenza degli URL di caricamento e delle richieste già in corso. Il record della sessione conserva i percorsi finché la cancellazione dei file non è completata.

## Come è organizzato il bucket

| Prefisso | Contenuto |
|---|---|
| `in-arrivo/` | Caricamenti da verificare. R2 li elimina dopo un giorno. |
| `originali/` | File ricevuti, con i loro metadati. Contiene anche gli scatti dal vivo, che non hanno una copia separata. |
| `revisione/` | Copie JPEG senza metadati, per le foto che hanno due file. |
| `confronti/` | Confronti da allegare agli avvisi, cancellati dopo l’invio. |

La funzione sposta le foto da `in-arrivo/` alle altre due cartelle dopo averle verificate. Le regole sono in [r2/cors.json](../r2/cors.json) e [r2/scadenze.json](../r2/scadenze.json).

## Segnalazioni dal gioco

Dal menu **Pausa → Segnala un problema** il giocatore può inviare senza account il testo, il punto di osservazione e la cattura. `POST /functions/v1/contributi/segnalazione` registra la scheda e il JPEG fino a 240 kB nella stessa transazione e restituisce il codice di conferma. Si applicano i limiti degli ospiti. Un nuovo tentativo con lo stesso ID restituisce il codice già assegnato. Se il gioco non riesce a catturare la scena, invia il testo e il punto di osservazione con il percorso di solo testo.

La Regia mostra la cattura accanto al testo e al link **Nel gioco**. Solo i revisori possono leggerla con `POST /functions/v1/contributi/revisione/cattura`. Per cancellarla basta cancellare la scheda. Prima di pubblicare il sito applica `20261230210000_segnalazioni_gioco.sql` e distribuisci la funzione `contributi`.

## Invii del vecchio modulo

Il codice è in [supabase/functions/contributi](../supabase/functions/contributi). Il browser sceglie l’identificativo della scheda, così può ripetere un invio interrotto senza creare doppioni.

1. `POST /functions/v1/contributi` registra la segnalazione e restituisce il codice di conferma. La scheda risulta subito `ricevuto`.
2. Le foto non passano di qui. **Fotografa la città** le invia con le [serie fotografiche](#serie-fotografiche): una scheda con un unico codice e da 1 a 60 foto, caricate una alla volta direttamente su R2.

Per le foto il sito mostra il codice a invio completato, per le segnalazioni il gioco conferma solo la ricezione. Se la risposta si perde, si può riprovare dalla stessa scheda: un nuovo tentativo con gli stessi dati usa lo stesso identificativo e non crea doppioni. Per le pagine già aperte la funzione accetta ancora l’invio di una foto singola, con `POST /functions/v1/contributi/conferma`, e il rilievo manuale con il consenso `2026-12-28-rilievi`.

Le foto richiedono un account. I limiti nelle 24 ore sono 20 schede per account, 5 segnalazioni per rete e 200 in tutto per gli ospiti. Si cambiano nella funzione SQL `registra_contributo`, con una nuova migrazione. Se l’archivio è pieno ([tetto complessivo](#registrazione-e-archivio)), la scheda con foto riceve una risposta 503.

Degli ospiti si conserva un’impronta con chiave della rete di provenienza. Ogni ora il database elimina le impronte più vecchie di un giorno e le schede singole rimaste `in_attesa` da più di due.

Le bozze di testo del vecchio modulo restano nella scheda del browser fino alla chiusura. Da **I miei contributi**, **Recupera la vecchia bozza di testo** permette di scaricarla. Le bozze delle foto si conservano in IndexedDB per sette giorni.

La scheda di una serie conserva luogo, modo, riferimento dell’atlante, eventuale ID EUBUCCO, misura e consenso. Ogni foto conserva il credito che aveva l’autore al momento dell’invio, anche se poi cambia il profilo.

### Condizioni dell’invio

Le condizioni si accettano una volta per account, con una casella inizialmente vuota che vale «per questo invio e per i prossimi». La tabella `accettazioni` conserva la versione e la data. Negli invii successivi, anche da un altro dispositivo, al posto della casella c’è una riga che ricorda di inviare solo foto proprie e permette di rileggere il testo. La casella torna quando la versione cambia o se l’accettazione non si è salvata. Le passeggiate riservate hanno un testo diverso e si accettano a parte.

Il primo tentativo salva la versione nella bozza insieme a `started`. La ripresa riusa quella versione, anche per gli altri gruppi della stessa bozza. Una bozza già in invio senza versione mantiene `2026-12-28-serie`. Il database rifiuta il cambio di condizioni a parità di serie.

| Versione | Uso delle foto |
|---|---|
| `2027-01-01-serie` | Tutte le foto sono condivise con [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/legalcode.it). Ogni ottavo scatto ha ancora ruolo `verifica`, per controllare il risultato, ma il ruolo non ne limita gli usi. |
| `2026-12-30-serie` | Per gli invii già iniziati. Le foto con ruolo `rilievo` sono condivise con [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/legalcode.it). Ogni ottavo scatto ha ruolo `verifica` e resta privato. |
| `2026-12-30-verifica` | Intera passeggiata riservata al confronto privato. Richiede `solo_verifica: true` e modalità `strada`. |
| `2026-12-28-serie` e precedenti | Restano valide le condizioni originarie. Nessuna estensione retroattiva a CC0. |

Per la futura pubblicazione nell’app seleziona solo foto approvate con `solo_verifica` falso e versione `2027-01-01-serie`, oppure `2026-12-30-serie` con ruolo `rilievo`. Prima della pubblicazione prepara una copia senza metadati incorporati, controlla i diritti di terzi e oscura volti e targhe. Originali e copie per la revisione restano privati. [Informativa](../privacy.html#cc0)

Per distribuire la modifica applica le migrazioni del [catalogo](../supabase/migrations/20261230160000_catalogo_foto.sql) e delle [condizioni](../supabase/migrations/20261230170000_consenso_foto.sql), poi aggiorna la funzione Edge `contributi` prima del sito. L’accettazione unica richiede `20270101090000_consenso_unico.sql`, da applicare anche prima del prossimo backup, che include la nuova tabella. Le condizioni del 1º gennaio 2027 richiedono `20270101100000_consenso_tutte_le_foto.sql` e poi la funzione `contributi`, prima del sito.

### Serie fotografiche

La pagina `fotografa.html` apre la mappa in zona Loreto o, se il permesso è già concesso, vicino al telefono. Con `?riferimento=` si apre su un luogo o un settore dell’atlante, con `?view=` sul punto di una vista del gioco. La legenda indica se le viste di base sono presenti, mancanti o da censire. Le sagome colorate hanno un riferimento al singolo edificio. I pallini mostrano la copertura di luoghi e isolati, comprese le posizioni indicative. Il tratteggio arancione indica le vie richieste dalla Regia. Toccare una sagoma apre la scheda senza modificare la bozza. Ogni serie parte con il `riferimento` del luogo associato all’edificio riconosciuto o indicato dal link, altrimenti del settore, così entra nei [conteggi dell’atlante](#aggiornare-la-copertura-dellatlante). Richiede l’accesso per l’invio. Il ritorno da `account.html?foto` ripristina la bozza. Si entra con un codice email o, se abilitato, Google. Il primo invio crea il profilo con lo pseudonimo proposto. Il primo invio richiede anche di accettare le [condizioni](#condizioni-dellinvio).

**Galleria** ordina per ora locale EXIF. Separa giornate diverse, intervalli oltre 3 minuti, spostamenti oltre 45 m e immagini prive di orario. Usa il fuso dello scatto solo quando è specificato. Non usa la data di modifica del file né il GPS del telefono per le foto importate. Scarta i file privi di coordinate GPS valide e segnala quanti file ha escluso. Le bozze precedenti con foto senza GPS si possono inviare solo dopo averle rimosse. Se l’invio era già iniziato la bozza è bloccata e va scartata. Lo ZIP locale ha lo stesso formato di quello per i revisori.

**Fotografa** tiene aperta la fotocamera per più scatti manuali. Il pulsante di scatto si attiva quando il telefono ha una posizione valida rilevata da meno di 12 secondi. Se il permesso è negato la fotocamera si chiude e compare **Consenti l’accesso alla posizione**, con le istruzioni per Safari su iPhone. Ogni foto entra subito nella bozza. Dopo il salvataggio si aggiornano il contatore e la miniatura e si può scattare di nuovo. **Fine** torna alla bozza, **Scatta ancora** riprende la stessa serie. A 60 foto la fotocamera si chiude da sola.

Le scorciatoie delle vie richieste spostano la mappa. Il browser chiede la camera posteriore e lo zoom 1× quando può controllarlo. Per ogni scatto legge di nuovo posizione e orientamento. L’orientamento relativo da solo dà l’inclinazione. Il GPS viene spento alla chiusura della fotocamera, all’uscita dalla pagina o se il permesso è negato. Un errore passeggero non lo ferma.

Il formato usa `libera` per gli scatti ordinari dalla fotocamera e `strada` con `solo_verifica: true` per [Seconda passeggiata](regia.md#una-passeggiata-per-il-confronto) e le bozze già riservate. Con `?verifica=<sagoma>` la mappa si centra sul palazzo senza assegnarlo alla serie. La bozza conserva in `walk` l’ID del palazzo di partenza. Ogni link recupera solo le sue bozze. Senza link si ritrovano le bozze ordinarie e quelle precedenti. Da **Account → Torna alle foto** si può riprendere anche una verifica interrotta. La galleria è esclusa dalla seconda passeggiata.

La destinazione della serie si conserva nella bozza, nello ZIP e nell’invio. Gli scatti riservati servono al confronto privato con il gioco e restano fuori dalle misure dei muri e dai conteggi pubblici della copertura. Dopo l’approvazione la Regia conserva le impronte delle copie di revisione. Gli scatti restano nell’archivio privato e non generano usi nel gioco o email di pubblicazione.

La bozza locale contiene al massimo 60 foto e 600 MB in totale. Senza account si ritrova anche in una nuova scheda dello stesso browser, se non è già aperta altrove. Il browser prepara gli scatti uno per volta. Per mostrare l’elenco usa miniature con lato lungo fino a 320 pixel, conservate solo nella bozza locale in IndexedDB. Per le foto della galleria l’invio comprende l’originale e la copia di revisione fino a 4096 pixel, per gli scatti dal vivo un solo file. Il conto dei byte si riferisce ai file da inviare.

Le serie partono in ordine. All’interno di una serie il sito invia fino a tre scatti dal vivo in parallelo, oppure due foto della galleria con originali e copie insieme. La barra conta le foto confermate dal servizio in tutta la bozza, anche quando le risposte arrivano fuori ordine.

Durante la preparazione dalla galleria e l’invio, la pagina chiede al browser di tenere acceso lo schermo finché è visibile. Il telefono può rifiutare la richiesta o sospendere la pagina quando lo blocchi. Se la connessione si interrompe durante la sospensione, al ritorno la pagina riprova una volta con gli stessi identificativi e chiede nuovi indirizzi per i file ancora da inviare. Se chiudi la pagina o il problema persiste, premi **Riprendi invio** nello stesso browser. La bozza mantiene la sequenza e il consenso iniziali.

#### Registrazione e archivio

I percorsi seguenti sono richieste POST sotto `/functions/v1/contributi` con accesso autenticato.

| Percorso | Dati e risposta |
|---|---|
| `/rilievo` | Registra `id`, `luogo`, `credito`, `consenso`, eventuali `descrizione`, `riferimento`, `misure`, `lacune` e `condizioni`, e l’elenco `foto`. `riferimento` è un identificativo pubblico dell’atlante (`^[a-z0-9_-]{1,140}$`). Le serie richiedono la versione delle [condizioni](#condizioni-dellinvio) e `modo` pari a `libera`, `palazzo`, `strada`, `galleria` o `rilievo`; `edificio` è facoltativo e contiene l’ID EUBUCCO della sagoma. In ogni foto di una serie `byte_revisione` si può omettere, ma solo con `formato: "jpg"`: il file è uno solo. Per le pagine già aperte sono ancora accettati i due file e il percorso manuale con `consenso: "2026-12-28-rilievi"`, da 2 a 60 scatti e almeno un ruolo per tipo. Ripetere l’ID restituisce il progresso del gruppo già registrato. |
| `/rilievo/stato` | Con `id` restituisce il codice, lo stato e l’elenco ordinato delle foto, ciascuna con `id`, `ordine`, `ruolo` e `caricata_il`. |
| `/rilievo/carica` | Con `id` e `foto_id` restituisce lo stato e, per uno scatto ancora da archiviare, gli URL firmati di caricamento: `caricamenti.originale` e, se la foto ha due file, `caricamenti.revisione`. |
| `/rilievo/conferma` | Con gli stessi identificativi verifica e archivia un solo scatto, poi restituisce il progresso aggiornato. Dopo l’ultimo scatto la scheda passa a `ricevuto`. |
| `/revisione` | Solo revisori. Con `id` di una foto e `versione` (`revisione` o `originale`) restituisce un URL di lettura di cinque minuti e, per le serie, i metadati. |
| `/revisione/elenco` | Solo revisori, altrimenti 403. Con `stati` (predefinito `ricevuto` e `in_revisione`; ammessi anche `approvato` e `respinto`) e `prima_di` (data ISO) restituisce 50 schede per pagina, dalla più recente: `contributi`, `altri` e `archivio` (`byte` usati e `limite`). Ogni scheda ha `id`, `codice`, `tipo`, `stato`, `luogo`, `descrizione`, `fonte`, `riferimento`, `modo`, `edificio`, `solo_verifica`, `vista`, `a_piedi`, `creato_il`, `credito`, `foto` (gli ID archiviati, in ordine), `usate`, il numero di foto usate nel gioco, `soggetto`, `viste` e `scatti`. `viste` elenca per ogni foto i [soggetti che mostra](#aggiornare-la-copertura-dellatlante), con il principale al primo posto, ed è `null` se non ce n’è nessuno. `scatti` riporta misure in pixel, posizione e orientamento delle foto non riservate alla verifica. Per ricevere la pagina successiva passa a `prima_di` il `creato_il` dell’ultima scheda. Non include email, ID dell’autore e nota interna. Per una serie `foto` resta vuoto finché non è completa. |
| `/revisione/stato` | Solo revisori. Con `id` della scheda e `stato` (`ricevuto`, `in_revisione`, `approvato` o `respinto`) restituisce `id` e `stato`. Risponde 409 se la scheda attende ancora le foto e 404 se non esiste. |

Ogni file ha un massimo di 30 MB. Originali e copie di revisione contano insieme nel limite di 600 MB per gruppo; un file unico conta una volta sola. Il rilievo manuale, ancora accettato per le pagine già aperte, mantiene il tetto di tre rilievi e 600 MB nelle 24 ore per account, oltre al limite complessivo preesistente di venti schede. Le serie nuove ammettono fino a 60 invii e 2 GB nelle 24 ore per account. Le quote si riservano alla registrazione. R2 riceve richieste firmate per il tipo e la lunghezza esatti e il servizio ricontrolla i byte prima di copiare i file. Se una copia si interrompe, i file della bozza permettono di riprendere con gli stessi identificativi. Gli scatti già confermati vengono saltati.

Il tetto complessivo dell’archivio è di 50 GB e conta tutte le foto registrate, comprese quelle ancora in arrivo, con originali e copie. `registra_rilievo` e `registra_contributo` rifiutano una nuova foto che lo supererebbe: la risposta è 503 con `errore: "L’archivio delle foto è pieno per ora. La bozza resta su questo dispositivo."`. Le schede di solo testo e la ripresa di un invio già registrato non sono toccate. Il tetto è nella funzione SQL `limite_archivio()`: per cambiarlo ricrea la funzione con una nuova migrazione, in una riga. Il database serializza le registrazioni con foto, così due invii insieme non superano il tetto. I byte contano finché esiste la riga in `foto`: cancella i file in R2 insieme alla scheda, come descritto sopra.

Per registrare ogni foto la funzione Edge `contributi` richiede `latitudine`, `longitudine` e `gps_origine` (`foto` per la galleria, `attuale` per la fotocamera). Rifiuta coordinate fuori intervallo, la coppia 0, 0 e l’origine manuale anche se la serie indica un edificio. Sono facoltativi `scattata_il` (data), `istante` (data e ora ISO con fuso), `gps_precisione`, `direzione`, `nord` e `inclinazione` in gradi da −90 a 90. Per una serie ordinaria il browser invia il ruolo `verifica` a ogni ottavo scatto e `rilievo` agli altri. Una serie `strada` con `solo_verifica: true` invia tutti gli scatti con il ruolo `verifica`. Il servizio e il database controllano i ruoli e rifiutano le sequenze incompatibili con la scelta. La scelta rimane associata all’ID della serie anche se il browser ripete la registrazione.

Per gli scatti di rilievo ci sono due dati ottici facoltativi. `focale_35` è la focale equivalente in millimetri, fra 11 e 200, se gli EXIF la indicano senza ambiguità sullo zoom. `gruppo_ottico` è un numero da 1 a 60 valido solo nella serie. Il browser lo assegna a foto compatibili per obiettivo, zoom e dimensioni. Il manifesto omette i nomi di telefono e obiettivo. L’originale conserva i suoi EXIF. Gli scatti di verifica sono esclusi dal calcolo. Prima di pubblicare il sito applica la [migrazione dell’ottica](../supabase/migrations/20270102120000_ottica.sql) e aggiorna la funzione `contributi`.

La revisione privata di una serie restituisce, insieme all’URL temporaneo della foto, un oggetto `metadati` con i dati della serie e dello scatto. Per tutte le versioni delle serie fotografiche, `metadati.serie` contiene `solo_verifica` e `scatti`, gli UUID di tutte le foto della stessa serie in ordine di scatto. I metadati includono coordinate e sono disponibili solo a un revisore autenticato quando tutta la serie è archiviata. La raccolta conserva gli originali. Una loro eliminazione futura richiede prima una copia derivata verificata e una procedura che la registri.

Il supporto per le passeggiate riservate richiede la migrazione `20261230120000_passeggiata_verifica.sql` e l’aggiornamento delle [condizioni](#condizioni-dellinvio), della funzione `contributi` e della Regia. Prima di distribuire i link controlla sul sito pubblicato che appaia **Verifica privata**. La versione precedente del sito ignora il parametro.

La ripresa è disponibile per sette giorni dalla registrazione. La pulizia oraria elimina dopo otto giorni i rilievi incompleti che non hanno raggiunto il passaggio in archivio. Per gli altri filtra `rilievo = true`, `stato = in_attesa` e `creato_il < now() - interval '8 days'`, poi applica periodicamente la procedura di cancellazione. Questo filtro include anche i casi in cui una copia si è interrotta prima della conferma.

## Revisionare i contributi

Si fa dalla [Regia](regia.md), con `npm run regia`. Supabase Studio serve solo per abilitare i revisori e per la nota interna.

1. **Abilita il revisore.** In Supabase Studio apri **Authentication → Users** e copia l’ID dell’account Cosenza3d. Nel **Table Editor** aggiungi una riga in `revisori` con quell’ID nel campo `utente`. Rimuovi la riga per bloccare il rilascio di nuovi link all’account. Chi non è abilitato legge «Questo account non è abilitato alla revisione.»
2. **Collega la Regia.** Nella sezione **Foto** scrivi l’email dell’account abilitato e il codice ricevuto. Compaiono uno alla volta gli invii `ricevuto` e `in_revisione`, dal più recente, con luogo, modo, data, codice, credito e descrizione. **Nel gioco** apre la vista collegata, **Originale** scarica il file con i metadati ricevuti.
3. **Approva o respingi.** Approvando, la Regia scarica le copie di revisione in una cartella privata e legge i muri. Chi ha inviato vede stato e conteggi in **I miei contributi**. Una scheda con il caricamento incompleto compare quando arriva l’ultima foto. Ogni file si legge con un link firmato di cinque minuti che la Regia non mostra e non conserva. [URL firmati R2](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
4. **Quando il contributo entra nel gioco** la Regia lo aggiunge all’elenco dei [contributi usati](#avvisare-chi-ha-contribuito). Fallo a mano se la modifica nasce altrove: lo stato e le righe di `utilizzi` si aggiornano da soli. Se il contributo è respinto il job lo segnala e non scrive a nessuno. Per i crediti usa `foto.credito`, salvato al momento dell’invio.
5. **In Studio** cerca il `codice` in `contributi` per scrivere osservazioni in `nota_interna`.

Per un rilievo ricevuto le foto compaiono in ordine di scatto. Tieni da parte quelle con ruolo `verifica` per confrontare il risultato finale. Misure, lacune e condizioni d’uso dei rilievi manuali già inviati stanno nella riga di `contributi`. L’elenco dei contributi usati registra un utilizzo per ogni foto di rilievo e per ogni elemento indicato. Le foto di verifica restano fuori.

## Avvisare chi ha contribuito

Quando un contributo entra nel gioco, chi l’ha inviato riceve una email da `cosenza3d@gmail.com` con le novità, il link al punto esatto e il confronto fra le sue foto e il gioco prima e dopo. L’invio parte da solo dopo la pubblicazione, senza conferme.

Nella PR che usa il contributo:

1. Aggiungi una voce a [contributi-usati.json](../public/data/contributi-usati.json). Il file è pubblico: niente nomi, indirizzi o foto.

   | Campo | Contenuto |
   |---|---|
   | `codice` | Il codice del contributo |
   | `elementi` | I luoghi o le texture in cui è usato, che finiscono in `utilizzi` |
   | `novita` | Che cosa è cambiato. Completa la frase «Con il tuo aiuto abbiamo potuto…» |
   | `vista`, `a_piedi` | Facoltativi: posizione, direzione e inclinazione da cui guardare il risultato |
   | `confronto` | `false` se non c’è un’immagine da allegare |

2. Prima del merge carica nell’archivio privato il confronto, un JPEG fino a 8 MB senza metadati. Non aggiungerlo al repository.

   ```sh
   npx wrangler@4.177.0 r2 object put cosenza3d-foto/confronti/<codice>.jpg \
     --file <confronto.jpg> --content-type image/jpeg --jurisdiction eu --remote
   ```

Dopo la pubblicazione il job **avvisa** del [workflow di pubblicazione](../AGENTS.md#pubblicazione) aspetta che l’elenco sia online e chiama la funzione `avvisi`. La funzione segna il contributo come approvato, registra gli utilizzi, spedisce e cancella il confronto. Legge i dati solo dall’elenco pubblicato: chi la chiama non può scegliere testo o destinatario, e la risposta contiene solo codici.

- **Una sola email per contributo**, anche se in seguito viene usato altrove. Non riceve nulla chi ha disattivato gli avvisi nel profilo o ha scritto da ospite.
- **Se manca il confronto o l’invio non riesce** il job fallisce e **Controlla la raccolta** riprova ogni sei ore. I log del job sono pubblici e non riportano i codici: per vederli esegui `node scripts/raccolta/avvisa.mjs` in locale, con `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
- **Se il collegamento cade dopo l’invio del testo** la riga in `avvisi` resta `in_invio` e non riparte, perché l’email potrebbe essere arrivata. Controlla la posta inviata. Per ripetere l’invio cancella la riga.

## Decidere che cosa mostra una foto

Nessuno deve classificare le foto a mano. Dopo ogni pubblicazione e ogni sei ore il workflow [`decidi.yml`](../.github/workflows/decidi.yml) prende le foto ricevute, calcola i palazzi inquadrati, registra il risultato e accoglie le serie in cui ne riconosce almeno uno. Chi respinge una serie nella [Regia](regia.md#classificare-le-viste) ha l’ultima parola.

Il calcolo usa posizione, bussola, inclinazione del telefono e, quando disponibile, focale equivalente, senza guardare l’immagine. Prova 48 pose plausibili e conta da quante si vede ogni palazzo. La frazione ottenuta è la sua **fiducia**. Dal 50% in su il palazzo entra nella mappa. Una foto senza palazzi riconosciuti conta per il luogo o la zona in cui è stata scattata.

Il workflow registra le proprie viste come `calcolo`. Le correzioni esplicite dalla Regia hanno origine `persona` e restano in vigore finché la Regia le cambia. Ogni foto conserva l’impronta del metodo e dei dati della città. Una nuova impronta fa ricalcolare anche le foto già elaborate e sostituisce le vecchie viste `revisione`. I log del workflow contano foto elaborate, esiti cambiati e serie accolte.

Gli appunti in [revisioni.json](../scripts/raccolta/revisioni.json) documentano ipotesi sui singoli scatti. Restano disponibili per consultazione. Le predizioni e la scelta dei fronti usano i punteggi calcolati, e il workflow decide ogni foto senza confrontarsi con l’archivio. I test del flusso usano scatti e risultati attesi costruiti per la prova. Per stimare l’accuratezza sulle foto reali serve un riferimento indipendente dal calcolo.

### Guardare i casi dubbi

Lo fa chi prepara l’aggiornamento successivo, di solito un agente, non chi cura il gioco:

```sh
npm run raccolta               # che cosa è arrivato, che cosa resta in dubbio, il prossimo fronte
npm run raccolta -- rivedi     # prepara i fogli con le foto dubbie
npm run raccolta -- salva      # registra le risposte e cancella le foto scaricate
npm run raccolta -- pronti     # i fronti su cui lavorare, dal più utile
npm run raccolta -- pronti 1   # scarica le foto del primo fronte
npm run raccolta -- pronti 1 --aperture  # scarica e misura i muri con almeno due viste
npm run raccolta -- serie C3D-XXXXXXXX   # scarica le foto di una serie
```

1. `rivedi` scarica in `.cache/raccolta/rivedi/` le foto con un palazzo fra il 30 e il 90% e le mette in fogli da otto. Ogni palazzo in dubbio ha una lettera, un contorno sulla foto e lo stesso colore sulla pianta, orientata come lo scatto. Confronta l’ordine dei palazzi sulla pianta con quello nella foto: il contorno può essere spostato.
2. In `risposte.json` scrivi accanto a ogni lettera `si`, `no`, la vista giusta (`frontale`, `scorcio`, `dettaglio`, `alto`) oppure `?` se non si capisce. Lascia vuote quelle che non hai guardato.
3. `salva` controlla le risposte e le archivia in `revisioni.json`. Il file conserva codici di serie, numeri degli scatti, sagome e ipotesi sulle viste.

Una serie senza posizione o senza bussola non ha palazzi calcolati, quindi non si accoglie da sola: il primo comando ne mostra il codice. Puoi scaricare le foto con `serie`. Se serve una correzione operativa, usa la Regia.

Un `no` resta nell’archivio come appunto di assenza. La coda dei provini dà priorità ai casi senza appunti. Con `rivedi --tutti` puoi rivedere anche i casi annotati e i palazzi dal 90% in su. Le foto sono private: restano su questo computer e si cancellano a lavoro finito.

`pronti 1` sceglie fino a [tre viste complementari per muro](regia.md#pronti-da-rifare) e salva in `.cache/raccolta/fronte/fronte.json` l’elenco, le impronte delle copie scaricate e i dati ottici per `posa`. Con `--aperture` segmenta con SAM solo gli scatti utili ad almeno un confronto. Riusa la posa di ciascuna foto per tutti i suoi muri. In `aperture.json` trovi le [misure in metri](foto-citta/README.md#misurare-le-aperture), le viste scartate, gli scarti per foto e, quando tutte le file superiori sono confermate, una proposta per il muro generico. Nessuna modifica al gioco è automatica. Elimina l’intera cartella privata del fronte a lavoro finito.

### Leggere tutto da ogni foto

Prima di questo passaggio, **su 267 foto soltanto 29 arrivavano in elenco**. Le altre si fermavano perché il muro era già fatto e la serie risultava usata (133), perché si vedevano solo scorci o parti (50), perché nessun palazzo superava il 50% (26), perché la casa aveva una bottega o era un capannone (16) o perché mancava la posizione (13). La prima lettura completa, il 2 gennaio 2027, ha dato 26 muri, 351 cose che il gioco non aveva e tre volumi che non esistono più.

Ogni foto si guarda **una volta sola e per intero**, accanto al gioco visto dallo stesso punto. Quello che mostra resta scritto in [letture.json](../scripts/raccolta/letture.json), muro per muro. Una foto che non compare lì non l’ha ancora letta nessuno.

```sh
npm run build                       # senza, i fogli mostrano solo le foto
npm run raccolta -- leggi           # la serie con più foto da leggere; oppure uno o più codici, oppure «tutte»
npm run raccolta -- salva           # registra le risposte e cancella le foto
npm run raccolta -- manca           # che cosa mostrano le foto lette e il gioco non ha ancora, via per via
npm run raccolta -- verifica        # a lavoro finito, lo stesso con gli scatti tenuti da parte
```

Nei fogli di `.cache/raccolta/leggi/` ogni foto è a sinistra e il gioco è al centro, con la stessa lettera sullo stesso muro. A destra ci sono la pianta, le misure del muro e chi lo disegna oggi. Il contorno può essere spostato di qualche metro: riconosci il muro dall’ordine delle case. Le foto intere sono nella stessa cartella. In `risposte.json` scrivi per ogni lettera una di queste risposte:

| Risposta | Quando |
|---|---|
| `{ "floors": 3, "rows": ["BWB", …], "ground": "GPG", … }` | Il muro è `generico` o `letto` e la foto ne mostra piani, aperture, piano terra, balconi o tinta. Bastano i campi che si vedono. Di un `capannone` si disegnano solo tinta, sporco e piano terra con `R`, `W` e `.`. [Formato](prospetti.md#il-formato) |
| `"manca: …"` | Il muro ha un modello suo e la foto mostra qualcosa di diverso, oppure la casa non c’è più. Scrivi che cosa e dove, in modo che si possa fare senza riaprire la foto |
| `"concorda"` | Il gioco mostra già ciò che si vede |
| `"letto"` | Hai appena rifatto il modello su questa foto |
| `"illeggibile"` | Il muro c’è, ma è coperto, mosso o troppo buio |
| `"assente"` | Il contorno è caduto su un’altra casa |

Se la foto mostra un muro senza lettera, usa al posto della lettera la sua chiave, per esempio `"37ab3237bb5d477b-0:12/3": { … }`. In `domande.json` la voce `attorno` elenca i muri vicini con misure, orientamento e distanza. Nei vicoli il GPS può sbagliare di oltre 20 m. Controlla prima di tutto che **ogni casa del gioco esista**: un vuoto al suo posto vale più di dieci finestre.

In `altro` metti ciò che non è un muro e che il gioco non ha: `suolo`, `arredo`, `verde`, `insegne`, `tetti`, `luci` o `volumi`, poi due punti e la descrizione, per esempio `"suolo: lastre scure ai lati e ciottoli al centro fino alla scalinata"`. Ometti persone, targhe e auto. Le note sono pubbliche. Una foto senza lettere chiede comunque una risposta: una riga in `altro`, oppure `"foto": "concorda"` o `"illeggibile"`.

`salva` rifiuta le risposte incomplete e le letture che non stanno nel muro: piani troppo bassi sotto la gronda del rilievo, campate troppo strette, due foto che dicono cose diverse dello stesso muro. Queste note guidano il lavoro sul gioco e lasciano invariate le decisioni del calcolo e della Regia.

- **Anche gli scorci valgono.** In un vicolo ogni muro si vede di taglio: oltre 55° non si misurano le larghezze, ma piani, file di aperture, balconi e botteghe si contano. I muri visti solo così restano in elenco con la nota «solo di scorcio».
- **Un lavoro fatto toglie la nota.** Quando il gioco riceve ciò che mancava, scrivi `letto` al posto di `manca: …` e togli la riga da `altro`.
- **Chi usa una serie la legge tutta.** Un codice in [contributi-usati.json](../public/data/contributi-usati.json) deve avere una lettura per ogni suo scatto: lo controlla `tests/letture.test.mjs`.
- **Una lettura nuova si aggiunge.** Corregge i campi che la foto mostra e conserva quelli letti prima. Se cambia il numero di campate servono tutte le file.

#### Scatti di verifica

Uno scatto su otto resta fuori dai fogli ordinari, e le passeggiate di verifica ci restano per intero. A lavoro finito `verifica` li affianca al gioco. Che cosa se ne può fare dipende dalle condizioni accettate da chi li ha inviati, e `salva` le fa rispettare:

| Condizioni | Prima del confronto | Dopo |
|---|---|---|
| Serie del 28 dicembre 2026 e dal 1º gennaio 2027 | Dicono che cosa manca, non danno misure | Valgono come gli altri: `npm run raccolta -- verifica C3D-XXXXXXXX/8` ne rilegge uno e ne prende le misure |
| Serie del 30 dicembre 2026 e passeggiate di verifica | Solo confronto privato | Nel registro resta `"foto": "confrontata"`. Nessuna nota, nessuna misura |

Condizioni nuove contano come riservate finché non si aggiungono a `CONDIVISE` in [letture.mjs](../scripts/raccolta/letture.mjs). **Prima verifica, 2 gennaio 2027:** ventinove scatti, guardati da chi non aveva fatto il lavoro. Su 44 muri leggibili il gioco concorda in 14, negli altri 30 manca qualcosa.

**Posizioni.** Il telefono parte spesso senza posizione o con un errore di decine di metri. Gli scatti vicini nel tempo la correggono ([posizioni.mjs](../scripts/raccolta/posizioni.mjs)). Nascondendo 135 posizioni precise, quella ricavata dai vicini dista in mediana 0,7 m e nel 90% dei casi meno di 2,5 m. Il GPS sbaglia allo stesso modo per scatti vicini, quindi l’errore vero può essere maggiore. Sulle 239 risposte di chi aveva guardato le foto i palazzi persi scendono da 36 a 28 e i falsi restano 16. Il workflow usa l’orario degli scatti dopo la [migrazione](../supabase/migrations/20270102180000_istante.sql); senza, lascia le posizioni come sono.

### Un giro automatico

Porta nel gioco ciò che le foto lette mostrano ancora. Nessun passo chiede che cosa fare: lo decidono i comandi.

1. **Prepara.** `npm run raccolta -- giro` (o `giro <quanti>`, di norma 3) da un checkout aggiornato. Il comando:
   - pesa ogni cosa che manca: un edificio o un muro valgono più di un’insegna;
   - raccoglie in un lavoro al massimo dieci cose entro una cinquantina di metri, e rimanda i posti dove mancano solo piccoli dettagli;
   - sceglie lavori distanti fra loro, che possono andare avanti insieme;
   - scarica le foto, cattura il gioco dalle stesse camere e scrive `LAVORO.md` in `.cache/raccolta/giro/<n>/`.
2. **Lavora.** Un agente per lavoro, ciascuno nel suo worktree, con il percorso di `LAVORO.md` come sola istruzione. Basta un modello medio. Chi coordina controlla e unisce un lavoro appena arriva, mentre gli altri continuano.
3. **Prova.** `npm run raccolta -- giro prova <cartella>` costruisce il posto con le modifiche e affianca foto, prima e dopo. Finisce con un errore se manca un albero, e segnala i muri con meno aperture e le foto in cui non è cambiato nulla.
4. **Chiudi.** `npm run raccolta -- giro chiudi <cartella>` scrive gli esiti in `letture.json` e cancella le foto.
5. **Unisci.** Con tutti i lavori nel ramo: `npm test` una volta sola, review, catture prima e dopo, PR.

Quando `giro` non trova più lavori, il giro è finito: le note rimaste aspettano foto nuove.

**Regole per chi lavora**

- **Verifica la nota sulla foto.** Il telefono può sbagliare posizione e direzione. Riconosci i muri dall’ordine delle case. Una nota sbagliata si segna, non si esegue.
- **Nell’ordine:** volumi e passaggi, fronti interi, suolo, ringhiere, alberi, arredo. Se una cosa non riesce in due tentativi, scrivi il motivo e passa oltre.
- **Le misure** vengono dalla foto, dall’ortofoto o dal LiDAR. Il resto si dichiara stimato nel codice.
- **Lo strumento più semplice:** `prospetti.json` per un muro generico, i dati del palazzo se è già descritto, `piazzali-rilievi.json` e `fondi_rilievi.json` per il suolo, `alberi-rilievi.json` per gli alberi.
- **Il dopo deve somigliare di più alla foto.** Altrimenti torna indietro.
- **Solo `npx tsc --noEmit` e la prova del lavoro.** I controlli completi si fanno una volta, dopo l’unione.
- **Fuori dal gioco:** persone, auto, tavoli e luci delle feste, cantieri. È primavera: un albero spoglio in foto ha le foglie.

**Errori già fatti**

- **Alberi spariti.** Un ostacolo basso o una lastra vicina al suolo toglie gli alberi che tocca. Cordoli e lastre non hanno ostacolo. Se un muro vero passa accanto a un tronco, rimetti l’albero con `addPlants`.
- **Collisioni.** Ogni muro, ringhiera o palo ha il suo ostacolo, e nessun ostacolo è invisibile. Dove si cammina serve `tread: true`, con gradini sotto 0,30 m da entrambi i lati.
- **Facce mancanti.** Ciò che sporge dal muro ha anche il lato di sotto e i fianchi.
- **Strade e ciclabili** non si coprono con lastre disegnate.
- **Foto notturne.** Le tinte sono più scure e calde del vero.
- **Chiamate di disegno.** I telefoni sono al limite: unisci gli oggetti che si vedono solo da vicino prima di dare loro una distanza, e metti i palazzi vicini nella stessa chiamata di `palazzi()`.
- **File generati.** Non salvare `alberi.bin` e `suolo.webp`: li rigenera chi unisce. I JSON in conflitto si uniscono per chiave.

### Il permesso di leggere le foto

Il workflow non ha password. GitHub gli rilascia un permesso firmato di pochi minuti e la funzione Edge [`decisioni`](../supabase/functions/decisioni/gestore.ts) lo accetta solo da `decidi.yml` sul ramo `main` di questo repository. La funzione gli consegna posizione, direzione e misure di ogni scatto, non l’immagine né l’autore. I log riportano solo totali. Una copia rinominata del workflow, un fork o una pull request ricevono un rifiuto.

Per attivarlo applica la [migrazione delle decisioni](../supabase/migrations/20270101170000_decisioni.sql) e pubblica la funzione prima del merge:

```sh
npx supabase@3.8.0 functions deploy decisioni --project-ref epttyqtylxahxhyhyhxu --use-api
```

## Aggiornare la copertura dell’atlante

Le viste arrivano dalle [decisioni automatiche](#decidere-che-cosa-mostra-una-foto), comprese quelle delle serie usate in un aggiornamento. **Ogni foto conta per tutti i palazzi e i luoghi che mostra**, ciascuno con la propria vista: può essere frontale per uno e di scorcio per quello accanto. **Fotografa la città** e la graduatoria delle vie leggono i conteggi pubblici da `viste_raccolta()` e li uniscono al catalogo web. Alla lettura successiva si vedono anche correzioni, revoche e cancellazioni. Non occorre pubblicare di nuovo il sito.

La chiave è la sagoma riconosciuta, altrimenti un luogo o un settore riconosciuto nell’atlante. Una serie senza un riferimento riconosciuto resta nel catalogo privato finché si individua il soggetto. Le viste assegnate al solo settore aggiornano il totale della zona. Le posizioni indicative restano da verificare. Nel totale di una zona ogni foto entra una volta sola, con il suo soggetto principale. Se più sagome appartengono alla stessa scheda dell’atlante, il totale del palazzo è quello della sagoma più fotografata: così una foto non vale due volte. Sono escluse le passeggiate di verifica, le singole foto di verifica e gli invii in attesa o respinti.

La risposta pubblica contiene solo chiavi della mappa e conteggi per vista. In `soggetti` una foto compare sotto ogni soggetto che mostra, in `principali` una volta sola. Per esempio, una foto con due palazzi:

```json
{
  "soggetti": { "edificio-71ed074ebcb84efe-0:10": { "frontale": 1 }, "edificio-71ed074ebcb84efe-0:11": { "scorcio": 1 } },
  "principali": { "edificio-71ed074ebcb84efe-0:10": { "frontale": 1 } }
}
```

`catalogo_raccolta()` restituisce solo `principali`, per le pagine aperte prima dell’aggiornamento.

La funzione `approva_catalogo` richiede un account revisore e controlla che le viste corrispondano agli scatti archiviati della serie. Per ogni foto riceve fino a 24 coppie `{ "soggetto", "vista" }`, con il principale al primo posto. La vista `assente` segna un palazzo proposto che non c’è. Un elenco vuoto lascia la foto fuori dalla mappa. Accetta ancora una vista sola, come testo, e la assegna al soggetto della serie. La classificazione fatta in Regia resta privata. I numeri degli scatti in `revisioni.json` sono pubblici. Per pubblicare immagini nell’app servirà preparare e controllare copie pubbliche delle sole foto idonee secondo le [condizioni dell’invio](#condizioni-dellinvio).

Per attivare il catalogo applica, prima di aggiornare la Regia e il sito, le migrazioni [del catalogo](../supabase/migrations/20261230160000_catalogo_foto.sql), [dei palazzi per foto](../supabase/migrations/20270101150000_palazzi_per_foto.sql) e [delle decisioni](../supabase/migrations/20270101170000_decisioni.sql). Copiano le classificazioni già fatte in `viste` e non cancellano nulla: la colonna `foto.vista_catalogo` resta ma non si usa più. La funzione Edge `contributi` già inoltra i nuovi campi dell’elenco di revisione. Applica anche la [migrazione del salvataggio in Regia](../supabase/migrations/20270102140000_catalogo_atteso.sql) prima di distribuire la Regia e avviare il ricalcolo con il nuovo metodo.

Senza servizio la mappa usa le fonti web e gli eventuali vecchi conteggi di `docs/riferimenti/atlante/raccolta.json`. Questi totali non classificati lasciano invariati i colori. Quando la lettura riesce, il riepilogo in linea sostituisce per intero quello statico, anche quando è vuoto.

## Provare in locale

`npm test` include i controlli delle migrazioni, delle regole di accesso e della funzione con un archivio simulato, oltre al collaudo del sito e del gioco. `node scripts/site-check.mjs` prova il sito senza raccolta, compresi i rimandi dai vecchi indirizzi di `segnala.html` a `fotografa.html`. `node tests/fotografa-browser.mjs` prova l’invio delle serie, l’interruzione e la ripresa con un server simulato, con Chrome o `CHROME_PATH`. Per provare l’accesso e l’invio con servizi locali occorrono Supabase, Mailpit e un endpoint S3 di sviluppo.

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

   Il collaudo prova una risposta persa, la ripresa della bozza di testo dopo l’accesso, il limite di 20 schede per account e i due storici. Un ulteriore account importa una foto con GPS dai dati EXIF, entra con il codice email e invia la serie con uno pseudonimo automatico. Per la revisione abilita e revoca il secondo account nel database locale e verifica il download e i conteggi dopo l’approvazione. Nel browser simula la risposta di R2 a un link di lettura scaduto, così può provare un nuovo tentativo. `npm test` verifica le durate di 15 e 5 minuti facendo avanzare l’orologio dell’archivio simulato. [CORS di R2](https://developers.cloudflare.com/r2/buckets/cors/)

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
   npx supabase@3.8.0 functions deploy contributi avvisi decisioni --use-api
   ```
7. Per gli [avvisi](#avvisare-chi-ha-contribuito) salva allo stesso modo i segreti `SITO_URL`, cioè l’indirizzo pubblico del sito con la barra finale, `SMTP_UTENTE` e `SMTP_PASSWORD`, una password per app dedicata. La funzione usa `smtp.gmail.com` sulla porta 465, perché [Supabase blocca la 25 e la 587](https://supabase.com/docs/guides/functions/limits). Per un altro servizio aggiungi `SMTP_SERVER` e `SMTP_PORTA`.

### Consultare account e contributi

Dalla radice del progetto, usa la CLI Supabase 3.8.0 già autenticata con accesso al database di Cosenza3d. Ogni comando esegue una sola query in produzione, in sola lettura, e restituisce il risultato JSON in `rows`.

```sh
node scripts/raccolta/consulta.mjs
node scripts/raccolta/consulta.mjs account
node scripts/raccolta/consulta.mjs account 00000000-0000-4000-8000-000000000001
node scripts/raccolta/consulta.mjs contributi
node scripts/raccolta/consulta.mjs contributi C3D-1234ABCD
node scripts/raccolta/consulta.mjs contributi 00000000-0000-4000-8000-000000000001
```

- Il riepilogo conta le registrazioni non anonime degli account ancora presenti e indica quante sono confermate. Lo stato `in_attesa` indica un invio incompleto.
- `account` elenca fino a 50 account dal più recente, con ID, pseudonimo quando presente, date di registrazione e conferma e numero di contributi inviati. Con un UUID cerca il singolo account.
- `contributi` elenca fino a 50 schede dalla più recente, anche in attesa, con tipo, stato e numero di foto archiviate per scheda. Con un UUID filtra per autore. Con un codice `C3D-…` cerca la singola scheda e ne include la descrizione.

Per aprire le foto e rivedere le schede usa la [Regia](regia.md#che-cosa-fai-tu).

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

Per una copia cifrata `.dump.gpg` usa invece Bash sul computer del backup. Verifica prima l’intero file e poi passa il dump a `pg_restore`. Su un altro computer sostituisci il corpo della funzione con `gpg --decrypt "$file"` e inserisci la chiave conservata separatamente alla richiesta di GnuPG.

```bash
set -eo pipefail
file=/percorso/backup/database/raccolta-AAAA-MM-GG-043000.dump.gpg
decifra() {
  gpg --batch --pinentry-mode loopback --no-symkey-cache --passphrase-fd 3 --decrypt "$file" \
    3< <(systemd-creds decrypt --user --name=cosenza3d-backup ~/.config/cosenza3d/backup.cred -)
}
decifra | pg_restore --exit-on-error --file=/dev/null
decifra | PGSERVICE=cosenza-ripristino pg_restore --exit-on-error --single-transaction \
  --data-only --no-owner --no-acl --dbname=postgres
```

Riapplica le cancellazioni prima di riattivare il servizio. Controlla profili, schede, conteggi, identità e revisori. Nell’ambiente recuperato riconfigura SMTP e OAuth, collega la copia del bucket e prova un nuovo accesso e la lettura di una foto. Chi aveva una sessione deve accedere di nuovo. Abbiamo verificato il ripristino del database su un secondo stack locale con account, foto e utilizzi fittizi. [Guida Supabase al ripristino](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)

## Attivare la raccolta sul sito pubblico

### Informativa e conservazione

Senza le variabili Vite della raccolta, **Fotografa la città** prepara uno ZIP locale. Con la raccolta online, **Fotografa** e **Accedi** rimandano all’informativa di Carlo Lucibello e al contatto per esercitare i diritti. Le foto, le segnalazioni già ricevute e i relativi metadati si conservano a tempo indeterminato, finché servono al progetto o finché chi li ha inviati non ne chiede la cancellazione. [Procedura di cancellazione](#che-cosa-contiene-il-database)

Prima di attivare il servizio, completa il testo nelle variabili della build con le condizioni effettive.

| Variabile | Testo pubblico |
|---|---|
| `VITE_PRIVACY_BASI` | Basi giuridiche per gli invii, gli account, l’uso delle fotografie e i limiti antiabuso, con la finalità di ciascun trattamento. |
| `VITE_PRIVACY_CONSERVAZIONE` | Durata degli account e dei profili. |
| `VITE_PRIVACY_FORNITORI` | Fornitore SMTP e altri destinatari effettivi dei dati, con i collegamenti ai loro siti se necessari. |
| `VITE_PRIVACY_TRASFERIMENTI` | Paesi in cui sono trattati i dati ed eventuali garanzie per i trasferimenti fuori dallo Spazio economico europeo. |

Vite richiede queste informazioni e un indirizzo API HTTPS per una raccolta online. Per le prove in locale sono sufficienti l’API su loopback e la chiave pubblicabile. [Informazioni da fornire alla raccolta dei dati](https://www.garanteprivacy.it/diritti/diritto_essere_informati)

### Accesso e pubblicazione

1. In Supabase Auth configura un servizio SMTP per le email di accesso. Copia il [modello del codice](../supabase/templates/codice.html) in **Confirm sign up** e **Magic link** e prova entrambi gli invii. Il modulo accetta codici numerici da 6 a 10 cifre. [SMTP personalizzato](https://supabase.com/docs/guides/auth/auth-smtp) · [Accesso con codice](https://supabase.com/docs/guides/auth/auth-email-passwordless)
2. Crea un client OAuth web con Google e un’app con Facebook Login. Nei due servizi registra `https://<codice-progetto>.supabase.co/auth/v1/callback`. In **Authentication → Providers** attiva ciascun provider con il suo ID e segreto. In **URL Configuration** aggiungi gli indirizzi HTTPS completi di `account.html` e `account.html?foto` del sito e dell’ambiente di prova. [Procedura per Google e Facebook](apertura.md#google-e-facebook) Usa `VITE_SUPABASE_PROVIDERS=google,facebook` quando entrambi sono attivi. [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Facebook](https://supabase.com/docs/guides/auth/social-sign-in/auth-facebook)
3. Esegui il collaudo con un’origine HTTPS di prova e abilita quella origine nel CORS del bucket di prova. Applica le [migrazioni e la funzione](#servizi-online) nell’ambiente usato per il collaudo.
4. Dopo il collaudo, imposta `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, i provider attivi e le quattro variabili dell’informativa nelle **Actions variables** del repository, poi [ripubblica](../AGENTS.md#pubblicazione). Indirizzo e chiave servono anche alla Regia.

### Collaudo su Android, iPhone e servizi online

Usa Chrome su un Android fisico e Safari su un iPhone fisico. Su iPhone ripeti la prova anche dall’app web sulla schermata Home e in una scheda privata di Safari. Annota modello, versione del sistema e del browser, esito e codice delle sole schede fittizie.

1. Apri **Fotografa la città** e carica insieme un originale con GPS e una copia priva di coordinate. Controlla che resti solo l’originale e che la pagina spieghi l’esclusione. Tocca una sagoma e verifica che si apra la scheda senza cambiare la serie. Accedi con il codice ricevuto per email e controlla che la foto torni nella bozza. Ripeti l’accesso con ciascun provider social abilitato.
2. Su una bozza vuota tocca **Fotografa** e nega la posizione. Verifica che la fotocamera si chiuda senza salvare scatti. Tocca **Consenti l’accesso alla posizione**. Se il browser blocca la richiesta, concedi il permesso nelle impostazioni del sito e prova **Ricarica e riprova**. Riapri la fotocamera e controlla che si possa scattare solo quando arriva la posizione.
   Ruota lo schermo. Al primo invio premi **Invia** senza spuntare le condizioni. Devono restare visibili il messaggio e la casella. Accetta e invia. Prova anche un file non supportato e controlla che l’errore permetta di scegliere un altro file.
3. Interrompi la connessione durante un invio e riprova dalla stessa scheda. Controlla il codice e verifica in **I miei contributi** che esista una sola proposta.
4. Sul bucket di prova verifica che gli scatti dal vivo arrivino come un solo file senza metadati e quelli dalla galleria come originale e copia. Controlla che il caricamento con lo stesso URL venga rifiutato dopo 15 minuti e che il link di lettura del revisore scada dopo 5. Riprova dal sito per ottenerne di nuovi. Tieni i link temporanei fuori dalle catture e dai rapporti. Elimina i dati di prova al termine.

Per ripetere parte della prova Android con lo stack locale del [collaudo](#provare-in-locale), collega il telefono via USB e inoltra con `adb reverse` la porta TCP 5173, la porta dell’API e quella di Moto (54380). Apri `http://localhost:5173` sul telefono e leggi i codici in Mailpit sul computer. Questo percorso usa servizi fittizi e permette di verificare la fotocamera e il selettore del dispositivo.
