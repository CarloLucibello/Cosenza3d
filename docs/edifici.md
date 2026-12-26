# Edifici

## Fonte e licenza

Le sagome e gli attributi provengono da **EUBUCCO v0.2**, partizione Calabria
`ITF6.parquet`, filtrata sul comune EUBUCCO `IT078045` (Cosenza). Il file
originale è conservato localmente in `.cache/edifici/ITF6.parquet` e non viene
incluso nei dati pubblicati. EUBUCCO distribuisce la banca dati con licenza
**Open Database License (ODbL) 1.0**. La redistribuzione di estratti o di una
banca dati derivata deve mantenere attribuzione e avviso ODbL; la condivisione
pubblica di una banca dati derivata può comportare l'obbligo di condividerla
con la stessa licenza. Prima della distribuzione del gioco, includere nel
riquadro crediti l'attribuzione a EUBUCCO e il collegamento alla licenza.

Attribuzione suggerita: “Edifici: EUBUCCO v0.2, © EUBUCCO contributors,
ODbL 1.0; sagome ritagliate e trasformate per Cosenza in volo.”

## Trasformazioni

- Il parquet dichiara geometrie in ETRS89-extended / LAEA Europe (EPSG:3035).
- Lo script trasforma a WGS 84 / UTM zona 33N (EPSG:32633), in metri.
- `buildings.json` contiene le sagome che intersecano il quadrato
  `[608050, 609050] × [4349160, 4350160]`. Le sagome che attraversano il bordo
  restano intere; un'origine che genera più parti riceve ID con suffisso
  numerico. Le coordinate sono locali `[x, z]`, con `x=E−608550` e
  `z=4349660−N`.
- Ogni edificio mantiene l'altezza EUBUCCO e il suo campo `height_source`.
  Se l'altezza manca, usa `floors × 3 m` o 6 m, indicando il fallback in
  `source`. `h` è in metri.
- `context.json` contiene i poligoni comunali che non intersecano il riquadro,
  semplificati con tolleranza 1 m e coordinate arrotondate a metri interi.
  Ogni elemento è `[ring, h]` in coordinate locali `[x, z]`.
- `scripts/building_overrides.json` contiene correzioni manuali per ID EUBUCCO.
  Le chiavi accettano `{"h": valore}` o `{"exclude": true}`; lo script le
  applica a ogni rigenerazione. Le sagome sovrapposte alle impronte curate del
  Duomo e del Castello sono escluse per lasciare spazio ai modelli dei
  monumenti; il file conserva i cinque ID interessati.

Le altezze EUBUCCO sono prevalentemente stimate: la provenienza è mantenuta
per edificio per distinguere stime e valori derivati da OpenStreetMap.

## Rigenerazione

Con `uv` installato e accesso alla rete per la prima risoluzione delle
dipendenze:

```sh
mkdir -p .cache/edifici .cache/uv
curl -L 'https://s3.eubucco.com/eubucco/v0.2/buildings/parquet/nuts_id=ITF6/ITF6.parquet' \
  -o .cache/edifici/ITF6.parquet
UV_CACHE_DIR="$PWD/.cache/uv" uv run --script scripts/buildings.py
```

Lo script usa DuckDB per leggere il parquet, Shapely per ritagliare e
semplificare e pyproj per la trasformazione di coordinate. Le dipendenze sono
dichiarate nel blocco PEP 723 in testa a `scripts/buildings.py`.
