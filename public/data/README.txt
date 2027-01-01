Cosenza3d · Centro storico, Corso Mazzini, Città 2000, via degli Stadi, Torre Alta, Vaglio Lise, Casali e Rende · 30 dicembre 2026

Coordinate locali in metri, EPSG:32633. X = E − 608550, Z = 4349660 − N.
I file seguenti sono disponibili direttamente accanto a questo avviso.

buildings.json e context.json
EUBUCCO v0.2, Calabria ITF6, filtro IT078045. Sagome riproiettate,
semplificate per il contesto, con esclusioni per i due monumenti principali.
Nel centro e sul Corso case, altezze e tetti sono ricavati dal LiDAR.
https://docs.eubucco.com/latest/license/
Colori dei tetti ricavati dall'ortofoto AGEA 2024, voli del 23 e 29 giugno
2024: mediana dentro ogni sagoma, con correzione della tinta.
© AGEA, https://geoportale.agea.gov.it/
CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
Colori di alcuni muri letti dalle foto di Pianopera, Sailko, Benjamin Smith,
Superchilum e M&A (CC BY-SA 4.0), Sharon Hahn Darlin (CC BY 2.0), Salvatore
Migliari e ancora Sailko (CC BY 3.0) su Wikimedia Commons, da tre foto di
QuiCosenza e da una di gianclaudio curia su Flickr.
Elenco in scripts/colori_muri.json.
Le tinte degli altri muri sono stime: seguono le frequenze contate sulle foto del
catalogo in docs/riferimenti/, con metodo in docs/prospetti.md.

luci-valle.json
Posizione delle luci notturne dei paesi attorno alla città: il baricentro di
tre case su dieci di EUBUCCO v0.2, Calabria ITF6, fuori dall'area di gioco.
https://docs.eubucco.com/latest/license/

Identificazione di due facciate nel centro storico
Piazza Valdesi, Agenzia del Demanio, fascicolo CSD0003, pagina 2.
https://www.agenziademanio.it/export/sites/demanio/download/documentigare_2019_2/190614_DRC_Lotto-6_SK_CSD0003_Fascicolo-Immobiliare-.pdf
Piazza Tommaso Ortale, Catalogo generale dei Beni Culturali, scheda di San Gaetano.
https://catalogo.beniculturali.it/detail/ArchitecturalOrLandscapeHeritage/1800006677CS
Le fotografie usate per i confronti, con autori e licenze, sono elencate
in docs/riferimenti/indice.md. I modelli sono costruiti a mano.

Corso Mazzini, angolo con via Adige
Facciate, insegne e dehors ricostruiti dalle foto private del 31 dicembre 2026.
Il nome di Vanity Pizza, visibile solo in parte, è stato verificato nell’elenco
dei locali convenzionati per i buoni pasto pubblicato dalla FAILP.
https://failp.it/wp-content/uploads/2026/06/Buoni-Pasto-domande-frequenti-sul-servizio.pdf

Schede degli edifici in buildings.json, collegamento.json, ovest.json,
nord.json, est.json, rende.json e negli otto fogli di src/estensioni.json
© ISTAT, 15° Censimento generale della popolazione e delle abitazioni,
2011. Basi territoriali della Calabria e variabili censuarie per sezione
E8–E20. Sezioni riproiettate e associate alle sagome. Distribuzioni
rielaborate per dedurre le epoche e confrontare il numero di piani.
https://www.istat.it/notizia/basi-territoriali-e-variabili-censuarie/
CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
Uso, anno e piani ove disponibili da EUBUCCO v0.2, Calabria ITF6,
integrati con le altezze LiDAR. Colori delle coperture da ortofoto
© AGEA 2024, CC BY 4.0, https://geoportale.agea.gov.it/
Allineamento locale, esclusione dei bordi e filtro delle ombre.
Epoca e aspetto di ogni singola casa sono ricostruzioni del progetto.
Metodo e correzioni in docs/edifici.md e scripts/profili_correzioni.json.
Negli otto fogli aggiunti le chiome vicine alle case sono massimi del
LiDAR MASE selezionati anche in base alla vegetazione nell'ortofoto AGEA
2024. Criteri e limiti in docs/places/realismo-estensioni.md.

