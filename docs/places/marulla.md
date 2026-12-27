# Stadio San Vito-Gigi Marulla, torri e Campo Scuola

![Lo stadio, la pista di atletica e le torri visti da ovest](../volo/marulla.jpg)

## Stadio

La [veduta aerea pubblicata su JuzaPhoto il 1 marzo 2023](https://www.juzaphoto.com/galleria.php?l=it&t=4469811) mostra le curve aperte, l’anello della pista, la tribuna ovest coperta, le torri faro e la scritta bianca sui distinti. La [fotogalleria di Andrea Rosito per TifoCosenza del 20 maggio 2023](https://www.tifocosenza.it/2023/05/20/le-immagini-di-cosenza-cagliari-nella-fotogallery-di-tifocosenza/) consente di distinguere i seggiolini rossoblù. Il modello rappresenta questa configurazione, precedente ai [lavori alla curva sud del 2026](https://www.tifocosenza.it/2026/09/29/cosenza-addio-alla-curva-bergamini-partiti-i-lavori-per-la-nuova-tribuna-corsa-contro-il-tempo-per-il-ritorno-al-marulla/).

Il centro del campo è a (−2.431, −2.244) m in coordinate locali, a 232,5 m sul mare. Il suo asse punta circa 12° a ovest del nord, secondo la [sagoma del campo in OpenStreetMap](https://www.openstreetmap.org/way/181765027). Il modello sostituisce l’edificio EUBUCCO `3492258727714c79-0` e comprende un terreno di gioco di 68 × 105 m, porte, linee e una pista. Le [dimensioni pubblicate dal Cosenza Calcio](https://www.ilcosenza.it/club/stadio/) e le foto guidano le proporzioni del campo.

Le gradinate sono misurate dal LiDAR del 2009 e il modello iniziale, con 28 gradoni alti fino a 15 m, era sbagliato di circa 6 m. In realtà sono rilevati bassi: 3–4 m sui lati lunghi, 11 m a nord, con un muro posteriore alto altrettanto, e 7 m a sud. Per ognuno dei 128 settori dell’anello `scripts/ovest.py` ricava dal rilievo distanza e quota del bordo basso e del bordo alto e le liscia lungo l’anello. Il modello costruisce 16 file regolari fra i due bordi, con le alzate e un muro verso l’esterno. Nel terreno le gradinate sono ribassate di 2 m, perché le file stiano sempre sopra il suolo. I settori sono a blocchi rossi e blu, con il settore verde a nord e la scritta COSENZA sul lato est, davanti alla copertura, come nelle foto del 2023. Le coperture sono due lastre su pilastri, misurate: quella ovest, grigia, a 21,4 m sopra il campo, chiusa dietro da un muro come nelle foto; quella est, bianca e più stretta, a 11,5 m. Gli ostacoli seguono le gradinate a blocchi, più le coperture, i pilastri, le porte e le quattro torri faro.

Sotto il tetto ovest il laser non vede. L’ordine superiore della tribuna, da 4,6 a 15,4 m sul campo, è una ricostruzione fra la gradinata misurata e il muro posteriore. Tetto e pilastri sono misurati.

Le torri faro non si vedono nel LiDAR del 2009: sono state aggiunte dopo e restano come nelle foto del 2023, alte 42 m. Sotto la copertura ovest il rilievo non mostra le file, perché il laser vede solo il tetto: l’interno è ricostruito. La disposizione dei settori e i colori sono approssimati.

### Curva sud e lavori del 2026

Verifica del 27 dicembre 2026.

La configurazione del gioco è aggiornata alla fase di cantiere documentata tra settembre e novembre 2026. La [veduta del 28 settembre](https://www.corrieredellacalabria.it/2026/09/28/cosenza-al-via-i-lavori-di-restyling-del-san-vito-marulla/) dall’alto mostra il recinto metallico rettilineo dietro la porta e il piazzale spogliato fino alla curva; le [foto del 29 settembre](https://www.tifocosenza.it/2026/09/29/cosenza-addio-alla-curva-bergamini-partiti-i-lavori-per-la-nuova-tribuna-corsa-contro-il-tempo-per-il-ritorno-al-marulla/) documentano mezzi e pista interrotta. Il [primo piano del 20 ottobre](https://www.tifocosenza.it/2026/10/20/cosenza-e-tutto-pronto-per-riprendersi-il-marulla-o-quasi/) mostra pannelli metallici grigi opachi, nervature e paletti: la barriera corre parallela alla linea di fondo e ritorna verso i lati. In questa fase le vecchie file della Bergamini sono ancora in piedi e conservano i sedili.

La vista dal campo pubblicata il [5 novembre](https://www.tifocosenza.it/2026/11/05/cosenza-calcio-restyling-in-corso-al-marulla-le-immagini-dei-lavori-sul-manto-erboso/) è l’ultima foto utile per leggere insieme campo e curva sud nell’archivio consultato. Sullo sfondo si distinguono ancora le gradinate esistenti; l’inquadratura documenta soprattutto i lavori al manto erboso e non mostra una nuova tribuna completata. Le immagini successive raccolte riguardano altri settori (per esempio curva nord il [6 novembre](https://www.tifocosenza.it/2026/11/06/cosenza-al-via-i-lavori-anche-sotto-la-curva-nord-allestito-il-cantiere/)) o la tribuna ovest. Quindi non attestano una sistemazione definitiva della Bergamini.

Nel modello restano le gradinate sud e la pista sugli altri lati. Le sedute della Bergamini hanno ora una trama di elementi rosati alternati al blu, come nella foto del 20 ottobre. La trama è disegnata sulla geometria esistente con elementi di circa 50 cm e lascia visibili le corsie in cemento. La porta e le gradinate conservano il distacco dell'impianto rilevato. Il recinto ha pannelli opachi grigi con nervature orizzontali e paletti, con una tratta rettilinea parallela alla linea di fondo circa 6 m dietro la porta e ritorni laterali. La distanza deriva da una stima prospettica e dalla veduta aerea. Tra recinto e curva si estende la superficie grigio-terra del cantiere, fino al margine delle gradinate.

La configurazione segue la fase di lavoro fotografata. L’articolo del 29 settembre annuncia una nuova tribuna. Con foto più recenti o un sopralluogo restano da accertare forma e capienza della nuova struttura, riuso delle vecchie gradinate, sistemazione della pista e distanza finale dalla porta.

Il club ha annunciato la chiusura di entrambe le curve per Cosenza–Barletta del 19 dicembre. Nella galleria della partita si vedono ancora settori in calcestruzzo con seggiolini rossoblù, pannelli grigi dietro gli schermi pubblicitari e superfici grigio-azzurre a bordo campo. Il colore di queste ultime ha guidato la finitura della pista nel gioco. L’inquadratura ravvicinata della recinzione non copre tutto il cantiere della Bergamini. Per accertare la nuova tribuna, la pista nella curva e la distanza finale dalla porta serve una vista più ampia presa verso sud. [Avviso di prevendita](https://www.tifocosenza.it/2026/12/16/cosenza-barletta-al-via-la-prevendita-con-tariffe-natalizie-chiusi-i-settori-curve-rao-e-tribuna-b-scoperta/) · [Galleria del 19 dicembre, Luigi Francesco Grazioli](https://www.nuovacosenza.com/sport/26/calcio/dic/fotobarletta.html)

L’[indice dello stadio e del Campo Scuola](../riferimenti/indice.md#marulla) separa l’archivio precedente ai lavori dalle riprese del cantiere e include una vista zenitale dei due impianti.

Il confronto con la superficie LiDAR del 2009 dà, prima e dopo, uno scarto mediano di +0,21 m e un errore assoluto medio di 0,69 m su 9.986 m². Le foto del 2026 documentano le opere successive al rilievo.

[Confronti prima e dopo in volo e dalla porta](../volo/luoghi-2026/README.md#stadio-marulla).

## Torri di via degli Stadi

La foto aerea del 2023 mostra le campate verticali scure, le fasce orizzontali dei balconi e le sommità piane. Le cinque sagome EUBUCCO elencate in [torri-stadi.place.ts](../../src/places/ovest/torri-stadi.place.ts) erano alte solo 9 m circa. Le indicazioni di 16 livelli in OpenStreetMap e la [scheda del complesso residenziale](https://grattacieliditalia.weebly.com/cosenza.html) hanno guidato la ricostruzione del basamento vetrato e dei piani superiori. Le altezze finali di circa 56 m e la scansione delle finestre sono stime. Ogni torre ha una collisione distinta.

Il LiDAR non può controllarle: nel 2009 il sito era un cantiere, una buca di fondazione di circa 100 × 130 m con il fondo a 238,6 m, 4–6 m sotto le strade intorno. Il gioco mostra la situazione di oggi, con la buca colmata fino al livello della strada. Le torri partono da lì.

## Campo Scuola

La [serie fotografica di Polytan](https://www.polytan.com/en/references/campo-scuola-cosenza) è associata all’intervento del 21 giugno 2023. Si riconoscono le sei corsie blu, la siepe, la pedana rossa lungo il rettilineo, la zona tecnica in curva e la copertura bianca e verde dei campi adiacenti. La [FIDAL](https://www.fidal.it/content/Inaugurata-la-pista-di-atletica-del-Campo-San-Vito/158148) documenta l’inaugurazione. La pista è centrata intorno a (−2.600, −2.114) m e ruotata di circa 48° dal nord, su una piattaforma piana a 235,1 m. La gradinata scoperta è quella misurata dal LiDAR del 2009, a nord-ovest della pista: 17 × 7 m, alta 3 m sul retro. La copertura a botte non esiste nel rilievo del 2009, perché è stata costruita dopo, e resta com’è nelle foto del 2023: per questo il confronto con il LiDAR dà lì uno scarto di 9 m.

[Via degli Stadi e dati della zona](via-stadi.md) · [Città 2000](citta2000.md)
