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

Con `npm run check:ios-web` si può provare il pacchetto anche in Chromium dopo `npm run build:ios`. Il controllo carica la scena dalle risorse locali, prova la mappa, il passaggio a piedi e la rotazione, poi simula il ritorno dal sito con e senza riavvio del gioco.

## Prima di pubblicare

- Registrare `io.github.carlolucibello.cosenza3d` e configurare firma e provisioning del team Apple.
- Caricare una build firmata su TestFlight. Su un iPhone fisico, provare le due leve insieme, volo e passeggiata, avvio senza rete, recupero dopo il blocco schermo e fluidità per dieci minuti.
- Provare **Invia foto** e **Torna al gioco** da una passeggiata, anche chiudendo l’app mentre il sito è aperto. Controllare inquadratura, ora e metri percorsi.
- Preparare la scheda italiana con icona, screenshot dell’app, descrizione, supporto e classificazione per età. Confermare le risposte App Privacy della build firmata e la dichiarazione DSA per l’Italia. L’informativa dell’app è su [Privacy](../privacy.html#app-ios).
- Inviare in revisione e inserire il collegamento all’App Store nella home pubblica dopo l’approvazione.

La build iOS porta con sé una versione coerente di codice e città. Le nuove versioni dell’app vengono distribuite tramite App Store.

## Testi per App Store Connect

| Campo | Testo |
|---|---|
| Nome | Cosenza3d |
| Sottotitolo | Cosenza in volo e a piedi |
| Descrizione | Sorvola i tetti di Cosenza o scendi a passeggiare per le sue strade. Parti dalla confluenza del Crati e del Busento, esplora il centro storico e Corso Mazzini o scegli sulla mappa una destinazione fino a Rende. Impara i comandi con il tutorial e cambia l’ora del giorno per vedere la città con un’altra luce. Si gioca in orizzontale, anche senza connessione. |
| Supporto e privacy | https://www.cosenza3d.it/privacy.html#app-ios |
| Note per la revisione | L’app si apre in orizzontale. Il gioco e i dati della città sono inclusi nella build. Per il tutorial toccare Avvia il tutorial o aprire Comandi. Toccare la minimappa per cambiare luogo e A piedi per scendere a terra. Tutti i luoghi si possono visitare da qualsiasi posizione. |