Controllo delle sagome in pianta
Cartografia catastale © Agenzia delle Entrate, CC BY 4.0.
Campiture dei fabbricati ricavate dal WMS del 30 dicembre 2026 e particelle
GML del 22 settembre 2026 riproiettate per il confronto in docs/catasto/.
I dati catastali servono solo alla verifica esterna al gioco.
https://agenziaentrate.gov.it/portale/schede/fabbricatiterreni/consultazione-cartografia-catastale/servizio-consultazione-cartografia
https://agenziaentrate.gov.it/portale/download-massivo-cartografia-catastale
https://creativecommons.org/licenses/by/4.0/

network.json, city.webp e corso.webp
© OpenStreetMap contributors, estratti Overpass del 26 dicembre 2026.
Strade riproiettate con larghezze stimate. Livello dei fiumi, briglie, muri
di sponda e quote dei ponti misurati sul LiDAR. Alberi: posizione, altezza e
chioma dal LiDAR, specie stimata. Lungo i fiumi circa 330 piante sono stimate
dalle foto del 2023. Il suolo unisce copertura misurata e resa generata.
Per la passeggiata, src/walk/route.ts adatta il tracciato del lungofiume
e di Corso Telesio allo spazio fra gli edifici, agli alberi e alle pendenze.
Alcune botteghe e insegne di Corso Telesio sono ricostruite dalle foto.
Gli arredi e le altre botteghe sono indicativi. Fonti in docs/places/corso-telesio.md.
https://www.openstreetmap.org/copyright

vie.json e richieste-foto.json
© OpenStreetMap contributors, estratto Overpass del 30 dicembre 2026.
Nomi e tracciati delle strade, riproiettati e semplificati con
scripts/vie.py. La seconda lista, facoltativa, indica le vie in cui il
sito chiede foto. ODbL 1.0.
https://www.openstreetmap.org/copyright
Alcuni nomi sono corretti sullo stradario ANNCSU del 1° dicembre 2026,
Agenzia delle Entrate e Istat. Elenco in scripts/vie_correzioni.json.
Dallo stesso stradario vengono i nomi di 100 strade che in OpenStreetMap
non hanno nome o non sono disegnate. I tracciati sono di OpenStreetMap o
disegnati sull'ortofoto AGEA. Elenco in scripts/vie_aggiunte.json.
https://www.anncsu.gov.it/
CC BY 4.0, https://creativecommons.org/licenses/by/4.0/

civici.json
Numeri civici nell'area esplorabile, circa 20.000, dall'indirizzario ANNCSU
del 1° dicembre 2026, Agenzia delle Entrate e Istat. Punti riproiettati e
arrotondati al metro, uno per posizione, con i nomi delle vie di vie.json.
Preparati con scripts/civici.py.
https://www.anncsu.gov.it/
CC BY 4.0, https://creativecommons.org/licenses/by/4.0/

ovest.json e ovest.webp
EUBUCCO v0.2, Calabria ITF6, e © OpenStreetMap contributors, estratto
Overpass del 26 dicembre 2026. Case, altezze, tetti e alberi dal LiDAR,
contesto semplificato, tracciati e attraversamenti. Superfici ricavate dai
vettori e dal rilievo con scripts/ovest.py.
Le fotografie di riferimento sono elencate in docs/places/via-stadi.md,
docs/places/citta2000.md e docs/places/marulla.md nel repository.

collegamento.json, collegamento.webp e collegamento.bin
Dati fra i tile del centro storico, Corso Mazzini e Città 2000, tile
X −3420…750 m, Z −3120…750 m. Edifici e contesto da EUBUCCO v0.2, Calabria
ITF6; strade, corsi d'acqua e coperture del suolo da © OpenStreetMap
contributors, estratto Overpass del 26 dicembre 2026 alle 21:49 UTC. Gli
edifici già dettagliati o sostituiti dai modelli sono esclusi. Reti e alberi
sono ritagliati per non ripetere i tile già coperti. Il contesto unisce i
contesti esistenti con nuove sagome esterne al tile. Case, tetti e alberi dal
LiDAR. In via Fratelli Sprovieri la sagoma e l’altezza di 35 m di
collegamento-sprovieri vengono da © OpenStreetMap contributors, way 1040642403,
estratto Overpass del 30 dicembre 2026, ODbL 1.0. Altezza senza riscontro LiDAR.
collegamento.webp è una resa derivata da vettori e rilievo;
collegamento.bin contiene quote assolute in decimetri, int16 little endian,
835×775 campioni a 5 m. Preparazione con scripts/collegamento.py, usando le
tavole LiDAR e il parquet EUBUCCO presenti nella cache locale.

