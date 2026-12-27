# Cinque correzioni dell’atlante fotografico

Confronto per l'[issue #35](https://github.com/CarloLucibello/Cosenza3d/issues/35) con la versione `63104c1`. Le immagini prima e dopo sono state acquisite con `scripts/views.mjs`, alla stessa posizione e con gli stessi azimut e inclinazione.

| Luogo | Vista `(x,y,z,azimut,inclinazione)` | Prima | Dopo |
|---|---|---|---|
| [Rendano](../../places/rendano.md), scalinata | `276.5,267,329.4,232,1` | [Prima](rendano-scala-prima.jpg) | [Dopo](rendano-scala-dopo.jpg) |
| Rendano, scorcio | `287,267,335,257,8` | [Prima](rendano-scorcio-prima.jpg) | [Dopo](rendano-scorcio-dopo.jpg) |
| [San Francesco d’Assisi](../../places/san-francesco-assisi.md) | `-24.5,280,-4,310,9` | [Prima](francesco-prima.jpg) | [Dopo](francesco-dopo.jpg) |
| San Francesco, scorcio | `-26,280,-5,300,8` | [Prima](francesco-scorcio-prima.jpg) | [Dopo](francesco-scorcio-dopo.jpg) |
| [Santa Teresa](../../places/santa-teresa.md), fronte | `-681,238,-991,268,12` | [Prima](santa-teresa-prima.jpg) | [Dopo](santa-teresa-dopo.jpg) |
| Santa Teresa, prospetto intero | `-662,251.5,-991,270,13` | [Prima](santa-teresa-intera2-prima.jpg) | [Dopo](santa-teresa-intera2-dopo.jpg) |
| [Bilotti](../../places/bilotti-angolo-nord-est.md), dalla piazza | `-589,236,-1430,56,12` | [Prima](bilotti-prima.jpg) | [Dopo](bilotti-dopo.jpg) |
| Bilotti, angolo sud-ovest dell'edificio | `-583,242,-1418,43,9` | [Prima](bilotti-angolo-prima.jpg) | [Dopo](bilotti-angolo-dopo.jpg) |
| [Cittadella del Volontariato](../../places/via-stadi.md), ingresso | `-2191,238,-2200,340,0` | [Prima](cittadella-prima.jpg) | [Dopo](cittadella-dopo.jpg) |
| Cittadella del Volontariato, varco nord | `-2248,237.8,-2285,160,1` | [Prima](cittadella-varco-prima.jpg) | [Dopo](cittadella-varco-dopo.jpg) |

## Quote

Confronto con il rilievo LiDAR tramite `scripts/heights.mjs` e `scripts/heights.py`, sulle celle interne alle sagome di Bilotti e Santa Teresa e sui modelli completi degli altri luoghi.

| Luogo | Errore medio assoluto prima (m) | Dopo (m) |
|---|---:|---:|
| Rendano | 1,05 | 1,05 |
| San Francesco d’Assisi | 2,34 | 2,36 |
| Santa Teresa | 2,19 | 2,24 |
| Bilotti, sagoma `2aee` | 0,38 | 0,52 |
| Cittadella del Volontariato | 0,21 | 0,21 |

Il Rendano conserva le quote dei tetti. A Santa Teresa lo scarto mediano è +0,02 m e il 90° percentile dell'errore assoluto è 9,76 m in entrambe le versioni. Le quote delle parti basse lungo i fianchi richiedono ancora un confronto sul posto. L'attico di Bilotti riprende la terrazza delle fotografie e le falde dell'ortofoto, con altezza di picco al 98° percentile pari a 262,19 m (262,66 m nel LiDAR).

## Collaudo

`npm test` ha superato 49 test del mondo, la build TypeScript, il collaudo del sito e le prove di volo, passeggiata e comandi touch emulati. Le prove specifiche confrontano le pedate con il terreno e con la superficie calpestabile, verificano il passaggio attraverso il varco della Cittadella e i giunti dei balconi di Bilotti su desktop e telefono. La rigenerazione dei marciapiedi ha prodotto gli stessi dati.

Misura con `npm run check:flight -- --phone-load` (misura inclusa anche in `npm test`) su Chrome con impostazioni da telefono, sullo stesso MacBook Pro M1.

| Misura | Centro prima | Centro dopo | Corso prima | Corso dopo |
|---|---:|---:|---:|---:|
| Chiamate di disegno di picco | 292 | 293 | 278 | 279 |
| Triangoli di picco | 1.485.417 | 1.497.597 | 1.273.054 | 1.285.430 |
| Memoria GPU stimata (MB) | 372 | 373 | 410 | 412 |
