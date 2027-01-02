# Città a blocchi

La città si costruisce in Node quando si genera il sito. Il gioco scarica blocchi già pronti e tiene in memoria quelli attorno al giocatore. I palazzi restano descritti come dati e codice in `src/`: i blocchi non si ritoccano a mano e non stanno nel repository.

## Dalla sorgente al gioco

| Passo | Dove | Che cosa fa |
|---|---|---|
| Costruzione | `src/citta.ts` | Assembla terreno, edifici, luoghi e arredi in una scena di Three.js. |
| Versioni lontane | `src/blocchi/lontano.ts` | Semplifica i modelli per le viste da lontano. |
| Scrittura | `src/blocchi/scrivi.ts` | Divide le mesh in blocchi e scrive l'indice con materiali, texture e soglie. |
| Collisioni | `src/blocchi/impacchetta.ts` | Scrive il rilievo comune e divide ostacoli e superfici pedonali in settori. |
| Strade | `src/blocchi/strade.ts` | Divide la tavola dei tratti, dei cigli e dei piazzali in settori. |
| Luci della notte | `src/lampade.ts` | Raccoglie i lampioni dei modelli, ne stima altri lungo le vie abitate e lungo le strade oltre il limite di volo, e aggiunge le luci dei paesi attorno. |
| Texture dipinte e mappa | `scripts/tele.mjs`, `src/mappa.ts` | Dipinge intonaci, insegne e mappa con caratteri inclusi nel progetto. |
| Lettura | `src/blocchi/lettore.ts` | Scarica e decodifica i file in un worker. |
| Flusso | `src/blocchi/flusso.ts` | Sceglie quali blocchi chiedere, mostrare e liberare. |
| Dettaglio delle texture | `src/blocchi/pagine.ts` | Carica le pagine vicine su computer e le libera quando escono di vista. |

`npm run build` prepara la città, stampa il tempo impiegato per profilo e conserva i risultati in `.cache/citta/`. La build successiva li riusa finché sorgenti e dati coincidono. Lo stesso vale per `npm run dev`, che ricarica la pagina quando cambia un file della città. Per avere solo i file usa `node scripts/citta.mjs <cartella> [telefono|computer]`.

Se una sorgente è cambiata la città si ricostruisce, ma ciò che dipende solo dal proprio ingresso si riprende da `.cache/riuso/`: tavole e pagine codificate, blocchi compressi, cielo fra le case. La chiave è l'impronta di pixel o numeri, codice e versione del codificatore, quindi il risultato è identico byte per byte. La cartella è una sola, nel checkout principale, anche quando la build parte da un worktree: ogni file si scrive a parte e si rinomina alla fine, quindi più build possono usarla insieme. Alla fine di ogni build si tolgono i file fermi da 30 giorni, poi i meno recenti oltre i 3 GB. Una città completa ne occupa circa 230 MB. Per svuotarla cancella `.cache/riuso/`: la build successiva la riempie di nuovo. `SENZA_RIUSO=1` ricalcola tutto, `RIUSO=<cartella>` ne usa un'altra. Il 30 dicembre 2026 la versione da computer è passata da 80 a circa 50 secondi.

