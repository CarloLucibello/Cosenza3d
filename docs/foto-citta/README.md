# Dalle fotografie a una strada riconoscibile

La [#156](https://github.com/CarloLucibello/Cosenza3d/issues/156) dice che cosa fare, in che ordine e con quali traguardi. Questa guida spiega come farlo con gli strumenti del progetto e che cosa va ancora costruito. I passi hanno gli stessi numeri della issue. [Metodo e numeri delle prove](prova.md)

## Scheda di strada

Esegui `npm run foto-citta` e apri **`.cache/foto-citta/strade.html`** nel browser. Il comando legge il catalogo pubblico, le sagome e il rilievo già nel progetto. Non scarica foto, non apre la raccolta privata e non cambia il gioco.

![Scheda di San Gaetano. A sinistra la pianta, a destra la copertura della casa accanto alla chiesa, sotto le due foto con il muro ripassato in arancione.](../volo/copertura-strada.png)

Foto di Superchilum, [dalla scala](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Gaetano,_Cosenza_01.jpg) e [dalla piazza](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Gaetano,_Cosenza_02.jpg), con il muro sovrapposto. Originali e immagine derivata [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

1. **Scegli tratto e muro**, sulla pianta o con i pulsanti ordinati da A a B. Il numero del pulsante vale solo in questa scheda: nei dati un muro si ritrova con ID della sagoma e numero del lato.
2. **Guarda il muro nelle foto.** Il bordo arancione deve seguire gli spigoli e la gronda. Se gli spigoli cadono altrove la posa è sbagliata per quel muro, e le sue celle non valgono. Se torna tutto tranne la gronda può essere sbagliato il tetto del modello, come alla [chiesa](prova.md#che-cosa-si-vede-con-la-camera-giusta), muro 06 di San Gaetano. Se una foto manca, scaricala con il comando scritto al suo posto e ripeti `npm run foto-citta`.
3. **Leggi la griglia**, 10 colonne per 6 righe viste dalla strada. Le celle scure compaiono in più foto e permettono di controllare una misura, le chiare in una sola, le grigie in nessuna. Con il minimo a 24 celle escludi le viste più parziali.
4. **Prima di uscire apri «Altri riferimenti da controllare».** Sono foto dello stesso edificio o di un soggetto entro 50 m di cui non si sa ancora quale parte mostrino. A piazza Loreto e in via Misasi sono tre per tratto.
5. **Guarda quale file disegna il muro.** Un prospetto generico si corregge in `public/data/prospetti.json`, con le [regole delle serie](../serie.md). Un modello dedicato si corregge nel modulo indicato.

La scheda serve a scegliere la prossima foto e il file da modificare. Non approva nessuna misura.

Per un altro tratto indica i due estremi in metri locali, prima X verso est e poi Z verso sud. Questi sono 100 m di via Misasi:

```sh
npm run foto-citta -- --tratto -775.4,-1474.1 -776.3,-1374.1
```

Senza argomenti tornano i quattro esempi. Per una strada curva ripeti il comando su più segmenti.

**Limiti.** Il [censimento](../../scripts/serie/tratto.mjs) prende i lati esterni lunghi almeno 5 m e alti almeno 2 m, entro 25 m dal segmento e visibili in pianta da almeno un punto della strada. I modelli senza sagoma non compaiono. Alberi, tende e auto non sono considerati. In `strade.json`, per ogni soglia, `celle[6*i+j]` conta le foto nella colonna `i` da sinistra e nella riga `j` dal basso.

### Posa misurata o indicativa

| Posa | Da dove viene | Che cosa dice |
|---|---|---|
| **Misurata** | Una `camera` nei [manifesti degli isolati](../verifica-fronti/isolati/README.md), confermata dagli estremi di almeno un muro | Quale parte del muro si vede. Solo queste foto contano nelle celle |
| **Indicativa** | L’inquadratura da cui si [confronta il gioco](../riferimenti/README.md#ripetere-le-inquadrature-di-un-confronto) | Quale muro compare, non quale parte. In cinque foto su sette era [a 7–22 m dal punto misurato](prova.md#quanto-sbagliano-le-inquadrature-del-gioco) |

Oggi le pose misurate sono 7 su 73. Se le guide di un muro smentiscono la posa, per quel muro la foto resta indicativa anche quando un altro muro torna.

### Misurare una posa

1. Scarica la foto e fai cercare la fotocamera, indicando un muro che si riconosce bene. Bastano una decina di secondi.

   ```sh
   npm run riferimenti -- --scarica chiesa-di-san-gaetano-cosenza-02
   npm run facciate -- nuova prova-posa chiesa-di-san-gaetano-cosenza-02 --sagoma fcc7662e4a8c46dd-2:3 --lato 1
   npm run facciate -- rivedi prova-posa
   ```

2. Nella pagina [trascina gli angoli](../facciate.md#correggerla-a-mano) sugli spigoli veri. Se conosci la focale *f*, controlla che il campo visivo verticale resti 2·atan(*a* / 2*f*), dove *a* è il lato del sensore lungo la verticale della foto.
3. Copia `camera` da `docs/riferimenti/facciate/prova-posa.json` in un manifesto [come questo](../verifica-fronti/isolati/gaetano-valdesi.json) e aggiungi gli estremi del muro a due quote. Con [`scala`](../verifica-fronti/riscontri.md) aggiungi la gronda di un secondo edificio, lontano e **mai usato per trovare la posa**. Se la scheda serviva solo a questo, eliminala.
4. `npm run isolati -- controlla <manifesto>` deve rispondere `posa`, con edificio e scala compatibili. Poi ripeti `npm run foto-citta` e guarda il bordo anche sui muri senza guide.

**Un buon punteggio non basta.** In questo esempio la ricerca si dichiara «sicura», ma gli estremi della chiesa cadono a 79 px dal loro posto. Anche due calcoli a mano tornavano sulle guide ed erano sbagliati: il primo aveva una focale errata e la fotocamera a 8 m dal punto giusto, il secondo prendeva la gronda dal tetto del gioco invece che dal [rilievo](../rilievo.md) e [spostava le quote di 1–2 m](prova.md#come-sono-state-misurate-le-quattro-pose). Fidati di una posa quando la focale è nota, i punti stanno a distanze diverse, lo stesso dettaglio visto da due foto cade nello stesso punto del muro e la gronda di controllo torna.

## 1. Fotografare le strade di prova

| Che cosa manca | Modo dell’app | Che cosa si ottiene |
|---|---|---|
| Un tratto senza foto | **Strada**, su un lato e poi sull’altro, con angoli riconoscibili alle estremità | Punti comuni fra scatti vicini e copertura continua |
| Parte di un edificio | **Palazzo**, fronte, due scorci e piano terra | Estremi del muro, profondità dei balconi, attacco al suolo |
| Un dubbio preciso | **Libera**, per esempio «i due negozi fra questi portoni, di giorno» | Conferma recente di un particolare |
| Un portale, una scalinata | **Rilievo**, 20–60 scatti attorno | Una forma da ricostruire a parte |

- In strada bastano 2–3 m fra uno scatto e l’altro. Nei vicoli serve un passo più corto, per tenere il [75–80% di sovrapposizione](../riprese.md#sul-posto).
- Lascia lo zoom a 1×: con la stessa ottica per tutta la serie c’è un’incognita in meno.
- Riserva la passeggiata di verifica prima di aprirne le foto, con il ruolo `verifica` nel [manifesto della serie](../serie.md#manifesto).

## 2. Finire una strada

Completa prima tutto il tratto in forma semplice, poi rifinisci, come indica la [guida al realismo](../realismo.md). Giudica a tre distanze.

| Da dove | Che cosa deve corrispondere | Con che cosa si ottiene |
|---|---|---|
| In volo | Volumi, gronde, tetti, corti, alberi, tinte delle superfici grandi | LiDAR e ortofoto, controllati con viste dall’alto |
| Dal marciapiede opposto | Ritmo delle campate, balconi, rientri, persiane, zoccolo, vetrine | Misure in metri lungo il muro, con eccezioni per singola campata |
| A piedi | Soglie, vetri, giunti, macchie, insegne, scarichi, arredo | Geometria dove cambia il profilo, materiali e texture per il resto |

Carreggiata, marciapiedi e stalli sono [strati](../strati/README.md): correggi il dato dello strato, non il singolo punto. Nella scheda del luogo in `docs/places/` annota per ogni passaggio minuti umani, tempo degli agenti, calcolo ed esito.

## 3. Confrontare quattro metodi

Prima di iniziare congela elenco dei fronti, metri visibili, foto di lavoro, foto riservate, viste e soglie. Ogni metodo parte dallo stesso commit in un suo branch e non vede i risultati degli altri.

| Metodo | Da dove parte | Che cosa manca |
|---|---|---|
| **Lettore attuale** | [`npm run serie`](../serie.md) e la pagina delle [facciate](../facciate.md) | Legge un muro per gruppo di scatti. Restano fuori piano terra, logge e colori |
| **Mappa metrica locale** | COLMAP, già provato sul [portale del Duomo](../duomo-fotogrammetria.md) | Aggancio a sagome e LiDAR, più muri per foto |
| **Agente che si corregge** | [Passo 4](#4-lagente-che-si-corregge) | Il ciclo automatico e un’anteprima rapida |
| **Texture dalle serie** | [Passo 5](#5-texture-di-facciate-e-pavimenti), sulla geometria migliore | Raddrizzare fronti interi e piano stradale |

Per la mappa metrica:

- Confronta ogni scatto con pochi vicini, scelti per ordine della passeggiata, distanza e direzione. Per le foto web cerca prima i luoghi simili, poi i punti comuni. Con 10.000 foto un confronto completo sarebbe di 50 milioni di coppie. [Selezione in COLMAP](https://colmap.github.io/tutorial.html#feature-matching-and-geometric-verification) · [Localizzazione gerarchica](https://arxiv.org/abs/1812.03506)
- Usa gli stessi parametri ottici solo per scatti con lo stesso obiettivo, zoom e ritaglio.
- Aggancia il gruppo con alcuni spigoli e quote LiDAR e tieni gli altri per la verifica. Se lo scarto è sistematico, controlla sagoma e tetto: forzare le foto sul modello cancellerebbe le differenze da correggere.
- Aggiungi le foto nuove [alla mappa già fatta](https://colmap.github.io/faq.html#register-localize-new-images-into-an-existing-reconstruction).

Conta i risultati su **tutti** i fronti ripresi, compresi quelli senza esito. Per il giudizio alla cieca usa [`npm run metro`](../strati/README.md#il-metro) insieme alle foto riservate.

## 4. L’agente che si corregge

1. L’agente riceve sagoma, quote LiDAR, file che disegna il muro e foto del tratto, in copie senza GPS e con volti e targhe coperti.
2. Scrive o corregge la scheda e cattura il gioco **dalla stessa camera della foto**. Una posa misurata ha lo stesso formato delle [coppie di confronto](../riferimenti/README.md#ripetere-le-inquadrature-di-un-confronto): con `soloConfronto` non sposta gli alberi. Foto e cattura si sovrappongono, quindi uno spostamento si misura in metri. [Esempio a San Gaetano](prova.md#che-cosa-si-vede-con-la-camera-giusta)
3. Elenca le differenze dalla più grande, corregge e ripete, entro un numero massimo di giri.
4. `npm run isolati -- controlla` confronta la larghezza del muro con la sagoma e, se indicata, la gronda di un secondo edificio con il LiDAR. Se non tornano, la scheda si ferma. Se lo stesso scarto ricorre in più foto, il sospetto passa al modello.
5. Un secondo agente vede solo foto e catture, con la [traccia per la critica](../realismo.md#critica-indipendente), e decide se il risultato basta.

Va ancora costruita un’anteprima del solo tratto: oggi ogni correzione richiede la [città completa](../blocchi.md), circa 80 secondi su arrakis per la sola versione da computer.

## 5. Texture di facciate e pavimenti

- Raddrizza un piano per volta. Muro, fondo della loggia, ringhiera e marciapiede stanno a profondità diverse: insieme si deformano.
- Per intonaci e pietra scegli campioni senza aperture, ombre nette e ostacoli, con la [ricetta dei materiali](../verifica-fronti/materiali.md). Pareggia esposizione e colore fra gli scatti.
- Tieni separati tinta, grana e segni locali. Rilievo e riflessi restano quelli del gioco, perché le foto non li misurano.
- Controlla il risultato a due ore del giorno: le ombre devono seguire il sole.
- Non completare a memoria un’insegna, un marchio o uno stemma coperti.

## 6. Unire le osservazioni nel tempo

| Che cosa conservare | Perché |
|---|---|
| Foto, gruppo di scatti, data, diritti, ruolo | Sapere quali osservazioni sono indipendenti e quali si possono usare |
| Posa, focale, versione del calcolo, punti di verifica, scarti | Ricalcolare le misure se la fotocamera si sposta |
| Muro, tratto in metri, campo, valore, incertezza, ritaglio | Risalire dalla misura ai pixel |
| Valore precedente, prove a favore e contro, approvazione | Correggere un solo campo e poter tornare indietro |

- **Conserva la focale.** In una [prova su quattro foto](prova.md#quanto-aiuta-la-focale) la ricerca automatica sbagliava di almeno 4 m senza conoscerla, di 1,9–3,5 m conoscendola. Per le foto scelte dalla galleria sta nell’originale archiviato, per gran parte di quelle di Commons nei metadati della fonte. Gli scatti dal vivo dell’app non la registrano: va stimata una volta per telefono. La ricerca attuale non la accetta ancora come dato.
- **Cerca oltre le etichette.** Nella [prova sulle coppie](prova.md#2-cosa-possiamo-recuperare-cercando-oltre-le-etichette) 11 dei 70 allineamenti confermati uniscono foto con soggetti diversi.
- **Aggiorna un campo alla volta.** Se una vetrina è cambiata, piani e balconi restano. Una tinta vista solo di sera non sostituisce quella diurna.
- **Registra il tratto visto, non il muro intero.** Ai Due Leoni si vedono 7,1 m su 8,8: stirarli su tutta la parete allargherebbe le distanze del 24%.
- **Riprendi i lavori interrotti.** Identifica ogni elaborazione con impronta della foto, versione dello strumento e parametri.

## 7. Pubblicare con poche revisioni

- **Prospetto generico.** `npm run serie -- <cartella> --applica` aggiunge solo i lati nuovi. Per aggiornare quelli esistenti serve una proposta per campo, con valore precedente, misura nuova e versione di partenza.
- **Modello dedicato.** Proponi la modifica nel file indicato dalla scheda di strada, con foto e confronto prima/dopo.
- **Suolo e volumi.** Se cambia la forma di un edificio, rigenera ciò che ne dipende, come marciapiedi, classi del suolo e alberi. L’ordine è in [AGENTS.md](../../AGENTS.md).
- **Effetto visibile.** Controlla che la modifica arrivi davvero nel gioco. Un dato scritto e ignorato dal disegno non è un miglioramento.
- **Rilascio.** Build completa, `npm test`, viste fisse e [avviso a chi ha contribuito](../raccolta.md#avvisare-chi-ha-contribuito).

## 8. Dove mancano le foto

Dalle strade finite ricava quanto spesso compaiono colori, campate, balconi e piani terra, per zona ed epoca, e passa le frequenze al [generatore](../prospetti.md). Se un difetto si ripete in molte strade correggi prima la regola, poi le eccezioni. Tieni i metri stimati separati da quelli verificati.
