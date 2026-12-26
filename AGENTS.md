# Istruzioni per lavorare su Cosenza3d

Il gioco è un sito statico in TypeScript, Vite e Three.js con WebGL 2. L'interfaccia e la guida per chi gioca sono in italiano. Aggiorna il README quando cambiano l'avvio, i comandi o l'area esplorabile. [README](README.md) · [Piano di lavoro](PIANO-COSENZA.md)

## Avvio e collaudo

Usa Node.js 22.13 o successivo. Dalla radice del progetto, installa le dipendenze con `npm ci` e avvia il gioco con `npm run dev`. I dati in `public/data/` sono già pronti per l'uso.

| Comando | Uso |
|---|---|
| `npm run check:world` | Controlla geometrie, collisioni e pilotaggio in Node. |
| `npm run build` | Controlla i tipi e genera il sito statico in `dist/`. |
| `npm run preview` | Serve via HTTP il contenuto di `dist/`. |
| `npm test` | Esegue i controlli del mondo, la build e il collaudo desktop e touch emulato con Playwright. Serve Chrome installato, oppure `CHROME_PATH` con il percorso di un eseguibile Chromium. |

Dopo una build puoi ripetere il collaudo nel browser con `npm run check:flight`. Aggiungi `-- --benchmark` per la misura di 90 secondi o `-- --soak` per quella di 10 minuti. Con `--corso` la misura segue Corso Mazzini. I risultati e le catture finiscono in `.cache/flight/`. [Rapporto di volo](docs/prova-di-volo.md)

Per catturare viste scelte dopo una build usa `node scripts/views.mjs <cartella> "nome=x,y,z,azimut,inclinazione"` oppure `"nome=secondi"` per un punto del volo guidato. Per il volo lungo il Corso usa `"nome=corso:secondi"`. Senza viste cattura tutto il percorso del centro storico.

Per un confronto visivo, apri il gioco con `?tour&hud=0` per seguire il percorso senza interfaccia o con `?t=39&hud=0` per partire da un'inquadratura precisa. Aggiungi `&corso` per usare il volo lungo Corso Mazzini. Per modifiche a comandi o interfaccia, controlla il volo sia con mouse e tastiera sia con i comandi touch, incluso il passaggio da verticale a orizzontale.

## Scena, coordinate e collisioni

- `src/main.ts` assembla la scena e carica i dati tramite `import.meta.env.BASE_URL`. `src/flight.ts` gestisce pilotaggio e traiettoria guidata. I comandi, l'interfaccia e la mappa sono in `src/input.ts`, `src/hud.ts` e `src/map.ts`.
- Il terreno vicino e gli edifici centrali sono raggruppati in settori da 250 m. Il centro storico e Corso Mazzini sono caricati all’avvio, la zona ovest alla prima apertura dalla mappa o con `?luogo=citta-2000`.
- Le coordinate locali sono in metri a partire da WGS 84 / UTM 33N (EPSG:32633). Usa `x = E - 608550`, `z = 4349660 - N` e Y per la quota assoluta. Est è +X, sud +Z. I limiti sono in `src/areas.ts`. L'area centrale è l'unione di due rettangoli (`parts`): il centro storico, da −500 a +500 m su X e Z, e Corso Mazzini, con X da −750 a 0 e Z da −1500 a −450. Gli script Python ne ripetono i valori. A ovest X va da −3120 a −840 e Z da −2760 a −1620. Usa il terreno campionato da `landscape` o `westGround` in `src/geo.ts` per posizionare i modelli.
- Per ogni nuovo luogo, esporta un oggetto `Place` come export di default da `src/places/<nome>.place.ts`. Vite carica questi file tramite `src/places.ts`. In `replace` usa gli ID EUBUCCO delle sagome che il modello sostituisce in `public/data/buildings.json`. Per la zona ovest usa `src/places/ovest/<nome>.place.ts`, caricato da `src/west.ts`, e le sagome di `public/data/ovest.json`. L'ID senza suffisso vale per tutte le sue parti (`:1`, `:2`…). Per geometrie e materiali comuni usa `src/places/kit.ts`. La sostituzione vale per i modelli generici e per le loro collisioni.
- I palazzi di Corso Mazzini sono descritti come dati in `src/corso/`: contorno, piani, colori e una lettera per ogni campata, contata sulle foto. `src/corso/types.ts` spiega il formato, `src/corso/palazzo.ts` genera facciate, tetti e collisioni.
- Mantieni geometrie visibili e collisioni allineate. Un `Obstacle` usa un contorno `ring` ed eventuali `holes` sul piano XZ. `top` è la quota assoluta superiore del volume, incluso il tetto. Verifica ingombri, quote e cortili sulle viste di gioco. [Monumenti](docs/monumenti.md) · [Ponti](docs/ponti.md) · [Confronti fotografici](docs/places/confronti.md)

## Dati geografici

Quando serve rigenerare i dati, usa uv dalla radice. Consulta le istruzioni per TINITALY e scarica il parquet EUBUCCO della Calabria prima di eseguire gli script nell'ordine indicato. [Rilievo](docs/rilievo.md) · [Edifici](docs/edifici.md)

```sh
uv run --script scripts/terrain.py
uv run --script scripts/buildings.py
uv run --script scripts/streets.py
```

Per rigenerare solo la zona ovest con le stesse sorgenti usa `uv run --script scripts/ovest.py`. [Rilievo e foto della zona ovest](docs/places/via-stadi.md)

Gli script aggiornano i file in `public/data/`. Le interrogazioni OpenStreetMap possono restituire dati diversi dall'estratto incluso. Conserva le correzioni EUBUCCO in `scripts/building_overrides.json` e i download temporanei in `.cache/`. Documenta fonti, licenze e modifiche ai dati. [Attribuzioni](public/data/README.txt)

## Pull request

Se la modifica si vede nel gioco, la descrizione iniziale della PR deve contenere immagini che la spiegano, per esempio la stessa inquadratura prima e dopo. Catturale con `scripts/views.mjs`, salvale in `docs/volo/` e inseriscile con l'indirizzo completo `https://github.com/CarloLucibello/Cosenza3d/blob/<commit>/docs/volo/<file>?raw=true`: nelle descrizioni i percorsi relativi non funzionano. Aggiornale se la PR cambia aspetto. Ometti le immagini quando non c'è nulla da mostrare.
