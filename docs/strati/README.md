# Strati su tutta la città

Ogni strato è una modifica che un comando applica ovunque, senza lavorare luogo per luogo. Il piano è in [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92).

| Strato | Codice | Dati e guida |
|---|---|---|
| Luce fra i palazzi e ombre vicine | `src/cielo.ts`, `src/blocchi/volta.ts`, `src/daylight.ts` | calcolati in build · [Resa durante il volo](../materiali.md#luce-fra-i-palazzi-e-ombre-vicine) |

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
