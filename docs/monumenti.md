# Duomo e Castello: riferimenti e ingombri

Coordinate nel mondo di gioco: `x = E − 608550`, `z = 4349660 − N`; asse x verso est, asse z verso sud. Le quote del modello sono relative al valore restituito da `ground(x,z)`, espresso in metri assoluti EPSG:32633.

## Posizione e impronte da sostituire

| Monumento | Centro UTM 33N approssimato | Centro locale | Ingombro di collisione | Orientamento |
|---|---:|---:|---:|---|
| Duomo | E 608691, N 4349582 | (141, +78) | 84 × 36 m | Navata asse circa 127°; facciata verso NO, azimut 306.7° |
| Castello | E 608473, N 4349311 | (−77, +349) | 96 × 72 m | Asse maggiore circa 155°; due torri sul lato nord-nordovest |

Coordinate iniziali ricavate dai centroidi dei poligoni OSM e spostate di pochi metri per centrare i corpi modellati rispetto ai prospetti e alla scalinata. Orientamenti misurati con PCA dai vertici OSM: asse navata 126.7° e asse Castello circa 155°. Nel sistema Three.js (z positivo verso sud), i yaw applicati sono +53.3° e +25°: sul Duomo il fronte `−Z` punta a nordovest. Il ring Duomo include la scalinata; quello del Castello include la motta e la fondazione sottostante. La forma OSM del Castello è irregolare, quindi il suo asse è indicativo. Ritaglio interrogato via [Overpass API](https://overpass-api.de/). Sostituire le impronte degli edifici automatici che intersecano questi anelli; non aggiungere massa edilizia al loro interno.

## Duomo di Santa Maria Assunta

La geometria usa una basilica longitudinale a tre navate, corpo principale lungo circa 61 m e largo 21 m, transetto, presbiterio sopraelevato e tiburio. La navata centrale raggiunge circa 20 m. La facciata occidentale ha profilo a salienti, quattro contrafforti, tre portali a sesto acuto e tre rosoni, con quello centrale più grande; una scalinata larga crea il raccordo con la piazza. La copertura è a coppi terracotta. Queste caratteristiche restano leggibili anche da una vista obliqua o dall'alto.

Riferimenti visivi da usare nel confronto: [foto frontale del Ministero della Cultura](https://cultura.gov.it/evento/il-duomo-di-cosenza-scrigno-di-storia-e-di-identita), [catalogo dei Beni Culturali – descrizione architettonica](https://catalogo.beniculturali.it/detail/ArchitecturalOrLandscapeHeritage/1800006714), [Wikimedia Commons – facciata](https://commons.wikimedia.org/wiki/File:Facciata_del_Duomo_di_Cosenza.JPG). Dimensioni principali: estratto di tesi dell'Università della Calabria ripreso da [AEDES](https://www.aedes.it/documents/20142/620201/UNICAL_Conforti_Estratto_Tesi.pdf#page=2). L'orientamento liturgico con ingresso a ovest è discusso nella [tesi dottorale UNICAL](https://dspace.unical.it/bitstream/handle/10955/1169/tesi%20dottorato%20Angela%20Guido.pdf?sequence=1#page=27).

## Castello normanno-svevo

La massa poggia su una motta artificiale quadrangolare con scarpata tronco-piramidale e fondazioni inclinate campionate dal DEM lungo il perimetro. La piattaforma superiore resta orizzontale, mentre il basamento si prolunga sotto il terreno a monte e a valle: a quota Castello il DEM varia di circa 3.9 m sui vertici della fondazione. Sopra si leggono le mura, la corte aperta a sud e i corpi a C; il modello ha due torri quadrangolari a nord-nordovest, la torre ottagonale superstite a sud-est e un rudere basso al posto della torre sud-occidentale perduta. La torre ottagonale arriva a circa 29 m sopra la quota del suolo al centro; la documentazione locale riporta 18–23 m come ipotesi per l'altezza originaria della torre principale. Motta e ring misurano circa 68 × 92 m e 72 × 96 m nel modello; misure indicative, da confrontare con ortofoto e rilievi.

Riferimenti: [mappa e descrizione ufficiale del Castello](https://www.castellocosenza.it/mappa-del-castello/) per scarpata, impianto a C, torri e ipotesi altimetriche; [Itinerari Archeo Calabria](https://itinerariarcheocalabria.it/portfolio/castello-svevo-di-cosenza-cs/) per accessi, corte, ambienti e fasi storiche; [foto panoramica](https://www.liveticket.it/castellosvevocosenza).

## Visite e limiti del confronto

Il confronto svolto per questa prima versione è documentale e visivo tramite le fotografie e le descrizioni linkate sopra; non è stata fatta una visita fisica. Il ritaglio OSM è stato usato per centri e orientamento delle impronte; dati © OpenStreetMap contributors, ODbL. La modellazione non ricostruisce fedelmente rilievi, bucature secondarie, apparati interni né le fasi storiche scomparse. Le sagome, i dettagli e le altezze sono intenzionalmente semplificati per mantenere pochi draw call e rendere riconoscibili i due profili a distanza. Prima della rifinitura finale servono viste ortofoto aggiornate, una verifica delle quote del terreno ai vertici e tre confronti fotografici: facciata del Duomo, Castello da valle e vista zenitale del Castello.

## Verifica prestazionale

Ogni monumento accorpa primitive con attributi resi omogenei (posizione, normale e UV) e geometrie non indicizzate prima del merge; il budget è 5 mesh/materiali per il Duomo e 4 per il Castello (9 draw call, 3.760 triangoli totali). `addLandmarks` restituisce anelli ruotati e quote assolute: sul DEM attuale il terreno al centro è circa 248 m e 355 m, i `top` sono 271.1 m e 384.1 m. La chiamata Node su `public/data/terrain.bin` produce due gruppi, nove mesh, attributi finiti e nessun `console.error`; assert controllano inoltre l'azimut del fronte Duomo a 306.7°, l'asse lungo del Castello a 155° e i centri degli anelli.