Correzioni degli edifici nel centro, a ovest, nella fascia intermedia, a nord e a Rende
Per tredici sagome i tagli fra corpi di altezze diverse seguono il LiDAR
e le viste aeree del catalogo. Le sagome osm- con il numero della way
vengono da © OpenStreetMap contributors, estratto Overpass del 30 dicembre
2026, ODbL 1.0. Contorni riproiettati, semplificati e ritagliati contro le
case conservate. Il capannone palermo-ovest segue il rilievo. Dove manca
il dato laser le altezze sono stimate, salvo le misure di fonte indicata.
Planetario Giovan Battista Amico, altezza di 19,95 m e riferimenti per il
modello realizzato a mano dal progetto dello Studio Monestiroli.
https://monestiroli.it/071-2/

Rende, centro storico — Piazza degli Eroi
Fotografie consultate per le forme e i colori. Le superfici sono disegnate dal
progetto. Date, impronte dei file e dettagli in docs/riferimenti/rende-piazza.json.
Castello Normanno, Fernando Santopaolo (2022) e Pierpaoloeffe005 (2025),
Wikimedia Commons, CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
https://commons.wikimedia.org/wiki/File:Castello_di_Rende.jpg
https://commons.wikimedia.org/wiki/File:Castello_Normanno_di_Rende_%28CS%29.jpg
Rosario, lapide e orologio, Francesco Stuppello, Calabria Portal (2021)
https://www.calabriaportal.com/rende/1959-rende.html
Piazza dalla scalinata, Valeria Napoli, minube (2015)
https://www.minube.it/posto-preferito/piazza-degli-eroi-a3649403
Metodo, fonti ed eccezioni in docs/edifici.md.

nord.json, nord.webp e nord.bin
Zona nord, tile X −2300…750 m, Z −4660…−2560 m, con edifici e reti a nord di
Z −3120. EUBUCCO v0.2, Calabria ITF6, e © OpenStreetMap contributors, estratto
Overpass del 27 dicembre 2026. Case, altezze, tetti e alberi dal LiDAR del
2009; gli edifici costruiti o demoliti dopo sono corretti sulle ortofoto del
2025. nord.webp è una resa derivata da vettori e rilievo; nord.bin contiene
quote assolute in decimetri, int16 little endian, 611×421 campioni a 5 m.
Preparazione con scripts/nord.py, dopo scripts/collegamento.py.

est.json, est.webp ed est.bin
Zona est, Casali e cimitero, tile X 420…1680 m, Z −1380…720 m, con edifici e
reti a est di X 750. EUBUCCO v0.2, Calabria ITF6, e © OpenStreetMap
contributors, estratto Overpass del 27 dicembre 2026. Case, altezze, tetti,
alberi e quote dei ponti dal LiDAR, voli del 2009, 2011 e 2014; correzioni
sulle ortofoto del 2025. est.webp è una resa derivata da vettori e rilievo;
est.bin contiene quote assolute in decimetri, int16 little endian, 253×421
campioni a 5 m. Preparazione con scripts/est.py, dopo scripts/collegamento.py.

rende.json, rende.webp e rende.bin
Rende da Commenda a Villaggio Europa, tile X −2700…350 m, Z −7060…−4060 m, con
edifici e reti a nord di Z −4660 e a ovest di X −2300. EUBUCCO v0.2, Calabria
ITF6, e © OpenStreetMap contributors, estratto Overpass del 29 dicembre 2026. Case, altezze, tetti,
alberi e quote dei ponti dal LiDAR del 2009; gli edifici costruiti o demoliti
dopo sono corretti sulle ortofoto del 2025. rende.webp è una resa derivata da
vettori e rilievo; rende.bin contiene quote assolute in decimetri, int16 little
endian, 611×601 campioni a 5 m. Preparazione con scripts/rende.py, dopo
scripts/nord.py e scripts/est.py.

