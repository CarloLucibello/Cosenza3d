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

Sui fogli vicini `src/suolo.ts` interpola i colori dei quattro quadrati adiacenti del raster a 8 bit (6,9 MB). Se hanno tutti la stessa classe, calcola il materiale una volta sola. Da vicino la grana e il rumore rendono irregolari i confini. Lo spostamento dei pesi di interpolazione si annulla ai bordi della cella e si attenua fra 12 e 100 m dalla camera. In volo si conservano le quattro letture anche oltre i 450 m, così il passaggio a un solo quadrato non disegna scalini sulle colline.

- Il colore parte dall’albedo lineare della classe, con chiazze larghe qualche metro. Il foglio regola la luminosità rispetto alla media della classe. Il suo colore torna gradualmente dallo 0 al 20 % fra 40 e 170 m, fino al 55 % a 600 m.
- Nei passaggi aperti entro sagome di edifici la classe `ignoto` riceve un fondo minerale neutro. È una stima per coprire il colore del tetto, verificata a vista all’[ingresso del cimitero](riferimenti/cimitero.json) con `cimitero-ingresso-2026` del 3 aprile 2026.
- `suolo-dettaglio.webp` contiene quattro mappe grigie CC0 da 512 px (prato, erba secca e terra, ghiaia, asfalto e cemento). Fino a 4 m prevale la grana fine, ripetuta ogni 1,8 m, per distinguere fili e sassolini. Sul computer le altre due scale (circa 6,5 e 19 m) riprendono peso fino a 15 m e le derivate dello schermo danno il rilievo. Il telefono usa solo la prima lettura.
- `src/erba.ts` varia altezza, larghezza e colore dei ciuffi già presenti. I ciuffi più secchi e bassi si raccolgono in chiazze.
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

`src/marciapiedi.ts` assegna a ogni via un tono e un pavimento (cemento, pietra in lastre da 50 cm, cemento vecchio, asfalto). Lo sporco si raccoglie lungo il cordolo. Sulla [ciclabile di viale Mancini](riferimenti/mancini.json) i ciuffi lasciano libera anche la fascia laterale di 1,60 m già disegnata accanto al rosso. Il bordo e la segnaletica seguono `mancini-ciclabile` e `mancini-cordolo`. L’usura sulle tracce delle ruote e sulla vernice è stimata.

## Piazze e piazzali

`flagstones` in `src/suolo.ts` allinea le file di lastre attraverso i triangoli della piazza e rilegge la grana del cemento a due scale. Lo sporco segue i giunti, che si attenuano quando diventano più piccoli di un pixel. La fuga di 6 mm, lo smusso di 9 mm per lato e le macchie di pochi centimetri sono stime. Le foto servono da riferimento visivo.

- [Piazza Bilotti](riferimenti/bilotti.json). Le pose `bilotti-da-sud` (8 marzo 2026), `harris-in-fila` e `bilotti-cantiere` (pubblicate il 30 luglio e il 17 dicembre 2026) guidano il tono caldo e i giunti sfalsati. Si conserva la stima di 1,20 × 0,60 m per lastra e si omette il cantiere temporaneo. Il materiale sostituisce le due texture ripetute ogni 4,8 m.
- [Madonna di Lourdes](riferimenti/zona-nord-chiese.json). In `lourdes-ingresso` si distinguono i due grigi della scacchiera. Per ogni riquadro di 2 m si stimano cinque lastre da 40 cm per lato. La foto è stata caricata dalla diocesi nel dicembre 2017, quindi lo stato attuale del sagrato resta da verificare. Sul telefono si usa lo stesso piano di 12 × 24 m del computer, con 144 triangoli.
- [Valentini-Majorana](riferimenti/edifici-ovest.json). Da `vm-piazzale` (Comune di Castrolibero, caricamento di aprile 2025) si stimano masselli sfalsati di 22 × 13 cm. L’ortofoto AGEA 2024 dà l’estensione approssimata in due rettangoli allineati alla facciata, lasciando fuori l’aiuola a destra. Il verde dell’aiuola è ancora incompleto. Come al civico 140 di via degli Stadi, `src/roadShader.ts` disegna i masselli sul terreno e `src/coperto.ts` esclude gli alberi dai medesimi rettangoli.

Per conservare la distribuzione degli alberi, `src/citta.ts` forma l’elenco dei candidati prima di aggiungere i nuovi piazzali alla maschera dei pavimenti. `forest` estrae le caratteristiche di ciascun albero e poi lo scarta se ricade sul nuovo pavimento. Al Valentini-Majorana scompaiono due alberi sul computer. Tutti gli altri conservano posizione e aspetto, compresi i 31.859 sul telefono.

## Limiti

- Il suolo sotto un bosco fitto è «erba»: si vede solo fra i tronchi, ma è più chiaro del vero.
- Strade sterrate non segnate in OpenStreetMap e campi in terra battuta (tennis) restano asfalto. L'asfalto chiaro e il cemento si confondono: i cortili hanno chiazze dell'uno e dell'altro.
- La registrazione dell'ortofoto sulle sagome è lasciata a zero: le strade coincidono entro 1–2 m, e il raster ha comunque quadrati da 2 m.
- Niente righe dei parcheggi: servirebbe l'orientamento di ogni piazzale.
- I bordi sfaldati e le fasce sono nel piano: sui pendii forti seguono i triangoli da 5 m del terreno.
- Il campo sportivo e il verde saturo si riconoscono solo dove OpenStreetMap ha un `leisure=pitch` di oltre 400 m².
- Piazza Duomo, Corso Mazzini e Corso Telesio mantengono i propri selciati sopra il suolo.

## Misure

Un controllo a occhio su 60 ritagli (10 per zona: centro storico, Corso, collegamento, ovest, nord, est), ortofoto accanto alle classi: circa 8 su 60 hanno un errore in parte della scena (bosco letto come prato, sterrato come asfalto, campo di tennis come asfalto, piazzale chiaro come asfalto), nessuno è del tutto sbagliato. Otto punti dove i prati inventati dal vecchio foglio sono diventati cortili sono stati ricontrollati sull'ortofoto 2024: le classi erano giuste.

Sul telefono il raster e la grana occupano 8 MB di texture. Il download comprende 670 kB di classi e 208 kB di dettaglio. Le piazze riusano la stessa mappa di dettaglio. Il programma del terreno vicino usa 11 campionatori con l'ombra e 10 senza (`node scripts/campionatori.mjs`, anche con `PHONE=1`).
