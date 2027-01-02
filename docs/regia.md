# Regia

La Regia è la pagina ausiliaria di chi cura Cosenza3d. Le foto ricevute [si accolgono e si classificano da sole](raccolta.md#decidere-che-cosa-mostra-una-foto): aprila solo quando serve, per correggere o respingere un invio, controllare i muri letti dalle foto o scegliere in quali vie chiederne altre. Gira solo sul computer che la avvia. Il gioco cambia quando unisci la pull request che la Regia apre.

Al primo avvio in una nuova copia del progetto, o quando cambiano le dipendenze, esegui `npm ci` nella stessa cartella da cui avvii la Regia.

```sh
npm run regia
```

Apri l’indirizzo stampato nel terminale. Contiene una chiave: chi usa lo stesso computer senza la chiave non entra. Da VS Code in remoto l’editor inoltra la porta da solo. Con `-- --porta 5000` cambi porta. Servono le dipendenze del progetto, [uv](https://docs.astral.sh/uv/) e `gh` già autenticato. Alla prima lettura si scarica il modello, circa 1,6 GB.

## Che cosa fai tu

Premi **Aiuto** o `?` per aprire la guida della sezione in uso. Le domande accanto ai comandi aprono la spiegazione corrispondente. Con **Chiudi** o `Esc` riprendi da dove eri, anche a metà di una misura.

| Sezione | Che cosa vedi | Che cosa decidi |
|---|---|---|
| **Foto** | Un invio alla volta, con luogo, note e i palazzi riconosciuti in ogni foto | Di solito niente. Puoi correggere i palazzi, **Approvare** o **Respingere** |
| **Muri** | Un muro alla volta: contorno e aperture sulla foto, schema di come sarà nel gioco | **Va bene** o **Scarta**. Le correzioni sono facoltative |
| **Pronti** | I fronti ancora generici che le foto ricevute mostrano bene | Da quale strada fare il [prossimo aggiornamento](#pronti-da-rifare) |
| **Raccolta** | Le vie con più facciate da documentare | **Scegli le 10 più utili**, oppure accendi e spegni le singole vie |

Le decisioni in **Foto** aggiornano subito lo stato degli invii. Per tornare indietro usa **Annulla** nell’avviso. **Pubblica** raccoglie i muri approvati e le modifiche alle vie in una pull request. Prima di aprirla elenca che cosa contiene e quante email partiranno.

Al primo avvio collega la raccolta con l’email di un [account abilitato](raccolta.md#revisionare-i-contributi) e il codice ricevuto.

### Classificare le viste

Di solito non serve: le foto [si classificano da sole](raccolta.md#decidere-che-cosa-mostra-una-foto), e chi lavora al gioco guarda i casi dubbi con `npm run raccolta`. Usa questa pagina per correggere un errore che hai notato o respingere un invio. Ciò che correggi qui ha la precedenza: nessun calcolo lo cambia. Il resto resta aperto a un calcolo migliore.

Una foto conta per tutti i palazzi che mostra, ciascuno con la propria vista. La Regia li ricava dalla posizione, dalla bussola e dall’inclinazione del telefono, senza guardare l’immagine. Ogni palazzo ha una lettera e un colore, uguali sul contorno nella foto, nell’elenco **Palazzi in questa foto** e sulla mappa.

1. **Controlla quelli già spuntati.** Hanno il contorno continuo. Se uno non si vede, toccalo nell’elenco per togliere la spunta.
2. **Guarda sotto Possibili.** Sono quelli incerti, con il contorno tratteggiato. Spunta solo quelli che riconosci.
3. **Aggiungi quelli che mancano** toccandoli sulla mappa. Un altro tocco li toglie.
4. **Scegli la vista di ogni palazzo:** **Frontale** se la facciata è quasi dritta, **Scorcio** se è di lato, **Dettaglio** se se ne vede una piccola parte, **Dall’alto** per una veduta aerea. La Regia ne propone una. Se hai dubbi lascia **Da classificare**.
5. **Sfoglia le altre miniature**, poi premi **Approva**. La decisione vale per tutto l’invio.

![Una foto simulata con due palazzi: il primo è già spuntato, il secondo è possibile](volo/regia/palazzi.png)

Il contorno è una stima. La bussola di un telefono sbaglia spesso di qualche grado e il GPS di qualche metro, perciò può essere spostato rispetto ai muri: confronta la forma e l’ordine dei palazzi vicini. **Nascondi contorni**, o il tasto `C`, libera la foto.

Se nessun palazzo è spuntato compare **Vista della foto**, e la foto conta per la piazza o la zona da cui è stata scattata. Se manca anche la posizione resta fuori dalla mappa, a meno che l’invio indichi già un luogo. Alle foto senza posizione o senza bussola la Regia non può dare contorni: parte dal palazzo indicato nell’invio, se c’è. Per le serie **Palazzo** senza questi dati propone, nell’ordine, scorcio, frontale, scorcio e dettaglio. Correggi la proposta se l’autore ha seguito un altro percorso.

La mappa pubblica rilegge i conteggi all’apertura. Una frontale e uno scorcio possono provenire da fonti diverse. Le altre foto contribuiscono al totale e lasciano aperta la richiesta delle viste mancanti. Una foto di verifica resta fuori dal catalogo e la Regia non ne calcola i palazzi.

Per correggere una serie già approvata sceglila nel **Catalogo dei contributi**, cambia palazzi e viste e premi **Salva palazzi e viste**. La correzione sostituisce la precedente. Un palazzo che togli resta registrato come assente e continua a essere escluso dal catalogo. Se nel frattempo il servizio ha aggiornato le viste, la Regia ricarica la scheda perché tu possa ricontrollarla prima di salvare.

Il pulsante **Annulla** riporta una serie ancora da accogliere nella coda della Regia. Rimane in revisione fino a una nuova scelta.

### Trovare il palazzo in Foto

Trascina il divisore tra foto e mappa per allargare il pannello. Puoi anche selezionarlo con Tab e usare le frecce ← e →. Il browser ricorda la larghezza scelta. Un doppio clic sul divisore ripristina quella iniziale.

In **Cerca una via** basta scrivere parte del nome, per esempio «via Misasi». Scegli un risultato o premi Invio per il primo. La mappa inquadra la strada in giallo. Trascina per spostarti e usa la rotella, due dita o **+** e **−** per cambiare scala. Tocca la sagoma di un palazzo per aggiungerlo alla foto, toccala di nuovo per toglierlo. **Ricentra la mappa** torna ai palazzi della foto o, se mancano, alla vista iniziale.

Se le foto della serie non hanno una posizione, il primo palazzo che tocchi vale anche per le altre ancora vuote. Poi puoi correggerle una per una. Se hai dubbi puoi approvare una foto utile anche senza indicare il palazzo. Se la Regia non riesce a localizzarla, l’invio torna in **Foto**. Per riprendere la lettura, indica il palazzo e scegli **Leggi i muri**.

![La mappa in Foto dopo la ricerca di Piazza Loreto](volo/regia/mappa-foto.png)

Se in alto compare **Errore di lettura**, premilo per vedere il messaggio completo. Se manca un pacchetto come `@napi-rs/canvas`, esegui `npm ci` nella cartella del progetto da cui hai aperto la Regia.

### Una passeggiata per il confronto

Ripercorri la via in un altro momento, da punti diversi dalla prima uscita. In **Raccolta → Dove scattare** scegli il palazzo da cui partire e premi **Copia link** accanto a **Seconda passeggiata**. Il link funziona anche sui lati senza una posizione di scatto suggerita. Contiene solo l’ID pubblico della sagoma e non dà accesso alla Regia né alle foto.

Apri il link sul telefono e controlla che appaia **Verifica privata** prima di scattare. Tutta la serie servirà al confronto. Per riprendere la stessa bozza riapri lo stesso link nello stesso browser. Per una serie separata sullo stesso palazzo invia prima quella in corso. [Come scattare](riprese.md#seconda-passeggiata)

[Dove copiare il link a Loreto](volo/regia/seconda-passeggiata.png) · [La stessa zona sul telefono](volo/regia/loreto-verifica.jpg)

In **Foto** la Regia mostra prima gli invii ordinari. Per le passeggiate di verifica vedi solo luogo, data, codice e numero di foto. Completa le correzioni, salva le viste del gioco e solo allora scegli **Mostra** per quella serie. Se usi il confronto per correggere ancora il gioco, serviranno foto nuove per giudicare la correzione.

Puoi nascondere le foto o decidere se approvarle o respingerle. L’approvazione registra le impronte delle copie di revisione ed elimina le copie locali. La Regia esclude tutta la serie dalle misure dei muri e dal conteggio dei palazzi fotografati.

Prima di misurare i muri, la coda cerca anche ricompressioni e ritagli delle foto riservate già registrate. Lo fa anche per gli scatti di verifica dentro una serie ordinaria. Un riscontro esclude la copia dalle misure. Se una vista di controllo è già servita come foto di lavoro, usa un altro scatto per giudicare la correzione.

### Copie e raffiche nella lettura

Nella stessa lettura la prima copia utile rappresenta lo scatto. Due immagini quasi sovrapposte, riprese entro due secondi, possono essere una raffica e fornire una sola conferma. Due viste da angoli diversi restano utili. La nota dell’invio riporta le immagini escluse e segnala le somiglianze con altri invii. La stessa foto in un altro invio può ancora servire per localizzare un muro, per esempio se il secondo invio indica il palazzo. Le classificazioni delle viste nel catalogo continuano a descrivere le singole foto caricate.

Il confronto usa piccoli gruppi di segni in punti distribuiti nella foto, come spigoli e incroci tra linee. Cerca i punti corrispondenti e controlla che tornino dopo uno spostamento e un cambio di scala. Dalle foto di lavoro riconosce ritagli che conservano almeno il 45% dell’immagine più grande. La raffica richiede l’orario di entrambi gli scatti. Due inquadrature quasi identiche senza orario possono apparire come copie.

Per le foto di verifica la Regia cerca anche ritagli che conservano dal 25% dell’immagine in su. Prima di escludere una foto controlla che quasi tutta l’immagine più piccola sia contenuta nella più grande e che i segni coincidano in almeno tre quadranti della parte comune, con uno scarto mediano entro 1,4 pixel sulla griglia di lavoro. Un ritaglio che supera questi controlli resta fuori dalle misure anche se riporta un altro orario. I ritagli più piccoli, le immagini molto compresse o con pochi dettagli, le rotazioni e le specchiature possono sfuggire.

Le impronte delle nuove letture stanno in `.cache/regia/impronte-foto.json`, con gli stessi permessi dello stato locale. Per le foto di verifica il file conserva l’impronta binaria e il suo formato, senza file immagine, luogo, autore né ora di scatto. Per una copia riconosciuta registra solo il digest esatto, così una versione che mostra più della foto riservata non può estendere la parte riservata alle immagini vicine. Le impronte binarie già registrate restano utilizzabili. Gli invii letti prima dell’introduzione delle impronte visive contribuiscono con le sole impronte esatte di verifica già registrate.

| Campione | Ritagli | Soglie precedenti | Verifica con orario discordante |
|---|---|---:|---:|
| 7 tavole di lavoro | Area conservata dal 53% al 62% | 18/21 | 21/21 |
| 7 tavole di lavoro | Area conservata dal 27% al 37% | 0/21 | 19/21 |
| 20 foto di lavoro del catalogo | Area conservata dal 53% al 62% | 59/60 | 60/60 |
| 20 foto di lavoro del catalogo | Area conservata dal 27% al 37% | 0/60 | 57/60 |

Tutte le 27 immagini ridimensionate e ricompresse sono riconosciute. I 27 ritagli che conservano il 16% restano fuori dal riconoscimento. Gli accorpamenti fra scatti distinti sono 0 su 190 coppie di foto e 0 su 2.660 coppie di un ritaglio e un’altra foto, comprese inquadrature vicine di Palazzo Valdesi, San Gaetano e del Rendano. La prova integrata della Regia invia un ritaglio al 37% in JPEG di qualità 64 e largo 640 px, dopo la cancellazione della copia locale. Il primo allineamento ha uno scarto mediano di 1,64 px. Il ricalcolo su tutti i punti concordi lo fa rientrare nella soglia e il ritaglio resta fuori dalle misure. [Test delle impronte](../tests/regia-doppioni.test.mjs) · [Test della coda](../tests/regia-verifica.test.mjs)

Per ripetere la misura sulle foto reali, scarica i venti ID elencati nel test con `npm run riferimenti -- --scarica <id>`, poi esegui `REGIA_FOTO_LAVORO=1 node --experimental-strip-types --test tests/regia-doppioni.test.mjs`.

![Un muro del Lungo Crati letto da una sola foto](volo/regia/muri.jpg)

Foto di [Sharon Hahn Darlin](https://commons.wikimedia.org/wiki/File:Cosenza,_Calabria,_Italia_%F0%9F%87%AE%F0%9F%87%B9_-_Urban_River.jpg), CC BY 2.0, con il contorno e le aperture della Regia.

### Correggere un muro

Seleziona un’apertura e premi **Quale apertura?** per vedere la [legenda dei colori e dei tipi](volo/regia/guida-aperture.png).

- **Il contorno è fuori posto.** Sistema prima gli angoli gialli che riconosci, poi le aperture. Dopo ogni spostamento la Regia rilegge le aperture e riapplica i ritocchi agli stessi punti della foto. Se cambiano i piani o i bordi del muro, controlla di nuovo il risultato. **Annulla ritocco** ripristina la situazione precedente.
- **[Il muro continua fuori dalla foto](volo/regia/guida-parziale.png).** Lascia gli angoli fuori campo nella posizione stimata. Portarli sul bordo della foto altererebbe la distribuzione delle finestre. Se manca uno spigolo laterale, lascia vuota la misura della larghezza. **Va bene** approva l’intero lato in **Così nel gioco**, comprese le parti che potrebbero restare senza finestre. Se hai dubbi, usa **Salta** o lascia in sospeso l’ultimo muro. Saltando o cambiando sezione perdi i ritocchi in corso.
- **Un’apertura è sbagliata:** toccala e scegli il tipo, oppure **Togli**. Se manca, tocca il punto vuoto.
- **I piani non tornano:** usa − e +. Il conto è dei piani sopra il piano terra.
- **È un altro lato:** toccalo sulla mappa piccola.

| Tasto | Azione |
|---|---|
| `A` | Approva l’invio o il muro |
| `Invio` nei muri | Approva il muro quando il cursore è fuori dai comandi |
| `R` nelle foto, `X` nei muri | Respingi, scarta |
| `C` nelle foto | Nascondi o mostra i contorni |
| `S` | Salta il muro |
| `Z` | Annulla l’ultimo ritocco |
| `1`–`5`, `Canc` | Tipo dell’apertura scelta, togli |
| `←` `→` | Foto precedente e successiva |
| `Esc` nei muri | Annulla la selezione o la marcatura in corso |

La rotella ingrandisce la foto, trascinandola la sposti, `0` la rimette intera.

### Controllare larghezza e scala

Apri **Larghezza e scala** nella scheda del muro. Con **Segna la prima coppia** tocca il bordo sinistro e quello destro del fronte alla stessa altezza. Ripeti almeno un metro sopra o sotto. Scegli la tolleranza in pixel in base a quanto sono leggibili i bordi. La larghezza riguarda l’intero lato della sagoma selezionato sulla mappa. Se vedi solo una porzione del lato, per esempio una delle campate di Piazza Bilotti, lascia la coppia vuota. Lo stesso vale se uno spigolo è coperto. Durante la marcatura il contorno e le aperture spariscono dalla foto.

Con **Valuta e salva riscontri** la Regia interseca i raggi dei punti segnati con il piano del muro. Mostra la larghezza della sagoma, quella letta per ogni coppia, il suo intervallo dato dalla tolleranza e lo scarto dagli spigoli attesi. Una coppia basta a rilevare un’incompatibilità. Per un esito compatibile ne servono due ben separate. Se le misure fanno sospettare un lato sbagliato, prova un altro lato sulla mappa e rivaluta gli stessi punti. Spostare gli angoli gialli cambia la lettura delle aperture, mentre i riscontri usano la posa originale.

Per la scala usa **Lato di riscontro LiDAR** o **Scegli la gronda sulla mappa**. Cerca un altro edificio e indica come lo hai riconosciuto, per esempio da uno spigolo oltre una traversa. Segna due punti ben distanti all’attacco della gronda al muro. Fissa la tolleranza in metri in base alla leggibilità dei punti e alla precisione del rilievo prima di salvare. La scheda mostra la quota ricavata da ciascun punto accanto alla quota del profilo LiDAR. Un raggio che manca il lato o una gronda coperta lascia la scala incerta.

La posa automatica legge anche il cielo. Se le quote automatiche rientrano nella tolleranza, per confermare la scala serve anche una posa documentata che abbia escluso quella gronda. Oggi la Regia riconosce le pose della Santoro e di tre foto di San Gaetano e Palazzo Valdesi, legate all’impronta delle immagini di lavoro e al lato di riscontro già controllato. Le altre foto possono mostrare uno scarto incompatibile, oppure un accordo ancora incerto. [Misure e fonti dei casi di lavoro](verifica-fronti/riscontri.md#misure-sui-tre-casi-di-lavoro)

Le misure salvate restano nella scheda locale. Un’incompatibilità blocca sia **Va bene** sia l’approvazione in gruppo. Se hai toccato il punto sbagliato, risegna la coppia e salva il nuovo riscontro. Un riscontro incerto o assente consente la revisione consueta, anche per le schede precedenti prive di posa.

### Fronti bassi da verificare

In **Muri** controlla che il contorno tocchi la base, la gronda e i due estremi del muro. Confronta le aperture a terra tratteggiate con la foto, da sinistra a destra. Ogni fronte basso richiede una decisione individuale.

- **Due pose concordano.** Lo schema comprende anche il piano terra. Con **Va bene** salvi tutte le campate, anche quando il contatore dice **Solo piano terra**. Se il tratteggio o i tipi di apertura sono sbagliati, salta o scarta la lettura. Un ritocco annulla la misura a terra. Se c’è un primo piano puoi ancora correggerlo e approvarlo lasciando il piano terra al generatore. Per ripristinare la misura usa **Annulla ritocco**.
- **Fronte basso da verificare.** Il tratteggio serve solo a orientarti. Puoi confermare o correggere i piani alti, il piano terra resta al generatore. **Va bene** resta disattivato finché il numero di piani è incerto. Se vedi un piano in più, usa **+** dove l’altezza lo consente.

![Simulazione con una porta e una vetrina sul lato 04 di Loreto](volo/regia/lettura-bassa.png)

La prova riguarda muri alti fra 2,40 e 9,50 m quando manca una lettura ordinaria. Richiede quote LiDAR, posa sicura, visuale libera e due foto allineate che comprendano il muro intero con un margine dell’1% del lato corto. Le stesse due viste devono confermare almeno due aperture, distanti fra loro almeno 2 m. I centri devono concordare entro 60 cm, con punteggio almeno 0,5 e senza dubbi su tipo, bordi o ostacoli. Almeno una porta, vetrina o serranda deve essere alta almeno 1,60 m e avere la soglia entro 55 cm dalla base.

Per proporre un primo piano servono almeno due aperture alte, ben separate dal piano terra, allineate e compatibili con la gronda. Una finestra isolata lascia il conto in sospeso. La Regia ammette **Solo piano terra** esclusivamente sotto 4,90 m, la somma delle altezze minime usate per riconoscere il piano terra (2,60 m) e un primo piano (2,30 m). Con un muro più alto e nessuna finestra in alto il conto resta incerto.

Per una lettura completa la Regia stima separatamente le pose di due scatti distinti, ad almeno 3 m fra loro e con un angolo di oltre 8° rispetto al centro del muro. Sono gli stessi requisiti della mappa **Dove scattare**. Entrambe devono individuare lo stesso lato libero da ostacoli. Riportando gli angoli del muro da una foto all’altra, in entrambi i sensi, lo scarto deve rientrare nella tolleranza della posa (0,5% del lato lungo arrotondato al pixel, almeno 3 pixel). Ogni campata deve avere la stessa apertura nelle due viste, per ciascun piano. La posizione, la larghezza e le quote devono concordare entro 30 cm, metà del margine per associare le aperture nelle proposte parziali.

**Prova simulata.** Sui [cinque lati di Loreto e via Misasi](../tests/serie-bassi.test.mjs), con scatti distanti 3,20 m la Regia ricava senza ritocchi solo il piano terra per Loreto 04 e 05 e anche il primo per Loreto 08, Misasi 04 e 06. Con i punti di scatto più vicini della prova precedente tutti e cinque restano proposte parziali. Sagome e quote LiDAR sono reali. Pose, allineamenti e aperture sono simulati. Per misurare la riuscita sul posto occorre confrontare le letture iniziali con foto di verifica tenute da parte, registrando separatamente i ritocchi e l’approvazione.

## Che cosa fa da sola

1. **Legge.** Quando approvi un invio scarica le copie di revisione, trova le aperture con SAM 3.1, cerca da dove è stata scattata ogni foto confrontandola con sagome e quote LiDAR, e ricava piani e campate. Se il telefono ha registrato posizione, bussola e inclinazione, la ricerca parte da lì e dalla focale equivalente, con qualche grado di margine. In mancanza della focale parte da un obiettivo a 1×. Una posa che si allontana troppo da questi dati resta incerta, anche quando le linee della foto tornano. Un invio di due foto richiede circa mezzo minuto. Le foto del [catalogo](riferimenti/README.md) si leggono quando non ci sono invii.
2. **Confronta.** Se il lettore ordinario conferma le file complete e tutte le aperture che finirebbero nel gioco, il muro porta l’etichetta **Due foto concordano** e si può approvare insieme agli altri confermati. Se concordano i piani ma manca il riscontro su qualche apertura, compare **Serie da verificare**.
3. **Scarta il rumore.** Con una sola foto un muro arriva in coda se ha almeno tre aperture su almeno metà dei piani. Per un invio senza letture buone resta al massimo una proposta, segnata **Lettura incerta**.
4. **Lascia stare i modelli dedicati.** Un muro già disegnato a mano non entra in coda. La Regia lo dice nella nota dell’invio.
5. **Ordina le vie.** Conta i metri di facciata da documentare e dà più peso a ciò che è vicino a Corso Mazzini. Se manca una sola delle due viste, i metri contano per metà nel punteggio. La lunghezza mostrata resta quella reale. Sono escluse le facciate già ricostruite o approvate e quelle con le viste di base. Un invio in attesa lascia invariata la graduatoria. Le vie scelte compaiono in **Fotografa la città**, sulla mappa e come scorciatoie.

Quando trova due o più pose affidabili già calcolate separatamente, la Regia [misura le aperture in metri](foto-citta/README.md#misurare-le-aperture). Ogni vano può essere confermato da una coppia diversa, anche se le foto mostrano solo parti del muro. Se le foto coprono il muro fino alla gronda e tornano geometria e tipo di tutte le aperture in alto, il gioco conserva la posizione e le dimensioni di ciascun vano. Se in memoria o in cache mancano due pose abbastanza distanti tra loro, la Regia prosegue con la lettura ordinaria. Un ritocco manuale annulla la correzione automatica.

### Pronti da rifare

Una foto conta per tutti i palazzi che mostra, non solo per quello indicato nell’invio. In **Pronti** la Regia mette insieme le foto di tutte le serie approvate e propone i **fronti** su cui lavorare. Chi fa l’aggiornamento ottiene lo stesso elenco con [`npm run raccolta -- pronti`](raccolta.md#guardare-i-casi-dubbi), senza aprire la pagina. Un fronte raccoglie muri vicini e rivolti dalla stessa parte, anche di sagome diverse, lungo la stessa strada o dove la strada non ha nome. Così un solo aggiornamento rifà più palazzi con un aspetto coerente.

1. Scegli un fronte dall’elenco o toccane un palazzo sulla mappa. Il più utile è in cima.
2. Guarda le miniature, una per muro, da sinistra a destra visto dalla strada. La stima dei palazzi inquadrati può sbagliare: controlla che il muro sia davvero nella foto.
3. Premi **Copia l’elenco** e dallo a chi fa l’aggiornamento. Contiene sagome, lati, codici delle serie e numeri degli scatti, al massimo tre per muro.

L’elenco parte dalla foto con la resa più alta. Gli altri scatti possono mostrare nuove parti del muro o confermarle da un secondo angolo. La scelta conserva le celle visibili nelle tre foto con la resa più alta e quelle che due di queste foto confermano, anche da angoli distanti almeno 8° rispetto al centro del muro. Il confronto usa sia le celle visibili in almeno metà delle pose plausibili, sia quelle visibili in almeno metà delle pose che inquadrano il lato. A parità di copertura e conferme, un terzo angolo permette di verificare le profondità. A parità di celle comuni si preferiscono foto di invii diversi.

Un muro entra in elenco se almeno metà delle posizioni plausibili del telefono lo vede, con almeno 24 celle su 60 e il 2% del fotogramma. Contano anche gli scorci, fino a 80° dal fronte: nei vicoli non c’è altro. Oltre 55° non si misurano le larghezze e il muro porta la nota «solo di scorcio». Un palazzo escluso in Regia resta fuori dai fronti. Gli appunti sui provini lasciano invariate le probabilità. Un muro già fatto, a mano o da una lettura, torna in elenco come **già fatto, da rivedere** in due casi: una foto che [nessuno ha ancora letto](raccolta.md#leggere-tutto-da-ogni-foto), oppure una lettura che dice che cosa manca. Sotto il muro compare l’elenco. Pesa la metà. Due muri appartengono allo stesso fronte se distano al massimo 18 m, quanto una traversa, sono allineati entro 6 m e guardano nella stessa direzione entro 30°. L’ordine dipende dai metri, dalla resa della foto migliore e dalla presenza di un secondo angolo.

### Preparare una passeggiata

In **Raccolta** cerca una via per nome, anche fuori dalle prime 40. Per [piazza Loreto e via Misasi](foto-citta/loreto-misasi.md), **Prima delle riprese** mostra la pianta del tratto, gli scatti da fare e i riferimenti del catalogo. Puoi aprirli senza cambiare le richieste del sito. **Scegli le 10 più utili** sostituisce la selezione con le prime dieci vie dell’intera città, anche durante una ricerca. Le note di orientamento restano separate dal conto dei metri di facciata.

Apri **Dove scattare** accanto alla via. A Loreto e in via Misasi lo trovi in **Prima delle riprese**, con gli stessi numeri delle piante. La Regia parte dal lato su cui un solo scatto aggiungerebbe più superficie. Puoi cambiare lato dal menu. Il punto giallo indica da dove provare, il muro verde dove guardare. Verifica sul posto che il passaggio sia praticabile e la vista libera.

La griglia mostra il muro dalla base alla gronda. In verde vedi le parti già in campo nelle foto con posa misurata, in giallo quelle che guadagneresti. Con **Simula il secondo scatto** le parti aggiunte dal primo diventano blu. I puntini bianchi indicano dove avresti un secondo angolo. La simulazione lascia invariati i metri verificati, la graduatoria e le richieste sul sito. [Risultati e limiti sui 14 lati](foto-citta/loreto-misasi.md#da-dove-scattare)

![Via Isonzo, ex clinica Santoro. La foto di lavoro inquadra 50 celle. Lo scatto proposto ne aggiungerebbe 10.](volo/regia/scatti-isonzo.png)

In **Sezioni ogni metro** sposta il cursore o usa **−** e **+**. Il segno arancione sulla pianta mostra dove passa il taglio. Sinistra e destra si leggono da A verso B. Le quote orizzontali vengono dai bordi e dalle sagome del gioco. Il rialzo del cordolo è quello previsto dal modello. Una quota vuota segnala un bordo incerto, un incrocio o un dato mancante. La scheda indica dove il marciapiede arriva a filo muro o supera il margine del modello. Sotto il disegno trovi cosa misurare sul posto. [Tratti e riscontri](foto-citta/loreto-misasi.md#sezioni-stradali-prima-del-sopralluogo)

### Rapporto su Loreto e Misasi

Collega la raccolta in **Foto**, poi apri **Raccolta → Rapporto su Loreto e Misasi**. Le due [piante](foto-citta/loreto-misasi.md) fissano prima dell’esperimento gli otto lati di Loreto e i sei di via Misasi.

1. **Dopo la prima uscita**, approva gli invii e aspetta che finisca la lettura. Il rapporto registra la prima proposta per ciascun lato, prima dei ritocchi in **Muri**. Conserva sagoma, lato, foto di riferimento, ID degli scatti di lavoro, numero di piani e aperture. La misura inizia con questa versione della Regia.
2. **Completa il conto dei lati ripresi.** Se la lettura ha mancato un lato, selezionalo e aggiungi le foto di lavoro indicando codice dell’invio e numero dello scatto. Segna anche i casi errati o con dati insufficienti. Usa **Salva lato**. Ogni lato ripreso conta una volta, anche con più proposte o foto.
3. **Controlla i minuti di revisione.** Per una decisione singola su un muro la Regia misura quanto tempo la scheda è rimasta in primo piano dall’apertura fino al clic su **Va bene** o **Scarta**. Correggi il valore se hai fatto una pausa o hai lavorato anche altrove. Per i lati saltati o approvati in gruppo inserisci il tempo a mano. Il riepilogo indica quanti tempi sono disponibili. Un trattino indica un dato mancante.
4. **Dopo aver fissato le correzioni e salvato le viste**, apri in **Foto** la [seconda passeggiata](#una-passeggiata-per-il-confronto). Prima di premere **Approva**, annota per ciascun lato il codice dell’invio, il numero della foto, l’esito del confronto e quante aperture su quelle leggibili sono corrette. Se li hai misurati, annota anche gli scarti massimi agli spigoli in pixel e alla gronda in metri. L’approvazione elimina le anteprime locali. Aspetta che la coda finisca, poi scegli lo scatto nel rapporto e riporta il risultato.

La percentuale è la quota di **corretti al primo tentativo su tutti i lati ripresi**, inclusi quelli in attesa di giudizio. Per contare un successo serve una lettura completa da più viste approvata sul lato originale senza ritocchi. Sullo scatto della seconda passeggiata conferma il palazzo e indica quante aperture riconosci. Deve essercene almeno una leggibile e tutte quelle leggibili devono essere corrette. Le proposte parziali e le ricostruzioni corrette a mano restano fuori dal numeratore. Se lo scatto riservato non è più disponibile l’esito viene sospeso. Puoi riportare il lato in attesa o scegliere un altro scatto per ripetere il confronto.

Il rapporto usa solo le serie approvate. Per il lavoro sono disponibili gli scatti ammessi dal filtro della lettura. Per la verifica scegli fra gli scatti di serie interamente riservate controllate con questa versione della Regia. Il menu esclude le copie riconosciute di foto di lavoro già archiviate. Controlla comunque che l’inquadratura sia indipendente. Il registro è locale in `.cache/regia/stato.json`. Non modifica i metri verificati, le richieste di foto o la pubblicazione.

**Esempio con dati fittizi.** Dei nove lati ripresi, quattro sono corretti al primo tentativo. Un lato ha dati insufficienti e un altro resta da verificare. Entrambi contano nel totale.

![Rapporto di esempio con dati fittizi per i due tratti. A destra il giudizio sul primo lato di Loreto.](volo/regia/rapporto.png)

## Dove finiscono le decisioni

| File | Contenuto |
|---|---|
| `public/data/prospetti.json` | Piani, campate e aperture dei muri approvati, nel [formato dei prospetti](prospetti.md). Colori e altri campi già presenti restano |
| `public/data/richieste-foto.json` | Vie in cui il sito chiede foto |
| `public/data/contributi-usati.json` | Invii usati. Dopo la pubblicazione chi li ha mandati riceve [una email](raccolta.md#avvisare-chi-ha-contribuito), qui senza confronto fotografico |

La pull request nasce in una copia temporanea di `origin/main`, su un ramo `cl/regia-<data>`. Il tuo checkout resta com’è.

Decisioni, sessione e copie delle foto stanno in `.cache/regia/`, leggibile solo dal tuo utente ed esclusa da Git. Le copie di un invio si cancellano quando i suoi muri sono pubblicati, quando lo respingi, o al riavvio se li hai scartati tutti. Le foto ricevute non escono dal computer. In `palazzi.json` restano i palazzi e i contorni di ogni foto, senza la posizione dello scatto, per non ricalcolarli a ogni avvio. La Regia esclude dalle misure anche uno scatto ogni otto delle serie ordinarie e le foto dei [controlli](verifica-fronti/README.md).

## Limiti

- **Una sola foto può ingannare.** Il programma può riconoscere il palazzo sbagliato e dichiararsi sicuro, soprattutto se il soggetto non è fra le sagome. Per questo legge solo foto legate a un palazzo o a un punto di scatto e ti mostra sempre il contorno. Guarda che gli angoli cadano sugli spigoli veri.
- **Il catalogo web offre poco alla lettura.** Mostra quasi solo edifici con un modello dedicato. Nella prova del 30 dicembre 2026, 53 foto erano legate a un luogo noto. Hanno dato 16 muri, 3 dei quali leggibili. I muri nuovi verranno soprattutto dagli invii.
- **Il piano terra resta al generatore** salvo le letture complete dei [fronti bassi](#fronti-bassi-da-verificare). I colori restano stimati. Per confermare la sporgenza di un balcone o il rientro di una loggia servono almeno tre viste indipendenti.
- **Le foto senza posizione** si fermano finché non indichi il palazzo. Le trovi nella sezione **Foto**.
- **I palazzi inquadrati sono una stima.** In una via stretta pochi metri di errore del GPS bastano a cambiare muro, e un palazzo può comparire nell’elenco senza contorno. Alberi, auto e ponteggi non entrano nel calcolo.

## Come è fatta

| File | Compito |
|---|---|
| `scripts/regia/server.mjs` | Serve la pagina su `127.0.0.1`, controlla ogni richiesta e mette in fila le letture |
| `scripts/regia/leggi.mjs` | Legge le foto in un processo a parte, a bassa priorità |
| `scripts/regia/doppioni.mjs`, `impronta-visiva.mjs` | Cerca copie e raffiche prima di misurare i muri |
| `scripts/regia/muro.mjs` | Dai quattro angoli al prospetto. Lo usano sia il server sia la pagina |
| `scripts/regia/vie.mjs` | Classifica le vie di `public/data/vie.json`, che `uv run --script scripts/vie.py` ricava da OpenStreetMap e dallo stradario ufficiale. I nomi incerti sono fra le [vie da verificare](vie-da-verificare.md) |
| `scripts/regia/raccolta.mjs`, `deposito.mjs`, `pubblica.mjs` | Servizio della raccolta, stato locale, pull request |
| `scripts/raccolta/palazzi.mjs`, `decisioni.mjs` | Calcolano in processi leggeri i palazzi di ogni foto e decidono quali registrare, con le stesse regole del compito automatico |
| `scripts/regia/pronti.mjs` | Unisce in fronti i muri generici visti bene nelle foto ricevute |
| `scripts/regia/rapporto.mjs` | Prima lettura, tempi, esiti e conteggi dei due tratti di prova |
| `scripts/regia/app/` | La pagina, senza librerie |
| `scripts/facciate/`, `scripts/serie/` | Segmentazione, ricerca della fotocamera, palazzi inquadrati, confronto fra viste |

Indirizzo e chiave pubblica del servizio vengono da `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` nell’ambiente o in `.env.local`, altrimenti dalle variabili del repository GitHub del codice. `tests/regia.test.mjs` e `tests/regia-browser.mjs` provano tutto il percorso con un servizio finto.

Le [schede dei fronti misurati a mano](riferimenti/facciate/) restano nel repository. Dopo averne corretta una, `node --experimental-strip-types scripts/facciate/esporta.mjs` riscrive il file di gioco che ne deriva.

La Regia sostituisce i comandi `facciate`, `isolati`, `serie` e `foto-citta` e la revisione da `account.html`. Le loro guide si leggono nel [commit f2e91d0](https://github.com/CarloLucibello/Cosenza3d/tree/f2e91d0/docs).
