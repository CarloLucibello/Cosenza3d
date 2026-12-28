# Dal contributo al modello

Fino a [`72decc4`](https://github.com/CarloLucibello/Cosenza3d/commit/72decc4) due PR integrate documentano l’uso di foto inviate tramite il sito per cambiare la scena. Insieme coprono tre serie serali di Cosenza, con 19 scatti di lavoro e uno riservato. La [#111](https://github.com/CarloLucibello/Cosenza3d/pull/111) ha introdotto la lettura delle serie. La [#107](https://github.com/CarloLucibello/Cosenza3d/pull/107) e la [#108](https://github.com/CarloLucibello/Cosenza3d/pull/108) hanno fornito i controlli sui singoli muri, sulle gronde e sulle file di aperture. Le ricostruzioni basate soltanto sull’atlante pubblico restano fuori dal conteggio.

| Contributo | Che cosa si è potuto correggere | Dove serve ancora giudizio |
|---|---|---|
| [#116, Corso Mazzini](https://github.com/CarloLucibello/Cosenza3d/pull/116) · 5 foto | Un unico fronte crema di 51 m al posto di due palazzi ocra. Le viste raddrizzate hanno dato piani, campate e balconi. Sono cambiati anche selciato, vetrine e nove tavoli con sedute. Un secondo passaggio ha corretto i mobili. | Fra 21 e 29 m da nord manca una foto. Due negozi, parte dei fianchi e le tinte diurne restano stime. La [scheda](places/corso-mazzini-sud.md#langolo-con-via-piave) segnalava un piano di troppo nel palazzo accanto, ora corretto. |
| [#119, piazzetta dei Due Leoni](https://github.com/CarloLucibello/Cosenza3d/pull/119) · 6 + 9 foto | Sulla [parete del Foor Nada](places/via-isonzo.md#la-piazzetta-in-cima-ai-gradini) sono visibili 7,1 m su 8,8. Si riconoscono vetrina, ingresso e tenda. Più viste hanno permesso di disporre sei tavoli e raccordare il lastricato all’ultimo gradino. Lo scatto di verifica conferma la porta fra i vasi e lo zerbino. | Il muro del giardino nasconde il resto della parete. Le pose e le misure degli arredi sono stimate. La luce rossa altera i colori. Le immagini coprono soprattutto il piano terra. |

Il passaggio comune è stabilire **quale tratto di muro si vede e in quale scatto si misurano entrambi gli estremi**. Proiettare i 7,1 m dei Due Leoni sugli 8,8 m interi allargherebbe le distanze di circa il 24%. Sul Corso si rischia invece di riempire il tratto mancante ripetendo le campate vicine.

Le due PR non cronometrano il lavoro fino all’approvazione. Nella [prova storica su tre fronti](verifica-fronti/prova/README.md#tempi-in-secondi) la verifica della posa aveva assorbito circa 241 dei 471,7 secondi di lavoro assistito. Una fonte è stata rimossa. Quel dato indica dove intervenire, senza entrare nelle misure qui sotto.

## Come cambia il lavoro

Una cartella di contributi si elabora con [un solo comando](serie.md#dalle-foto-ai-prospetti). Le foto di verifica sono escluse anche se duplicate in un’altra serie. Ogni gruppo di viste allineate ha un muro principale. Il programma sceglie la foto, cerca la posa, controlla la visibilità e misura le file di aperture confermate da più viste.

| Esito del lotto | Azione |
|---|---|
| Misure compatibili | `--applica` aggiunge i prospetti nuovi per i palazzi generici. Il modello dedicato e le schede già presenti hanno la precedenza. |
| Dati insufficienti | La serie resta in attesa di uno scatto utile. Una foto isolata non richiede una ricerca della camera. |
| Misure dubbie o contrastanti | Il programma riporta i motivi in `eccezioni.json`. La [scelta sulla pianta](serie.md#scegliere-lo-scatto-e-il-muro) e i punti a mano servono per approfondire questi casi. |
| Errore di lettura | Le altre serie si elaborano comunque. Nessun aggiornamento dei dati del gioco per quel lotto. |

Le due PR mostrano i limiti dell’automazione. Il tratto nascosto ai Due Leoni, la disposizione dei tavoli e i raccordi dei gradini richiedono dati su piani diversi. L’omografia del muro non descrive il pavimento. Sul Corso le foto serali non permettono di ricostruire il colore diurno. Il comando evita di esportare queste stime.

## Risultati

### Lettura automatica senza punti indicati

Nella [prova ripetibile a Kennedy](serie.md#prova-sulle-due-viste-di-piazza-kennedy) le due foto pubbliche hanno il solo ID della sagoma. La ricerca ha scelto la seconda al primo tentativo. Sul lato 5 ha trovato 102 punti distinti per l’allineamento e 20 aperture concordi fra i due scatti. Ha ricavato **sei piani sopra il piano terra e cinque campate**. Il [modello di riferimento](../src/corso/nord.ts) ha lo stesso conteggio.

| Larghezze in metri da sinistra, guardando dalla piazza | 1 | 2 | 3 | 4 | 5 |
|---|---:|---:|---:|---:|---:|
| Scheda del modello | 4,18 | 3,06 | 2,84 | 2,96 | 4,02 |
| Lettura con ID del palazzo | 4,468 | 2,983 | 2,760 | 2,938 | 3,981 |
| Lettura con GPS e bussola simulati, senza ID | 3,815 | 3,100 | 2,870 | 3,047 | 4,296 |

La differenza assoluta media rispetto alle larghezze in scheda è **10 cm** per la prima lettura, con massimo 29 cm. Riportando la scheda da 17,06 m ai 17,13 m della sagoma diventa 11 cm. È un confronto su un caso già studiato. La scheda non è una misura indipendente della facciata.

Per la seconda prova ho dato solo allo scatto di riferimento una posizione a circa 5 m dalla prima soluzione, precisione dichiarata 6 m e direzione 184°. Il programma ha ritrovato sagoma, lato e conteggi. La prima campata cambia di 65 cm fra le due letture. Riunendo i due manifesti nello stesso lotto, il sistema blocca quel muro per eccesso di dispersione. Le immagini sono le stesse in entrambe le prove.

**Controllo della posa.** Dopo l’elaborazione ho confrontato i risultati con i [riferimenti già segnati su `kennedy-torre`](verifica-fronti/isolati/vista-kennedy.json). Le due unioni abbinano 15 centri su 15 nella zona osservata, senza proposte spurie. Lo scarto medio è 27,3 px con l’ID e 27,4 px con i sensori simulati, entro i 75 px ammessi per i centri. Sugli estremi del muro lo scarto massimo è rispettivamente **86,6 e 48,9 px**. Entrambe le pose superano la tolleranza di 48 px del controllo manuale. Un buon conteggio delle finestre può quindi accompagnarsi a un errore nella loro posizione assoluta. Per questo la prova riguarda le file e le larghezze stimate. Non certifica la quota delle aperture né l’accuratezza del rilievo su nuovi edifici.

**Tempi su arrakis con Node 26.13.1.** La ricerca ora riusa gli spigoli visibili quando cambiano solo orientamento e focale. Evita anche di ricalcolare i raggi per ciascun muro. Ho cronometrato la sola ricerca dalla strada, a 16 thread, senza riuso della posa, alternando l’ordine delle due versioni. Tutte le pose candidate e i punteggi coincidono esattamente.

| Ricerca sulla seconda foto | Prima dell’ottimizzazione | Dopo |
|---|---:|---:|
| ID del palazzo, prima ripetizione | 23,45 s | 14,81 s |
| ID del palazzo, ordine invertito | 26,48 s | 13,88 s |
| GPS e bussola simulati | 16,97 s | 9,34 s |

L’intero comando automatico, con maschere SAM e segmenti già presenti ma allineamento e posa da calcolare, ha impiegato 19,08 s con l’ID e 13,75 s con i sensori simulati. Ripetendo il primo comando a cache calda la mediana di sei esecuzioni dopo una di riscaldamento è 0,57 s. Sono escluse l’inferenza iniziale di SAM e la build. Queste durate sono distinte da quelle del percorso con riferimenti già segnati qui sotto.

### Suggerimenti GPS e controllo con riferimenti manuali

**Scelta della sagoma.** Su 14 scatti di lavoro dei Due Leoni ho ripetuto la ricerca con i soli metadati. Restano cinque edifici suggeriti per foto. Contando i lati a ogni scatto si passa da 163 a 48 nella serie da nove e da 114 a 44 nell’altra, **da 277 a 92 in totale**. La sagoma del Foor Nada compare fra le cinque in 12 scatti contro 11 e al primo posto in 7 contro 9. Gli scatti comprendono anche altri affacci. Senza un’annotazione del soggetto per foto questi dati misurano quante alternative si esaminano, non la percentuale di scelte corrette.

Nella [prova simulata](../tests/serie.test.mjs) il bersaglio è noto. La fotocamera dista 4 m dal muro, al 10, 30, 50, 70 e 90% della lunghezza, puntata lungo la normale. Sono tre tratti del palazzo crema e uno dei Due Leoni. Posizione esatta e nessuna occlusione simulata.

| Sulle stesse 20 posizioni | Prima | Adesso |
|---|---:|---:|
| Sagoma corretta al primo posto | 14 | 20 |
| Sagoma corretta fra le prime cinque | 17 | 20 |
| Lati proposti in totale | 622 | 157 |
| Prima scelta corretta con bussola spostata di −20° / +20° | 13 / 12 | 18 / 18 |

**Tempo di calcolo.** [Due foto pubbliche di Kennedy](serie.md#prova-sulle-due-viste-di-piazza-kennedy), Node 26.13.1 su arrakis, stessa revisione di SAM e maschere già in cache. Mediana di sei esecuzioni dopo una di riscaldamento, alternando le versioni. Per il comando completo ho eseguito direttamente `node --experimental-strip-types scripts/serie.mjs` con il manifesto e `--isolato` della prova. Il primo ricalcolo riparte senza `allineamento.json`. Il riesame successivo lo riusa.

| Operazione | Prima | Adesso |
|---|---:|---:|
| Solo OpenCV, incluse lettura e mediane dei colori | 1,41 s | 0,85 s |
| Comando completo con ricalcolo | 2,05 s | 1,39 s |
| Riesame con le stesse immagini e maschere | 2,05 s | 0,50 s |

OpenCV ha restituito le stesse corrispondenze e gli stessi campioni e colori per le 522 maschere. Con e senza riuso dell’allineamento i due nuovi `lettura.json` sono identici. Il risparmio del 76% riguarda il riesame al computer. L’inferenza iniziale di SAM, la revisione e la modellazione sono escluse.

**Precisione.** Sui 15 centri già segnati a Kennedy scompare una proposta in più. Lo scarto massimo scende da 32,4 a 30,9 px, quello medio sale da 19,1 a 20,4 px. Con l’altro scatto di riferimento la foto singola dà centri migliori dell’unione. Per questo la [revisione mostra entrambe](serie.md#prova-sulle-due-viste-di-piazza-kennedy) e lascia le correzioni facoltative.

Per misurare il guadagno sul lavoro completo servono nuove serie con soggetto e tratti annotati, uno scatto indipendente e tempi separati per scelta della posa, correzione e collaudo. Il confronto previsto dalla [#93](https://github.com/CarloLucibello/Cosenza3d/issues/93) dovrà contare anche i fronti scartati e gli errori sui piani nascosti. I test qui sopra non stimano quanti fronti si possano approvare in un’ora.
