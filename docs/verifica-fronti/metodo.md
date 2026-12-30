# Verifica alla cieca delle facciate

> I comandi e le pagine citati qui esistevano fino al [commit f2e91d0](https://github.com/CarloLucibello/Cosenza3d/tree/f2e91d0). Oggi c’è la [Regia](../regia.md).

La prova della [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92) misura qualità e lavoro necessario sui [fronti scelti](fronti.json). Fissa le regole prima di modellare e usa le stesse regole per la lavorazione manuale e quella assistita. La taratura sulla Riforma est, sull’ex INPS e sull’ex clinica Santoro precede questa prova.

## Foto e lavorazione

1. Per ogni fronte fissa il campo `lavoro` con le foto per misure, posa e correzioni, e `controllo` con almeno una foto intera da riservare al revisore. Stabilisci una `vista` in gioco `[x,y,z,azimut,inclinazione]` in metri e gradi. Prediligi uno scorcio leggibile e diverso da quelli usati durante il lavoro.
2. Congela la lista prima di iniziare. Verifica gli ID e i digest con `controlla`. Riconosci a vista ritagli, fotogrammi contigui e immagini ricaricate con altri digest. Le foto di controllo restano riservate fino a prova conclusa, anche per la taratura e le correzioni di questi fronti.
3. Alterna quale metodo viene provato per primo sui fronti. Entrambi ricevono le stesse foto di lavoro, sagome e quote. Chi lavora sulla seconda variante parte dagli stessi dati e registra ogni riutilizzo di misure o correzioni già emerse. Conserva con i tempi gli identificativi delle build e annota eventuali differenze nelle fonti o nelle condizioni di lavoro.

Il comando verifica anche che le foto di controllo siano assenti dalle schede in `docs/riferimenti/facciate/` e che uno stesso digest di controllo appartenga a un solo fronte. Rivedi a vista l’effettiva copertura delle foto e la posizione delle due catture prima di consegnarle.

## Coppie da consegnare

Dalla radice del progetto esegui questi comandi con due build già pronte in `.cache/build-1` e `.cache/build-2`.

```sh
node --experimental-strip-types scripts/verifica-fronti.mjs controlla
node --experimental-strip-types scripts/verifica-fronti.mjs prepara .cache/prova-01 .cache/build-1 .cache/build-2
```

Entrambi i comandi accettano in coda il percorso di un altro manifesto. Scegli una nuova cartella della cache. Per un percorso annidato, crea prima la sua cartella padre. La cattura usa `scripts/views.mjs` e tiene camera, ora e impostazioni uguali per ogni coppia. Puoi impostare `ORA` nel formato `09:00`, `GIORNO` nel formato `2026-04-22` e `PHONE=1` oppure `PHONE=portrait`. Le impostazioni predefinite sono le 09:00 del 22 aprile 2026 su computer. Ripeti il comando in cartelle distinte per confrontare la versione attuale con sola geometria, soli materiali e geometria più materiali.

Al revisore indipendente consegna solo `revisione/`. Contiene le schermate A e B in ordine sorteggiato per fronte, il modulo `giudizio.json` e `controlli.md` con i riferimenti alle foto riservate. Fornisci i riferimenti privati tramite il loro archivio autorizzato. Il comando usa solo collegamenti catalogati e, per le foto, non esegue download. Conserva `chiave.json` e `tempi.json` a parte fino alla consegna del giudizio.

## Giudizio indipendente

Chiedi al revisore di indicare se ciascuna versione è approvabile e di scegliere `A`, `B` o `pari`. Per ogni versione registra i difetti rispetto alle foto di controllo nei campi seguenti.

- `correzioni`, il numero di interventi richiesti. In `note` riporta i punti precisi dell’immagine e le modifiche richieste, con gli errori più gravi per primi. Mantieni i giudizi originali se fai un nuovo giro di correzioni.
- `apertureMancanti` e `apertureErrate`, contate una volta ciascuna sulle parti visibili. Un’apertura errata può avere per esempio forma, dimensione o posizione diversa.
- `scartiPx`, le distanze in pixel fra punti osservati e proiettati su una vista allineata. Fissa prima i punti esclusi dalla posa e la risoluzione di misura. Lascia il campo a `null` se manca una vista allineata o la misura. Ignora nelle preferenze piccole differenze d’inquadratura e differenze spiegate da data o luce.

Ogni revisore compila una propria copia di `giudizio.json` e indica un nome o identificativo univoco in `revisore`. Usa `null` per ciò che non hai rilevato e `0` solo per una misura effettuata con esito zero.

## Tempi e riepilogo

Compila `tempi.json` in minuti. Il numero di versione è l’ordine degli argomenti del comando `prepara`. Per ogni versione di un fronte assegna il metodo `manuale` o `assistito`. Per le varianti senza una misura di metodo, lascia il campo a `null`.

Le fasi sono ricerca, posa, correzione, materiali, elementi speciali e collaudo. Per ciascuna registra minuti attivi umani, minuti attivi di agente e minuti trascorsi. Il `trascorso` della versione è la durata totale dell’intervento, anche quando due fasi si sovrappongono. Due agenti attivi per dieci minuti contano venti minuti di agente. Per saltare una fase in modo deliberato annota zero minuti. Usa `null` per ciò che non hai rilevato. I minuti di sviluppo degli strumenti si registrano a parte in `strumenti`, anche qui in minuti.

```sh
node --experimental-strip-types scripts/verifica-fronti.mjs riepilogo .cache/prova-01 \
  .cache/giudizio-01.json .cache/giudizio-02.json > .cache/prova-01/risultati.json
```

Il riepilogo riassocia voti e misure alle versioni e ai metodi. Per ciascun totale indica quante misure erano previste e quante sono presenti. Una versione conta come approvata con l’approvazione di tutti i revisori indicati. I conteggi dei difetti sommano i giudizi ricevuti. Per confrontare quanti difetti ha visto ciascun revisore usa i dati per fronte. Un voto pari vale per entrambi i metodi come giudizio ricevuto senza preferenza. Il tasso è il numero di fronti approvati per ora attiva, contando il lavoro umano e di agente, e richiede tempi e approvazioni completi. La stima del pareggio divide il costo attivo degli strumenti per il risparmio medio attivo per fronte. Il rapporto fra i tassi e la stima del pareggio richiedono una coppia manuale e assistita su ogni fronte. Usa gli stessi criteri per far partire e fermare i cronometri.

Riporta con i risultati le catture, il numero di fronti misurati, le differenze nella raccolta e il costo delle fasi più lunghe. Valuta il raddoppio insieme al giudizio sulle foto riservate, alla verifica sul posto, alla percorribilità e ai limiti del telefono. Conserva i risultati anche se il raddoppio manca.
