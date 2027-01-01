# Cosenza3d per Android

L’app apre il gioco in orizzontale e a schermo intero. Il pacchetto contiene il profilo telefono della città, le texture e il codice del gioco. Volo, passeggiata, mappa e tutorial funzionano anche senza connessione. Account, foto e segnalazioni si usano sul sito.

Il gesto Indietro chiude la mappa o il pannello aperto, poi mette in pausa. Dalla pausa lascia il gioco. Serve Android 8 o successivo con OpenGL ES 3 e Android System WebView 108 o successivo. Se il componente è più vecchio, l’app spiega come aggiornarlo.

## Preparare la build

Servono Node.js, JDK 21 e l’SDK di Android, con `ANDROID_HOME` che ne indica la cartella. Esegui questi comandi dalla radice del repository.

```sh
npm ci
npm run build:android
npm --prefix android ci
npm --prefix android run sync
./android/native/gradlew -p android/native assembleDebug
```

Vite scrive in `.cache/android-web`. La sincronizzazione copia il pacchetto nel progetto in `android/native`, che si apre anche con Android Studio. L’APK è in `android/native/app/build/outputs/apk/debug/app-debug.apk`.

## Collaudare su telefono o emulatore

GitHub Actions esegue **Cosenza3d per Android** sui push che toccano il progetto Android o la sua build. Per ricollaudare una nuova versione del gioco da GitHub, avvia la stessa azione manualmente. L’azione compila l’APK di prova e il pacchetto per Google Play senza firma, avvia il gioco nell’emulatore e prova mappa, gesto Indietro, collegamento al sito, uscita, ritorno e ripartenza dopo un errore della pagina. Gli artefatti contengono l’APK, il pacchetto, le catture e l’esito.

L’APK di prova si installa su qualsiasi telefono compatibile. Scaricalo dagli artefatti, aprilo e consenti l’installazione dal browser. Ogni build di GitHub ha una firma di prova diversa: disinstalla la precedente prima di installare la nuova.

La stessa prova gira da terminale con un telefono collegato in debug USB o un emulatore acceso.

```sh
./android/native/gradlew -p android/native assembleDebug assembleDebugAndroidTest
bash android/collauda.sh android/native/app/build/outputs/apk .cache/android-collaudo
```

Con `npm run check:android-web` si può provare il pacchetto anche in Chromium dopo `npm run build:android`. Il controllo prova mappa, passeggiata, rotazione, gesto Indietro e l’aggiornamento della città, anche con una versione incompatibile o un download interrotto.

## Firmare per Google Play

Crea una sola volta la chiave di caricamento e conservala fuori dal repository, con una copia di sicurezza.

```sh
keytool -genkeypair -keystore ~/cosenza3d.jks -alias cosenza3d -keyalg RSA -keysize 4096 -validity 10000
```

Per ogni versione aggiorna `versionCode` e `versionName` in `native/app/build.gradle`. `VITE_VERSION` è il numero che l’app mostra nel gioco. Poi crea il pacchetto firmato.

```sh
VITE_VERSION=1.0 npm run build:android
npm --prefix android run sync
read -rs COSENZA3D_KEYSTORE_PASSWORD && export COSENZA3D_KEYSTORE_PASSWORD
COSENZA3D_KEYSTORE=~/cosenza3d.jks ./android/native/gradlew -p android/native bundleRelease
```

Il file da caricare è `android/native/app/build/outputs/bundle/release/app-release.aab`. La città occupa quasi tutto il pacchetto, che deve restare sotto i [200 MB di Google Play](https://support.google.com/googleplay/android-developer/answer/9859372).

## Prima di pubblicare

- Aprire un account Google Play Console e registrare `io.github.carlolucibello.cosenza3d` con la firma dell’app gestita da Google. Un account personale creato dopo il 13 novembre 2023 richiede prima un [test chiuso con almeno 12 persone per 14 giorni consecutivi](https://support.google.com/googleplay/android-developer/answer/14151465).
- Su un telefono Android fisico, provare le due leve insieme, volo e passeggiata, avvio in modalità aereo, ritorno al gioco dopo il blocco schermo e fluidità per dieci minuti.
- Preparare la scheda italiana con icona da 512 × 512 pixel, immagine in evidenza da 1024 × 500, screenshot dell’app e classificazione dei contenuti. Compilare Sicurezza dei dati per la build firmata, che contatta il sito per aggiornare la città. L’informativa dell’app è su [Privacy](../privacy.html#app-android).
- Inviare in revisione e inserire il collegamento a Google Play nella home pubblica dopo l’approvazione.

L’app scarica dal sito i [file della città che sono cambiati](../docs/blocchi.md#aggiornamenti-nelle-app) e usa la nuova città dal prossimo avvio. La copia inclusa è disponibile fin dal primo avvio offline. Le nuove versioni del codice del gioco si distribuiscono tramite Google Play.

## Testi per Google Play

| Campo | Testo |
|---|---|
| Nome | Cosenza3d |
| Descrizione breve | Sorvola Cosenza o cammina per le sue strade, anche senza connessione. |
| Descrizione completa | Sorvola i tetti di Cosenza o scendi a passeggiare per le sue strade. Parti dalla confluenza del Crati e del Busento, esplora il centro storico e Corso Mazzini o scegli sulla mappa una destinazione fino a Rende. Impara i comandi con il tutorial e cambia l’ora del giorno per vedere la città con un’altra luce. Si gioca in orizzontale, anche senza connessione. |
| Norme sulla privacy | https://carlolucibello.github.io/cosenza3d-play/privacy.html#app-android |
| Accesso all’app | Tutte le funzioni sono disponibili senza account. |
