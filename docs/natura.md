# Natura: alberi, boschi, fiumi e suolo

Alberi, chiome e rilievo del suolo sono misurati sul LiDAR (voli 2009–2014); la specie degli alberi, i colori e le quote delle rive sono stime del modello. I riferimenti visivi sono le foto Wikimedia in `.cache/refs` (Cosenza20231, Cosenza_centro_storico, Crati_River_and_Busento_River_Cosenza, Cosenza_Vecchia_panoramio, Cosenza_Centro_Storico_panoramio, Cosenza_vista_dal_castello, Centro_storico_Fiume_Crati_panoramio, Colle_del_Castello_Svevo_panoramio).

## Alberi (`src/vegetation.ts`)

Ogni albero è una riga `[x, z, altezza_dm + 1000 · tipo, raggio_dm]` in `network.trees`: posizione, altezza e raggio della chioma sono misurati, il tipo è stimato. Il raggio può mancare (piante delle rive e dei viali): allora vale la proporzione fissa del tipo. I tipi sono latifoglia (0), pino domestico (1), cipresso (2), ulivo (3), pioppo (4), salice (5), arbusto (6) e canna (7, solo dalle rive).

- **Forma delle chiome.** Il vertex shader modella la fiamma del cipresso, l’ombrello del pino, la chioma bassa dell’ulivo e quella pendente del salice. Sulle latifoglie e sugli arbusti vicini aggiunge gruppi di foglie fotografate su coppie di piani inclinati. La trasparenza lascia intravedere la chioma sottostante.
- **Luce e volume.** Il fragment shader scurisce la base della chioma, schiarisce la cima e aggiunge ciuffi di foglie con rumore 3D. Vicino al drone perturba le normali e scarta qualche pixel sul bordo, così il profilo è frastagliato.
- **Tre livelli per albero.** A ogni cambio di vista di almeno 4 m o 1,4°, la CPU suddivide le piante in tre gruppi istanziati. Su desktop la chioma vicina ha sette lobi e 42 coppie di piani fino a 230 m, quella media una sfera e 16 coppie fino a 480 m. Più lontano rimane un icosaedro deformato. Su telefono il livello medio arriva a 330 m con 9 coppie e il lontano ha 8 triangoli.
- **Ombre.** La mappa delle ombre è statica e si disegna al primo fotogramma: in quel fotogramma tutti gli alberi stanno nell'insieme lontano (20 triangoli), poi la ripartizione normale prende il posto.
- **Telefoni.** Per le piante di `network.json` si omettono gli arbusti e si diradano gli alberi del 45% entro 470 m e del 60% oltre. Le chiome sono più larghe del 22%. Restano i cespugli aggiunti sulle sponde e nelle fioriere.

I tre insiemi sono tre chiamate di disegno in totale. Prima gli alberi ne usavano fino a 29.

## Alberi e suolo dal LiDAR (`scripts/canopy.py`)

Il centro (`streets.py`) e la fascia fra centro e ovest (`collegamento.py`) usano la stessa misura, a 1 m: altezza della chioma = primo ritorno meno suolo nudo.

