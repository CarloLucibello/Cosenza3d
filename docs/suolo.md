# Suolo

Ogni quadrato di 2 m attorno a chi gioca ha una classe che dà al terreno colore, grana e rilievo. Ai lati delle strade, i marciapiedi modellati e le classi del suolo determinano come la carreggiata si raccorda ai piazzali e alle banchine.

## Le classi

Il file `public/data/suolo.webp` (990 kB, senza perdita) ha un byte per quadrato di 2 m su `classTile`, righe da nord a sud. Le estensioni hanno ciascuna un foglio `suolo-<id>.webp` nello stesso formato. Si leggono con `groundReader` di `src/classi.ts`, e in Node con `readClasses()` di `scripts/suolo-leggi.mjs`.

| Bit | Contenuto |
|---|---|
| 0–2 | classe: `ignoto` (centro del quadrato dentro una casa), `asfalto`, `lastre`, `cemento`, `ghiaia`, `terra`, `erba`, `incolto` |
| 3–6 | distanza con segno dal muro più vicino, `wallDistance()`: dentro a passi di 40 cm, fuori a passi di 25 cm fino a 75 cm. I codici da 9 a 12 indicano le stesse distanze da 5 a 8 nel sottobosco |
| 7 | grande campo sportivo (oltre 400 m², da OpenStreetMap): tiene il verde saturo del foglio |

