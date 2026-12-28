# Stalli nei piazzali

La build ricava **70 file e 260 posti** dalle [auto in sosta](auto-e-arredo.md#dove-sono-le-auto) che restano nella scena. Le strisce sono una ricostruzione grafica. Colore, usura e misure dei singoli stalli sono stimati e non danno indicazioni sulla disciplina della sosta.

## Riferimenti

- Posizioni e orientamenti vengono da `public/data/auto.bin`, ricavato dall'ortofoto © AGEA del 23 e 29 giugno 2024 (CC BY 4.0). Le corsie provengono da OpenStreetMap (ODbL 1.0). [Fonti e registrazione](../public/data/README.txt)
- Nello [scorcio del piazzale](riferimenti/quartieri-ovest.json) `qc-267081` (QuiCosenza, pubblicato il 10 agosto 2025) si vedono linee bianche consumate sull'asfalto. La posizione precisa della foto è incerta. Lo [scorcio di via Popilia](riferimenti/moderna-urbana.json) `popilia-piazzale-residenziale` (caricato il 23 febbraio 2023) mostra l'orientamento delle auto rispetto alle case.
- La [foto storica dell'autostazione](riferimenti/quartieri-esterni.json) `autostazione-fila` (2 agosto 2008) mostra le banchine degli autobus. Nella vista `piedi-collegamento-3` le corsie parallele sono riservate ai bus secondo OpenStreetMap. Solo sul lato ovest del piazzale si ricavano due file di auto, da cinque e quattro posti. Pensiline e autobus restano da modellare.

## Dalle auto alle righe

[`src/stalli.ts`](../src/stalli.ts) cerca almeno tre auto distinte affiancate, anche di verso opposto. Esclude quelle aggiunte a mano o a caso. La distanza fra i centri delle due estreme va da 4,6 a 24 m. Il passo viene adattato alla distanza, partendo da 2,6 m e accettando da 2,3 a 3,1 m. Si può colmare un solo posto vuoto interno. La fila finisce mezzo passo dopo l'ultima auto.

Le auto devono essere perpendicolari alla fila entro circa 8°, con il centro entro 55 cm dall'asse. La profondità della fila va da 4,8 a 5,4 m. Gli ingombri proiettati devono lasciare 9 cm dal centro delle righe. Due file adiacenti lasciano almeno la larghezza di una riga fra i bordi.

Sul centro di ogni posto e su ciascun divisorio si controllano cinque punti. Devono cadere sull'asfalto della [carta del suolo](suolo.md) a 2 m, fuori da marciapiedi, edifici, barriere e pavimenti dei luoghi modellati a mano, ad almeno 35 cm dalle strade. Si scartano pendenze campionate superiori al 12%. Questi controlli possono perdere piazzali piccoli e discontinui.

[`src/roadSurface.ts`](../src/roadSurface.ts) aggiunge un segmento per fila alla tabella stradale. Il tipo negativo lo distingue da una strada e l'ultimo campo contiene il passo. Lo [shader](../src/roadShader.ts) disegna righe larghe 11 cm direttamente sul terreno, attenuate fra 80 e 180 m. Non occorrono nuove mesh o texture. Le 247 corsie di manovra (`service=parking_aisle`) e le 18 corsie riservate ai bus (`highway=service`, `access=no`, `bus=yes`) si raccordano al piazzale a raso, senza cordoli continui. Due righe consumate segnano il limite delle corsie per i bus. La loro posizione è stimata dalla larghezza della via.

## Passaggio sul marciapiede

[`src/arredo-strada.ts`](../src/arredo-strada.ts) tiene i pali fuori dagli stalli e dalle corsie di manovra. Per collocare un cassonetto o un bidone controlla alle due estremità che resti un metro di marciapiede dietro il contenitore. Il metro è una scelta per il gioco. Nella scena per computer restano **205 cassonetti e 85 bidoni**. Prima della verifica dello spazio libero, nella prima prova con i nuovi marciapiedi se ne contavano rispettivamente 854 e 304. Il telefono mostra solo i cassonetti fra i due tipi.

La posizione degli arredi generati è cambiata con questa revisione. Il seme per i contenitori e i pali ora dipende dagli estremi della strada. Modificare un marciapiede in un quartiere non rimescola gli arredi dei quartieri successivi.

## Controlli

```sh
node --experimental-strip-types --test tests/stalli.test.mjs
npm run build
node scripts/views.mjs .cache/stalli "fila=-1385.30,261.66,-1764.27,160.86,-42" "piedi=walk:-1382.81,-1757.09,135.86,-18" "terminal=walk:-487.13,-1521.22,293.59,4.44"
```
