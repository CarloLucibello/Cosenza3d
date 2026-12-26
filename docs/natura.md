# Natura: alberi, boschi, fiumi e suolo

Le misure e le quote qui sotto sono stime del modello, non rilievi. I riferimenti visivi sono le foto Wikimedia in `.cache/refs` (Cosenza20231, Cosenza_centro_storico, Crati_River_and_Busento_River_Cosenza, Cosenza_Vecchia_panoramio, Cosenza_Centro_Storico_panoramio, Cosenza_vista_dal_castello, Centro_storico_Fiume_Crati_panoramio, Colle_del_Castello_Svevo_panoramio).

## Alberi (`src/vegetation.ts`)

Ogni albero è una riga `[x, z, altezza_dm + 1000 · tipo]` in `network.trees`. I tipi sono latifoglia (0), pino domestico (1), cipresso (2), ulivo (3), pioppo (4), salice (5), arbusto (6) e canna (7, solo dalle rive).

- **Forma delle chiome.** Il vertex shader modella la fiamma del cipresso, l’ombrello del pino, la chioma bassa dell’ulivo e quella pendente del salice. Sulle latifoglie e sugli arbusti vicini aggiunge gruppi di foglie fotografate su coppie di piani inclinati. La trasparenza lascia intravedere la chioma sottostante.
- **Luce e volume.** Il fragment shader scurisce la base della chioma, schiarisce la cima e aggiunge ciuffi di foglie con rumore 3D. Vicino al drone perturba le normali e scarta qualche pixel sul bordo, così il profilo è frastagliato.
- **Tre livelli per albero.** A ogni cambio di vista di almeno 4 m o 1,4°, la CPU suddivide le piante in tre gruppi istanziati. Su desktop la chioma vicina ha sette lobi e 42 coppie di piani fino a 230 m, quella media una sfera e 16 coppie fino a 480 m. Più lontano rimane un icosaedro deformato. Su telefono il livello medio arriva a 330 m con 9 coppie e il lontano ha 8 triangoli.
- **Ombre.** La mappa delle ombre è statica e si disegna al primo fotogramma: in quel fotogramma tutti gli alberi stanno nell'insieme lontano (20 triangoli), poi la ripartizione normale prende il posto.
- **Telefoni.** Per le piante di `network.json` si omettono gli arbusti e si diradano gli alberi del 45% entro 470 m e del 60% oltre. Le chiome sono più larghe del 22%. Restano i cespugli aggiunti sulle sponde e nelle fioriere.

I tre insiemi sono tre chiamate di disegno in totale. Prima gli alberi ne usavano fino a 29.

## Boschi, uliveti e giardini (`scripts/streets.py`)

La posizione degli alberi e il colore del suolo derivano dagli stessi campi, calcolati sul rilievo (`terrain.bin`, `valley.bin`), sulle sagome e su OSM:

- **Bosco**: pendenza sopra 10-23° (6-15° nella mappa lontana), più rumore a scala di 90-260 m e i poligoni OSM `wood`, `scrub` e `park`. Alberi a griglia di 6,2 m, alti 8,5-15 m, con chiome larghe 7-14 m: la volta si chiude. Attorno al Castello (raggio 60-120 m) la densità cala. Il bosco copre i versanti nord e ovest del colle del Castello, Colle Pancrazio, Colle Triglio e le forre del bacino.
- **Uliveti** sui versanti dolci a terrazze, con linee scure che seguono le curve di livello.
- **Giardini** attorno alle case: densità di sagome sfocata su 13 m, con prati, orti e terra battuta.
- **Pascoli e terra nuda**: erba secca e ocra sui versanti esposti a sud, argilla chiara dove la pendenza è forte e il rumore alto, campi a scacchiera sulle piane.
- **Fiume**: salici, pioppi e arbusti sulle sponde, entro 25 m circa dall'acqua, sempre fuori da strade e case. Canne e cespugli bassi si aggiungono a runtime da `src/banks.ts` e passano dallo stesso sistema.

Il poligono OSM `landuse=residential` copre da solo 1,2 km² dei 2,25 km² della mappa vicina, colline comprese: non si disegna più come suolo costruito. Il suolo da cortile compare solo vicino alle sagome (densità sfocata e distanza dalle case) e sulle piazze.

La rigenerazione scarica da Overpass gli stessi dati dell'estratto incluso (strade 543, ponti 21, tratti di fiume 5 (3 dopo l'unione di Busento e Crati), ID 112628063, 36913600 e 120661967 presenti, identici byte per byte). Va rifatta ogni volta che cambia `buildings.json`, perché i campi usano le sagome:

```sh
uv run --script scripts/streets.py
```

Lo script scrive anche `.cache/near-preview.png` e `.cache/far-preview.png` per un controllo rapido.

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

- Gli alberi sono 16.000 circa più canne e cespugli delle rive. Non si usa la specie OSM: il tipo si ricava da pendenza, quota e vicinanza a case e fiume.
- La ripartizione in livelli usa la CPU a ogni cambio di vista; su telefono la soglia è più larga (9 m, 3°).
- I riflessi di ponti e vegetazione sono disponibili su desktop e dipendono da quanto è visibile nell’inquadratura.
- Le terrazze sono solo linee nel colore del suolo, non gradini.
