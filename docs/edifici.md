# Edifici del centro storico

## Geometrie ed eccezioni

[Il dataset EUBUCCO v0.2](https://docs.eubucco.com/latest/license/) fornisce sagome e altezze stimate. Lo script `scripts/buildings.py` legge il parquet della Calabria, seleziona il comune `IT078045` e passa da EPSG:3035 a EPSG:32633. Per ogni vertice calcola le coordinate locali in metri `[E − 608550, 4349660 − N]`. I fabbricati che attraversano il bordo del chilometro quadrato restano interi.

Le correzioni persistenti in `scripts/building_overrides.json` sono indicizzate per ID EUBUCCO.

| Campo | Effetto |
|---|---|
| `exclude` | Lascia spazio al Duomo, al Castello e agli annessi. |
| `h` | Imposta un'altezza in metri. In `source` restano stima iniziale e provenienza. |
| `steps` | Suddivide la sagoma in corpi che seguono il pendio. Il suffisso numerico dopo l'ID distingue le parti. |

Per i 17 isolati selezionati, la direzione di massima salita approssima i campioni del DEM sul contorno con un piano ai minimi quadrati. I tagli sono perpendicolari alla salita. La procedura cerca di evitare frammenti inferiori a 12 m² e verifica che la somma delle aree corrisponda alla superficie originale. Il numero di parti varia con la forma e il dislivello residuo. I confini interni sono una scelta grafica.

Il complesso `5dc582b09d6e4532-0`, alle spalle del Rendano, copre circa 35 m di dislivello. Ora è suddiviso in nove parti alte indicativamente 10,5 m. L'edificio `25dc88463fea4fdc-0`, a sud di San Domenico, è stato abbassato a 11,5 m per lasciare visibile la navata. Le due correzioni derivano dai [confronti visivi](places/confronti.md).

`buildings.json` contiene 457 componenti dopo le correzioni. All'avvio `addPlaces` sostituisce dieci di queste componenti con i modelli dedicati e le loro collisioni. `context.json` conserva 5.859 componenti comunali esterne al quadrato, semplificate con tolleranza 1 m. La scena visualizza quelle con centro approssimativo entro 3,2 km e altezza sufficiente.

## Coperture e facciate

Le piante rettangolari hanno un colmo lungo il lato maggiore. Per gli edifici irregolari il generatore triangola l'impronta con i cortili e alza i punti medi dei soli lati condivisi fra due triangoli. L'altezza dipende dalla distanza dal contorno. Restano fissi i bordi esterni e i bordi dei cortili. I comignoli e le antenne poggiano sui colmi. Le falde abbastanza ampie possono avere un lucernario rettangolare.

Ogni settore da 250 m raggruppa facciate, tetti e dettagli usando tre materiali condivisi. `buildingTop` stima per eccesso la quota della copertura e dei piccoli elementi per le collisioni. `npm run check:world` controlla la superficie dei tetti in proiezione orizzontale, i cortili e il margine del percorso.

## Rigenerazione

Prepara prima [il terreno](rilievo.md). Il file regionale resta nella cache locale.

```sh
mkdir -p .cache/edifici
curl -fL 'https://s3.eubucco.com/eubucco/v0.2/buildings/parquet/nuts_id=ITF6/ITF6.parquet' \
  -o .cache/edifici/ITF6.parquet
uv run scripts/buildings.py
```

Per le attribuzioni e i termini dei dati derivati vedi [l'avviso incluso nel gioco](../public/data/README.txt).
