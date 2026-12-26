# Cosenza in volo

Piano preliminare · 26 dicembre 2026 · 350 ore-agente stimate

## Obiettivo

Esplorare Cosenza pilotando un drone nel browser, da desktop e da telefono. La prima versione offre volo libero in una città senza persone né veicoli, con una sola ambientazione diurna. Si deve poter riconoscere la città dalla forma della valle, dai due fiumi, dai tetti e dai monumenti anche con le etichette disattivate.

**Prima decisione dopo 50 ore-agente.** Costruire e valutare un chilometro quadrato del centro storico. Le altre 300 ore servono per estendere la città, curare gli edifici riconoscibili e ottimizzare il gioco. La stima include integrazione, prove e correzioni. Un'ora di lavoro di cinque agenti in parallelo consuma cinque ore-agente.

La priorità visiva proposta è il volo tra 25 e 120 metri sopra il terreno. A bassa quota concentrare il dettaglio sui percorsi principali. La fedeltà fotografica di ogni facciata richiederebbe immagini e rilievi aggiuntivi.

I riferimenti di progetto sono [Tel Aviv, Alive](https://x.com/TamirSPIRITT/status/2135855471290351939) per i dettagli di quartiere, [Tayelet Racer](https://x.com/iowitz/status/2135744656457478651) per la riconoscibilità del percorso e [Jerusalem 3D](https://x.com/HodTzdaka/status/2136441059643146269) per il volo libero sopra una città collinare.

## Dove iniziare

Il primo volo parte dalla **confluenza del Crati e del Busento**, segue il centro storico verso il **Duomo**, sale al **Castello normanno-svevo** e si conclude con una virata panoramica verso la città moderna. Il terreno sale di circa 125 metri fra la confluenza e il Castello secondo il modello INGV. Questa traiettoria mette subito alla prova ponti, argini, edifici in pendenza, tetti e visuale a distanza.

Il riquadro di prova misura 1 km × 1 km. Per riprodurlo usare WGS 84 / UTM zona 33N (`EPSG:32633`), con angolo sud-ovest a (608050, 4349160) e nord-est a (609050, 4350160), in metri. Usare il centro del riquadro come origine locale del mondo 3D.

| Area esaminata | Sagome | Altezze stimate | Altezze da OpenStreetMap | Quota del terreno |
|---|---:|---:|---:|---:|
| Centro storico, 1 km² | 423 | 423 | 0 | 224–360 m |
| Piazza Bilotti, 1 km² | 561 | 507 | 54 | 211–284 m |

I conteggi derivano dal ritaglio di EUBUCCO v0.2 con almeno 0,02 m² di intersezione per sagoma. Per Piazza Bilotti il centro è (607960, 4351050) nello stesso sistema di coordinate. Il secondo riquadro servirà a verificare se i generatori funzionano anche con palazzi moderni e isolati regolari.

## Dati e attendibilità

- **Edifici.** Nel [file della Calabria di EUBUCCO v0.2](https://s3.eubucco.com/eubucco/v0.2/buildings/parquet/nuts_id=ITF6/ITF6.parquet), il filtro `city_id = 'IT078045'` restituisce 6.285 sagome comunali. Per 6.191 di queste, il 98,5%, `height_source` vale `estimated`. Le altre 94 altezze provengono da OpenStreetMap e possono anch'esse essere approssimative. Conservare la provenienza di ogni valore e correggere per primi gli edifici che dominano il panorama. [Schema](https://docs.eubucco.com/latest/data-format/schema/) · [Licenza ODbL](https://docs.eubucco.com/latest/license/)
- **Rilievo.** Partire da [TINITALY 1.1 di INGV](https://tinitaly.pi.ingv.it/Download_Area1_1.html), terreno a 10 m con licenza CC BY 4.0. Rifinire a parte argini, rampe e muri di sostegno. La griglia da sola non risolve questi dettagli.
- **Strade e acqua.** Estrarre da [OpenStreetMap](https://www.openstreetmap.org/copyright) strade, ponti, corsi d'acqua, piazze e verde. Verificare larghezze e quote nei punti di attraversamento. Evitare di duplicare le sagome già importate da EUBUCCO.
- **Fonti integrative.** Valutare il [DB geotopografico e il terreno a 5 m della Regione Calabria](https://geoportale.regione.calabria.it/dataset?page=1), risalenti al 2007–2008, e i [rilievi SMART-FLOOD](https://www.imasweb.it/progetto-smart-flood/) presso la confluenza. Disponibilità, copertura e diritti di riuso nel gioco restano da verificare. Il piano è realizzabile senza questi materiali.

Prima di distribuire i contenuti, registrare per ogni fonte versione, licenza, modifiche e attribuzioni. Verificare gli obblighi ODbL per le banche dati derivate e includere i crediti nel gioco.

## Tecnologia e produzione

| Fase | Strumenti gratuiti | Risultato |
|---|---|---|
| Preparazione geografica | QGIS, Python con uv, GDAL, DuckDB, Shapely | Dati allineati in metri, geometrie pulite e controlli ripetibili |
| Modellazione | Blender, Python con `bpy`, materiali CC0 di [Poly Haven](https://polyhaven.com/) | Edifici generati per tipologia, monumenti e materiali riutilizzabili |
| Esportazione | [glTF/GLB](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html), glTF Transform, Meshopt, KTX2 | Settori compressi e più livelli di dettaglio per ciascuno |
| Gioco | TypeScript, Vite, [Three.js con WebGL 2](https://threejs.org/docs/pages/WebGLRenderer.html) | Rendering, comandi, collisioni e caricamento progressivo |
| Distribuzione | File statici serviti via HTTP | Gioco eseguibile senza backend applicativo, chiavi API o servizi cartografici a consumo |

**Generare la città prima della pubblicazione.** Dividere il terreno in settori inizialmente da 250 m di lato. Conservare una versione leggera dell'intera valle e caricare i dettagli vicini al drone in base a distanza e direzione di volo. Riutilizzare la stessa geometria per oggetti ripetuti, come finestre e lampioni. Ridurre su mobile risoluzione, ombre e distanza dei dettagli. Valutare WebGPU solo se le misure ne dimostrano il vantaggio.

**Dare identità ai quartieri.** Nel centro storico privilegiare falde irregolari, coppi, intonaci, vicoli e scalinate. Intorno a Corso Mazzini privilegiare balconi, terrazze, portici e ritmi delle finestre. Salvare le correzioni specifiche per edificio in modo che una nuova generazione automatica le conservi.

**Pilotare il drone.** Su desktop prevedere WASD, mouse e due tasti per la quota. Su telefono usare due comandi tattili per traslazione, rotazione e salita o discesa. Prevedere frenata al rilascio, volo stazionario, inclinazione della visuale, collisioni semplificate e ritorno al punto di partenza.

## Budget e sequenza

| Attività | Prova iniziale | Estensione | Totale ore-agente |
|---|---:|---:|---:|
| Dati geografici e licenze | 8 | 17 | 25 |
| Motore e pilotaggio | 9 | 26 | 35 |
| Terreno, fiumi, strade e ponti | 9 | 36 | 45 |
| Generatori di edifici | 7 | 68 | 75 |
| Monumenti e luoghi caratteristici | 7 | 73 | 80 |
| Materiali, illuminazione e vegetazione | 4 | 41 | 45 |
| Integrazione, dispositivi mobili e test | 6 | 39 | 45 |
| **Totale** | **50** | **300** | **350** |

1. **Entro 50 ore** consegnare un volo completo sul riquadro storico. Usare modelli preliminari riconoscibili del Duomo e del Castello, un ponte rifinito e almeno un isolato rappresentativo. Provare subito i comandi su telefono.
2. **Entro 129 ore** completare la base geografica e il caricamento a settori. Collegare il centro storico a Corso Mazzini e Piazza Bilotti, con una rappresentazione semplificata del restante territorio comunale e dei rilievi circostanti.
3. **Entro 270 ore** estendere i generatori ai quartieri e rifinire i luoghi di riferimento. Dare precedenza a Castello, Duomo, Teatro Rendano, Ponte San Francesco di Paola e asse pedonale di Corso Mazzini. Confrontare le viste con fotografie di riferimento utilizzabili.
4. **Entro 350 ore** uniformare materiali, ombre e vegetazione, completare i test e produrre la versione statica con crediti, istruzioni e rapporto sulle prestazioni.

Un agente coordinatore cura scala, convenzioni, integrazione e revisione visiva. Gli agenti Luna possono lavorare in parallelo su singoli monumenti, tipologie edilizie e controlli geografici. Ogni incarico comprende una zona o un modello delimitato, fonti, limiti di peso e viste di confronto. Riunire i risultati a ogni fase e rifare lo stesso volo di prova.

## Come decidere dopo la prova

I valori seguenti sono obiettivi proposti. Misurarli prima di impegnare il resto del budget.

| Verifica | Criterio proposto |
|---|---|
| Riconoscibilità | Una persona che conosce Cosenza identifica confluenza, Duomo e Castello senza etichette. Confrontare le tre inquadrature con fotografie prese da angolazioni simili. |
| Geometria | Lungo il percorso non si vedono edifici sospesi, ponti interrati, fiumi in salita o aperture tra settori. |
| Volo | Il percorso è completabile con mouse e tastiera e con il solo touch. Il drone può fermarsi, girarsi e riprendere quota senza attraversare edifici. |
| Fluidità | Puntare a 60 FPS sul MacBook Pro M1 e 30 FPS su un iPhone con Safari e un Android di fascia media con Chrome. Registrare modello, browser, FPS mediani e 95° percentile del tempo per fotogramma sullo stesso volo di 90 secondi. |
| Caricamento | Puntare a un massimo di 15 MB trasferiti prima del primo volo controllabile. Verificare a cache vuota e ripetere il percorso per dieci minuti cercando blocchi e crescita continua della memoria. |

Se il panorama è poco fedele, investire prima nelle altezze e nei tetti lungo il percorso. Se il telefono fatica, ridurre il dettaglio a distanza e ripetere le misure. Se entrambe le criticità persistono, rivedere la superficie da rifinire prima di estendere il lavoro.

**Costi.** Gli strumenti proposti sono gratuiti. Le ore di calcolo degli agenti, l'eventuale hosting pubblico e il traffico di rete sono voci separate. Nessun servizio a pagamento è necessario per sviluppare e provare il gioco in locale.
