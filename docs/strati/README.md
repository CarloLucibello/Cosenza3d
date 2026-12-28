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
npm run metro -- cieca .cache/cieca .cache/metro/prima .cache/metro/dopo 4 297
```

L'ultimo comando prepara la prova alla cieca. In `.cache/cieca/pubbliche/` ogni caso ha un'immagine A, una B e, per le coppie, la foto. L'ordine e le lettere sono sorteggiati, e quattro casi hanno due immagini identiche, per misurare quanto oscillano i voti. La chiave è in `.cache/cieca/chiave.json`: chi giudica non deve vederla.

Gli ultimi due argomenti sono il numero di controlli e il seme del sorteggio (se omessi, 0 e 92). Per ogni nuova prova usa una cartella diversa. Verifica che ci siano 24 foto insieme alle 68 coppie A/B. Il comando usa solo le foto già in cache.

Consegna solo le immagini pubbliche a tre revisori che non hanno lavorato alla scena, insieme alla [traccia per la critica](../realismo.md#critica-indipendente). Chiedi a ognuno un voto da 0 a 10 per ciascuna immagine, la preferita (`A`, `B` o `pari`), i tre difetti principali in ordine di gravità per ciascuna e una nota. Usa le categorie `suolo`, `auto`, `vegetazione`, `facciate` (materiali e rilievo), `vetri` (anche vetrine e insegne), `aperture`, `arredo`, `luce`, `volumi`, `altro`.

Raccogli ogni serie di risposte in un array JSON accanto alla chiave, in `voti-1.json`, `voti-2.json` e `voti-3.json`. Un elemento ha questa forma.

```json
{"caso":"01","A":6,"B":5,"preferita":"A","difettiA":["auto","suolo","luce"],"difettiB":["suolo","auto","luce"],"nota":"In B la siepe si confonde con il piazzale a sinistra."}
```

`npm run metro -- esito .cache/cieca` verifica le risposte e conta separatamente le preferenze, i primi difetti e le citazioni fra i primi tre. I controlli contribuiscono solo alla misura dell’accordo sulle immagini identiche. Il voto è relativo al confronto nella stessa prova. Revisori diversi possono usare la scala in modi diversi.

### Primo giudizio, 28 dicembre 2026

Un solo revisore, un agente che non aveva lavorato alla scena, ha confrontato la versione `f64c359` con quella dei cinque strati. Voti da 0 a 10, risposta completa in [`giudizi/2026-12-28.json`](giudizi/2026-12-28.json).

| Viste | Casi | Voto prima | Voto dopo | Preferita la nuova | Preferita la vecchia | Pari |
|---|---:|---:|---:|---:|---:|---:|
| A piedi | 28 | 5,05 | 6,25 | 26 | 2 | 0 |
| Coppie con foto | 24 | 5,23 | 5,62 | 16 | 4 | 4 |
| In volo | 12 | 6,38 | 6,50 | 5 | 4 | 3 |

I quattro casi di controllo, con due immagini identiche, hanno avuto voti uguali. **In volo il guadagno non è dimostrato.** Il difetto citato per primo resta il suolo, 21 casi su 64 contro 17 prima. Seguono vegetazione, 14 contro 26, e auto, 12 contro 9. Nessuna immagine supera 7. Dopo il giudizio sono stati corretti inferriate, interni delle vetrine, cemento troppo chiaro e colline scure: queste correzioni non sono state giudicate.

## Auto, vetrine e pavimentazioni, 28 dicembre 2026

Il confronto parte da `70226ee`, che contiene già i cinque strati. Le tre tavole affiancano catture di quella versione a sinistra e della nuova a destra, a parità di inquadratura e di luce.

- [Via degli Stadi 140 e una lavanderia](../volo/strati/auto-vetrine.jpg). Nei parabrezza ora si distinguono i poggiatesta. La vetrina ha una porta fino alla soglia e il vano segue la prospettiva del marciapiede. I negozi generati sono di fantasia.
- [Valentini-Majorana, Madonna di Lourdes e Piazza Bilotti](../volo/strati/lastre.jpg). Masselli del piazzale, lastre della scacchiera sul sagrato e giunti sfalsati sulla piazza.
- [Impostazioni da telefono](../volo/strati/strada-telefono.jpg). Furgoncino a nord, negozio di alimentari e bordo della ciclabile di viale Mancini. [Carico misurato nei voli](../prova-di-volo.md#auto-vetrine-e-pavimentazioni).

La vista della lavanderia è un particolare aggiuntivo, fuori dalla valutazione. Per ripetere le catture delle tavole su ciascuna build usa questi comandi.

```sh
npm run metro -- cattura .cache/tavole coppie stadi-civico-140 valentini-majorana lourdes bilotti-harris
node scripts/views.mjs .cache/tavole "vetrine=walk:-1013.5,-1840.43,80,2"
PHONE=1 npm run metro -- cattura .cache/tavole viste piedi-nord-1 piedi-corso-1 piedi-corso-3
```

### Tre revisori

Tre agenti GPT-6 che non hanno lavorato alla scena hanno valutato separatamente le stesse 64 viste e quattro controlli. I revisori hanno visto solo A e B e, in 24 casi, la foto del catalogo. Ogni sessione ha indicato i difetti e votato senza conoscere la chiave o le altre risposte. Sono giudizi dello stesso modello, da integrare con la prova con chi conosce la città prevista in [#73](https://github.com/CarloLucibello/Cosenza3d/issues/73).

Le due prove intermedie hanno portato a queste correzioni.

1. [Seme 92](giudizi/strada-2026-12-28/1). A piedi 48 preferenze per la nuova versione, 6 per la vecchia e 30 pareggi. In `piedi-est-2` e `piedi-est-3` peggioravano i tronchi. Scartare due alberi sul piazzale del Valentini-Majorana spostava le estrazioni casuali in tutta la città. Ora si scartano dopo l’estrazione. Nei blocchi delle collisioni cambia solo la sezione dei tronchi su computer, da 57.737 a 57.735.
2. [Seme 193](giudizi/strada-2026-12-28/2). A piedi 53 preferenze per la nuova, 3 per la vecchia e 28 pareggi. In `piedi-est-2` e `piedi-collegamento-2` l’erba sfumava nell’asfalto. Da vicino il ciglio ha riacquistato il bordo irregolare. Tra 12 e 100 m si passa gradualmente all’interpolazione usata in volo.

### Risultato sulla versione proposta

Gli stessi revisori hanno riesaminato tutte le viste, con un nuovo ordine e un nuovo sorteggio delle lettere. Le prove precedenti possono influenzare il giudizio. La tabella usa solo la terza prova. Per ricalcolarla dai [voti e dalla chiave](giudizi/strada-2026-12-28/3) esegui `npm run metro -- esito docs/strati/giudizi/strada-2026-12-28/3` (seme 297).

Durante le tre prove il vento e l’acqua erano in movimento. Anche a parità di scena, due acquisizioni differivano in almeno un pixel in 59 viste su 64. Questo limita l’interpretazione delle piccole differenze nella vegetazione. Per le catture successive e le tavole qui sopra, `scripts/views.mjs` usa lo stesso orologio fermo a 12,5 secondi di `scripts/confronta.mjs`. Nel controllo conclusivo due catture complete della stessa build hanno dato 64 JPEG identici su 64. Il gioco e la prova prestazioni mantengono le animazioni.

| Viste | Casi | Giudizi | Voto prima | Voto dopo | Preferita la nuova | Preferita la vecchia | Pari |
|---|---:|---:|---:|---:|---:|---:|---:|
| A piedi | 28 | 84 | 4,11 | 4,83 | 53 | 0 | 31 |
| Coppie con foto | 24 | 72 | 3,51 | 3,89 | 21 | 0 | 51 |
| In volo | 12 | 36 | 5,47 | 5,58 | 4 | 0 | 32 |

Nei 12 giudizi di controllo i voti sono uguali e la preferenza è sempre pari. Sulle 64 viste, 23 raccolgono tre preferenze per la nuova versione, 3 ne raccolgono due, 3 una e 35 solo pareggi. In volo le differenze restano poco visibili. Le altre 47 coppie del manifesto sono state ricontrollate a parte e restano fuori dai punteggi.

| Difetto | Giudizi | Primo prima | Primo dopo | Fra i tre prima | Fra i tre dopo |
|---|---:|---:|---:|---:|---:|
| Suolo nelle coppie con foto | 72 | 22 | 11 | 35 | 30 |
| Suolo a piedi | 84 | 20 | 25 | 50 | 49 |
| Auto a piedi | 84 | 28 | 18 | 46 | 42 |
| Facciate a piedi | 84 | 2 | 9 | 37 | 41 |
| Vetri a piedi | 84 | 7 | 7 | 19 | 19 |
| Aperture a piedi | 84 | 9 | 0 | 24 | 21 |

**Il suolo resta sopra la soglia** di [#16](https://github.com/CarloLucibello/Cosenza3d/issues/16). Nelle 24 coppie i revisori lo indicano per primo rispettivamente 7, 8 e 7 volte prima e 3, 4 e 4 dopo. L’obiettivo è al massimo 3. Almeno due revisori lo mettono ancora al primo posto per la pista del Campo Scuola, la scarpata sotto la torre del Castello, la scala di Sant’Agostino e il pavimento fra le pensiline di Vaglio Lise.

**A piedi il miglioramento più evidente riguarda le auto.** I revisori riconoscono sedili e fari, ma notano ancora le forme ripetute. Quando un difetto diventa meno visibile, altri passano al primo posto. Il suolo e il rilievo delle facciate sono citati più spesso per primi a piedi. Restano da migliorare i balconi troppo pieni e i vetri scuri. Le [ripetizioni misurate su strada](../prospetti.md#ripetizioni-entro-100-m-di-strada) e il dettaglio degli infissi restano aperti in [#94](https://github.com/CarloLucibello/Cosenza3d/issues/94).
