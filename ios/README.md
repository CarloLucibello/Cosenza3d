# Cosenza3d per iPhone

L’app apre il gioco in orizzontale. Il pacchetto contiene il profilo telefono della città, le texture e il codice del gioco. Volo, passeggiata, mappa e tutorial funzionano con i file inclusi. Account, foto e segnalazioni si usano sul sito.

## Preparare la build su Linux o macOS

Dalla radice del repository:

```sh
npm ci
npm run build:ios
npm --prefix ios ci
npm --prefix ios run sync
```

Vite scrive in `.cache/ios-web`. La sincronizzazione copia il pacchetto nel progetto Xcode in `ios/native/App`.

## Collaudare senza account Apple

GitHub Actions esegue **Cosenza3d per iPhone** sui push che cambiano il pacchetto. Il job macOS compila con Xcode 27 senza firma, avvia il gioco nel simulatore e apre la mappa. Gli artefatti contengono la cattura, l’esito e, quando il collaudo passa, l’app per il simulatore.

Con Xcode 27 su un Mac si può ripetere la stessa prova:

```sh
xcodebuild -project ios/native/App/App.xcodeproj -scheme App \
  -configuration Debug -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath .cache/ios-build CODE_SIGNING_ALLOWED=NO build
bash ios/collauda.sh .cache/ios-build/Build/Products/Debug-iphonesimulator/App.app .cache/ios-collaudo
```

Con `npm run check:ios-web` si può provare il pacchetto anche in Chromium dopo `npm run build:ios`. Il controllo carica la scena dalle risorse locali e prova la mappa, il passaggio a piedi e la rotazione.

## Prima di pubblicare

- Registrare `io.github.carlolucibello.cosenza3d` e configurare firma e provisioning del team Apple.
- Caricare una build firmata su TestFlight. Su un iPhone fisico, provare le due leve insieme, volo e passeggiata, avvio senza rete, recupero dopo il blocco schermo e fluidità per dieci minuti.
- Preparare la scheda italiana con icona, screenshot dell’app, descrizione, supporto e classificazione per età. Confermare le risposte App Privacy della build firmata e la dichiarazione DSA per l’Italia. L’informativa dell’app è su [Privacy](../privacy.html#app-ios).
- Inviare in revisione e inserire il collegamento all’App Store nella home pubblica dopo l’approvazione.

La build iOS porta con sé una versione coerente di codice e città. Le nuove versioni dell’app vengono distribuite tramite App Store.
