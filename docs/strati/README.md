# Strati su tutta la città

Ogni strato è una modifica che un comando applica ovunque, senza lavorare luogo per luogo. Il piano è in [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92).

| Strato | Codice | Dati e guida |
|---|---|---|
| Suolo: asfalto, lastre, cemento, ghiaia, terra, erba, incolto | `src/suolo.ts`, `src/roadShader.ts`, `src/classi.ts` | ortofoto AGEA 2024 · [Suolo](../suolo.md) |
| Facciate: fronte, fianco e retro, piano terra, vetri, sporco | `src/prospetto.ts`, `src/prospettoShader.ts` | schede degli edifici, letture da foto facoltative · [Prospetti](../prospetti.md) |
| Auto in sosta, arredo della strada, segni di vita sui balconi | `src/auto.ts`, `src/arredo-strada.ts`, `src/segni.ts` | ortofoto AGEA 2024 · [Auto e arredo](../auto-e-arredo.md) |
| Alberi, erba vicino alla camera | `src/vegetation.ts`, `src/erba.ts` | ortofoto AGEA 2024 e LiDAR · [Alberi](../alberi.md) |
| Luce fra i palazzi, ombre vicine, toni | `src/cielo.ts`, `src/blocchi/volta.ts`, `src/daylight.ts` | calcolati in build · [Resa durante il volo](../materiali.md#luce-fra-i-palazzi-e-ombre-vicine) |

Le immagini di `docs/volo/strati/` mostrano le stesse pose prima e dopo: [città](../volo/strati/citta.jpg), [strade](../volo/strati/strade.jpg), [volo](../volo/strati/volo.jpg), [telefono](../volo/strati/telefono.jpg) e [Ponte Alarico accanto alla foto](../volo/strati/ponte-alarico.jpg) (foto di [Pianopera](https://commons.wikimedia.org/wiki/File:Cosenza20231.jpg), CC BY-SA 4.0).

Due regole evitano contraddizioni fra gli strati e ciò che è fatto a mano. L’erba non cresce e gli alberi dell’ortofoto non compaiono sui pavimenti modellati (`src/coperto.ts`). Davanti ai punti da cui sono scattate le foto dei confronti il campo resta libero, perché la foto lo mostra.

## Il metro

Gli strati si giudicano sempre sulle stesse viste, elencate in [`metro.json`](metro.json): 40 pose a caso, 28 a piedi e 12 in volo, divise fra le sei zone, e 24 coppie del [manifesto dei confronti](../riferimenti/confronti/issue-61.json). Le pose sono estratte dalle inquadrature casuali della revisione di #92 e non si scelgono a mano: se una mostra un difetto, resta.

```sh
npm run build
npm run metro -- cattura .cache/metro/dopo                 # tutte, oppure «viste», «coppie» o gli id
DIST=.cache/dist-prima npm run metro -- cattura .cache/metro/prima
npm run riferimenti -- --scarica <id della foto>           # una volta, per le 24 coppie
npm run metro -- cieca .cache/cieca .cache/metro/prima .cache/metro/dopo 4
```

L'ultimo comando prepara la prova alla cieca. In `.cache/cieca/pubbliche/` ogni caso ha un'immagine A, una B e, per le coppie, la foto. L'ordine e le lettere sono sorteggiati, e quattro casi hanno due immagini identiche, per misurare quanto oscillano i voti. La chiave è in `.cache/cieca/chiave.json`: chi giudica non deve vederla.

Per ogni caso si chiedono un voto da 0 a 10 per A e per B, la preferita e i tre difetti principali. Chi giudica non deve aver lavorato alla scena.

### Primo giudizio, 28 dicembre 2026

Un solo revisore, un agente che non aveva lavorato alla scena, ha confrontato la versione `f64c359` con quella dei cinque strati. Voti da 0 a 10, risposta completa in [`giudizi/2026-12-28.json`](giudizi/2026-12-28.json).

| Viste | Casi | Voto prima | Voto dopo | Preferita la nuova | Preferita la vecchia | Pari |
|---|---:|---:|---:|---:|---:|---:|
| A piedi | 28 | 5,05 | 6,25 | 26 | 2 | 0 |
| Coppie con foto | 24 | 5,23 | 5,62 | 16 | 4 | 4 |
| In volo | 12 | 6,38 | 6,50 | 5 | 4 | 3 |

I quattro casi di controllo, con due immagini identiche, hanno avuto voti uguali. **In volo il guadagno non è dimostrato.** Il difetto citato per primo resta il suolo, 21 casi su 64 contro 17 prima. Seguono vegetazione, 14 contro 26, e auto, 12 contro 9. Nessuna immagine supera 7. Dopo il giudizio sono stati corretti inferriate, interni delle vetrine, cemento troppo chiaro e colline scure: queste correzioni non sono state giudicate.
