# Lettura assistita di una serie fotografica

Estrai lo ZIP di [Fotografa la città](../fotografa.html) o della
[revisione privata](raccolta.md#serie-fotografiche) in una cartella privata.
Ogni sottocartella contiene un `serie.json` e una copia JPEG per scatto.
Controlla le immagini e copri volti e targhe sulle copie di lavoro prima di
elaborarle. Conserva dimensioni e orientamento. Anche i risultati restano
privati perché possono contenere posizioni, date e orari.

```sh
npm run serie -- .cache/raccolta/
npm run serie -- .cache/raccolta/ --solo-posa
```

Con una cartella, il comando elabora in ordine tutti i `serie.json` nelle
sottocartelle. Segnala gli errori, prosegue con le altre serie e termina con
codice diverso da zero se almeno una non riesce. Puoi rieseguirlo sulle
stesse copie quando cambia il metodo. Il risultato è
`.cache/serie/<id>/lettura.json`. L’opzione `--solo-posa` salta SAM e scrive
`posa.json` nella stessa directory. Il comando lascia invariati i dati del
gioco e del database.

Serve `uv` per OpenCV e per [SAM 3.1](facciate.md). Quest’ultimo scarica i
pesi al primo utilizzo e riusa la cache delle maschere. L’elaborazione
avviene sulla macchina locale.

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
e contiene un ID sagoma EUBUCCO. GPS, precisione, direzione, nord,
inclinazione, data e istante sono facoltativi e possono essere `null`.
`nord` specifica il riferimento della bussola e accetta `T` (vero), `M`
(magnetico) o `null`. La direzione di cammino non determina l’orientamento
della fotocamera. Mantieni l’ordine degli scatti.

## Elaborazione e limiti

Le foto con ruolo `verifica` e ogni ottavo scatto nella sequenza sono escluse
dalla segmentazione, dall'allineamento e da tutte le stime condivise. Restano
nel report per il controllo. L’impronta SHA-256 esclude anche le copie
identiche di una foto riservata e i doppioni fra gli scatti di lavoro.
Posizione e orientamento suggeriscono le sagome circostanti. Quando è
disponibile l’ID di un palazzo, il lettore cerca anche gli edifici vicini.
Per ogni lato restituisce larghezza, quota alla base e gronda dai dati del
gioco.

SAM 3.1 legge in un'unica invocazione le immagini senza risultato valido in
cache, riutilizzando `scripts/facciate/proposte.py` e
`.cache/facciate/proposte/`. Il worker OpenCV carica una foto alla volta e ne
riduce la copia di lavoro a un lato massimo di 1200 px. Confronta ORB e SIFT
sui fotogrammi adiacenti e usa la soluzione con più inlier e applica RANSAC
per stimare l'omografia. Accetta la
coppia solo con almeno 10 inlier, almeno il 22% di corrispondenze robuste e
errore mediano non superiore a 3 px. Una catena interrotta non viene ricucita.

Le maschere SAM si proiettano nel riferimento 2D della prima vista. Le
proposte della stessa classe si fondono solo quando i riquadri hanno IoU
almeno 0,25 e provengono da viste diverse. Le classi diverse che si
sovrappongono restano segnate come disaccordo. Le righe di finestre sono
raggruppamenti di centri nel mosaico e possono attraversare più palazzi.
I colori sono mediane RGB dei pixel nei contorni SAM. Una maschera di una
finestra descrive il serramento e il vetro. Per misurare l’intonaco serve
un campione separato.

L’omografia registra immagini di un piano. La parallasse, le scene
ripetitive e la scarsa sovrapposizione possono farla fallire. La ricostruzione
3D, la stima di una focale comune e il controllo automatico delle gronde
restano da sviluppare. Per ora il lettore lascia i campi `Side` del gioco
invariati.

## Misure su un muro già individuato

Con `--isolato` il comando verifica l’impronta della prima foto di lavoro
contro le [schede dei fronti](verifica-fronti/isolati/README.md).
Ripete i controlli sulla posa e sulla scala già usati da `npm run isolati`.
I muri senza riferimenti sufficienti restano fermi. Per gli altri trasferisce
i contorni dalle viste allineate alla prima immagine, li misura separatamente
sullo stesso muro e abbina aperture vicine dello stesso piano. Il risultato
riporta mediane delle misure, viste di provenienza, tipi discordanti e
ostacoli. Rimane una proposta per la revisione.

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

Esegui il confronto sullo stesso isolato della [prova di posa](verifica-fronti/isolati/README.md).

```sh
npm run serie -- .cache/serie/kennedy-reale/manifest.json --isolato docs/verifica-fronti/isolati/bilotti-kennedy.json
```

Le impronte delle due immagini corrispondono al catalogo. Con SAM
`unsloth/sam3.1@cd353890` le due viste hanno dato 259 e 263 istanze.
SIFT ha trovato 186 corrispondenze, di cui 108 coerenti con l’omografia.
Lo scarto mediano di riproiezione è 0,64 px sulle copie ridotte. Le 522
istanze si raggruppano in 460 oggetti, 62 dei quali visti in entrambe le foto.

Su `kennedy-torre-nord` il controllo usa i 15 centri già segnati nella zona
visibile di `kennedy-asse`, in pixel originali e con tolleranza 60 px.

| Proposte | Centri abbinati | In più | Scarto medio sui centri abbinati |
| --- | ---: | ---: | ---: |
| Prima vista | 15 su 15 | 0 | 30,4 px |
| Unione delle due viste | 15 su 15 | 1 | 19,1 px |
| Solo aperture viste da entrambi gli angoli | 14 su 15 | 0 | 18,3 px |

L’unione migliora la posizione dei centri e aggiunge una proposta spuria.
Richiedendo entrambe le viste si perde un’apertura. Su `kennedy-laterale`
mancano gli estremi a una seconda quota e la lettura si ferma.

La posa e i centri di lavoro sono già noti. Per misurare la capacità di
scegliere il palazzo giusto e la precisione delle gronde servono nuove serie
e verifiche indipendenti come previsto dalla [#93](https://github.com/CarloLucibello/Cosenza3d/issues/93).
