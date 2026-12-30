# Da una foto dell’isolato alle schede dei singoli muri

> I comandi e le pagine citati qui esistevano fino al [commit f2e91d0](https://github.com/CarloLucibello/Cosenza3d/tree/f2e91d0). Oggi c’è la [Regia](../../regia.md).

**Usa una posa per scatto e verifica ogni tratto prima di cercare le aperture.** Una sagoma può comprendere più case e una foto può mostrare più ali. A Bilotti basta una posa per la testata rosa e la scala verde. Per il corpo centrale serve una rettifica locale. Per l’angolo dall’altra parte della piazza mancano ancora riferimenti.

[Prova e tempi](#risultati-del-28-dicembre-2026) · [Larghezza e scala](../riscontri.md) · [Copertura dei 14 isolati](../copertura.md) · [Dettagli Three.js](../dettagli.md) · [Materiali](../materiali.md) · [Verifica dei centri](../verifica.md)

## Prova locale

Dopo `npm ci` puoi controllare le proiezioni in Node, anche senza scaricare le foto.

```sh
dir=docs/verifica-fronti/isolati
npm run isolati -- controlla "$dir/bilotti-kennedy.json"
```

Le camere confermate in questi manifesti sono anche le pose misurate della [scheda di strada](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/docs/foto-citta/README.md#posa-misurata-o-indicativa). [`gaetano-valdesi.json`](gaetano-valdesi.json) ne contiene quattro, tre con una gronda di controllo, senza letture delle aperture.

Leggi separatamente il metodo usato per il tratto e i due [riscontri sulla posa](../riscontri.md). **Edificio** confronta la larghezza del tratto e gli estremi in foto. **Scala** confronta la quota di una gronda di un altro edificio con il tetto da LiDAR. Se la posa sposta più file insieme, correggi prima la camera.

Per la revisione servono le foto di lavoro. Per produrre le proposte serve anche [uv con SAM 3.1](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/docs/facciate.md). La prima esecuzione può scaricare circa 1,6 GB di pesi.

```sh
npm run riferimenti -- --scarica bilotti-da-sud
npm run riferimenti -- --scarica kennedy-asse
npm run isolati -- rivedi "$dir/bilotti-kennedy.json"
npm run isolati -- prepara "$dir/bilotti-kennedy.json"
```

1. **Rivedi.** Apri l’`index.html` indicato nel terminale. Cambia fronte e confronta il bordo proiettato con giunti, gronde e spigoli nella foto. Usa **Scala 1∶1** per lavorare sui pixel originali. Se un tratto è spostato, con **Segna quattro punti** indica i due estremi alla prima quota richiesta, poi alla seconda. Segui la sinistra e la destra del muro visto dalla strada. Puoi annullare una sequenza in corso. Scarica il manifesto e sostituisci il percorso nell’ultimo comando con quello del file corretto.
2. **Prepara.** Una sola esecuzione di SAM tratta le foto che hanno almeno un muro utilizzabile, riprendendo i contorni dalla cache quando possibile. Il comando produce una nuova cartella in `.cache/isolati/` con una scheda per tratto utilizzabile, `rapporto.json` e la pagina locale con i centri. Le foto restano nella cache del catalogo. Non spostare la pagina da sola.
3. **Correggi.** Le aperture suggerite sono tutte da rivedere. Per un muro nuovo copia la scheda scelta in `docs/riferimenti/facciate/` con lo stesso nome e usa `npm run facciate -- rivedi <id>`. Se il muro esiste già, confronta i file prima di integrare le proposte. A parità di tratto, il comando conserva le aperture decise, i rifiuti e gli intervalli ignoti della scheda in archivio. Il nuovo allineamento vale per la copia in cache. Verifica gli intervalli visibili piano per piano prima di [esportare](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/docs/facciate.md).
4. **Misura su un altro scatto.** Per la torre usa la cartella prodotta da `prepara`. Il comando seguente proietta la scheda su una seconda foto senza chiamare SAM. Controlla che il muro coincida e che la foto sia assente dalla scheda di origine. Nella pagina puoi esaminare le coppie e i punti senza corrispondenza.

```sh
npm run riferimenti -- --scarica kennedy-torre
npm run isolati -- misura "$dir/vista-kennedy.json" .cache/isolati/bilotti-kennedy-XXXXXX
```

Su una foto di lavoro, **Anteprima delle file** alterna la scheda originale e la proposta di allineamento. Cambiano i centri e il conteggio degli abbinamenti. In `rapporto.json` trovi i riscontri in `controlli` e la variante in `anteprima`, quando disponibile. Le schede salvate da `prepara` conservano le quote originali. Applica le correzioni scelte in [File e campate](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/docs/facciate.md#correggere-file-e-campate).

## Descrivere un isolato

Copia il [manifesto di Bilotti e Kennedy](bilotti-kennedy.json). Le distanze sono in metri e le quote assolute. Per orientare i lati e stimare la posa usa la [guida alle facciate](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/docs/facciate.md).

- **`foto`** contiene una sola voce per scatto. Usa `id` e `sha256` del catalogo, `size` in pixel originali, la `camera` se disponibile ed eventualmente `specchiata`. Per una foto senza posa servono quattro punti su ogni tratto. L’impronta lega le coordinate alla versione dell’immagine.
- **`controllo`** elenca gli ID riservati all’ultima verifica. Registrali prima di aprire gli scatti di lavoro. I comandi per isolati, singole facciate e materiali escludono dal lavoro ID e impronte di controllo di `../fronti.json` e dei manifesti JSON in questa cartella. Sulle foto riservate usa solo `misura`, dopo aver fissato le varianti. In questo caso viene valutata solo la scheda fornita, senza anteprima. Controlla separatamente ritagli e scatti contigui della stessa serie.
- **`fronti`** contiene un `id` per corpo, il nome della `foto`, la `sagoma` completa di eventuale suffisso e il `lato`, numerato da zero nell’anello EUBUCCO. Con `tratto: [inizio, fine]` puoi prendere solo una parte del lato in metri da sinistra. Nella scheda risultante la distanza riparte da zero. Con `quote: [piede, sommità]` limiti l’alzato. Se conosci le altezze intermedie indica le quote assolute crescenti dei `solai`. Sulle schede esistenti prevalgono i piani già registrati.
- **`guide`** contiene per ogni quota una terna `[quota, [xSinistra, ySinistra], [xDestra, yDestra]]`. Puoi partire senza guide e segnarle sulla foto, dal piede alla sommità. Scegli `tolleranzaPx` in base alla precisione dei riferimenti. Il comando confronta il massimo scarto degli estremi con questa soglia. Se la posa non basta, due coppie distanziate permettono di raddrizzare il tratto sul suo piano. Con punti insufficienti il tratto resta `fermo`. Lo scarto riportato riguarda sempre la posa iniziale. I punti di rettifica non valgono come verifica.
- **`scala`** è facoltativa. Quando la indichi il tratto resta fermo finché la gronda di riscontro è incerta o fuori tolleranza, anche con quattro punti per la rettifica. Per riusare un muro misurato su più lati imposta **`muroDaScheda: true`** come nell’[esempio della Santoro](santoro-riscontro.json).
- **`coperture`** esclude i centri in rettangoli `{xMin, yMin, xMax, yMax}`. Con parti coperte la scheda lascia la visibilità per piano da compilare. In **`lettura`** registra separatamente i centri osservati, le eventuali `zoneVisibili` e la soglia per [abbinare le aperture](../verifica.md). L’algoritmo usa ciascun punto al massimo una volta. Segna il tipo solo quando riconoscibile. Le coordinate partono dall’angolo alto a sinistra della foto, anche con una foto specchiata.

## Risultati del 28 dicembre 2026

### Tre casi già studiati

Sulle foto di lavoro dei due casi ripetibili della [#105](../prova/README.md) il conteggio riguarda **21 centri** letti a mano ai piani superiori. Le coordinate derivano dalle letture degli autori del primo giro. Abbiamo usato gli stessi rettangoli leggibili e una distanza massima di 8 px per tutti i metodi. Ogni cella indica **centri abbinati / proposte spurie** nella zona valutata.

| Fronte | Leggibili | Proposte della #105 | Tratto rettificato | Con solai indicati |
| --- | ---: | ---: | ---: | ---: |
| Lungocrati de Seta | 13 | 0 / 0 | 9 / 0 | 11 / 1 |
| Città 2000 | 8 | 3 / 3 | 3 / 2 | 6 / 3 |
| **Totale** | **21** | **3 / 3** | **12 / 2** | **17 / 4** |

Il conteggio riguarda solo i due casi ripetibili. La tabella restringe le proposte ai piani leggibili e misura la distanza in entrambe le direzioni. A Seta tutte le proposte iniziali cadevano fuori dalla zona, da cui 13 mancanze e zero spurie conteggiate al suo interno. Con le quote dei solai restano in totale 4 mancanze e 4 spurie. Una proposta troppo distante può causare entrambe. Il tipo dei vani resta da verificare.

Le guide sono stime. A Seta gli ultimi 12,8 m e i quattro interpiani da 3,15 m derivano dalle proporzioni in foto. A Città 2000 lo spigolo in alto a destra è prolungato a vista. Gli scarti massimi iniziali sono 216 e 185,7 px. Abbiamo aggiunto i solai di Seta e Città 2000 dopo aver osservato che la stima automatica fondeva due livelli. È una prova retrospettiva. Restano da misurare il tempo di preparazione dei punti e la precisione su nuovi muri.

```sh
for foto in seta-fronti angolo-carrefour; do npm run riferimenti -- --scarica "$foto"; done
npm run isolati -- prepara "$dir/tre-fronti.json"
jq 'del(.fronti[].solai)' "$dir/tre-fronti.json" > .cache/isolati/senza-solai.json
npm run isolati -- prepara .cache/isolati/senza-solai.json
```

Il [test](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/tests/isolati.test.mjs) ripete il confronto delle proposte della #105 sui due fronti ancora riproducibili. [Punti e intervalli riutilizzabili](tre-fronti.json).

### Bilotti e Kennedy

Il [censimento](../copertura.md) individua 10 isolati su 14 con una vista frontale o di scorcio, 7 con almeno due. In questa zona mancano ancora scatti per una prova in cieco su 12–20 fronti consecutivi. Abbiamo riservato sei immagini e provato il metodo su **sei tratti da due foto di lavoro**, entrambe di Benjamin Smith dell’8 marzo 2026. Gli edifici erano già stati studiati in altre ricostruzioni.

| Tratto | Esito | Scarto massimo della posa | Proposte sul tratto |
| --- | --- | ---: | ---: |
| Bilotti, testata rosa | Posa comune | 33,7 px | 12 |
| Bilotti, scala verde | Posa comune | 30,5 px | 7 |
| Bilotti, parte centrale | Rettifica locale | 123,0 px | 56 |
| Bilotti, nord-est | Fermo | Fuori campo | — |
| Kennedy, torre | Posa | 47,5 px | 30 |
| Kennedy, lato est | Fermo | 194,1 px | — |

A Bilotti la posa è stata adattata sul solo corpo rosa usando le quote di due fasce, circa 246,7 e 258,2 m. È un’approssimazione locale. La scala verde adiacente rientra nei 42 px ammessi su 6.588 di larghezza. Sulla parte centrale è stato stimato il giunto di inizio ed è stata esclusa la parte bassa. A Kennedy la posizione di partenza viene dal [confronto fotografico](../../riferimenti/confronti/issue-61.json), con orientamento e campo visivo adattati sulla torre. La tolleranza degli estremi è 48 px su 6.720. Per le due pareti ferme va confermata la corrispondenza con la sagoma prima di aggiungere riferimenti.

Le 105 proposte richiedono revisione. Abbiamo letto una parte delle aperture ai piani superiori. Sulla testata e sulla scala risultano 15 centri su 15 entro 55 px, più due spurie. Sulla torre ne coincidono 15 su 15 entro 60 px. Sulla [seconda vista della torre](vista-kennedy.json), proiettando le stesse aperture con quattro riferimenti diversi, ne coincidono **9 su 15 entro 75 px**, con 6 mancanze e 6 spurie. Le logge hanno profondità e parapetti che la rettifica su un unico piano trascura. Anche lo scarto della posa iniziale può propagarsi alla seconda vista. Le soglie sono stime dipendenti dalla scala delle campate nelle foto. Entrambe le immagini della torre sono di lavoro, della stessa serie. Nessuna foto riservata ha orientato le correzioni.

### Allineare le file della torre

Per ripetere il confronto senza eseguire SAM bastano la seconda foto di lavoro e la [scheda grezza](proposte/kennedy-torre-nord.json) prodotta da `prepara` su `kennedy-asse`. Apri la pagina indicata dal comando e alterna le due viste con **Anteprima delle file**.

```sh
dir=docs/verifica-fronti/isolati
npm run riferimenti -- --scarica kennedy-torre
npm run isolati -- misura "$dir/vista-kennedy.json" "$dir/proposte"
```

| Proposte originali · 9 centri su 15 | Anteprima · 15 centri su 15 |
|---|---|
| ![Sei coppie fuori tolleranza ai piani alti](../../volo/facciate/kennedy-prima.jpg) | ![I quindici cerchi verdi dopo l’allineamento](../../volo/facciate/kennedy-file.jpg) |

[Foto di Benjamin Smith](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg), 8 marzo 2026. Foto e versioni annotate sotto [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

La torre ha sei file regolari di cinque campate. Quando si vede solo la ringhiera, il centro della maschera cade troppo in basso. Usiamo la ringhiera per riconoscere la campata e ricaviamo la quota dalle aperture leggibili. Con un passo di 3,39 m l’anteprima sposta **23 delle 30 proposte**. Le soglie, le zone leggibili e i centri di confronto sono quelli della prova precedente.

| Foto di lavoro | Soglia | Centri prima | Centri in anteprima | Spurie prima → dopo |
|---|---:|---:|---:|---:|
| Torre, `kennedy-asse` | 60 px | 15/15 | 15/15 | 0 → 0 |
| Torre, `kennedy-torre` | 75 px | 9/15 | 15/15 | 6 → 0 |
| Scala verde, `bilotti-da-sud` | 55 px | 6/6 | 6/6 | 0 → 0 |

Un passo imposto a tutte le file abbassava gli abbinamenti da 9 a 8 sulla testata rosa e da 6 a 3 a Città 2000. Per questo la [stima](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/scripts/facciate/file.mjs) richiede almeno tre piani consecutivi con due campate ricorrenti e due aperture leggibili per piano. Sulla testata e sui tre casi della #105 lascia le quote invariate. Restano 9/9 con due spurie sulla testata e 25/29 con quattro spurie sui tre casi. Sul corpo centrale di Bilotti suggerisce 26 spostamenti, da verificare perché mancano letture dei centri.

Sono misure retrospettive su foto usate per sviluppare il metodo. Il [test](https://github.com/CarloLucibello/Cosenza3d/blob/f2e91d0/tests/isolati.test.mjs) verifica le due viste della torre e la separazione dalle immagini riservate. Restano da verificare tipo, profondità e dimensioni delle aperture e da misurare il tempo di revisione su fronti nuovi.

Sul Threadripper PRO 9955WX, con i contorni SAM `cd353890` già in cache, le mediane di cinque giri dopo un avvio di prova sono 0,415 s per `controlla`, 0,836 s per `prepara` sui sei tratti di Bilotti e Kennedy e 0,564 s per `misura` sulla seconda foto della torre. Ogni comando include l’avvio di Node 26.13.1 con `--experimental-strip-types scripts/isolati.mjs`. Sono esclusi npm, inferenza e lavoro sulla scheda.

### Tempi di segmentazione

Nella misura storica con le tre foto della #105 sulla RTX 5090, un unico avvio di SAM impiega **4,33 s** contro **11,33 s** per tre processi separati, circa il 62% di tempo in meno. I 654 oggetti e i contorni sono risultati identici nelle otto esecuzioni. Il modello era disponibile in locale, con revisione `cd353890`. Abbiamo forzato il ricalcolo, includendo avvio di Python, caricamento, riscaldamento CUDA e scrittura del risultato.

| Modalità | Secondi per tre foto, in ordine di esecuzione | Mediana |
| --- | --- | ---: |
| Un solo avvio | 7,30 · 4,32 · 4,24 · 4,34 | 4,33 |
| Tre avvii | 11,31 · 11,34 · 11,40 · 11,16 | 11,33 |

I comandi seguenti provano i due scatti rimasti dopo la rimozione della schermata della Riforma. I loro tempi hanno un denominatore diverso da quelli della tabella. Abbiamo alternato gli avvii in ordine ABBA e poi BAAB, con A per il gruppo. Il primo avvio più lento è incluso.

```sh
foto=(.cache/riferimenti/rive-e-fondovalle/seta-fronti.jpg .cache/riferimenti/citta-2000/angolo-carrefour.jpg)
time uv run --script scripts/facciate/proposte.py --rifai "${foto[@]}"
time for file in "${foto[@]}"; do uv run --script scripts/facciate/proposte.py --rifai "$file"; done
```

Il guadagno riguarda solo la segmentazione. La ricerca della posa, il lavoro sulla scheda e il [confronto in cieco](../metodo.md) con integrazione e correzioni richiedono una misura a parte. Restano aperti gli obiettivi di raddoppiare i fronti approvati per ora, raggiungere il 70% di approvazioni al primo giro e dimezzare il tasso di errori sulle aperture leggibili.

### Controllo della scena e del carico

Confronto con la [#105](https://github.com/CarloLucibello/Cosenza3d/pull/105) su Chromium. I 2.483 file di `dist/citta/` e i dati in `dist/data/` coincidono byte per byte. I componenti si basano sulle [schede dei dettagli](../dettagli.md). La [ricetta di Seta](../materiali.md) produce lo stesso WebP.

Alcune catture JPEG variavano fra esecuzioni al ponte e a Seta. Il confronto con `scripts/confronta.mjs` ha dato differenza zero su 12 viste desktop e 3 da telefono, anche ripetendo la build di partenza con `FLOOR=1`. Coincidono anche le tre catture dei fronti delle 17:30 e sei viste aggiuntive da telefono, incluse le viste di scorcio a Bilotti e Kennedy.

```sh
PHONE=1 node scripts/confronta.mjs .cache/isolati/radenti /percorso/build-105 dist \
  "bilotti-ovest=-601,246,-1372,327,1" "kennedy-corso=-500,241,-1241,174,3" \
  "kennedy-torre=-485,239,-1198,191,10" "angolo=-1384,256,-2249,272,4" \
  "seta=70,246,-212,235,-5" "sud=-585,244,-294,179,11"
node scripts/volo-libero.mjs .cache/isolati/volo.json
```

Sulle 280 pose libere in emulazione telefono coincidono in ogni vista chiamate, triangoli, dati dei blocchi caricati e memoria delle texture. Le stime per le geometrie differiscono in 16 viste, fino a 66.288 byte. I massimi arrotondati restano 102 MB per le texture e 62 MB per le geometrie. I picchi di 269 chiamate, 517 con le ombre e 790.205 triangoli rispettano i [limiti](../../../scripts/phone.mjs) invariati. Resta la prova su un telefono fisico.

Dopo il riallineamento alla [#106](https://github.com/CarloLucibello/Cosenza3d/pull/106) con la clinica Santoro corretta, `npm test` supera 245 test e i collaudi nel browser. Rispetto alla nuova base coincidono i dati della città, le sei viste di scorcio e i risultati dei voli guidati. Ripetendo le 280 pose libere sulla città aggiornata, i massimi sono 269 chiamate, 517 con le ombre, 790.441 triangoli, 102 MB per le texture e 63 MB per le geometrie.

Con i controlli di larghezza e scala e l’anteprima delle file passano 255 test e i collaudi nel browser. In una copia pulita, dopo aver accantonato `src/riforma/est.ts`, `npm run facciate -- esporta` lo rigenera identico dalla scheda. Rispetto alla [#107](https://github.com/CarloLucibello/Cosenza3d/pull/107) coincidono tutti i 2.483 file in `dist/citta/`. In `dist/data/` cambia solo `atlante-web.json` per l’aggiornamento del catalogo.
