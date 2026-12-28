# Piazza della Riforma

Rilievo e modello · 28 dicembre 2026. La piazza è attorno a `(−620, −317)` in coordinate locali. Le sagome vengono da `buildings` in [collegamento.json](../../public/data/collegamento.json). Per orientarsi, l’est è +X e il sud è +Z. [Catalogo fotografico](../riferimenti/indice.md#quartieri-centro_riforma) · [Ortofoto del 10 ottobre 2025, settore F6](../riferimenti/atlante/README.md#f6)

## Nel gioco

Sul lato sud la [casa in pietra e la veranda](../volo/tre-fronti/README.md#piazza-della-riforma) seguono la falda della sagoma `af5804e473d043e9-0:18`. Il disegno in pietra è procedurale.

| Parte | Da dove viene | Che cosa è stimato |
| --- | --- | --- |
| **Casa bassa a est**, due livelli | Aperture e quote dalla [scheda del muro](../riferimenti/facciate/riforma-est.json), lette su due foto con lo [strumento per le facciate](../facciate.md). Tetto e gronda dal LiDAR | Sporgenza dei balconi (0,6 m, ± 0,2), fianchi nord e sud, misure della tenda |
| **Chiosco**, un piano con terrazza | Sagome EUBUCCO e quota LiDAR a 245,7 m. Serrande, gronda di tegole e parapetto traforato dalla vista dall’alto | Larghezza delle serrande, altezza del parapetto |
| **Pavimento e aiuole** | Contorni dall’ortofoto di ottobre 2025. Fasce dalla foto del 2018, raddrizzata sul piano del suolo. Colori dalla foto del 2026, più sbiaditi | Le fasce a ovest di X −610, il cordolo a sud, in ombra nell’ortofoto, e le isole fra le corsie |
| **Gradoni e aiuola attorno all’albero** | Contorni dalla foto del 2026, raddrizzata sul suolo con un errore di 2–3 m | Altezze (17 cm per gradone) e chiusura verso il chiosco |
| **Albero dietro il chiosco** | Posizione e altezza dal LiDAR, chioma dalle foto | Specie |

I dati sono in `src/riforma/`: `est.ts` è generato dalla scheda, `casa.ts` contiene casa e chiosco, `piazza.ts` il suolo. Il luogo è `src/places/collegamento/piazza-riforma.place.ts`. Le foto sono riferimenti e nessun pixel finisce nel gioco.

A sinistra la piazza prima della modifica, a destra dopo, dalla stessa posa e alle 14.

![Fronte est dal bordo della piazza](../volo/riforma/fronte.jpg)
![Fronte est dalla terrazza del chiosco](../volo/riforma/est.jpg)
![Chiosco dall’alto](../volo/riforma/chiosco.jpg)

Mancano lampioni, panchine, vasi, cavi, insegne leggibili, le mostre ad arco dei portali e il resto della fila sud. Il suolo segue il terreno campionato ogni 5 m: guardando la piazza radente, lungo le pieghe resta una linea scura sottile dell’occlusione ambientale. Vengono in gran parte dalla critica di un agente che non aveva visto il lavoro. Dalla stessa lista sono già corretti gradoni, cordoli, gronda e parapetto del chiosco, chioma dell’albero, colori di tetto, intonaci e fasce.

## Foto

| Riferimento | Pubblicazione | Cosa si vede |
| --- | --- | --- |
| [`qc-286057`](https://quicosenza.it/news/wp-content/uploads/2026/03/Piazza-Riforma-Cosenza.jpg) | 7 marzo 2026 | Fronte basso del lato est con tetto a coppi. Sopra la tenda si leggono cinque porte-finestre con balconcini. |
| [`qc-282778`](https://quicosenza.it/news/wp-content/uploads/2026/02/piazza-riforma-cosenza-ecologia-oggi.jpg), [`riforma-aiuole`](https://quicosenza.it/news/wp-content/uploads/2025/11/piazza-riforma-cosenza-1.jpg) | 3 febbraio 2026, 26 novembre 2025 | Cordolo a doppia curva, due gradoni bassi, albero e lato cieco del chiosco. La chioma copre gran parte del fronte retrostante. |
| [`riforma-chiosco`](https://quicosenza.it/news/wp-content/uploads/2025/11/piazza-riforma-cosenza.jpg) | 10 novembre 2025 | Serrande sotto la copertura curva, terrazza con parapetto intorno all’albero, isole stradali e fasce di pavimento beige, grigie e terracotta. |
| [`qc-95968`](https://quicosenza.it/news/wp-content/uploads/2022/12/Piazza-Riforma-666x400-1.jpg), [`qc-85021`](https://quicosenza.it/news/wp-content/uploads/2022/12/Piazza-riforma1.jpg) | 19 luglio 2018, 20 ottobre 2017 | La prima mostra di fronte tutto il lato est senza la tenda: cinque porte-finestre e, sotto, cinque portali con mostra bianca. La seconda il pavimento in cantiere. |

## Sagome e quote

Le gronde qui sotto sono quote assolute in metri, ricavate dai piani di copertura LiDAR lungo il fronte indicato. I suffissi identificano parti di una stessa sagoma EUBUCCO. [Rilievo](../rilievo.md)

| Affaccio | Sagome e ingombro | Gronde e riscontro fotografico |
| --- | --- | --- |
| Chiosco | `4e692a3536dd4046-0:1` e `:2` · X −639,5…−626,3, Z −319,7…−300,9 | Il piano di `:1` è a 245,68 m. La quota di `:2` sale a 251,13 m, probabilmente per la chioma. Le foto mostrano un piano di serrande sotto un’unica terrazza. |
| Fronte est basso | `321255fabaa546f5-0:7` e `:10` · bordo ovest a X −583,3…−583,5, Z −330,9…−300,2 | Gronde a circa 248,5–248,9 m. Le foto mostrano due livelli dove il profilo generico ne assegna tre. La tenda copre parte del piano strada, visibile per intero nel 2018. |
| Corpi alti dietro il fronte est | `321255fabaa546f5-0:4` e `:5` · insieme X −575,9…−544,3, Z −341,5…−319,6 | Gronde verso ovest a circa 257–261 m. Nella vista da terra si leggono soprattutto fianchi ciechi. |
| Fila sud a est dell’incrocio | `af5804e473d043e9-0:21`, `:20`, `:19`, `:18`, `:17`, da ovest a est · fronte nord fra X −620,7 e −564,1 | Gronde a circa 259,5–261,8, 262,0, 259,9, 251,2 e 251,2 m. Si vedono balconcini, persiane e negozi a piano terra. Il conto delle campate resta parziale. |
| Margine nord-ovest | `f14da4218b794e1e-0:6` · fronte obliquo fra `(−665,8, −326,1)` e `(−622,1, −339,0)` | Gronde da circa 256 a 253 m lungo il bordo verso la piazza. La vista alta aiuta a leggere l’incrocio. Serve una foto frontale recente per attribuire le aperture ai corpi. |
| Margine sud-ovest | `0f53baa9f9cc4673-0` · fronte nord fra X −671,7 e −633,0 | Gronda a circa 256 m. Si distingue la copertura dall’ortofoto. Piani e campate da verificare da terra. |
| Margine ovest | `9d94e823c9274e4c-0:1` e `:2` · X −700…−679, Z −331…−317 | Gronde verso est a circa 258–260 m. Le foto disponibili sono orientate più avanti lungo la piazza. |

Nel fronte est ci sono cinque campate a entrambi i livelli. Le foto della fila a sud mostrano porzioni di più fronti con sovrapposizioni e chiome davanti. Il conteggio preliminare di circa 9 fronti leggibili su 12 resta da verificare con una ripresa continua del perimetro. [Stima iniziale in via Isonzo](via-isonzo.md#perché-questa-strada)

## Pose di confronto

Le stazioni sono stime. Gli scarti sono misurati sui punti usati per l’allineamento. La prima stazione cade a nord del chiosco, come nella foto. Per la seconda, i due estremi della terrazza usano il piano a 245,68 m della parte `:1`; le quote al piede vengono dal DTM.

| Coppia | Posizione X, Y, Z in m | Azimut, inclinazione, rollio | FOV verticale e immagine | Controlli |
| --- | --- | --- | --- | --- |
| `riforma-fronte` | −633,43, 244,26, −323,61 | 111,95°, −7,40°, 0,72° | 49,58° · 970 × 606 | Piede e gronda alle estremità del fronte est. Scarti di 3–11 px. |
| `riforma-chiosco-alto` | −657,64, 254,43, −299,21 | 53,39°, −13,47°, 0,54° | 48,15° · 970 × 600 | Quota al piede e al parapetto presso i bordi nord e sud-est del chiosco. Scarti di 4–11 px. |
| `riforma-est-2018` | −622,82, 247,87, −320,10 | 101,83°, −10,03°, 0,39° | 36° · 900 × 541 | Quattro spigoli del fronte e marcapiano. Scarti di 2–4 px. La focale è scelta perché la camera cada sulla terrazza del chiosco. |

Per ripetere le viste dopo una build usa `npm run confronti -- riforma-fronte riforma-chiosco-alto riforma-est-2018`. [Manifesto dei confronti](../riferimenti/confronti/issue-61.json)

## Scatti mancanti

1. Il fronte est da entrambi gli angoli, a livello strada: sporgenza dei balconi, infissi sotto la tenda e i due fianchi, mai fotografati.
2. La fila sud da ovest a est, una sequenza continua che includa gli spigoli fra le parti `:21` e `:17`, i piani terra e gli aggetti dei balconi.
3. I fronti nord-ovest, ovest e sud-ovest dalla piazza, in fotogrammi sovrapposti con entrambe le estremità di ogni fronte.
4. Le serrande e il retro del chiosco, il parapetto, i gradoni e il raccordo con il tronco. Una misura a terra della larghezza di una serranda o dell’altezza del parapetto darebbe la scala.
5. Una ripresa in quota dell’intero disegno delle fasce e un dettaglio con scala dei giunti e dei cordoli.
