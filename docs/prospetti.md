# Prospetti dei muri generati

Ogni muro dei palazzi generici, in tutta la città, ha una descrizione in dati: il `Prospetto` di `src/prospetto.ts`. Il generatore la inventa da epoca, uso, piani, lunghezza, strade e vicini. Una lettura da foto sostituisce **solo i campi osservati**: gli altri restano inventati.

## Da dove viene un muro

1. `classificaMuri` guarda la rete stradale e gli altri edifici. Un muro è un **fronte** se dà su una strada entro 16 m, oppure se è lungo (14 m o più) e dà su una strada entro 60 m o su 20 m di spazio aperto. Se nessun muro ha una strada davanti, il più lungo è il fronte. Gli altri sono **retri** se sono lunghi o opposti a un fronte, **fianchi** se sono corti. Un muro che guarda un altro muro entro 8 m può avere molte campate cieche. I cortili sono retri.
2. `completa(osservato, contesto)` produce il `Prospetto`: prima ciò che la foto ha letto, poi il resto inventato con lo stesso seme, che dipende dall'edificio e dal lato. Lo stesso contesto dà sempre lo stesso muro.
3. `apartmentBlock` (`src/palazzi.ts`) ne fa una fila di campate, un quad per campata, con la scheda di quattro numeri in `bay`, e lo shader di `src/prospettoShader.ts` disegna aperture, serrande, vetrine, insegne, zoccolo, cornice, vetri e sporco in metri di muro. I balconi sono geometria e seguono le stesse lettere.

## Il formato

| Campo | Significato |
|---|---|
| `side` | `fronte`, `fianco` o `retro` |
| `wall`, `brick` | colore dell'intonaco, o del mattone; `brick` disegna i corsi |
| `bayWidths` | larghezze delle campate in metri, da sinistra a destra guardando il muro da fuori; la somma è la lunghezza del muro |
| `ground` | una lettera per campata, piano terra |
| `rows` | una stringa per piano alto, dal primo in su, una lettera per campata |
| `floors` | piani alti disegnati |
| `stair` | campata del vano scale, `-1` se manca |
| `shutter`, `shutterColor`, `frame` | persiane, tapparelle o niente; colore nella tavolozza dello shader; telaio bianco, crema, legno o metallo scuro |
| `balcony`, `depth` | `pietra`, `ferro`, `barre`, `pieno`, `mattoni` o `vetro`; sporgenza in metri |
| `plinth`, `plinthHeight` | `nessuno`, `pietra` (lastre sottili), `fascia`, `bugnato` (tutto il piano terra) |
| `cornice`, `top`, `bands`, `pilasters`, `sill`, `hood`, `dirt` | cornice, ultimo piano, fasce marcapiano, lesene, davanzali, architravi e sporco da 0 a 7 |

Le lettere sono quelle di `Row` in `src/corso/types.ts`. Piani alti: `W` finestra, `D` portafinestra con ringhiera a filo, `B` portafinestra con balcone proprio, `C` balcone continuo con le `C` vicine, `L` loggia, `S` nastro di vetro, `A` finestra ad arco, `.` muro cieco, `-` cieco dietro un balcone condiviso. Aggiunte: `N` finestrella del vano scale, `V` veranda chiusa. Piano terra: `S` vetrina, `P` portone, `Q` portone ad arco, `A` vetrina ad arco, `G` serranda, `H` serranda con lunetta, `O` portico, `W` finestra con grata, `F` portale, `.` muro cieco. Aggiunte: `R` autorimessa, `E` androne aperto, `X` negozio chiuso.

Le lettere di una colonna restano uguali ai vari piani, come nei palazzi veri. Lo shader riceve per ogni campata la lettera della colonna, quella dell'ultimo piano e due bit per ognuno dei sette piani sotto, che dicono se quel piano fa eccezione: la stessa, la variante (`B` diventa `D`), cieca, finestra. Una lettura da foto con piani diversi fra loro viene ridotta così.

## Cosa può correggere una foto

Il file facoltativo `public/data/prospetti.json` ha la forma

```json
{ "1b6a9a1c1e584bd9-0": { "1": { "wall": "#c9a27a", "floors": 4, "ground": "SPSGW", "rows": ["WBWBW", "WBWBW", "WBWBW", "WDWDW"] } } }
```

La chiave esterna è l'id della sagoma (vale anche per le sue parti `:1`, `:2`), la chiave interna l'indice del lato nel contorno. Ogni campo si può dare da solo.

- Il **colore** (`wall`) cambia subito il muro, e i muri vicini restano diversi.
- I **piani** (`floors`) fissano il numero di file; senza `rows` le lettere sono inventate.
- Il **piano terra** (`ground`) e le **file di aperture** (`rows`) fissano il numero di campate: le larghezze, se mancano, sono rese uguali e scalate alla lunghezza del muro.
- Con `bayWidths` si dà il ritmo misurato.

