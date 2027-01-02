# Dalle fotografie a una strada riconoscibile

La [#156](https://github.com/CarloLucibello/Cosenza3d/issues/156) dice che cosa fare, in che ordine e con quali traguardi. Questa guida spiega come farlo con gli strumenti del progetto e che cosa va ancora costruito. I passi hanno gli stessi numeri della issue. [Metodo e numeri delle prove](prova.md)

## Con quale strumento

Le foto ricevute [si classificano da sole](../raccolta.md#decidere-che-cosa-mostra-una-foto) e `npm run raccolta` dice su quale fronte lavorare. La [Regia](../regia.md) serve per correggere un invio, rivedere i muri letti e scegliere le vie da fotografare. Le [prove](prova.md) sono state fatte con strumenti precedenti, che si leggono nel [commit f2e91d0](https://github.com/CarloLucibello/Cosenza3d/tree/f2e91d0/docs/foto-citta).

**Un buon punteggio non basta.** A San Gaetano la ricerca della fotocamera si dichiarava «sicura», ma gli estremi della chiesa cadevano a 79 px dal loro posto. Fidati di una posa quando la focale è nota, i punti stanno a distanze diverse, lo stesso dettaglio visto da due foto cade nello stesso punto del muro e la gronda di un secondo edificio torna con il [rilievo](../rilievo.md).

## 1. Fotografare le strade di prova

Per [piazza Loreto e via Misasi](loreto-misasi.md) ci sono due piante numerate, sei foto esaminate e otto viste di partenza del gioco. Nella Regia, cerca la via in **Raccolta** e apri **Prima delle riprese**. Le note indicano dove guardare. Per misurare un fronte servono ancora riprese sul posto.

| Che cosa manca | Come fotografare | Che cosa si ottiene |
|---|---|---|
| Un tratto senza foto | Riprendi un lato e poi l’altro, con angoli riconoscibili alle estremità | Punti comuni fra scatti vicini e copertura continua |
| Parte di un edificio | Riprendi il fronte, due scorci e il piano terra | Estremi del muro, profondità dei balconi, attacco al suolo |
| Un dubbio preciso | Inquadra il particolare, per esempio i due negozi fra due portoni, di giorno | Conferma recente di un particolare |
| Un portale, una scalinata | Fai 20–60 scatti da vicino, spostandoti intorno al soggetto | Una forma da ricostruire a parte |

- In strada bastano 2–3 m fra uno scatto e l’altro. Nei vicoli serve un passo più corto, per tenere il [75–80% di sovrapposizione](../riprese.md#sul-posto).
- Lascia lo zoom a 1×: con la stessa ottica per tutta la serie c’è un’incognita in meno.
- Per la verifica torna sul posto in un altro momento con il link [Seconda passeggiata](../regia.md#una-passeggiata-per-il-confronto) della Regia. Apri le foto solo dopo aver fissato le correzioni e salvato le viste di confronto.

## 2. Finire una strada

Completa prima tutto il tratto in forma semplice, poi rifinisci, come indica la [guida al realismo](../realismo.md). Giudica a tre distanze.

| Da dove | Che cosa deve corrispondere | Con che cosa si ottiene |
|---|---|---|
| In volo | Volumi, gronde, tetti, corti, alberi, tinte delle superfici grandi | LiDAR e ortofoto, controllati con viste dall’alto |
| Dal marciapiede opposto | Ritmo delle campate, balconi, rientri, persiane, zoccolo, vetrine | Misure in metri lungo il muro, con eccezioni per singola campata |
| A piedi | Soglie, vetri, giunti, macchie, insegne, scarichi, arredo | Geometria dove cambia il profilo, materiali e texture per il resto |

Carreggiata, marciapiedi e stalli sono [strati](../strati/README.md): correggi il dato dello strato, non il singolo punto. Nella scheda del luogo in `docs/places/` annota per ogni passaggio minuti umani, tempo degli agenti, calcolo ed esito.

## 3. Confrontare quattro metodi

Prima di iniziare congela elenco dei fronti, metri visibili, foto di lavoro, foto riservate, viste e soglie. Ogni metodo parte dallo stesso commit in un suo branch e non vede i risultati degli altri.

| Metodo | Da dove parte | Che cosa manca |
|---|---|---|
| **Lettore attuale** | La [Regia](../regia.md) | Legge un muro per gruppo di scatti. Restano fuori piano terra, logge e colori |
| **Mappa metrica locale** | COLMAP, già provato sul [portale del Duomo](../duomo-fotogrammetria.md) | Aggancio a sagome e LiDAR, più muri per foto |
| **Agente che si corregge** | [Passo 4](#4-lagente-che-si-corregge) | Trovare i punti sulla foto senza segnarli a mano. La posa si calcola con [un comando](#misurare-una-posa) |
| **Texture dalle serie** | [Passo 5](#5-texture-di-facciate-e-pavimenti), sulla geometria migliore | Raddrizzare fronti interi e piano stradale |

Per la mappa metrica:

- Confronta ogni scatto con pochi vicini, scelti per ordine della passeggiata, distanza e direzione. Per le foto web cerca prima i luoghi simili, poi i punti comuni. Con 10.000 foto un confronto completo sarebbe di 50 milioni di coppie. [Selezione in COLMAP](https://colmap.github.io/tutorial.html#feature-matching-and-geometric-verification) · [Localizzazione gerarchica](https://arxiv.org/abs/1812.03506)
- Usa gli stessi parametri ottici solo per scatti con lo stesso obiettivo, zoom e ritaglio.
- Aggancia il gruppo con alcuni spigoli e quote LiDAR e tieni gli altri per la verifica. Se lo scarto è sistematico, controlla sagoma e tetto: forzare le foto sul modello cancellerebbe le differenze da correggere.
- Aggiungi le foto nuove [alla mappa già fatta](https://colmap.github.io/faq.html#register-localize-new-images-into-an-existing-reconstruction).

Conta i risultati su **tutti** i fronti ripresi, compresi quelli senza esito. Per il giudizio alla cieca usa [`npm run metro`](../strati/README.md#il-metro) insieme alle foto riservate.

## 4. L’agente che si corregge

1. L’agente riceve sagoma, quote LiDAR, file che disegna il muro e foto del tratto, in copie senza GPS e con volti e targhe coperti.
2. Scrive o corregge la scheda e cattura il gioco **dalla stessa camera della foto**. Una posa misurata ha lo stesso formato delle [coppie di confronto](../riferimenti/README.md#ripetere-le-inquadrature-di-un-confronto): con `soloConfronto` non sposta gli alberi. Foto e cattura si sovrappongono, quindi uno spostamento si misura in metri. [Esempio a San Gaetano](prova.md#che-cosa-si-vede-con-la-camera-giusta)
3. Elenca le differenze dalla più grande, corregge e ripete, entro un numero massimo di giri.
4. Si confrontano la larghezza del muro con la sagoma e la gronda di un secondo edificio con il LiDAR. Se non tornano, la scheda si ferma. Se lo stesso scarto ricorre in più foto, il sospetto passa al modello.
5. Un secondo agente vede solo foto e catture, con la [traccia per la critica](../realismo.md#critica-indipendente), e decide se il risultato basta.

### Un giro

```sh
npm run riferimenti -- --scarica chiesa-di-san-gaetano-cosenza-01     # la foto, una volta sola
npm run ciclo -- gaetano-scala gaetano-piazza --nota "gronda e porta"
npm run ciclo -- --registro gaetano-scala                             # tempi e scarti dei giri fatti
```

Il comando costruisce il [tratto](#anteprima-del-tratto), cattura il gioco dalla camera di ogni foto e scrive in `.cache/ciclo/<giro>/` foto, gioco e sovrapposizione affiancati. Un giro su San Gaetano dura circa 20 s. Con `DIST=<build>` cattura una build già pronta. `.cache/ciclo/giri.jsonl` conserva ora, commit, durata di ogni passaggio e scarti, da cui vengono i tempi dei rapporti.

- **Posa misurata.** Se la foto è fra i [casi misurati](../verifica-fronti/isolati/README.md) si usa quella camera al posto dell’inquadratura del manifesto, e per ogni fronte si controllano larghezza e gronda. Un’incompatibilità ferma il fronte: niente quote, il motivo sullo schermo e uscita con codice 2. `--fronti id,id` limita il controllo.
- **Posa stimata.** Restano le immagini, da giudicare a occhio. Nessuno scarto in metri. Vale anche per il Castello, le cui pose sono misurate ma che non ha una sagoma fra gli edifici: le sue quote stanno in [una prova a parte](../../tests/castello.test.mjs).
- **Foto con le verticali raddrizzate.** L’asse ottico cade fuori dal centro. Indicalo nella camera come frazione della larghezza e dell’altezza, per esempio `"centro": [0.51, 1.04]`: lo usano catture, ciclo e rettifica.
- **Quote annotate.** Nel caso misurato, `livelli` elenca per ogni fronte i punti da ritrovare nel modello, con il pixel nella foto originale:

```json
"livelli": [{ "nome": "Gronda", "punti": [{ "tipo": "cima", "pixel": [487, 424] }, { "tipo": "cima", "pixel": [990, 172] }] }]
```

| `tipo` | Che cosa cerca nel modello, sulla stessa verticale |
|---|---|
| `cima`, `cuspide` | Sommità del muro, punto in cui si incontrano le due falde |
| `sporge`, `rientra` | Bordo in cui, salendo, la superficie viene più avanti o torna più indietro |
| `piano` | Sommità di ciò che sta davanti al muro, come un pianerottolo |

Più punti fanno una media, utile per il centro di un rosone o per una linea che in foto pende. Si cerca entro 1,5 m, o entro `finestra`. **Il bordo scelto può essere quello sbagliato**: le righe viola sul gioco mostrano dove è stato letto, quelle gialle la quota della foto. Una quota singola vale circa ±0,5 m, come spiega la [prova](prova.md#come-sono-state-misurate-le-quattro-pose).

#### Controllare le sezioni della strada

```sh
npm run riferimenti -- --scarica chiesa-di-san-gaetano-cosenza-01
npm run riferimenti -- --scarica chiesa-di-san-gaetano-cosenza-02
npm run ciclo -- gaetano-piazza gaetano-scala --sezioni=196.8,-112,176,-132.6
```

Con `--sezioni` indica due punti lungo l’asse della strada, `xA,zA,xB,zB` in metri locali, da A verso B. Per i tratti già preparati in Regia puoi passare `--sezioni="Piazza Loreto"` o `--sezioni="Via Riccardo Misasi"`. Usa le stesse coordinate in tutte le foto dello stesso tratto. Dove l’asse curva, dividi la via in tratti dritti.

Le tavole `*-sezioni.jpg` affiancano la foto alla stessa immagine con i punti del modello proiettati ogni metro. Azzurro al piede del cordolo lato strada, giallo alla sommità, arancio al bordo interno del marciapiede e rosa al piede delle sagome. `sezioni.json` conserva le progressive, le larghezze e i punti mancanti anche fuori campo. La quota di appoggio viene dal terreno della build. Il rialzo è quello nominale della striscia di marciapiede. I bordi speciali modellati a mano, come gradini e soglie, si controllano sulla cattura del gioco. Con `DIST` usa una build degli stessi dati delle sezioni.

La tavola richiede una foto con posa misurata e si ferma se larghezza o scala risultano incompatibili. Il giro segnala se il riscontro indipendente sulla scala è ancora incerto. La proiezione lascia fuori le sezioni senza dati e scarta i punti ripresi da terra dietro le sagome. Auto, vegetazione, gradini e altri ostacoli nella foto vanno giudicati a vista. Il numero di sezioni in campo serve a orientarsi. La verifica richiede un bordo riconoscibile e una seconda ripresa utile.

**Prova presso San Gaetano.** Sull’asse di via Giuseppe Marini Serra ci sono 31 sezioni in 29,27 m e solo la base dei muri è inquadrata. Dalla piazza compaiono 19 progressive. Davanti alle botteghe i punti seguono l’attacco al suolo, con una parte coperta dall’auto. Verso la scalinata la proiezione del piede della sagoma cade sui gradini in entrambe le foto: l’accesso va giudicato separatamente. Dalla scala entrano 8 progressive e il riscontro indipendente della scala è incerto. Il tratto dietro la chiesa, fra `230.4,-141.2` e `240.6,-134.8`, resta coperto dalle sagome.

![Basi dei muri proiettate in rosa sotto le botteghe e lungo la scalinata. I due cerchi bianchi indicano P7 e P8 letti sulla foto.](../volo/gaetano-piazza-sezioni.jpg)

La tavola mostra anche i due punti [annotati sulla foto](#misurare-uno-scarto-al-suolo) con `--misure-suolo`.

Foto di Superchilum del 1º maggio 2022. Originale e tavola con sovrapposizione distribuiti con licenza CC BY-SA 4.0. [Foto di San Gaetano su Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Gaetano,_Cosenza_02.jpg) · [Licenza](https://creativecommons.org/licenses/by-sa/4.0/)

A via Isonzo, `isonzo-clinica --sezioni=-447.04,-699.23,-424.32,-633.02` mette in campo il cordolo, parte del marciapiede e la base di alcune sagome. I segni si addensano nell’ultimo lembo dello scatto. Parcheggio e inquadratura alta impediscono di leggere la sezione completa anche con la scala compatibile. [Foto della clinica Santoro](../riferimenti/via-isonzo.json)

A Loreto il modello fornisce il cordolo destro ai metri 10 e 80, con marciapiede largo rispettivamente 1,50 e 1,22 m. Il cordolo sinistro resta incerto. In via Misasi, ai metri 20, 50 e 80, si proiettano i due cordoli della carreggiata di 9 m e il marciapiede largo 2,50 m sul lato della scuola. Per entrambi i tratti servono ancora foto con posa misurata. La prova aggiunge zero metri verificati. [Tratti e riprese da fare](loreto-misasi.md#cosa-riprendere)

#### Misurare uno scarto al suolo

```sh
npm run riferimenti -- --scarica chiesa-di-san-gaetano-cosenza-02
npm run ciclo -- gaetano-piazza --misure-suolo docs/foto-citta/gaetano-misure-suolo.json
```

Il [file delle annotazioni](gaetano-misure-suolo.json) indica l’asse, la tolleranza in metri scelta prima della lettura, la data e il metodo. Per ogni foto di lavoro lega il margine di posa in pixel all’impronta del catalogo. Per ogni punto annota la progressiva di `sezioni.json`, il lato guardando da A verso B, il bordo (`carreggiata`, `cordolo`, `marciapiede` o `muro`), il pixel originale, il margine del clic e il riferimento che lo rende riconoscibile. Per `muro` indica anche sagoma e lato. Un campo `rischio` può descrivere un dubbio sul punto, per esempio un giunto coperto in parte.

Sulla tavola il cerchio bianco marca il pixel letto, collegato al punto proiettato dal modello. `riscontri-suolo.json` conserva le annotazioni, l’autore, la fonte e la data della foto, la posa, i pixel di scarto, la stima in metri e il suo intervallo. Restano senza misura i punti fuori campo, coperti dalle sagome o privi del bordo atteso, e le foto senza una posa misurata utilizzabile.

Lo scarto in pianta assume la quota del bordo del modello. Il programma interseca il raggio del pixel con quel piano orizzontale, poi ripete il calcolo ai quattro angoli del quadrato dato dalla somma dei margini di clic e di posa. L’incertezza in metri è la distanza massima di quegli angoli dal punto letto. L’intervallo dello scarto si allarga di questa distanza in entrambe le direzioni, con minimo zero. In prossimità dell’orizzonte l’intersezione può mancare e resta il solo scarto in pixel. Il risultato dipende dalla quota assunta e dal margine scelto per la posa. Per una separazione fra errore di quota ed errore in pianta servono altre viste o un rilievo.

Un intervallo interamente entro la tolleranza dà `compatibile`. Oltre la tolleranza dà `incompatibile`. Un intervallo che comprende valori sui due lati della soglia, una scala incerta o un punto a rischio chiedono un controllo e danno `incerto`. Questi riscontri restano nel giro di lavoro e la verifica sul posto si conta a parte. Nel test con fotocamera a 1,5 m, campo verticale di 60° e margine totale di 8 px, il margine in pianta passa da 0,07 m a 3 m dal cordolo a 0,69 m a 10 m.

**Lettura a San Gaetano.** I punti P7 e P8 seguono l’attacco del muro al suolo accanto allo stipite della bottega, nelle colonne delle progressive 7 m e 8 m. La foto è la stessa del confronto sopra. In questa prova la tolleranza è 0,30 m e il margine totale è 19 px, con 4 px per il clic e 15 px come margine di posa assunto dalla tolleranza usata sulla larghezza del fronte. La vista radente dilata in pianta anche questi piccoli scarti.

| Punto | Scarto in foto | Stima in pianta | Intervallo in pianta | Esito |
|---|---:|---:|---:|---|
| P7 | 4,37 px | 1,13 m | 0–7,57 m | Incerto |
| P8 | 4,37 px | 1,05 m | 0–7,10 m | Incerto |

I due punti appartengono allo stesso muro e alla stessa foto. Servono un’inquadratura più vicina e un riferimento che colleghi la progressiva al punto sul posto. Nessun nuovo metro verificato.

### Misurare una posa

```sh
npm run posa -- --ritaglio chiesa-di-san-gaetano-cosenza-02,250,150,300,450   # un pezzo di foto con i pixel ai bordi
npm run posa -- --muri=172,-120,20                                            # i muri attorno a un punto: sagoma, lato, metri, quote
npm run posa -- --proietta corso-accoccolata                                  # le sagome visibili sopra la foto di una coppia, con i loro ID
npm run posa -- gaetano-prova                                                 # calcola e disegna, senza scrivere
npm run posa -- gaetano-prova --scrivi                                        # salva le camere nel caso e nelle coppie di confronto
```

Il comando trova da dove sono state scattate una o più foto dello stesso posto a partire da punti segnati a mano, **anche senza una posizione di partenza**. Il caso è un JSON in [`docs/verifica-fronti/isolati/`](../verifica-fronti/isolati/README.md), lo stesso che elenca i fronti da controllare:

```json
{
  "id": "gaetano-prova", "controllo": [],
  "foto": [{ "id": "chiesa-di-san-gaetano-cosenza-02", "sha256": "29dab9fc…", "size": [1280, 960], "posa": { "fov": 54.74 } }],
  "muri": { "chiesa": { "sagoma": "fcc7662e4a8c46dd-2:3", "lato": 1 }, "convento": { "sagoma": "fcc7662e4a8c46dd-1:17", "lato": 1 } },
  "punti": [
    { "nome": "gronda a sinistra", "muro": "chiesa", "s": "inizio", "y": "gronda", "pixel": { "chiesa-di-san-gaetano-cosenza-02": [311, 299] } },
    { "nome": "gronda del convento", "muro": "convento", "y": "tetto", "uso": "verifica", "pixel": { "chiesa-di-san-gaetano-cosenza-02": [1060, 385] } }
  ],
  "fronti": []
}
```

| Campo | Valori |
|---|---|
| `foto[].posa` | `fov` se la focale è nota, verticale in gradi. `occhio`, 1,6 m dal suolo se non indicato, `null` se ignoto. `centro: true` per le verticali raddrizzate al computer |
| `muri` | `sagoma` e `lato`, oppure `da` e `a`. `gira` è di quanti gradi la sagoma può essere ruotata rispetto al muro vero |
| `s`, metri da sinistra | Numero, `inizio`, `fine`, un nome comune a più punti sulla stessa verticale, o niente |
| `y`, quota assoluta | Numero, `suolo`, `tetto` (il profilo LiDAR), un nome comune a più punti della stessa linea orizzontale, o niente |
| `out` | Metri davanti al muro, per gradini e balconi |
| `mondo` | `[x, y, z]` al posto di muro, `s` e `y` |
| `uso: "verifica"` | Il punto non entra nel calcolo e dice se la posa regge |

- **Un punto senza `s` e senza `y`** visto da una sola foto non aiuta la posa, ma alla fine se ne legge la misura. Visto da due foto lega le due camere.
- **Servono punti a profondità diverse.** Con un solo muro la distanza e la focale si confondono, e il comando avverte se un’altra posizione spiega quasi altrettanto bene la foto.
- **Tieni fuori dal calcolo la gronda di un secondo edificio.** A San Gaetano le sole guide sul muro danno 4 px di scarto e sembrano perfette: la gronda del convento, tenuta fuori, cade a 2 m dal suo posto.
- **Se le sagome non tornano fra loro la posa non esce.** In `corso-verso-kennedy`, con quattro muri dei due lati del Corso, lo scarto medio non scende sotto 7–16 px e la verifica cade a 1–2 m: le sagome vicine sono spostate l’una rispetto all’altra, come già visto a piazza Kennedy. Lì i metri restano «descritti a mano».
- La posa è utilizzabile con almeno tre misure in più delle incognite, scarto medio sotto 8 px su 1.280, posizione entro 1 m e punti di verifica entro 0,5 m. Altrimenti il comando dice che cosa rivedere ed esce con codice 2.

Se la focale è incerta, lascia libero `posa.fov`. Il comando ricava dagli EXIF il campo verticale e il suo margine di errore. Puoi anche indicarli in gradi in `posa.ottica`, per esempio `{"fov":53,"scarto":3,"gruppo":"A"}`. Il calcolo può correggere la stima. Con lo stesso `gruppo` per foto della stessa ottica, con zoom e formato uguali, lega fra loro i campi visivi sul lato lungo anche se ruoti il telefono. Una focale nota resta fissa. Con `--scrivi` le camere si salvano solo se tutte le pose superano i controlli.

Per una serie privata, copia le voci utili di `foto` da `.cache/raccolta/fronte/fronte.json` nel caso e aggiungi muri e punti. Conserva il caso accanto alle foto. Il comando controlla percorso, dimensioni e impronta delle copie scaricate e usa le stime in `foto[].ottica`. Al termine elimina la cartella del fronte con le foto e i risultati.

I punti con `uso: "verifica"` restano fuori dal calcolo. Per quelli ancorati a una posizione o a una quota, il rapporto mostra anche direzione e ampiezza dello scarto sulla foto. Raggruppa le misure per sagoma, in mancanza di questa per muro, e i punti in coordinate libere sotto `mondo`. Usa il campo facoltativo `riscontro` per identificare la geometria di provenienza quando più punti dipendono dallo stesso rilievo. Se almeno due gruppi danno spostamenti mediani di almeno 5 px su 1.280 nella stessa direzione (coseno almeno 0,8), la posa è sospetta anche quando gli scarti in metri sono piccoli.

#### Misurare le aperture

Per le foto ricevute usa `npm run raccolta -- pronti 1 --aperture`. Il numero sceglie il fronte. Per un muro già orientato puoi ripetere la [prova di Palazzo Valdesi](valdesi.md#misure-prima-della-cattura) con le sole annotazioni, anche senza scaricare le immagini.

```sh
npm run posa -- docs/foto-citta/valdesi-aperture.json --aperture persiane
```

Il nome dopo `--aperture` è la chiave del muro in `muri`. In [questo caso](valdesi-aperture.json) la stessa chiave in `aperture` elenca le finestre. Per ogni finestra, `out` indica i metri davanti al muro e ogni voce di `osservazioni` contiene l’ID della `foto` e i quattro `angoli` in pixel, in ordine alto sinistra, alto destra, basso sinistra, basso destra. Puoi usare anche un `contorno` o un `riquadro` in pixel. Senza annotazioni, o con `--sam`, il comando cerca le aperture con SAM sulle foto scaricate.

Servono almeno due pose affidabili distanti almeno 3 m, con un angolo di oltre 8° rispetto al centro del muro. Per ogni vano il comando sceglie il gruppo più numeroso in cui tutte le coppie rispettano queste distanze, indipendentemente dall’ordine delle foto. Con `punti` ricalcola e verifica le pose. Senza punti usa solo pose del catalogo con riscontri sulla larghezza e sulla gronda di un altro edificio. Per ogni vista misura l’apertura sulle altre e la riproietta su quella esclusa. Le tolleranze sono 25 cm e 5 px su 1.280 per le annotazioni, 30 cm e 10 px per la lettura automatica.

Il rapporto in `.cache/posa/` contiene le misure, gli errori e i motivi per cui una vista è stata esclusa. Per le foto private resta nella cartella del fronte. Con `precedente` puoi fornire i quattro bordi del modello in metri (`sinistra`, `destra`, `basso`, `alto`, con quote assolute). Indica anche `precedente.out` se conosci la profondità di partenza. Se manca, il confronto parte dal filo del muro quando si cerca la profondità, oppure dal piano indicato con `out` quando è già fissato. La proposta deve migliorare la media di almeno una vista senza peggiorare le altre e senza perdere oltre 3 px su un singolo riscontro. Il comando lascia invariato il modello. Verifica la correzione con le catture del gioco.

**Viste parziali.** La lettura automatica riunisce i piani da tutte le foto utilizzabili. Per ogni vano cerca conferma nelle viste che lo mostrano interamente, con pixel sufficienti e senza ostacoli. Gli scatti riservati e le loro copie restano esclusi. Una sola vista può suggerire un vano, ma serve una seconda posa per misurarlo. Per proporre un [prospetto generico](../prospetti.md) devono tornare tutte le aperture in alto. Il programma controlla anche la copertura del muro con una griglia a passo massimo di 80 cm, da sopra il piano terra fino alla gronda. Se una fascia rimane nascosta in tutte le foto, in `.cache/raccolta/fronte/aperture.json` restano le sole misure parziali.

**Profondità.** Se manca `out`, tre o più viste indipendenti permettono di provare un piano parallelo alla facciata, usando contorni o angoli. Se SAM restituisce solo un riquadro, il programma lo rettifica sul piano del muro e lo esclude dalla stima della profondità. Il campo `soloRiquadro` identifica questi casi. Nelle vecchie cache il programma li riconosce dai quattro angoli arrotondati.

A turno ogni foto resta fuori dalla stima e serve a confrontare la previsione con quella del vano a filo muro. Almeno tre viste devono essere compatibili ed essere la maggioranza. In almeno una lo scarto deve diminuire di almeno il 30% e di almeno 1,5 px su 1.280. Il campo `profondita` distingue una misura `stimata` con la sua incertezza, una misura `incerta` e una `esplicita`, anche zero. Il parapetto si misura separatamente. Una sporgenza confermata dà un balcone, un parapetto a filo muro con vano rientrante di oltre mezzo metro può indicare una loggia. Con due sole foto si possono misurare i bordi sul piano scelto.

**Controlli indipendenti.** Due camere con lo stesso errore possono concordare fra loro. Nelle immagini ricche di linee, prima di calcolare la posa automatica, il programma riserva due fasce di verticali ai lati. Le confronta con gli spigoli visibili delle sagome con quote LiDAR. Uno spostamento coerente oltre 8 px su 1.280 su entrambi i lati rende la posa incerta.

In presenza di più invii, il programma ricostruisce il muro escludendo un invio intero. Nella parte comune cerca lo spostamento che allinea più finestre, anche se le due letture le assegnano a piani diversi. Servono almeno tre finestre distribuite su più di 2 m. Il campo `serie` riporta `insufficiente` se manca questo riscontro, `incoerente` se le finestre ci sono ma manca un allineamento che ne spieghi almeno tre e almeno il 75%, `discordante` se lo spostamento supera sia 20 cm sia 8 px su 1.280. Negli ultimi due casi il programma sospende la correzione. L’accordo fra le viste misura la coerenza interna. Le annotazioni storiche e le sagome possono contenere errori comuni.

#### Ritrovare i punti su un’altra foto

Con `uv` installato e le foto già scaricate in cache, puoi cercare i riferimenti per una foto del catalogo anche senza sapere quale caso li contiene. Se conosci il caso, indicalo per limitare il confronto.

```sh
npm run posa -- --ritrova rendano-ali
npm run posa -- rendano --ritrova rendano-ali
npm run posa -- rendano --ritrova rendano-ali --da rendano-teatro-rendano-cosenza-03-jpg
```

Senza un caso, il comando confronta la foto con le copie locali degli scatti con camera e punti di calcolo registrati negli [isolati](../verifica-fronti/isolati/README.md). Legge l’immagine e la focale disponibile negli EXIF, senza consultare la posizione, la camera, la focale o i punti già registrati negli isolati per quella foto. Salta le copie locali mancanti o con impronta diversa dal catalogo e le elenca nel rapporto.

Con un caso, `--da` accetta uno o più ID di riferimento separati da virgola. Senza questa opzione il comando usa tutte le altre foto del caso che hanno una camera e punti di calcolo. Della foto da ritrovare può usare le dimensioni e i dati ottici forniti in `posa`. In entrambe le ricerche restano fuori le foto riservate, le copie note della foto da ritrovare, i punti `uso: "verifica"` e le zone intorno a questi punti e alle gronde di `scala`.

Intorno a ogni dettaglio segnato il comando confronta le foto con SIFT e cerca una trasformazione locale sostenuta da almeno dieci abbinamenti. Controlla che il dettaglio stesso sia riconoscibile anche nella foto nuova. Quando più foto propongono lo stesso punto, rifiuta il risultato se le proposte distano più di 8 px su 1.280. La tavola in `.cache/posa/` mostra in azzurro i punti che tornano su più foto e in giallo quelli da una sola foto. Il JSON riporta riferimenti, pixel, scarti e motivi dei rifiuti.

Nella ricerca senza caso servono due punti riconosciuti ad almeno 24 px l’uno dall’altro su 1.280, all’interno dello stesso caso. Se più casi soddisfano la soglia, il rapporto elenca i casi compatibili e la ricerca si ferma. Se nessuno la soddisfa, il rapporto conserva il conteggio dei riscontri per caso. In entrambi i casi il comando esce con codice 2.

Con abbastanza punti distribuiti sui muri, il comando prova a stimare la camera. Se la stima è incerta, conserva i punti e gli scarti, lascia vuota la camera nel rapporto ed esce con codice 2. Ogni posa resta da rivedere. Controlla tutti i dettagli proposti, misura la gronda tenuta da parte e aggiungi i pixel confermati al caso prima di usare la misura ordinaria. `--ritrova` scrive solo nella cache e non accetta `--scrivi`.

##### Prova su foto di lavoro

Abbiamo tolto la camera e tutti i pixel di destinazione da dieci foto di lavoro già annotate in sei luoghi. Abbiamo confrontato i punti proposti con i pixel tolti, a lato lungo di 1.280 px. Il primo conteggio indica quanti nomi nei riferimenti ricevono una proposta. Alcuni dettagli possono essere fuori campo nella foto nuova.

| Foto da ritrovare | Proposte | Entro 8 px | Scarto mediano | Posa proposta |
|---|---:|---:|---:|---|
| Rendano, `rendano-teatro-rendano-cosenza-02-jpg` | 6/16 | 4/6 | 6,1 px | A 2,29 m dalla lettura a mano |
| Rendano, `rendano-ali` | 5/16 | 5/5 | 2,5 px | A 1,28 m dalla lettura a mano |
| San Francesco di Paola, `chiesa-di-san-francesco-di-paola-cosenza-01` | 5/23 | 5/5 | 4,6 px | Posizione incerta di 8,3 m |
| San Francesco di Paola, `francesco-paola-cosenza-calabria-italia-archivio-di-stato-di-cosenza-jpg` | 0/23 | — | — | — |
| Piazza dei Bruzi, `piazza-bruzi-2024-a` | 5/31 | 5/5 | 1,8 px | Posizione incerta di 19,3 m |
| Piazza dei Bruzi, `comune-bruzi-panoramio` | 3/32 | 3/3 | 3,3 px | Pochi punti |
| Stazione di Casali, `casali-facciata-2014` e `casali-pensilina-2023` | 0/29 | — | — | — |
| Cimitero, `cimitero-manifesto-2025` | 0/14 | — | — | — |
| Palazzetto, `palazzetto-basamento` | 0/9 | — | — | — |

In tutto 22 delle 24 proposte cadono entro 8 px. Le due camere proposte usano il campo visivo indicato nel caso. Togliendo anche quel dato, nessuna delle due posizioni rientra nella soglia di incertezza di 1 m. La foto del Cimitero confrontata anche con il caso della stazione di Casali non dà corrispondenze utili. I risultati misurano il recupero dei punti, con foto già usate per costruire i casi. La verifica sul posto resta da fare.

Per ripetere una prova, dopo aver scaricato gli scatti del caso:

```sh
caso=docs/verifica-fronti/isolati/rendano.json
foto=rendano-ali
mkdir -p .cache/posa
jq --arg foto "$foto" '.id = "rendano-prova-ritrova" | del(.foto[] | select(.id == $foto) | .camera) | del(.punti[].pixel[$foto])' "$caso" > .cache/posa/rendano-prova-ritrova.json
npm run posa -- .cache/posa/rendano-prova-ritrova.json --ritrova "$foto"
```

##### Prova senza indicare il caso

Abbiamo ripetuto il confronto sulle stesse dieci foto di lavoro, chiedendo al comando di trovare il caso a partire da ogni sola immagine. In cache c’erano 21 riferimenti misurati di sei casi. Per ciascuna delle dieci foto la ricerca ha usato gli altri 20 riferimenti. Ha ritrovato il caso giusto per cinque foto in tre luoghi, senza associazioni sbagliate. Le 24 proposte sono le stesse della prova con il caso noto, con 22 punti entro 8 px dalle annotazioni usate solo per il confronto.

| Gruppo | Caso ritrovato | Camera proposta |
|---|---:|---:|
| Rendano | 2/2 | 0/2 |
| San Francesco di Paola | 1/2 | 0/2 |
| Piazza dei Bruzi | 2/2 | 0/2 |
| Stazione di Casali, Cimitero, Palazzetto | 0/4 | 0/4 |
| San Gaetano, Clinica Santoro, San Francesco d’Assisi e Le Vergini, senza riferimenti con camera e punti | 0/4 | 0/4 |

Le due foto del Rendano si fermano con incertezze di 2,5 m e 4,5 m. Le altre foto ritrovate hanno troppo pochi punti per la camera oppure incertezze ancora più alte. Con i pacchetti già in cache, il tempo mediano è stato di 4,4 s per foto. La prova misura il ritrovamento delle foto e dei punti. La precisione delle pose senza dati ottici resta da migliorare.

### Prima e dopo una strada

```sh
npm run prima-dopo -- "Corso Giuseppe Mazzini" <catture prima> <catture dopo> --modifiche modifiche.txt
```

Accetta gli stessi tratti di `npm run tratto` e due cartelle con viste dello stesso nome, da `ciclo`, `confronti` o `views.mjs`. La pagina, in `.cache/prima-dopo/<tratto>/index.html`, affianca foto e catture, elenca le modifiche (`--da <commit>` le prende dai titoli dei commit) e divide i metri di fronte in tre conteggi. Contano i muri di almeno 5 m rivolti a una via entro 25 m. Se il tratto è una via, solo i suoi.

| Conteggio | Condizioni |
|---|---|
| **Verificati** | Posa misurata, larghezza e seconda gronda compatibili, e nell’ultimo giro tutte le quote annotate entro 0,5 m. Solo il tratto misurato del muro. Colori e aperture non sono compresi |
| **Descritti a mano** | Modello scritto a mano o lettura approvata nella Regia, senza una delle condizioni sopra. Comprende le pose stimate e i lati che nessuna foto mostra |
| **Stimati** | Tutto il resto, disegnato dal generatore |

### Anteprima del tratto

```sh
npm run tratto -- gaetano-scala                      # coppia, luogo di src/places, via oppure x0,z0,x1,z1
DIST=.cache/tratto/gaetano-scala npm run confronti -- gaetano-scala gaetano-piazza
npm run tratto -- E000030                           # ex clinica Santoro
```

Il comando accetta anche gli [ID di edifici e complessi](../ontologia.md). Il rettangolo segue le parti registrate o l’ingombro di un modello dedicato. Per un modello che copre più case usa il nome del file, ad esempio `via-isonzo`. Se il nome si ripete indica anche la zona, come in `rende/cantieri`.

Il comando scrive in `.cache/tratto/<nome>/` una build con il solo tratto, che `views.mjs` e `confronti.mjs` usano con `DIST`. Su arrakis servono circa 10 s per una piazza e 14 s per tutto Corso Mazzini, più 3–5 s per la cattura. La prima volta le tavole vanno codificate e ne servono una quindicina in più. `--margine` cambia i 90 m attorno al tratto, `--dist` la cartella, `--telefono` costruisce la versione da telefono al posto di quella da computer.

Restano interi terreno, fiumi, strade, marciapiedi e alberi, quindi le quote dei modelli sono quelle vere. Che cosa manca:

- le case oltre il margine sono blocchi semplici, senza i luoghi modellati a mano. Duomo, Castello e i luoghi senza sagome ci sono sempre;
- oltre il margine mancano siepi e piazzali;
- ciò che dal tratto è troppo lontano per vedersi, come arredi e balconi, è tolto: fuori dal tratto la scena è incompleta;
- un albero può cambiare misura se nella zona mancante c'è un pavimento modellato, perché le misure si estraggono in ordine.

A San Gaetano le catture del tratto e della città completa coincidono pixel per pixel, in piazza Kennedy differiscono nello 0,05% dei pixel. Prima della PR ricattura comunque sulla build completa.

[Prova su cinque zone](cinque-zone.md) con foto del catalogo, critica indipendente e confronto dalle stesse inquadrature.

[Castello, San Gaetano, Corso e ponti rifatti sulle foto](dalla-foto-al-gioco.md) con questi strumenti: giudizio alla cieca, metri contati, tempi e difetti rimasti.

[Chiese, piazze, vicoli e generatore](secondo-giro.md), il secondo giro: pose misurate con un comando, sei foto riservate, strade in pietra e frequenze contate.

## 5. Texture di facciate e pavimenti

- Raddrizza un piano per volta. Muro, fondo della loggia, ringhiera e marciapiede stanno a profondità diverse: insieme si deformano.
- Per intonaci e pietra scegli campioni senza aperture, ombre nette e ostacoli, con la [ricetta dei materiali](../verifica-fronti/materiali.md). Pareggia esposizione e colore fra gli scatti.
- Tieni separati tinta, grana e segni locali. Rilievo e riflessi restano quelli del gioco, perché le foto non li misurano.
- Controlla il risultato a due ore del giorno: le ombre devono seguire il sole.
- Non completare a memoria un’insegna, un marchio o uno stemma coperti.

## 6. Unire le osservazioni nel tempo

| Che cosa conservare | Perché |
|---|---|
| Foto, gruppo di scatti, data, diritti, ruolo | Sapere quali osservazioni sono indipendenti e quali si possono usare |
| Posa, focale, versione del calcolo, punti di verifica, scarti | Ricalcolare le misure se la fotocamera si sposta |
| Muro, tratto in metri, campo, valore, incertezza, ritaglio | Risalire dalla misura ai pixel |
| Valore precedente, prove a favore e contro, approvazione | Correggere un solo campo e poter tornare indietro |

- **Conserva la focale.** In una [prova su quattro foto](prova.md#quanto-aiuta-la-focale) la ricerca automatica sbagliava di almeno 4 m senza conoscerla, di 1,9–3,5 m conoscendola. Per le foto scelte dalla galleria sta nell’originale archiviato, per gran parte di quelle di Commons nei metadati della fonte. Gli scatti dal vivo dell’app non la registrano: va stimata una volta per telefono. La ricerca attuale non la accetta ancora come dato.
- **Cerca oltre le etichette.** Nella [prova sulle coppie](prova.md#2-cosa-possiamo-recuperare-cercando-oltre-le-etichette) 11 dei 70 allineamenti confermati uniscono foto con soggetti diversi.
- **Aggiorna un campo alla volta.** Se una vetrina è cambiata, piani e balconi restano. Una tinta vista solo di sera non sostituisce quella diurna.
- **Registra il tratto visto, non il muro intero.** Ai Due Leoni si vedono 7,1 m su 8,8: stirarli su tutta la parete allargherebbe le distanze del 24%.
- **Riprendi i lavori interrotti.** Identifica ogni elaborazione con impronta della foto, versione dello strumento e parametri.

## 7. Pubblicare con poche revisioni

- **Prospetto generico.** La [Regia](../regia.md) lo aggiunge a `public/data/prospetti.json` e apre la pull request. Per aggiornare quelli esistenti serve una proposta per campo, con valore precedente, misura nuova e versione di partenza.
- **Modello dedicato.** Proponi la modifica nel suo modulo in `src/`, con foto e confronto prima/dopo.
- **Suolo e volumi.** Se cambia la forma di un edificio, rigenera ciò che ne dipende, come marciapiedi, classi del suolo e alberi. L’ordine è in [AGENTS.md](../../AGENTS.md).
- **Effetto visibile.** Controlla che la modifica arrivi davvero nel gioco. Un dato scritto e ignorato dal disegno non è un miglioramento.
- **Rilascio.** Build completa, `npm test`, viste fisse e [avviso a chi ha contribuito](../raccolta.md#avvisare-chi-ha-contribuito).

## 8. Dove mancano le foto

Dalle strade finite ricava quanto spesso compaiono colori, campate, balconi e piani terra, per zona ed epoca, e passa le frequenze al [generatore](../prospetti.md). Se un difetto si ripete in molte strade correggi prima la regola, poi le eccezioni. Tieni i metri stimati separati da quelli verificati.
