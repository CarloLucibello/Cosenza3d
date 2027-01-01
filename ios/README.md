# Cosenza3d per iPhone

L’app apre il gioco in orizzontale. Il pacchetto contiene il profilo telefono della città, le texture e il codice del gioco. Volo, passeggiata, mappa e tutorial funzionano con i file inclusi. Account, foto e segnalazioni si usano sul sito.

**Invia foto** apre il sito nel browser. La mappa legge la posizione nel gioco dal frammento dell’indirizzo. **Torna al gioco** riapre l’app con `cosenza3d://gioco`. Se iOS libera la memoria mentre usi la fotocamera, al riavvio il gioco recupera la vista dal dispositivo. Il salvataggio si cancella al rientro.

## Preparare la build su Linux o macOS

Esegui questi comandi dalla radice del repository.

```sh
npm ci
npm run build:ios
npm --prefix ios ci
npm --prefix ios run sync
```

Vite scrive in `.cache/ios-web`. La sincronizzazione copia il pacchetto nel progetto Xcode in `ios/native/App`.

## Collaudare senza account Apple

L’azione **Cosenza3d per iPhone** di GitHub parte solo a mano, perché è la più costosa: avviala quando cambiano il progetto iOS o la sua build, o per ricollaudare una nuova versione del gioco, con `gh workflow run ios.yml --ref <ramo>`. Il job macOS compila con Xcode 27 senza firma, avvia il gioco nel simulatore, apre la mappa e compila la configurazione Release per iPhone. Gli artefatti contengono la cattura, l’esito e, quando il collaudo passa, l’app per il simulatore e l’IPA senza firma.

Il simulatore verifica anche che iOS riconosca il link di ritorno da **Fotografa la città**. La stessa prova gira da terminale su un Mac con Xcode 27.

```sh
xcodebuild -project ios/native/App/App.xcodeproj -scheme App \
  -configuration Debug -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath .cache/ios-build CODE_SIGNING_ALLOWED=NO build
bash ios/collauda.sh .cache/ios-build/Build/Products/Debug-iphonesimulator/App.app .cache/ios-collaudo
```

Con `npm run check:ios-web` si può provare il pacchetto anche in Chromium dopo `npm run build:ios`. Il controllo prova mappa, passeggiata, rotazione e ritorno dal sito, poi simula la pubblicazione di una nuova città e la carica offline dopo il riavvio.

## Prima build su TestFlight

1. In [Identifiers](https://developer.apple.com/account/resources/identifiers/list) registra un App ID esplicito con Bundle ID `io.github.carlolucibello.cosenza3d`. In [App Store Connect](https://appstoreconnect.apple.com/apps) crea **Cosenza3d** per iOS, in italiano, con quel Bundle ID e SKU `cosenza3d-ios`.
2. In [Utenti e accessi → Integrazioni](https://appstoreconnect.apple.com/access/integrations/api) attiva l’accesso all’API se richiesto. Crea una **chiave di team** per Cosenza3d. Il ruolo Admin consente la [firma gestita da Apple](https://developer.apple.com/videos/play/wwdc2021/10204/). Scarica il file `.p8` dalla pagina della chiave. [Gestione delle chiavi](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api/)
3. In [Settings → Environments → testflight](https://github.com/CarloLucibello/Cosenza3d/settings/environments) aggiungi queste credenziali. Il file `.p8` va nel secret dell’ambiente, fuori dal repository.

   | Tipo | Nome | Valore |
   |---|---|---|
   | Variabile | `APPLE_TEAM_ID` | Team ID in [Apple Developer → Membership](https://developer.apple.com/account/) |
   | Variabile | `APPLE_ASC_KEY_ID` | Key ID nella pagina della chiave |
   | Variabile | `APPLE_ASC_ISSUER_ID` | Issuer ID in App Store Connect |
   | Secret | `APPLE_ASC_KEY_P8` | Contenuto del file `AuthKey_….p8` |

4. Da arrakis avvia il job di caricamento.

   ```sh
   gh workflow run ios.yml --ref main -f carica_testflight=true
   ```

Il job archivia il gioco e consegna ad Apple la build con firma automatica. Quando Apple finisce l’elaborazione, la build compare in **TestFlight**. Da lì scegli il gruppo di prova e i tester. Le beta esterne possono richiedere la revisione TestFlight. [Guida TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)

La build include le API di sistema usate dal gioco, tra cui HTTPS in WebKit. Il valore `ITSAppUsesNonExemptEncryption` è impostato su `false`. [Documentazione Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption)

## Prima di pubblicare

- Su un iPhone fisico con la beta, provare le due leve insieme, volo e passeggiata, avvio senza rete, recupero dopo il blocco schermo e fluidità per dieci minuti.
- Provare **Invia foto** e **Torna al gioco** da una passeggiata, anche chiudendo l’app mentre il sito è aperto. Controllare inquadratura, ora e metri percorsi.
- Preparare la scheda italiana con icona, screenshot dell’app, descrizione, supporto e classificazione per età. Confermare le risposte App Privacy della build firmata e la dichiarazione DSA per l’Italia. L’informativa dell’app è su [Privacy](../privacy.html#app-ios).
- Inviare in revisione e inserire il collegamento all’App Store nella home pubblica dopo l’approvazione.

L’app scarica dal sito i [file della città che sono cambiati](../docs/blocchi.md#aggiornamenti-nelle-app) e usa la nuova città dal prossimo avvio. La copia inclusa è disponibile fin dal primo avvio offline. Le nuove versioni del codice del gioco si distribuiscono tramite App Store.

## Testi per App Store Connect

| Campo | Testo |
|---|---|
| Nome | Cosenza3d |
| Sottotitolo | Cosenza in volo e a piedi |
| Descrizione | Sorvola i tetti di Cosenza o scendi a passeggiare per le sue strade. Parti dalla confluenza del Crati e del Busento, esplora il centro storico e Corso Mazzini o scegli sulla mappa una destinazione fino a Rende. Impara i comandi con il tutorial e cambia l’ora del giorno per vedere la città con un’altra luce. Si gioca in orizzontale, anche senza connessione. |
| Supporto e privacy | https://www.cosenza3d.it/privacy.html#app-ios |
| Note per la revisione | L’app si apre in orizzontale e funziona offline dal primo avvio. Quando c’è connessione, può scaricare dal sito file di geometrie, immagini e dati della città aggiornati. Per il tutorial toccare Avvia il tutorial o aprire Comandi. Toccare la minimappa per cambiare luogo e A piedi per scendere a terra. |
