# Stalli nei piazzali

La build legge **97 file per 354 posti** da [`public/data/stalli.json`](../public/data/stalli.json). Per ogni fila il file indica il punto di partenza, il versore, la lunghezza, la semiprofondità e il passo fra le strisce. Le misure in metri sono stimate per il gioco.

## Riferimenti

- Posizioni e orientamenti sono quelli della tabella delle strade della versione v0.0.95. Erano stimati dalle file di auto sull’ortofoto © AGEA del 23 e 29 giugno 2024 (CC BY 4.0). Le corsie provengono da OpenStreetMap (ODbL 1.0). [Fonti](../public/data/README.txt)
- Nello [scorcio del piazzale](riferimenti/quartieri-ovest.json) `qc-267081` (QuiCosenza, pubblicato il 10 agosto 2025) si vedono linee bianche consumate sull'asfalto. La posizione precisa della foto è incerta. Lo [scorcio di via Popilia](riferimenti/moderna-urbana.json) `popilia-piazzale-residenziale` (caricato il 23 febbraio 2023) mostra l'orientamento delle auto rispetto alle case.
- La foto storica dell’autostazione `autostazione-fila` del 2 agosto 2008 mostra le banchine degli autobus. Nella vista `piedi-collegamento-3` le corsie parallele sono riservate ai bus secondo OpenStreetMap. Sul lato ovest del piazzale ci sono due file di stalli, da cinque e quattro posti. [Foto](riferimenti/quartieri-esterni.json)

## Dalle auto alle righe

Il generatore della v0.0.95 cercava almeno tre auto distinte affiancate, distanti da 4,6 a 24 m fra i centri delle due estreme. Adattava il passo fra le strisce da 2,3 a 3,1 m e poteva colmare un solo posto vuoto interno. [Generatore originale](https://github.com/CarloLucibello/Cosenza3d/blob/d1b9ee404c33e53f410241d3f552abf3a3a4573f/src/stalli.ts)

Le auto selezionate avevano un orientamento perpendicolare alla fila entro circa 8° e il centro entro 55 cm dall’asse. La profondità delle file va da 4,8 a 5,4 m.

La stima controllava cinque punti su ciascun posto e divisorio. Cercava asfalto fuori da marciapiedi, edifici, barriere e pavimenti fatti a mano, ad almeno 35 cm dalle strade e con pendenze campionate entro il 12%. I piazzali piccoli e discontinui possono sfuggire alla stima. [Carta del suolo](suolo.md)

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