portapiana.bin, casali-est.bin — quote del terreno a 5 m dal rilievo LiDAR
del Ministero dell'Ambiente. I corrispondenti file JSON contengono sagome
EUBUCCO v0.2 (Calabria ITF6), reti OpenStreetMap del 1º gennaio 2027, quote
degli edifici e alberi. I WebP e le versioni KTX2 disegnano il suolo dai dati
geografici. Si rigenerano con scripts/portapiana.py e ortofoto-telefono.py.
Fonti, limiti e luoghi in docs/places/portapiana-casali.md.

quattromiglia-unical.bin, .json, .webp e telefono/quattromiglia-unical.ktx2
Terreno, parti degli edifici, chiome e quote dei ponti dal LiDAR MASE.
Il foglio copre Quattromiglia, Arcavacata e UniCal con 1061×551 campioni a 5 m.
Sagome EUBUCCO v0.2 (Calabria ITF6) e reti OpenStreetMap del 1º gennaio 2027.
Per colori dei Cubi e forme del Ponte Bucci sono state consultate le foto di
Marco Linori (https://commons.wikimedia.org/wiki/File:Universit%C3%A0_della_Calabria_vista_dall%27alto.jpg),
Fernando Santopaolo (https://commons.wikimedia.org/wiki/File:Ingresso_Ponte_Pietro_Bucci.jpg)
e Omega94 (https://commons.wikimedia.org/wiki/File:Unical-ponte.jpg).
Preparazione con scripts/quattromiglia-unical.py e scripts/ortofoto-telefono.py.
Misure e fonti in docs/places/quattromiglia-unical.md.

castrolibero.bin e rende-borgo.bin, con JSON, WebP e KTX2 corrispondenti
Terreno LiDAR MASE a 5 m, rispettivamente 627×337 e 1081×343 campioni.
Volumi e chiome dal LiDAR, sagome EUBUCCO v0.2 (Calabria ITF6), reti
OpenStreetMap del 1º gennaio 2027, colori delle coperture dei borghi
dall'ortofoto AGEA 2024. Preparazione con scripts/borghi-ovest.py e
scripts/ortofoto-telefono.py. Misure e foto in docs/places/borghi-ovest.md.

diodato, santippolito-partenope e donnici, estensioni nelle frazioni a sud
Il terreno a 5 m, i tetti e gli alberi derivano dal LiDAR del Ministero
dell'Ambiente. I JSON uniscono sagome EUBUCCO v0.2 (Calabria ITF6), reti
OpenStreetMap del 1º gennaio 2027 e misure laser. Le immagini WebP e KTX2
disegnano il suolo dai dati geografici. Preparazione con scripts/frazioni-sud.py
e scripts/ortofoto-telefono.py. I luoghi e i limiti sono in docs/places/frazioni-sud.md.
Posizione indicativa di Pantano di Diodato da GeoNames, CC BY 4.0. Il gioco
usa un punto di partenza sulla strada più vicina.
https://www.geonames.org/9033286/pantano-di-diodato.html
https://creativecommons.org/licenses/by/4.0/

telefono/city.ktx2, corso.ktx2, collegamento.ktx2, ovest.ktx2, nord.ktx2, est.ktx2,
rende.ktx2 e sky.ktx2
Le stesse immagini a metà del lato (sky.webp a lato intero), capovolte in verticale,
caricate sui telefoni, con le stesse fonti e licenze. Sono KTX2 con Basis Universal ETC1S,
mipmap e trasferimento sRGB. Il telefono li trascodifica in un worker in ETC2, BC1 o ASTC e li
tiene compressi nella memoria della scheda grafica. Preparazione con
scripts/ortofoto-telefono.py, da ripetere quando cambiano gli originali; il
codificatore è Basis Universal © Binomial LLC, Apache 2.0, scaricato in .cache/basisu/.

marciapiedi.json
Tracciati ricavati dalle strade e dai tag sidewalk di © OpenStreetMap
contributors, estratti Overpass del 26, 27 e 29 dicembre 2026, e dalle sagome
EUBUCCO v0.2. Dove il tag manca la presenza è stimata con una regola.
Tipi di superficie e segnaletica derivano dai tag delle stesse vie e dai
nodi highway=crossing di OpenStreetMap del 27 e 29 dicembre 2026. Posizioni
proiettate sull’asse della strada, sovrapposizioni tra estratti eliminate.
Le corsie di manovra e le corsie di servizio dei bus sono a raso.
Le larghezze dei marciapiedi usano il terreno LiDAR raccordato alle
carreggiate. Preparazione con scripts/marciapiedi.py e scripts/suolo.mjs,
vedi docs/marciapiedi.md e docs/places/strade.md.

Le banche dati elaborate da EUBUCCO e OpenStreetMap sono disponibili
con licenza ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/

stalli.json
97 file di strisce per 354 posti, stimate dalle file di auto rilevate con
SAM 3.1 sull'ortofoto AGEA 2024 (voli del 23 e 29 giugno 2024, © AGEA,
CC BY 4.0, https://geoportale.agea.gov.it/). Allineamento alle strade e agli
edifici da OpenStreetMap ed EUBUCCO (ODbL 1.0). Le misure provengono dalla
tabella delle strade della versione v0.0.95. Metodo e limiti in docs/stalli.md.

citta/ (generata alla build del sito)
La città divisa in blocchi: geometrie, collisioni, texture dipinte e mappa, ricavate dai
file .json e .bin di questa cartella, con le stesse fonti e licenze. Il gioco legge i
blocchi. I file di partenza restano pubblicati perché chi lo desidera possa riusarli.
Il modello della città creato dal progetto ha licenza CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
Chi lo usa deve citare Cosenza3d di Carlo Lucibello. Dettagli in crediti.html, alla
voce «Usare il modello».
Preparazione con scripts/citta.mjs, vedi docs/blocchi.md. Le scritte usano i caratteri
Gelasio, Arimo e Tinos, SIL Open Font License 1.1.

mappa-foto.json (generato alla build del sito)
Sagome degli edifici e tracciati di strade e fiumi dagli stessi dati
EUBUCCO e OpenStreetMap, ODbL 1.0. Posizioni dei soggetti, conteggi,
riferimenti, fonti e licenze delle fotografie dal catalogo in
docs/riferimenti/. Le immagini originali si consultano presso le fonti.

terrain.bin, valley.bin, ovest.bin, collegamento.bin, nord.bin, est.bin,
rende.bin, altezze e tetti degli edifici
Ministero dell'Ambiente e della Sicurezza Energetica, Piano Straordinario
di Telerilevamento Ambientale, prodotti LiDAR a 1 m della Calabria, voli
del 2009, 2011 e 2014. https://sim.mase.gov.it/pst
CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
Tavole unite, riproiettate e ricampionate. Falde dei tetti
adattate alle quote rilevate.

valley.bin, rilievi lontani
Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023).
TINITALY, a digital elevation model of Italy with a 10 meters cell size
(Version 1.1). Istituto Nazionale di Geofisica e Vulcanologia (INGV).
https://doi.org/10.13127/tinitaly/1.1
CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
Ritaglio e ricampionamento del rilievo originario. Quote assolute in
decimetri, int16 little endian. Griglie 349×499 a 5 m e 401×551 a 30 m.
A ovest, 577×361 campioni a 5 m, centro UTM 33N E 606570, N 4351880.
A ovest il terreno è adattato alle gradinate dello stadio, al Campo Scuola e
alle torri, dove il rilievo mostra uno scavo di cantiere.

orizzonte.bin, orizzonte.webp e orizzonte-rilievo.webp
Le montagne attorno alla valle, fino a 78 km. orizzonte.bin contiene la maglia
di triangoli e le case dei paesi più vicini, orizzonte-rilievo.webp la pendenza
del terreno, orizzonte.webp il colore, con le altre case dipinte. Le immagini sono polari
attorno al centro della valle. In telefono/ le versioni KTX2 a metà del lato.
Quote da TINITALY 1.1, INGV, CC BY 4.0, citato sopra: maglia semplificata,
curvatura della Terra e rifrazione dell'aria aggiunte.
Colori dalle riprese Sentinel-2 L2A di maggio e inizio giugno, 2022–2026:
mediana delle scene senza nuvole, con media e covarianza dei colori di
valley.webp e tinta stimata per i boschi ancora spogli. Contiene dati Copernicus Sentinel modificati, 2022–2026, uso
libero con attribuzione secondo le condizioni di Copernicus.
https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice
Copia usata: https://registry.opendata.aws/sentinel-2-l2a-cogs/
Case da EUBUCCO v0.2, Calabria ITF6, ODbL 1.0.
Preparazione con scripts/orizzonte.py, vedi docs/orizzonte.md.

Materiali fotografici di Poly Haven
Tutti gli originali sono CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/
Le versioni WebP sono preparate con scripts/textures.mjs.

sky.webp — Kloofendal 48d Partly Cloudy (Pure Sky), Greg Zaal e Jarod Guest.
Emisfero superiore con riduzione della gamma dinamica.
https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky

tiles.webp e tiles-normal.webp — Roof 09, Rob Tuytel.
Colore e normali OpenGL ricampionati per le coperture.
https://polyhaven.com/a/roof_09

masonry.webp e masonry-normal.webp — Medieval Wall 02, Rob Tuytel.
Colore e normali OpenGL ricampionati per muri di sponda e Castello.
https://polyhaven.com/a/medieval_wall_02

patina.webp — Worn Mossy Plasterwall, Amal Kumar.
Colore ricampionato e usato per le variazioni di intonaco e pietra.
https://polyhaven.com/a/worn_mossy_plasterwall

soil.webp — Grass Path 2, Rob Tuytel.
Colore ricampionato per il prato della corte del Castello.
https://polyhaven.com/a/grass_path_2

suolo.webp e suolo-<id>.webp per i riquadri aggiunti
Classi del suolo su tutta la città. Un byte per quadrato di 2 m, con la
classe (asfalto, lastre, cemento, ghiaia, terra, erba, incolto), la distanza dal muro più
vicino, il sottobosco sotto le chiome di alberi.bin e i grandi campi sportivi.
Ricavate con scripts/suolo-classi.py dall'ortofoto
AGEA 2024, voli del 23 e 29 giugno 2024, © AGEA, https://geoportale.agea.gov.it/
CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ ; dalle strade, i marciapiedi,
i fiumi e le case di questa cartella; dalle aree (parcheggi, campi, piazze, parchi,
cantieri) di © OpenStreetMap contributors, ODbL 1.0. Le classi sono una lettura
dell'ortofoto riga per riga, non una copia: non contengono immagini.
Le pendenze tengono conto delle correzioni di src/sedeStradale.ts.
Nei riquadri aggiunti il sottobosco segue le chiome del rispettivo JSON.
L'opzione --estensioni genera anche il colore del terreno in <id>.webp
dalle classi e dalle variazioni di vegetazione lette sulla stessa ortofoto.

piazzali.json — contorni, materiale e direzione delle aree pavimentate.
© OpenStreetMap contributors, ODbL 1.0, estratti Overpass della città;
verifica e contorni integrativi dall'ortofoto AGEA 2024, CC BY 4.0.
Il rilievo speditivo in scripts/piazzali-rilievi.json indica le foto di
riferimento. Rigenerazione e criteri in docs/suolo.md.

suolo-dettaglio.webp — quattro mappe grigie di 512 px, che si ripetono ogni metro circa:
prato, erba secca e terra, ghiaia, asfalto e cemento. Derivate dai colori di
ambientCG, licenza CC0, https://ambientcg.com : Grass004, Ground037, Gravel005 e
Asphalt031, livellate e ricampionate con scripts/suolo-dettagli.py.

valley.webp, telefono/valley.ktx2, computer/valley.ktx2 e dintorni.bin
Suolo, case e alberi fra i riquadri della città e il bordo della valle.
Colori del suolo, chiome e tinte dei tetti letti sull'ortofoto AGEA 2024, voli del
23 e 29 giugno 2024, © AGEA, https://geoportale.agea.gov.it/
CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
Il suolo è un disegno in 49 tinte e non contiene immagini dell'ortofoto.
Sagome delle case da EUBUCCO v0.2, Calabria ITF6, e da OpenStreetMap, ridotte a
rettangoli. Altezze dal LiDAR MASE dove arriva, altrove dai piani di OpenStreetMap
o stimate. Strade, ferrovie, fiumi e parcheggi © OpenStreetMap contributors, ODbL 1.0,
estratti Overpass del 30 dicembre 2026. Metodo in docs/dintorni.md,
preparazione con scripts/dintorni.py.

alberi.bin
Posizione, raggio e specie di circa 79.600 alberi letti sull'ortofoto AGEA 2024 (voli del 23 e 29 giugno 2024)
con SAM 3.1 e il prompt «tree». L'altezza viene dal LiDAR MASE dove la chioma c'è ancora (31%), altrimenti è stimata.
© AGEA, https://geoportale.agea.gov.it/ · CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
La specie è una congettura; dove le foto del catalogo la mostrano diversa è corretta
con i contorni di scripts/alberi-rilievi.json. Per i filari di conifere del PalaFerraro
lo stesso file dà anche le piante, con passo, altezza e raggio stimati dalle foto.
Si rigenera con scripts/alberi.py (docs/alberi.md).

verde-basso.bin — contorni e altezze di siepi, bordure e arbusti.
Riusa le maschere dell'ortofoto AGEA 2024 e i ritorni LiDAR MASE 2009–2014.
Le altezze fuori dal rilievo sono stimate. I contorni integrativi e gli identificativi
delle foto dal catalogo sono in scripts/verde-basso-rilievi.json.
Si rigenera con scripts/verde-basso.py (docs/alberi.md).

erba.webp — fili d'erba, spighe, rosette e fiori dipinti dal codice di scripts/erba-atlante.mjs. Nessuna fonte esterna.

branches.webp — rami con foglie di latifoglie, leccio, ulivo, pino, cipresso, salice e canne,
dipinti dal codice di scripts/alberi-atlante.mjs. Nessuna fonte esterna.

duomo-stone.webp — campione della calcarenite sulla facciata del Duomo di Cosenza.
Fonte: Benjamin Smith, Cosenza - Duomo di Santa Maria Assunta - 09.jpg,
8 marzo 2026, https://commons.wikimedia.org/wiki/File:Cosenza_-_Duomo_di_Santa_Maria_Assunta_-_09.jpg
CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
Ritaglio e rettifica prospettica di un campo di facciata di circa 1,6 × 1,55 m;
ricampionato a 256 × 248 px e sfumato sui bordi. Usato soltanto sul timpano.

Campioni delle facciate e dei pavimenti da Wikimedia Commons.
Ritaglio, rettifica, compensazione di luce e colore e ricampionamento.
Le tavole derivate seguono le licenze delle fotografie di origine.
Maschere e parametri in scripts/materiali/centro.mjs, bilotti.mjs e rende.mjs.

duomo-conci.webp e duomo-legno.webp — Portale del Duomo.
Sailko, 15 febbraio 2023. CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
https://commons.wikimedia.org/wiki/File:Cosenza,_duomo,_esterno,_facciata_del_xiii_secolo,_portale_01.jpg

duomo-pietrame.webp — muro alto dietro il Duomo, verso Corso Telesio.
Benjamin Smith, 8 marzo 2026. CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
https://commons.wikimedia.org/wiki/File:Cosenza_-_Duomo_di_Santa_Maria_Assunta_-_01.jpg
Tasselli della foto ricomposti in una tavola che si ripete, con scripts/materiali/pietrame.mjs.

rendano-fregi.webp — Teatro Alfonso Rendano.
Benjamin Smith, 8 marzo 2026. CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
https://commons.wikimedia.org/wiki/File:Cosenza_-_Teatro_Comunale.jpg

portali.webp — porta e lunetta di San Francesco di Paola.
Superchilum, 1 maggio 2022. CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Francesco_di_Paola_%28Cosenza%29_05.jpg
Nella stessa tavola, capitelli e fascia d'acanto dei portali del Duomo.
Sailko, 15 febbraio 2023. CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
https://commons.wikimedia.org/wiki/File:Cosenza,_duomo,_esterno,_facciata_del_xiii_secolo,_portale_02_capitelli.jpg
Nella stessa tavola, portale barocco e battenti, fasce del portale romanico e portale catalano di Santa Maria delle Vergini.
Sailko, 15 febbraio 2023. CC BY 3.0, https://creativecommons.org/licenses/by/3.0/
https://commons.wikimedia.org/wiki/File:Cosenza,_santa_maria_delle_vergini,_1515-1516_ca.,_chiesa,_esterno,_01.jpg
https://commons.wikimedia.org/wiki/File:Cosenza,_santa_maria_delle_vergini,_1515-1516_ca.,_convento,_esterno,_portale_del_cortile_della_chiesa_01.jpg
https://commons.wikimedia.org/wiki/File:Cosenza,_santa_maria_delle_vergini,_1515-1516_ca.,_convento,_esterno,_portale_in_stile_catalano_01.jpg
Nella stessa tavola, trabeazione in arenaria e cornice della finestra di San Francesco d'Assisi.
Benjamin Smith, 8 marzo 2026. CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
https://commons.wikimedia.org/wiki/File%3ACosenza_-_Chiesa_di_San_Francesco_d'Assisi_-_01.jpg
Nella stessa tavola, rosone, portale interno e battenti di San Domenico.
Benjamin Smith, 8 marzo 2026. CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
https://commons.wikimedia.org/wiki/File%3ACosenza_-_Chiesa_di_San_Domenico_-_07.jpg
https://commons.wikimedia.org/wiki/File:Cosenza_-_Chiesa_di_San_Domenico_-_06.jpg
Raddrizzati e pareggiati con scripts/materiali/portali.mjs.

bilotti-lastre.webp, bilotti-cubetti.webp e bilotti-ceramica.webp — Piazza Carlo Bilotti.
Benjamin Smith, 8 marzo 2026. CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Carlo_Bilotti.jpg

rende-municipio.webp — Municipio di Rende.
Salvatore Migliari, 25 settembre 2011. CC BY 3.0, https://creativecommons.org/licenses/by/3.0/
https://commons.wikimedia.org/wiki/File:Municipio_-_panoramio_%284%29.jpg

rende-travertino.webp e rende-fascia.webp — San Carlo Borromeo a Rende.
Fernando Santopaolo, foto caricata il 16 aprile 2016. Dominio pubblico
https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Carlo_Borromeo_%28Rende%29.jpg

kennedy.webp — laterizi, pannelli, architravi e bordi delle logge di Piazza Kennedy.
Benjamin Smith, Cosenza - Piazza Kennedy - 2.jpg, 8 marzo 2026
https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg
Foto e tavola derivata distribuite con licenza CC BY-SA 4.0
https://creativecommons.org/licenses/by-sa/4.0/
Ritaglio e rettifica di 25 strisce, compensazione della luce e del colore,
ricampionamento e bordi per le riduzioni di scala. Maschere in scripts/kennedy.mjs.

seta.webp — intonaco della casa grigia sul Lungocrati de Seta.
Sharon Hahn Darlin, Cosenza, Calabria, Italia, 23 aprile 2024
https://commons.wikimedia.org/wiki/File:Cosenza,_Calabria,_Italia_%F0%9F%87%AE%F0%9F%87%B9_-_53674546593.jpg
Foto e tavola derivata distribuite con licenza CC BY 2.0
https://creativecommons.org/licenses/by/2.0/
Cinque campioni ritagliati, rettificati e ricomposti dopo la compensazione
della luce e del colore con scripts/seta.mjs.

gaetano.webp — portale, porta, mosaico, muri scrostati e cartello di San Gaetano.
Superchilum, Chiesa di San Gaetano, Cosenza 01, 02 e 04, 1 maggio 2022
https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Gaetano,_Cosenza_01.jpg
https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Gaetano,_Cosenza_02.jpg
https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Gaetano,_Cosenza_04.jpg
Foto e tavola derivata distribuite con licenza CC BY-SA 4.0
https://creativecommons.org/licenses/by-sa/4.0/
Ritagli raddrizzati dalla posa misurata di ogni foto, con compensazione della luce.
Tenda, pianta e cartelli tolti dal muro con scripts/materiali/gaetano.mjs.

castello.webp, castello-muro.webp e castello-intonaco.webp — muri del Castello.
Superchilum, Castello Normanno-Svevo, Cosenza 36, 120 e 138, 1 maggio 2022
https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_36.jpg
https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_120.jpg
https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_138.jpg
Benjamin Smith, Castello Normanno-Svevo (Cosenza), 8 marzo 2026
https://commons.wikimedia.org/wiki/File:Cosenza_-_Castello_Normanno-Svevo_-_2.jpg
Foto e tavole derivate distribuite con licenza CC BY-SA 4.0
https://creativecommons.org/licenses/by-sa/4.0/
Fronte nord, corte, ruderi e due facce della torre raddrizzati dalla posa misurata
di ogni foto, con compensazione della luce e del colore. Muratura e intonaco ripetuti
su 5 e 8 m, con bordi ricuciti. Passerella, albero e pergola tolti dai muri con
scripts/materiali/castello.mjs.
