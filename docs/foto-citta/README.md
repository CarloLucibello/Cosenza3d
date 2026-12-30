# Dalle fotografie a una strada riconoscibile

Il [piano della #156](https://github.com/CarloLucibello/Cosenza3d/issues/156) propone di lavorare per tratti di circa 100 m, conservare le osservazioni per porzione di superficie e consegnare insieme le modifiche della zona. La prima scheda di strada usa i riferimenti pubblici. La fusione con i contributi e l’aggiornamento del modello sono i passaggi successivi.

## Scheda di strada

Esegui `npm run foto-citta` e apri **`.cache/foto-citta/strade.html`** nel browser. Il comando usa le sagome e i metadati in locale, senza scaricare foto, accedere alla raccolta privata o cambiare i dati del gioco. I link alle fonti richiedono la rete. [Metodo e risultati della ricognizione](prova.md)

![Pianta e sovrapposizione delle viste del palazzo vicino a San Gaetano](../volo/copertura-strada.png)

1. Scegli il tratto e seleziona un lato sulla pianta o con i pulsanti ordinati da A a B. Il numero del pulsante vale solo per questa scheda. Per ritrovare il muro usa ID della parte e indice del lato.
2. Controlla le celle comuni a più scatti e le griglie delle singole viste. Alza il minimo da 12 a 24 celle su 60 per escludere le viste più parziali. Due inquadrature della stessa foto contano una volta. Si conserva quella con più celle sul lato, a parità la prima per ID del confronto.
3. Apri **Altri riferimenti da controllare** prima di programmare una passeggiata. Sono foto legate a una delle sagome o a un soggetto entro 50 m dal segmento, anche con posizione indicativa. Restano fuori dai conteggi finché manca una proiezione sufficiente. A Piazza Loreto e in via Misasi il campione iniziale offre tre riferimenti da esaminare per tratto.
4. Verifica sulla foto le parti scoperte e la destinazione della modifica. Un prospetto generico può ricevere nuovi campi in `public/data/prospetti.json` secondo le [regole delle serie](../serie.md). Un lato dedicato rimanda al modulo che lo disegna. La griglia da sola non autorizza nessuna misura.

Per un altro tratto indica i due estremi in metri locali, prima X verso est e poi Z verso sud. Per esempio, per 100 m su via Misasi usa

```sh
npm run foto-citta -- --tratto -775.4,-1474.1 -776.3,-1374.1
```

Il comando riscrive `strade.html` e `strade.json` nella cache. Senza argomenti ripristina i quattro esempi. Scegli un segmento rettilineo lungo la strada. Per una curva ripeti il comando su più tratti. Gli estremi descrivono l’asse da studiare e non costituiscono indicazioni di cammino.

**Come leggere i limiti.** Il [censimento](../../scripts/serie/tratto.mjs) valuta i lati esterni lunghi almeno 5 m e alti almeno 2 m. Basta che uno degli undici punti equidistanti del lato si proietti all’interno del segmento, entro 25 m, rivolto verso la strada e senza altre sagome sul percorso in pianta. La pianta può includere una porzione minima di un muro lungo e trascurare i passaggi sopra gli ostacoli bassi. Non comprende modelli privi di sagoma di riferimento. La griglia è riferita al lato intero, da sinistra a destra guardando la parete. In `strade.json`, per ogni soglia, `celle[6*i+j]` conta gli scatti nella colonna `i` e nella riga `j` partendo da zero in basso a sinistra.

A [San Gaetano](prova.md#due-foto-due-decisioni-a-san-gaetano) la stessa coppia di foto copre in comune 58 celle su 60 della chiesa e appena 3 su 60 del palazzo vicino, secondo la proiezione indicativa. La scheda suggerisce di verificare le finiture della chiesa e riprendere il palazzo con lo spigolo e l’attacco a terra. Oggi [il lettore](../serie.md) sceglie un muro principale per gruppo di foto.

**Che cosa esiste già.** L’app raccoglie serie, il catalogo conserva le fonti, il lettore propone prospetti, il generatore completa i campi ignoti e il gioco carica blocchi. La [ricognizione ripetibile](prova.md) qui allegata misura i limiti dell’archivio. I passaggi sotto sono una proposta di sviluppo.

## Le tre priorità

1. **Orientare una foto una volta e sfruttarla tutta.** Fra 532 frontali e scorci di lavoro solo 43 hanno un punto di scatto documentato. Le serie nuove possono servire da riferimento per ritrovare le foto web dello stesso isolato. Conoscere la posizione dell’edificio aiuta a cercare la fotografia giusta, ma non dà la posa.
2. **Rendere aggiornabili anche i luoghi già curati.** Nelle 73 foto con viste di confronto solo uno dei 16 lati candidati che ricorrono in almeno due immagini è ammesso dal filtro per i palazzi generici. Occorre sapere chi disegna ogni superficie e come proporre una correzione a quel modello.
3. **Misurare la strada intera.** Nella diagnosi iniziale della [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92) il suolo occupava il 41% dell’immagine media su 900 viste a piedi. In 24 confronti con foto il suolo compariva al primo posto fra i difetti 9 volte. Sono dati precedenti ai miglioramenti successivi. Per decidere il prossimo intervento ripeterei la misura includendo soglie, vetrine, alberi e attacchi a terra.

## 1. Sapere che cosa manca prima di chiedere altre foto

Costruire un inventario dalle sagome, dai modelli effettivamente generati, dal terreno, dalle strade e dalle viste raggiungibili. Per ogni tratto censire entrambi i lati, incroci e tutto ciò che si vede a piedi e in volo. Includere anche gli edifici con zero fotografie. Una piazza o una salita può richiedere più tratti sovrapposti.

L’unità stabile è una superficie con un identificatore proprio, coordinate nel sistema locale del progetto, estremi e quota. Un prospetto ha coordinate in metri lungo il muro e in altezza, la pavimentazione una superficie distinta. Il [fronte di Palazzo Valdesi](../places/fronti-storici.md#palazzo-valdesi) attraversa due parti EUBUCCO. Sul Lungocrati uno stesso lato può comprendere più case. Conservare il collegamento fra superficie, intervalli e lati del modello, con la loro revisione. Se cambia il contorno, ricontrollare il collegamento prima di riusare i dati.

Per ogni porzione mostrare separatamente la copertura di **forma, aperture, materiali e dettagli**. Distinguere ignoto, stimato, osservato, verificato e in conflitto. Un tratto coperto da alberi resta ignoto anche se compare in dieci scatti. Un ritaglio di intonaco può risolvere il materiale senza dire nulla sul numero di piani.

La [raccolta esistente](../raccolta.md#serie-fotografiche) può riusare le sue modalità.

| Lacuna | Invito a chi fotografa | Risultato atteso |
|---|---|---|
| Isolato senza riferimenti | **Strada**, camminata di 100 m con scatti ogni 2–3 m e angoli riconoscibili alle estremità | Punti comuni per legare le due strade e copertura continua |
| Edificio incompleto | **Palazzo**, fronte, due scorci e piano terra | Estremi, profondità dei balconi e raccordo con il suolo |
| Un solo dubbio | **Libera** o **Galleria**, per esempio «riprendi di giorno i due negozi fra questi portoni» | Conferma recente di un particolare |
| Portale o statua complessa | **Rilievo**, 20–60 scatti variando punto di vista e una misura nota, se disponibile | Geometria locale da verificare |

Dare precedenza agli scatti che aggiungono più superficie visibile o risolvono un conflitto per minuto di cammino. Nelle vie strette accorciare il passo in funzione del campo inquadrato, per mantenere il [75–80% di sovrapposizione](../riprese.md#sul-posto). Prevedere anche un giro nei settori con pochi dati. A Rende solo 5 settori su 36 hanno una vista localizzata di lavoro. Chi contribuisce deve poter vedere quale parte ha aiutato a ricostruire.

## 2. Unire gli scatti senza perdere la provenienza

- **Archivio pubblico.** Importare ID, fonte, permessi d’uso, autore, impronta, data e tipo di data dal [catalogo](../riferimenti/README.md). Separare foto storiche, dettagli e viste aeree. Una data di pubblicazione non basta a stabilire quando è cambiata una vetrina.
- **Contributi.** Conservare originali, posizioni, identificativi, descrittori e confronti nel percorso privato della raccolta. Usare copie di lavoro con volti e targhe coperti. Registrare separatamente gli usi ammessi per misurare, ricavare una texture e pubblicare un’immagine. In uscita esportare solo dati e risorse autorizzati.
- **Duplicati e verifiche.** Raggruppare impronte identiche, ritagli, ricodifiche e raffiche. Riservare i controlli del catalogo e uno scatto ogni otto delle serie prima di costruire gli indici. Separare anche intere passeggiate di verifica, con altro autore o momento, così il controllo non dipende dal fotogramma quasi identico a fianco. Per tarare il metodo usare strade diverse da quelle del collaudo.

Partire su arrakis con un indice locale SQLite e file privati per blocco. Riutilizzare R2 e Supabase per la raccolta. Una coda persistente conserva i lavori interrotti. Identificare ogni elaborazione con impronta dell’ingresso, versione dello strumento, pesi e parametri. Calcolare una volta le caratteristiche di ciascuna immagine e segmentare ad alta risoluzione solo i ritagli che possono aggiungere informazione.

Per una nuova serie dare subito la precedenza a nitidezza, duplicati e orientamento a bassa risoluzione. Se manca un angolo, l’avviso è utile mentre la persona è ancora sul posto. In seguito raggruppare sulla GPU i ritagli per la segmentazione con SAM e lasciare alla CPU la verifica geometrica. Pianificare ricostruzioni dense solo per zone selezionate. Se una fonte viene ritirata, la relazione fra foto e misure consente di ricalcolare i soli dati che dipendevano da quella fonte.

## 3. Mantenere una ricostruzione metrica locale

1. Selezionare pochi vicini per scatto usando ordine della passeggiata, prossimità, direzione e somiglianza visiva con foto già orientate. Per gli scatti web senza GPS cercare prima i luoghi simili, poi verificare i punti comuni. A 10.000 foto un confronto esaustivo costerebbe quasi 50 milioni di coppie. [Metodi di selezione in COLMAP](https://colmap.github.io/tutorial.html#feature-matching-and-geometric-verification) · [Localizzazione gerarchica di Sarlin e colleghi](https://arxiv.org/abs/1812.03506)
2. Per serie sovrapposte usare COLMAP e rifinire insieme fotocamere e punti 3D con il bundle adjustment. Condividere gli intrinseci solo per lo stesso obiettivo, zoom e ritaglio. Dare a GPS e bussola il peso consentito dalla loro precisione. Verificare che gli spostamenti diano abbastanza parallasse per misurare profondità. Con una foto singola usare i punti 3D già noti o la ricerca di posa attuale.
3. Ancorare il gruppo a metri e orientamento della città con spigoli, terreno, misure note e quote LiDAR. Tenere altri riscontri per la verifica, per esempio la gronda del palazzo di fianco. Se i residui sono sistematici, riaprire la sagoma o il tetto come possibile errore. Forzare le foto sul modello corrente cancellerebbe proprio le differenze da correggere.
4. [Registrare nuove immagini](https://colmap.github.io/faq.html#register-localize-new-images-into-an-existing-reconstruction) sulla mappa locale. Aggiungere punti e rifinire di nuovo solo dove necessario, condividendo punti stabili ai bordi dei tratti. Se il riferimento cambia, riancorare e ricalcolare le misure dipendenti.

**Dove userei DA3.** Come secondo tentativo su gruppi che falliscono la posa o i riscontri indipendenti. Nella [prova del Duomo](https://github.com/CarloLucibello/Cosenza3d/blob/d5f4080d2fc2320c149f92dd175dd207405ad799/docs/prove-posa/README.md) Depth Anything 3 Large 1.1 a fotogramma intero dopo rifinitura dà 2,80 px contro 2,95 di COLMAP sui medesimi 38 punti. Sui dettagli Large non localizza lo scatto riservato. MoGe-2 lascia invariati i due errori massimi a Kennedy. Deciderei in base ai fronti corretti recuperati per ora, includendo i fallimenti e il costo del secondo tentativo.

## 4. Dal pixel all’osservazione

Con la camera stimata, produrre fuori dal gioco una vista della geometria con ID di superficie, profondità e normale per pixel. Incrociarla con le maschere reali della foto. Scartare superfici coperte, riflessi, passanti, veicoli e bordi che cambiano superficie spostando leggermente la camera. Conservare le differenze estese e ripetute fra contorni reali e modello per la revisione geometrica.

Raddrizzare separatamente ciascun piano. Il retro di un balcone, la ringhiera e il marciapiede hanno profondità diverse. Convertire ogni lettura in un dato locale con unità e incertezza, per esempio la larghezza di un’apertura in metri con lo scarto fra viste. Unire solo misure della stessa caratteristica, della stessa porzione e di un periodo compatibile. Una mediana robusta fra riprese indipendenti pesa più di una raffica da un solo punto.

| Dato conservato nell’archivio di lavoro | A che cosa serve |
|---|---|
| Foto, gruppo di origine, epoca, diritti, ruolo | Sapere quali osservazioni sono indipendenti e quali si possono usare |
| Soluzione di posa, versione, riferimenti esclusi, scarti | Invalidare le misure se si sposta la camera |
| Superficie, porzione, caratteristica, valore, incertezza, ritagli e maschere | Risalire dai metri ai pixel e capire quale angolo manca |
| Revisione approvata, prove a favore e contrarie, destinazione nel generatore | Correggere un campo, confrontare con il precedente, annullare una modifica |

**Un nuovo scatto può cambiare una sola cosa.** Se una vetrina è stata rifatta, tenere piani e balconi della scheda approvata. Se la nuova tinta si vede solo di sera, mantenere quella diurna e chiedere una verifica. A [Corso Mazzini](../serie-contributi.md) conservare separato l’intervallo fra 21 e 29 m da nord ancora senza foto. Ai Due Leoni i 7,1 m osservati su 8,8 non vanno stirati sull’intera parete.

## 5. Tradurre le prove in realismo, a tre distanze

| Dove si giudica | Che cosa deve corrispondere al luogo | Come produrlo |
|---|---|---|
| In volo | Ingombri, profilo delle gronde, tetti, corti, alberi e colore delle superfici grandi | LiDAR e ortofoto integrati con viste alte e oblique. Stessa sagoma anche a distanza |
| Dall’altro marciapiede | Ritmo, proporzioni irregolari, balconi, rientri, persiane, zoccolo e vetrine | Parametri in metri, elementi ripetuti condivisi, eccezioni locali per campata |
| A pochi passi | Spessori, profili, soglie, vetro, giunti, abrasioni, macchie, insegne, scarichi e arredo | Geometria dove cambia la silhouette o la parallasse, materiali e dettagli locali per il resto |

Per i [materiali](../verifica-fronti/materiali.md), scegliere più campioni autorizzati della stessa superficie, senza finestre o ombre nette. Compensare esposizione e colore fra riprese. Separare tinta diffusa, grana a scala reale e segni locali di usura. Usare famiglie di rugosità e normali stimate dove le foto non consentono di misurarle. Verificare a due ore del giorno che le ombre seguano il sole. Riutilizzare i materiali di base e riservare le texture specifiche alle differenze riconoscibili.

Per un rilievo ricco di viste, ricostruire in dettaglio solo elementi complessi come un portale scolpito. Confrontare anche una rappresentazione a Gaussian splatting come riferimento offline per [#96](https://github.com/CarloLucibello/Cosenza3d/issues/96). Conservare nel gioco mesh leggere, texture e collisioni coerenti, controllate da viste nuove. Mai attribuire l’identità di un negozio o di uno stemma a una parte nascosta.

Dove mancano immagini usare distribuzioni osservate nella stessa zona, epoca e tipologia per migliorare il generatore degli [strati](../strati/README.md). Tenere separati i metri stimati da quelli verificati. Se un difetto ricorre in molte strade, correggere prima la regola comune e poi le eccezioni documentate.

## 6. Pubblicare una modifica piccola e controllabile

- **Prospetto generico.** Oggi `--applica` aggiunge lati nuovi. Per aggiornare quelli esistenti introdurre una proposta per campo con valore precedente, nuova misura e versione di partenza. Se la scheda è cambiata nel frattempo, rifare il confronto. Mantenere i completamenti stabili del [generatore](../prospetti.md) sulle parti non osservate.
- **Facciata o luogo dedicato.** Presentare una modifica alla scheda sorgente del `Side` o del `Place` e lasciarla in revisione. Per le geometrie disegnate direttamente in codice mostrare coordinate, foto e confronto prima/dopo. Un lato dedicato non deve ricevere un prospetto generico ignorato dal disegno. Il [registro condiviso](../../src/places/fronti/centro.ts) corregge già questo caso per dieci lati di San Gaetano, Valdesi e Santa Maria delle Vergini.
- **Suolo e intorno.** Correggere i dati dello strato competente. Se cambia la forma di un edificio, verificare le dipendenze su marciapiedi, classi del suolo, vegetazione, ombre, quote, percorsi e collisioni. Un cambio di intonaco ha dipendenze molto più limitate.

Preparare una scheda privata per strada con vista precedente, proposta, foto di lavoro nella stessa posa e scarti evidenziati. Inviare al revisore conflitti, geometrie importanti e un campione casuale dei casi facili. Verificare che il campo modificato raggiunga davvero il disegno. Una scrittura senza effetto visibile va spiegata prima di contare il miglioramento. Aprire le foto riservate solo a proposta congelata. Se si corregge il modello a partire da un controllo, per la prova successiva servirà uno scatto indipendente.

Riutilizzare i calcoli per foto e superficie. Per l’anteprima rigenerare il tratto e i vicini coinvolti. La [build attuale](../blocchi.md) conserva la città per impronta complessiva e produce blocchi denominati per contenuto. Tenere la build completa per il rilascio, confrontando i risultati con l’anteprima prima di affidarsi alla rigenerazione parziale. Conservare la revisione precedente per il ripristino. Per ogni contributo usato seguire la [procedura di confronto privato e avviso](../raccolta.md#avvisare-chi-ha-contribuito).

## 7. Primo esperimento e decisione

**Prima consegna.** Una scheda di 100 m che mostri tutti i fronti, le foto proiettate per porzione, quali campi si possono modificare e il prossimo scatto utile. Generare le proposte in parallelo al metodo attuale, senza applicazione automatica. Provare San Gaetano e Valdesi per verifica tecnica sui casi già noti. Usare per la valutazione strade nuove.

**Ordine di sviluppo.** Estendere prima la [ricognizione](../../scripts/serie/ricognizione.mjs) con la visibilità per pixel e la destinazione di ciascun lato. Aggiungere poi il riuso delle pose fra catalogo e serie. Per la prima strada seguire tre modifiche fino al gioco, una fila di aperture, un campione di intonaco e un tratto di marciapiede. Solo dopo aver misurato dove si perde tempo automatizzare la revisione e le anteprime locali.

**Campione proposto.** Partire da piazza Loreto e via Misasi come in [#93](https://github.com/CarloLucibello/Cosenza3d/issues/93), aggiungere un vicolo in pendenza e un tratto di Rende poco fotografato. Annotare prima tutti i fronti e i metri effettivamente visibili, comprese le occlusioni. Per ogni tratto fare una ripresa di lavoro e una passeggiata indipendente di verifica. Congelare dati, viste e soglie prima di confrontare i metodi.

| Variante | Domanda |
|---|---|
| A. Lettore `serie` e correzione attuale | Quanto tempo costa oggi portare lo stesso tratto fino all’approvazione? |
| B. Mappa locale con COLMAP, più superfici per foto e fusione per campo | Quanti metri in più sono corretti a parità di lavoro? |
| C. Come B, con DA3 solo sui gruppi falliti | Quanti fronti in più superano i controlli, a quale costo e con quanti falsi positivi? |

**Criteri da registrare per ogni strada**

- Riportare due percentuali distinte. Per la posa puntare ad almeno 9 fronti su 10 sul palazzo giusto e gronde entro mezzo metro dal LiDAR. Per l’automazione almeno il 70% di **tutti** i fronti ripresi deve risultare corretto senza interventi, inclusi gli scarti nel denominatore. Sono obiettivi della [#93](https://github.com/CarloLucibello/Cosenza3d/issues/93). Un errore di edificio fra le proposte automatiche blocca l’applicazione della classe interessata finché non se ne capisce la causa.
- Contare metri di fronte verificati per ora di lavoro umano, distribuzione dei minuti di revisione per 100 m, tempi CPU e GPU a cache vuota e calda e ritardo dall’approvazione alla versione giocabile. Come prima soglia di convenienza propongo di raddoppiare i metri per ora a qualità almeno pari e puntare a due giorni per il rilascio. Riportare anche casi senza risultato e tempi di raccolta.
- Giudicare alla cieca le viste riservate del tratto, le [64 viste fisse](../strati/README.md#il-metro) e viste vicine a due ore diverse. Separare riconoscibilità del luogo, scala, materiali, contatto a terra e continuità in movimento. Conservare le inquadrature peggiorate per la correzione. Chiedere anche a chi conosce la via quali elementi mancano.
- Confrontare le build, eseguire `npm test` e i voli su telefono anche sul Corso. In questa prova sul Corso il profilo telefono arriva a 114 MB stimati per le geometrie su [120 ammessi](../../scripts/phone.mjs). Questo margine ridotto motiva il dettaglio selettivo e una verifica anche su dispositivi reali.

Se B migliora la produttività senza regressioni, estenderla isolato per isolato. Attivare C solo nelle condizioni in cui aggiunge misure corrette. Se i tratti restano senza copertura, usare le schede per migliorare le prossime riprese prima di investire in altri modelli.
