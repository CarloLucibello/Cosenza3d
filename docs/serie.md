# Lettura automatica delle serie fotografiche

Estrai lo ZIP di [Fotografa la città](../fotografa.html) o della
[revisione privata](raccolta.md#serie-fotografiche) in una cartella privata.
Ogni sottocartella contiene un `serie.json` e una copia JPEG per scatto.
Controlla le immagini e copri volti e targhe sulle copie di lavoro prima di
elaborarle. Conserva dimensioni e orientamento. Anche i risultati restano
privati perché possono contenere posizioni, date e orari.

```sh
npm run serie -- .cache/raccolta/
```

Il comando elabora tutti i `serie.json` nelle sottocartelle. Puoi passare
anche un solo manifesto. Per la lettura automatica servono almeno due
scatti di lavoro sovrapposti, il GPS o l’ID del palazzo. Il comando sceglie
lo scatto di riferimento, cerca la posizione della fotocamera e misura il
muro principale di ciascun gruppo di viste allineate.

Serve `uv` per OpenCV e per [SAM 3.1](facciate.md). Quest’ultimo scarica i
pesi al primo utilizzo e riusa la cache delle maschere. L’elaborazione
avviene sulla macchina locale.

## Dalle foto ai prospetti

L’ultima riga del comando indica la cartella dei risultati in
`.cache/serie/lotto-<impronta>/` per una cartella di ingresso o
`.cache/serie/<id>/` per una singola serie.

| File | Contenuto |
|---|---|
| `prospetti.json` | Lati misurati nel [formato del gioco](prospetti.md), privi di foto, percorsi e coordinate GPS |
| `eccezioni.json` | `eccezioni` per le letture da verificare, `insufficienti` per i casi in attesa di altri dati, `errori` per i file da correggere |

Per ogni serie valida resta anche `.cache/serie/<id>/lettura.json`.
In `gruppi` trovi gli scatti provati, la posa scelta, i riscontri sul muro,
i centri confermati per piano e i motivi degli scarti. Quando c’è una
proiezione, `fronti.html` permette di ispezionarla. Le pagine e il rapporto
completo contengono informazioni private. Il riepilogo del lotto comprende
anche gli eventuali conflitti fra serie diverse.

Per aggiungere le sole nuove letture compatibili ai dati di gioco esegui

```sh
npm run serie -- .cache/raccolta/ --applica
npm run build
```

`--applica` aggiorna `public/data/prospetti.json` in un solo passaggio.
Salta i lati già descritti e gli edifici con modello proprio, comprese
le parti che ereditano una scheda comune. Con lo stesso lotto una seconda
esecuzione non aggiunge doppioni. Se un manifesto o un’elaborazione dà
errore, il comando prosegue con le altre serie, termina con codice diverso
da zero e lascia invariati i dati pubblici. I casi incerti restano esclusi
senza bloccare gli altri muri. Il comando non scrive nel database e non
pubblica il sito.

### Quando entra una misura

1. Per ogni gruppo si provano al massimo due scatti, in ordine di visibilità
   delle aperture e del cielo. Il secondo serve solo se il primo fallisce.
   La [ricerca della fotocamera](../scripts/serie/camera.mjs) confronta
   spigoli e cielo con la città alla quota della strada. Usa la bussola
   quando disponibile. Con il solo GPS cerca in tutte le direzioni.
2. La posa deve risultare sicura e coerente con i sensori disponibili.
   Serve un muro con quote LiDAR, intero nella foto di riferimento, con
   risoluzione al centro entro 6 cm per pixel. Dieci raggi lungo la parete
   controllano se un altro edificio è davanti.
3. Fra scatti adiacenti servono uno spostamento mediano di almeno l’1%
   nelle coordinate normalizzate e uno scarto mediano entro 2 px sulla
   copia ridotta. Almeno otto punti distinti dell’allineamento devono
   cadere su almeno quattro celle di una griglia 3 × 3 sul muro. La verifica
   si ripete fino alla prima coppia che fallisce, in entrambi i versi.
4. Si richiedono almeno due piani sopra il piano terra. Per ogni piano
   servono due o più aperture distanti almeno 2 m, ciascuna ritrovata
   nello scatto principale e in almeno un altro, con centri entro 60 cm.
   Il punteggio SAM mediano fra viste deve raggiungere 0,4 per apertura
   e la mediana delle aperture confermate sul muro almeno 0,5.
   Si controllano anche interpiani e distanza dalla gronda. Un parapetto
   da solo non conferma un’apertura.
5. Si esportano le larghezze se gli assi si ripetono su almeno metà dei
   piani, con un minimo di due, e spiegano le aperture interne al muro.
   Si esportano le lettere solo per file complete e concordi di finestre,
   portefinestre a filo e archi. Il piano terra, le logge, le profondità e
   i colori rimangono fuori dalla lettura automatica.
6. Più misure dello stesso muro danno la mediana delle larghezze. Se
   differiscono il numero di piani, le campate, le lettere o una larghezza
   di almeno 40 cm, l’intero muro passa fra le eccezioni.

Le soglie sono prudenziali e vanno valutate su nuove serie. Una seconda
vista allineata controlla le aperture sul piano scelto. La scala dipende
ancora dalla posa principale e dal rilievo. Una parete tagliata o una
vetrina isolata non bastano a descrivere un palazzo intero.

[Analisi dei contributi, tempi e verifiche su Corso Mazzini, Due Leoni e Kennedy](serie-contributi.md)

## Scegliere lo scatto e il muro

Per approfondire un’eccezione puoi scegliere il tratto a mano. Se il
comando non ha già preparato `scegli.html`, usa `--solo-posa`. Questa
opzione salta SAM e la ricerca 3D e scrive `posa.json`. Per esempio,
con la serie estratta in `.cache/raccolta/corso/` esegui

```sh
npm run serie -- .cache/raccolta/corso/serie.json --solo-posa
```

1. Apri direttamente nel browser il file `scegli.html` indicato dal comando.
   Serve almeno una foto di lavoro con un lato suggerito dal GPS o dal
   palazzo indicato nella serie. Se mancano entrambi, aggiungi il campo
   `edificio` al manifesto locale oppure usa una [scheda esistente](#misure-su-un-muro-già-individuato).
2. Scegli lo scatto in cui si distinguono meglio gli estremi del muro. Sulla
   pianta con il nord in alto seleziona un lato, oppure usa il menu. In
   azzurro trovi, quando disponibili, il GPS, il raggio di precisione e la
   direzione della fotocamera. Il lato verde parte dal punto giallo, a
   sinistra guardando la facciata dalla strada.
3. Indica le distanze lungo il muro e le quote assolute delle due linee
   orizzontali visibili. I valori iniziali sono quelli dell’intero lato nel
   gioco. Se la foto copre solo un negozio ritaglia anche la larghezza.
   La tolleranza iniziale è lo 0,5% del lato lungo della foto, almeno 3 px.
   Scegli **Segna quattro punti**. Clicca da sinistra a destra, prima
   sulla linea bassa e poi su quella alta. Ripeti per eventuali altri tratti.
4. Con **Scarica manifesto** salva i soli tratti segnati, ad esempio in
   `.cache/raccolta/corso/muri.json`. Mantieni l’originale `serie.json`
   e l’ordine delle foto. Esegui

```sh
npm run serie -- .cache/raccolta/corso/serie.json --isolato .cache/raccolta/corso/muri.json
```

Apri `fronti.html` accanto a `lettura.json`. Confronta i centri sulla foto
scelta con quelli ottenuti da tutte le viste compatibili. Le misure sono
in `aperturePrima` e `aperture` per ciascun fronte del rapporto. Se disponibile,
prova anche l’anteprima delle file regolari. Per spostare i punti salva di
nuovo il manifesto dei tratti e ripeti il secondo comando. Ogni anteprima
vale per le guide dell’ultima elaborazione. Per cambiare muro o quote
riparti da `scegli.html`. Le pagine contengono percorsi locali e dati
privati. Tienile insieme alle copie di lavoro fuori dal repository pubblico.

## Manifesto

```json
{
  "id": "123e4567-e89b-42d3-a456-426614174000",
  "modo": "strada",
  "edificio": "39b755d80029423a-0",
  "foto": [
    {
      "id": "foto-01",
      "ruolo": "rilievo",
      "larghezza": 4032,
      "altezza": 3024,
      "latitudine": 39.298,
      "longitudine": 16.253,
      "gps_precisione": 5,
      "direzione": 182,
      "nord": "T",
      "inclinazione": 0,
      "scattata_il": "2026-12-28",
      "istante": "2026-12-28T10:30:00+01:00",
      "file": "foto/01.jpg"
    }
  ]
}
```

Ogni foto richiede `id`, `ruolo` (`rilievo` o `verifica`), dimensioni in pixel
e percorso locale `file`. Il manifesto richiede UUID `id` e `modo` fra
`libera`, `strada`, `palazzo`, `galleria`, `rilievo`. `edificio` è facoltativo
e contiene un ID sagoma EUBUCCO. Il testo facoltativo `misure` compare in
revisione come nota di chi ha inviato la serie. GPS, precisione, direzione, nord,
inclinazione, data e istante sono facoltativi e possono essere `null`.
`nord` specifica il riferimento della bussola e accetta `T` (vero), `M`
(magnetico) o `null`. La direzione di cammino non determina l’orientamento
della fotocamera. Mantieni l’ordine degli scatti.

## Elaborazione e limiti

Le foto con ruolo `verifica` e ogni ottavo scatto nella sequenza sono escluse
dalla segmentazione, dall'allineamento e da tutte le stime condivise. Restano
nel report per il controllo. L’impronta SHA-256 esclude anche le copie
identiche di una foto riservata in tutto il lotto e i doppioni nella stessa serie.
Anche i controlli dell’isolato restano fuori dalle stime.

Il lettore suggerisce fino a cinque sagome per scatto entro 60 m. Considera
la parte dei lati esterni rivolta verso la fotocamera, esclude i muri in
comune e richiede più di un metro in larghezza e altezza. Con la bussola
considera un’apertura di 65° per lato e privilegia l’allineamento con la
direzione di scatto tenendo conto della precisione GPS. Senza bussola usa
solo la distanza. Il controllo della visuale avviene dopo la stima della posa.
L’ID di un palazzo aggiunge tutte le sue parti e, fino a otto sagome in
totale per questa ricerca, vicini entro 45 m dai loro centri. In
`candidatiSagome` l’elenco `riscontri` indica le foto e i lati suggeriti. La
larghezza e le quote di base e gronda vengono dai dati del gioco.

SAM 3.1 riceve le foto di lavoro distinte in gruppi di massimo 256, anche
da più serie insieme. La lettura automatica salta la segmentazione delle
serie con meno di due foto utilizzabili. Si riusano `scripts/facciate/proposte.py` e
`.cache/facciate/proposte/`. Il worker OpenCV carica una foto alla volta e ne
riduce la copia di lavoro a un lato massimo di 1200 px. Calcola i descrittori
ORB e SIFT una volta per scatto. Fra le omografie ottenute con RANSAC per
due foto adiacenti preferisce quella valida con più inlier. Accetta la
coppia solo con almeno 10 inlier, almeno il 22% di corrispondenze robuste e
errore mediano non superiore a 3 px. Dopo un’interruzione comincia un nuovo
gruppo. La cache locale `allineamento.json` (o `allineamento-posa.json`
senza SAM) viene ricostruita se cambiano lo script Python, le immagini di
lavoro, il loro ordine o le maschere. Le guide si possono ritoccare senza
rifare il confronto fra le immagini. Le pose sono in `.cache/serie/camere/`,
con una chiave che dipende dall’immagine, dai parametri della ricerca,
dal profilo del cielo, dal codice e dai dati della città.

Nel rapporto di versione 2 ogni immagine allineata ha un `gruppo` e
un’omografia `relativa` verso il primo scatto di quel gruppo. Il campo
`trasformazione` verso la prima foto di lavoro resta nullo per gli altri
gruppi. I riquadri SAM si confrontano separatamente per gruppo. Le
proposte della stessa classe si fondono solo quando i riquadri hanno IoU
almeno 0,25 e provengono da viste diverse. Le classi diverse che si
sovrappongono restano segnate come disaccordo. Le righe di finestre sono
raggruppamenti di centri nel mosaico e possono attraversare più palazzi.
I colori sono mediane RGB dei pixel nei contorni SAM. Una maschera di una
finestra descrive il serramento e il vetro. Per misurare l’intonaco serve
un campione separato.

L’omografia registra immagini di un piano. La parallasse, le scene
ripetitive e la scarsa sovrapposizione possono farla fallire. La fotocamera
è stimata per lo scatto di riferimento. Una focale comune, la ricostruzione
dei volumi e la verifica indipendente della gronda restano fuori dal metodo.
Le schede `Side` dei luoghi modellati a mano restano invariate.

## Misure su un muro già individuato

Con `--isolato` il comando verifica le impronte e le dimensioni delle
foto di riferimento nel manifesto locale o nelle
[schede dei fronti](verifica-fronti/isolati/README.md).
Ogni tratto può usare una foto diversa. Se il manifesto copre più serie,
la pagina di revisione include solo i tratti con uno scatto di lavoro
corrispondente in quella serie.
Ripete i controlli sulla posa e sulla scala già usati da `npm run isolati`.
I muri senza riferimenti sufficienti restano fermi. Per gli altri trasferisce
i contorni dalle viste dello stesso gruppo alla foto scelta, li misura separatamente
sullo stesso muro e abbina aperture vicine dello stesso piano. Il risultato
riporta mediane delle misure, viste di provenienza, tipi discordanti e
ostacoli. Se una vista mostra solo una ringhiera centrata su un’unica
portafinestra con balcone dello stesso piano, compare in `soloRinghiera`.
La misura e la conferma della portafinestra richiedono il vano visibile.
Le ringhiere senza abbinamento restano proposte dubbie.

## Prova sulle due viste di Piazza Kennedy

Per ripetere la prova scarica dal catalogo le due foto pubbliche di lavoro.

```sh
npm run riferimenti -- --scarica kennedy-asse
npm run riferimenti -- --scarica kennedy-torre
```

Salva questo manifesto in `.cache/serie/kennedy-reale/manifest.json`.

```json
{
  "id": "cf84d796-2d32-4621-8314-8912d0509932",
  "modo": "galleria",
  "edificio": "39b755d80029423a-0:1",
  "foto": [
    {
      "id": "kennedy-asse",
      "ruolo": "rilievo",
      "larghezza": 6720,
      "altezza": 3780,
      "scattata_il": "2026-03-08",
      "file": "../../riferimenti/bilotti/kennedy-asse.jpg"
    },
    {
      "id": "kennedy-torre",
      "ruolo": "rilievo",
      "larghezza": 6393,
      "altezza": 4266,
      "scattata_il": "2026-03-08",
      "file": "../../riferimenti/bilotti/kennedy-torre.jpg"
    }
  ]
}
```

Per la lettura automatica esegui

```sh
npm run serie -- .cache/serie/kennedy-reale/manifest.json
```

Il palazzo è dichiarato. Mancano GPS, camera, lato, guide e centri annotati.
Il comando sceglie `kennedy-torre`, riconosce il lato 5 e trova 102 punti
distinti in tutte e nove le celle. Venti centri concordano fra le viste,
rispettivamente 2, 4, 4, 4, 3 e 3 sui sei piani sopra il piano terra.
Le cinque campate misurano 4,468, 2,983, 2,760, 2,938 e 3,981 m.
Le logge restano ambigue. Confrontando dopo il calcolo i quattro estremi
con quelli segnati a mano, lo scarto massimo supera la tolleranza della
scheda, [86,6 px contro 48](serie-contributi.md#lettura-automatica-senza-punti-indicati).
Il [modello dedicato](../src/corso/nord.ts) ha la precedenza anche con
`--applica`.

Per confrontare i metodi con riferimenti manuali usa lo stesso isolato
della [prova di posa](verifica-fronti/isolati/README.md). Ciascun comando
riscrive `lettura.json` e `fronti.html`.

```sh
npm run serie -- .cache/serie/kennedy-reale/manifest.json --isolato docs/verifica-fronti/isolati/bilotti-kennedy.json
npm run serie -- .cache/serie/kennedy-reale/manifest.json --isolato docs/verifica-fronti/isolati/vista-kennedy.json
```

Le impronte delle due immagini corrispondono al catalogo. Con SAM
`unsloth/sam3.1@cd353890` le due viste hanno dato 259 e 263 istanze.
SIFT ha trovato 186 corrispondenze, di cui 108 coerenti con l’omografia.
Lo scarto mediano di riproiezione è 0,64 px sulle copie ridotte. Le 522
istanze si raggruppano in 460 oggetti, 62 dei quali visti in entrambe le foto.

Su `kennedy-torre-nord` il controllo usa i 15 centri già segnati nella zona
visibile di `kennedy-asse`, in pixel originali e con tolleranza 60 px.

| Proposte su `kennedy-asse` | Centri abbinati | In più | Scarto medio | Massimo |
| --- | ---: | ---: | ---: | ---: |
| Singola | 15 su 15 | 0 | 30,4 px | 52,2 px |
| Unione precedente (`72decc4`) | 15 su 15 | 1 | 19,1 px | 32,4 px |
| Unione attuale | 15 su 15 | 0 | 20,4 px | 30,9 px |
| Anteprima delle file regolari | 15 su 15 | 0 | 20,1 px | 29,6 px |
| Confermate da due viste del vano | 10 su 15 | 0 | 18,4 px | 30,9 px |

Escludere le sole ringhiere dalle conferme rende più severa l’ultima
misura. Il controllo precedente contava anche i parapetti. Su
`kennedy-laterale` mancano gli estremi a una seconda quota e la lettura
si ferma.

Il secondo comando sovrascrive i risultati usando `kennedy-torre` come
riferimento, con 15 centri e tolleranza 75 px. Sono tutti abbinati, senza
centri in più, sia nella lettura singola sia nell’unione e nell’anteprima.
Gli scarti medi sono rispettivamente 23,1, 27,2 e 33,3 px. Qui conviene
tenere la lettura singola. La seconda immagine ha scala e prospettiva
diverse dalla prima.

La posa e i centri di lavoro sono già noti. Per misurare la capacità di
scegliere il palazzo giusto e la precisione delle gronde servono nuove serie
e verifiche indipendenti come previsto dalla [#93](https://github.com/CarloLucibello/Cosenza3d/issues/93).
