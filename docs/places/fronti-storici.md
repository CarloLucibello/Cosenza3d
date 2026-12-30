# San Gaetano, Santa Maria delle Vergini e Palazzo Valdesi

I tre fronti sono in `src/places/fronti/`. Su ciascun lato di una sagoma EUBUCCO, `fronte` chiude il muro fino alle falde esistenti. Se il prospetto scavalca una divisione fra due sagome, finestre e cornici seguono un solo asse. Il parapetto prende il posto dello sporto generico sul lato interessato. Le quote del suolo vengono dal terreno del gioco. Le dimensioni delle aperture, le sporgenze e i colori sono stime dalle foto.

## San Gaetano

La [scheda del Catalogo generale dei Beni Culturali](https://catalogo.beniculturali.it/detail/ArchitecturalOrLandscapeHeritage/1800006677CS) colloca la chiesa in Piazza Tommaso Ortale. La scala sul pendio e la terrazza a destra permettono di riconoscere il lato 1 di `fcc7662e4a8c46dd-2:3` e i lati 0 e 1 di `:5`. Il fronte della chiesa misura 11,52 m in pianta. Fra le due estremità il terreno scende da 245,70 a 242,52 m.

La soglia è 1,24 m sopra il terreno al centro del muro. Dal pianerottolo scendono undici gradini larghi a ventaglio, con pedata di 35,5 cm e alzata di 17 cm. Ogni gradino ha il proprio piano di appoggio. L’apertura del portale è di 2,82 × 5,36 m, la cornice esterna dell’oculo ha un raggio di 1,78 m. Sull’ala laterale la terrazza riprende la quota della soglia.

Le [foto di San Gaetano](../riferimenti/indice.md#arenella-e-spirito-santo_gaetano) di Superchilum e Lupo silano 1914 (2022, CC BY-SA 4.0) precedono i lavori in piazza. Quelle del 2013 di Salvatore Migliari (CC BY 3.0) aiutano a leggere l’attacco della scala. I colori delle finiture dopo i lavori restano da verificare. L’immagine sopra il portale è accennata con campiture di colore. Cupola e campanile laterale restano da rilevare.

## Santa Maria delle Vergini

In via Gaetano Argento il portale catalano tamponato appartiene al convento. Il lato 3 di `818a24cd35684f8b-0:5` corre per 22,62 m lungo una salita di circa 2 m. La soglia murata è a circa 286 m di quota. Le finestre seguono due fasce orizzontali e le aperture alla base seguono la strada.

La chiesa è arretrata fra le parti `:8` e `:11`. Dalla strada si guarda attraverso l’inferriata verso il sagrato e la porta a due battenti. Il cancello ha una luce di 3,16 m, con imposta dell’arco a 4,32 m e sommità del muro a 7,74 m. Nel gioco resta chiuso. La vista `vergini-atrio` parte già dietro il cancello. L’apertura della chiesa misura 2,84 × 4,92 m. Gli intagli delle ante e le volute in pietra sono semplificati.

Le [foto della chiesa e del convento](../riferimenti/indice.md#vicoli-e-piazze_vergini) di Sailko (2023) mostrano il portale interno, la ghiera e il fronte sulla via. Le foto di Salvatore Migliari (2012) documentano la tamponatura e l’inferriata. Entrambe le serie sono CC BY 3.0.

## Palazzo Valdesi

Il [fascicolo CSD0003 dell’Agenzia del Demanio, pagina 2](https://www.agenziademanio.it/export/sites/demanio/download/documentigare_2019_2/190614_DRC_Lotto-6_SK_CSD0003_Fascicolo-Immobiliare-.pdf#page=2) colloca l’edificio a circa 39,291047° N e 16,256669° E. Il punto del palazzo è distinto da quello della piazza nel catalogo. Il fronte verso est-nord-est unisce il lato 2 di `1e59338205cb419e-0:1` al lato 0 di `:2` per circa 14,4 m.

Nelle [due viste del palazzo](../riferimenti/indice.md#quartieri-centro_valdesi) di Superchilum (2022, CC BY-SA 4.0) si distinguono i riquadri ciechi al piano terra, le persiane, il balcone centrale e la finestra ad arco fra due coppie di lesene. Il corpo centrale arriva a 14,75 m, compresa la copertina, e il balcone sporge di 1,34 m. Le due siepi basse seguono il bordo della piccola aiuola. Posizione e ingombro degli arbusti sono stime. Lo stemma e le modanature sono schematici. La veduta di Salvatore Migliari (2004, CC BY 3.0) serve per l’orientamento della piazza.

Le due finestre laterali misurano circa 2,29 × 2,13 m, incluse le persiane aperte. Le dimensioni derivano dal confronto del gioco con le due foto a posa misurata. [Misure e catture prima e dopo](../foto-citta/valdesi.md)

## Verifica

Le pose `gaetano-*`, `vergini-*` e `valdesi-*` sono in [confronti/issue-61.json](../riferimenti/confronti/issue-61.json). Per ogni posa il file indica la fotografia e cosa confrontare. Le immagini del catalogo restano riferimenti esterni. `tests/fronti-storici.test.mjs` confronta le falde con quelle della città generata e verifica i gradini e le collisioni sui due profili.
