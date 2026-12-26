# Edifici

## Geometrie ed eccezioni

[Il dataset EUBUCCO v0.2](https://docs.eubucco.com/latest/license/) fornisce sagome e altezze stimate. Lo script `scripts/buildings.py` legge il parquet della Calabria, seleziona il comune `IT078045` e passa da EPSG:3035 a EPSG:32633. Per ogni vertice calcola le coordinate locali in metri `[E − 608550, 4349660 − N]`. I fabbricati che attraversano il bordo dell'area di volo restano interi.

Le correzioni persistenti in `scripts/building_overrides.json` sono indicizzate per ID EUBUCCO.

| Campo | Effetto |
|---|---|
| `exclude` | Lascia spazio al Duomo, al Castello e agli annessi. |
| `h` | Imposta un'altezza in metri. In `source` restano stima iniziale e provenienza. |
| `flat` | Copre la sagoma con una terrazza. |
| `single` | Tratta la sagoma come un solo grande edificio, con la stessa linea di gronda e gli stessi colori. |

## Dalle sagome alle case

EUBUCCO unisce spesso un intero isolato in una sola sagoma. Lo script la taglia ripetutamente di traverso al lato lungo, finché ogni parte ha la superficie di una casa: circa 130–340 m² nel centro antico, 330–640 m² negli isolati regolari a nord del Busento. La procedura evita parti sotto i 55 m² o troppo strette e controlla che la somma delle aree resti uguale. **I confini fra le case, il numero dei piani e i colori sono verosimili, non rilevati.** Dipendono solo dall'ID, quindi una nuova generazione dà lo stesso risultato.

Nel centro antico le altezze partono dall'80% della stima dell'isolato e variano di un piano. Ogni casa poggia sulla quota media del proprio terreno, così gli isolati scendono a gradini lungo il pendio.

| Campo in `buildings.json` | Significato |
|---|---|
| `id` | ID EUBUCCO, con `:1`, `:2`… per le parti. In `replace` di un luogo l'ID senza suffisso vale per tutte. |
| `h` | Altezza del colmo sul terreno medio, in metri |
| `party` | Indici dei lati a contatto con un altro edificio. Restano ciechi e senza gronda. |
| `y` | Quota del terreno comune alle parti di un edificio `single` |
| `modern` | Isolato a nord del Busento. Quasi metà ha una terrazza con il vano scale. |

`context.json` conserva 5.415 componenti comunali esterne all'area di volo, semplificate con tolleranza 1 m. La scena visualizza quelle con centro approssimativo entro 3,2 km e altezza sufficiente.

L'edificio `25dc88463fea4fdc-0`, a sud di San Domenico, è abbassato a 11,5 m per lasciare visibile la navata. Il complesso `5dc582b09d6e4532-0`, alle spalle del Rendano, è alto circa 10,5 m. Le due correzioni derivano dai [confronti visivi](places/confronti.md).

## Coperture e facciate

`src/roofs.ts` descrive ogni tetto come il minimo di pochi piani inclinati: due per la capanna, quattro per il padiglione, uno per la falda unica. La pendenza va da circa 15 a 20 gradi. L'impronta viene triangolata, cortili compresi, e tagliata lungo colmi e displuvi. I muri salgono fino alla falda, quindi anche i timpani sono chiusi. Le gronde sporgono 42 cm sui lati liberi.

Le file di finestre si allineano alla gronda e proseguono intorno alla casa, anche se la strada è in pendenza. I balconi compaiono solo davanti alle finestre alte. Alcuni hanno tende da sole. I coppi seguono la pendenza della falda. I colmi in rilievo seguono le intersezioni fra le falde e i lucernari stanno dentro un triangolo del tetto. Le variazioni di colore dei coppi e degli intonaci si calcolano in coordinate del mondo per attenuare la ripetizione delle [texture fotografiche](materiali.md).

Colori, pendenze e densità derivano dal confronto con le foto del centro storico su Wikimedia Commons, fra cui [Cosenza Vecchia](https://commons.wikimedia.org/wiki/File:Cosenza_Vecchia_-_panoramio.jpg) e [Cosenza20231](https://commons.wikimedia.org/wiki/File:Cosenza20231.jpg). Le foto non sono usate come texture.

Ogni settore da 250 m raggruppa facciate, tetti, terrazze e dettagli usando materiali condivisi. I dettagli oltre 680 m (420 su telefono) non vengono disegnati, ma restano nelle ombre. `buildingTop` stima per eccesso la quota di colmo e comignoli per le collisioni. `npm run check:world` controlla la superficie dei tetti in proiezione orizzontale, i cortili, il numero di triangoli e il margine del percorso.

## Rigenerazione

Prepara prima [il terreno](rilievo.md). Il file regionale resta nella cache locale.

```sh
mkdir -p .cache/edifici
curl -fL 'https://s3.eubucco.com/eubucco/v0.2/buildings/parquet/nuts_id=ITF6/ITF6.parquet' \
  -o .cache/edifici/ITF6.parquet
uv run scripts/buildings.py
```

Per le attribuzioni e i termini dei dati derivati vedi [l'avviso incluso nel gioco](../public/data/README.txt).
