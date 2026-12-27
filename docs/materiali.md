# Luce e materiali del centro storico

[Confronto fra la versione `1e3739f` a sinistra e la nuova scena a destra](volo/materiali.jpg). Le riprese usano la stessa posizione, l'ottica del gioco e una finestra di 1440 × 900 pixel. L'acqua è animata anche a drone fermo.

| Vista, dall'alto in basso | Parametri da aggiungere all'indirizzo del gioco |
|---|---|
| Confluenza | `?t=0&hud=0` |
| Briglia sul Crati | `?view=21,238,-425,176,-10&hud=0` |
| Piazza Duomo | `?t=39&hud=0` |
| Castello | `?t=75&hud=0` |

## Riferimenti fotografici

Le [vedute aeree di Italia.it](https://www.italia.it/en/calabria/things-to-do/cosenza-what-to-see-in-the-athens-of-italy) e di [LaC News24](https://www.lacnews24.it/cultura/cosenza-una-mappa-interattiva-per-far-conoscere-le-bellezze-del-centro-storico-wdgc1oys) hanno guidato la scelta delle tonalità dei coppi e del contrasto nei vicoli. La [veduta verso il centro della Gazzetta del Sud](https://assets.gazzettadelsud.it/2023/12/cosenza-panorama.jpg) aiuta a confrontare il profilo dei colli e degli isolati.

Per i massi, il muro di sponda e la vegetazione vicino all'acqua sono utili la [confluenza del FAI](https://fondoambiente.it/luoghi/confluenza-dei-fiumi-crati-e-busento?ldc), la [vista di myTour](https://italy.mytour.eu/en/city/tours-cosenza) e quella di [Italy Magazine](https://www.italymagazine.com/cosenza). Per i particolari architettonici si vedano anche le [foto del Duomo e del Castello](monumenti.md).

Le fotografie di Cosenza servono al confronto visivo; un piccolo campione rettificato della facciata del Duomo è anche usato come texture, con credito e licenza in [attribuzioni](../public/data/README.txt). Le altre texture distribuite nel sito derivano dai [materiali CC0 di Poly Haven](../public/data/README.txt). Il cielo è un panorama generico. Le posizioni di arredi, auto, tende, lucernari e singole piante sono stimate.

## Coperture e acque dei fiumi

La vista di Benjamin Smith dal Castello dell’8 marzo 2026 documenta il profilo dei tetti e di Palazzo Arnone. Sull’ortofoto zenitale Vantor del 10 ottobre 2025 si distinguono tegole arancio, superfici beige e zone più grigie. Le tinte in `src/buildings.ts` riprendono queste differenze per le nove parti EUBUCCO da `37ab3237bb5d477b-0:1` a `:9`. Sono stime visive. Per verificare terrazze, comignoli e impianti edificio per edificio servono viste oblique più ravvicinate. [Foto di Smith](https://commons.wikimedia.org/wiki/File:Cosenza_-_View_from_the_castle_-_2.jpg) · [Atlante e vedute storiche](riferimenti/indice.md#vedute_tetti)

Su Piazza dei Valdesi sono state confrontate altre nove parti dello stesso isolato. I campioni sono letti all’interno delle sagome sull’ortofoto a 0,34 m per pixel, scartando i bordi e le ombre più scure. Le falde `:13`, `:20` e `:21` risultano più chiare e calde delle parti `:16` e `:23` verso il vicolo. Il tetto piano `:24` ha una superficie chiara uniforme nell’ortofoto e usa il materiale delle terrazze. Le tinte riproducono le differenze osservate e le quote seguono il LiDAR. [Ortofoto Vantor del 10 ottobre 2025](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)

La veduta di Smith dell’8 marzo 2026 mostra un greto in parte esposto. Nel gioco l’acqua bassa lascia intravedere il fondo su una fascia più ampia e rende più leggibile il passaggio fra greto asciutto e acqua. Le onde condividono la fase alla confluenza, mentre la schiuma segue la direzione di ciascun alveo e le briglie rilevate. L’ampiezza della fascia trasparente è stimata. Per calibrare il livello stagionale servono foto comparabili dello stesso tratto dei due fiumi. [Foto della confluenza, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Cosenza_-_Confluence_of_Busento_and_Crati.jpg) · [Studio regionale](https://www.regione.calabria.it/wp-content/uploads/2024/12/2_CZ372_Studio-Impatto-Ambientale-parte-2.pdf)

## Resa durante il volo

La posizione del sole è calcolata per Cosenza in `src/sun.ts` dall’ora scelta con il cursore, dalle 8 alle 18 del 22 aprile. La partenza è alle 9: il sole a est (azimut 101°, altezza 32°) illumina il colle e le facciate viste dalla confluenza, che a mezzogiorno restano in controluce. Il cielo ruota perché il punto più luminoso del panorama abbia lo stesso azimut del sole. La sua altezza nel panorama resta di 48°.

Con il sole basso la luce attraversa più aria e diventa più calda e più debole. L’esposizione compensa in parte, come farebbe una fotocamera. L’intensità del sole, la luce diffusa e la compensazione sono state scelte a occhio confrontando le facciate in ombra con le foto di Piazza Kennedy, del Duomo e di Ponte Alarico. La densità della foschia resta una stima visiva.

**Confronto con foto datate.** `?ora=12:30&giorno=2026-03-08` riproduce il sole di un’altra data. Per la foto di Benjamin Smith alla confluenza, scattata l’8 marzo 2026 alle 11:30:28 UTC, il calcolo dà un azimut di 188,83° e un’altezza di 45,56°. Dieci coppie del [manifesto dei confronti](riferimenti/confronti/issue-61.json) hanno in `scatto` l’ora ricavata dal GPS della foto. [Foto e metadati GPS](https://commons.wikimedia.org/wiki/File:Cosenza_-_Confluence_of_Busento_and_Crati.jpg#Metadata)

**Sporco degli intonaci.** La texture `patina.webp` varia la tinta dei muri. Nello shader è divisa per la propria media, così aggiunge macchie senza scurire tutta la città: prima moltiplicava gli intonaci in media per 0,60 nel rosso e nel verde e per 0,54 nel blu.

Il gioco calcola le ombre dirette per una zona alla volta. Le ridisegna quando si cambia zona e, mentre si sposta il cursore, al massimo ogni 0,12 secondi sul computer e 0,35 sul telefono. A ogni fotogramma usa la profondità per scurire i punti di contatto, per esempio sotto una gronda, e velare i rilievi più lontani. Su desktop usa un bersaglio HDR se disponibile. I riflessi sull'acqua dipendono da ciò che è visibile sullo schermo e sfumano ai bordi. Da Ponte Alarico si possono confrontare `?view=16,241.5,-423,173,-20&hud=0` verso la confluenza e `?view=16,241.5,-423,6,-20&hud=0` verso nord.

Su telefono il gioco riduce da 24 a 6 i campioni per le ombre di contatto e usa il riflesso del cielo sull'acqua. Evita il multisampling e il caricamento delle due mappe di normali. Le texture pesano in totale 991.364 byte su desktop e 857.226 byte su telefono. Durante il volo tutti i dati vengono letti dallo stesso sito.

## Rigenerare le texture

I WebP necessari al gioco sono già in `public/data/`. Per rigenerarli esegui questi comandi dalla radice dopo `npm ci`. Serve lo stesso browser usato per il [collaudo](prova-di-volo.md). La compressione WebP può variare con la versione del browser.

```sh
dir=.cache/foto/assets
mkdir -p "$dir"
base=https://dl.polyhaven.org/file/ph-assets
sky=kloofendal_48d_partly_cloudy_puresky_4k.hdr
curl -fsSL "$base/HDRIs/hdr/4k/$sky" -o "$dir/$sky"
for texture in roof_09 medieval_wall_02 worn_mossy_plasterwall grass_path_2
do
  file=${texture}_diff_1k.jpg
  curl -fsSL "$base/Textures/jpg/1k/$texture/$file" -o "$dir/$file"
done
for texture in roof_09 medieval_wall_02
do
  file=${texture}_nor_gl_1k.jpg
  curl -fsSL "$base/Textures/jpg/1k/$texture/$file" -o "$dir/$file"
done
file=island_tree_03_leaves_diff_1k.png
curl -fsSL "$base/Models/png/1k/island_tree_03/$file" -o "$dir/$file"
node scripts/textures.mjs "$dir"
```

## Le due pavimentazioni dei corsi

Verifica del 26 dicembre 2026. Entrambe le trame sono procedurali. Le foto servono a leggere il disegno e il rapporto fra le dimensioni delle pietre.

- **Corso Telesio.** Negli scorci di Lupo silano 1914 datati [12 ottobre 2015](https://commons.wikimedia.org/wiki/File:Corso_Telesio_-_Cosenza.jpg) e [5 aprile 2020](https://commons.wikimedia.org/wiki/File:Corso_Telesio_Cosenza.jpg) su Wikimedia Commons (CC BY-SA 4.0) si vedono una fascia di ciottoli, due file di cordoli e lastre rettangolari sfalsate ai lati. In `src/walk/paving.ts` la fascia centrale segue le curve del tracciato. La stessa trama fornisce le sole lastre al percorso lungo il fiume e alla piazza del Rendano. La larghezza dell’acciottolato (circa 1,5 m), la posizione delle griglie e la continuità del disegno lungo il Corso sono stime. Le date sono quelle indicate su Commons, lo scatto con le luminarie potrebbe essere precedente.
- **Corso Mazzini.** Nelle foto di Benjamin Smith dell’8 marzo 2026 (CC BY-SA 4.0) si distinguono [gli archi di porfido davanti al Dalí](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_3.jpg) e [i riquadri e la fascia tattile vicino al Modigliani](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_4.jpg). Nel [modello del MAB](places/mab.md) i cubetti da circa 10 cm hanno fughe chiare, le lastre più grandi hanno fughe scure e i tratti tattili sono scanalati. Il dettaglio si attenua in lontananza. Il passo degli archi, le tinte e la forma dei riquadri sono stime.

Dopo la build si possono controllare le curve, le soglie e la fascia tattile con `node scripts/views.mjs .cache/viste "telesio=piedi:184" "curva=piedi:310" "duomo=piedi:471" "mazzini=-321,234.75,-646,339,-17"`.

| Vista | Prima | Dopo |
|---|---|---|
| Corso Telesio, a 310 m dalla partenza a piedi | [Lastre](volo/telesio-prima.jpg) | [Ciottoli e lastre laterali](volo/telesio-dopo.jpg) |
| Corso Mazzini, davanti al Modigliani | [Porfido](volo/porfido-prima.jpg) | [Archi, cornici e percorso tattile](volo/porfido-dopo.jpg) |