Il gioco legge il file quando costruisce la città (`scripts/cantiere.mjs`, `leggiProspetti` in `src/citta.ts`): dopo averlo cambiato basta ripetere la build. Se un campo è fuori misura (lettere mancanti, larghezze che non sommano alla lunghezza) viene completato o riscalato.

## Vetrine, portoni e serrande

Guardando una vetrina di scorcio si vedono la parete laterale, il fondo, il soffitto o il pavimento. Lo shader segue il raggio di vista dal vetro fino alla prima superficie del vano. Le merci sugli scaffali, i banconi e gli oblò delle lavanderie restano solidali con quella superficie. La porta vetrata arriva alla soglia e il pannello alto 36 cm copre solo la parte fissa. Anche il telefono calcola la prospettiva. Si riusano le campate e le insegne esistenti, senza aggiungere texture o geometria.

Le [foto di via Isonzo](riferimenti/via-isonzo.json) pubblicate il 3 maggio 2026 mostrano guide e lamelle, portoni tra le serrande, soglie e telai metallici (`isonzo-fronte-negozi-chiusi-2026`, `isonzo-alimentari-2026`). La [vista di via Galluppi](riferimenti/quartieri-centro.json) pubblicata il 12 aprile 2024 (`qc-227659`) e lo [scorcio di via XXIV Maggio](riferimenti/traverse-del-corso.json) del 25 ottobre 2009 (`maggio-serrande`) servono a confrontare le proporzioni lungo la strada. Gli esercizi e gli arredi interni sono di fantasia. Si stimano soglia di 7 cm, telaio di 5,8 cm, rientro di 22 cm per i vetri, 20 cm per i portoni e 17 cm per i garage. La profondità del vano varia fra 2,8 e 4,4 m. Gli ingressi restano chiusi e le collisioni delle case rimangono quelle delle sagome.

I quattro numeri interi di una campata occupano fino a 24 bit ciascuno. Passano al frammento senza interpolazione. Sommando 0,5 prima della conversione a intero si perdeva il bit meno significativo per i valori dispari da 8.388.609 in su. Potevano cambiare l’insegna o la lettera di un’apertura. Ora la conversione è diretta.

## Ripetizioni entro 100 m di strada

`npm run metro -- facciate` costruisce la città su computer e registra le campate che entrano effettivamente nei blocchi, con le correzioni per pendenza. Confronta i fronti di sagome diverse, escludendo le parti di uno stesso edificio. Salva in `.cache/metro/facciate.json` gli identificativi delle coppie ripetute, i lati, le proiezioni sulla strada e la distanza.

- Si proietta il centro di ogni fronte verso la strada più vicina fra quelle larghe almeno 3,5 m. Si cerca da 2 m davanti al muro. Il bordo deve trovarsi entro 16 m dal muro e l’asse entro 60° dalla normale uscente.
- Si seguono le polilinee stradali nelle due direzioni, anche attraverso incroci con un vertice comune. Contano le coppie a distanza al massimo 100 m lungo la rete, anche su lati opposti della strada. Un muro può comparire in più coppie.
- Si confrontano da sinistra a destra le colonne di aperture dal suolo all’ultimo piano, comprese le eccezioni decodificate dallo shader. A parità di lettere si confrontano le larghezze delle campate arrotondate al decimetro. Colore, posizione delle tapparelle e insegne diverse non bastano a distinguere due fronti.

Su 20.418 fronti generati, 12.533 risultano su strada e appartengono a 3.450 sagome. Su 97.881 coppie, **493** ripetono le lettere e **23** anche le larghezze. Delle 23, 19 hanno una sola campata e 4 ne hanno due. Nessuna ne ha tre o più. **L’obiettivo di zero ripetizioni resta aperto.** Il conteggio esclude le facciate fatte a mano e non verifica se alberi, altri edifici o arredi nascondono un muro. Le vie senza vertici condivisi restano separate anche dove si incrociano in pianta.

## Punti da tenere d'occhio

- Una campata larga più di 7,9 m non entra nella scheda: il ritmo inventato non la produce, una foto sì, e va divisa.
- I piani alti dell'edificio sono contati dall'alto: sulle pendenze il terreno nasconde i piani in basso, non quelli in alto, e le campate più a valle ne mostrano di più.
- Davanzali e cornici di rilievo, più vicini di 70 m, sono geometria del solo computer; sul telefono sono solo dipinti.
- Le campate sono quad con `uv` = (metri dal bordo sinistro, metri sopra il soffitto del piano terra): un edificio dentro un blocco ha tutte le sue campate nella stessa mesh `Prospetti`.
