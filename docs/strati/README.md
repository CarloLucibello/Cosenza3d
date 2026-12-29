# Strati su tutta la città

Ogni strato è una modifica che un comando applica ovunque, senza lavorare luogo per luogo. Il piano è in [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92).

| Strato | Codice | Dati e guida |
|---|---|---|
| Suolo: asfalto, lastre, cemento, ghiaia, terra, erba, incolto | `src/suolo.ts`, `src/roadShader.ts`, `src/classi.ts` | ortofoto AGEA 2024 · [Suolo](../suolo.md) |
| Facciate, piano terra, balconi, vetri e sporco | `src/prospetto.ts`, `src/prospettoShader.ts`, `src/rilievi.ts`, `src/parapetti.ts` | schede degli edifici, letture da foto facoltative · [Prospetti](../prospetti.md) |
| Auto in sosta, arredo della strada, segni di vita sui balconi | `src/auto.ts`, `src/sosta.ts`, `src/arredo-strada.ts`, `src/segni.ts` | ortofoto AGEA 2024 · [Auto e arredo](../auto-e-arredo.md) |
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

## Balconi e ingressi, 28 dicembre 2026

Il confronto parte da `e81e39c`, dopo [#118](https://github.com/CarloLucibello/Cosenza3d/pull/118). I [balconi](../volo/strati/balconi.jpg) mostrano il ferro sul telefono e i parapetti di mattoni e di vetro sul computer. Gli [ingressi](../volo/strati/ingressi.jpg) mostrano un arco, un portale vetrato e un androne. Le [ripetizioni entro 100 m di strada](../prospetti.md#ripetizioni-entro-100-m-di-strada) scendono da 23 a 4 sulle stesse 97.881 coppie. [Carico misurato nei voli](../prova-di-volo.md#balconi-e-ingressi).

Tre agenti GPT-6 estranei alla costruzione della scena hanno confrontato A e B senza conoscere la chiave. Hanno visto le 64 inquadrature fisse, le 24 foto associate e quattro controlli identici. Le dieci viste ravvicinate, scelte per mostrare i dettagli, hanno una chiave e un conteggio a parte. Tutte le catture usano lo stesso orologio fermo. Restano fuori dal voto le altre 47 pose del catalogo e sei viste alle 17:30, usate per controllare anche la resa con il sole più basso.

Nella [prima prova](giudizi/prospetti-2026-12-28/1) (semi 382 e 461), a piedi i revisori hanno preferito la nuova versione 42 volte e la precedente 13, con 29 pareggi. Tutti e tre hanno preferito la precedente in quattro viste. A nord, nel centro storico e davanti al parcheggio di `piedi-collegamento-3`, i pixel semitrasparenti delle ringhiere lasciavano una trama a scacchi sul muro. Ora [solo le parti opache scrivono la profondità](../prospetti.md#balconi-vetri-e-androni). Dei 30 giudizi sui particolari, 8 preferivano la versione precedente. Oltre alla trama sui ferri, mancavano soglie, pulsantiere e maniglie negli androni. La seconda versione li ripristina e adatta la cornice alla curva dei portoni ad arco.

### Risultato dopo la correzione dei parapetti

Gli stessi revisori hanno riesaminato tutte le coppie in un nuovo ordine e con le lettere riassegnate (semi 501 e 563). Tutti e 12 i giudizi sui controlli sono pari con voti uguali. I revisori sono istanze dello stesso modello e avevano già visto parte delle immagini. I voti delle due prove vanno letti separatamente. Resta da svolgere la prova prevista in [#73](https://github.com/CarloLucibello/Cosenza3d/issues/73) con chi conosce la città.

| Viste | Giudizi | Voto prima | Voto dopo | Preferita la nuova | Preferita la vecchia | Pari |
|---|---:|---:|---:|---:|---:|---:|
| A piedi, 28 | 84 | 4,21 | 4,83 | 52 | 1 | 31 |
| Con foto, 24 | 72 | 3,42 | 3,44 | 2 | 0 | 70 |
| In volo, 12 | 36 | 5,50 | 5,50 | 0 | 0 | 36 |
| Particolari scelti, 10 | 30 | 3,47 | 5,17 | 30 | 0 | 0 |

**Il guadagno si vede a piedi.** In 17 pose su 28 tutti e tre i revisori preferiscono la nuova versione. In `piedi-collegamento-3` il giudizio è diviso, una preferenza a testa e un pari. Uno dei revisori distingue meglio i corrimani precedenti sul fronte basso dietro il parcheggio. Nelle altre pose nessuno preferisce la versione precedente. **In volo e nei confronti con foto il risultato rimane incerto.** Le dieci viste scelte documentano il dettaglio da vicino e non rappresentano l'intera città.

Su 84 giudizi a piedi, materiali e rilievo delle facciate passano da 17 a 6 segnalazioni al primo posto e da 41 a 32 nei primi tre difetti. I vetri scendono da 29 a 23 nei primi tre, le aperture salgono da 15 a 17. Restano visibili file di finestre identiche, soglie sullo sterrato e vetrine con oggetti troppo schematici.

Per ricalcolare i risultati dai [giudizi della seconda prova](giudizi/prospetti-2026-12-28/2) esegui i due comandi.

```sh
npm run metro -- esito docs/strati/giudizi/prospetti-2026-12-28/2
npm run metro -- esito docs/strati/giudizi/prospetti-2026-12-28/2/vicino
```

### Verifica dopo la piazzetta dei Due Leoni

Dopo [#119](https://github.com/CarloLucibello/Cosenza3d/pull/119) abbiamo ripetuto le catture su `0a29daf` con e senza le nuove facciate. Per 60 viste fisse su 64 e per tutti e 10 i particolari, i file di entrambe le versioni sono identici a quelli della seconda prova. I tre revisori hanno riesaminato alla cieca le [quattro viste cambiate](giudizi/prospetti-2026-12-28/119) con il seme 677 e un controllo identico, giudicato pari da tutti.

Su `isonzo-scalinata`, `volo-corso-1` e `volo-storico-1` restano tutti pareggi. In `piedi-est-5` due revisori danno un pari e uno preferisce i vetri più scuri di prima dietro l’auto gialla. Sostituendo questi quattro confronti a quelli della seconda prova, a piedi si contano **52 preferenze per la nuova versione, 2 per la precedente e 30 pareggi**. Il voto medio passa da 4,21 a 4,82. I risultati degli altri gruppi restano invariati.

### Come ripetere le viste ravvicinate

Esegui i tre comandi su ciascuna build, cambiando la cartella di uscita. I nomi sono gli stessi della chiave, senza il prefisso `piedi-pc-` o `piedi-tel-`.

```sh
PHONE=1 node scripts/views.mjs .cache/tel "pietra=walk:-1157.99,-1899.56,44,21" "ferro=walk:-1157.99,-1899.56,317,15"
node scripts/views.mjs .cache/pc "cemento=walk:-1405.47,-2459.03,110,23" "laterizio=walk:-870.2,-3467.46,52,22" "tipo5-2=walk:-1453.25,-2478.00,105.57,18" "tipo2-1=walk:204.20,-252.90,146.86,18"
node scripts/views.mjs .cache/pc "passo=-961.25,268.63,-654.87,-1.66,-8" "portale=-2058.84,241.18,-2186.56,68.41,-8" "androne=-446.67,205.78,-2964.75,28.07,-8" "vicini=walk:-1013.5,-1840.43,68,24"
```

## Strade, scarpate e accessi, 28 dicembre 2026

Il riferimento è `fbca063` ([#120](https://github.com/CarloLucibello/Cosenza3d/pull/120)). A sinistra nelle tavole si vede la versione di partenza, a destra quella proposta. Le posizioni della camera e l'ora sono le stesse. A piedi, la quota della camera segue la superficie su cui si cammina.

- [Strade di collina](../volo/strati/scarpate.jpg). Il tratto a est, il guardrail sul lato a valle e il muro a monte nel centro storico. Su 50.863 [sezioni misurate](../suolo.md#pendenze-e-scarpate), 213 hanno ancora una pendenza estrema, contro le 1.546 iniziali. Sull'asse lo scarto assoluto medio dal rilievo a 1 m cresce di 1,7 cm.
- [Pianerottolo, scala e corrimani](../volo/strati/raccordi.jpg). Il generatore raccorda 292 aperture stimate su computer. La [prova di cammino](../accessi.md#controllo-ripetibile) percorre con le collisioni del gioco ciascuna delle 189 scale. Fra le 33.200 aperture considerate, quelle con un salto oltre 36 cm scendono da 733 a 563 sullo stesso terreno. Restano 709 punti impraticabili davanti alle soglie.
- [Parcheggi e autostazione](../volo/strati/stalli.jpg). La geometria delle auto rilevate permette di stimare [260 posti in 70 file](../stalli.md). Le corsie dei bus seguono le strade di OpenStreetMap. [Carico sul telefono](../prova-di-volo.md#strade-scarpate-e-accessi)

### Correzioni dopo le prove alla cieca

Tre agenti GPT-6 che non hanno costruito la scena hanno giudicato le 28 viste a piedi, 12 in volo e 24 accanto alla foto di riferimento, più quattro controlli identici. Le dieci viste scelte per mostrare i particolari hanno una chiave e un conteggio a parte. Restano fuori dal voto le altre 47 pose del catalogo, ricatturate per controllare anche il resto della città.

| Prova a piedi | Semi per le viste fisse e i particolari | Preferita la nuova | Preferita la precedente | Pari | Suolo al primo posto, prima e dopo |
|---|---|---:|---:|---:|---:|
| [Prima](giudizi/strade-2026-12-28/1) | 823 e 875 | 44 | 18 | 22 | 39 → 36 |
| [Seconda](giudizi/strade-2026-12-28/2) | 1031 e 1058 | 57 | 7 | 20 | 34 → 30 |
| [Terza](giudizi/strade-2026-12-28/3) | 1207 e 1237 | 54 | 4 | 26 | 32 → 29 |

Nella prima prova tutti e tre segnalavano ondulazioni sulla strada di `piedi-est-3`. La correzione ora attenua anche le gobbe su 7 m dove la pendenza media è modesta. All'autostazione si distinguono meglio i bordi delle corsie. Nella seconda prova restavano cavi senza sostegni visibili al tornante di `piedi-est-1` e pali fra gli alberi o sul margine della strada in pianura. La terza prova ha evidenziato un palo in mezzo all'incrocio di `piedi-ovest-2`. La versione proposta esclude i pali dalle superfici classificate come asfalto, cemento o lastre e usa le stesse quote al millimetro nel generatore e nelle collisioni del gioco.

### Risultato sulla versione proposta per le strade

Nella [quarta prova](giudizi/strade-2026-12-28/4) i semi sono 1423 e 1489. Gli stessi tre revisori hanno riesaminato tutte le immagini, con le lettere riassegnate e l'ordine cambiato. I 12 giudizi sui controlli identici sono pari e i voti coincidono. I revisori sono istanze dello stesso modello, già familiari con queste inquadrature. Le prove vanno lette separatamente. Resta la prova con chi conosce la città prevista in [#73](https://github.com/CarloLucibello/Cosenza3d/issues/73).

| Viste | Giudizi | Voto prima | Voto dopo | Preferita la nuova | Preferita la precedente | Pari |
|---|---:|---:|---:|---:|---:|---:|
| A piedi, 28 | 84 | 3,85 | 4,56 | 48 | 3 | 33 |
| Con foto, 24 | 72 | 3,61 | 3,63 | 1 | 0 | 71 |
| In volo, 12 | 36 | 5,67 | 5,67 | 0 | 0 | 36 |
| Particolari scelti, 10 | 30 | 2,97 | 4,33 | 27 | 1 | 2 |

**A piedi, in 15 viste su 28 tutti e tre preferiscono la nuova versione.** Le tre preferenze per la precedente si dividono fra il bordo che sfuma nella ghiaia in `piedi-est-1`, il cordolo che si interrompe in `piedi-est-2` e la distinzione fra carreggiata e piazzale all'autostazione in `piedi-collegamento-3`. Nei particolari scelti il dubbio riguarda la corsia di manovra in `vuoto`. In volo e accanto alle foto prevale il pari.

**L'obiettivo di dimezzare le segnalazioni del suolo resta lontano.** A piedi il suolo passa da 38 a 34 primi posti su 84 e da 69 a 73 citazioni fra i primi tre difetti. Restano tratti ripidi, margini a zigzag e gradini che finiscono sull'erba. Sulle 64 viste fisse i primi posti scendono da 69 a 65 su 192. Solo sui particolari scelti scendono da 13 a 7 su 30.

Nelle 24 coppie con foto il suolo rimane al primo posto 4, 5 e 5 volte per i tre revisori. La soglia di [#16](https://github.com/CarloLucibello/Cosenza3d/issues/16) è al massimo 3. Almeno due revisori segnalano ancora il Campo Scuola, la scala di Sant'Agostino, le banchine di Vaglio Lise, i terrazzamenti sotto la torre del Castello e Piazza Bilotti.

Le verifiche successive riguardano [Sant’Agostino, Castello e Piazza Bilotti](../places/scale-terrazze.md) e [Campo Scuola e Vaglio Lise](../places/pista-banchine.md). Per aggiornare il conteggio complessivo occorre ripetere la prova sulle 24 coppie.

Per ripetere i due conteggi e le dieci viste aggiuntive, usa i comandi seguenti. Per le catture cambia la cartella di uscita fra una build e l'altra. La chiave aggiunge il prefisso `piedi-` ai nomi dei particolari, comprese le tre viste dall'alto.

```sh
npm run metro -- esito docs/strati/giudizi/strade-2026-12-28/4
npm run metro -- esito docs/strati/giudizi/strade-2026-12-28/4/vicino
node scripts/views.mjs .cache/particolari "otto=-1385.30,261.66,-1764.27,160.86,-42.00" \
  "otto-piede=walk:-1382.81,-1757.09,135.86,-18.00" \
  "sei=-7.34,228.46,-1782.10,169.49,-42.00" \
  "sei-piede=walk:-5.95,-1774.62,144.49,-18.00" \
  "terminale-piede=walk:-525.31,-1531.52,-120.96,-18.00" \
  "vuoto=-50.20,237.73,-1055.20,-180.00,-42.00" \
  "scala=walk:-1157.75,-1919.45,303.4,6" \
  "ovest=walk:-1158,-1910,314,-5" \
  "salita=walk:-1275,449,70,-7" \
  "discesa=walk:-1230,434,252,-9"
```

## Margini della strada e percorsi fino alle soglie, 29 dicembre 2026

Le tavole usano la stessa inquadratura e la stessa ora su `279fea7` e sulla build proposta.

- Su 8.921 tratti campionati l’asfalto può proseguire a raso nel piazzale, accostarsi a un marciapiede modellato o finire contro la banchina. La regola dà un bordo più regolare sulle strade di collina. [Viste dei margini](../volo/strati/margini-asfalto.jpg) · [Dati e regole](../suolo.md#il-margine-della-carreggiata)
- Su computer le scale passano da 189 a 200 e le aperture servite da 292 a 304. Tre raccordi a raso coprono in tutto 9,9 m. Il collaudo con le collisioni compresse percorre le 200 scale su entrambi i profili, con un salto massimo di 26 cm. Restano 551 soglie stimate oltre 36 cm. [Viste degli accessi](../volo/strati/margini-accessi.jpg) · [Controllo ripetibile](../accessi.md#controllo-ripetibile)

### Prove alla cieca e correzioni

Un revisore indipendente ha confrontato le 64 viste fisse con la base `11ad67d`, prima dell’integrazione delle modifiche agli alberi e alle leve touch. I quattro controlli identici hanno ricevuto voti uguali e un pari. Il suolo è il primo difetto in 15 viste a piedi su 28, contro 20 prima. Nelle 24 coppie con foto è il primo difetto in tre viste in entrambe le versioni. Il giudizio di un solo revisore dà un’indicazione sui margini. La prova con chi conosce la città resta in [#73](https://github.com/CarloLucibello/Cosenza3d/issues/73).

| Prima prova | Viste | Voto prima | Voto dopo | Preferita la nuova | Preferita la precedente | Pari |
|---|---:|---:|---:|---:|---:|---:|
| A piedi | 28 | 5,18 | 5,64 | 14 | 3 | 11 |
| Con foto | 24 | 4,71 | 4,67 | 0 | 1 | 23 |
| In volo | 12 | 6,17 | 6,17 | 0 | 0 | 12 |

La foto del Municipio mostra un cordolo sotto i dissuasori. La modifica ha ripristinato il trattamento fotografico in quel tratto e aggiunto una fascia minerale stretta ai margini vicini alle pareti. La regola per gli accessi ha scartato una fascia di lastre che avrebbe attraversato un piazzale già asfaltato.

Il revisore ha poi ricontrollato otto viste con lettere riassegnate. Nelle due coppie con foto e nei due controlli ha dato pari. Nelle sei viste a piedi si contano tre preferenze per versione. L’isola vicino a via Padre Giglio, il passaggio davanti ai negozi di via Ariosto e la curva da Corso Vittorio Emanuele II sono i tre casi in cui il trattamento precedente era più leggibile. I tre tratti usano quel trattamento con una transizione di 8 m verso il resto della strada. Sono state ricatturate anche le altre 47 pose fotografiche del catalogo per verificare la resa fuori dal campione.

Per ricalcolare i due conteggi usa i giudizi archiviati con i semi 1901 e 1961. Il secondo gruppo comprende le viste ritoccate e si legge separatamente.

```sh
npm run metro -- esito docs/strati/giudizi/margini-2026-12-29/1
npm run metro -- esito docs/strati/giudizi/margini-2026-12-29/2
```

Le pose delle tavole si ripetono con questi comandi su ciascuna build.

```sh
npm run metro -- cattura .cache/tavole viste piedi-est-2 piedi-est-3 piedi-nord-1
node scripts/views.mjs .cache/tavole \
  "raccordo-nord=walk:-1044.62,-2288.28,-115.34,-14" \
  "raccordo-ovest=walk:-2683.80,-257.21,139.34,-14" \
  "scala-marciapiede=walk:-997.96,-877.99,-117.24,-12"
```

## Facciate in rilievo, 29 dicembre 2026

I muri generici di tutta la città passano alle aperture in geometria mentre ci si avvicina. Le immagini affiancano le stesse pose su `c66a52c` e con i rilievi, alle 9 del 22 aprile. Si vedono la [finestra sopra la scala e i portoni nel vicolo](../volo/strati/facciate-rilievo-soglie.jpg), gli [stipiti di scorcio e l’arretramento delle vetrine](../volo/strati/facciate-rilievo-vetrine.jpg). Il [prospetto](../prospetti.md#rilievo-da-vicino) riporta i riferimenti per finestre, soglie e logge e le profondità stimate.

La revisione indipendente con le foto ha segnalato le ringhiere ripetute e la poca varietà dei vetri in via Galluppi, il fronte a griglia di piazza Loreto, il bugnato in via Isonzo e le campate della Cittadella del Volontariato. Sono punti da trattare nelle letture dei singoli fronti e nei materiali. Nelle prove a due ore del giorno è stato corretto l’annerimento dei portoni al sole campionando l’ombra esterna al filo del muro.

Il confronto comprende le 64 viste del metro e le 47 pose fotografiche fuori dal campione. Nel metro le differenze più estese si vedono a piedi in `piedi-ovest-4` e `piedi-storico-2`. Riducendo le viste a 640 × 400, lo scarto medio sui tre canali raggiunge almeno 12 livelli su 255 nel 12,1% dei pixel della prima vista e nel 10,2% della seconda. Nelle viste in volo lo stesso conteggio arriva al massimo all’1,0% in `volo-nord-1`.

```sh
npm run metro -- cattura .cache/metro
npm run metro -- cattura .cache/tavole viste piedi-storico-2
node scripts/views.mjs .cache/tavole \
  "scala=walk:-997.96,-877.99,-117.24,-12" \
  "lavanderia=walk:-1013.5,-1840.43,80,2" \
  "portale=-2058.84,241.18,-2186.56,68.41,-8"
```

[Misure su telefono emulato](../prova-di-volo.md#facciate-in-rilievo)

## Pavimentazioni continue, 29 dicembre 2026

I [contorni dei piazzali](../suolo.md#superfici-continue) coprono circa 23 ettari. Le tavole affiancano le stesse pose su `b6b8517` e sulla build con le pavimentazioni. Si vedono [l’asfalto sul terrazzo di Casali](../volo/strati/piazzali-casali.jpg), [la graniglia all’ingresso del cimitero](../volo/strati/piazzali-cimitero.jpg) e [i giunti allineati della piazza a nord](../volo/strati/piazzali-riquadri.jpg). La maglia dei giunti è stimata.

Tre revisori hanno giudicato alla cieca le 64 viste e quattro controlli identici. Tutti preferiscono il nuovo accesso al cimitero, dove il fondo continuo arriva ai gradini. I pareri sul Palasport sono divisi. In `piedi-nord-2` due revisori preferiscono la grana della base. Dopo la prova si conserva parte di quella grana sull’asfalto e si ricatturano tutte le viste. Nella serie definitiva 48 immagini su 64 sono identiche alla base. I giudizi si riferiscono alla serie prima dell’ultima correzione.

| Viste | Giudizi | Preferita la nuova | Preferita la base | Pari | Suolo come primo difetto, prima → dopo |
|---|---:|---:|---:|---:|---:|
| Con foto | 72 | 4 | 1 | 67 | 14 → 11 |
| A piedi | 84 | 0 | 2 | 82 | 49 → 50 |
| In volo | 36 | 0 | 0 | 36 | 10 → 10 |

Nelle 24 coppie con foto, i tre conteggi individuali del suolo al primo posto passano da 5, 4 e 5 a 5, 3 e 3. La soglia di [#16](https://github.com/CarloLucibello/Cosenza3d/issues/16), tre casi al massimo per revisore, resta da raggiungere. I 12 controlli ricevono voti uguali e preferenza pari. La [chiave e i voti](giudizi/piazzali-2026-12-29/) si rileggono con `npm run metro -- esito docs/strati/giudizi/piazzali-2026-12-29`.

```sh
node scripts/views.mjs .cache/tavole \
  "casali=826,277,191,63,-15" \
  "cimitero=1350,358,-546,253,-11" \
  "riquadri=walk:-1442,-4255,53,-5"
```

[Misure su telefono emulato](../prova-di-volo.md#pavimentazioni-continue)

## Verde basso, 29 dicembre 2026

Le masse di arbusti, le siepi e le bordure usano le 215 maschere AGEA 2024 e le altezze basse del LiDAR. I contorni che entrano in gioco coprono 15,3 ettari. [Generatore](../alberi.md#siepi-bordure-e-arbusti)

Le tavole affiancano le stesse pose su `da00cf5` e sulla build proposta. [Viale Mancini](../volo/strati/verde-mancini.jpg) · [Busento](../volo/strati/verde-busento.jpg) · [Pendio della zona di collegamento](../volo/strati/verde-collegamento.jpg)

Un revisore indipendente ha giudicato sei coppie alla cieca, tre con una foto di riferimento. Ha preferito la proposta a Mancini e la base in tre viste, con due parità. Ha segnalato bordure troppo squadrate, arbusti sul pavimento e masse geometriche sulla scarpata. Dopo il giudizio il generatore verifica le classi del suolo e gli scarti di quota e riempie le fasce di getti sagomati. A viale Magna Grecia il filtro recupera l’apertura dello spartitraffico. La fascia oltre la carreggiata nella foto resta leggibile solo in parte.

Il controllo sull’ortofoto ha usato sei riquadri fuori dai tratti rifiniti. La copertura è più fitta sul pendio a est e nella zona di collegamento. Nei riquadri del Corso e del nord il filtro finale scarta tutti i candidati, compresi quelli che ricadevano sulla pavimentazione in gioco. L’ortofoto ha guidato anche il rilevatore, mentre le foto da terra hanno permesso di controllare forma e altezza apparente.

Nelle 64 viste fisse, 37 JPEG coincidono con la base. Gli scarti più estesi sono in `piedi-est-1` e `piedi-collegamento-2`. Riducendo le immagini a 640 × 400, una differenza media di almeno 12 livelli RGB su 255 riguarda il 2,1% e l’1,7% dei pixel.

```sh
node scripts/views.mjs .cache/verde \
  "mancini=walk:-306.3,-1397.9,350,-6" \
  "busento=-51,256,-223,318,-39"
```

[Misure su telefono emulato](../prova-di-volo.md#verde-basso)

## Sosta e accessi, 29 dicembre 2026

[Tre confronti prima e dopo](../volo/strati/sosta-accessi.jpg) rispetto a `98ad09a`. In alto l’auto scorre lungo il fronte e libera il portone ad arco. Nelle altre due viste si apre un passaggio fino al marciapiede di 4,6 e 2,5 m. Le [regole della sosta](../auto-e-arredo.md#sosta-davanti-alle-aperture) spostano 375 auto. Il [controllo a piedi](../accessi.md#dalla-soglia-al-marciapiede) trova 105 collegamenti in più sulle 2.352 aperture verificate.

Per ripetere le inquadrature, i parametri di [`captureViews`](../../scripts/views.mjs) con `photographic: true` sono i seguenti.

| Vista | X, Y, Z, azimut, inclinazione | Campo verticale | Dimensioni |
|---|---|---:|---:|
| In alto | −996,33240 · 235,09554 · −2378,36093 · 128,76809 · −23 | 55° | 1056 × 594 |
| Al centro | −477,73279 · 234,21780 · −1324,38595 · 48,91113 · −12 | 57° | 890 × 530 |
| In basso | −318,89385 · 238,71194 · −335,77683 · −130,97195 · −12 | 57° | 890 × 530 |

### Critica indipendente

Sulle 64 viste fisse, 46 JPEG coincidono con la base. In 15 viste cambia almeno un pixel di 20 livelli su 255 o più in almeno un canale RGB. Gli scarti maggiori sono in `piedi-corso-1` (0,97% dei pixel) e `piedi-ovest-4` (0,21%). Nelle sei pose fotografiche aggiuntive, provate anche da vicino e da lontano, lo scarto più esteso è nella vista di via Galluppi dall’alto arretrata di 20 m (0,60%).

Tre agenti Luna estranei alla modellazione hanno confrontato foto e gioco per via degli Stadi 140, Città 2000 e via Galluppi. Hanno poi giudicato alla cieca due serie mirate, ciascuna con 12 coppie e 2 controlli identici. Le prime 12 sono viste ravvicinate, le altre 12 hanno un campo più largo per valutare l’intera fila di auto. Le due serie comprendono anche angoli diversi dello stesso luogo.

| Serie | Preferenze per la modifica | Preferenze per la base | Pari |
|---|---:|---:|---:|
| Ravvicinate | 4 | 4 | 16 |
| Più larghe | 5 | 5 | 14 |

La tabella considera i due revisori che hanno dato pari in tutti i controlli. Il terzo ha preferito B in tutti e quattro i controlli. Sulle coppie rimanenti ha dato rispettivamente 5, 3 e 4 preferenze nella prima serie e 5, 4 e 3 nella seconda, nello stesso ordine della tabella.

**Il giudizio visivo non dimostra un aumento del realismo.** Un accesso più visibile può lasciare l’auto più in primo piano e meno allineata alle vicine. Restano evidenti la ripetizione delle carrozzerie e i vetri molto scuri. Nei casi di apparente sovrapposizione si sono controllate le sagome in pianta. Fra le auto spostate e le altre, il minimo distacco misurato sugli assi delle carrozzerie è di 30,2 cm.

[Misure nei voli guidati e liberi su telefono emulato](../prova-di-volo.md#sosta-davanti-alle-aperture)