Per vedere un solo tratto in pochi secondi usa [`npm run tratto`](foto-citta/README.md#anteprima-del-tratto).

Telefono e computer hanno due versioni diverse. I nomi dei file dipendono dal contenuto: due versioni del sito non si mescolano nella cache, e un edificio nuovo cambia solo il proprio blocco e il primo.

## Aggiornamenti nelle app

La build pubblica `citta/telefono-v3.json` insieme ai file che servono al sito. Il manifesto elenca l’indice del profilo telefono, i blocchi, i settori, le texture e tutti gli altri dati letti dal gioco, con dimensione e impronta di ogni file. Le build iOS e Android includono lo stesso manifesto per la loro copia della città. Il sito pubblica anche `citta/telefono-v2.json` con i file unici di collisioni, alberi e strade per le app precedenti.

Quando il gioco è pronto e c’è connessione, l’app legge il manifesto dal sito pubblico. Riusa i file inclusi nel pacchetto e quelli già salvati sul dispositivo. Verifica e salva in IndexedDB i file che mancano. Attiva il nuovo insieme solo dopo averli salvati tutti. Il gioco in corso continua a usare la versione con cui è partito. Al prossimo avvio, anche offline, l’app usa la nuova città. Se il download si interrompe, i file già salvati si riusano al prossimo tentativo.

Per pubblicare una modifica ai modelli basta la normale pubblicazione del sito. Se cambi in modo incompatibile il formato dei dati, le coordinate di gioco o gli argomenti delle ricette dei materiali, incrementa `cityFormat` in `src/blocchi/manifesto.ts` e distribuisci una nuova app. Le app precedenti continuano a usare l’ultima città compatibile salvata o quella inclusa.

## Come si dividono le mesh

- Una mesh con `userData.range` va nel blocco del quadrato in cui si trova: 250 m di lato per ciò che si vede entro 500 m, 500 m o 1 km per le distanze maggiori.
- Un modello di luogo senza soglie ne riceve una dalla build: completo entro 450 m sul telefono e 540 m sul computer, semplificato oltre. Lo scarto della versione lontana resta sotto un pixel.
- Le versioni lontane, i terreni e i fiumi visti da lontano vanno nel **primo blocco**, che resta sempre in memoria. Tienilo leggero: è ciò che tutti scaricano prima di partire. La build ne stampa il peso.
- Ogni **soglia** dell'indice è una distanza da una zona. Più vicino si vede la versione completa, ma solo quando tutti i suoi blocchi sono arrivati. Prima resta quella lontana.
- Le geometrie ripetute in tutta la città, come le auto, stanno una volta sola nel primo blocco.
- I blocchi con oggetti che fanno ombra, e la cui versione lontana non ne fa, restano in memoria finché la luce li raggiunge.
- `userData.reach` può assegnare alle mesh del blocco un anticipo `ask` e una distanza di rilascio `drop`, in metri oltre la soglia di visibilità. I [rilievi dei prospetti](prospetti.md#rilievo-da-vicino) usano 50 e 80 m sul telefono, 100 e 230 m sul computer. `userData.square` rimpicciolisce il quadrato del blocco, `userData.block` dà un nome comune alle mesh che pescano dagli stessi vertici e vanno scaricate insieme.

Sul telefono `distant()` in [lontano.ts](../src/blocchi/lontano.ts) aggiunge altri passaggi. Da lontano ogni modello prende il colore medio della propria superficie, così quelli di un quadrato diventano un solo disegno. A 600, 855, 1.500, 2.200 e 3.300 m le versioni lontane si riuniscono in quadrati sempre più grandi. Le singole escono dal primo blocco e si caricano solo vicino. Le file di balconi si dividono in celle con una versione semplice oltre 70 m.

Ogni mesh del blocco conserva anche il suo ingombro nel mondo. Prima di disegnare la scena si escludono gli ingombri fuori dall’inquadratura, con 10 cm di margine per l’arrotondamento delle coordinate. Il passaggio delle ombre usa il volume visto dalla luce e solo gli oggetti che proiettano ombre. Una casa alle spalle del giocatore può ancora fare ombra sulla strada davanti a lui.

## Che cosa si carica all’avvio

Il primo blocco contiene la città vista da lontano. Entro 120 m l’avvio aspetta i dettagli nelle inquadrature di partenza e quelli che servono alle ombre. Aspetta anche i blocchi piccoli inquadrati entro 180 m, come quelli con i parapetti dei ponti. Durante il volo la coda dà priorità ai blocchi inquadrati e a quelli vicini. Se un blocco tarda resta visibile la versione semplificata. Il gioco lo richiede di nuovo dopo 15 secondi, poi a intervalli più lunghi. Se manca il primo blocco il gioco propone di riprovare.

- **Ortofoto.** Per le zone lontane l’avvio usa anteprime WebP di 512 pixel sul lato lungo. Avvicinandosi carica l’ortofoto completa. Sul computer la valle usa inizialmente la texture del telefono e passa alla risoluzione piena dopo il primo fotogramma. Erba e montagne cominciano a scaricarsi quando il gioco è pronto.
- **Alberi e strade.** Gli alberi sono divisi in quadrati di 768 m. I disegni di strade, stalli e piazzali sono divisi in quadrati di 512 m. I tracciati delle vie da lontano restano in una tabella comune. I settori delle strade sostituiscono le voci nelle stesse posizioni delle tabelle, così una strada mantiene cigli e segnaletica da una parte all’altra del confine.
- **Collisioni.** Il rilievo, i fiumi e i profili dei ponti sono comuni. I contorni, le scale, i tronchi e i marciapiedi sono divisi in quadrati di 640 m con sovrapposizione ai bordi. Il gioco anticipa la richiesta lungo il percorso. Per partire da un punto scelto aspetta il settore necessario e, a piedi, quelli entro la distanza usata per trovare un punto libero.

Con `?check=1` il gioco aspetta i dettagli per rendere confrontabili le catture. Per catturare il primo fotogramma dell’avvio normale usa `node scripts/views.mjs <cartella> "volo=avvio" "mappa=avvio:mappa3d"`. [Misure di avvio](prova-di-volo.md#caricamento-progressivo-allavvio)

## Passaggi di dettaglio

La distanza `range` resta il limite esterno del modello vicino. Negli ultimi metri prima di quel limite, `Blocks.seen` calcola la quota di pixel del modello vicino con una curva `smoothstep`. La fascia misura il doppio della radice della distanza in metri, al massimo metà della distanza. Per esempio, a 18 m è larga circa 8,5 m, a 400 m è larga 40 m. Se il giocatore vede già il sostituto quando arriva il blocco, il dettaglio entra in 320 ms.

Le due versioni condividono la stessa soglia. Il modello con `range` prende i pixel sotto la quota, quello con `beyond` i rimanenti. Un modello intermedio deve rispettare entrambi i limiti. Per auto e accessori conta anche la posizione dell'istanza, comune ai suoi modelli, così le auto della stessa fila cambiano in momenti diversi. La mappa delle ombre continua a usare un solo modello.

Durante il passaggio [sfuma.ts](../src/blocchi/sfuma.ts) riusa copie dei materiali con le stesse texture e un intervallo di pixel per ciascuna. Le varianti si compilano all'avvio insieme agli altri shader. Fuori dalla fascia torna il materiale originale. [Misure e confronto dei fotogrammi](prova-di-volo.md#continuità-in-volo)

## Ombre sul telefono

La mappa larga copre 1,5 km con pixel da un metro, quella nitida 80 m attorno a chi sta sotto i 9 m di quota. `userData.shadow` dice in quale delle due entra una mesh: `'sharp'` solo nella nitida, `'wide'` solo nella larga, niente in entrambe. La build lo assegna da sola: ciò che si vede entro 600 m va nella nitida, e al suo posto la larga prende la versione lontana. Un blocco resta in memoria finché la luce lo raggiunge soltanto se serve alla mappa larga. Le mesh con `solid: true` fanno eccezione, perché contengono muri veri anche se si vedono solo da vicino. Il terreno ha una versione apposta, abbassata di 1,75 m, che non si vede mai.

[ombre.ts](../src/ombre.ts) disegna le mappe su un palco a parte, con la sola luce interessata. Dopo un salto la mappa larga si rifà subito. In volo si prepara a gruppi di al massimo 32 mesh per fotogramma, accanto a quella in uso, e le due si scambiano alla fine: finché `shade.busy` è vero la luce non si sposta. Le mappe sono texture di profondità confrontate dalla GPU, a 16 bit sul telefono e a 24 sul computer. Il colore che WebGL chiede accanto alla profondità non serve a nessuno: le due mappe larghe condividono lo stesso. Per provare un cambiamento usa `ombre:` in `scripts/views.mjs` e `scripts/continuita-check.mjs`.

## Materiali e shader

Un blocco contiene numeri, non funzioni. Per questo:

- Cambia uno shader solo con `patch()` di `src/ricette.ts`, che gli dà un nome. Il materiale annota nome e argomenti, e il gioco ripete la modifica. Le modifiche stanno in moduli che il gioco può caricare senza i costruttori: `src/materials.ts`, `src/superfici.ts`, `src/suolo.ts` e `src/duomo/selciato.ts`.
- I valori condivisi fra shader, come il tempo dell'acqua o le ortofoto, passano da `uniform(nome)`, assegnati in `onBeforeCompile`. Three.js clona invece le uniformi aggiunte a `ShaderLib`: un valore che cambia resterebbe fermo e una texture ripartirebbe intera per ogni materiale. `shareWithLit()` di `src/cielo.ts` li condivide.
- Sul telefono il suolo si disegna dopo il resto della città e le campate appena prima (`cheapFirst` in `src/ripresa.ts`), perché costano di più per pixel. Seguono le montagne e il cielo, che resta sul piano più lontano. Ciò che sta alla stessa quota del suolo deve essere sollevato o tirato verso l'occhio, come le pavimentazioni.
- Nello shader del suolo `SHOWS(metri)` salta sul telefono i dettagli più piccoli del pixel. Usalo per ogni nuovo segno di usura.
- Non usare `onBeforeRender` nelle mesh della città.
- Le luci puntiformi stanno nell'indice e restano sempre accese. Ognuna pesa su tutti i pixel della scena: usane poche. Quelle della notte, circa 21.000, passano invece da `accendi()` di `src/lampade.ts` e stanno nel file `luci`, che il gioco scarica quando fa buio (117 kB).

La build si ferma se trova uno shader modificato senza ricetta, un tipo di materiale o di oggetto che il gioco non sa leggere, una funzione su una mesh o coordinate non valide.

## Pagine di dettaglio su computer

Per una tavola a colori sRGB usata solo da vicino, imposta `texture.userData.local = true` sulla `map` del materiale. Usa una tela o un’immagine WebP di `public/data/` con entrambi i lati multipli di quattro. Raggruppa le superfici vicine nella stessa tavola con margini fra i ritagli e usa le stesse UV per tutti i livelli. Le [insegne](../src/places/ovest/insegne.ts) riempiono una tavola da 1024 × 1024 per zona prima di aprirne un’altra. Le ortofoto usano il caricamento per zona descritto sopra.

Su computer la build crea un’anteprima WebP a un quarto del lato e una pagina KTX2 UASTC con i livelli fino a 1 × 1. Ribalta la tavola prima di comprimerla per allinearla all’anteprima. Per il timpano del Duomo entrambe le versioni derivano dal [campione di Benjamin Smith, CC BY-SA 4.0](../public/data/README.txt). Sul telefono la build conserva le tavole originali e omette `pages` dall’indice.

Ogni voce di `pages` indica il file, le dimensioni, la texture da sostituire e i blocchi che la usano. Per ogni blocco la build registra il volume che racchiude le sole superfici interessate. Le copie lontane e quelle riservate alle ombre non richiedono dettagli. Un blocco caricato conta fra gli utilizzatori della pagina entro 160 m da quel volume. Per evitare scaricamenti ripetuti sul confine, smette di contare a 240 m o quando il blocco viene liberato.

Il primo fotogramma usa le anteprime. Poi il gioco serve prima le pagine più vicine, con al massimo due letture e decodifiche in corso e un caricamento sulla GPU per fotogramma. Finché il dettaglio manca, anche in caso di errore, la stessa mesh mostra l’anteprima. Dopo un errore il gioco attende 15 s prima di riprovare. Un ritorno rapido riusa la richiesta in corso. Se la pagina non serve più quando arriva, viene scartata. Dopo il caricamento restano solo i livelli nella GPU. All’uscita dell’ultimo utilizzatore si ripristinano le mappe di partenza e si libera la texture. Quando non rimangono pagine richieste o letture in corso si chiudono anche i worker.

Il limite è **16 MiB per le pagine di dettaglio**. La prenotazione tiene conto anche dei livelli finali che occupano almeno un blocco di 4 × 4 pixel da 16 byte. Per le superfici escluse dal limite resta l’anteprima. Il limite riguarda la GPU, esclude anteprime e memoria temporanea del transcodificatore ed è indipendente dai limiti del telefono.

Con `?check=1`, `window.sim.blocks.pages` espone i file e i riferimenti in `resident`, i byte residenti in `bytes` e la somma dei corpi KTX2 ricevuti in `transferred`. Quest’ultimo contatore include le risposte scartate e le letture dalla cache. Per i trasferimenti di rete usa anche le misure di `scripts/flusso-check.mjs`. Dopo la build esegui `node scripts/pagine-check.mjs` per provare condivisione, salti, ora del giorno, risposte tardive e server indisponibile. [Prove e capacità per risoluzione](prova-di-volo.md#pagine-di-dettaglio-su-computer)

## Formato dei file

Un file è un'intestazione JSON seguita da flussi di numeri, uno per tipo di attributo, compressi insieme con gzip. In ogni flusso gli elementi ripetuti diventano riferimenti, i numeri differenze dal precedente e i byte dello stesso peso stanno vicini (`src/blocchi/codice.ts`). Sulla stessa città pesa il 22% in meno di meshopt con gzip e non richiede WebAssembly. Meshopt resta nella build, per ordinare i triangoli e semplificare le versioni lontane.

Prima della scrittura posizioni e coordinate delle texture si arrotondano a ciò che si distingue dalla distanza minima di vista: 1 mm da vicino, 16 mm oltre 200 m.

Per una campata delle facciate generate, `packWall` in `scrivi.ts` usa 20 byte per vertice fra descrizione, coordinate e colore. I quattro interi da 24 bit di `prospetto.ts` occupano tre parole da 32 bit (`bay:12`). I due valori in metri conservano il passo di 1/8192 m di `trim`. I 16 bit bassi di ciascuno vanno in `uv:4`, gli altri quattro in ciascuna metà del quarto byte di `color:4`, già riservato per l’allineamento. `wallHi` legge quel byte dallo stesso buffer del colore. Lo shader ricostruisce i valori prima dell’interpolazione.

La build si ferma se la coordinata orizzontale esce dall’intervallo da 0 a 128 m o quella verticale da −32 a 96 m, estremi superiori esclusi. La build controlla anche che ciascuno dei quattro interi della campata stia in 24 bit. La prova in `tests/blocchi.test.mjs` copre i bordi e il superamento di entrambi i limiti.
