# Rilievo del terreno

## Fonte e licenza

Il modello usa **TINITALY 1.1**, DEM nazionale a celle di 10 m pubblicato dall'Istituto Nazionale di Geofisica e Vulcanologia (INGV). I tile ZIP elencati dal portale non coprono Cosenza; i dati per questo ritaglio sono stati ottenuti dalla coverage DEM del servizio WCS ufficiale, `TINItaly_1_1__tinitaly_dem`.

- Portale e download: <https://tinitaly.pi.ingv.it/Download_Area1_1.html>
- WCS: <http://tinitaly.pi.ingv.it/TINItaly_1_1/wcs>
- Versione 1.1, DOI: <https://doi.org/10.13127/tinitaly/1.1>
- Licenza: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)

Attribuzione richiesta da INGV:

> Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023). TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1). Istituto Nazionale di Geofisica e Vulcanologia (INGV). https://doi.org/10.13127/tinitaly/1.1

Il ritaglio è stato riproiettato da EPSG:32632 a **WGS 84 / UTM zona 33N (EPSG:32633)**, ricampionato bilinearmente e quantizzato a decimetri. La griglia da 5 m è un'interpolazione del DEM originale a 10 m, non un rilievo con risoluzione misurata di 5 m. TINITALY segnala che l'accuratezza non è garantita; argini, muri di sostegno, rampe e dettagli di attraversamenti richiedono correzioni dedicate.

## File e convenzioni

I file `.bin` contengono quote assolute in decimetri come interi con segno a 16 bit little endian. Le righe sono ordinate da nord a sud e le colonne da ovest a est. L’origine locale `(x,z) = (0,0)` corrisponde a `(E,N) = (608550,4349660)` in EPSG:32633. Per una cella, `E = 608550 + x` e `N = 4349660 - z`. La griglia di dettaglio centrale copre X da −990 a 750 m e Z da −1740 a 750 m. La griglia di collegamento va da X −3420 a 750 m e da Z −3120 a 750 m.

| File | Campioni | Passo | Dimensione | Min–max sull'intero file |
|---|---:|---:|---:|---:|
| `public/data/terrain.bin` | 349 × 499 | 5 m | 348 302 byte | 212,09–385,37 m |
| `public/data/valley.bin` | 401 × 401 | 30 m | 321 602 byte | 177,29–1047,65 m |
| `public/data/collegamento.bin` | 835 × 775 | 5 m | 1 294 250 byte | 197,44–436,54 m |

Sul quadrato centrale di 1 km² (`x,z = -500…500 m`) il DEM dà **223,46–360,48 m**, coerente con il controllo preliminare 224–360 m del piano. Le griglie non contengono celle NoData.

## Rigenerazione

Da root del progetto, con `uv` installato e accesso al WCS INGV:

```sh
UV_NATIVE_TLS=true UV_CACHE_DIR="$PWD/.cache/uv" uv run --script scripts/terrain.py
```

Lo script scarica il ritaglio sorgente in `.cache/rilievo/tinitaly_1_1_cosenza_32632.tif` e scrive `terrain.bin` e `valley.bin`. Usa `uv run --script scripts/collegamento.py` per rigenerare il rilievo di collegamento e i dati con le sagome e le strade della fascia intermedia. Le dipendenze Python sono dichiarate nei blocchi PEP 723 degli script.

Per controllare formato, dimensioni e quote dopo la generazione:

```sh
UV_NATIVE_TLS=true UV_CACHE_DIR="$PWD/.cache/uv" uv run --with numpy -- python - <<'PY'
import numpy as np
for path, shape in [("public/data/terrain.bin", (499, 349)), ("public/data/valley.bin", (401, 401)),
                    ("public/data/collegamento.bin", (775, 835))]:
    a = np.fromfile(path, dtype="<i2").reshape(shape) / 10
    print(path, a.shape, float(a.min()), float(a.max()))
PY
```

Il ritaglio usa il servizio pubblico TINITALY 1.1; per redistribuire o pubblicare i dati, mantenere questa attribuzione e la licenza CC BY 4.0.
