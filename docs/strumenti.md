# Strumenti comuni e dati della città

[`tools/`](../tools/README.md) contiene i sorgenti, la licenza, i test e i manifesti dei due pacchetti. Si può copiare da sola. I comandi per preparare Cosenza e per avviare il gioco rimangono gli stessi.

| Operazione | Strumenti comuni | Responsabilità di Cosenza3d |
|---|---|---|
| Coordinate | `@city3d/tools/geo/utm` converte fra GPS e metri locali | [Origine e fuso](../dati/coordinate.json), [perimetro](../src/areas.ts) e [posizioni nel gioco](../src/coordinate.ts) |
| Fotografie | `@city3d/tools/foto/*` proietta i muri, calcola la visibilità e stima le camere | [Caricamento delle sagome e del terreno](../scripts/facciate/citta.mjs), catalogo, estrazione dei segmenti, Regia e decisioni sulle foto |
| Tetti | `city3d_tools.roofs` divide una sagoma e stima le falde da quote campionate | [Lettura del LiDAR](../scripts/lidar.py), [correzioni, parti da tenere e ripiego quando mancano le quote](../scripts/buildings.py) |

Il pacchetto JavaScript si usa anche senza installare le dipendenze del gioco. Il [manifesto di Cosenza](../package.json) risolve `#city3d/*` nella cartella locale, così il [controllo automatico delle foto](../.github/workflows/decidi.yml) può continuare a partire senza `npm ci`. La Regia serve al browser il modulo di geometria attraverso l'indirizzo che già usa. Le [impronte dei calcoli](../scripts/strumenti.mjs) leggono i sorgenti risolti da Node, compresi quelli del pacchetto.

Gli script Python che ricostruiscono edifici dichiarano `city3d-tools` nei metadati in testa al file. Con `uv run --script` la dipendenza proviene da `../tools`, relativa allo script. [`scripts/coordinate.py`](../scripts/coordinate.py) legge la stessa origine del gioco. Le proiezioni native delle fonti, i limiti degli estratti, i riquadri, le correzioni e le date dei rilievi restano locali.

## Controlli dalla radice di Cosenza3d

```sh
uv run --script tools/pacchetti.py
uv run --script scripts/test_volumi.py
uv run --script scripts/test_profili.py
uv run --script scripts/test_catasto.py
npm test
```

Il primo comando scrive in `tools/dist/` i due archivi collaudati con un'installazione isolata. I successivi verificano come li usa Cosenza. Il job [`pacchetti`](../.github/workflows/controlli.yml) esegue i quattro comandi uv a ogni PR sottoposta ai controlli, senza scaricare rilievi. `npm test` comprende i test JavaScript, la build, le pagine e il volo. Per provare le sole librerie in un altro progetto segui gli [esempi di installazione e uso](../tools/README.md).

## Passaggio a repository distinti

1. Alla separazione, esportare la storia della cartella con `git subtree split --prefix=tools` e usare quel commit come radice del repository comune. Costruire e provare i due pacchetti in quel repository.
2. Fissare una versione per ogni città. Una nuova città può importare direttamente `@city3d/tools` dai sottopercorsi documentati e `city3d_tools` da Python. Cosenza può mantenere gli import esistenti cambiando la destinazione di `#city3d/*` in `@city3d/tools/*` e registrando la dipendenza in `package.json` e nel lockfile. Per gli script uv sostituire la sorgente locale con la distribuzione versionata o una revisione Git precisa.
3. Prima di togliere la copia locale, installare la dipendenza anche nel workflow delle decisioni. Spostare i test interni delle librerie nel repository comune e togliere il percorso `tools/test/*.test.mjs` dal comando `check:world`. Conservare in ogni città le prove sui dati reali.

Una città nuova richiede anche dati, adattatori e definizioni di scena propri. Il compilatore dei blocchi, la generazione dei quartieri e il volo dipendono ancora dalla struttura di Cosenza. Il primo controllo per una nuova città è verificare un solo riquadro, dalla lettura delle fonti alle quote dei tetti e alle proiezioni fotografiche.
