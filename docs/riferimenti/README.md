# Riferimenti fotografici

[Atlante per settore](atlante/README.md) · [Indice per luogo e isolato](indice.md) · [Archivi consultati e sequenze stradali](ricerca.md) · [Sopralluoghi da programmare](https://github.com/CarloLucibello/Cosenza3d/issues/14)

Nell’indice, scegli un luogo per aprire il gioco nella stessa zona. I numeri aprono le immagini. Sotto ogni tabella trovi i crediti, il collegamento alla fonte, la direzione di ripresa e cosa cercare nella foto. La colonna **Sul posto** suggerisce da dove completare il rilievo.

Per confrontare una piazza in epoche diverse parti dalle [serie fotografiche dell’Arenella, di piazza Toscano e di Villa Vecchia](ricerca.md#confrontare-lo-stesso-luogo-in-epoche-diverse). Per le strade usa le [traverse del Corso](indice.md#traverse-del-corso), [via Misasi e via Popilia](indice.md#moderna-urbana) o le [rive e il fondovalle](indice.md#rive-e-fondovalle).

## Cercare per area

Escludi le schermate Street View anche quando sono ripubblicate da terzi. Controlla la fonte, le filigrane e la data di ripresa. Per [Piazza della Riforma](../places/piazza-della-riforma.md) e le [torri di via degli Stadi](../places/marulla.md#torri-di-via-degli-stadi) sono state ritirate dieci immagini. Altri due riferimenti sono stati esclusi in via precauzionale dopo la [ricognizione di via Misasi](../foto-citta/loreto-misasi.md#via-riccardo-misasi). Per lo stesso motivo sono fuori anche una vista di via Galluppi e una di piazza Kennedy pubblicate da QuiCosenza, con targhe o volti sfocati e la resa di un panorama stradale, una di corso Umberto I pubblicata da Calabria News 24 con le targhe sfocate, due immagini con la filigrana di Google nel cielo e una di piazza Kennedy con la croce di navigazione sul selciato. Il catalogo e la [Regia](../regia.md) riconoscono i diciotto file anche sotto altri nomi tramite l’impronta SHA-256. Una copia ricodificata richiede un controllo visivo.

La mappa di **Fotografa la città** e la graduatoria della **Regia** uniscono le viste web alle foto approvate della [raccolta privata](../raccolta.md#aggiornare-la-copertura-dellatlante). Per un edificio o un isolato servono una frontale e uno scorcio. Per un luogo basta una delle due viste. Una foto approvata conta per tutti i palazzi che mostra, come nel campo `viste` del catalogo, e una volta sola nel totale del settore. Una foto attribuita all’isolato non completa le singole sagome. Un palazzo senza scheda web può ricevere la sua prima vista dalla raccolta.

L’indice Markdown, l’atlante statico e i link nelle schede documentano le fonti web. Le viste degli utenti arrivano come conteggi all’apertura della mappa. File, dati personali e punti di scatto privati restano fuori da Git. Il campo `punto` indica il soggetto e il campo `gioco` permette di aprire un’inquadratura nella scena.

Vite genera `data/mappa-foto.json` dal catalogo a ogni build e usa la stessa funzione in sviluppo. Il parametro `riferimento` apre un luogo o un settore. Il parametro `scatto` apre il punto da cui è stata ripresa una foto, quando documentato.

L’[atlante](atlante/README.md) divide l’intera [area esplorabile](../../src/areas.ts) in 124 settori con quattro griglie. La città fino a Z −2760 ha otto colonne da ovest a est, da A ad H, e sette righe da nord a sud, con settori di circa 453 × 466 m. [A1](atlante/README.md#a1) è all’angolo nord-ovest, [H7](atlante/README.md#h7) contiene Duomo e Teatro Rendano. Per confrontare le sponde passa da [G6](atlante/README.md#g6) a [H6](atlante/README.md#h6). La zona nord ha una griglia propria di sei colonne, da I a N, e quattro righe, con settori di circa 417 × 385 m: così i primi 56 settori restano dove sono e i collegamenti già pubblicati continuano a valere. La [stazione di Vaglio Lise](atlante/README.md#m3) è in M3. Allo stesso modo la zona est ha le colonne O e P e quattro righe, con settori di 450 × 400 m. L’[ingresso del cimitero](atlante/README.md#p2) è in P2, [Casali](atlante/README.md#o4) in O4. Rende ha le colonne da Q a V e sei righe, con settori di circa 417 × 400 m: [via Mascagni](atlante/README.md#s2) è in S2, il [Municipio](atlante/README.md#s1) in S1, lo [Stadio Lorenzon](atlante/README.md#r5) in R5.

La griglia conta per settore le immagini frontali e di scorcio dei soggetti con posizione verificata. Se una foto mostra tre palazzi nello stesso settore, vale una volta. Se mostra soggetti in due settori, vale una volta in ciascuno. I riferimenti con posizione di zona rimangono consultabili nella scheda e nell’elenco dei luoghi da precisare. Le riprese verticali servono per tetti, corti, pendenze e vegetazione. Il loro campo visivo è diverso da quello della camera del gioco alla quota massima di 550 m.

Nell’[indice](indice.md) trovi anche i vicoli da identificare, i tratti di strade lunghe senza incroci riconoscibili e le altre foto senza settore. Per orientarti tra i modelli vedi [centro storico e fiumi](../places/centro-storico.md) e [quartieri e collegamenti](../places/quartieri.md).

## Scaricare le foto

Dalla radice del progetto, dopo [l’installazione](../../README.md#avvio-in-locale), esegui

```sh
npm run riferimenti -- --scarica
```

Per affiancare una foto alla stessa inquadratura del gioco usa le [coppie di confronto](#ripetere-le-inquadrature-di-un-confronto).

- Puoi limitare il download a un settore con la lettera maiuscola (`npm run riferimenti -- --scarica H7`). Ottieni il riquadro e tutte le foto associate ai suoi soggetti, comprese quelle storiche. Usa `--scarica atlante` per il solo mosaico, `--scarica citta-2000` per una zona o `--scarica bergamini-porta` per una foto.
- Le copie stanno in `.cache/riferimenti/<zona>/<id>.<estensione>`. Il comando controlla l’impronta SHA-256 prima di scrivere e a ogni riuso. Se un sito limita i download, ripeti il comando più tardi. I file già verificati restano disponibili. Se il contenuto è cambiato, confronta le due versioni prima di aggiornare l’impronta.
- Foto e catture restano nella cache esclusa da Git e dal sito.

Per la [foto di Casali del 2014](https://www.flickr.com/photos/pierpalol/13996711544/) Flickr ha restituito un JPEG con metadati diversi. Il confronto delle due copie ha dato gli stessi valori RGB in tutti i 900 × 600 pixel. Se la cache contiene la versione precedente, sposta il solo file `.cache/riferimenti/stazione-casali/casali-facciata-2014.jpg` fuori dalla cartella e ripeti `npm run riferimenti -- --scarica casali-facciata-2014`.

## Ripetere le inquadrature di un confronto

Il [manifesto dell’issue #61](confronti/issue-61.json) collega ogni foto dell’atlante alla posizione e all’ottica con cui è stata affiancata alla scena. Per l’elenco degli identificativi usa `npm run confronti -- --elenco`. Se cambi il gioco, ripeti la build e cattura le viste interessate.

```sh
npm run build
npm run confronti -- duomo-portale casali-stazione
```

Il comando apre Chromium una volta e scrive i JPEG e `README.md` in `.cache/confronti/`. Senza identificativi cattura tutte le pose. Il Markdown collega le foto alle fonti del catalogo. Con `DIST=<cartella>` puoi ripetere la cattura su un’altra build che include la modalità di cattura.

Se una posa è stimata solo per il confronto, puoi mettere `"soloConfronto": true` dentro `camera`. La cattura funziona come per le altre pose. Durante la costruzione della città quella posa non serve a tenere libero lo spazio davanti all’obiettivo da alberi, auto e arbusti. Le [viste del Campo Scuola e di Vaglio Lise](../places/pista-banchine.md) usano questa opzione.

Per aggiornare l’issue, pubblica i JPEG con gli stessi nomi nel repository. Passa a `--markdown` l’URL della cartella fissato al commit delle immagini e a `--aggiorna` il corpo scaricato dell’issue. Il comando produce su standard output un corpo pronto per la revisione con le sole righe selezionate riscritte. Usa `--markdown` da solo per produrre una nuova tabella.

```sh
gh issue view 61 --json body --jq .body > .cache/confronti/issue.md
npm run --silent confronti -- --aggiorna .cache/confronti/issue.md \
  --markdown 'https://github.com/CarloLucibello/Cosenza3d/blob/COMMIT/docs/volo/confronti-fotografici' \
  duomo-portale casali-stazione > .cache/confronti/issue-aggiornato.md
```

Dopo la revisione, pubblica il file con `gh issue edit 61 --body-file .cache/confronti/issue-aggiornato.md`.

Per aggiungere una coppia alla raccolta inserisci nel manifesto un identificativo e l’ID di una foto già catalogata. `pose` contiene X, Y, Z in metri locali e azimut e inclinazione in gradi. `scatto`, facoltativo, è l’ora locale della foto, per esempio `2026-03-08T10:02`: la cattura usa il sole di quel momento. Inseriscilo solo se l’ora è affidabile, per esempio dal GPS. `size` è la dimensione della cattura in pixel, `fov` il campo verticale e `roll` l’eventuale rotazione in gradi. Se la foto ha le verticali raddrizzate, `centro` dice dove cade l’asse ottico, in frazioni di larghezza e altezza. Conserva nel Markdown i commenti `confronto` associati alle righe e i due marcatori `confronti` della sezione.

## Come contare gli isolati

Un isolato è un’unità da confrontare sul posto. Corrisponde a una sagoma EUBUCCO o a un complesso, come le Quattro Torri. Le parti di una stessa sagoma e gli edifici del complesso si contano insieme. Il primo censimento comprende i 14 isolati di [Corso nord](../places/corso-nord.md), i cinque di [Città 2000](../places/citta2000.md) e i due complessi di [via degli Stadi](../places/via-stadi.md). Piazze, impianti sportivi e immagini ancora da localizzare con precisione sono luoghi separati.

Una **frontale** permette di leggere un prospetto quasi di fronte, anche se ne mostra solo una parte. Uno **scorcio** mostra il fianco, l’angolo o la successione dei fronti. Per entrare nel conteggio delle coppie servono due immagini distinte. Una vista dall’**alto** documenta tetti e corti. Un **dettaglio** isola pochi elementi. Una coppia permette un primo confronto, ma possono ancora mancare intere ali, i piani bassi o una conferma recente.

Lo stesso scatto pubblicato due volte, ritagliato o ricompresso, vale una volta sola e non conferma sé stesso. Le copie sono in [`doppioni.json`](confronti/doppioni.json), insieme alle raffiche riprese dallo stesso punto: sette coppie e dodici su 1.067 foto. Dopo aver aggiunto foto, con le copie in cache, rifai il confronto con `uv run --script scripts/facciate/doppioni.py`, un paio di minuti. Riconosce le copie dal contenuto, non quelle ruotate o specchiate.

Una foto può documentare più luoghi, anche con ruoli diversi. L’indice la numera una volta sola per zona. Le foto marcate come storiche rimangono nella tabella delle fonti, fuori dai conteggi di copertura. Per il [modello del Corso](../places/corso-mazzini.md#fonti) valgono solo fotografie documentabili dal 2015 in avanti.

## Aggiungere una zona o una foto

1. Modifica il JSON della zona o creane uno in questa cartella seguendo [Città 2000](citta-2000.json). Il nome del file senza estensione identifica la zona. Usa lettere minuscole, numeri e trattini. Indica `zona`, `scheda` (nome del file in `docs/places/` senza estensione) e `verifica` (giorno dell’ultimo controllo).
2. In `luoghi` assegna una chiave locale a ogni soggetto. Servono `nome`, `tipo` (`isolato` o `luogo`), `gioco` e `sopralluogo`. Per un soggetto identificato aggiungi `edificio` o `complesso` con il suo [ID persistente](../ontologia.md). Il catalogo ricava le sagome dal registro. Negli altri casi usa `sagome` con gli ID di `buildings.json`, `ovest.json`, `collegamento.json`, `nord.json`, `rende.json` o `est.json` in `public/data/`. L’ID senza suffisso comprende tutte le parti. Per `gioco` usa `[x, y, z, azimut, inclinazione]` in metri locali e gradi. Per `punto` usa le coordinate locali `[x, z]` del soggetto, ad esempio il centro della sagoma o il tratto di strada identificato. Se la fonte conferma solo la zona di un luogo, usa un punto rappresentativo con `puntoIndicativo: true`. Ometti `punto` quando manca anche un riferimento di zona affidabile. Un luogo ancora da identificare può avere `sagome: []` e `gioco: null`.
3. Aggiungi un solo elemento a `foto` per immagine. Scegli un `id` stabile e univoco nel catalogo. In `viste` associa ogni chiave locale visibile a `frontale`, `scorcio`, `alto` o `dettaglio`. Specifica `direzione` e `nota` con i particolari verificabili e gli eventuali dubbi. Usa `storica: true` per documentare una configurazione superata.
4. Registra `fonte`, `url` della pagina o dei metadati e `immagine` con l’URL diretto della copia esaminata. Indica `autore` e `licenza` se dichiarati, altrimenti `null`. La firma di un articolo da sola non identifica il fotografo. Il file disponibile può essere una versione ridotta o ricompressa.
5. In `data` conserva la precisione della fonte (`AAAA`, `AAAA-MM` o `AAAA-MM-GG`). In `tipoData` distingui `scatto`, `pubblicazione`, `caricamento` e `intervento`. Con data ignota usa `data: null` e `tipoData: "ignota"`. Un articolo recente può riutilizzare uno scatto di anni prima.
6. Controlla la foto e ricava `sha256` con `shasum -a 256 percorso-del-file`. Esegui `npm run riferimenti` per verificare i dati e rigenerare [indice](indice.md) e [atlante](atlante/README.md). Salva in Git i dati e le due pagine insieme. `npm run check:world` ne verifica l’allineamento senza collegarsi alle fonti.

Per mostrare una foto nel livello **Punti di scatto**, usa `scatto.punto` con le coordinate locali `[x, z]` ricavate dalla posizione pubblicata della fotocamera nella pagina della fonte. Da WGS 84 proietta in UTM 33N e usa `x = E - 608550` e `z = 4349660 - N`. Aggiungi `scatto.azimut` quando la direzione è documentata, in gradi in senso orario dal nord, da 0 incluso a 360 escluso. Su Wikimedia Commons controlla che la scheda riporti la posizione della fotocamera. Se cade lontano dal punto compatibile con la vista, conserva solo la posizione del soggetto. Se la bussola è incoerente con gli elementi visibili, ometti l’azimut. Le coordinate inviate con i contributi si consultano tramite la raccolta privata. [Posizioni della fotocamera su Commons](https://commons.wikimedia.org/wiki/Template:Location) · [Raccolta privata](../raccolta.md)

### Fonti per le nuove inquadrature

| Luogo | Riscontro |
|---|---|
| Palazzo rosso e bianco e Palazzo degli Uffici | Insegna, quattro assi di finestre e tre abbaini sulla foto del primo. Scalinata e ali su Piazza XI Settembre per il secondo. Le sagome sono già nel [modello di Corso Mazzini](../places/corso-mazzini-centro.md). [Foto del palazzo rosso e bianco](https://commons.wikimedia.org/wiki/File:Edificio_Corso_Mazzini_-_Cosenza.jpg) · [Palazzo degli Uffici](https://calabriastraordinaria.it/luoghi/piazza-xi-settembre-palazzo-degli-uffici-cosenza) |
| Viale degli Alimena | L’edificio curvo dell’ex INAM corrisponde al civico 8. Il supermercato si trova più a nord lungo il viale. [Censimento del Ministero della Cultura](https://censimentoarchitetturecontemporanee.cultura.gov.it/scheda-opera?id=2243) · [Eurospar su OpenStreetMap](https://www.openstreetmap.org/node/11822037337) |
| Piscina, parco inclusivo e distretto | Le posizioni della piscina e del civico 140 provengono dalle schede esistenti. Il parco inclusivo è nel Campo Scuola. [Piscina](../places/zona-nord.md) · [Campo Scuola](https://www.fattorecampo.org/2023-24/cosenza/) · [Indirizzo del distretto](https://www.asp.cosenza.it/images/distretto_news/Manifestazione%20interesse%20DIRIGENTI%20MEDICI%20cosenza-savuto.pdf#page=3) |
| Pro Cosenza e cupole geodetiche | Il campo di via Libero Grassi e la fila di tre basi circolari lungo viale Magna Grecia si riconoscono nelle viste dall’alto. [FIGC Calabria](https://www.crcalabria1.it/public/35/files/COMUNICATI%2024_25/LND/c.u.n3del15ottobre2024.pdf#page=5) · [Veduta storica delle cupole](https://commons.wikimedia.org/wiki/File:CUPOLE_GEODETICHE_COSENZA.jpg) · [Settore I4](atlante/README.md#i4) |
| Corso, Viale Mancini e Parco del Benessere | La scultura di San Giorgio, lo skatepark e i campi delimitano le zone di partenza. Le raccolte di foto coprono anche altri tratti. [Museo all’aperto](https://www.calabriafilmcommission.it/location/museo-aperto-bilotti-corso-mazzini/) · [Progetto dello skatepark](https://ctrlz-design.com/projects/cosenza-skatepark-2023/) · [Skatepark su OpenStreetMap](https://www.openstreetmap.org/way/1263548520) |
| Vie Misasi, Monte Santo, Isonzo, Panebianco e viale della Repubblica | Le posizioni di zona seguono gli assi stradali su OpenStreetMap. Tra i riscontri ci sono le scuole di via Misasi, il civico dell’ex clinica in via Isonzo ([posizione](../places/via-isonzo.md#dove-si-trova-lex-clinica)) e l’incrocio di via Simonetta, dove è stata rimossa la rotatoria. [Scuole di via Misasi](https://www.cosenzaduepuntozero.it/tratto-via-misasi-ex-roma-diventa-zona-pedonale/) · [Via Isonzo 38](https://www.regione.calabria.it/wp-content/uploads/2024/04/decreto_5636_del_23-04-2024revoca-santoro.pdf#page=4) · [Incrocio di via Simonetta](https://www.openstreetmap.org/node/4773246825) |
| Piazza dei Caduti di Razzà, polo sanitario di Serra Spiga e tabacchi | I civici e le descrizioni delle fonti delimitano la zona da verificare. [Ultimo lotto di via Popilia](https://quicosenza.it/news/cosenza-300mila-piazza-caduti-di-razza-popilia/) · [Polo sanitario](https://www.aisd.it/il-centro-di-terapia-del-dolore-del-distretto-cosenza-savuto-dellasp-di-cosenza/) · [Civici 478 e 480](https://www.consorzioautolineetpl.it/rivendite_tpl.php) |
| Cimitero, Città 2000, vie degli Stadi e Telesio | Le partenze di zona si appoggiano al piazzale dei colombari, alla rotatoria presso lo stadio, al nucleo di Città 2000 e al centro storico. Le schede mantengono le indicazioni su che cosa verificare sul posto. [Catalogo del cimitero](cimitero.json) · [Città 2000 su OpenStreetMap](https://www.openstreetmap.org/node/11530590159) · [Catalogo di Telesio](telesio.json) |

Per la cappella comunale del cimitero serve il punto del vecchio ingresso. Per l’ex circoscrizione di via Popilia serve il civico o un secondo riscontro dell’edificio. Per la recinzione in laterizio di via degli Stadi serve identificare il cancello vicino all’attraversamento citato nella fonte. La foto utilizzata per le gallerie dell’A2 compare a corredo di più cantieri e la sua attribuzione richiede una conferma. [Segnalazione sull’attraversamento](https://quicosenza.it/news/222567-via-degli-stadi-rally-giornaliero-e-strisce-pedonali-invisibili-lappello-al-sindaco/)

I [dati dei settori](atlante/settori.json) raccolgono per ogni riquadro descrizione visiva, credito, data di ripresa, risoluzione e accuratezza in metri, oltre all’impronta del file. [Lo script dei settori](../../scripts/settori.mjs) ricava i centri e gli URL dai quattro rettangoli del gioco. Se la fonte cambia, confronta i due riquadri e controlla i nuovi metadati prima di aggiornare l’impronta e la descrizione.

## Altri materiali

Le [schede dei luoghi](../places/) descrivono le scelte di modellazione. Per il centro storico vedi anche [monumenti](../monumenti.md), [Duomo](../duomo.md), [Castello](../castello.md), [ponti](../ponti.md), [materiali](../materiali.md) e [confronti visivi](../places/confronti.md). Le [catture del gioco](../volo/) restano separate dalle foto reali. Per misurare quote e contorni consulta [rilievo LiDAR](../rilievo.md), [edifici](../edifici.md) e [attribuzioni dei dati](../../public/data/README.txt).
