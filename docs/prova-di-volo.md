# Prove di volo di Cosenza3d

Il percorso guidato dura 90 secondi. Le [prove su telefoni reali](#prove-su-telefoni-reali) si svolgono nel gioco pubblicato. Le misure con touch emulato descrivono il carico della scena su computer.

## Obiettivi

| Misura | Obiettivo |
|---|---:|
| FPS mediani su MacBook Pro M1 | 60 |
| FPS mediani su iPhone con Safari e su Android di fascia media con Chrome | almeno 30 |

In dieci minuti di volo non devono comparire blocchi né una crescita continua della memoria.

## Prima demo del 26 dicembre 2026

I test usano la versione statica servita da Vite su localhost, Chrome headless 159.0.8154.113 con Metal su Apple M1 Pro e un'area di rendering di 1440 × 900 pixel.

| Build | Durata | Fotogrammi | FPS mediani | p95 | Oltre 100 ms | Trasferimento iniziale |
|---|---:|---:|---:|---:|---:|---:|
| Prima demo, `349d421` | 90 s | 5.400 | 59,9 | 16,7 ms | 0 | 2,95 MB |
| Integrazione intermedia | 600 s | 36.000 | 59,9 | 16,7 ms | 0 | 2,98 MB |

Durante la prova prolungata il valore massimo è stato 50 ms. Dopo i primi 90 secondi i campioni ogni 15 secondi riportano 125 geometrie, 7 texture e da 66,1 a 67,9 MB di heap JavaScript. I dati non misurano la memoria totale del browser o della GPU. La prova precede le ultime rifiniture dei monumenti e la suddivisione in settori degli edifici. I tempi di avvio in locale dipendono anche dal carico del computer.

La versione integrata ha superato i sette test di `npm run check:world`. In 4.501 campioni della traiettoria la minima distanza verticale dal suolo è 30,12 m. Il margine minimo rispetto al maggiore tra terreno e ostacoli è 13,50 m, a 39,88 s.

Con `npm test` sono stati provati comandi, ritorno, mappa, interruzione, pausa e pannello delle prestazioni. Il collaudo touch usa Chrome con schermi simulati di 844 × 390 e 568 × 320. In verticale a 390 × 844 il volo resta fermo anche con un comando premuto. La rotazione in orizzontale lo fa riprendere.

## Centro storico rifinito

Misure sulla versione con case, boschi e monumenti nuovi, su Linux con NVIDIA RTX 5090, Chromium headless 156.0.8078.4 e la stessa area di 1440 × 900 pixel. La scheda grafica è molto più potente di quella di un telefono, quindi questi FPS non dicono nulla sui dispositivi mobili.

| Durata | Fotogrammi | FPS mediani | p95 | Massimo | Trasferimento iniziale |
|---:|---:|---:|---:|---:|---:|
| 90 s | 5.400 | 59,9 | 16,7 ms | 16,8 ms | 3,35 MB |
| 600 s | 36.002 | 59,9 | 16,7 ms | 16,8 ms | 3,35 MB |

Nella prova di dieci minuti, dopo i primi 90 secondi, l'heap JavaScript resta fra 66,7 e 68,1 MB, con 254 geometrie e 13 texture costanti.

| Triangoli disegnati, in migliaia | 0 s | 9 s | 18 s | 34 s | 46 s | 60 s | 75 s | 90 s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Telefono, prima | 688 | 652 | 591 | 478 | 443 | 391 | 638 | 670 |
| Telefono, dopo | 635 | 593 | 516 | 414 | 378 | 312 | 556 | 589 |
| Desktop, prima | 912 | 880 | 754 | 620 | 569 | 501 | 805 | 860 |
| Desktop, dopo | 976 | 914 | 716 | 584 | 513 | 566 | 846 | 865 |

Le chiamate di disegno arrivano al massimo a 185 su desktop e 202 con le impostazioni per telefono. Il margine minimo del percorso rispetto a terreno e ostacoli è 7,56 m, a 39,64 s.

## Luce e materiali fotografici

Il [confronto visivo](volo/materiali.jpg) affianca quattro viste della versione `1e3739f` e della nuova scena. La misura riguarda la nuova scena, con Chromium headless 156.0.8078.4 su Linux, RTX 5090 e viewport di 1440 × 900 pixel.

| Durata | Fotogrammi | FPS mediani | p95 | Massimo | Oltre 100 ms | Trasferimento iniziale |
|---:|---:|---:|---:|---:|---:|---:|
| 90 s | 5.400 | 59,9 | 16,8 ms | 16,8 ms | 0 | 4,35 MB |

Il primo fotogramma è arrivato dopo 1,35 s su localhost. I campioni a intervalli di 15 s hanno registrato 21 texture e fino a 1.244.883 triangoli. Il trasferimento iniziale è cresciuto di circa 1 MB rispetto alla precedente misura sullo stesso computer.

Sono passati i nove controlli del mondo, compresi quelli sulle collisioni degli argini e sul posizionamento di auto e lampioni. Gli edifici generici usano 314.792 triangoli. Il margine minimo del percorso resta 7,56 m a 39,64 s. Il collaudo desktop e touch emulato ha incluso il cambio di orientamento. I tempi della tabella si riferiscono al desktop.

## Corso Mazzini

Misure dopo l'aggiunta di [Corso Mazzini](places/corso-mazzini.md) all'area centrale, con lo stesso computer, browser e area di 1440 × 900 pixel della sezione precedente.

| Percorso | Fotogrammi | FPS mediani | p95 | Massimo | Oltre 100 ms | Triangoli, al massimo |
|---|---:|---:|---:|---:|---:|---:|
| Centro storico, 90 s | 5.396 | 59,9 | 16,8 ms | 83,3 ms | 0 | 1.665.776 |
| Corso Mazzini, 90 s | 5.396 | 59,9 | 16,8 ms | 83,2 ms | 0 | 1.316.429 |

Il trasferimento iniziale sale da 4,35 a 5,55 MB e il primo fotogramma arriva dopo circa 2 s su localhost.

| Triangoli disegnati con le impostazioni per telefono, in migliaia | 0 s | 9 s | 18 s | 34 s | 46 s | 60 s | 75 s | 90 s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Centro storico, prima | 819 | 779 | 693 | 588 | 543 | 478 | 742 | 778 |
| Centro storico, dopo | 910 | 883 | 806 | 729 | 693 | 625 | 1.113 | 1.152 |
| Corso Mazzini | 894 | 877 | 834 | 761 | 705 | 662 | 535 | 1.131 |

Dal Castello si vede anche il Corso, per questo il carico cresce negli ultimi secondi del volo sul centro storico. I palazzi lontani perdono infissi, vetri e ringhiere, sostituiti da un guscio scuro dietro le aperture: oltre 900 m su desktop e 230 m su telefono.

Sono passati i 15 controlli del mondo e il collaudo desktop, zona ovest e touch emulato. Il volo sul Corso mantiene almeno 7,28 m dagli ostacoli.

## Esplorazione a piedi

Il controllo del mondo percorre gli 823 metri dalla confluenza al Rendano con le collisioni attive. Verifica le scalinate, i due ponti della confluenza, gli ostacoli sul percorso, le cinque partenze sul Corso e le quattro a ovest. In Chromium il collaudo comprende il passaggio fra volo e camminata, la corsa, il cambio di zona dalla mappa, la pausa, l’interruzione della guida e le due leve a 568 × 320 con rotazione in verticale.

Per ripetere le inquadrature della passeggiata dopo la build, indica la distanza dalla partenza in metri.

```sh
node scripts/views.mjs docs/volo piedi-busento=piedi:79 piedi-telesio=piedi:184 piedi-duomo=piedi:471 piedi-rendano=piedi:822
```

## Città sul rilievo LiDAR

Misure del 27 dicembre 2026 su Linux con RTX 5090, Chromium headless 156.0.8078.4 e viewport di 1440 × 900 pixel. "Prima" è `main` a `14e82f9`, misurato sullo stesso computer.

| | Prima | Dopo |
|---|---:|---:|
| FPS mediani, p95 | 59,9 · 16,7 ms | 59,9 · 16,7 ms |
| Trasferimento iniziale | 10,54 MB | 11,56 MB |
| Triangoli, massimo dei campioni sul volo del centro | 3.341.087 | 3.237.587 |
| Heap JavaScript a 45 s | 279 MB | 320 MB |

L'avvio su localhost dura circa 0,4 s in più, su circa 3,2 s misurati con il profilatore attivo. Sul volo lungo il Corso un fotogramma su 5.393 ha superato i 100 ms.

Passano i 24 controlli del mondo e il collaudo desktop, a piedi e touch emulato. Il margine minimo del volo guidato è 9,25 m nel centro e 5,92 m sul Corso.

## Scena alleggerita per il telefono

Misure del 27 dicembre 2026 con le impostazioni da telefono: 844 × 390, touch emulato, Chrome headless su Apple M1 Pro. "Prima" è `main` a `bb2bdc3`, misurato subito prima sullo stesso computer.

| | Prima | Dopo |
|---|---:|---:|
| Chiamate di disegno, massimo sul volo del centro | 1.119 | 441 |
| Triangoli, massimo sul volo del centro | 3.131.936 | 1.567.416 |
| Chiamate di disegno, massimo sul Corso | 844 | 382 |
| Triangoli, massimo sul Corso | 2.602.834 | 1.350.324 |
| Chiamate nel fotogramma che ridisegna le ombre, massimo | 1.754 | 776 |
| Texture nella memoria GPU, stima | 437 MB | 201 MB |
| Geometrie nella memoria GPU, stima massima | 228 MB | 190 MB |
| Trasferimento iniziale | 11,50 MB | 7,66 MB |
| Avvio · blocco più lungo della pagina | 4,3 s · 1,6 s | 3,3 s · 0,6 s |
| Con la CPU rallentata 4 volte | 14,8 s · 5,1 s | 11,9 s · 2,2 s |

Le memorie sono calcolate da dimensioni e formati richiesti a WebGL. I tempi sono mediane di tre avvii, con altri programmi aperti sul computer.

| Triangoli disegnati, in migliaia | 0 s | 9 s | 18 s | 34 s | 46 s | 60 s | 75 s | 90 s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Centro storico, prima | 1.377 | 1.329 | 1.227 | 1.124 | 1.090 | 1.053 | 3.118 | 2.902 |
| Centro storico, dopo | 924 | 872 | 789 | 700 | 674 | 624 | 1.524 | 1.478 |
| Corso Mazzini, prima | 2.603 | 2.566 | 2.472 | 2.329 | 2.226 | 2.118 | 2.025 | 1.751 |
| Corso Mazzini, dopo | 1.340 | 1.335 | 1.237 | 1.112 | 1.101 | 1.042 | 974 | 1.136 |

| Oggetto | Da vicino | Da lontano | Soglia su telefono | Soglia su desktop |
|---|---|---|---:|---:|
| Terreno | maglia di 5 m | maglia adattiva, al massimo 1 m di scarto | 350 m | 900 m |
| Tetti, facciate e terrazze | settori da 250 m | blocchi da 1 km, stessi triangoli | 300 m | 700 m |
| Auto parcheggiate | modello completo | 38 triangoli, nascoste oltre 600 m (1.500 m su desktop) | 110 m | 260 m |

Oltre la soglia il terreno semplificato copre in parte le pavimentazioni sottili. Nelle [viste affiancate](volo/telefono.jpg) la differenza non si nota, perché l'ortofoto sottostante ha gli stessi colori.

## Meno chiamate di disegno

Misure del 27 dicembre 2026 con le stesse impostazioni da telefono. "Prima" è `main` a `56b151a`, con i marciapiedi.

| | Prima | Dopo |
|---|---:|---:|
| Chiamate di disegno, massimo sul volo del centro | 441 | 289 |
| Triangoli, massimo sul volo del centro | 1.565.844 | 1.447.625 |
| Chiamate di disegno, massimo sul Corso | 390 | 275 |
| Triangoli, massimo sul Corso | 1.383.736 | 1.235.318 |
| Chiamate nel fotogramma che ridisegna le ombre, massimo | 776 | 593 |
| Texture nella memoria GPU, stima | 203 MB | 203 MB |
| Geometrie nella memoria GPU, stima massima | 195 MB | 197 MB |
| Avvio · blocco più lungo della pagina | 4,6 s · 0,7 s | 4,0 s · 0,6 s |
| Con la CPU rallentata 4 volte | 15,6 s · 2,5 s | 15,2 s · 2,6 s |

I tempi sono mediane di quattro avvii alternati fra le due versioni. Le differenze sono piccole rispetto alla variabilità fra un avvio e l'altro: l'unione delle mesh non rallenta l'avvio.

| Triangoli disegnati, in migliaia | 0 s | 9 s | 18 s | 34 s | 46 s | 60 s | 75 s | 90 s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Centro storico, prima | 934 | 877 | 790 | 701 | 675 | 624 | 1.522 | 1.477 |
| Centro storico, dopo | 891 | 794 | 686 | 560 | 505 | 447 | 1.405 | 1.325 |
| Corso Mazzini, prima | 1.371 | 1.361 | 1.261 | 1.136 | 1.128 | 1.065 | 998 | 1.159 |
| Corso Mazzini, dopo | 1.227 | 1.198 | 1.186 | 1.059 | 1.070 | 987 | 892 | 1.005 |

- **Luoghi:** le mesh con materiali uguali, anche di colore diverso, sono unite in gruppi di 1 km. Il colore passa nei vertici.
- **Sassi dei fiumi:** divisi in settori da 250 m, nascosti oltre 400 m su telefono e 1.100 m su desktop.
- **Ponti:** ringhiere, lampioni e strisce sono divisi in settori e nascosti oltre 450 m su telefono e 1.500 m su desktop. Le strutture restano sempre visibili.
- **Fiumi:** divisi in tratti di circa 1,5 km, che escono dall'inquadratura ciascuno per conto proprio.

### Con i nuovi edifici della zona ovest

Le [scuole, le chiese, i distributori e le nuove facciate](places/edifici-ovest.md) restano nei limiti. Misure del 27 dicembre 2026, massimo fra i due voli:

| | Prima | Dopo |
|---|---:|---:|
| Chiamate di disegno | 289 | 292 |
| Triangoli | 1.447.625 | 1.485.417 |
| Chiamate nel fotogramma delle ombre | 593 | 594 |
| Texture, stima | 203 MB | 208 MB |
| Geometrie, stima | 197 MB | 202 MB |

Tutte le scritte della zona stanno su una sola texture. Un rettangolo copre ogni piano terra e uno tutti i piani sopra. Su telefono torri e condomini di Città 2000 rinunciano a lamelle, montanti e davanzali più sottili di un pixel, e i tetti senza tegole non hanno gronda.

`npm test` si ferma se uno dei due voli supera i limiti di `scripts/phone.mjs`. [Limiti in vigore](#quattromiglia-e-arcavacata)

### Duomo, Bilotti, Kennedy e curva sud del Marulla

Misure del 27 dicembre 2026 con le impostazioni da telefono (Chrome headless, 844 × 390, touch emulato su M1). La versione iniziale è `main` a `9e878ca`.

| | Centro prima | Centro dopo | Corso prima | Corso dopo |
|---|---:|---:|---:|---:|
| Chiamate di disegno | 293 | 296 | 279 | 282 |
| Triangoli | 1.497.597 | 1.497.680 | 1.285.430 | 1.285.997 |
| Chiamate nel fotogramma delle ombre | 584 | 587 | 595 | 599 |
| Texture, stima | 208 MB | 208 MB | 208 MB | 208 MB |
| Geometrie, stima | 165 MB | 165 MB | 204 MB | 204 MB |

Le due rampe del Duomo condividono le quote della superficie pedonale e della geometria. Le doghe sottili di Bilotti, le lettere delle insegne di Kennedy e le nervature e i paletti della recinzione del Marulla compaiono entro le distanze a cui si distinguono. A telefono le soglie sono rispettivamente 65, 150 e 300 m. Le sedute della curva sud usano una piccola texture procedurale sulla maglia esistente.

Passano i 57 test del mondo, la build, i collaudi del sito, il pilotaggio, la passeggiata e la rotazione con i comandi touch emulati. I due voli guidati mantengono margini minimi di 9,25 m nel centro e 5,92 m sul Corso. [Confronti prima e dopo](volo/luoghi-2026/README.md).

### Ortofoto ovest a richiesta

L’ortofoto ovest viene richiesta quando la posa si trova entro 950 m dal suo riquadro. Durante il caricamento è visibile la mappa di fondo. Una volta caricata sulla GPU, la texture dettagliata compare in 420 ms. I dati delle collisioni sono pronti all’avvio. Il collaudo desktop verifica la richiesta assente all’avvio nel centro, il riuso della risorsa alle visite successive e il caricamento sulla GPU.

Volo guidato di 90 secondi nel centro, a 1440 × 900 con Chromium 156 e RTX 5090. La build di partenza è `37656d5`. Il trasferimento è misurato al primo fotogramma.

| Misura | Prima | Dopo |
|---|---:|---:|
| Trasferimento iniziale | 11,82 MB | 10,21 MB |
| FPS mediani | 59,9 | 59,9 |
| p95 dei tempi per fotogramma | 16,8 ms | 16,7 ms |
| Fotogrammi oltre 100 ms | 0 | 0 |

Con touch emulato, i massimi sui due percorsi sono 298 chiamate di disegno, 1.498.534 triangoli e 615 chiamate nel fotogramma che ridisegna le ombre. Il raggio minimo della mappa delle ombre su telefono scende da 685 a 635 m in concomitanza con la nuova posizione del sole. Il caricamento dei settori di geometria e le misure su dispositivi fisici sono seguiti nelle rispettive issue. [Caricamento per settori](https://github.com/CarloLucibello/Cosenza3d/issues/28) · [Prove su telefoni reali](https://github.com/CarloLucibello/Cosenza3d/issues/20)

### Zona nord

La [zona nord](places/zona-nord.md) aggiunge 3,9 km². Misure del 27 dicembre 2026 con le impostazioni da telefono; "prima" è `main` a `4e53075`.

| Voli guidati | Centro prima | Centro dopo | Corso prima | Corso dopo |
|---|---:|---:|---:|---:|
| Chiamate di disegno | 296 | 280 | 282 | 277 |
| Triangoli | 1.497.680 | 1.461.504 | 1.285.997 | 1.288.891 |
| Chiamate nel fotogramma delle ombre | 587 | 578 | 599 | 597 |
| Texture, stima | 208 MB | 217 MB | 208 MB | 217 MB |
| Geometrie, stima | 165 MB | 153 MB | 204 MB | 194 MB |

Senza alleggerire il resto, la zona avrebbe portato il volo del centro a 331 chiamate e 1,65 milioni di triangoli. Questi cambiamenti compensano:

- **Zona nord:** oltre 900 m sul telefono e 2600 m sul computer diventa un gruppo di blocchi semplici, disegnato in una volta.
- **Terreno:** ogni mesh ha solo i propri vertici, quindi la GPU riceve il suolo inquadrato e non tutto. Dopo i blocchi semplificati da 640 m, con errore di 1 m, ci sono riquadri da 1280 m, con errore di 2 m, oltre 900 m sul telefono e 2600 m sul computer.
- **Fiumi:** oltre 900 m hanno 5 punti per sezione invece di 11 e meno sezioni.

| Volo libero, da telefono | Chiamate | Triangoli | Fotogramma delle ombre |
|---|---:|---:|---:|
| Dal vecchio limite verso nord, prima | 75 | 312.573 | 561 |
| Dal vecchio limite verso nord, dopo | 172 | 580.959 | 765 |
| Dal vecchio limite verso sud, prima | 300 | 1.302.001 | 784 |
| Dal vecchio limite verso sud, dopo | 282 | 1.092.609 | 876 |
| Da via Popilia verso la città, prima | 349 | 1.408.424 | 502 |
| Da via Popilia verso la città, dopo | 328 | 1.290.541 | 504 |
| Dentro la zona nord, caso peggiore di otto | 326 | 1.349.537 | 545 |

Dopo avere visitato tutta la mappa le geometrie arrivano a circa 250 MB, stima; prima erano 225 MB.

| Avvio | Prima | Dopo |
|---|---:|---:|
| Pronto · blocco più lungo della pagina | 3,3 s · 0,58 s | 4,0 s · 0,39 s |
| Con la CPU rallentata 4 volte | 11,8 s · 2,1 s | 14,3 s · 1,6 s |
| Trasferimento iniziale | 7,9 MB | 9,0 MB |

Mediane di tre avvii alternati. L'avvio è più lungo del 20% perché la mappa da costruire è più grande. Il terreno si costruisce a tratti, così la pagina resta bloccata meno di prima.

Insieme all'[ortofoto ovest a richiesta](#ortofoto-ovest-a-richiesta) e alla nuova posizione del sole, i massimi nel centro e sul Corso sono 282 e 277 chiamate, 1.462.358 e 1.288.917 triangoli, 572 e 614 chiamate nel fotogramma delle ombre, 203 e 217 MB di texture, 161 e 193 MB di geometrie.

I limiti di allora erano **285 chiamate, 1,48 milioni di triangoli, 620 chiamate nel fotogramma delle ombre, 218 MB di texture e 197 MB di geometrie**. Quello delle texture sale di 8 MB per l'ortofoto della zona nord, quello delle ombre resta invariato e gli altri scendono. Valgono per i due voli guidati, non per il volo libero. [Limiti attuali](#quattromiglia-e-arcavacata)

Passano i test del mondo, i collaudi del sito e quelli di volo su computer e con i comandi touch emulati. [Confronto prima e dopo](volo/zona-nord.jpg): nelle riprese "prima" oltre il vecchio limite la telecamera è stata spostata dove il gioco non lasciava volare.

### Zona est

La [zona est](places/zona-est.md) aggiunge 1,4 km². Misure del 27 dicembre 2026 con le impostazioni da telefono, emulate su un computer con RTX 5090; "prima" è `main` a `3afa55f`.

| Voli guidati | Centro prima | Centro dopo | Corso prima | Corso dopo |
|---|---:|---:|---:|---:|
| Chiamate di disegno | 283 | 284 | 277 | 279 |
| Triangoli | 1.462.358 | 1.461.580 | 1.288.917 | 1.315.232 |
| Chiamate nel fotogramma delle ombre | 574 | 595 | 614 | 615 |
| Texture, stima | 203 MB | 207 MB | 217 MB | 221 MB |
| Geometrie, stima | 161 MB | 169 MB | 193 MB | 200 MB |

Il volo sul centro storico passa a 420 m dalla zona. Tre scelte tengono fermo il carico:

- **Dettaglio:** sul telefono edifici e luoghi diventano blocchi semplici oltre 400 m, in due metà che escono dall'inquadratura una alla volta.
- **Fiumi:** i tratti disegnati insieme sono lunghi 1250 m invece di 1500, perché il Crati misurato è più lungo.
- **Ponti in curva:** conci di 12 m.

In volo libero dentro la zona il caso peggiore, su 32 viste, è di 338 chiamate e 1,53 milioni di triangoli, verso il centro storico.

| Avvio | Prima | Dopo |
|---|---:|---:|
| Pronto | 3,6 s | 3,8 s |
| Con la CPU rallentata 4 volte | 12,3 s | 13,0 s |
| Trasferimento iniziale | 8,5 MB | 9,0 MB |

I limiti di allora erano **285 chiamate, 1,48 milioni di triangoli, 620 chiamate nel fotogramma delle ombre, 222 MB di texture e 201 MB di geometrie**. Gli ultimi due salivano di 4 MB per la nuova ortofoto e il nuovo rilievo, gli altri restano invariati. [Confronto prima e dopo](volo/zona-est.jpg): nelle riprese "prima" il limite di volo è disattivato, per avere la stessa inquadratura.

## Memoria e triangoli dimezzati

Misure del 27 dicembre 2026 con le impostazioni da telefono, emulate su un computer con RTX 5090 e Chromium 156. "Prima" è `main` a `3ce6b1e`, con la zona est. Valgono i massimi sui due voli guidati.

| | Centro prima | Centro dopo | Corso prima | Corso dopo |
|---|---:|---:|---:|---:|
| Chiamate di disegno | 284 | 253 | 279 | 252 |
| Triangoli | 1.461.580 | 792.327 | 1.315.232 | 789.375 |
| Chiamate nel fotogramma delle ombre | 595 | 559 | 615 | 573 |
| Texture, stima | 207 MB | 89 MB | 221 MB | 100 MB |
| Geometrie, stima | 169 MB | 61 MB | 200 MB | 81 MB |

Sono raggiunti gli obiettivi di 300 chiamate, 800.000 triangoli e 250 MB. In volo libero, su 288 viste in tutta la mappa, il caso peggiore passa da 1.555.782 a 885.648 triangoli e da 349 a 329 chiamate. I dati che restano in JavaScript all'avvio, fuori dagli oggetti, scendono da 316 a 118 MB. [Confronto prima e dopo](volo/telefono-leggero.jpg)

| Avvio | Prima | Dopo |
|---|---:|---:|
| In locale | 3,8 s | 4,2 s |
| Con la CPU rallentata 4 volte | 13,1 s | 14,5 s |
| Con la CPU rallentata 4 volte e la rete a 10 Mbit/s | 20,2 s | 21,7 s |
| Trasferimento iniziale | 9,0 MB | 10,5 MB |

**L'avvio è più lungo**, del 7–11%: serve tempo per compattare i vertici e per scaricare il decodificatore delle texture. Le case si costruiscono mentre arrivano le ortofoto, che servono solo a suolo e cielo.

- **Ortofoto e cielo:** in KTX2 restano compressi anche nella GPU. La stima usa il formato scelto su questo computer, 8 bit per pixel. Con ETC2, il formato previsto sui telefoni, le texture occuperebbero circa 14 MB in meno. Visto da vicino, qualche prato cambia leggermente tinta. Se il telefono non può usarli, il gioco carica le immagini WebP.
- **Vertici:** normali e colori in 4 byte invece di 12, posizioni in 8 invece di 12 con un errore inferiore al millimetro. I dati lasciano JavaScript appena arrivano sulla GPU.
- **Texture dipinte:** metà lato su telefono dove il dettaglio era più fine dei pixel dello schermo. Le insegne restano intere.
- **Risoluzione dinamica:** sul telefono scendeva a 0,85, 0,7 o 0,6 volte quando i fotogrammi richiedono più di 40 ms, e risaliva quando c'era margine. Le soglie sono state verificate con tempi simulati. [Valori attuali](#volo-più-leggero-sul-telefono)

| Oggetto | Da lontano, su telefono | Soglia |
|---|---|---:|
| Terreno | settori da 320 m, 1 m di scarto | 200 m |
| Terreno | riquadri da 1280 m: sale di 4,5 m al massimo, scende di 3 m | 450 m |
| Valle oltre la mappa | maglia adattiva, scarto crescente con la distanza e la foschia | sempre |
| Fiumi | 7 punti per sezione, poi 5 | 150 m e 450 m |
| Argini | faccia, sommità e retro dei muri | 400 m |
| Tetti | senza gronde | 300 m |
| Balconi, cornici e comignoli | nascosti | 180 m, 300 m nelle zone ovest, nord ed est |
| Palazzi del Corso | muro intero con vetri scuri | 230 m |
| Zona ovest | blocchi semplici con i colori delle case, in due metà | 800 m |
| Blocchi semplici | contorni con meno angoli, senza edifici sotto 60 m² | 1200 m |

I limiti di questa versione erano 265 chiamate, 800.000 triangoli, 590 chiamate nel fotogramma delle ombre, 102 MB di texture e 83 MB di geometrie. [Limiti attuali](#quattromiglia-e-arcavacata)

### Ora del giorno

Con le impostazioni da telefono il fotogramma che ridisegna le ombre dipende dall’altezza del sole. Con luce radente il riquadro illuminato comprende più settori. Per contenere l’aumento, il riquadro segue la zona e la direzione del sole e i settori si scartano con le loro scatole invece che con le sfere. Massimo delle chiamate sui due voli guidati, su Linux con NVIDIA RTX 5090, campionando ogni 3 secondi:

| Volo | Prima, sole fisso | 8:00 | 9:00 | 11:00 | 13:00 | 16:00 | 18:00 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Centro storico | 559 | 586 | 565 | 592 | 515 | 561 | 592 |
| Corso Mazzini | 572 | 584 | 563 | 590 | 513 | 559 | 590 |

Il collaudo controlla i limiti all’ora di partenza, le 9. In questa versione alle 11 e alle 18 il volo sul centro storico superava di due chiamate il limite di 590. Negli altri fotogrammi chiamate e triangoli non dipendono dall’ora. La fluidità mentre si sposta il cursore su un telefono reale resta da provare.

### Facciate per epoca

Massimi nei due voli guidati del 27 dicembre 2026 su Chromium con touch emulato, 844 × 390, sullo stesso computer con RTX 5090. Le colonne confrontano `099aa06` e la versione con le [schede degli edifici](edifici.md#schede-degli-edifici).

| Misura | Centro prima | Centro dopo | Corso prima | Corso dopo | Limite aggiornato |
|---|---:|---:|---:|---:|---:|
| Chiamate di disegno | 262 | 233 | 255 | 221 | 240 |
| Triangoli | 781.136 | 758.656 | 785.892 | 778.300 | 795.000 |
| Chiamate nel fotogramma delle ombre | 583 | 536 | 572 | 528 | 550 |
| Texture, MB | 90 | 92 | 102 | 102 | 102 |
| Geometrie, MB | 57 | 58 | 82 | 82 | 83 |

Lo shader disegna il piano terra sulla stessa superficie dei piani superiori. Su telefono i tetti senza coppi condividono il materiale delle pareti e i balconi larghi si uniscono. In questa versione i parapetti pieni sostituivano le ringhiere traforate, ora [presenti anche su telefono](#balconi-e-ingressi). I cinque file di dati occupano circa 237 kB in più con gzip. [Viste prima e dopo](places/facciate-per-epoca.md#prova-tra-loreto-e-il-busento)

### Castello e araucaria

Massimi dei due voli guidati il 28 dicembre 2026, con Chromium 156 e touch emulato a 844 × 390. Il confronto parte da `e7d84f0`. La stima viene dalle allocazioni WebGL.

| Misura | Centro prima | Centro dopo | Corso prima | Corso dopo | Limite |
|---|---:|---:|---:|---:|---:|
| Chiamate di disegno | 240 | 239 | 223 | 223 | 240 |
| Triangoli | 764.693 | 767.033 | 785.116 | 786.236 | 795.000 |
| Chiamate nel fotogramma delle ombre | 548 | 546 | 539 | 538 | 550 |
| Texture, MB | 97 | 97 | 100 | 100 | 102 |
| Geometrie, MB | 59 | 59 | 83 | 84 | 90 |

Il limite delle geometrie passa da 83 a 90 MB. Nel volo sul Corso la stima arriva a 84 MB, con 6 MB di margine. [Portico](castello.md) · [Araucaria](places/via-isonzo.md#scalinata-dei-leoni)

### Città a blocchi

La città si costruisce in fase di build e il gioco la carica a blocchi attorno al giocatore. [Come funziona](blocchi.md)

Misure del 28 dicembre 2026 su Linux con RTX 5090, Chromium headless e touch emulato, 844 × 390. "Prima" è `main` a `69b45d7`, misurato sullo stesso computer. **I telefoni reali restano da provare.**

| Impostazioni da telefono, massimi | Prima | Dopo | Limite aggiornato |
|---|---:|---:|---:|
| Chiamate di disegno, voli guidati | 240 | 227 | 230 |
| Triangoli, voli guidati | 785.116 | 751.768 | 755.000 |
| Chiamate nel fotogramma delle ombre | 548 | 513 | 515 |
| Texture | 100 MB | 101 MB | 102 MB |
| Geometrie, voli guidati | 83 MB | 59 MB | 60 MB |
| Chiamate, 280 viste di volo libero | 280 | 262 | |
| Triangoli, volo libero | 886.874 | 771.454 | |
| Geometrie, volo libero | 128 MB | 60 MB | |

Con il portico del Castello e l'[araucaria](#castello-e-araucaria), aggiunti nel frattempo, i massimi sono 226 chiamate, 753.592 triangoli e 59 MB di geometrie: il limite delle geometrie scende da 90 a 60 MB.

Prima la memoria cresceva con le zone visitate. Ora dipende da ciò che c'è attorno: dopo cinque giri fra quattro punti lontani resta uguale.

| Avvio, con la CPU rallentata 4 volte | Prima | Dopo |
|---|---:|---:|
| Telefono, 50 Mbit/s | 16,9 s | 3,5 s |
| Telefono, 10 Mbit/s | 21,1 s | 10,9 s |
| Computer, 50 Mbit/s | 25,4 s | 4,6 s |
| Computer, 10 Mbit/s | 33,0 s | 14,9 s |

Il rallentamento simulato non vale per il worker che decodifica i blocchi, quindi su un telefono reale il guadagno sarà minore. Su un computer veloce con rete a 10 Mbit/s l'avvio resta uguale: 15,1 s contro 14,6.

| Dati scaricati | Prima | Per partire | Restando fermi alla partenza |
|---|---:|---:|---:|
| Telefono | 9,4 MB | 11,7 MB | 17,8 MB |
| Computer | 11,4 MB | 16,5 MB | 29,8 MB |

**Si scarica di più**, perché i vertici pesano più dei dati da cui nascono. In cambio il telefono non li deve calcolare. Tutta la città occupa 25 MB nella versione da telefono e 28 MB in quella da computer.

Nei due voli guidati nessun dettaglio visibile entro 250 m è arrivato in ritardo, neppure a 10 Mbit/s. I tempi dei fotogrammi restano a 16,7 ms, con p99 di 16,8 ms. Dopo un salto dalla mappa ciò che sta entro 120 m compare in circa 0,3 s e il resto in 0,7–1,7 s.

Il confronto di 72 viste, da telefono e da computer, mostra due sole differenze riconoscibili: le scritte dipinte usano caratteri inclusi nel progetto, uguali su ogni dispositivo, e sul telefono le case oltre 1200 m sono blocchi semplici dello stesso colore. [Viste affiancate](volo/blocchi-prima-dopo.jpg) · [Blocchi in memoria](volo/citta-a-blocchi.jpg)

### Piazza della Riforma

Casa bassa, chiosco, pavimento e gradoni di [Piazza della Riforma](places/piazza-della-riforma.md), 28 dicembre 2026. Stesso computer e stesso metodo della città a blocchi. "Prima" è `main` a `091e6a1`.

| Impostazioni da telefono, massimi nei voli guidati | Prima | Dopo | Nuovo limite |
|---|---:|---:|---:|
| Chiamate di disegno | 226 | 231 | 460 |
| Triangoli | 753.592 | 753.522 | 1.510.000 |
| Chiamate nel fotogramma delle ombre | 511 | 521 | 1.030 |
| Texture | 101 MB | 101 MB | 204 MB |
| Geometrie | 59 MB | 59 MB | 120 MB |

**I limiti sono raddoppiati per scelta**, per fare posto ad altri luoghi. Superano gli obiettivi usati finora, 300 chiamate, 800.000 triangoli e 250 MB in tutto, e il collaudo non segnala più gli aumenti piccoli: confronta ogni misura con l'ultima di questa pagina. Prima di avvicinarsi ai nuovi valori serve una prova su telefoni reali.

Fuori dalla piazza le 72 viste di confronto restano uguali, con una differenza massima dello 0,04% dei pixel.

### Ombre di contatto sul telefono

Il [filtro delle ombre](materiali.md#resa-durante-il-volo) aggiunge una chiamata di disegno, due triangoli e una texture da 0,60 MB a 1139 × 526 pixel. Rispetto a `1210076`, sui due voli guidati il massimo passa da 231 a 232 chiamate, da 521 a 522 quando si ridisegnano le ombre e da 101 a 102 MB di texture stimati. Misure con Chromium e touch emulato su RTX 5090, il 28 dicembre 2026.

Nel collaudo di un bordo verticale uniforme a 568 × 320 pixel, la differenza media tra pixel adiacenti lungo l’ombra scende da 17,3 a 1,8 su 255. Il contrasto fra la parte illuminata e quella in ombra passa da 42,8 a 44,1. Entrambe le misure usano il canale rosso su due superfici grigie. Su desktop le 72 viste di confronto restano identiche pixel per pixel.

## Pagine di dettaglio su computer

28 dicembre 2026, Chromium 156.0.8078.4, RTX 5090, 1440 × 900. Le [pagine KTX2](blocchi.md#pagine-di-dettaglio-su-computer) interessano il Duomo, due tavole di Piazza Bilotti e le insegne di quattro zone. Il campione fotografico è quello già autorizzato del timpano. Per provare un intero isolato fotografico alla Riforma mancano ancora immagini riutilizzabili.

### Memoria disponibile per le facciate

Con **16 MiB** riservati al colore locale, queste sono le capacità se ogni facciata riempie una pagina. La stima usa 16 byte per blocco di 4 × 4 pixel, fino all’ultimo livello di 1 × 1. I margini fra ritagli, lo spazio libero nelle tavole e una seconda mappa, per esempio per le normali, cambiano il numero di facciate.

| Pixel per pagina | Byte per pagina sulla GPU | Pagine simultanee |
|---|---:|---:|
| 512 × 512 | 349.552 | 47 |
| 1024 × 512 | 699.088 | 23 |
| 1024 × 1024 | 1.398.128 | **11** |
| 2048 × 2048 | 5.592.432 | 2 |

Con la sola pagina fotografica da 256 × 248 si leggono 74.929 byte per 84.848 byte residenti. Nella città completa le otto pagine pesano 1.462.604 byte su disco. Le anteprime sono già comprese nelle misure di memoria dell’intera scena.

| Percorso sul Corso | Pagine residenti | Byte delle pagine sulla GPU | Byte KTX2 letti dall’inizio della prova |
|---|---:|---:|---:|
| Fuori zona | 0 | 0 | 0 |
| Insegne, due blocchi sulla stessa pagina | 1 | 1.398.128 | 28.855 |
| Verso Bilotti | 3 | 4.194.384 | 53.510 |
| Ritorno alle insegne | 1 | 1.398.128 | 53.510 |

Il test con due isolati sintetici usa tre pagine, una condivisa e una esclusiva di ciascun isolato. Si libera prima quella del lato lasciato e poi, all’uscita, anche le altre due. Nel browser, dopo tre ritorni al Duomo con cambio d’ora, il contatore di Three.js torna a 49 texture fuori zona. Con una risposta trattenuta durante un salto o un errore HTTP 503 restano le anteprime. La risposta in ritardo non occupa memoria sulla GPU.

### Avvio, memoria e traffico

Le misure di avvio, il volo di 90 secondi e i cinque percorsi con rete rallentata confrontano le versioni senza e con pagine a partire da `1210076`, che include Piazza della Riforma.

Avvii a macchina scarica, con una pagina per volta. Per il telefono si riporta la mediana di tre avvii. Per il computer si riporta l’avvio del volo completo di 90 secondi per ciascuna build. Sono misure locali e le piccole variazioni dei tempi non bastano a stabilire un vantaggio.

| Profilo | Avvio prima | Avvio dopo | Trasferiti all’avvio prima | Trasferiti all’avvio dopo |
|---|---:|---:|---:|---:|
| Telefono emulato | 1.211 ms | 1.217 ms | 17,510 MB | 17,510 MB |
| Telefono emulato, CPU rallentata 4 volte | 1.763 ms | 1.790 ms | 18,237 MB | 18,237 MB |
| Computer | 2.651 ms | 2.549 ms | 30,043 MB | 29,738 MB |

Il conteggio alla comparsa della scena include le risposte già arrivate. Sul telefono lo scarto è inferiore a 1 kB in entrambi i casi. Solo il computer richiede le pagine di dettaglio. Il volo di 90 secondi sul centro storico ha prodotto **5.400 fotogrammi** in ciascuna build, a 59,9 FPS mediani. In entrambe la mediana e il 95° percentile sono 16,7 ms, il massimo 16,8 ms.

Con rete a 10 Mbit/s, 100 ms di latenza, CPU rallentata quattro volte e cache HTTP disattivata, il picco di texture su computer scende da **681,9 a 664,5 MB**. Il massimo delle geometrie resta a 118,1 MB. I valori sono una stima delle richieste a WebGL, campionate ogni secondo. Il test esegue i due profili e le due build in parallelo.

| Durante il percorso su computer | Rete prima | Rete dopo |
|---|---:|---:|
| Volo a 18 m/s | 19,5 MB | 23,2 MB |
| Volo a 35 m/s | 21,8 MB | 25,5 MB |
| A piedi, un minuto | 9,5 MB | 11,3 MB |
| Dieci salti dalla mappa | 39,8 MB | 42,3 MB |
| Cinque giri fra quattro zone | 67,3 MB | 70,3 MB |

Il traffico include i blocchi letti nel worker. Per misurarlo su entrambe le build si è usato il nuovo `scripts/flusso-check.mjs`, che somma i byte del worker alle risorse della pagina. Con la cache disattivata si riscarica anche il transcodificatore quando, dopo un tratto senza dettagli, serve una nuova pagina. I file KTX2 da soli pesano 1,46 MB in ciascuno dei due voli.

Su computer ogni percorso mantiene una mediana di 16,7 ms per fotogramma e un 95° percentile fra 16,7 e 16,8 ms. Dopo i salti la mediana dell’attesa per tutti i blocchi e dettagli passa da 2,07 a 2,10 s, il massimo da 2,58 a 2,62 s. Al secondo e al quinto giro, nello stesso punto, si misurano 48,7 MB di geometrie, 661,7 MB di texture e 73,2 MB di heap JavaScript dopo il recupero della memoria inutilizzata. Il picco dell’heap nell’intera prova passa da 162,3 a 163,8 MB.

I due voli guidati da telefono danno gli stessi risultati di [Piazza della Riforma](#piazza-della-riforma). I 1.686 file della città per telefono, compreso l’indice, sono identici byte per byte. Il browser non richiede né le pagine né il modulo che le carica. Nei cinque percorsi con rete rallentata il traffico da telefono è invariato entro 0,1 MB. Fra il secondo e il quinto giro le texture restano a 100,9 MB e le geometrie a 20,6 MB. L’heap passa da 57,8 a 58,2 MB.

### Controllo dopo il filtro delle ombre

Abbiamo ripetuto i confronti a partire da `beafcba`, con il [filtro delle ombre di contatto](#ombre-di-contatto-sul-telefono) attivo in entrambe le versioni per telefono. Le due build danno gli stessi risultati nei voli guidati e mantengono identici i 1.686 file della città per telefono.

Nei dieci salti dalla mappa il picco stimato delle texture su computer scende di nuovo da 681,9 a 664,5 MB. Sul telefono emulato resta a 101,5 MB. Fra il secondo e il quinto giro nessuna delle quattro prove supera le soglie di crescita della memoria. Per ripetere questi due percorsi imposta `SCENARIOS=salti,giri`.

Nelle 280 pose libere coincidono le chiamate ordinarie e con ombre, i triangoli e la memoria delle texture in ogni vista, con un massimo di 102 MB di texture. La memoria delle geometrie varia in alcune pose durante il caricamento dei blocchi, con lo stesso massimo di 60 MB.

| Massimi a posa fissa, uguali nelle due build | Chiamate | Con ombre | Triangoli |
|---|---:|---:|---:|
| Telefono, voli guidati | 232 | 522 | 753.524 |
| Telefono, 280 pose libere | 268 | 514 | 772.516 |
| Computer, 72 viste | 419 | 847 | 2.102.199 |

Su computer, forzando il ridisegno delle ombre nello stesso fotogramma dopo ogni posa, coincidono anche i triangoli di quel passaggio, con un massimo di 4.849.201. I file delle collisioni sono identici in entrambi i profili. La verifica su un [telefono fisico](https://github.com/CarloLucibello/Cosenza3d/issues/20) resta da fare.

| A piedi, 22 aprile alle 9 | Prima | Con le pagine |
|---|---|---|
| Piazza Duomo, `piedi:471` | [Prima](volo/pagine/duomo-prima.jpg) | [Dopo](volo/pagine/duomo-dopo.jpg) |
| Piazza Bilotti, `walk:-568,-1379,321,-12` | [Prima](volo/pagine/bilotti-prima.jpg) | [Dopo](volo/pagine/bilotti-dopo.jpg) |

Nelle 72 viste, solo Piazza Duomo e la stazione di Vaglio Lise hanno riquadri di 16 × 16 pixel con scarto sopra 6 livelli su 255, al massimo lo 0,04% della superficie. Fra le 11 viste aggiuntive, ripetute alle 9 e alle 17:30, la differenza maggiore è sull’insegna in basso a sinistra a Piazza Duomo, sullo 0,08% dell’immagine. Le tre viste del fronte est e del chiosco della Riforma coincidono a entrambe le ore. Non sono emerse facciate vuote o giunte nuove. La revisione indipendente con le foto ha evidenziato i profili semplificati dei portali e, a Bilotti, le fasce della pavimentazione e la forma delle fioriere e delle sedute. Gli stessi difetti compaiono nelle viste iniziali.

Per ripetere le prove usa `npm test`, `node scripts/pagine-check.mjs`, `npm run check:flight -- --phone-load`, `node scripts/volo-libero.mjs` e `node scripts/flusso-check.mjs`. Ripeti l’ultimo con `DESKTOP=1`. Per confrontare le immagini usa `node scripts/confronta.mjs <cartella> <prima> <dopo>`. Per l’avvio e il volo di 90 secondi esegui separatamente `npm run check:flight -- --phone` e `npm run check:flight -- --benchmark` a macchina scarica.

## Strati su tutta la città

Misure del 28 dicembre 2026 sullo stesso computer, con RTX 5090 e Chromium headless 156. «Prima» è `f64c359`. [Che cosa contengono gli strati](strati/README.md)

| Impostazioni da telefono, massimo sui due voli | Prima | Dopo | Limite |
|---|---:|---:|---:|
| Chiamate di disegno | 234 | 250 | 460 |
| Triangoli | 773.835 | 896.140 | 1.510.000 |
| Chiamate con il ridisegno delle ombre | 528 | 545 | 1.030 |
| Texture, MB | 102 | 115 | 204 |
| Geometrie, MB | 61 | 71 | 120 |
| Dati scaricati all’avvio in collaudo, MB | 17,9 | 20,4 | |
| Avvio con il processore rallentato 4 volte, mediana di 5 | 1,11 s | 1,33 s | |

Su 280 pose libere il caso peggiore passa da 269 a 288 chiamate e da 790.441 a 874.928 triangoli. In `scripts/flusso-check.mjs` la memoria non cresce fra il secondo e il quinto giro e la mediana resta 60 FPS.

Sul computer, nel volo di 90 secondi lungo il Corso, la mediana resta 59,9 FPS con p95 di 16,7 ms. I triangoli passano da 2,1 a 3,5 milioni nel punto più carico. **Con questa scheda grafica il dato non dice nulla sui portatili né sui telefoni reali**, che restano da provare.

## Auto, vetrine e pavimentazioni

Massimi del 28 dicembre 2026 con `npm run check:flight -- --phone-load`, Chromium su Linux con touch emulato. La prima misura di ogni coppia è su `70226ee`. Le soglie sono quelle di `scripts/phone.mjs`.

| Misura | Centro prima | Centro dopo | Corso prima | Corso dopo | Limite |
|---|---:|---:|---:|---:|---:|
| Chiamate di disegno | 250 | 251 | 252 | 253 | 460 |
| Triangoli | 713.104 | 713.000 | 902.365 | 908.167 | 1.510.000 |
| Chiamate con il ridisegno delle ombre | 545 | 546 | 543 | 544 | 1.030 |
| Texture, MB stimati | 119 | 116 | 122 | 119 | 204 |
| Geometrie, MB stimati | 46 | 46 | 71 | 71 | 120 |

Con `node scripts/volo-libero.mjs` su 280 pose libere i massimi sono 293 chiamate, 526 con le ombre, 877.055 triangoli, 119 MB di texture e 72 MB di geometrie. Queste prove misurano il carico della scena. Per conoscere la velocità dei nuovi shader sui telefoni occorre ripetere il volo su dispositivi fisici. [Confronti a piedi](volo/strati/strada-telefono.jpg) · [Giudizi alla cieca](strati/README.md)

## Balconi e ingressi

Massimi del 28 dicembre 2026 in Chromium su Linux con touch emulato. Entrambe le versioni comprendono la piazzetta dei Due Leoni di `0a29daf`. La prova di carico dei voli guidati si ripete con `npm run check:flight -- --phone-load`.

| Misura | Centro prima | Centro dopo | Corso prima | Corso dopo | Limite |
|---|---:|---:|---:|---:|---:|
| Chiamate di disegno | 251 | 254 | 253 | 258 | 460 |
| Triangoli | 713.164 | 719.448 | 908.151 | 922.275 | 1.510.000 |
| Chiamate con il ridisegno delle ombre | 546 | 605 | 544 | 629 | 1.030 |
| Texture, MB stimati | 116 | 116 | 119 | 119 | 204 |
| Geometrie, MB stimati | 46 | 49 | 71 | 77 | 120 |

Con `node scripts/volo-libero.mjs`, su 280 pose libere si arriva a 294 chiamate, 623 con le ombre, 886.113 triangoli, 119 MB di texture e 78 MB di geometrie. Il collaudo passa. Sul Corso il picco di triangoli cresce dell’1,6% e resta sopra l’obiettivo di 800.000 di [#28](https://github.com/CarloLucibello/Cosenza3d/issues/28). Le misure su dispositivi fisici riportate sotto precedono questa modifica.

Il costo sul telefono deriva dai pannelli separati per aste e vetro e dal bordo della soletta sotto le ringhiere. Sul computer per le case con facciate dipinte una maschera sostituisce le singole aste. La somma dei blocchi passa da 29,74 a 30,58 MB sul telefono e da 36,17 a 36,04 MB sul computer. La maschera delle aperture viaggia con l’indice della città, che cresce di 1,8 kB con gzip sul telefono. I file delle collisioni, delle strade e del cielo visibile tra gli edifici sono identici a quelli di partenza in entrambi i profili. [Prima e dopo](volo/strati/balconi.jpg) · [Metodo](prospetti.md#balconi-vetri-e-androni)

Prima di integrare la nuova piazzetta, il volo di 90 secondi sul Corso con le nuove facciate a 1440 × 900 su RTX 5090 ha dato 59,9 FPS mediani, p95 di 16,8 ms e nessun fotogramma oltre 100 ms. Misura con Chromium 156 e `npm run check:flight -- --benchmark --corso`.

## Strade, scarpate e accessi

Massimi del 28 dicembre 2026 in Chromium su Linux con touch emulato, rispetto a `fbca063` ([#120](https://github.com/CarloLucibello/Cosenza3d/pull/120)). I limiti di [phone.mjs](../scripts/phone.mjs) sono rimasti invariati. Le prime due coppie di colonne si ripetono con `npm run check:flight -- --phone-load`, le ultime con `node scripts/volo-libero.mjs` su 280 pose.

| Misura | Centro prima | Centro dopo | Corso prima | Corso dopo | Libero prima | Libero dopo | Limite |
|---|---:|---:|---:|---:|---:|---:|---:|
| Chiamate di disegno | 254 | 253 | 258 | 259 | 294 | 293 | 460 |
| Triangoli | 719.448 | 721.279 | 922.275 | 922.714 | 886.113 | 890.529 | 1.510.000 |
| Chiamate con il ridisegno delle ombre | 605 | 605 | 629 | 631 | 623 | 625 | 1.030 |
| Texture, MB stimati | 116 | 116 | 119 | 119 | 119 | 119 | 204 |
| Geometrie, MB stimati | 49 | 50 | 77 | 78 | 78 | 79 | 120 |

L'aumento dei triangoli va dallo 0,05% sul Corso allo 0,50% in volo libero. Entrambi restano sopra l'obiettivo di 800.000 di [#28](https://github.com/CarloLucibello/Cosenza3d/issues/28). Le misure sui dispositivi fisici riportate sotto precedono questa modifica.

La somma dei blocchi passa da 30,58 a 31,01 MB sul telefono e da 36,04 a 36,41 MB sul computer. Con le [scale](accessi.md) e le [protezioni lungo le scarpate](suolo.md#protezioni-e-bordi) il file delle collisioni cresce di 10,6 kB sul telefono e di 9,6 kB sul computer. La tabella delle strade comprende anche le 70 file di [stalli](stalli.md) e passa da 281.103 a 283.174 byte compressi.

Il volo di 90 secondi sul Corso a 1440 × 900 in Chromium 156 su Linux con RTX 5090 ha dato 5.397 fotogrammi, 59,9 FPS mediani, p95 di 16,7 ms, massimo di 50 ms e nessun fotogramma oltre 100 ms. Comando `npm run check:flight -- --benchmark --corso`.

### Continuità in volo

Le due mappe delle ombre ora seguono il giocatore con una scala fissa. Il centro si sposta di un numero intero di pixel nella proiezione del sole. Il passaggio tra le mappe dipende dalla distanza dalla camera e finisce nella zona comune a due disegni successivi. Sul telefono il contributo della mappa nitida diminuisce fra 3 e 9 m da terra. Per auto, case e arredi si usano i [passaggi di dettaglio dei blocchi](blocchi.md#passaggi-di-dettaglio).

Dopo la build esegui `node --experimental-strip-types scripts/continuita-check.mjs`. Con acqua e vento fermi, lo script sposta il drone di meno di un millimetro e conta i pixel con variazione media assoluta sui canali RGB superiore a 25 su 255. Il controllo si ferma se cambiano almeno lo 0,15% dei pixel o se la vista cambia ancora a camera ferma. Confronto del 29 dicembre 2026 in Chromium, da `b5a7a57`. Sul telefono emulato il fotogramma ha 599.114 pixel, sul computer 1.296.000.

| Passaggio | Profilo | Pixel prima | Pixel dopo |
|---|---|---:|---:|
| 4 m di quota sul Corso | Telefono | 53.256 | 130 |
| Auto nella laterale, 16,82 s | Telefono | 1.531 | 13 |
| Case della zona est | Telefono | 4.535 | 69 |
| Accessori di facciata | Telefono | 1.393 | 192 |
| Confine nord del Corso | Computer | 89.856 | 530 |
| Ingresso sul Corso, 8,80 s | Computer | 6.219 | 118 |
| Ombre ravvicinate, 47,39 s | Computer | 5.502 | 924 |
| Auto in piazza, 4,98 s | Computer | 3.246 | 336 |

| Catture | Prima | Dopo |
|---|---|---|
| Selciato e parete a sinistra | [A](volo/continuita/quota-prima-a.jpg) · [B](volo/continuita/quota-prima-b.jpg) | [A](volo/continuita/quota-dopo-a.jpg) · [B](volo/continuita/quota-dopo-b.jpg) |
| Isolati lungo il viale | [A](volo/continuita/corso-prima-a.jpg) · [B](volo/continuita/corso-prima-b.jpg) | [A](volo/continuita/corso-dopo-a.jpg) · [B](volo/continuita/corso-dopo-b.jpg) |

Nella fascia di passaggio si disegnano entrambi i modelli. Massimi con `npm run check:flight -- --phone-load` sui voli guidati, con i limiti invariati.

| Misura | Centro prima | Centro dopo | Corso prima | Corso dopo | Limite |
|---|---:|---:|---:|---:|---:|
| Chiamate di disegno | 253 | 268 | 259 | 262 | 460 |
| Triangoli | 724.691 | 765.876 | 925.082 | 980.473 | 1.510.000 |
| Chiamate con il ridisegno delle ombre | 605 | 695 | 632 | 774 | 1.030 |
| Texture, MB stimati | 116 | 116 | 120 | 120 | 204 |
| Geometrie, MB stimati | 50 | 65 | 78 | 84 | 120 |

Nelle 280 viste di `node scripts/volo-libero.mjs` i massimi sono 296 chiamate, 721 con le ombre, e 922.849 triangoli. Con `SCENARIOS=volo35,giri node scripts/flusso-check.mjs` il drone completa i tre tratti a 35 m/s. Fra il secondo e il quinto giro restano stabili le geometrie (32,9 MB), le texture (119,6 MB) e la memoria JavaScript (90,8 MB). Sono prove in emulazione.

## Facciate in rilievo

Massimi del 29 dicembre 2026 in Chromium con touch emulato, rispetto a `c66a52c`. I voli guidati usano `npm run check:flight -- --phone-load` e le 280 pose libere `node scripts/volo-libero.mjs`.

| Misura | Centro prima | Centro dopo | Corso prima | Corso dopo | Libero prima | Libero dopo | Limite |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Chiamate di disegno | 268 | 278 | 262 | 276 | 296 | 303 | 460 |
| Triangoli | 765.876 | 952.560 | 980.473 | 1.322.311 | 922.849 | 1.100.685 | 1.510.000 |
| Chiamate con il ridisegno delle ombre | 695 | 704 | 774 | 788 | 721 | 732 | 1.030 |
| Texture, MB stimati | 116 | 116 | 120 | 120 | 120 | 120 | 204 |
| Geometrie, MB stimati | 65 | 82 | 84 | 118 | 85 | 97 | 120 |

Il volo sul Corso arriva al 98% del limite per la memoria delle geometrie. I massimi dei triangoli superano l’obiettivo di 800.000 di [#28](https://github.com/CarloLucibello/Cosenza3d/issues/28). Le misure riguardano il carico della scena su un telefono emulato. La verifica della fluidità su un [telefono fisico](https://github.com/CarloLucibello/Cosenza3d/issues/20) resta da fare.

Il peso totale dei blocchi compressi passa da 31,01 a 84,59 MB sul telefono e da 36,42 a 87,43 MB sul computer. I 409 blocchi dei rilievi e dei prospetti di settore pesano in tutto 53,58 MB sul telefono, con un massimo di 777 kB per blocco. Si scaricano quelli attorno al giocatore. I primi blocchi pesano 2,06 MB sul telefono e 2,56 MB sul computer. Per le collisioni il confronto dà lo stesso file di partenza in entrambi i profili. [Soglie e fonti delle misure](prospetti.md#rilievo-da-vicino)

Con `SCENARIOS=salti,giri node scripts/flusso-check.mjs`, rete a 10 Mbit/s, latenza di 100 ms e CPU rallentata quattro volte, i dieci salti raggiungono 83,9 MB di geometrie. Alla fine del secondo e del quinto giro si misurano 33,2 MB in entrambi i casi. Il test di caricamento ritarda separatamente i prospetti di settore e i rilievi e verifica che la facciata abbia una versione visibile a ogni passaggio. Le otto prove di continuità in volo passano anche con le nuove facciate.

## Pavimentazioni continue

I [piazzali](suolo.md#superfici-continue) entrano nelle stesse due texture delle strade. Il file compresso passa da 348 a 427 kB. Le tabelle occupano 127 kB in più sulla GPU.

| Telefono emulato | Chiamate di disegno | Triangoli | Geometrie, stima |
|---|---:|---:|---:|
| Volo del centro | 278 | 952.560 | 82 MB |
| Volo del Corso | 276 | 1.322.311 | 118 MB |
| 280 pose libere | 303 | 1.100.685 | 97 MB |

Sono massimi per ciascun collaudo. I due voli riproducono i conteggi della base `b6b8517`. Il programma con più texture ne usa 13 su 16 ammesse. Il controllo a piedi percorre 200 scale generate su computer e su telefono, con un salto massimo di 26 cm e zero interruzioni.

## Verde basso

Le siepi e le masse di arbusti riusano l’atlante dei rami. I blocchi compressi per telefono passano da 84,59 a 88,97 MB in tutta la città. Il primo blocco pesa 2,06 MB in entrambe le versioni. [Dati e generatore](alberi.md#siepi-bordure-e-arbusti)

| Telefono emulato | Chiamate di disegno | Triangoli | Geometrie, stima |
|---|---:|---:|---:|
| Volo del centro | 281 | 952.560 | 82 MB |
| Volo del Corso | 276 | 1.322.311 | 118 MB |
| 280 pose libere | 303 | 1.100.685 | 97 MB |

I massimi dei triangoli e delle geometrie coincidono con quelli di `da00cf5`. Sul centro il picco di chiamate passa da 278 a 281. Tutte le pose rispettano i limiti del collaudo. La verifica riguarda Chromium con il profilo da telefono, con il costo sui dispositivi fisici ancora da misurare.

## Rende

La [zona di Rende](places/zona-rende.md) aggiunge 6 km² e porta l'area esplorabile a 23,1 km². Massimi del 29 dicembre 2026 in Chromium con touch emulato, rispetto a `main` a `ad8399f`.

| Voli guidati | Centro prima | Centro dopo | Corso prima | Corso dopo | Limite |
|---|---:|---:|---:|---:|---:|
| Chiamate di disegno | 281 | 301 | 276 | 301 | 460 |
| Triangoli | 952.560 | 956.970 | 1.322.311 | 1.393.462 | 1.510.000 |
| Chiamate con il ridisegno delle ombre | 704 | 704 | 788 | 813 | 1.030 |
| Texture, MB stimati | 116 | 126 | 120 | 129 | 204 |
| Geometrie, MB stimati | 82 | 83 | 118 | 120 | 120 |

Sul Corso la memoria delle geometrie arriva al limite: la prossima zona dovrà liberarne altrove. I voli guidati vedono Rende sempre nella versione da lontano, che resta in memoria.

In volo libero, su 304 pose, i massimi sono 353 chiamate, 1.278.635 triangoli e 92 MB di geometrie. Il caso peggiore è sopra Commenda a 260 m, verso sud. Prima, su 280 pose, erano 303 chiamate, 1.100.685 triangoli e 97 MB.

I blocchi compressi per telefono passano da 89,10 a 106,80 MB, quelli per computer da 94,03 a 112,89 MB. Si scaricano solo quelli attorno al giocatore: con `SCENARIOS=salti,giri node scripts/flusso-check.mjs` i salti fra i luoghi, Rende compresa, arrivano a 86 MB di geometrie e fra il secondo e il quinto giro la memoria non cresce. Il primo blocco, con le versioni da lontano di tutta la città, passa da 2,06 a 2,32 MB sul telefono e da 2,56 a 2,91 MB sul computer.

Nel confronto di 71 pose nella vecchia area restano uguali strade ed edifici. Cambiano le forme sorteggiate degli alberi, i colori delle auto e lo sfondo verso nord. [Confronto prima e dopo](volo/rende-confronto.jpg): nelle riprese "prima" il limite di volo è disattivato, per avere la stessa inquadratura. Resta da misurare il costo su un telefono fisico.

## Tre facciate del centro storico

Massimi del 29 dicembre 2026 in Chromium con touch emulato, rispetto a `c1d2822`. Le [tre facciate](places/centro-storico.md) usano un blocco separato per i rilievi piccoli sul telefono. I dettagli si vedono entro 210 m, dove una sporgenza di 40 cm occupa circa un pixel.

| Voli guidati | Centro prima | Centro dopo | Corso prima | Corso dopo |
|---|---:|---:|---:|---:|
| Chiamate di disegno | 301 | 303 | 301 | 301 |
| Triangoli | 956.970 | 958.013 | 1.393.462 | 1.393.462 |
| Chiamate con il ridisegno delle ombre | 704 | 719 | 813 | 818 |
| Texture, MB stimati | 126 | 126 | 129 | 129 |
| Geometrie, MB stimati | 83 | 83 | 120 | 120 |

Il controllo confronta i MB arrotondati all’intero. Sul Corso il picco di geometrie richieste a WebGL passa da 120,28 a 120,47 MB. Con i rilievi sempre presenti arrivava a 120,75 MB. Il limite di 120 MB resta invariato e il margine per altri edifici è minimo.

Su 304 pose in volo libero il picco di geometrie resta a 92 MB. Sopra Commenda, verso sud, si misurano 355 chiamate di disegno e 1.279.205 triangoli. I blocchi compressi per telefono occupano 106,84 MB, di cui 2,33 MB nel primo blocco.

## Nove luoghi e memoria delle facciate

Confronto del 29 dicembre 2026 con `340ede2` in Chromium con impostazioni da telefono. La memoria indica i byte richiesti a WebGL, in milioni, prima dell’arrotondamento del collaudo. I massimi di ciascuna colonna possono cadere in punti diversi del percorso.

| Voli guidati | Centro prima | Centro dopo | Corso prima | Corso dopo |
|---|---:|---:|---:|---:|
| Chiamate di disegno | 303 | 319 | 301 | 301 |
| Triangoli | 958.013 | 961.367 | 1.393.462 | 1.393.462 |
| Chiamate con il ridisegno delle ombre | 719 | 770 | 818 | 843 |
| Texture, MB stimati | 125,86 | 125,86 | 129,35 | 129,35 |
| Geometrie, MB stimati | 83,26 | 79,74 | 120,47 | 114,87 |

Con la sola [compressione delle campate](blocchi.md#formato-dei-file) si misurano 79,45 MB di geometrie in centro e 114,73 MB sul Corso. In `scripts/confronta.mjs` coincidono tutti i pixel di 85 viste per computer e delle stesse 85 per telefono. Con i [nuovi fronti](places/fronti-storici.md) e i ritocchi agli altri sei luoghi il risparmio netto sul Corso è di 5,6 MB. Il limite resta a 120 MB. I blocchi compressi per telefono occupano 106,01 MB, di cui 2,33 MB nel primo blocco.

Nelle stesse 304 pose libere il picco di geometrie passa da 92,22 a 89,06 MB. Si misurano al massimo 356 chiamate di disegno e 1.279.324 triangoli. Le nove partenze a piedi usano il profilo da telefono.

La prova di carico con `SCENARIOS=giri LAPS=5 node scripts/flusso-check.mjs` ripete cinque giri fra quattro punti distanti con rete a 10 Mbit/s, 100 ms di latenza e CPU rallentata quattro volte. Al secondo e al quinto giro le geometrie occupano 29,5 MB e le texture 129,4 MB. L’heap JavaScript passa da 109,7 a 109,9 MB. Le prove su dispositivi fisici restano da fare per questa versione.

## Sosta davanti alle aperture

Il 29 dicembre 2026 la [correzione delle posizioni di sosta](auto-e-arredo.md#sosta-davanti-alle-aperture) lascia invariati i massimi dei due voli guidati rispetto a `98ad09a`. In Chromium con telefono emulato, le geometrie richieste a WebGL raggiungono 79,74 MB sul centro e 114,87 MB sul Corso. Le texture arrivano rispettivamente a 125,86 e 129,35 MB. I blocchi compressi per telefono passano da 106,01 a 106,02 MB. Il primo resta di 2,33 MB.

Su 304 pose libere si misurano al massimo 356 chiamate di disegno, 792 con il ridisegno delle ombre, e 89,06 MB di geometrie. Il picco di triangoli passa da 1.279.324 a 1.279.400. I limiti del collaudo restano invariati.

## Scale e terrazzamenti

La [scala di Sant’Agostino, il pendio del Castello e Piazza Bilotti](places/scale-terrazze.md) cambiano questi massimi rispetto a `cee5a76`. Prova del 29 dicembre 2026 in Chromium con impostazioni da telefono. La memoria indica i byte richiesti a WebGL, in MB decimali.

| Percorso | Chiamate prima → dopo | Triangoli prima → dopo | Geometrie prima → dopo | Texture dopo |
|---|---:|---:|---:|---:|
| Centro | 319 → 321 | 961.367 → 967.420 | 79,74 → 80,18 MB | 125,86 MB |
| Corso | 301 → 301 | 1.393.462 → 1.395.075 | 114,87 → 115,08 MB | 129,35 MB |
| 304 pose libere | 356 → 358 | 1.279.400 → 1.282.220 | 89,06 → 89,27 MB | 129,35 MB |

Con il ridisegno delle ombre si raggiungono 774 chiamate in centro, 845 sul Corso e 794 nelle pose libere. I blocchi compressi da telefono passano da 106,02 a 106,09 MB e il primo da 2,33 a 2,36 MB. Sul Corso rimangono 4,92 MB di margine per le geometrie e 114.925 triangoli rispetto ai limiti del collaudo. La prova misura il carico della scena. Per la fluidità occorre ripetere il volo su un dispositivo fisico.

## Campo Scuola e Vaglio Lise

Il 29 dicembre 2026 abbiamo confrontato [la pista e le banchine](places/pista-banchine.md) con `fcf92a7` in Chromium con impostazioni da telefono. La tabella riporta i massimi, con la memoria richiesta a WebGL in MB decimali.

| Percorso | Chiamate prima → dopo | Con ombre | Triangoli prima → dopo | Geometrie | Texture |
|---|---:|---:|---:|---:|---:|
| Centro | 321 → 321 | 774 | 967.420 → 967.420 | 80,18 MB | 125,86 MB |
| Corso | 301 → 301 | 845 | 1.395.075 → 1.395.075 | 115,08 MB | 129,35 MB |
| 304 pose libere | 358 → 360 | 794 | 1.282.220 → 1.287.034 | 89,27 MB | 129,35 MB |

Il picco di memoria e le chiamate con ridisegno delle ombre restano invariati sui tre percorsi. I blocchi compressi da telefono passano da 106,09 a 106,15 MB. Il primo resta a 2,36 MB. Sul Corso il margine è di 4,92 MB per le geometrie e 114.925 triangoli rispetto ai [limiti del collaudo](../scripts/phone.mjs). La misura della fluidità su un dispositivo fisico resta separata.

## Città senza auto

Confronto con la v0.0.95 in Chromium con impostazioni da telefono. La memoria delle geometrie sull’ultimo volo guidato scende da 115,08 a circa 114 MB. [Confronti e accessi](accessi.md#città-senza-auto)

| Percorso | Chiamate prima → dopo | Con ombre prima → dopo | Triangoli prima → dopo |
|---|---:|---:|---:|
| Centro | 321 → 315 | 774 → 742 | 967.420 → 921.028 |
| Corso | 301 → 281 | 845 → 794 | 1.395.075 → 1.301.745 |
| 304 pose libere | 360 → 353 | 794 → 761 | 1.287.034 → 1.243.020 |

Per il telefono i blocchi compressi scendono da 106,15 a 103,66 MB e il file delle collisioni da 1,25 a 1,04 MB. I limiti dei voli di prova scendono a 450 chiamate, 980 con le ombre e 1.420.000 triangoli. [Collaudo](../scripts/phone.mjs)

## Volo più leggero sul telefono

Misure del 31 dicembre 2026 rispetto alla [#182](https://github.com/CarloLucibello/Cosenza3d/pull/182) (`c78f944`), montagne e case [oltre il limite](dintorni.md) comprese, in Chromium con impostazioni da telefono su RTX 5090. Misure e catture si fermano se il contesto grafico si perde: succede quando la cartella temporanea ha esaurito lo spazio, e si risolve con un altro `TMPDIR` dal percorso corto. Per ripeterle usa `npm run check:flight -- --phone-load`, `scripts/volo-libero.mjs`, `scripts/pesi.mjs` e `scripts/scatti.mjs`. La verifica su un iPhone resta da fare. [#145](https://github.com/CarloLucibello/Cosenza3d/issues/145)

| Massimi | Centro prima | Centro dopo | Corso prima | Corso dopo | 304 pose libere prima | Dopo | Limite |
|---|---:|---:|---:|---:|---:|---:|---:|
| Chiamate di disegno | 335 | 245 | 300 | 240 | 374 | 258 | 265 |
| Triangoli | 974.172 | 831.820 | 1.376.204 | 857.096 | 1.310.933 | 789.488 | 900.000 |
| Chiamate dopo un salto, con tutte le ombre | 748 | 390 | 818 | 419 | 783 | 410 | 450 |
| Texture, MB stimati | 138 | 130 | 141 | 142 | 141 | 142 | 160 |
| Geometrie, MB stimati | 80 | 44 | 117 | 68 | 91 | 62 | 80 |

I limiti lasciano 43.000 triangoli sul Corso, 20 chiamate sui voli guidati e 7 nella peggiore posa libera. Il primo blocco passa da 2,63 a 1,64 MB, l'indice compresso da 268 a 439 kB, i blocchi di tutta la città da 106 a 119 MB: sono di più e più piccoli. In volo a 35 m/s con rete a 10 Mbit/s il gioco scarica 36 MB invece di 42 e tiene al massimo 66 MB di geometrie invece di 127.

Su computer la città è identica byte per byte. Nelle 85 viste di `scripts/confronta.mjs` cambia soltanto l'ombra delle chiome, per la correzione della luce del cielo descritta sotto: al massimo lo 0,55% dei riquadri di una vista. Con quella sola correzione applicata alla #182 le viste coincidono.

**Come si distribuisce il lavoro fra i fotogrammi**, nei 90 secondi sul Corso con il processore rallentato quattro volte (`scripts/scatti.mjs`):

| Per fotogramma | Mediana | p95 | p99 | Massimo |
|---|---:|---:|---:|---:|
| Chiamate, prima | 242 | 287 | 301 | 816 |
| Chiamate, dopo | 223 | 238 | 250 | 271 |
| Triangoli, prima | 1.112.283 | 1.361.312 | 1.383.918 | 3.175.024 |
| Triangoli, dopo | 751.565 | 838.705 | 856.543 | 916.069 |
| Dati inviati alla GPU, prima | 0 kB | 66 kB | 6,2 MB | 102,5 MB |
| Dati inviati alla GPU, dopo | 0 kB | 66 kB | 0,3 MB | 1,8 MB |
| JavaScript, prima | 3,7 ms | 5,9 ms | 11,5 ms | 71 ms |
| JavaScript, dopo | 3,5 ms | 5,6 ms | 7,6 ms | 16 ms |

L'intervallo più lungo fra due fotogrammi passa da 67 a 17 ms. I tempi vengono da due prove in ordine opposto, a computer libero: media, e il peggiore dei due massimi. Con altri lavori in corso la mediana di JavaScript è arrivata al triplo: per confrontare due build alternale. Le prime tre misure non cambiano da una prova all'altra.

**Lavoro per pixel.** Tempo minimo della GPU per la sola scena a 3376 × 1560 pixel, dove pesano più i pixel dei vertici (`TEMPO=1` in `scripts/pesi.mjs`):

| Vista | Prima | Dopo |
|---|---:|---:|
| Centro, 18 s | 0,66 ms | 0,35 ms |
| Castello, 75 s | 0,60 ms | 0,37 ms |
| Corso, 34 s | 0,25 ms | 0,18 ms |
| Corso, 69 s | 0,32 ms | 0,22 ms |
| A piedi sul Corso | 0,32 ms | 0,15 ms |
| Da metà città verso nord | 0,48 ms | 0,29 ms |
| Dal limite a est verso la Sila | 0,20 ms | 0,17 ms |

- **Dati rispediti alla GPU.** Three.js clona le uniformi di ogni materiale. Le due tabelle della [luce del cielo](../src/cielo.ts) ripartivano intere, 6,2 MB, a ogni nuovo materiale delle dissolvenze: circa tre volte al secondo in volo. Per lo stesso motivo nel gioco, fuori dalle catture, quella luce restava spenta sui materiali già compilati. Ora i materiali condividono le stesse uniformi, anche su computer.
- **Ombre.** La mappa larga aveva un pixel da un metro e ci entravano ringhiere, davanzali, lampioni e sassi. Ora contano solo nella mappa nitida attorno a chi cammina. La mappa larga nuova si disegna in alcuni fotogrammi accanto a quella in uso. Quattro letture della GPU danno gli stessi pesi delle sedici di prima. [Come funziona](blocchi.md#ombre-sul-telefono)
- **Scatti a metà volo.** L'erba si piantava sotto il drone a ogni quota, e la prima volta faceva preparare tronchi, marciapiedi e scale in un solo fotogramma. Ora quei dati si leggono durante il caricamento, e sul telefono l'erba cresce solo sotto i 30 m.
- **Rilievi delle aperture.** Si vedevano per settori interi di 250 m, fino a 530.000 triangoli. Ora arrivano in celle da 83 m.
- **Lontananza.** Oltre 600 m i muri hanno il colore medio di intonaco e finestre, oltre 1200 m le case quasi rettangolari hanno quattro angoli, oltre 450 m i luoghi si riuniscono in pochi disegni.
- **Oltre il limite.** Suolo e case dell'anello si dividono in quattro quarti, non in quadrati. Le case non hanno i muri che guardano lontano dalla città, perché nessuno li vede. Oltre 2200 m quelle sotto i 500 m² diventano un fronte rivolto alla città con una striscia di tetto: due pixel. La grana del suolo più piccola del pixel sfuma nella sua media.
- **Cielo.** Si disegna dopo tutto il resto, solo dove non c'è altro.
- **Chiome lontane.** Otto facce disegnavano un rombo. Ora sono più grandi di un quinto e lo shader toglie ciò che esce da una palla di foglie.
- **Suolo.** Valeva da solo due terzi del lavoro per pixel. Si disegna per ultimo, dove le case non lo coprono, e salta l’usura più piccola del pixel. Oltre 110 m spariscono anche i giunti da 50 cm fra le lastre, che da lontano sfarfallavano.
- **Safari.** WebGL prende i valori `flat` dall’ultimo vertice, Metal dal primo: senza l’estensione `WEBGL_provoking_vertex` il browser riscrive gli indici di facciate e alberi. Il codice di ANGLE lo conferma, il guadagno su un iPhone resta da misurare.
- **Nitidezza.** L’occlusione si calcola su un pixel ogni quattro e si distende senza superare i bordi. Il tempo risparmiato va ai contorni, ora levigati, anche quelli dei [crinali lontani](orizzonte.md#foschia), e a più pixel: fino a 1,5 per punto dello schermo invece di 1,35, e 0,96 al gradino più basso invece di 0,81. [Risoluzione minima prima e dopo](volo/telefono/scala-minima.jpg) · [Risoluzione piena prima e dopo](volo/telefono/scala-piena.jpg)

## Limiti per computer

Massimi del 1° gennaio 2027 su `e3e909a`, con viewport di 1440 × 900 a densità 1, in Chromium 156 su Linux con RTX 5090. I voli guidati si misurano con `npm run check:flight -- --computer-load`, le pose libere con `DESKTOP=1 node scripts/volo-libero.mjs`. Il collaudo completo si ferma se uno dei due voli supera i limiti per computer di [phone.mjs](../scripts/phone.mjs), come per il telefono.

| Impostazioni da computer | Centro | Corso | 304 pose libere | Limite |
|---|---:|---:|---:|---:|
| Chiamate di disegno | 559 | 620 | 558 | 650 |
| Triangoli | 2.730.837 | 3.115.601 | 2.872.779 | 3.300.000 |
| Chiamate con il ridisegno delle ombre | 1.083 | 1.347 | 1.196 | 1.420 |
| Texture, MB stimati | 783 | 839 | 839 | 920 |
| Geometrie, MB stimati | 145 | 216 | 198 | 240 |

I limiti stanno circa il 5% sopra il più alto dei due voli per chiamate, anche con le ombre, e triangoli, e circa il 10% per la memoria. Tutte le pose libere li rispettano. La memoria è quella richiesta a WebGL: le pose libere riportano il massimo in una vista.

Su computer la scena continua a riempirsi dopo un salto. L'erba si pianta a piccoli gruppi e in circa 20 delle 91 pose del volo in centro era incompleta dopo i cinque fotogrammi di attesa del telefono: il picco di triangoli cambiava fra le prove, da 2.704.833 a 2.712.061. La misura aspetta quindi l'erba, le [pagine di dettaglio](#pagine-di-dettaglio-su-computer) e l'ortofoto ovest. Così tre ripetizioni sulla stessa build danno valori identici in tutte le grandezze.

Nel collaudo completo i voli da telefono e da computer corrono insieme: da 23 a 26 s, contro i 13 del solo telefono. Sono misure di carico su una sola scheda grafica: non dicono nulla sulla fluidità di un portatile.

## Quattromiglia e Arcavacata

Con i 7,48 km² di [Quattromiglia, Arcavacata e UniCal](places/quattromiglia-unical.md), la superficie navigabile sale a 34,2 km². Misure del 1º gennaio 2027 con `npm run check:flight` in Chromium sulla RTX 5090. Le soglie si applicano ai due voli guidati. La memoria è quella stimata dalle richieste a WebGL. [Limiti del collaudo](../scripts/phone.mjs)

| Profilo e volo | Chiamate | Triangoli | Chiamate con il ridisegno delle ombre | Texture (MB) | Geometrie (MB) |
|---|---:|---:|---:|---:|---:|
| Telefono · Centro | 274 | 835.407 | 431 | 154 | 48 |
| Telefono · Corso | 267 | 937.520 | 452 | 165 | 71 |
| Limite telefono | 300 | 1.050.000 | 520 | 180 | 105 |
| Computer · Centro | 586 | 2.803.307 | 1.177 | 812 | 154 |
| Computer · Corso | 640 | 3.108.173 | 1.373 | 868 | 219 |
| Limite computer | 750 | 4.000.000 | 1.650 | 1.050 | 300 |

## Texture più leggere con la mappa estesa

Con [Andreotta, Castrolibero, Rende centro storico](https://github.com/CarloLucibello/Cosenza3d/pull/233) e [Donnici](https://github.com/CarloLucibello/Cosenza3d/pull/234) la superficie navigabile è arrivata a 46,3 km² e il volo sul Corso da telefono a 181 MB di texture, oltre il limite di 180. Due modifiche tolgono memoria senza cambiare l’immagine:

- **Luce del cielo a pagine.** Le due texture coprivano tutto il rettangolo che contiene la città, 174 km². Ora tengono intere solo le parti con il terreno di gioco. [Come funziona](materiali.md#luce-fra-i-palazzi-e-ombre-vicine)
- **Ombre sul computer come sul telefono.** La GPU confronta direttamente la profondità, a 24 bit, e non serve più una texture di colore a 4 byte per pixel. Sul telefono le due mappe larghe condividono il colore, che nessuno legge.

Misure del 1º gennaio 2027 in Chromium sulla RTX 5090, rispetto a `main` a `7e92a0f`. Chiamate, triangoli e geometrie non cambiano.

| Texture, MB stimati | Prima | Dopo | Limite |
|---|---:|---:|---:|
| Telefono · volo sul Corso | 181 | 166 | 180 |
| Telefono · 592 pose libere | 186 | 171 | 180 |
| Computer · 592 pose libere | 974 | 899 | 1.000 |

Il limite da computer scende da 1.050 a 1.000 MB. La memoria JavaScript sul telefono cala di 26 MB, perché le copie dei dati del cielo si liberano dopo l’invio alla GPU, e resta ferma nei giri ripetuti di `scripts/flusso-check.mjs`. Il file del cielo passa da 2,9 a 2,4 MB.

Trovare la pagina costa una lettura in più per pixel: il passaggio principale della scena da telefono dura fra l’1 e il 4% in più in sei viste. Sul computer le ombre compensano e dura fra l’1 e il 4% in meno.

`scripts/confronta.mjs` non trova differenze visibili in 85 viste per profilo, alle 9 e alle 21:30, e sul computer anche alle 18:30. Lo stesso vale per 20 viste dai bordi della mappa verso l’esterno, dove le pagine sono meno dettagliate. Lo scarto massimo è 1,3 livelli su 255, a parte una vista sul bordo che ripetuta è rientrata nel rumore della cattura.

## Caricamento progressivo all’avvio

Primo fotogramma di **Gioca** e **Mappa 3D** in Chromium 156 su arrakis con RTX 5090. Il server locale ha limitato il traffico a 10 Mbit/s e atteso 100 ms prima di ogni risposta. Ogni apertura parte con la cache vuota. I MB contano i corpi delle risposte completate entro il primo fotogramma, comprese quelle dei worker. Sono singole misure per profilo, con il telefono emulato in orizzontale. La build precedente è `7022ba3`.

| Apertura | Tempo prima | Tempo dopo | Scaricati prima | Scaricati dopo |
|---|---:|---:|---:|---:|
| Gioca · computer | 29,49 s | 21,28 s | 35,23 MB | 24,81 MB |
| Gioca · telefono | 18,98 s | 15,91 s | 22,44 MB | 18,10 MB |
| Mappa 3D · telefono | 15,47 s | 12,83 s | 18,13 MB | 14,42 MB |

Il primo blocco di geometrie pesa ancora 6,00 MB sul computer e 2,30 MB sul telefono. Il primo fotogramma conserva i parapetti vicini e le aperture degli edifici davanti al drone. Le montagne lontane si aggiungono dopo. Nelle catture a scena assestata della confluenza, del Duomo e del Corso i pixel coincidono. A Rende lo scarto medio è inferiore a 0,01 livelli su 255. [Prima](volo/avvio/prima.jpg) · [Dopo](volo/avvio/dopo.jpg)

Le collisioni per settore restituiscono le stesse quote e gli stessi ostacoli del file unico in 378.910 punti, inclusi i bordi. Le tabelle delle strade concordano in tutte le 681.442 celle. [Che cosa si carica all’avvio](blocchi.md#che-cosa-si-carica-allavvio)

Il collaudo di volo conta le chiamate e i triangoli della scena a partire dal passaggio della camera. Il picco con le ombre usa il totale del fotogramma, anche quando il ridisegno avviene dopo l’arrivo di un settore di alberi.

## Prove su telefoni reali

Il 27 dicembre 2026 un Pixel 10a in orizzontale ha completato il volo sul centro storico dal menu **Pausa → Prova prestazioni**. La versione di Chrome non è stata annotata.

| Commit pubblicato | Dispositivo | Durata | Fotogrammi | Risoluzione più frequente | FPS mediani | p95 | Oltre 100 ms |
|---|---|---:|---:|---:|---:|---:|---:|
| [`13ca89c`](https://github.com/CarloLucibello/Cosenza3d/commit/13ca89c4cf8e2999bcdfae9ac7ab207e56075f73) | Pixel 10a · Android · Chrome | 90 s | 5.398 | 1246 × 554 | **59,9** | 16,7 ms | 0 |

Il volo supera l’obiettivo di 30 FPS mediani su Android. La risoluzione di rendering è cambiata durante la prova ed è tornata a 1246 × 554. Il pannello di questa versione mostrava solo la risoluzione più frequente, quella iniziale e quella finale. Le dimensioni intermedie restano sconosciute. La prova su iPhone con Safari, i comandi touch e le sessioni di dieci minuti restano da verificare.

## Ripetizione

Esegui `npm test`, poi `npm run check:flight -- --benchmark` per la misura di 90 secondi oppure `npm run check:flight -- --soak` per dieci minuti. Aggiungi `--corso` per misurare il volo lungo Corso Mazzini. Usa `--phone` per la misura con le impostazioni da telefono e `--computer-load` per il solo carico con quelle [da computer](#limiti-per-computer). In `.cache/flight/` trovi i file JSON delle misure e le immagini dei controlli. La metrica p95 indica il tempo entro cui si è concluso il 95% degli intervalli tra fotogrammi.

Su telefono apri **Pausa → Prova prestazioni**. Tieni il telefono in orizzontale e lascia terminare il volo senza toccare le leve. Con **Copia risultati** puoi incollare il riepilogo nella [issue #20](https://github.com/CarloLucibello/Cosenza3d/issues/20). Se il browser omette il modello o la versione, aggiungili a mano. Per una cattura basta il pannello del gioco.

Il commit è quello dei sorgenti al momento della build. Se si parte da uno ZIP senza Git il campo indica «Non disponibile». Le risoluzioni sono le dimensioni in pixel della scena disegnata dal gioco. Se cambiano, il pannello mostra la più frequente e le altre osservate, anche quando il volo finisce alla risoluzione di partenza.

Per la verifica di riconoscibilità avvia `?check=1&tour&hud=0` e chiedi a una persona che conosce Cosenza di identificare i luoghi senza anticiparne i nomi. La verifica con un osservatore locale resta aperta nella [issue #16](https://github.com/CarloLucibello/Cosenza3d/issues/16).