- **Che cosa non è vegetazione.** Case (sagome del gioco e di EUBUCCO, allargate di 1 m), ponti (impalcato più 1,5 m per lato), muri e ciò che è più basso di 2 m (auto, pali, siepi). Sulle superfici rigide primo e ultimo ritorno coincidono: dove la differenza è sotto 0,25 m in tutto un intorno di 5 m il punto è solido. Vicino a un solido (3 m) serve penetrazione vera, media sopra 1,2 m, perché i bordi dei tetti sfumano su uno o due metri. Un'apertura di 3 × 3 toglie le strisce sottili e restano solo chiazze da 6 m² in su.
- **Singole piante.** Massimi locali della chioma sfocata di 1 m, con una finestra che cresce con l'altezza (1,5 m sotto 4 m, 3,8 m sopra 16 m). Ogni massimo ha il suo bacino (segmentazione a bacini): il raggio è quello di un cerchio con la stessa area, fra 1 m e 0,8 volte l'altezza, al massimo 11 m. Nei boschi chiusi le chiome vicine si toccano e la volta coincide con quella misurata. Sono circa 9.500 piante nel centro (prima 18.810) e 12.000 nella fascia intermedia, dove restano le più grandi e i gruppi.
- **Specie stimata, posizione misurata.** Il LiDAR non dice la specie. Il tipo si sceglie dalla forma e dal luogo: cipressi (raggio/altezza sotto 0,16, alti e isolati) e pioppi (stessa forma vicino all'acqua); salici vicino all'acqua, larghi e di 5-16 m; ulivi (chiome basse e tonde all'aperto, a macchie, più probabili sulle terrazze e nei frutteti OSM); pini larghi e alti nei giardini e vicino alle case; arbusti sotto 3,3 m; il resto è latifoglia. I riscontri sulle foto sono solo a vista.
- **Suolo.** Dove c'era il bosco inventato dalla pendenza ora c'è la copertura vera: la chioma è verde scuro, tinta secondo la specie e più chiara dove la chioma è più alta; arbusti e siepi (0,6-2 m) danno la macchia; gli uliveti tingono il prato attorno agli ulivi. Terrazze, ripe e fossi vengono dalla pendenza a 1 m del `dtm`, molto più ricca della griglia a 5 m: righe scure e terra dove il gradino è netto. Prati, erba secca, terra e campi delle piane restano dei campi procedurali del metodo precedente. Strade, piazze, case e fiumi sono disegnati come prima.
- **Bordo.** Il suolo misurato sfuma in 120 m verso il metodo precedente solo dove oltre il riquadro c'è la valle (lati est e sud del centro); nella fascia intermedia sfuma nei colori di `valley.webp`. Dove i riquadri si sovrappongono resta la sfumatura di 30 m dello shader. `valley.webp` non cambia nel metodo.
- **Passeggiata e viali.** Gli alberi entro 1,4 m (più il tronco) dal tracciato di `src/walk/route.ts` si tolgono. I due viali di Corso Mazzini, tracciati sulla vista aerea del 2025, sostituiscono gli alberi giovani visti dal LiDAR.
- **Fuori dalla copertura LiDAR** restano il bosco, l'uliveto e il giardino procedurali (`plant()`): oggi nessun riquadro ne ha bisogno.
- **Rive.** Salici e pioppi sono quelli misurati: la vecchia fascia stimata lungo il fiume non si usa dove c'è il LiDAR. Canne e cespugli bassi si aggiungono a runtime da `src/banks.ts`.

Il poligono OSM `landuse=residential` copre da solo 1,2 km² dei 2,25 km² della mappa vicina, colline comprese: non si disegna come suolo costruito. Il suolo da cortile compare solo vicino alle sagome e sulle piazze.

Cambiamenti dopo il volo (2009–2014) che le foto recenti mostrano e il LiDAR no: i salici, i pioppi e i canneti sulle rive del Crati e del Busento (Cosenza20231, Crati_River_and_Busento_River_Cosenza), che nel rilievo sono quasi assenti; il secondo viale di Corso Mazzini, già presente nelle viste del 2025.

Si rigenera in quest'ordine (il secondo legge `valley.webp` del primo):

```sh
uv run --script scripts/streets.py
uv run -q --script scripts/collegamento.py
```

`streets.py` scrive anche `.cache/city-preview.png`, `.cache/corso-preview.png` e `.cache/valley-preview.png` per un controllo rapido. `canopy.trees(rettangolo, area_esclusa, massimo)` dà le piante misurate di un rettangolo qualsiasi, per esempio la zona ovest.

## Strade e bordi

Case, piazze e strade si disegnano a doppia risoluzione e si mediano (LANCZOS) prima di entrare nella mappa: i bordi delle strade non sono più a scalini. La mappa vicina resta da 4096 px (0,37 m per pixel).

## Fiumi (`src/geo.ts`, `src/acque.ts`, `src/landscape.ts`, `src/banks.ts`)

Quote, assi, briglie e muri di Busento e Crati sono misurati sul LiDAR a 1 m. `uv run --script scripts/streets.py --acqua` riscrive solo `rivers` e `bridges` di `network.json`; strade e alberi restano come sono.

- **Dati**: per ogni fiume un solo tracciato, che unisce i pezzi di `network.json` e di `collegamento.json`, con un vertice ogni 4 m in tutta la scena (circa da x −3420 a 750 e da z −3120 a 750) e i vertici OSM più lontani. Ogni vertice misurato ha `y` (quota dell'acqua), `h` (mezza larghezza massima del letto) e `l`, `r` (muro a sinistra e a destra: distanza della faccia e quota della sommità, oppure `null`). `weirs` elenca le briglie come [metri a monte della confluenza, salto].
- **Quota dell'acqua**: nel DTM l'acqua non ha ritorni e il fondo è interpolato fra le sponde, quindi segue la superficie del rilievo (2009–2014). Si prende il 15° percentile entro mezza larghezza dall'asse, poi un profilo che non risale verso valle, a tratti fra le briglie. Alla confluenza è 224,9 m, uguale per i due fiumi.
- **Briglie**: sono i gradini del profilo di almeno 0,4 m. Il Busento ne ha 25 nella scena, una ogni 70 m circa fra 140 e 650 m dalla confluenza; il Crati 19. Le più alte: 1,5 m alla confluenza, 2,3 m a 93 m a valle (sotto il Ponte Alarico), 1,7 e 1,1 m a 441 e 472 m a valle. Lo shader riceve le creste in `lips` (fiume e metri dalla confluenza, al massimo 64) e disegna la schiuma sotto ciascuna.
- **Asse e larghezza**: l'asse OSM sta spesso fuori dal centro del letto. Dove la distanza supera 3–10 m, secondo la larghezza del letto, l'asse è spostato verso il centro: lo scarto è mediano 0 m sul Busento e 0,6 m sul Crati, ma supera 3 m nell'11% e nel 28% dei vertici (fino a 13 e 14 m). Le larghezze restano 15 e 19 m: il letto misurato è largo 20–40 m (Busento fra i muri) e fino a 90 m (Crati, con ghiaie), ma l'acqua non si vede nel rilievo. `h` impedisce che il nastro d'acqua salga su un muro vicino.
- **Letto**: `landscape()` e `connectedWater()` scavano solo sotto il nastro d'acqua, fino a 1,2 m sotto la superficie al centro. Le sponde sono quelle del terreno.
- **Mesh dell'acqua**: 11 vertici per sezione, che si assottigliano sulla riva. Un attributo `depth` ricalca la profondità del letto: dà trasparenza e colore. L'orlo sfuma in un metro, senza taglio netto.
- **Colore**: grigio-verde e bruno (verde cupo sul fondo, sabbia sulle secche), riflesso del cielo con Fresnel e increspature a onde in coordinate del mondo, così i due fiumi coincidono alla confluenza. Sul fondo, altre due ondine fini che compaiono solo vicino.
- **Rive**: `riverbanks()` costruisce un muro solo dove i dati ne hanno uno, con la faccia alla distanza misurata e la sommità alla quota del suolo dietro il muro (più 0,2 m). Ha un parapetto basso e un retro di 1,8 m che copre la sfumatura del terreno a 5 m. Le collisioni sono strette (faccia e parapetto). I muri si disegnano solo nel centro storico e in Corso Mazzini. Ghiaia, massi e canne seguono il bordo dell'acqua.
- **Percorso lungo il Busento**: la passeggiata a piedi (`riverside` in `src/walk/route.ts`) corre ora almeno 3 m dietro il muro della sponda destra, che nel rilievo è dove passava prima.

- **Bordo dell'acqua.** Lungo le rive del centro `terrain()` divide ogni cella da 5 m in nove. Davanti ai muri il suolo scende dritto verso il letto, dietro sale subito alla quota della strada. Le celle da dividere le sceglie `bank` in `src/acque.ts`. Il riflesso del sole sull'acqua ha un'intensità realistica: prima copriva di bianco intere anse.

## Suolo (`src/landscape.ts`)

Il gioco sovrappone alla mappa due campionamenti di terreno fotografato, con orientamento e scala diversi. Vicino al drone distingue le fughe delle pavimentazioni e le chiazze di erba secca e verde. La [scheda dei materiali](materiali.md) descrive luce, riflessi e foschia.

## Misure precedenti ai materiali fotografici

Per le misure aggiornate vedi la [prova di volo](prova-di-volo.md).

Misure con il volo guidato a 0, 9, 52, 60, 68, 75, 82 e 90 s (chiamate di disegno / triangoli dell'ultimo fotogramma; finestra 1440 × 900 per il desktop, 640 × 400 per il telefono). Il confronto parte da `cl/centro-storico`, quindi con le case nuove.

| s | desktop prima | desktop dopo | telefono prima | telefono dopo |
|---:|---:|---:|---:|---:|
| 0 | 182 / 918.328 | 156 / 977.374 | 182 / 668.886 | 155 / 592.908 |
| 9 | 170 / 886.209 | 146 / 915.319 | 170 / 643.435 | 145 / 560.441 |
| 52 | 67 / 500.115 | 57 / 578.599 | 67 / 371.261 | 56 / 302.893 |
| 60 | 65 / 490.115 | 55 / 569.087 | 65 / 361.261 | 55 / 288.701 |
| 68 | 61 / 414.102 | 50 / 569.770 | 61 / 286.222 | 49 / 245.354 |
| 75 | 137 / 794.602 | 115 / 847.906 | 137 / 588.454 | 114 / 502.874 |
| 82 | 176 / 939.289 | 150 / 952.047 | 176 / 689.231 | 149 / 605.243 |
| 90 | 166 / 855.114 | 142 / 870.978 | 166 / 623.082 | 141 / 535.504 |
| **picco** | **182 / 939.289** | **156 / 977.374** | **182 / 689.231** | **155 / 605.243** |

I picchi cambiano di istante (desktop prima a 82 s, dopo a 0 s). Sul desktop i triangoli del picco crescono del 4%, le chiamate calano di 26. In volo il benchmark da 90 s (`npm run check:flight -- --benchmark`, GPU RTX 5090) dà 60 fps mediani, p95 16,7 ms e nessun fotogramma sopra 100 ms, come prima. La ripartizione degli alberi costa 0,3 ms mediani (2,5 ms al primo fotogramma) su un Ryzen Threadripper; su un telefono andrà verificata.

File che cambiano in `public/data`: da 2,12 MB a 2,55 MB (+0,43 MB): `city.webp` +85 kB, `valley.webp` +162 kB, `network.json` +180 kB (16.000 alberi invece di 6.700).

## Limiti noti

- Gli alberi sono circa 9.500 nel centro e 12.000 nella fascia intermedia, più canne e cespugli delle rive. La specie è una stima dalla forma e dal luogo, non quella di OSM. Il LiDAR è del 2009–2014: vedi i cambiamenti elencati sopra.
- La ripartizione in livelli usa la CPU a ogni cambio di vista; su telefono la soglia è più larga (9 m, 3°).
- I riflessi di ponti e vegetazione sono disponibili su desktop e dipendono da quanto è visibile nell’inquadratura.
- Le terrazze sono solo linee nel colore del suolo, non gradini: la griglia del terreno è a 5 m. Nella fascia intermedia, a 1 m per pixel, le ripe sono sottili.
