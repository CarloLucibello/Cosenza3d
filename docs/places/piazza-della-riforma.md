# Piazza della Riforma

Rilievo per la modellazione · 28 dicembre 2026. La piazza è attorno a `(−620, −317)` in coordinate locali. Le sagome vengono da `buildings` in [collegamento.json](../../public/data/collegamento.json). Per orientarsi, l’est è +X e il sud è +Z. [Catalogo fotografico](../riferimenti/indice.md#quartieri-centro_riforma) · [Ortofoto del 10 ottobre 2025, settore F6](../riferimenti/atlante/README.md#f6)

## Foto

| Riferimento | Pubblicazione | Cosa si vede |
| --- | --- | --- |
| [`qc-286057`](https://quicosenza.it/news/wp-content/uploads/2026/03/Piazza-Riforma-Cosenza.jpg) | 7 marzo 2026 | Fronte basso del lato est con tetto a coppi. Sopra la tenda si leggono cinque porte-finestre con balconcini e un tratto coperto in parte dal cartello. |
| [`qc-282778`](https://quicosenza.it/news/wp-content/uploads/2026/02/piazza-riforma-cosenza-ecologia-oggi.jpg), [`riforma-aiuole`](https://quicosenza.it/news/wp-content/uploads/2025/11/piazza-riforma-cosenza-1.jpg) | 3 febbraio 2026, 26 novembre 2025 | Cordolo a doppia curva, due gradoni bassi, albero e lato cieco del chiosco. La chioma copre gran parte del fronte retrostante. |
| [`riforma-chiosco`](https://quicosenza.it/news/wp-content/uploads/2025/11/piazza-riforma-cosenza.jpg) | 10 novembre 2025 | Serrande sotto la copertura curva, terrazza con parapetto intorno all’albero, isole stradali e fasce di pavimento beige, grigie e terracotta. |
| [`qc-95968`](https://quicosenza.it/news/wp-content/uploads/2022/12/Piazza-Riforma-666x400-1.jpg), [`qc-85021`](https://quicosenza.it/news/wp-content/uploads/2022/12/Piazza-riforma1.jpg) | 19 luglio 2018, 20 ottobre 2017 | Assetto precedente del fronte basso e vista del pavimento in cantiere. Servono per leggere le parti sopravvissute alla sistemazione. |

## Sagome e quote

Le gronde qui sotto sono quote assolute in metri, ricavate dai piani di copertura LiDAR lungo il fronte indicato. I suffissi identificano parti di una stessa sagoma EUBUCCO. [Rilievo](../rilievo.md)

| Affaccio | Sagome e ingombro | Gronde e riscontro fotografico |
| --- | --- | --- |
| Chiosco | `4e692a3536dd4046-0:1` e `:2` · X −639,5…−626,3, Z −319,7…−300,9 | Il piano di `:1` è a 245,68 m. La quota di `:2` sale a 251,13 m, probabilmente per la chioma. Le foto mostrano un piano di serrande sotto un’unica terrazza. |
| Fronte est basso | `321255fabaa546f5-0:7` e `:10` · bordo ovest a X −583,3…−583,5, Z −330,9…−300,2 | Gronde a circa 248,5–248,9 m. La foto mostra due livelli dove il profilo generico ne assegna tre. La tenda copre il piano strada. |
| Corpi alti dietro il fronte est | `321255fabaa546f5-0:4` e `:5` · insieme X −575,9…−544,3, Z −341,5…−319,6 | Gronde verso ovest a circa 257–261 m. Nella vista da terra si leggono soprattutto fianchi ciechi. |
| Fila sud a est dell’incrocio | `af5804e473d043e9-0:21`, `:20`, `:19`, `:18`, `:17`, da ovest a est · fronte nord fra X −620,7 e −564,1 | Gronde a circa 259,5–261,8, 262,0, 259,9, 251,2 e 251,2 m. Si vedono balconcini, persiane e negozi a piano terra. Il conto delle campate resta parziale. |
| Margine nord-ovest | `f14da4218b794e1e-0:6` · fronte obliquo fra `(−665,8, −326,1)` e `(−622,1, −339,0)` | Gronde da circa 256 a 253 m lungo il bordo verso la piazza. La vista alta aiuta a leggere l’incrocio. Serve una foto frontale recente per attribuire le aperture ai corpi. |
| Margine sud-ovest | `0f53baa9f9cc4673-0` · fronte nord fra X −671,7 e −633,0 | Gronda a circa 256 m. Si distingue la copertura dall’ortofoto. Piani e campate da verificare da terra. |
| Margine ovest | `9d94e823c9274e4c-0:1` e `:2` · X −700…−679, Z −331…−317 | Gronde verso est a circa 258–260 m. Le foto disponibili sono orientate più avanti lungo la piazza. |

Nel fronte est sono leggibili cinque campate. Le foto della fila a sud mostrano porzioni di più fronti con sovrapposizioni e chiome davanti. Il conteggio preliminare di circa 9 fronti leggibili su 12 resta da verificare con una ripresa continua del perimetro. [Stima iniziale in via Isonzo](via-isonzo.md#perché-questa-strada)

## Pose di confronto

Entrambe le stazioni sono stime. Gli scarti sono misurati sui punti usati per l’allineamento. La prima stazione cade a nord del chiosco, come nella foto. Per la seconda, i due estremi della terrazza usano il piano a 245,68 m della parte `:1`; le quote al piede vengono dal DTM.

| Coppia | Posizione X, Y, Z in m | Azimut, inclinazione, rollio | FOV verticale e immagine | Controlli |
| --- | --- | --- | --- | --- |
| `riforma-fronte` | −633,43, 244,26, −323,61 | 111,95°, −7,40°, 0,72° | 49,58° · 970 × 606 | Piede e gronda alle estremità del fronte est. Scarti di 3–11 px. |
| `riforma-chiosco-alto` | −657,64, 254,43, −299,21 | 53,39°, −13,47°, 0,54° | 48,15° · 970 × 600 | Quota al piede e al parapetto presso i bordi nord e sud-est del chiosco. Scarti di 4–11 px. |

Per ripetere le viste dopo una build usa `npm run confronti -- riforma-fronte riforma-chiosco-alto`. La vista alta mette in evidenza il salto di quota del chiosco nel gioco. La vista a terra mostra i tre piani generati e l’estensione della piazza ancora da pavimentare. [Manifesto dei confronti](../riferimenti/confronti/issue-61.json)

## Scatti mancanti

1. Il fronte est da entrambi gli angoli, a livello strada sotto la tenda, per contare portoni, vetrine e campate e verificare la quota di gronda.
2. La fila sud da ovest a est, una sequenza continua che includa gli spigoli fra le parti `:21` e `:17`, i piani terra e gli aggetti dei balconi.
3. I fronti nord-ovest, ovest e sud-ovest dalla piazza, in fotogrammi sovrapposti con entrambe le estremità di ogni fronte.
4. Le serrande e il retro del chiosco, il parapetto e il raccordo con il tronco. Una misura a terra della larghezza di una serranda o dell’altezza del parapetto darebbe la scala.
5. Una ripresa in quota dell’intero disegno delle fasce e un dettaglio con scala dei giunti e dei cordoli.
