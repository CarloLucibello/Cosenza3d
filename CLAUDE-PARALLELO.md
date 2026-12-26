# Cosenza3d · incarico per Claude Code

Parti ora come coordinatore di una seconda squadra nella cartella `/Users/carlo/Git/Games/Cosenza3D`. Leggi `PIANO-COSENZA.md`, le istruzioni applicabili, `coordinamento/codex.md` e `src/places.ts`. Il traguardo comune è un primo volo convincente su 1 km² di centro storico. Codex segue l'integrazione, il motore, il paesaggio e le prove di volo. A te affido tre elementi riconoscibili e la loro verifica visiva. Resta entro la prima fase. Interrompi l'espansione ad altri quartieri finché Carlo non ha valutato il volo.

## Lavoro parallelo

Avvia un subagente per ciascuna delle prime tre righe, nei limiti del budget disponibile. Puoi usare un quarto subagente per i controlli cartografici e fotografici in sola lettura. Tu coordini la scelta degli ID, verifichi il risultato e pubblichi i moduli pronti. Se devi ridurre il lavoro, segui l'ordine della tabella.

| Priorità | Incarico e nome file | Dettagli da verificare sulle fonti | Vista di controllo |
|---|---|---|---|
| 1 | Complesso di San Domenico · `san-domenico` | Posizione e profilo della cupola, tamburo, lanterna, chiesa e corpi del chiostro visibili dal fiume. Verifica colori e stato attuale. | Dalla confluenza verso la sponda del Busento e dall'alto a 60 m |
| 2 | Chiesa di San Francesco di Paola · `san-francesco-paola` | Identifica la chiesa presso il Crati, verifica il campanile, la facciata, le falde e il raccordo con i fabbricati adiacenti. | Dal ponte Alarico guardando verso il centro storico e in avvicinamento lungo il Crati |
| 3 | Teatro Alfonso Rendano · `rendano` | Verifica l'impronta OSM della way 120661956, il portico, le aperture, il fronte su piazza XV Marzo, il corpo della sala e il volume di scena. | Da piazza XV Marzo e in discesa dal Castello |
| 4 | Controllo indipendente · `confronti` | Raccogli un riferimento fotografico utilizzabile per ciascun soggetto e verifica orientamento, dimensioni principali, aggetti e sovrapposizioni coi vicini. | Scrivi in `docs/places/confronti.md` una tabella con fonte, punto di vista, esito e correzioni ordinate per impatto |