Fonti, nell'ordine in cui pesano: strade, marciapiedi, fiumi e case del gioco; ortofoto AGEA 2024 (0,46 m/px) letta per colore e texture su pixel di 1 m, con le stesse correzioni dell'alone di `scripts/colori.py`; aree di OpenStreetMap (parcheggi, campi, piazze, parchi, cantieri, ferrovia) da `.cache/osm`. Il colore dell'ortofoto si confronta con 32 prototipi trovati con k-means e battezzati a occhio su ritagli di tutta l'area. Sotto alberi e ombre vale la classe del terreno più vicino, entro 14 m; il resto è terra all'aperto e cemento fra le case. Fra le case l'erba secca diventa cemento, e l'asfalto lontano dalle strade o troppo scuro (ombra) viene riletto dai vicini. Asfalto, lastre e cemento non stanno su più di 18° (pendenza su 6 m del terreno del gioco, letto con `scripts/suolo.mjs`): sulla scarpata vale la classe del terreno vegetale o nudo più vicino entro 20 m, altrimenti «incolto». Sopra i 40°, a meno di 6 m da una strada o da una casa, è un muro di sostegno: resta cemento, con le strisce dell'acqua che scola. Le strade disegnate non cambiano. Su 1,46 milioni di quadrati oltre 18°, la quota pavimentata passa dal 7,3 % al 2,1 % (resta sotto le strade e sui muri); 120 mila quadrati (48 ha, 1,7 % dell'area) cambiano classe. Le isole sotto 80 m² spariscono.

Per rigenerarlo: `uv run --script scripts/suolo-classi.py` (un minuto, scarica da AGEA i tasselli mancanti in `.cache/agea`, 25 MB per tutta l'area). Con `--debug` lascia in `.cache/suolo/` le classi senza i bit alti. Le mappe di dettaglio si rifanno con `uv run --script scripts/suolo-dettagli.py`.

## I riquadri delle estensioni

Per gli otto riquadri ci sono due letture della stessa ortofoto AGEA 2024. Quella a 1 m serve al colore di campi, sterrati e vegetazione. Quella a 2 m distingue i materiali, la distanza dalle case e il sottobosco. I due fogli seguono il rettangolo del terreno, compreso il margine esterno all’area di volo. Le otto griglie di classi contengono 12.022.725 celle, comprese le sovrapposizioni, e occupano in tutto 1,13 MB su disco.

Il colore parte dalla tinta del materiale. Nei campi varia con la differenza di verde tra due intorni di 1,4 e 9 m. Sotto le chiome il verde è più scuro. Il disegno conserva gli appezzamenti senza imprimere i tetti, le auto o le ombre del giorno dello scatto. La griglia dei materiali usa le impronte delle case a 50 cm, le strade e i corsi d’acqua del gioco, le aree di OpenStreetMap e la pendenza del terreno. Il filtro di maggioranza è di 5 m e rimuove le isole sotto i 20 m². Fra una facciata e la carreggiata si stima un accesso minerale nei primi 8 m, fino a 11 m nelle zone dense e pianeggianti. Dove lo spazio arriva a 13 m resta una fascia sotto i 4 m al piede del muro. Le soglie sono stime. Sono esclusi il verde e i campi sportivi dichiarati in mappa e i binari.

Ai bordi valgono le precedenze delle mesh. I quattro fogli di `classTile` coprono quelli aggiunti, fra questi prevale l’ultimo in [estensioni.json](../src/estensioni.json). Nella sovrapposizione si riprendono le classi originali e nei 24 m successivi si attenua la differenza fra le tinte. Sulla scarpata il margine della strada arretra in base alle quote sui due lati, senza cambiare l’asse o le collisioni. Ogni 4 m al massimo si misura il dislivello trasversale su 1 m, pesando anche due sezioni vicine. Tra il 24% e il 52% di pendenza il ciglio arretra gradualmente, fino al 70% della semilarghezza. I due arretramenti, in decimetri, occupano i bit 4–9 e 10–15 del campione del margine. Lo shader li interpola lungo la strada e attenua la striscia di vernice sul lato della scarpata.

In volo la griglia del riquadro usa lo stesso campionatore della griglia centrale. Il worker la legge una volta per il materiale e per i ciuffi. Il telefono carica colore e classi a 480 m dal bordo e li libera a 760 m, il computer a 850 e 1.700 m. Prima dell’arrivo e dopo lo scaricamento resta il terreno della valle. Su telefono i fogli opachi KTX2 usano ETC2 o, dove manchi e sia disponibile S3TC sRGB, BC1. Entrambi occupano 4 bit per pixel.

Dopo aver generato terreno, edifici, strade e chiome dei riquadri, usa gli estratti OpenStreetMap in `.cache/osm/<id>.json` e i tasselli AGEA in `.cache/agea`. Per rifare tutti gli otto fogli e le versioni per telefono esegui

```sh
uv run --script scripts/suolo-classi.py --estensioni
uv run --script scripts/ortofoto-telefono.py portapiana casali-est quattromiglia-unical castrolibero rende-borgo diodato santippolito-partenope donnici
```

Il primo comando accetta anche una lista di ID dopo `--estensioni`. Per aggiornare solo le chiome aggiungi `--sottobosco` al primo comando e salta il secondo. Con `--debug` controlla il ritaglio dell’ortofoto e le pendenze in `.cache/suolo`. I [test dei riquadri](../tests/suolo-estensioni.test.mjs) verificano l’ordine di lettura, le superfici sotto le case e gli assi stradali, e la continuità del ciglio su due tratti.

## Il materiale

Sui fogli vicini `src/suolo.ts` interpola i colori dei quattro quadrati adiacenti del raster a 8 bit. Se hanno tutti la stessa classe, calcola il materiale una volta sola. Da vicino la grana e il rumore rendono irregolari i confini. Lo spostamento dei pesi di interpolazione si annulla ai bordi della cella e si attenua fra 12 e 100 m dalla camera. In volo si conservano le quattro letture anche oltre i 450 m, così il passaggio a un solo quadrato non disegna scalini sulle colline.

- Il colore parte dall’albedo lineare della classe, con chiazze larghe qualche metro. Il foglio regola la luminosità rispetto alla media della classe. Il suo colore torna gradualmente dallo 0 al 20 % fra 40 e 170 m, fino al 55 % a 600 m.
- Nei passaggi aperti entro sagome di edifici la classe `ignoto` riceve un fondo minerale neutro. È una stima per coprire il colore del tetto, verificata a vista all’[ingresso del cimitero](riferimenti/cimitero.json) con `cimitero-ingresso-2026` del 3 aprile 2026.
- `suolo-dettaglio.webp` contiene quattro mappe grigie CC0 da 512 px (prato, erba secca e terra, ghiaia, asfalto e cemento). Fino a 4 m prevale la grana fine, ripetuta ogni 1,8 m, per distinguere fili e sassolini. Sul computer le altre due scale (circa 6,5 e 19 m) riprendono peso fino a 15 m e le derivate dello schermo danno il rilievo. Il telefono usa solo la prima lettura.
- `src/erba.ts` varia altezza, larghezza e colore dei ciuffi già presenti. I ciuffi più secchi e bassi si raccolgono in chiazze.
- Lastre: giunti ogni 50 cm, per quadrato un tono.
- Dove un muro tocca il suolo: fascia di terra e erbacce nei primi 12–60 cm, da `wallDistance`.
- I campi sportivi segnati nel bit 7 tengono il colore del foglio.
- Le strade appiattiscono la normale: i triangoli di 5 m del terreno non fanno più gradini nella luce.

### Il sottobosco

I dischi delle chiome in `alberi.bin` vengono riportati su una griglia da 1 m. Dove coprono almeno il 46% dei 25 × 25 m attorno a un punto, terra, erba e incolto prendono il materiale del sottobosco. La soglia è stimata. Il raster indica 261 ettari di suolo sotto chiome fitte. [Dati degli alberi](alberi.md)

Lettiera bruna, chiazze verdi e gruppi radi di rosette da 10–22 cm e steli da 16–34 cm riusano la grana del suolo e l’atlante dei ciuffi. Il materiale sfuma ai margini e fra 12 e 38 m dalla camera. Il colore e le altezze sono stime.

La foto di viale Magna Grecia pubblicata l’8 ottobre 2024 distingue la fascia sotto gli alberi dal prato dello spartitraffico. La veduta del cimitero del 1º maggio 2022 mostra da lontano lo stacco fra chiome continue e terreno aperto. [Viale Magna Grecia](riferimenti/strade.json) · [Cimitero](riferimenti/cimitero.json)

Dopo una modifica a posizione o dimensioni delle chiome, `uv run --script scripts/suolo-classi.py --sottobosco` aggiorna la copertura sul raster già presente.

Sul pendio del centro storico la prima revisione ha preferito il terreno bruno vicino ai tronchi e ha segnalato una chiazza troppo netta vista in volo. Nella versione finale la vista in volo al Castello coincide con la base. Nelle 24 pose fotografiche del [metro](strati/README.md), 21 catture coincidono pixel per pixel. La differenza più estesa riguarda lo 0,45% dei pixel al civico 140 di via degli Stadi, oltre 6 livelli su 255 di scarto medio sui tre canali. [Pendio a piedi](volo/sottobosco/pendio.jpg) · [Telefono emulato](volo/sottobosco/telefono.jpg)

### Il margine della carreggiata

In fase di build [`src/roadSurface.ts`](../src/roadSurface.ts) campiona entrambi i lati della strada ogni 4 m al massimo. Cerca il marciapiede modellato vicino al bordo. Per gli altri margini, tre letture della classe del suolo, fra 1,05 e 3,05 m oltre il bordo, distinguono un piazzale asfaltato, cemento o lastre, terreno scoperto e pareti vicine. Le letture comprendono i vertici, dove i due tratti dello stesso asse usano la stessa bisettrice. Il tipo di margine viaggia con gli assi stradali nelle tabelle già caricate dal terreno. Lo [shader](../src/roadShader.ts) interpola fra i campioni.

| Superficie adiacente | Raccordo |
|---|---|
| Marciapiede modellato | Il manto arriva sotto il ciglio del marciapiede. Polvere e sedimenti si concentrano sul lato della carreggiata. |
| Piazzale asfaltato | Le due superfici asfaltate si fondono entro una fascia di circa 1 m. |
| Cemento, lastre o muro vicino | Una fascia minerale a raso larga circa 20 cm separa i materiali. |
| Ghiaia, terra, erba o incolto | Il bordo irregolare passa a una fascia stretta di inerti e terra. Sulle scarpate la fascia arretra di al massimo 28 cm. |

La vista di [via Berlinguer](riferimenti/quartieri-esterni.json), pubblicata a novembre 2023, mostra la banchina stretta, con la ghiaia subito sotto il guardrail. [La strada di Serra Spiga](riferimenti/ovest-urbano.json), pubblicata a settembre 2025, mostra lo stesso passaggio sul lato a valle e un margine netto presso i muri. La [foto dell’autostazione](riferimenti/quartieri-esterni.json) mostra l’accesso a raso alle corsie. Queste foto guidano il trattamento dei margini. Classi, larghezze e posizione dei singoli raccordi sono stimate. La rotatoria modellata di [Città 2000](places/citta2000.md) conserva i suoi cordoli documentati dalle foto del novembre 2024.

L'asfalto ha inerti di 8–12 mm, rete di fessure fine nelle zone consumate, fessure lungo la corsia, corsie levigate dalle gomme e gocce d'olio presso il cordolo. In blocchi di 31 m ci sono rattoppi (rettangoli puliti di 1–4 m, anche due sovrapposti) e trincee dritte di 40–70 cm, lungo la corsia o di traverso, con la linea di sigillatura sui due bordi; i tombini stanno da un lato solo, contro il cordolo.

`src/marciapiedi.ts` assegna a ogni via un tono e un pavimento (cemento, pietra in lastre da 50 cm, cemento vecchio, asfalto). Lo sporco si raccoglie lungo il cordolo. Sulla [ciclabile di viale Mancini](riferimenti/mancini.json) i ciuffi lasciano libera anche la fascia laterale di 1,60 m già disegnata accanto al rosso. Il bordo e la segnaletica seguono `mancini-ciclabile` e `mancini-cordolo`. L’usura sulle tracce delle ruote e sulla vernice è stimata.

### Strade in pietra

Nelle foto le strade del centro storico sono di pietra. Nel gioco erano d’asfalto, tranne Corso Telesio, che aveva lastre chiare. Il fondo di ogni via sta in [`fondi_rilievi.json`](../scripts/fondi_rilievi.json), con le foto da cui è letto. Le collisioni e gli arredi non cambiano.

| Fondo | Dove si legge | Come è fatto |
|---|---|---|
| `fasce` | Via del Castello, via Gaetano Argento e largo delle Vergini, via Archi di Ciaccio, via Spirito Santo | Ciottoli di fiume con due guide di basalto per le ruote |
| `cubetti` | Via Antonio Serra, via e salita del Liceo | Blocchetti di basalto in file trasversali |
| `ciottoli` | Via Giostra Vecchia, via San Giovanni Battista, i bordi di Corso Telesio | Ciottoli di fiume |

Sono 2,1 km letti dalle foto e 2,8 km stimati, scalinate comprese: gli altri vicoli fra Busento, Crati e corso Vittorio Emanuele hanno i ciottoli, perché tutte le foto di quella zona mostrano pietra. Le vie che OpenStreetMap indica d’asfalto restano d’asfalto. La pezzatura dei cubetti (20 × 12 cm), la larghezza delle guide (62 cm) e la loro distanza sono stimate dalla larghezza della strada. I ciottoli sono quelli di [Piazza Duomo](places/piazza-duomo.md). La pietra arriva fino ai muri dove il suolo accanto è pavimentato, e l’erba cresce fra i sassi dove non passano le auto.

Lungo le strade in pietra i pali grigi moderni lasciano il posto a [lanterne in ferro](auto-e-arredo.md), a braccio sui muri vicini o su palo di ghisa, come in `telesio-balconi` e `cosenza-ex-chiesa-di-santa-chiara-00`. Posizione, passo e altezza sono stimati. Sulla salita al Castello restano i pali alti della foto `castello-ottagono`.

Su Corso Telesio le due fasce laterali sono di basalto scuro, come in `telesio-balconi` (8 marzo 2026) e `telesio-uscita-piazza`.

![Foto, prima e dopo: Corso Telesio, le Vergini, via del Castello, via Antonio Serra](volo/strade-del-centro/vicoli.jpg)

Le viste del gioco non hanno la camera delle foto: mostrano lo stesso fondo, non lo stesso punto.

Dopo aver cambiato il file dei fondi:

```sh
uv run --script scripts/marciapiedi.py --fondi   # riscrive soltanto `surfaces` in marciapiedi.json
```

### Scalinate

Le 123 vie a gradini di OpenStreetMap, 2,2 km in tutto, erano righe dipinte su un piano inclinato. Ora [`src/scalinate.ts`](../src/scalinate.ts) costruisce i gradini lungo l’asse della via.

- L’alzata è di circa 16,5 cm e la pedata segue la pendenza del terreno, fino a 2,2 m nei gradoni. Dove il terreno è quasi piano, sulla carreggiata che la via incontra e nelle salite sotto il metro restano le lastre.
- La scala arriva ai muri entro 2,6 m, altrimenti è larga quanto la via, 2 m se OpenStreetMap non lo dice. Si stringe dove il terreno di lato è più basso di 60 cm. Si interrompe dove il terreno pende di traverso più di circa il 57%, come sul ciglio di una scarpata.
- Si sale a piedi: ogni gradino è una pedata come quelle degli [accessi](accessi.md), alta al massimo 36 cm. Dove c’è già una scala modellata, un marciapiede o la passeggiata guidata i gradini si interrompono.
- Forma e quote sono stimate dal terreno. Mancano corrimano, pianerottoli e i ciottoli delle pedate che si vedono in `vicoli-gradonata` e negli Archi di Sambiasi.

![Tre scalinate prima e dopo](volo/strade-del-centro/scalinate.jpg)

## Pendenze e scarpate

Su una strada stretta la maglia LiDAR da 5 m può comprendere un tratto di carreggiata e parte della scarpata. [Il generatore](../src/sedeStradale.ts) corregge i nodi prima di costruire la città. Suolo visibile, case, [accessi](accessi.md), [marciapiedi](marciapiedi.md) e collisioni usano così le stesse quote. I file delle quote originali rimangono invariati.

Su strade ordinarie, viali, strade a corsia singola e vie di servizio si campiona ogni 2 m al massimo. Per ogni sezione si confrontano i due bordi e si misura la salita lungo 4 m di asse. Se il dislivello supera il 14% della larghezza o il 20% in salita, più 5 cm di tolleranza, si distribuisce l'eccesso sui vertici dei due triangoli in proporzione al loro contributo. Agli incroci vale la media delle correzioni. Quattro passaggi lavorano in entrambe le direzioni. Altri cinque agiscono lungo l’asse e attenuano le ondulazioni, misurando lo scarto tra la quota al centro di un tratto rettilineo di 7 m e la media agli estremi. Lo spostamento è arrotondato al decimetro, come il rilievo in uso, e limitato a 1,6 m. La quota finale è espressa al millimetro come nel file delle collisioni, per mantenere la stessa percorribilità anche alla pendenza limite. Sono protetti gli argini, Piazza Duomo e il sottopasso di Città 2000.

Per misurare il risultato [il controllo](../scripts/pendenze.mjs) prende sezioni a 2 m dal primo estremo di ogni segmento e poi ogni 4 m, fino a 2 m dal secondo. Le soglie di anomalia sono quelle usate per i marciapiedi. Una sezione estrema può rientrare in entrambe le prime due righe.

| Su 50.863 sezioni | Prima | Dopo |
|---|---:|---:|
| Pendenza trasversale oltre il 17% | 6.734 | 1.267 |
| Pendenza lungo l'asse oltre il 30% | 173 | 42 |
| Trasversale oltre il 40% o lungo l'asse oltre il 50% | 1.546 | 213 |
| Scarto in valore assoluto oltre 20 cm sui rettilinei di 7 m | 1.249 | 180 |
| Scarto assoluto medio dal DTM a 1 m sull'asse | 8,9 cm | 10,6 cm |
| Stesso scarto al 35% della larghezza dai due lati dell'asse | 11,3 cm | 13,1 cm |

Cambiano 23.277 nodi, con uno spostamento mediano di 30 cm. La regolarizzazione della sede stradale costa un piccolo aumento dello scarto dal rilievo originale. Sull'intero terreno il confronto [con il LiDAR](rilievo.md#controllare-il-gioco-con-il-rilievo) dà un errore assoluto medio di 17 cm a ovest e 12 a nord, invariati al centimetro. Al centro si passa da 23 a 24 cm e a est da 21 a 23 cm. Restano tratti ripidi, soprattutto dove la scarpata è più vicina all'asse di quanto indichi la larghezza stimata.

```sh
node --experimental-strip-types scripts/pendenze.mjs
# Per includere gli scarti, con le tavole LiDAR già in cache
uv run --with numpy --with rasterio --with certifi python -c "from scripts import lidar; lidar.grid('dtm',(-3120,-4300,1400,500),1).tofile('.cache/dtm.f32')"
node --experimental-strip-types scripts/pendenze.mjs .cache/dtm.f32
```

### Protezioni e bordi

La [strada fra Serra Spiga e Mendicino e lo slargo di San Vito Alto](riferimenti/ovest-urbano.json) mostrano la barriera metallica e il muro in pietra con copertina, in immagini pubblicate il 1º settembre 2025 e il 15 febbraio 2026. La [foto di via Berlinguer](riferimenti/quartieri-esterni.json) del novembre 2023 mostra il margine stradale sotto gli alberi. Posizioni e misure dei singoli elementi sono stime.

[Il modello](../src/scarpate.ts) cerca tratti liberi lunghi almeno 10 m dove il terreno, a partire da 38 cm oltre la carreggiata, sale o scende di almeno 1,9 m in 3 m. Sul lato a monte aggiunge un muro con giunti e copertina. A valle dispone un guardrail a doppia onda, alto circa 90 cm, su un basamento dove il ciglio scende sotto la strada. Si interrompe prima degli incroci e degli ostacoli. Per le collisioni ogni tratto usa il contorno alla base e la quota dell'estremo più alto.

Agli incroci si arrotonda l'angolo interno fra due direzioni diverse. Per filtrare le righe e i cordoli conta la larghezza del pixel attraverso la strada. Nelle curve viste di scorcio questo mantiene leggibile la riga bianca.

## Piazze e piazzali

### Superfici continue

[`piazzali.json`](../public/data/piazzali.json) descrive 200 superfici da 196 contorni, circa 35 ettari in tutta la città. Molti sono parcheggi a raso. Nel file stanno il contorno, le eventuali aiuole, il materiale e la direzione delle file. Gli ID con prefisso `osm:` rimandano alle aree di OpenStreetMap.

Il generatore verifica il suolo esposto sull’ortofoto AGEA 2024. Le misure di tetti, carreggiate, marciapiedi e ombre sono escluse dal riconoscimento del materiale. I tag espliciti distinguono asfalto, cemento, lastre, masselli e cubetti. Dove il tag è generico o assente si sceglie fra asfalto e cemento se la superficie minerale prevale. I parcheggi sotterranei, le coperture, le scarpate ripide e le aree verdi mappate restano fuori. Le aiuole più estese si ricavano anche dalla lettura dell’erba e degli arbusti. Contorni e finiture dedotti dall’ortofoto hanno un’incertezza dell’ordine del metro.

- Al [Palasport di Casali](riferimenti/palasport-casali.json) la fascia occidentale segue il terrazzo fra la strada e il tamburo. Il colore più chiaro degli inerti e i bordi consumati seguono le foto del 2021 e 2023. La posizione delle fessure è stimata.
- All’[ingresso del cimitero](riferimenti/cimitero.json) la graniglia della foto del 3 aprile 2026 arriva ai due gradini e si distingue dal piazzale a nord.
- Il viale del [municipio di Rende](places/rende-municipio.md) e i vialetti che lo incrociano sono in cubetti, come nella foto del 2010. L'asse viene da OpenStreetMap, la larghezza di circa 5 m dalla vista aerea del 2025.
- In [Piazza Parrasio](places/piazza-parrasio.md) e davanti a [San Giovanni Battista](places/san-giovanni-centro.md) si distinguono ciottoli con bordi arrotondati. La pezzatura di 13 × 10 cm è stimata. Al [Santissimo Salvatore](places/san-francesco-paola.md#chiesa-del-santissimo-salvatore) il lastricato continua davanti all’ingresso, dove il generatore dei marciapiedi ora interrompe il cordolo.
- La piazza davanti a [San Gaetano](places/fronti-storici.md#san-gaetano) è in asfalto fino ai muri, come nelle foto del 1º maggio 2022.
- I **lastroni** sono riquadri di un metro in cemento con la ghiaia a vista: piazza della vecchia stazione (`C3D-91C30C91`, foto 1–7).
- I **lastroni chiari** di piazza Cenisio (`C3D-102EAAFD`, foto 5–8) sono lastre di 1,5 m in grigio medio, con giunti più chiari della pietra.
- Le strisce di **travertino a spina** attorno a piazza Cenisio (`C3D-1E7686B6`, foto 10 e 11) e i **mattoni rossi** delle isole di piazza dei Valdesi (`C3D-E014CA93`, foto 10) seguono l’asse indicato in `scripts/piazzali-rilievi.json`. La **pietra chiara** di piazza Campanella (`C3D-51F2A76B`, `C3D-76FC265F`) è a corsi regolari di 62 × 31 cm.
- I masselli generici sono stimati a 23 × 15 cm, a partire dai due piazzali di via degli Stadi 140 e del Valentini-Majorana. La maglia dell’area [169420693](https://www.openstreetmap.org/way/169420693) a nord è stimata a 2,6 m dall’ortofoto.

I contorni passano nelle tabelle già usate per le strade. Lo shader legge i bordi che attraversano la fila di celle da 16 m in vista e disegna il materiale sul terreno, con la stessa quota calpestabile. Sull’asfalto conserva parte della grana del fondo. Al di sopra si raccordano le strade, i marciapiedi, le scale e le righe degli stalli. La medesima lettura dei contorni entra nei campioni dei bordi stradali e nella maschera che esclude l’erba. La posizione degli alberi dipende dalle chiome rilevate sull’ortofoto.

Per rigenerare il file, esegui `uv run --script scripts/suolo-classi.py --piazzali` con gli estratti `collegamento`, `cosenza`, `ovest-esteso`, `nord`, `est` e `rende` in `.cache/osm/`. Il comando legge il suolo dagli stessi tasselli di `suolo.webp`. Le otto aggiunte lette da foto e ortofoto si modificano in [`scripts/piazzali-rilievi.json`](../scripts/piazzali-rilievi.json). Quelle in asfalto cambiano anche le classi di `suolo.webp`, che altrimenti mostra le lastre delle piazze di OpenStreetMap. Il suolo del fossato e del piazzale del Castello, letto dalle foto, e la ghiaia della stazione di Casali, vista sull’ortofoto, sono nell’elenco `SOILS` dello script. Dopo una modifica a queste due fonti basta `uv run --script scripts/suolo-classi.py --rilievi`, circa 15 s senza ortofoto.

### Pavimenti misurati dalle foto

`flagstones` in `src/suolo.ts` allinea le file di lastre attraverso i triangoli della piazza e rilegge la grana del cemento a due scale. Lo sporco segue i giunti, che si attenuano quando diventano più piccoli di un pixel. La fuga di 6 mm, lo smusso di 9 mm per lato e le macchie di pochi centimetri sono stime. Le foto servono da riferimento visivo.

- [Piazza Bilotti](riferimenti/bilotti.json). Le pose `bilotti-da-sud` (8 marzo 2026), `harris-in-fila` e `bilotti-cantiere` (pubblicate il 30 luglio e il 17 dicembre 2026) guidano il tono caldo e i giunti sfalsati. Si conserva la stima di 1,20 × 0,60 m per lastra e si omette il cantiere temporaneo. Il materiale sostituisce le due texture ripetute ogni 4,8 m.
- [Madonna di Lourdes](riferimenti/zona-nord-chiese.json). In `lourdes-ingresso` si distinguono i due grigi della scacchiera. Per ogni riquadro di 2 m si stimano cinque lastre da 40 cm per lato. La foto è stata caricata dalla diocesi nel dicembre 2017, quindi lo stato attuale del sagrato resta da verificare. Sul telefono si usa lo stesso piano di 12 × 24 m del computer, con 144 triangoli.
- [Valentini-Majorana](riferimenti/edifici-ovest.json). Da `vm-piazzale` (Comune di Castrolibero, caricamento di aprile 2025) si stimano masselli sfalsati di 22 × 13 cm. L’ortofoto AGEA 2024 dà l’estensione approssimata in due rettangoli allineati alla facciata, lasciando fuori l’aiuola a destra. Il verde dell’aiuola è ancora incompleto. Come al civico 140 di via degli Stadi, `src/roadShader.ts` disegna i masselli sul terreno e `src/coperto.ts` esclude gli alberi dai medesimi rettangoli.

Per conservare la distribuzione degli alberi, `src/citta.ts` forma l’elenco dei candidati prima di aggiungere i nuovi piazzali alla maschera dei pavimenti. `forest` estrae le caratteristiche di ciascun albero e poi lo scarta se ricade sul nuovo pavimento. Al Valentini-Majorana scompaiono due alberi sul computer. Tutti gli altri conservano posizione e aspetto, compresi i 31.859 sul telefono.

## Limiti

- L’ortofoto mostra le chiome. La lettiera e la vegetazione sotto di esse sono stimate.
- Strade sterrate non segnate in OpenStreetMap e campi in terra battuta (tennis) restano asfalto. L'asfalto chiaro e il cemento si confondono: i cortili hanno chiazze dell'uno e dell'altro.
- La registrazione dell'ortofoto sulle sagome è lasciata a zero: le strade coincidono entro 1–2 m, e il raster ha comunque quadrati da 2 m.
- Le [righe dei parcheggi](stalli.md) si vedono solo dove almeno tre auto osservate permettono di stimarne il passo e l'orientamento.
- I bordi sfaldati e le fasce sono nel piano: sui pendii forti seguono i triangoli da 5 m del terreno.
- Il campo sportivo e il verde saturo si riconoscono solo dove OpenStreetMap ha un `leisure=pitch` di oltre 400 m².
- Piazza Duomo, Corso Mazzini e Corso Telesio mantengono i propri selciati sopra il suolo.
- Il disegno delle guide di basalto segue l’asse della via: agli incroci si interrompe invece di raccordarsi.

## Misure

Un controllo a occhio su 60 ritagli (10 per zona: centro storico, Corso, collegamento, ovest, nord, est), ortofoto accanto alle classi: circa 8 su 60 hanno un errore in parte della scena (bosco letto come prato, sterrato come asfalto, campo di tennis come asfalto, piazzale chiaro come asfalto), nessuno è del tutto sbagliato. Otto punti dove i prati inventati dal vecchio foglio sono diventati cortili sono stati ricontrollati sull'ortofoto 2024: le classi erano giuste.

Il raster da 2.550 × 3.905 quadrati occupa circa 10 MB non compressi. Il download comprende 990 kB di classi e 208 kB di dettaglio. Le piazze riusano la stessa mappa di dettaglio. Con i profili dei margini il file stradale passa da 283 a 348 kB compressi e usa 0,26 MB di texture in più. Il programma del terreno vicino usa 11 campionatori con l'ombra e 10 senza (`node scripts/campionatori.mjs`, anche con `PHONE=1`).
