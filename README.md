# Cosenza3d

Pilota un drone nel centro storico di Cosenza. Il volo guidato di 90 secondi parte dalla confluenza del Crati e del Busento, passa davanti al Duomo e sale al Castello normanno-svevo. L'ultima virata guarda verso la città moderna. Riprendi i comandi in qualsiasi punto del percorso.

![Partenza dalla confluenza del Crati e del Busento](docs/volo/partenza.jpg)

## Avvio

Servono Node.js 22.13 o successivo, npm e un browser con WebGL 2. Le mappe e i dati altimetrici sono già nel repository.

```sh
npm ci
npm run dev
```

Apri l'indirizzo locale stampato da Vite. Per produrre la versione statica usa `npm run build` e servi la cartella `dist/` via HTTP. Puoi controllarla in locale con `npm run preview`.

## Sul telefono

**Si gioca solo in orizzontale.** Se ruoti il telefono in verticale, il volo si ferma e i comandi si disattivano. Tornando in orizzontale riparti dallo stesso punto.

- La leva sinistra sposta il drone. Quella destra regola quota e rotazione.
- Trascina un dito sul paesaggio per inclinare lo sguardo. Rilascia le leve per fermarti in aria.
- Tocca la mappa per scegliere una delle sette partenze, comprese San Domenico, San Francesco di Paola e il Teatro Rendano.
- Da **Pausa → Prova prestazioni** puoi misurare la fluidità del volo guidato sul dispositivo. Il risultato resta sullo schermo.

Per provare la build dal telefono sulla stessa rete Wi-Fi privata, esegui `npm run build` e poi `npm run preview -- --host 0.0.0.0`. Apri l'indirizzo di rete indicato da Vite. Il server di anteprima sarà raggiungibile dagli altri dispositivi della rete finché non lo chiudi con Ctrl+C.

## Da computer

| Comando | Azione |
|---|---|
| W / S, A / D | Avanti e indietro, spostamento laterale |
| E / Q | Sali e scendi |
| Mouse trascinato o frecce | Gira e inclina la visuale |
| Rotella | Inclina la visuale |
| Maiusc | Accelera |
| G / R | Avvia o interrompi la guida, torna alla partenza |
| M / L | Apri la mappa, attiva o disattiva le etichette |
| P / Esc | Pausa e ripresa |
| F / ? | Schermo intero dove disponibile, comandi |

## Area della prova

Il perimetro di volo è un quadrato di 1 km di lato. Il rilievo circostante si estende per 12 km. I dati sono locali e i modelli 3D vengono costruiti nel browser. Il terreno vicino e gli edifici centrali sono divisi in settori da 250 m. Il gioco carica l'intero riquadro di prova all'avvio.

Per valutare il panorama senza suggerimenti, aggiungi `?tour&hud=0` all'indirizzo. Per richiamare una vista usa ad esempio `?t=39&hud=0`. Le immagini di [Piazza Duomo](docs/volo/piazza.jpg) e della [corte del Castello](docs/volo/corte.jpg) sono catture del gioco.

Le altezze sono stimate. Le facciate ordinarie, gli argini, le chiome e molti dettagli delle coperture sono procedurali. Le collisioni considerano terreno, acqua, edifici e ponti. Alberi e piccoli arredi restano attraversabili.

## Sviluppo e prove

```sh
npm run check:world
npm test
npm run check:flight -- --benchmark
npm run check:flight -- --soak
```

`npm test` controlla geometrie e pilotaggio, costruisce il gioco e lo avvia in Chrome locale tramite Playwright. Le due misure successive riusano l'ultima build. Le catture e i dati finiscono in `.cache/flight/`. Consulta il [rapporto di volo](docs/prova-di-volo.md) per ripetere il confronto.

## Dati e modelli

- [Fonti, licenze e attribuzioni](public/data/README.txt) · [Rilievo TINITALY](docs/rilievo.md) · [Edifici EUBUCCO](docs/edifici.md)
- [Duomo, Castello e confluenza](docs/monumenti.md) · [Ponti](docs/ponti.md) · [Confronti fotografici dei tre complessi](docs/places/confronti.md)
- [Piano di lavoro](PIANO-COSENZA.md) · [Incarichi paralleli](CLAUDE-PARALLELO.md)

Per rigenerare i dati con uv, segui prima la preparazione del rilievo e il download del parquet della Calabria descritti nelle rispettive schede. Esegui nell'ordine `uv run scripts/terrain.py`, `uv run scripts/buildings.py`, `uv run scripts/streets.py`. Le interrogazioni OpenStreetMap possono restituire aggiornamenti rispetto all'estratto incluso.
