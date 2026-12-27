# Riferimenti fotografici

[Indice per luogo e isolato](indice.md) · [Archivi consultati e sequenze stradali](ricerca.md) · [Sopralluoghi da programmare](https://github.com/CarloLucibello/Cosenza3d/issues/14)

Nell’indice, scegli un luogo per aprire il gioco nella stessa zona. I numeri aprono le immagini. Sotto ogni tabella trovi i crediti, il collegamento alla fonte, la direzione di ripresa e cosa cercare nella foto. La colonna **Sul posto** suggerisce da dove completare il rilievo.

## Vedere le foto accanto al gioco

Dalla radice del progetto, dopo [l’installazione](../../README.md#avvio-in-locale), esegui

```sh
npm run riferimenti -- --scarica
npm run build
npm run riferimenti -- --galleria
```

Apri `.cache/riferimenti/index.html`. La galleria funziona anche senza rete. A sinistra resta la vista del gioco mentre scorri le immagini a destra. Sul telefono le due colonne si dispongono una sotto l’altra. Per vedere i dettagli apri la singola immagine. Le viste sono punti di confronto indicativi, senza calibrazione della fotocamera.

- Puoi limitare il download a una zona o a una foto, per esempio con `npm run riferimenti -- --scarica citta-2000` oppure `npm run riferimenti -- --scarica bergamini-porta`. La galleria include solo le copie presenti e verificate.
- Le copie stanno in `.cache/riferimenti/<zona>/<id>.<estensione>`. Il comando controlla l’impronta SHA-256 prima di scrivere e a ogni riuso. Se un sito limita i download, ripeti il comando più tardi. I file già verificati restano disponibili. Se il contenuto è cambiato, confronta le due versioni prima di aggiornare l’impronta.
- La galleria usa [lo stesso strumento del collaudo visivo](../../scripts/views.mjs) e richiede Chrome o `CHROME_PATH`. Ripeti la build e la generazione della galleria dopo modifiche al gioco. Foto, catture e pagina locale restano nella cache esclusa da Git e dal sito.

## Come contare gli isolati

Un isolato è un’unità da confrontare sul posto. Corrisponde a una sagoma EUBUCCO o a un complesso, come le Quattro Torri. Le parti di una stessa sagoma e gli edifici del complesso si contano insieme. Il primo censimento comprende i 14 isolati di [Corso nord](../places/corso-nord.md), i cinque di [Città 2000](../places/citta2000.md) e i due complessi di [via degli Stadi](../places/via-stadi.md). Piazze, impianti sportivi e immagini ancora da localizzare con precisione sono luoghi separati.

Una **frontale** permette di leggere un prospetto quasi di fronte, anche se ne mostra solo una parte. Uno **scorcio** mostra il fianco, l’angolo o la successione dei fronti. Per entrare nel conteggio delle coppie servono due immagini distinte. Una vista dall’**alto** documenta tetti e corti. Un **dettaglio** isola pochi elementi. Una coppia permette un primo confronto, ma possono ancora mancare intere ali, i piani bassi o una conferma recente.

Una foto può documentare più luoghi, anche con ruoli diversi. L’indice la numera una volta sola per zona. Le foto marcate come storiche rimangono nella tabella delle fonti e nella galleria, fuori dai conteggi di copertura. Per il [modello del Corso](../places/corso-mazzini.md#fonti) valgono solo fotografie documentabili dal 2015 in avanti.

## Aggiungere una zona o una foto

1. Modifica il JSON della zona o creane uno in questa cartella seguendo [Città 2000](citta-2000.json). Il nome del file senza estensione identifica la zona. Usa lettere minuscole, numeri e trattini. Indica `zona`, `scheda` (nome del file in `docs/places/` senza estensione) e `verifica` (giorno dell’ultimo controllo).
2. In `luoghi` assegna una chiave locale a ogni soggetto. Servono `nome`, `tipo` (`isolato` o `luogo`), `sagome`, `gioco` e `sopralluogo`. Cerca gli ID in `public/data/buildings.json` o `public/data/ovest.json`. L’ID senza suffisso comprende tutte le parti. Per `gioco` usa `[x, y, z, azimut, inclinazione]` in metri locali e gradi. Un luogo ancora da identificare può avere `sagome: []` e `gioco: null`.
3. Aggiungi un solo elemento a `foto` per immagine. Scegli un `id` stabile e univoco nel catalogo. In `viste` associa ogni chiave locale visibile a `frontale`, `scorcio`, `alto` o `dettaglio`. Specifica `direzione` e `nota` con i particolari verificabili e gli eventuali dubbi. Usa `storica: true` per documentare una configurazione superata.
4. Registra `fonte`, `url` della pagina o dei metadati e `immagine` con l’URL diretto della copia esaminata. Indica `autore` e `licenza` se dichiarati, altrimenti `null`. La firma di un articolo da sola non identifica il fotografo. Il file disponibile può essere una versione ridotta o ricompressa.
5. In `data` conserva la precisione della fonte (`AAAA`, `AAAA-MM` o `AAAA-MM-GG`). In `tipoData` distingui `scatto`, `pubblicazione`, `caricamento` e `intervento`. Con data ignota usa `data: null` e `tipoData: "ignota"`. Un articolo recente può riutilizzare uno scatto di anni prima.
6. Controlla la foto e ricava `sha256` con `shasum -a 256 percorso-del-file`. Esegui `npm run riferimenti` per verificare i dati e rigenerare [indice.md](indice.md). Salva in Git i dati e l’indice insieme. `npm run check:world` verifica anche che l’indice sia aggiornato, senza collegarsi alle fonti.

## Altri materiali

Le [schede dei luoghi](../places/) descrivono le scelte di modellazione. Per il centro storico vedi anche [monumenti](../monumenti.md), [Duomo](../duomo.md), [Castello](../castello.md), [ponti](../ponti.md), [materiali](../materiali.md) e [confronti visivi](../places/confronti.md). Le [catture del gioco](../volo/) restano separate dalle foto reali. Per misurare quote e contorni consulta [rilievo LiDAR](../rilievo.md), [edifici](../edifici.md) e [attribuzioni dei dati](../../public/data/README.txt).
