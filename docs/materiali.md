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

`scripts/colori.py` scrive la prima lettura del centro e del Corso nei campi `cover`, `sheet` e `wall` di `public/data/buildings.json`. [Le schede](edifici.md#schede-degli-edifici) completano questi dati e portano il campionamento alle altre quattro zone.

**Tetti, dall'alto.** Per ogni sagoma lo script legge il colore mediano sull'[ortofoto AGEA del giugno 2024](https://geoportale.agea.gov.it/), CC BY 4.0, a circa 0,46 m per pixel. Scarta bordi, lucernari e ombre. L'immagine dista dalle sagome fino a 8 m e lo scarto cambia da zona a zona: lo script lo trova confrontando i contrasti dell'immagine con i contorni degli isolati, ogni 50 m. Per controllarlo a vista esegui `uv run --script scripts/colori.py .cache/verifica.png`.

| Tetti del centro e del Corso alla prima lettura | Numero |
|---|---:|
| Coppi | 2.188 |
| Lamiere, guaine e terrazze, cioè tetti grigi, bianchi o rosso scuro uniforme | 1.142 |
| Campione insufficiente | 142 |

Il secondo passaggio lavora in finestre di 600 m, includendo i contorni vicini per l’allineamento. Cerca spostamenti fino a 10 m per asse e lascia senza campione le zone senza una correlazione positiva. All’interno del contorno, esclusi i cortili, scarta una fascia larga due pixel della griglia da 40 cm, ridotta a uno se rimangono meno di dodici pixel. Occorrono comunque dodici pixel interni. Fra il 30° e l’85° percentile di luminanza esclude anche quelli più scuri di metà del valore superiore o sotto 0,07 in luce lineare. La mediana sui sei o più pixel rimasti attenua l’effetto di ombre e lucernari. Un tetto interamente in ombra può ancora trarre in inganno il filtro.

Questo passaggio recupera 18 letture in centro. Nell’intera scena si leggono 14.212 coperture su 15.033. Per le altre 821 si usano tinte stimate in base a forma del tetto, uso ed epoca. Il colore proviene dall’ortofoto AGEA 2024 usata per il centro. Le viste del 2025 servono per i confronti puntuali con le sagome.

**Taratura.** L'ortofoto è più chiara e più azzurra di come i tetti si vedono dal colle. I tre fattori `HAZE` avvicinano i tetti a quelli della [foto da corso Vittorio Emanuele II](https://commons.wikimedia.org/wiki/File:Cosenza,_veduta_da_corso_vittorio_emanuele_II,_05_duomo.jpg), ripresa con la stessa ora nel gioco: 12:15 del 15 febbraio 2023, dal GPS. Sono una scelta su una sola foto.

| Media dei tetti in luce lineare, stessa inquadratura e stessa ora | Rosso | Verde | Blu | Rosso/verde | Verde/blu |
|---|---:|---:|---:|---:|---:|
| Foto | 0,251 | 0,194 | 0,157 | 1,29 | 1,24 |
| Gioco, prima | 0,277 | 0,169 | 0,115 | 1,64 | 1,47 |
| Gioco, dopo la taratura iniziale | 0,284 | 0,215 | 0,170 | 1,32 | 1,26 |

**Coppi.** Lo shader dei coppi moltiplica ogni tinta per l'arancio della texture, quindi anche un grigio diventava arancio. `tileTint` in `src/materials.ts` compensa: `cover` è il colore che si deve vedere. Nei tetti poco saturi, che sono i più vecchi, il tono cambia di più da coppo a coppo. Per i tetti dei monumenti usa la finitura `tiles` di `paint` in `src/places/kit.ts`. La finitura `roof` resta per le zone non ancora lette.

**Muri, dalle foto.** `scripts/colori_muri.json` contiene 76 muri. Per 73 di essi, riconosciuti in 18 foto, la voce riporta il colore letto (`lettura`), la luce e la certezza. `colore` è la tinta da usare nel gioco. Per le prime 45 letture i fattori fra i due valori sono scelti perché San Domenico, San Francesco d'Assisi e il seminario, già tarati, risultino come nella stessa foto. Le 28 aggiunte il 30 dicembre 2026 seguono invece il [metodo del censimento](prospetti.md#tinte-contate-sulle-foto), con cinque eccezioni. A San Gaetano (due muri) e al Santissimo Salvatore casa e chiesa hanno la stessa luce diffusa, e la lettura diretta usciva troppo scura o senza il tono crema: `colore` è la tinta già data alla chiesa, moltiplicata per il rapporto fra le due letture. La casa a fianco di Palazzo Valdesi segue la stessa regola: ha la tinta del palazzo, moltiplicata per il rapporto fra le due letture. La casa bassa accanto a San Domenico conserva `#dacab5`, la tinta che aveva prima: quella ricavata dalla foto usciva pesca al sole e due giudizi alla cieca hanno preferito la precedente. Tre muri senza una foto utilizzabile hanno solo una `nota`, «indicata dalla verifica»: chi ha confrontato gioco e foto ne ha descritto il colore a parole e la tinta è una stima. Delle 127 parti con un colore proprio, 66 sono misurate, 51 lo ereditano dallo stesso prospetto e dieci sono stime, da muri in ombra o da una nota. Le altre case usano una [tavolozza per epoca](places/facciate-per-epoca.md).

Per aggiungere un muro scrivi la voce con l’ID della sagoma in `scripts/colori_muri.json` ed esegui `uv run --script scripts/colori_generati.py --letture`. Il comando copia i colori su tutte le parti della facciata, senza toccare gli altri dati e senza il parquet EUBUCCO. Se l’attribuzione alla sagoma è incerta, lascia la stima.

**Limiti.** Una sagoma può contenere più case vere: il colore è quello della parte più estesa. Su dodici tetti riconosciuti anche nella foto dal colle, i coppi coincidono in otto casi su otto e le lamiere in uno su quattro: quelle piccole si perdono nella media. I muri in ombra nella foto sono stime.

La veduta di Smith dell’8 marzo 2026 mostra un greto in parte esposto. Nel gioco l’acqua bassa lascia intravedere il fondo su una fascia più ampia e rende più leggibile il passaggio fra greto asciutto e acqua. Le onde condividono la fase alla confluenza, mentre la schiuma segue la direzione di ciascun alveo e le briglie rilevate. L’ampiezza della fascia trasparente è stimata. Per calibrare il livello stagionale servono foto comparabili dello stesso tratto dei due fiumi. [Foto della confluenza, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Cosenza_-_Confluence_of_Busento_and_Crati.jpg) · [Studio regionale](https://www.regione.calabria.it/wp-content/uploads/2024/12/2_CZ372_Studio-Impatto-Ambientale-parte-2.pdf)

## Resa durante il volo

La posizione del sole è calcolata per Cosenza in `src/sun.ts` dall’ora scelta con il cursore, sulle 24 ore del 22 aprile. Le misure qui sotto sono alle 9: il sole a est (azimut 101°, altezza 32°) illumina il colle e le facciate viste dalla confluenza, che a mezzogiorno restano in controluce. Il cielo ruota perché il punto più luminoso del panorama abbia lo stesso azimut del sole. La sua altezza nel panorama resta di 48°.

Con il sole basso la luce attraversa più aria e diventa più calda e più debole. L’esposizione compensa in parte, come farebbe una fotocamera. L’intensità del sole, la luce diffusa e la compensazione sono state scelte a occhio confrontando le facciate in ombra con le foto di Piazza Kennedy, del Duomo e di Ponte Alarico. La densità della foschia resta una stima visiva.

**Confronto con foto datate.** `?ora=12:30&giorno=2026-03-08` riproduce il sole di un’altra data. Per la foto di Benjamin Smith alla confluenza, scattata l’8 marzo 2026 alle 11:30:28 UTC, il calcolo dà un azimut di 188,83° e un’altezza di 45,56°. Dieci coppie del [manifesto dei confronti](riferimenti/confronti/issue-61.json) hanno in `scatto` l’ora ricavata dal GPS della foto. [Foto e metadati GPS](https://commons.wikimedia.org/wiki/File:Cosenza_-_Confluence_of_Busento_and_Crati.jpg#Metadata)

**Toni.** La curva finale in `expose` di `src/daylight.ts` è scelta sulle 24 coppie del [metro](strati/README.md): stessa inquadratura, stessa ora, escluso il quarto superiore dell’immagine, quasi tutto cielo. Prima il gioco aveva neri troppo chiari, luci spente e colori più carichi delle foto.

| Media sulle 24 coppie | L 5% | L 25% | L 50% | L 75% | L 95% | Deviazione di L | Croma |
|---|---:|---:|---:|---:|---:|---:|---:|
| Foto | 9,9 | 30,8 | 49,5 | 66,9 | 84,9 | 23,6 | 12,4 |
| Gioco, prima | 20,7 | 40,4 | 54,8 | 65,8 | 81,8 | 18,6 | 15,8 |
| Gioco, con i nuovi strati | 16,5 | 34,6 | 48,6 | 62,3 | 78,4 | 19,2 | 14,2 |
| Gioco, con la nuova curva | 14,6 | 33,9 | 50,4 | 66,7 | 84,0 | 21,7 | 12,2 |

**Sporco degli intonaci.** La texture `patina.webp` varia la tinta dei muri. Nello shader è divisa per la propria media, così aggiunge macchie senza scurire tutta la città: prima moltiplicava gli intonaci in media per 0,60 nel rosso e nel verde e per 0,54 nel blu.

Il gioco calcola le ombre dirette per una zona alla volta. Le ridisegna quando si cambia zona e, mentre si sposta il cursore, al massimo ogni 0,12 secondi sul computer e 0,35 sul telefono. A ogni fotogramma usa la profondità per scurire i punti di contatto, per esempio sotto una gronda, e velare i rilievi più lontani. Su desktop usa un bersaglio HDR se disponibile. I riflessi sull'acqua dipendono da ciò che è visibile sullo schermo e sfumano ai bordi. Da Ponte Alarico si possono confrontare `?view=16,241.5,-423,173,-20&hud=0` verso la confluenza e `?view=16,241.5,-423,6,-20&hud=0` verso nord.

Su telefono il gioco riduce da 24 a 6 i campioni per le ombre di contatto e usa il riflesso del cielo sull'acqua. Evita il multisampling e il caricamento delle due mappe di normali. Le texture preparate qui pesano in totale 1.212.076 byte su desktop e 1.077.938 byte su telefono. Durante il volo tutti i dati vengono letti dallo stesso sito.

Con sei campioni si vedeva un reticolo scuro attorno ai balconi. Ora sul telefono il gioco salva l’ombra in una texture a un solo canale (R8) e la filtra prima di applicarla al colore. Quattro letture bilineari coprono un quadrato di 3 × 3 pixel. Dove la profondità cambia bruscamente, il filtro si restringe per tenere separati il parapetto e il muro retrostante. Il costo aggiuntivo è una chiamata di disegno e un byte per pixel alla risoluzione di rendering.

Per ripetere il confronto [prima](volo/ombre-balconi-prima.jpg) e [dopo](volo/ombre-balconi-dopo.jpg) usa `PHONE=1 node scripts/views.mjs .cache/viste "balconi=-566.09,263.9,-295.25,158.16,-7.4"`. Il collaudo touch verifica su un bordo uniforme che l’ombra resti visibile, che il primo piano resti chiaro e che non compaiano striature.

### Luce fra i palazzi e ombre vicine

In una strada stretta arriva meno luce dal cielo che in piazza. In fase di build `src/blocchi/volta.ts` misura, ogni 4 m e in 16 direzioni, quanto cielo resta visibile a 1,5 e a 10 m da terra fra gli edifici del gioco. Sotto i 30 m lo shader attenua la luce diffusa in proporzione, fino a circa il 40% dove il cielo non si vede. Il file pesa 2,4 MB compresso e arriva dopo l’avvio, con una dissolvenza di un secondo. Non contiene ombre del sole e quindi vale a ogni ora. Gli alberi non sono considerati.

I riquadri di terreno della città occupano meno di metà del rettangolo che li contiene. Per questo le due texture sono divise in pagine da 32 caselle, e una tabella in un angolo della prima dice dove sta ciascuna. Dentro i riquadri resta un valore ogni 4 m. Fuori, dove non si vola, una pagina copre un’area 2 o 4 volte più larga e contiene le medie. Un nuovo riquadro in `src/estensioni.json` aggiunge solo le proprie pagine.

La luce riflessa dal suolo è più neutra e più scura di prima: colorava di arancio i soffitti dei balconi.

Una mappa sola per le ombre di un intero quartiere ha pixel di circa 0,3 m sul computer e 0,8 m sul telefono. Una seconda mappa segue la camera, con pixel di 5 cm entro 56 m da chi cammina sul computer e di 8 cm entro 40 m sul telefono. Sul computer si allarga salendo di quota, sul telefono in volo si spegne. Si ridisegna solo dopo uno spostamento di circa un quinto del raggio.

Ogni materiale può usare al massimo 16 texture, il limite di molti telefoni e portatili: `npm run check:flight` lo controlla. Le mappe delle ombre e del cielo ne occupano quattro, tre sul terreno.

La grana delle [strade](places/strade.md) deriva da [Asphalt 02 di Rob Tuytel](https://polyhaven.com/a/asphalt_02). La scena usa due scale della stessa trama, con un lato di 768 pixel su desktop e 384 su telefono. La segnaletica viene disegnata in metri sul terreno.

### Linee scure sui lastricati

L’occlusione ambientale di `src/daylight.ts` ricava la direzione delle superfici dalla profondità dei pixel vicini. Prendeva per muri i dislivelli di un centimetro fra lastre e gli scalini di profondità lungo le pieghe del terreno, e disegnava linee nere tratteggiate. Ora su ogni asse sceglie il lato in cui tre pixel stanno sullo stesso piano. Costa otto letture della profondità per pixel, prima quattro, e nessun triangolo.

I lastricati di `src/superfici.ts` stanno sopra il terreno grazie a uno spostamento verso la camera di due millesimi della distanza. Non rimettere `polygonOffset`: dipende dalla pendenza e riporta gli scalini.

I corsi di pietra e di mattoni di `src/materials.ts` seguono la normale del vertice. Le derivate nello shader, lontano dall’origine, oscillavano di metri e trasformavano le lastre in una grana da cemento.

## Rigenerare le texture

I WebP necessari al gioco sono già in `public/data/`. Per rigenerarli esegui questi comandi dalla radice dopo `npm ci`. Serve lo stesso browser usato per il [collaudo](prova-di-volo.md). La compressione WebP può variare con la versione del browser.

```sh
dir=.cache/foto/assets
mkdir -p "$dir"
base=https://dl.polyhaven.org/file/ph-assets
sky=kloofendal_48d_partly_cloudy_puresky_4k.hdr
curl -fsSL "$base/HDRIs/hdr/4k/$sky" -o "$dir/$sky"
for texture in roof_09 medieval_wall_02 worn_mossy_plasterwall grass_path_2 asphalt_02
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
