# Suolo

Il terreno attorno a chi gioca non è più la foto sfocata generata dai vettori: ogni quadrato di 2 m ha una classe, e la classe dà colore, grana e rilievo. Le strade seguono la classe accanto: cordolo dove c'è un marciapiede o un cortile pavimentato, bordo sfaldato dove c'è erba o terra.

## Le classi

Il file `public/data/suolo.webp` (670 kB, senza perdita) ha un byte per quadrato di 2 m su `cityTile`, righe da nord a sud. Si legge con `groundReader` di `src/classi.ts`, e in Node con `readClasses()` di `scripts/suolo-leggi.mjs`.

| Bit | Contenuto |
|---|---|
| 0–2 | classe: `ignoto` (centro del quadrato dentro una casa), `asfalto`, `lastre`, `cemento`, `ghiaia`, `terra`, `erba`, `incolto` |
| 3–6 | distanza con segno dal muro più vicino, `wallDistance()`: dentro a passi di 40 cm, fuori a passi di 25 cm fino a 75 cm |
| 7 | grande campo sportivo (oltre 400 m², da OpenStreetMap): tiene il verde saturo del foglio |

Fonti, nell'ordine in cui pesano: strade, marciapiedi, fiumi e case del gioco; ortofoto AGEA 2024 (0,46 m/px) letta per colore e texture su pixel di 1 m, con le stesse correzioni dell'alone di `scripts/colori.py`; aree di OpenStreetMap (parcheggi, campi, piazze, parchi, cantieri, ferrovia) da `.cache/osm`. Il colore dell'ortofoto si confronta con 32 prototipi trovati con k-means e battezzati a occhio su ritagli di tutta l'area. Sotto alberi e ombre vale la classe del terreno più vicino, entro 14 m; il resto è terra all'aperto e cemento fra le case. Fra le case l'erba secca diventa cemento, e l'asfalto lontano dalle strade o troppo scuro (ombra) viene riletto dai vicini. Asfalto, lastre e cemento non stanno su più di 18° (pendenza su 6 m del terreno del gioco, letto con `scripts/suolo.mjs`): sulla scarpata vale la classe del terreno vegetale o nudo più vicino entro 20 m, altrimenti «incolto». Sopra i 40°, a meno di 6 m da una strada o da una casa, è un muro di sostegno: resta cemento, con le strisce dell'acqua che scola. Le strade disegnate non cambiano. Su 1,46 milioni di quadrati oltre 18°, la quota pavimentata passa dal 7,3 % al 2,1 % (resta sotto le strade e sui muri); 120 mila quadrati (48 ha, 1,7 % dell'area) cambiano classe. Le isole sotto 80 m² spariscono.

Per rigenerarlo: `uv run --script scripts/suolo-classi.py` (un minuto, scarica da AGEA i tasselli mancanti in `.cache/agea`, 25 MB per tutta l'area). Con `--debug` lascia in `.cache/suolo/` le classi senza i bit alti. Le mappe di dettaglio si rifanno con `uv run --script scripts/suolo-dettagli.py`.

## Il materiale

`src/suolo.ts`, per i fogli vicini:

- Il raster è una texture da 8 bit (6,9 MB), letta con quattro `texelFetch`. I confini fra quadrati seguono il rumore e la mappa di dettaglio: macchie con bordo spezzato, non una scala.
- Colore: albedo lineare della classe, con macchie di metri; il foglio dice solo quanto il punto è più chiaro o scuro della media della sua classe (ombre, chiome, zone secche). Oltre 450 m basta una lettura del raster e niente grana.
- Grana: `suolo-dettaglio.webp`, quattro mappe grigie CC0 da 512 px (prato, erba secca e terra, ghiaia, asfalto e cemento), lette a tre scale (1,3 m, 4,7 m, 19 m). Su telefono una sola lettura a 2,6 m. Sui computer le stesse mappe danno il rilievo con le derivate dello schermo.
- Lastre: giunti ogni 50 cm, per quadrato un tono.
- Dove un muro tocca il suolo: fascia di terra e erbacce nei primi 12–60 cm, da `wallDistance`.
- I campi sportivi segnati nel bit 7 tengono il colore del foglio.
- Le strade appiattiscono la normale: i triangoli di 5 m del terreno non fanno più gradini nella luce.

`src/roadShader.ts` legge la classe accanto alla carreggiata (1,5 m oltre il bordo):

| Accanto | Bordo |
|---|---|
| asfalto, lastre, cemento, casa | cordolo basso da 14 cm (pietre mancanti 1 su 25, qualcuna macchiata) o canaletta di cemento a filo |
| ghiaia, terra, erba, incolto | asfalto che si sfalda nella banchina |

L'asfalto ha inerti di 8–12 mm, rete di fessure fine nelle zone consumate, fessure lungo la corsia, corsie levigate dalle gomme e gocce d'olio presso il cordolo. In blocchi di 31 m ci sono rattoppi (rettangoli puliti di 1–4 m, anche due sovrapposti) e trincee dritte di 40–70 cm, lungo la corsia o di traverso, con la linea di sigillatura sui due bordi; i tombini stanno da un lato solo, contro il cordolo.

`src/marciapiedi.ts`: ogni via ha il suo pavimento (cemento, pietra in lastre da 50 cm, cemento vecchio, asfalto) con un tono per via; lo sporco si raccoglie lungo il cordolo.

## Limiti

- Il suolo sotto un bosco fitto è «erba»: si vede solo fra i tronchi, ma è più chiaro del vero.
- Strade sterrate non segnate in OpenStreetMap e campi in terra battuta (tennis) restano asfalto. L'asfalto chiaro e il cemento si confondono: i cortili hanno chiazze dell'uno e dell'altro.
- La registrazione dell'ortofoto sulle sagome è lasciata a zero: le strade coincidono entro 1–2 m, e il raster ha comunque quadrati da 2 m.
- Niente righe dei parcheggi: servirebbe l'orientamento di ogni piazzale.
- I bordi sfaldati e le fasce sono nel piano: sui pendii forti seguono i triangoli da 5 m del terreno.
- Il campo sportivo e il verde saturo si riconoscono solo dove OpenStreetMap ha un `leisure=pitch` di oltre 400 m².
- Piazza Duomo, Corso Mazzini, Corso Telesio e gli altri selciati fatti a mano non cambiano: li disegnano mesh e shader propri sopra il suolo.

## Misure

Un controllo a occhio su 60 ritagli (10 per zona: centro storico, Corso, collegamento, ovest, nord, est), ortofoto accanto alle classi: circa 8 su 60 hanno un errore in parte della scena (bosco letto come prato, sterrato come asfalto, campo di tennis come asfalto, piazzale chiaro come asfalto), nessuno è del tutto sbagliato. Otto punti dove i prati inventati dal vecchio foglio sono diventati cortili sono stati ricontrollati sull'ortofoto 2024: le classi erano giuste.

Telefono: +8 MB di texture, nessun triangolo né chiamata in più. Download nuovi: 670 kB di classi e 208 kB di dettaglio, meno i 221 kB di `asphalt.webp`, che non serve più. Campionatori del programma del terreno vicino: 11 con l'ombra, 10 senza (`node scripts/campionatori.mjs`, anche con `PHONE=1`).
