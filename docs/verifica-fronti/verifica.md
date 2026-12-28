# Verifica geometrica delle aperture

`confronta` in `scripts/isolati/verifica.mjs` confronta i centri delle aperture in due immagini già allineate. Misura nella stessa griglia di pixel per tutte le varianti e fissa la tolleranza prima della prova. Rileva i centri osservati da una fonte indipendente e tieni da parte quelli usati per calibrare l'allineamento.

```js
import { confronta } from './scripts/isolati/verifica.mjs'

const risultato = confronta(
  [{ x: 120, y: 80, tipo: 'W' }, { x: 220, y: 90, esclusa: 'calibrazione' }],
  [{ x: 123, y: 84, tipo: 'B' }, { x: 220, y: 90, esclusa: 'calibrazione' }],
  { tolleranzaPx: 8, zoneInvisibili: [{ xMin: 310, yMin: 100, xMax: 350, yMax: 180 }] },
)
```

Ogni centro ha coordinate finite `x` e `y` nel riferimento comune. `tipo` è facoltativo e usa lo stesso vocabolario in entrambi gli inventari. Per i punti di calibrazione o coperti segna `esclusa: 'calibrazione'` oppure `esclusa: 'coperta'` in ogni inventario in cui compaiono. Delimita il tratto controllabile con `zoneVisibili`, facoltativo, e le parti occultate con `zoneInvisibili`. Ogni zona è un rettangolo con bordi inclusi, applicato a entrambi gli inventari. Un centro è valutabile dentro almeno una zona visibile, oppure su tutto il piano se `zoneVisibili` è omesso, e fuori da ogni zona invisibile.

L'associazione usa una soglia di distanza euclidea `tolleranzaPx`, 8 px per impostazione predefinita, bordi inclusi. Massimizza prima il numero di coppie e poi minimizza la somma delle distanze. A parità risolve in modo deterministico a partire dall'ordine delle coordinate `x`, `y` e dall'indice per i centri coincidenti. Il tipo viene valutato dopo l'associazione.

- `abbinamenti` riporta gli indici originali `osservata` e `prevista`, le differenze previsione meno osservazione `dxPx` e `dyPx`, `scartoPx` e `tipoErrato`. Se manca il tipo di uno dei due punti `tipoErrato` vale `null`.
- `apertureMancanti` conta le osservazioni senza coppia, `apertureSpurie` le previsioni senza coppia e `apertureErrate` le coppie con tipi diversi. `indiciMancanti` e `indiciSpurie` permettono di ritrovare i punti negli inventari originali.
- `scartiPx` elenca le distanze delle coppie nell'ordine degli abbinamenti. `statistichePx` riporta `media`, `rmse` e `massimo`. I `denominatori` riportano le aperture `osservate` e `previste` dopo i filtri, le `abbinate` e i `tipiConfrontabili`.

Nell'esempio il primo punto ha scarto di 5 px e tipo errato. Un inventario misurato e vuoto si indica con `[]`. Usa `null` quando manca un inventario. Senza coppie gli scarti e le statistiche valgono `null`. Il conteggio per tipo vale `null` quando manca una coppia con entrambi i tipi.
