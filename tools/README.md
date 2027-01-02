# Strumenti per città 3D

Due librerie indipendenti dai dati di una città. La prima proietta coordinate e fotografie, la seconda ricostruisce i tetti. Ogni città fornisce il proprio riferimento geografico, le sagome, il terreno e le osservazioni.

## Provarle e preparare i pacchetti

Esegui questi comandi nella cartella che contiene questo documento. Servono Node.js 22.13 o successivo e, per i tetti, uv con Python 3.11 o successivo.

```sh
uv run --script pacchetti.py
```

Il comando costruisce i due archivi, li installa in una cartella temporanea e ci esegue i test. Se passano, copia entrambi in `dist/`.

Il pacchetto npm è un archivio `.tgz` installabile con `npm install <archivio>`. Non richiede dipendenze né una build. La wheel si installa con `uv add <wheel>` e richiede NumPy e Shapely. I test usano dati sintetici e punti di riferimento numerici. Non occorrono un catalogo fotografico, un browser o un server.

Puoi anche lavorare su una sola libreria. Per JavaScript usa `npm test` e `npm pack`. Per Python usa `uv run --no-project --with . python test/test_roofs.py` e `uv build --wheel`.

## Dalle coordinate a una fotografia

Ogni origine si esprime in metri UTM. X cresce verso est, Z verso sud e Y è la quota assoluta in metri. Per esempio, un riquadro di Torino può usare il fuso 32 nord.

```js
import { utmNorth } from '@city3d/tools/geo/utm'
import { ottica } from '@city3d/tools/foto/geometria'
import { latoInquadrato } from '@city3d/tools/foto/spigoli'

const grid = utmNorth({ epsg: 32632, east: 396275, north: 4991360 })
const p = grid.localAt(45.06810079990, 7.68238649963)
const gps = grid.gpsAt(p.x, p.z)

const ground = (x, z) => 230
const casa = { id: 'A', h: 12, ring: [[-6, -8], [6, -8], [6, 0], [-6, 0]] }
const camera = { pose: [0, 236, 20, 0, 0], fov: 50 }
const size = [1200, 800]
const pixel = ottica(camera, size).pixel([0, 236, 0]) // [600, 400]
const lato = latoInquadrato([casa], camera, size, ground)
console.log(gps, pixel, lato.muro)
```

- `utmNorth` accetta WGS 84 / UTM nord, da EPSG 32601 a 32660. `localAt(latitudine, longitudine)` restituisce `null` fuori dalla fascia di 6° centrata sul meridiano del fuso o fuori dalle latitudini 0–84°. La città decide il proprio perimetro.
- `pose` contiene X, Y, Z, azimut da nord verso est e inclinazione positiva verso l'alto. Gli angoli, incluso il campo verticale `fov`, sono in gradi. Le dimensioni sono larghezza e altezza in pixel, con origine in alto a sinistra.
- `ring` è il contorno aperto di coppie X, Z. `ground(x, z)` restituisce la quota del terreno. In assenza di falde, `h` è l'altezza sopra la quota media ai vertici. `party` può indicare gli indici dei lati in comune con altre case.
- `foto/posa-punti` espone `calcola({ foto, muri, punti, suolo })` per ricavare le camere da punti segnati a mano. `foto/posa-spigoli` espone `cerca` per confrontare i segmenti estratti da una foto con gli spigoli visibili. I test `test/posa-punti.test.mjs` e `test/posa-spigoli.test.mjs` costruiscono due esempi completi.

## Dalle quote alle falde

```python
import numpy as np
from shapely import box
from city3d_tools import roofs

def sample(x, z):
    height = 17 - .3 * abs(x - 108)
    return 230 + height, height

for part, planes, error, above in roofs.houses(box(100, 50, 116, 62), sample):
    x0, z0 = part.exterior.coords[0]
    roof = [[a, b, a*x0 + b*z0 + c] for a, b, c in planes.tolist()]
    print(roof, error, above)
```

`sample` riceve due array NumPy e restituisce quota della superficie e altezza sul terreno. Usa `NaN` dove manca il rilievo. Con meno di otto campioni validi `houses` restituisce una lista vuota. La città sceglie come trattare le lacune e quali parti basse scartare.

Per ogni parte, la quota è il minimo dei piani `a*x + b*z + c`. I coefficienti restituiti da Python usano l'origine della città. Il campo `roof` letto da `foto/spigoli` usa il primo vertice di `ring` come origine. L'esempio converte i piani assumendo che il contorno inizi in `(x0, z0)`. `error` misura lo scarto dalle quote e `above` è l'altezza mediana sul terreno, entrambi in metri.

Per favorire più suddivisioni riduci `cut_cost` dal valore predefinito di 50. Con `pairs=True` si provano anche due tagli paralleli per isolare un corpo basso fra due più alti. Le opzioni valgono per la singola chiamata.
