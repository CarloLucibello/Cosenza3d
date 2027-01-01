# Stadio San Vito-Gigi Marulla, torri e Campo Scuola

![Il Marulla e il Campo Scuola visti in volo da sud-est](../volo/marulla/volo-dopo.jpg)

## Stadio

L’ortofoto del 10 ottobre 2025 fissa la pianta dell’impianto e la veduta aerea di QuiCosenza mostra il fossato, le coperture e la forma delle curve prima dei lavori. Le foto di novembre e dicembre 2026 guidano i dettagli che si vedono dal campo. [Catalogo fotografico](../riferimenti/indice.md#marulla) · [Veduta di QuiCosenza](https://quicosenza.it/news/stadio-marulla-cosenza-vista-dallalto/)

Il modello sostituisce l’edificio EUBUCCO `3492258727714c79-0`. Il campo misura 68 × 105 m e il suo centro è a (−2.431, −2.244) m in coordinate locali, a 232,5 m sul mare. L’asse punta circa 12° a ovest del nord. La pista a sei corsie ha un manto grigio-azzurro e righe sbiadite. L’aiuola esterna alla pista si ferma al parapetto del fossato e lascia visibile il dislivello rilevato. Le porte hanno reti profonde circa 1,9 m. [OpenStreetMap](https://www.openstreetmap.org/way/181765027) · [Cosenza Calcio](https://www.ilcosenza.it/club/stadio/)

Per ognuna delle 128 sezioni dell’anello `scripts/ovest.py` ricava dal LiDAR del 2009 la posizione e la quota delle due estremità della gradinata scoperta. I lati lunghi si alzano di 3–4 m sopra il campo, la curva nord di circa 11 m e la sud di circa 6,5 m. Nelle curve i camminamenti separano tre fasce di posti: a sud sono divise da muretti bassi, a nord le aperture si affacciano sulla galleria. I seggiolini del modello sono larghi circa 48 cm e seguono la distribuzione osservata nelle foto, con il settore verde nella curva nord e le lettere bianche di COSENZA nella tribuna est. La suddivisione delle file, le scale e la posizione delle aperture sono stimate. [Curva nord e distinti](https://quicosenza.it/news/cosenza-calcio-stadio-marulla-db-rossoblu-comun/) · [Galleria della curva nord](https://www.tifocosenza.it/2026/11/06/cosenza-al-via-i-lavori-anche-sotto-la-curva-nord-allestito-il-cantiere/)

Le coperture mantengono pianta e quota del rilievo. Quella ovest è grigia e alta 21,4 m sul campo, quella est è bianca e alta 11,5 m. Sotto la copertura ovest si vedono le capriate rosse, la cabina stampa sospesa e la fascia chiara con le aperture fra i due ordini. A est l’ordine coperto della Rao ha seggiolini blu sopra i distinti. Le gradinate coperte, gli spessori delle capriate, la cabina e i locali di servizio ai lati della Bergamini sono stimati dalle foto. Le torri faro hanno proiettori separati e mantengono la quota stimata di 42 m sul campo. [Tribuna ovest, dicembre 2026](https://www.tifocosenza.it/2026/12/16/cosenza-barletta-al-via-la-prevendita-con-tariffe-natalizie-chiusi-i-settori-curve-rao-e-tribuna-b-scoperta/) · [Panchine e copertura ovest](https://quicosenza.it/news/lavori-al-marulla-cosenza-calcio-crediti-comune/)

### Quote, muro e recinzioni

![Via degli Stadi verso la curva sud, prima e dopo](../volo/marulla/recinto-strada.jpg)

Il campo è incassato: sta a 232,3 m, il piazzale fra la curva sud e via degli Stadi a 239,5 m, la stessa quota dell’ultima fila. A impedire l’ingresso sono quindi le barriere. A nord il terreno esterno è a 232 m, 11 m sotto l’ultima fila.

- **Muro perimetrale.** Corre 5–9 m dietro l’ultima fila della curva sud, oltre un camminamento in piano. Il tracciato viene dal LiDAR, che lo vede alto fino a 3 m. Nel gioco è alto 2,85 m, con pannelli ocra di circa 4 m e cimasa a gradoni come nelle vedute aeree. Cinque varchi coperti, alti circa 4 m, hanno porte metalliche chiuse.
- **Recinzione esterna.** Rete metallica alta 2,95 m con montanti ogni 2,4 m, lungo la strada a ovest, via degli Stadi e il lato est. Posizione dal LiDAR, verificata sull’ortofoto AGEA 2024, che dà anche il tratto a sud-est coperto dagli alberi nel 2009. Due tratti la chiudono contro la curva nord.
- **Cancelli e tornelli.** La [veduta di QuiCosenza](https://quicosenza.it/news/stadio-marulla-cosenza-vista-dallalto/) mostra due cancelli e una gabbia all’angolo sud-ovest. La forma dei tornelli a tutta altezza segue la [foto del 2008](https://commons.wikimedia.org/wiki/File:Tornelli_San_Vito_2.jpg). La posizione esatta dei tornelli e il secondo gruppo, accanto al cancello di sud-est, sono stimati.
- **Scale della curva nord.** Quattro scale esterne in due rampe, con pianerottoli a 235,0 e 236,8 m misurati dal LiDAR. Ringhiere e finitura sono stimate. Manca una foto della parete esterna, che resta liscia.

`scripts/ovest.py` tiene il suolo sotto le gradinate più basso sia delle file sia del piazzale. Prima una media fra le due quote formava cumuli contro i muri, alti fino a 8,5 m a nord e 2 m a sud. L’errore medio del suolo dietro la curva nord passa da 1,39 a 0,13 m, dietro la sud da 0,52 a 0,18 m. `tests/ovest.test.mjs` parte a piedi da via degli Stadi e controlla che piazzali e gradinate restino irraggiungibili.

### Curva sud e lavori del 2026

Verifica del 29 dicembre 2026.

La configurazione del gioco è aggiornata alla fase di cantiere documentata tra settembre e novembre 2026. La [veduta del 28 settembre](https://www.corrieredellacalabria.it/2026/09/28/cosenza-al-via-i-lavori-di-restyling-del-san-vito-marulla/) dall’alto mostra il recinto metallico rettilineo dietro la porta e il piazzale spogliato fino alla curva; le [foto del 29 settembre](https://www.tifocosenza.it/2026/09/29/cosenza-addio-alla-curva-bergamini-partiti-i-lavori-per-la-nuova-tribuna-corsa-contro-il-tempo-per-il-ritorno-al-marulla/) documentano mezzi e pista interrotta. Il [primo piano del 20 ottobre](https://www.tifocosenza.it/2026/10/20/cosenza-e-tutto-pronto-per-riprendersi-il-marulla-o-quasi/) mostra pannelli metallici grigi opachi, nervature e paletti: la barriera corre parallela alla linea di fondo e ritorna verso i lati. In questa fase le vecchie file della Bergamini sono ancora in piedi e conservano i sedili.

La vista dal campo pubblicata il [5 novembre](https://www.tifocosenza.it/2026/11/05/cosenza-calcio-restyling-in-corso-al-marulla-le-immagini-dei-lavori-sul-manto-erboso/) è l’ultima foto utile per leggere insieme campo e curva sud nell’archivio consultato. Sullo sfondo si distinguono ancora le gradinate esistenti; l’inquadratura documenta soprattutto i lavori al manto erboso e non mostra una nuova tribuna completata. Le immagini successive raccolte riguardano altri settori (per esempio curva nord il [6 novembre](https://www.tifocosenza.it/2026/11/06/cosenza-al-via-i-lavori-anche-sotto-la-curva-nord-allestito-il-cantiere/)) o la tribuna ovest. Quindi non attestano una sistemazione definitiva della Bergamini.

Nel modello restano le gradinate sud con i seggiolini blu e corallo e la pista sugli altri lati. Il recinto ha pannelli opachi grigi con nervature orizzontali e paletti, con una tratta rettilinea parallela alla linea di fondo circa 6 m dietro la porta e ritorni laterali. Distanza e altezza dei pannelli, circa 1,7 m, sono stimate dalle foto. Tra recinto e curva si estende il piazzale di cantiere.

La configurazione segue la fase di lavoro fotografata. L’articolo del 29 settembre annuncia una nuova tribuna. Con foto più recenti o un sopralluogo restano da accertare forma e capienza della nuova struttura, riuso delle vecchie gradinate, sistemazione della pista e distanza finale dalla porta.

Il club ha annunciato la chiusura di entrambe le curve per Cosenza–Barletta del 19 dicembre. Nella galleria della partita si vedono ancora settori in calcestruzzo con seggiolini rossoblù, pannelli grigi dietro gli schermi pubblicitari e superfici grigio-azzurre a bordo campo. Il colore di queste ultime ha guidato la finitura della pista nel gioco. L’inquadratura ravvicinata della recinzione non copre tutto il cantiere della Bergamini. Per accertare la nuova tribuna, la pista nella curva e la distanza finale dalla porta serve una vista più ampia presa verso sud. [Avviso di prevendita](https://www.tifocosenza.it/2026/12/16/cosenza-barletta-al-via-la-prevendita-con-tariffe-natalizie-chiusi-i-settori-curve-rao-e-tribuna-b-scoperta/) · [Galleria del 19 dicembre, Luigi Francesco Grazioli](https://www.nuovacosenza.com/sport/26/calcio/dic/fotobarletta.html)

L’[indice dello stadio e del Campo Scuola](../riferimenti/indice.md#marulla) separa l’archivio precedente ai lavori dalle riprese del cantiere e include una vista zenitale dei due impianti.

Il confronto con la superficie LiDAR del 2009 usa gli stessi 9.166 m² in entrambe le versioni. L’errore assoluto medio passa da 0,71 a 0,64 m, con uno scarto mediano di +0,25 m nel modello aggiornato. Le foto del 2026 documentano le opere successive al rilievo.

## Torri di via degli Stadi

La foto aerea del 2023 mostra le campate verticali scure, le fasce orizzontali dei balconi e le sommità piane. Le cinque sagome EUBUCCO elencate in [torri-stadi.place.ts](../../src/places/ovest/torri-stadi.place.ts) erano alte solo 9 m circa. OpenStreetMap indica 16 livelli. Le altezze finali di circa 56 m, il basamento vetrato e la scansione delle finestre sono stime. Le schermate Street View usate in precedenza sono escluse dal catalogo. Per verificare portici e aperture servono nuove foto da terra. Ogni torre ha una collisione distinta.

Il LiDAR non può controllarle: nel 2009 il sito era un cantiere, una buca di fondazione di circa 100 × 130 m con il fondo a 238,6 m, 4–6 m sotto le strade intorno. Il gioco mostra la situazione di oggi, con la buca colmata fino al livello della strada. Le torri partono da lì.

## Campo Scuola

La [serie fotografica di Polytan](https://www.polytan.com/en/references/campo-scuola-cosenza) è associata all’intervento del 21 giugno 2023. Si riconoscono le sei corsie blu, la siepe, la pedana rossa lungo il rettilineo, la zona tecnica in curva e la copertura bianca e verde dei campi adiacenti. La [FIDAL](https://www.fidal.it/content/Inaugurata-la-pista-di-atletica-del-Campo-San-Vito/158148) documenta l’inaugurazione. La pista è centrata intorno a (−2.600, −2.114) m e ruotata di circa 48° dal nord, su una piattaforma piana a 235,1 m. La gradinata scoperta è quella misurata dal LiDAR del 2009, a nord-ovest della pista: 17 × 7 m, alta 3 m sul retro. La copertura a botte non esiste nel rilievo del 2009, perché è stata costruita dopo, e resta com’è nelle foto del 2023: per questo il confronto con il LiDAR dà lì uno scarto di 9 m.

[Via degli Stadi e dati della zona](via-stadi.md) · [Città 2000](citta2000.md)
