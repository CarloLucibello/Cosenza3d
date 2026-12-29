# Edifici

## Dalle sagome alle case misurate

[EUBUCCO v0.2](https://docs.eubucco.com/latest/license/) fornisce le sagome di Cosenza e dei comuni vicini, spesso un intero isolato in un pezzo solo. Altezze, tetti e cortili vengono dal [LiDAR](rilievo.md). Nel centro e sul Corso lo scarto medio delle case generate è 0,88 m includendo i balconi. Con le vecchie altezze stimate era 6,76 m.

`scripts/buildings.py` lavora così, con le funzioni di `scripts/roofs.py`:

1. Per ogni sagoma cerca il tetto che spiega meglio le quote: piano, a una, due, tre o quattro falde.
2. Taglia l'isolato dove due tetti distinti spiegano i dati meglio di uno solo, per esempio lungo un gradino fra due case. Il criterio è quello di informazione bayesiano: un taglio in più deve guadagnarsi il posto.
3. Allinea le falde ai lati della casa, così gronde e colmi sono orizzontali.
4. Toglie le parti più basse di 2,2 m: sono cortili e giardini.
5. Dà la stessa facciata alle parti i cui tetti si toccano senza gradino.

**Sono misurati** volumi, altezze, pendenze e cortili. I colori dei tetti sono letti sull'ortofoto, quelli dei muri sulle foto dove la casa si riconosce. [Come](materiali.md#coperture-e-acque-dei-fiumi) **Restano verosimili** gli altri colori, il numero dei piani e la posizione delle finestre. I confini fra due case con lo stesso tetto non si possono vedere dall'alto.

Il LiDAR non mostra un edificio in 78 sagome. Una verifica sulle 30 più grandi con una vista aerea del 2025 ha trovato alberi, parcheggi, cortili e il monumento di Piazza XV Marzo. Lo script ne esclude 68. Conserva quelle sostituite da un modello e cinque edifici costruiti dopo i voli. In periferia vale il contrario: le sagome grandi che mancano sono quasi sempre edifici nuovi. Nella fascia intermedia le 96 più grandi sono state guardate una per una e 47 sono segnate con `new`. A ovest restano quelle sopra i 100 m² fuori da strade, campi e parcheggi.

| Correzione in `scripts/building_overrides.json` | Effetto |
|---|---|
| `exclude` | Lascia spazio al Duomo, al Castello e agli annessi. |
| `new` | Conserva un edificio costruito dopo il LiDAR. L'altezza va indicata in `h`, in metri. Con `flat` il tetto è piano. |
| `single` | Dà a tutte le parti della sagoma la stessa facciata. |
| `shift` | Solo a ovest: sposta la sagoma di `[x, z]` metri, dove il tetto del LiDAR sta altrove. |
| `ring` | Solo a ovest, a nord, a est e a Rende: sostituisce la sagoma con un contorno tracciato sul LiDAR o sull'ortofoto, in coordinate locali. |
| `add` | Solo a nord, a est e a Rende: aggiunge un edificio che EUBUCCO non ha, con il contorno in `ring`. Con `new` l'altezza è quella in `h`, altrimenti viene dal LiDAR. |

| Campo in `buildings.json` | Significato |
|---|---|
| `id` | ID EUBUCCO, con `:1`, `:2`… per le parti. In `replace` di un luogo l'ID senza suffisso vale per tutte. |
| `source` | `LiDAR`, oppure la provenienza della stima |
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

`context.json` contiene le altezze degli edifici intorno, semplificati con tolleranza 1 m. La scena mostra quelli con centro entro circa 3,2 km.

## Schede degli edifici

[`profili.py`](../scripts/profili.py) lavora insieme sui sei estratti della città. Le 18.246 parti corrispondono a 6.408 sagome in 673 sezioni di dieci comuni. L’ID senza suffisso conta una volta sola. Le suddivisioni del LiDAR e i confini fra i file non moltiplicano gli edifici da assegnare alle epoche. I modelli disegnati a mano continuano a sostituire le rispettive sagome nel gioco.

| Campo di `profile` | Come si ottiene |
|---|---|
| `section` | Codice numerico `SEZ2011`. [Lo script](../scripts/censimento.py) trasforma un punto interno alla parte più estesa nel sistema delle sezioni ISTAT e trova il poligono che lo contiene. |
| `use` | Tipo e sottotipo EUBUCCO, distinti in residenziale, commercio, industria, agricoltura, uso pubblico e altro. La fonte regionale o OpenStreetMap prevale sulle stime. |
| `era` | Numero da 8 a 16 che identifica la [classe di costruzione E8–E16](places/facciate-per-epoca.md) del censimento 2011. |
| `floors` | Piani fuori terra del corpo principale di ogni gruppo `look`, compreso il piano terra. |
| `wall`, `cover` | Tinte sRGB in esadecimale dell’intonaco e della copertura. Il muro è comune alle parti dello stesso prospetto salvo letture fotografiche specifiche. Ogni parte conserva il proprio tetto. |
| `sheet` | Indizio di lamiera, guaina o pavimentazione ricavato dal colore. Le terrazze piane sono sempre prive di coppi. |
| `origin` | Per ciascun campo, `misurato` indica una lettura diretta o un dato riportato dalla fonte, `dedotto` un calcolo da misure o conteggi, `stimato` una scelta orientativa. |

**Epoca.** Le [variabili ISTAT](https://www.istat.it/notizia/basi-territoriali-e-variabili-censuarie/) contano gli edifici residenziali di un’intera sezione. Una sagoma può comprendere più case e una sezione può uscire dall’area di gioco. Si ripartiscono i posti di ciascuna epoca in proporzione ai conteggi, arrotondando con i maggiori resti. Si riservano prima i posti per le correzioni, l’unico anno EUBUCCO e le sagome conservate benché assenti dal LiDAR, considerate successive al rilievo e assegnate a E16. Se i posti della classe non bastano, si ridistribuiscono quelli liberi.

L’assegnazione a costo minimo abbina i posti rimanenti alle case. Altezza, area, compattezza del contorno, tetto piano e posizione nel nucleo storico orientano la scelta. A parità di dati l’ordine degli ID rende il risultato ripetibile. L’epoca dei negozi, degli edifici pubblici e degli altri usi è stimata separatamente da quella più frequente nei dintorni. In mancanza di conteggi si usano zona e altezza.

Su 597 sezioni con sagome residenziali, 520 rispettano tutte le quote riproporzionate, 44 hanno più date vincolate dei posti disponibili in una classe e 33 non hanno conteggi utilizzabili. Delle 100 sezioni con esattamente lo stesso totale, 98 rispettano anche ogni conteggio originale. Fra tutte le sagome l’epoca è misurata per una, dedotta per 4.440 e stimata per 693. Il singolo abbinamento resta incerto.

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

## Coperture e facciate

Le [famiglie di facciate](places/facciate-per-epoca.md) dipendono da epoca, uso, piani e dimensione del corpo. La tavolozza varia per epoca. I colori disponibili dalle foto hanno precedenza. Le case tradizionali del centro e le botteghe di Corso Telesio mantengono le aperture e gli ornamenti propri. Le piccole variazioni riguardano soprattutto avvolgibili, tende e accessori.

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

Dopo le [altre zone](../AGENTS.md#dati-geografici), o dopo una correzione delle schede, esegui `uv run --script scripts/profili.py`. Il primo avvio scarica le basi territoriali 2011 della Calabria e le variabili censuarie in `.cache/istat/`, oltre alle tessere AGEA in `.cache/agea/`. Per provare l’assegnazione e il campionamento senza scaricare dati geografici esegui `uv run --script scripts/test_profili.py`.

Per le attribuzioni e i termini dei dati derivati vedi [l'avviso incluso nel gioco](../public/data/README.txt).
