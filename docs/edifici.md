# Edifici

Il [registro degli edifici](ontologia.md) distingue l’edificio dalla sagoma di origine e dalle parti in cui viene tagliata. Spiega come seguirne l’identità quando cambia un tetto, una facciata o un modello.

Il [confronto con il Catasto](catasto/README.md) verifica le sagome in pianta nei due sensi. Include le differenze per via e particella, i casi riletti sull'ortofoto e le istruzioni per esplorarli sulla mappa locale.

## Dalle sagome alle case misurate

[EUBUCCO v0.2](https://docs.eubucco.com/latest/license/) fornisce le sagome di Cosenza e dei comuni vicini, spesso un intero isolato in un pezzo solo. Dove il [LiDAR](rilievo.md) vede gli edifici, ne ricaviamo altezze, tetti e cortili. Nel centro e sul Corso lo scarto medio assoluto delle case generate con tetto misurato è 0,76 m includendo i balconi.

[`scripts/buildings.py`](../scripts/buildings.py) combina i dati di Cosenza con la [libreria per i tetti](../tools/README.md#dalle-quote-alle-falde).

1. Per ogni sagoma cerca il tetto che spiega meglio le quote: piano, a una, due, tre o quattro falde.
2. Taglia l'isolato dove due tetti distinti spiegano i dati meglio di uno solo, per esempio lungo un gradino fra due case. Il criterio è quello di informazione bayesiano: un taglio in più deve guadagnarsi il posto.
3. Allinea le falde ai lati della casa, così gronde e colmi sono orizzontali.
4. Toglie le parti più basse di 2,2 m: sono cortili e giardini.
5. Dà la stessa facciata alle parti i cui tetti si toccano senza gradino.

I [volumi](#volumi-a-confronto) sono stime ricavate dalle quote del tetto e del terreno. I colori dei tetti sono letti sull'ortofoto, quelli dei muri sulle foto dove la casa si riconosce. [Come](materiali.md#coperture-e-acque-dei-fiumi) **Restano verosimili** gli altri colori, il numero dei piani e la posizione delle finestre. I confini fra due case con lo stesso tetto non si possono vedere dall'alto.

Il LiDAR non mostra un edificio in 78 sagome. Una verifica sulle 30 più grandi con una vista aerea del 2025 ha trovato alberi, parcheggi, cortili e il monumento di Piazza XV Marzo. Lo script ne esclude 68. Conserva quelle sostituite da un modello e cinque edifici costruiti dopo i voli. In periferia vale il contrario: le sagome grandi che mancano sono quasi sempre edifici nuovi. Nella fascia intermedia le 96 più grandi sono state guardate una per una e 47 sono segnate con `new`. A ovest restano quelle sopra i 100 m² fuori da strade, campi e parcheggi.

| Correzione in `scripts/building_overrides.json` | Effetto |
|---|---|
| `exclude` | Toglie una sagoma sostituita da un modello o da un contorno più recente. |
| `new` | Conserva un edificio assente nel rilievo. L’altezza `h` è in metri. Per un tetto senza falde misurate, `flat: true` indica una terrazza e `flat: false` un padiglione. |
| `single` | Dà a tutte le parti della sagoma la stessa facciata. |
| `cuts` | Linee di separazione tra corpi a quote diverse, in metri locali `[x, z]`. Ogni linea attraversa la sagoma o chiude un anello. Lo script misura i tetti di ciascuna parte separatamente e rifiuta tagli senza effetto o con frammenti sotto i 3 m². |
| `vuoti` | Contorni `[x, z]` demoliti dopo il rilievo, da togliere alla sagoma. Servono una foto o un’ortofoto più recente del LiDAR. |
| `shift` | Solo a ovest: sposta la sagoma di `[x, z]` metri, dove il tetto del LiDAR sta altrove. |
| `ring` | Solo a ovest, a nord, a est e a Rende: sostituisce la sagoma con un contorno tracciato sul LiDAR o sull'ortofoto, in coordinate locali. |
| `add` | Aggiunge in uno dei sei estratti il contorno `ring` assente da EUBUCCO. Con `new` usa l’altezza `h` e la relativa `source`, preservando il contorno intero anche se il LiDAR vede un edificio precedente. Altrimenti misura il tetto sul LiDAR. |

| Campo in `buildings.json` | Significato |
|---|---|
| `id` | ID EUBUCCO o chiave dell’aggiunta, con `:1`, `:2`… per le parti. In `replace` di un luogo l’ID senza suffisso vale per tutte. In `osm-123`, 123 è il numero della way OpenStreetMap. |
| `source` | Fonte dell’altezza, per esempio `LiDAR`, una misura di progetto o una stima visiva |
| `h` | Altezza del colmo sul terreno medio, in metri |
| `roof` | Falde `[a, b, c]`: quota assoluta `a·x + b·z + c`, con x e z dal primo vertice di `ring`. Il tetto è la più bassa. |
| `look` | Parti con lo stesso numero hanno la stessa facciata |
| `party` | Indici dei lati a contatto con un altro edificio |
| `over` | Per ogni lato in `party`, la quota più bassa del tetto vicino. Se il muro la supera di oltre 4 m ha finestre. |
| `modern` | Isolato a nord del Busento |
| `cover` | Prima lettura del colore del tetto da `colori.py`, se disponibile |
| `sheet` | Tetto a falde senza coppi: lamiera o guaina |
| `wall` | Colore del muro letto in una foto |
| `profile` | Scheda dell’edificio usata per l’aspetto, comprese le tinte definitive |

`scripts/ovest.py`, `scripts/collegamento.py`, `scripts/nord.py`, `scripts/est.py` e `scripts/rende.py` usano le stesse funzioni per la zona ovest, per la fascia intermedia, per la [zona nord](places/zona-nord.md), per la [zona est](places/zona-est.md) e per [Rende](places/zona-rende.md). A ovest, se nessun taglio singolo migliora il tetto, lo script prova due tagli paralleli insieme: servono per un corpo basso fra due torri.

`context.json` contiene le altezze degli edifici intorno, semplificati con tolleranza 1 m. Serve agli script che disegnano il suolo e le strade. Le case che si vedono oltre i riquadri della città sono in `dintorni.bin`. [Oltre il limite](dintorni.md#case)

## Schede degli edifici

[`profili.py`](../scripts/profili.py) lavora insieme sui sei estratti della città. Le 18.344 parti corrispondono a 6.464 sagome in 673 sezioni di dieci comuni. L’ID senza suffisso conta una volta sola. Le suddivisioni del LiDAR e i confini fra i file non moltiplicano gli edifici da assegnare alle epoche. I modelli disegnati a mano continuano a sostituire le rispettive sagome nel gioco.

Con `--estensioni` lo stesso procedimento tratta insieme gli [otto fogli successivi](places/realismo-estensioni.md). Aggiunge 10.433 schede e conserva le 200 dei Cubi UniCal. Per mantenere le assegnazioni della città già costruita, i due gruppi ripartiscono le epoche separatamente anche quando una sezione censuaria attraversa il confine.

| Campo di `profile` | Come si ottiene |
|---|---|
| `section` | Codice numerico `SEZ2011`. [Lo script](../scripts/censimento.py) trasforma un punto interno alla parte più estesa nel sistema delle sezioni ISTAT e trova il poligono che lo contiene. |
| `use` | Tipo e sottotipo EUBUCCO, distinti in residenziale, commercio, industria, agricoltura, uso pubblico e altro. La fonte regionale o OpenStreetMap prevale sulle stime. |
| `era` | Numero da 8 a 16 che identifica la [classe di costruzione E8–E16](places/facciate-per-epoca.md) del censimento 2011. |
| `floors` | Piani fuori terra del corpo principale di ogni gruppo `look`, compreso il piano terra. |
| `wall`, `cover` | Tinte sRGB in esadecimale dell’intonaco e della copertura. Il muro è comune alle parti dello stesso prospetto salvo letture fotografiche specifiche. Ogni parte conserva il proprio tetto. |
| `zone` | Nelle estensioni indica quale campione di facciate usare per colore e aperture. È una scelta per analogia con l’epoca e la zona. |
| `hold` | Conserva tinte e dettagli precedenti in Piazza Loreto e via Misasi e quelli specifici del campus per i Cubi (`campus`). |
| `sheet` | Indizio di lamiera, guaina o pavimentazione ricavato dal colore. Le terrazze piane sono sempre prive di coppi. |
| `origin` | Per ciascun campo, `misurato` indica una lettura diretta o un dato riportato dalla fonte, `dedotto` un calcolo da misure o conteggi, `stimato` una scelta orientativa. |

**Epoca.** Le [variabili ISTAT](https://www.istat.it/notizia/basi-territoriali-e-variabili-censuarie/) contano gli edifici residenziali di un’intera sezione. Una sagoma può comprendere più case e una sezione può uscire dall’area di gioco. Si ripartiscono i posti di ciascuna epoca in proporzione ai conteggi, arrotondando con i maggiori resti. Si riservano prima i posti per le correzioni, l’unico anno EUBUCCO e le sagome conservate benché assenti dal LiDAR, considerate successive al rilievo e assegnate a E16. Se i posti della classe non bastano, si ridistribuiscono quelli liberi.

L’assegnazione a costo minimo abbina i posti rimanenti alle case. Altezza, area, compattezza del contorno, tetto piano e posizione nel nucleo storico orientano la scelta. A parità di dati l’ordine degli ID rende il risultato ripetibile. L’epoca dei negozi, degli edifici pubblici e degli altri usi è stimata separatamente da quella più frequente nei dintorni. In mancanza di conteggi si usano zona e altezza.

Nella verifica iniziale, su 597 sezioni con sagome residenziali, 520 rispettavano tutte le quote riproporzionate, 44 avevano più date vincolate dei posti disponibili in una classe e 33 mancavano di conteggi utilizzabili. Delle 100 sezioni con esattamente lo stesso totale, 98 rispettavano anche ogni conteggio originale. Fra le sagome attuali l’epoca è misurata per una, dedotta per 5.581 e stimata per 882. Il singolo abbinamento resta incerto.

**Piani.** Dall’altezza del colmo si sottrae il dislivello fino alla gronda di ogni parete, pesando i lati per lunghezza. Un numero di piani OSM è accettato se compatibile con il rilievo del corpo in esame, fra 2,3 e 5,2 m per piano. Altrimenti si riservano 20 cm in alto e si considerano 3,30 m per piano fino al 1945, 3,15 m fino al 1970, 3,05 m in seguito e 3,50 m per gli altri usi. Le classi E17–E20 aiutano a scegliere fra due numeri vicini.

Per confrontare le classi si considera solo il corpo più esteso di ciascuna sagoma residenziale nelle sezioni con dati. Il modello stima più edifici bassi del censimento. Le due fonti suddividono gli isolati in modo diverso e l’uso di alcune sagome è stimato. Imporre i conteggi dei piani potrebbe comprimere due file di finestre in un muro di tre metri.

| Piani | 1 | 2 | 3 | 4 o più |
|---|---:|---:|---:|---:|
| ISTAT riproporzionato, arrotondato | 391 | 1.460 | 1.120 | 1.408 |
| Schede | 1.092 | 1.105 | 757 | 1.425 |

**Correzioni.** In [`profili_correzioni.json`](../scripts/profili_correzioni.json) usa l’ID senza suffisso, una `note` con il riferimento e i campi da correggere fra `era`, `use`, `floors`, `wall`, `cover` e `sheet`. Ogni correzione vale per tutte le parti e ha origine `stimato` salvo indicazione esplicita in `origin`. Per esempio `nord-capannone` ha un unico vano alto 8 m. Le correzioni di uso ed epoca precedono il calcolo delle quote.

## Confronti puntuali con le ortofoto

L’ortofoto Vantor del 10 ottobre 2025, confrontata con le sagome EUBUCCO e i rilievi del Politecnico di Milano, mostra le piazze di Santa Lucia e San Tommaso già sostanzialmente libere dopo i crolli. La sovrapposizione degli edifici del gioco con le due piazze tracciate in OpenStreetMap misura circa 3,8 m² a Santa Lucia e 21,6 m² a San Tommaso. I bordi richiedono un allineamento più preciso prima di poter correggere una sagoma. [Piazza Santa Lucia](https://www.openstreetmap.org/way/330204633) · [Piazza San Tommaso](https://www.openstreetmap.org/way/330204795) · [Rilievo del Politecnico di Milano](<https://craft.dastu.polimi.it/rails/active_storage/blobs/redirect/eyJfcmFpbHMiOnsiZGF0YSI6ODgwLCJwdXIiOiJibG9iX2lkIn19--4d21ff17de1f0398a1c558ebc7517c60e7ffd702/2025.09.19_report%20laboratorio%20ricerca%20azione.pdf?locale=it#page=40>)

La sagoma `c540924c0aab4932-0` dell’ex Hotel Jolly ha un’altezza di 25,1 m nel modello derivato dal LiDAR. La foto del 31 luglio 2025 documenta le demolizioni dei piani superiori, del solaio e della parete verso Piazza dei Valdesi. Il gioco riproduce le tre pareti conservate, con l’apertura sul lato occidentale e le collisioni sui tratti visibili. I muri seguono la sagoma e hanno un’altezza stimata di 4,2 m. Il Comune ha indicato il 24 agosto 2026 come data di ripresa dei lavori e la primavera 2027 come termine previsto. L’articolo del settembre 2026 mostra una tavola di progetto. Per verificare la configurazione successiva a quella fotografata nel luglio 2025 serve una nuova ripresa del cantiere. [Foto del 31 luglio 2025](https://ildispaccio.it/calabria/cosenza/2025/08/02/cosenza-sindacati-lavori-ancora-in-corso-al-museo-alarico/) · [Ripresa dei lavori](https://www.cosenzachannel.it/societa/ex-hotel-jolly-cosenza-lavori-mac-2027-f40m0zo4)

### Volumi a confronto

Su 4.878 sagome generiche interamente nell’area esplorabile, 4.631 hanno tetti ricavati dal LiDAR. Per queste la mediana dello scarto assoluto di volume è il 5,2% e il 90° percentile è il 12,3%. Restano 155 sagome oltre il 20%, di cui 112 sotto i 100 m². La verifica esclude i luoghi modellati a mano, gli edifici sul confine e lo sfondo.

Per i tredici casi seguenti le linee di taglio sono stimate in pianta con l’aiuto delle ortofoto AGEA 2024 e delle [viste del 2025](riferimenti/confronti/issue-61.json). Le quote vengono dal rilievo. Lo scarto è positivo dove il gioco supera il volume ricavato dal LiDAR. Prima e dopo usiamo la stessa superficie, compresi gli spazi liberati. L’ultima colonna misura lo scarto medio assoluto di quota all’interno, esclusa una cella di bordo.

| Via di riferimento | ID della sagoma | Prima | Dopo | Quota prima → dopo |
|---|---|---:|---:|---:|
| Reggio Calabria | `86a5ee0e243f4095-0` | +36,64% | +0,33% | 6,22 → 1,72 m |
| Lungo Busento Tripoli | `8b8ed61c53e04f19-0` | +25,64% | +4,14% | 2,42 → 0,89 m |
| Triglio | `0dc89512dfa54ba9-0` | +28,14% | −0,61% | 2,85 → 0,51 m |
| Lupia, est | `3b7f381ba4af471b-0` | +80,07% | −2,96% | 7,95 → 2,33 m |
| Lupia, ovest | `6feb64cf9b3b4038-0` | −27,16% | −4,45% | 4,06 → 1,35 m |
| Fratelli Sprovieri | `67ebe9857924496a-0` | +35,03% | +3,58% | 5,89 → 2,04 m |
| Traversa Antonio Bandiera | `3c3759faaa6949c2-0` | +22,25% | +10,15% | 3,15 → 1,71 m |
| Traversa Luigi Pellegrini | `bd52c9b622ef4ab6-0` | +22,42% | −1,60% | 5,72 → 2,49 m |
| Monte Santo | `8b9a3345c8664b4f-0` | +15,93% | +3,89% | 2,86 → 1,02 m |
| Cadore | `ea82d863a5394b5a-0` | +14,28% | +9,77% | 1,85 → 1,09 m |
| Antonio Scopelliti | `1f99d3184fa648f7-0` | +4,91% | +4,22% | 3,90 → 2,96 m |
| Traversa Antonio Bandiera, ovest | `efc04131180349a7-0` | +13,62% | +10,61% | 2,58 → 2,05 m |
| Corso d’Italia | `557a3f5475b54879-0` | +20,10% | +17,72% | 1,88 → 1,67 m |

Per i tredici isolati la somma degli scarti assoluti passa da 67.639 a 20.293 m³. I cinque isolati da via Monte Santo a corso d’Italia contribuiscono per 22.130 m³ prima e 15.811 m³ dopo. Il conteggio sull’intera città cambia anche perché sono entrati nuovi edifici e sono uscite sagome superate.

In via Monte Santo si apre il cortile fino a terra. In via Cadore resta un corpo di circa 3,3 m e in corso d’Italia una corte alta circa 7,4 m sul suolo del gioco. In quest’ultimo punto il terreno del rilievo è già alla quota del basamento. In via Scopelliti e nella traversa di via Bandiera i raccordi fra le ali scendono rispettivamente a circa 4,7 e 4 m.

Il palazzo a sud della casa a L di via Fratelli Sprovieri è un’aggiunta separata. Il settore G3 del 2025 ne conferma la presenza. Il contorno e l’altezza di 35 m provengono da [OpenStreetMap](https://www.openstreetmap.org/way/1040642403). Manca una misura LiDAR dell’altezza, perciò la tabella lo esclude.

Il [confronto con il rilievo](rilievo.md#controllare-il-gioco-con-il-rilievo) verifica la ricostruzione dalla stessa fonte che la genera. Ai bordi il laser può mescolare suolo e tetto. I vuoti sotto i portici e i lavori successivi ai voli del 2009–2014 richiedono altre verifiche. Dopo la build si possono rivedere le inquadrature dall’alto con questi comandi.

```sh
npm run confronti -- tetti-reggio tetti-tripoli tetti-triglio tetti-lupia-est tetti-lupia-ovest tetti-sprovieri tetti-bandiera tetti-pellegrini
npm run confronti -- tetti-monte-santo tetti-cadore tetti-scopelliti tetti-bandiera-ovest tetti-italia
```

### Sagome mancanti o parziali

L’estratto Overpass del 30 dicembre 2026 contiene 4.041 contorni validi di tipo `way` con `building`, di almeno 55 m² e interamente nell’area esplorabile. Sui punti di una griglia da 1 m interni a ciascun contorno abbiamo contato quelli con un volume del gioco alto più di 2 m. Il calcolo include i modelli dei luoghi e usa per le case le falde o, in loro assenza, l’altezza indicata. Una tribuna bassa o una sagoma spostata possono dare percentuali basse anche dopo la correzione.

Il [registro delle 67 verifiche](volumi-aggiunti.csv) riporta i casi con copertura iniziale fino al 15%, la via più vicina, il settore dell’[atlante](riferimenti/atlante/README.md), il maggiore valore di `h` fra le parti e la copertura prima e dopo. Per ritrovare il contorno nelle [correzioni](../scripts/building_overrides.json) anteponi `osm-` al numero della way. I dati cartografici provengono da [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.

Il controllo ripetuto sulle 4.041 sagome lascia sotto soglia due casi. All’[acquedotto del Merone](https://www.cosenzapost.it/giornata-fai-a-cosenza-dippolito-plaude-ai-volontari-del-gruppo/) il serbatoio è interrato e le torri sono già presenti. In [piazza Bilotti](../src/places/piazza-bilotti.place.ts) il contorno attraversa la sistemazione della piazza già modellata. Estrudere i due perimetri chiuderebbe spazi liberi.

Alle altre 65 sagome si aggiunge `palermo-ovest`, il capannone a T in via Fedele Palermo ricostruito dal LiDAR e dalla foto G4. Undici contorni sostituiscono frammenti precedenti. Dei 66 nuovi ID, 15 sono in `buildings.json`, 26 in `collegamento.json`, 6 in `ovest.json`, 12 in `nord.json` e 7 in `rende.json`.

- **48 edifici generici.** I contorni seguono le foto e il rilievo dove disponibile. Il palazzo di via Aldo Moro si sposta di 2,2 m verso ovest rispetto a OpenStreetMap, la casa a gomito in via Popilia di 4 m verso nord e 1 m verso est. In via Loizzo e via Panebianco il tetto misurato copre solo parte del contorno. In corso Vittorio Emanuele II il tetto rosso sotto gli alberi è visibile sull’[ortofoto AGEA 2024](https://geoportale.agea.gov.it/) e nelle [immagini storiche](https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/36557/18/99914/142908). La quota sul pendio è stimata.
- **18 strutture modellate a mano.** Il Planetario ha due ali e una rampa centrale. Le coperture dei due supermercati di via Popilia seguono le foto. Sei pensiline lasciano libero il passaggio fra i pilastri. Quattro tribune hanno gradoni. Cinque cantieri mostrano pilastri e solai con numero di livelli stimato. Le foto di ottobre 2025 possono precedere altri lavori.

Il LiDAR dà le altezze di 14 aggiunte. Per dieci con falde misurabili lo scarto assoluto di volume è tra 0,87% e 13,37%. Le altre quattro sono due pensiline e due tribune. L’altezza del [Planetario](https://monestiroli.it/071-2/) è di 19,95 m secondo il progetto. Per le restanti 51 aggiunte l’altezza è stimata.

## Coperture e facciate

Le [famiglie di facciate](places/facciate-per-epoca.md) dipendono da epoca, uso, piani e dimensione del corpo. Le tinte sono quelle [contate sulle foto](prospetti.md#tinte-contate-sulle-foto) per zona ed epoca. I colori letti sul singolo palazzo hanno precedenza. Le case tradizionali del centro e le botteghe di Corso Telesio mantengono le aperture e gli ornamenti propri. Le piccole variazioni riguardano soprattutto avvolgibili, tende e accessori.

`src/roofs.ts` descrive ogni tetto come il minimo di pochi piani inclinati: due per la capanna, quattro per il padiglione, uno per la falda unica. Se una casa non ha `roof`, le falde sono inventate con pendenze fra 15 e 20 gradi. L'impronta viene triangolata, cortili compresi, e tagliata lungo colmi e displuvi. I muri salgono fino alla falda, quindi anche i timpani sono chiusi. Le gronde sporgono 42 cm sui lati liberi.

Le file di finestre si allineano alla gronda e proseguono intorno alla casa, anche se la strada è in pendenza. I balconi compaiono solo davanti alle finestre alte. Alcuni hanno tende da sole. I coppi seguono la pendenza della falda. I colmi in rilievo seguono le intersezioni fra le falde e i lucernari stanno dentro un triangolo del tetto. Le variazioni di colore dei coppi e degli intonaci si calcolano in coordinate del mondo per attenuare la ripetizione delle [texture fotografiche](materiali.md).

Pendenze e densità derivano dal confronto con le foto del centro storico su Wikimedia Commons, fra cui [Cosenza Vecchia](https://commons.wikimedia.org/wiki/File:Cosenza_Vecchia_-_panoramio.jpg) e [Cosenza20231](https://commons.wikimedia.org/wiki/File:Cosenza20231.jpg). Le foto non sono usate come texture.

Ogni settore da 250 m raggruppa facciate, tetti, terrazze e dettagli usando materiali condivisi. I dettagli oltre 680 m (420 su telefono) non vengono disegnati, ma restano nelle ombre. `buildingTop` stima per eccesso la quota di colmo e comignoli per le collisioni. `npm run check:world` controlla la superficie dei tetti in proiezione orizzontale, i cortili e il margine del percorso, e stampa il numero di triangoli.

## Rigenerazione

Prepara prima [il LiDAR e il terreno](rilievo.md). Il file regionale resta nella cache locale.

```sh
mkdir -p .cache/edifici
curl -fL 'https://s3.eubucco.com/eubucco/v0.2/buildings/parquet/nuts_id=ITF6/ITF6.parquet' \
  -o .cache/edifici/ITF6.parquet
uv run scripts/buildings.py
uv run scripts/colori.py
```

Dopo le [altre zone](../AGENTS.md#dati-geografici), o dopo una correzione delle schede, esegui `uv run --script scripts/profili.py`. Per riassegnare soltanto le tinte dei muri basta `uv run --script scripts/colori_generati.py`, che non richiede altri dati; con `--letture` applica solo i colori letti dalle foto in `scripts/colori_muri.json`. Il primo avvio scarica le basi territoriali 2011 della Calabria e le variabili censuarie in `.cache/istat/`, oltre alle tessere AGEA in `.cache/agea/`. Per provare l’assegnazione e il campionamento senza scaricare dati geografici esegui `uv run --script scripts/test_profili.py`.

Per gli otto fogli aggiungi `--estensioni` sia a `profili.py` sia a `colori_generati.py` quando lo esegui separatamente. Per le attribuzioni e i termini dei dati derivati vedi [l'avviso incluso nel gioco](../public/data/README.txt).