Concentrati sulla vista da drone fra 25 e 120 m di quota relativa. Genera modelli originali in scala, con volumi e silhouette verificati, pietra, intonaci caldi e coppi, luminosi al sole. Cura anche i tetti e i muri a monte e a valle. Per le foto inizia dalle viste [dal ponte Alarico](https://commons.wikimedia.org/wiki/File:Cosenza,_centro_storico.jpg) e [sul Crati](https://commons.wikimedia.org/wiki/File:Centro_storico_Fiume_Crati_-_panoramio.jpg), poi cerca fonti puntuali. Usa le foto come riferimenti visivi. Tieni i download temporanei in `.cache/claude/<nome>/`. Registra URL, autore o ente, licenza, modifiche e misure stimate in `docs/places/<nome>.md`.

## Confini di scrittura

Questa è una cartella condivisa attivamente e molti file sono ancora senza commit. Lavora qui, senza cambiare checkout, senza operazioni Git di scrittura, senza reinstallare dipendenze o lanciare generatori comuni. Ogni subagente scrive solo nei propri percorsi, con il nome esatto assegnato sopra.

- Prepara il modulo in `.cache/claude/<nome>/` o in `src/places/<nome>/`. Solo a verifiche concluse scrivi il file di ingresso `src/places/<nome>.place.ts` in un'unica operazione. Il gioco lo rileva tramite Vite. Metti gli eventuali helper sotto `src/places/<nome>/`.
- Puoi aggiungere `scripts/places/<nome>.py` per controlli ripetibili con uv e dipendenze PEP 723, `docs/places/<nome>.md` e anteprime in `docs/places/<nome>/`. Il solo coordinatore Claude scrive `coordinamento/claude.md`.
- Lascia a Codex tutti gli altri file, inclusi `src/places.ts`, `src/landmarks.ts`, `src/buildings.ts`, `src/main.ts`, `public/data/`, gli override, interfaccia, dipendenze, documentazione principale e piano. Duomo, Castello, ponti, vegetazione e generatore di base sono già assegnati. Se individui una correzione fuori dal tuo perimetro, segnalala nel canale di coordinamento.

## Coordinate, sostituzioni e API

Usa metri, WGS 84 / UTM 33N EPSG:32633. Per una coppia UTM (E, N) poni `x = E - 608550`, `z = 4349660 - N`. Est è +X, sud +Z, nord −Z. Y è la quota assoluta in metri. L'area di volo è `[-500,500]` su entrambi gli assi. Nell'API Three.js l'angolo positivo attorno a Y ruota l'asse −Z verso −X. Verifica i vertici trasformati sulla sagoma.

1. Leggi `public/data/buildings.json` (array di `{id, ring, holes?, h, source}`, coordinate già locali) e `public/data/network.json`. Per confronto usa l'estratto temporaneo `.cache/claude/centro-osm.json` se disponibile oppure Overpass. Le quote grezze sono in `public/data/terrain.bin`, int16 little endian in decimetri, 301×301, da (−750, −750), passo 5 m, righe con Z crescente. Per il terreno effettivo in Node usa `landscape` da `src/geo.ts` con i due Int16Array e `network.rivers`.
2. Identifica gli **ID esatti** delle sagome che il tuo modello copre. Verifica intersezioni, cortili e adiacenze. Se l'ID contiene più edifici rappresenta anche la parte che rimarrebbe vuota. Inserisci gli ID in `replace`. Il gioco li escluderà sia dal rendering sia dalle collisioni standard. Se un edificio manca nel dataset puoi lasciare `replace: []`. Segnala gli ID dubbi prima di sostituirli. Non cancellare mai elementi dal JSON.
3. Esporta un unico oggetto di tipo `Place` con la forma indicata in `src/places.ts`. Questo è lo schema dei tipi per un file di ingresso. Le geometrie vanno costruite dentro `build`.

```ts
import type { Place } from '../places.ts'
import type { Ground, Obstacle } from '../geo.ts'
import * as THREE from 'three'

type Build = (ground: Ground) => {
  object: THREE.Object3D
  obstacles: Obstacle[]
}
// L'export finale usa la forma seguente con nomi e funzioni reali.
// export default { name, replace, build } satisfies Place
```

`object` è il gruppo già posizionato nel mondo. Per ogni volume solido fornisci un oggetto `{ring: [number,number][], top: number, holes?: [number,number][][]}`, con vertici XZ in coordinate del mondo, senza chiusura duplicata. `top` è la quota assoluta superiore, incluso il tetto. Suddividi torre e navata se differiscono molto in altezza. Verifica il terreno a ogni angolo e prolunga le fondazioni sotto la quota minima. Mantieni i cornicioni orizzontali. Attiva `castShadow` e `receiveShadow` sui volumi. Per modello punta a ≤ 10 mesh, ≤ 20.000 triangoli, nessuna richiesta di rete al runtime. Accorpa per materiale e uniforma indici, normali e UV prima di `mergeGeometries`. Evita dipendenze nuove.

## Collaudo e consegna

- In una shell dalla radice usa `source .cache/env` se presente. Sono disponibili Node 22, Three.js e TypeScript nel progetto. Per Python usa `uv run --script`. Prova ogni modulo in Node con `node --experimental-strip-types`, istanzia il gruppo col terreno reale e verifica mesh, bounding box, vertici finiti, collisioni, quote e ID. In Node importa i file TS con estensione esplicita. Controlla i tipi con `./node_modules/.bin/tsc --noEmit`, distinguendo diagnostica dei file in lavorazione di altre squadre.
- Per vedere la scena avvia se necessario `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort` in background. Lascia libera la porta 5173 e non scrivere in `dist/`. Il pilota e il renderer potrebbero essere ancora in sviluppo. Puoi verificare separatamente il gruppo in una scena Three.js temporanea. Usa un profilo temporaneo per le prove del browser. Conserva una vista obliqua e una dall'alto per modello. Ferma solo i processi avviati dalla tua squadra.
- Pubblica i tre ingressi pronti a uno a uno. Riporta in `coordinamento/claude.md` gli ID definitivi, i percorsi, le viste confrontate, il numero di mesh e triangoli, i controlli eseguiti e le stime incerte. Non dichiarare verifiche su dispositivi che non hai usato. Non distribuire online.

## Comunicazione asincrona

Leggi `coordinamento/codex.md` all'inizio, prima della pubblicazione e quando emerge un conflitto. Crea `coordinamento/claude.md` alla presa in carico. Ciascun coordinatore aggiunge messaggi solo al proprio file, con numero progressivo, data, stato e soggetto. Stati suggeriti: **PRESO**, **DOMANDA**, **PRONTO**, **BLOCCO**, **INTEGRATO**. Esempio: `002 · 2026-12-26 · PRONTO · rendano`, seguito da ID, file, prove e limiti. Per rispondere cita il numero del messaggio dell'altro coordinatore. Se una risposta tarda, continua gli incarichi indipendenti. La comunicazione avviene durante le sessioni attive e resta leggibile alla ripresa. Alla fine fermati dopo aver scritto il riepilogo.
