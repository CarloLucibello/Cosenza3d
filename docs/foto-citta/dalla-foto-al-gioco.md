# Castello, San Gaetano, Corso e ponti rifatti sulle foto

Prova dei passi [2, 4, 5, 7 e 8 della #156](README.md) con le foto già in catalogo, senza nuove riprese. Piazza Loreto e via Misasi restano intatte: servono al confronto fra i metodi.

![Foto, prima e dopo: Castello, San Gaetano, ponte dei Pignatari, ponte Alarico](../volo/dalla-foto-al-gioco/luoghi.jpg)

![Foto, prima e dopo: piazza Kennedy, Corso Mazzini, piazza XI Settembre](../volo/dalla-foto-al-gioco/corso.jpg)

La foto del ponte dei Pignatari è del 2008–2009: l’ocra di allora oggi è [grigio chiaro](../ponti.md).

## Che cosa è cambiato

| Dove | Che cosa | Scheda |
|---|---|---|
| Castello | Fronte nord, corte, torre, passerella e salita su undici foto con posa misurata | [Castello](../castello.md) |
| San Gaetano | Chiesa, scalinata, botteghe e case accanto. Le quote distavano dalle foto fino a 1,31 m, ora al massimo 0,20 m | [Fronti storici](../places/fronti-storici.md#san-gaetano) |
| Corso Mazzini, da via Isonzo a piazza Kennedy | Pavimento, piani terra, vetrine, tende, sculture e arredo, con piazza XI Settembre | [Corso](../places/corso-mazzini.md#da-via-isonzo-a-piazza-kennedy) |
| Santa Teresa, ponte Alarico, ponte dei Pignatari | Facciata, archi e oculi, parapetti, la strada e la scala sotto il ponte | [Santa Teresa](../places/santa-teresa.md) · [Ponti](../ponti.md) |
| Piazza della Riforma | Le onde colorate anche davanti al chiosco | [Riforma](../places/piazza-della-riforma.md) |
| Tutta la città | Tinte, persiane e parapetti dei muri senza foto seguono le frequenze contate sulle foto | [Tinte](../prospetti.md#tinte-contate-sulle-foto) |
| Strumenti | `npm run ciclo`, `tratto` e `prima-dopo` | [Un giro](README.md#un-giro) |

## Giudizio alla cieca

Ogni agente ha giudicato luoghi costruiti da altri: foto e due catture in ordine sorteggiato, con alcuni controlli identici. Il secondo turno segue le correzioni nate dal primo.

| Turno | Che cosa | Nuova | Vecchia | Pari | Media prima → dopo |
|---|---|---:|---:|---:|---|
| 1 | Corso e San Gaetano | 13 | 0 | 0 | 3,4 → 7,2 |
| 1 | San Gaetano, Santa Teresa, ponti, tinte | 27 | 13 | 17 | 4,8 → 5,5 |
| 2 | Castello, San Gaetano e foto riservate | 14 | 0 | 0 | 3,4 → 7,0 |
| 2 | Corso, Santa Teresa, ponti, tinte | 31 | 12 | 13 | 4,8 → 5,8 |

- **I luoghi rifatti migliorano nettamente.** Nell’ultima riga le 29 viste con foto passano da 4,0 a 5,8.
- **Le tinte generate quasi si equivalgono.** Nelle 20 viste a piedi senza foto la nuova vince 10 volte e perde 8, da 5,6 a 5,7.
- **Il traguardo di 7 accanto alle foto riservate non è raggiunto.** Sei foto riservate danno in media 6,5, contro 3,5 di prima. Alcune hanno guidato le ultime correzioni e per la prossima prova ne servono di nuove.
- **Il giudizio è cieco solo in parte.** Entrambi i giudici del secondo turno hanno intuito quale versione fosse nuova, dai dettagli e dai titoli dei commit. Nel primo turno i controlli identici si riconoscevano dal file.

Dopo il secondo turno sono stati corretti i vasi che sporgevano dai parapetti pieni, l’anca della statua di Ettore e la casa accanto a San Domenico. Il pavimento della Riforma resta più chiaro che nella foto del 2018, perché quella più recente lo mostra schiarito. Un tentativo di spegnere i verdi non migliorava le viste ed è stato tolto.

## Metri

| Tratto | Fronti | Verificati | Descritti a mano | Stimati |
|---|---:|---:|---:|---:|
| San Gaetano | 231 m | 12 | 83 | 136 |
| Corso Mazzini | 1.645 m | 0 | 1.580 | 66 |

Il Castello non ha una sagoma fra gli edifici e resta fuori dal conto. Venti sue quote sono ricontrollate da un test. Quote e controlli usano le stesse foto: per una verifica indipendente servono riprese sul posto.

## Tempi e peso

Dal primo all’ultimo commit sono passate circa tre ore e mezza, il 30 dicembre 2026, con tre agenti in parallelo. Un giro di confronto su una piazza richiede circa 20 s contro il minuto della città completa, a cui vanno aggiunte le catture. La revisione umana della PR resta da misurare.

| Scena da telefono | Prima | Dopo | Limite |
|---|---:|---:|---:|
| Triangoli, centro | 921.058 | 936.394 | 1.420.000 |
| Triangoli, Corso | 1.301.623 | 1.342.634 | 1.420.000 |
| Geometrie, Corso | 114 MB | 116 MB | 120 MB |
| Texture, Corso | 129 MB | 132 MB | 204 MB |

La colonna «dopo» comprende gli edifici aggiunti dalla #176, che da soli valgono circa 7.000 triangoli e 1 MB sul Corso. Senza di essi la somma dei file in `dist/` passa da 272,0 a 279,6 MB. L’ombra ambientale ora legge otto profondità per pixel invece di quattro, per non segnare le giunte del lastricato. Sulla RTX 5090 il fotogramma resta a circa 2,1 ms, su un telefono reale il costo non è misurato.

## Che cosa resta

- **Castello:** il fondo delle arcate è scuro e piatto, la scarpa della torre è troppo larga, l’ocra passa al grigio lungo una linea netta.
- **Piazza Kennedy:** la sagoma del palazzo a est è spostata di circa 2 m e il ciclo ne ferma la misura.
- **Riforma:** le onde fra X −620 e −610 sono stimate.
- **Ponte dei Pignatari:** il bordo fra asfalto e pavimento è a zigzag. Gradini e larghezza della scala sono stimati.
- **Via Galluppi:** la posa di `galluppi-alto` è probabilmente rovesciata e il colore della casa ocra resta stimato.
- **Stazione di Casali:** mancano il pietrisco e le mensole della pensilina.
- **Strumenti:** l’anteprima del tratto non comprende l’arredo del Corso e `confronti` ignora `PHONE=1`.

Cinque foto sono uscite dal catalogo perché possibili schermate di Street View: `qc-227659`, `kennedy-assi-2026`, `qc-219587`, `qc-115169` e `kennedy-monumento-2026`.
