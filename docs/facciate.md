# Facciate dalle foto

Dalla foto di una strada alla descrizione di un palazzo: si sceglie un muro, si allinea la foto, si correggono le aperture proposte e si esportano i dati per il [generatore dei palazzi](../src/corso/types.ts). Le decisioni restano in una scheda per muro, così una facciata si può rigenerare quando migliora il generatore o arriva una foto nuova.

![Pagina di revisione della torre di Piazza Kennedy](volo/facciate/revisione.jpg)

La torre di Piazza Kennedy, trovata e letta senza alcun intervento. In alto il muro raddrizzato, in basso la foto. [Foto di Benjamin Smith](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), con annotazioni.

## Provarlo su un muro già descritto

Servono le dipendenze del progetto e [uv](https://docs.astral.sh/uv/). Al primo uso lo script scarica circa 1,6 GB di modello.

```sh
npm run riferimenti -- --scarica qc-95968
npm run facciate -- rivedi riforma-est
```

Per cominciare da una foto del catalogo basta il suo identificativo:

```sh
npm run riferimenti -- --scarica kennedy-torre
npm run facciate -- nuova torre-kennedy kennedy-torre
npm run facciate -- rivedi torre-kennedy
```

`nuova` trova da sola il palazzo, il lato fotografato, la posizione della fotocamera, i piani e le aperture, in meno di un minuto. Se indichi più foto dello stesso muro, parte dalla più chiara e usa le sue finestre per allineare le altre.

Apri l'indirizzo stampato nel terminale. In alto c'è il muro raddrizzato, in basso la foto con le stesse aperture. Trascina le aperture, i loro bordi o le linee dei piani. Con `Invio` confermi le proposte selezionate, con `Canc` le scarti, con `Ctrl+Z` annulli. Il pannello a destra dice che cosa manca prima di esportare.

| Comando | Che cosa fa |
|---|---|
| `npm run facciate -- nuova <muro> <foto> [altre]` | Crea la scheda da una o più foto. `--sagoma` e `--lato` se vuoi scegliere tu il muro |
| `npm run facciate -- posa <muro> [foto]` | Cerca la camera delle foto che non l'hanno. Con `--rifai` anche delle altre |
| `npm run facciate -- elenco` | Muri descritti e quello che manca a ciascuno |
| `npm run facciate -- allinea <muro> [foto]` | Scarti dei punti di controllo. Con `--risolvi` stima la camera e la salva |
| `npm run facciate -- proponi <muro> [foto]` | Cerca le aperture e aggiunge quelle nuove. Con `--prova` conta senza salvare |
| `npm run facciate -- prospetto <muro> [foto]` | Disegna in `.cache/facciate/prospetti/` il muro raddrizzato e la foto con le aperture |
| `npm run facciate -- rivedi <muro>` | Pagina di correzione, solo su questo computer |
| `npm run facciate -- esporta [muro]` | Scrive i dati per il gioco. Con `--controlla` li confronta soltanto |

## Correggere file e campate

Apri **File e campate** nel pannello di revisione. Le correzioni lavorano sulle proposte già presenti. Dopo averle confrontate con la foto, conferma le aperture dalla sezione **Selezione**. Per tornare indietro usa **Annulla**.

- **Allineamento regolare** propone nuove quote per almeno tre file consecutive con interpiani compatibili e campate che si ripetono. Il pulsante **Mostra anteprima** disegna le nuove posizioni in azzurro sul prospetto. Se corrispondono alla foto, scegli **Applica allineamento**. Lo spostamento conserva altezza, larghezza e tipo delle aperture. Una ringhiera da sola aiuta a individuare la campata. Per la quota servono aperture leggibili sulle altre campate del piano.
- **Spostamento della fila** applica lo stesso scarto verticale alle proposte del piano scelto. Indica lo scarto in metri. Un valore positivo alza la fila. Se un’apertura uscirebbe dal piano, correggi lo scarto o le quote del piano.
- **Schema finestre e logge** applica alle proposte sui piani selezionati il tipo che hai scelto per ogni campata. I metri sono i centri dal bordo sinistro del muro. Lascia «—» sulle campate che vuoi conservare.

Le operazioni lasciano intatte le aperture confermate o stimate, i rifiuti e i tratti ignoti. Ogni applicazione conta come una correzione e lascia le aperture allo stato di proposta. Per una facciata con piani irregolari, correggi le quote sul prospetto e usa la fila o le singole aperture. [Prova su due foto di Piazza Kennedy](verifica-fronti/isolati/README.md#allineare-le-file-della-torre).

## La posa della fotocamera

Per misurare un muro serve sapere da dove è stata scattata la foto. Il programma lo cerca da solo, confrontando la foto con le sagome e le quote LiDAR della città:

- gli **spigoli e le gronde** dei palazzi visibili da un punto devono cadere sulle linee della foto;
- il **profilo dei tetti** deve seguire il bordo del cielo, che ritaglia SAM 3.1;
- **finestre, cornici e marcapiani** del muro, una volta raddrizzati, devono risultare orizzontali e verticali;
- le **aperture già lette** su un'altra foto devono ritrovarsi in questa.

Prova migliaia di punti attorno al muro ad altezza d'uomo, rifinisce i migliori e dice quanto fidarsi. Se il risultato è incerto riprova da un punto più alto, come un balcone, e con la foto specchiata.

| Fiducia | Che cosa significa | Che cosa fare |
|---|---|---|
| **sicura** | Nessun'altra posizione spiega la foto altrettanto bene | Uno sguardo alla sovrapposizione |
| **probabile** | C'è un'alternativa più debole | Controlla gli angoli del muro |
| **incerta** | Due posizioni si equivalgono, oppure si riconosce poco | Correggila o scegli un'altra soluzione |

### Correggerla a mano

Nella pagina di revisione, sulla foto:

- **trascina i rombi** agli angoli del muro. La camera si muove il meno possibile e l'angolo resta fissato;
- premi **C** per vedere la città del modello sopra la foto. Gli spigoli celesti devono cadere su quelli veri e la linea arancione sui tetti;
- premi **X** per rifinire da dove sei arrivato;
- con **Cerca da sola** riparte la ricerca e compaiono le altre soluzioni. Un clic le mostra;
- **Regolazione fine** sposta direzione, inclinazione, campo visivo, distanza e altezza a piccoli passi.

Le aperture già confermate sono in metri sul muro e non si muovono. Dopo una correzione usa **Proponi di nuovo** per le altre.

## Descrivere un muro nuovo a mano

1. **Scheda.** Di solito la crea `nuova`. Per scriverla a mano parti da [riforma-est.json](riferimenti/facciate/riforma-est.json). `muro.da` e `muro.a` sono gli estremi in pianta, da sinistra a destra per chi guarda dalla strada, presi dalla sagoma EUBUCCO. `piani` elenca le quote assolute dei solai. In `foto` bastano l'identificativo del [catalogo](riferimenti/README.md), l'impronta e le dimensioni in pixel. Le foto restano fuori dal repository.
2. **Allineamento.** Se la ricerca non basta, per una foto quasi frontale usa quattro punti ben distribuiti, `[s, y]`: metri da sinistra e quota. Tieni almeno due punti con `"uso": "verifica"`, che non entrano nel calcolo. Se il muro è di scorcio parti da una `camera` e usa anche `rette`: spigoli, pluviali e stipiti sono verticali, marcapiani e davanzali orizzontali.
3. **Proposte e revisione.** Una proposta con il punto interrogativo è al bordo, coperta da un ostacolo o incerta. Il modello distingue i balconi dalle finestre, ma non le logge, la sporgenza o un portone da una vetrina.
4. **Ciò che non si vede.** Segna i tratti `visibile` di ogni foto. Quelli che nessuna foto mostra vanno in `ignoti` con il motivo e una scelta: `cieco` o `stimato`. Senza questa scelta l'esportazione si ferma.
5. **Misure.** `misure` accetta sporgenza dei balconi, rientro delle logge, arretramento dei vetri e davanzali, ciascuna `osservato` o `stimato`. Quelle che mancano restano ai valori usati finora.
6. **Esportazione.** Il file indicato in `uscita` è generato: correggi la scheda, non il file. `tests/facciate.test.mjs` controlla che corrispondano.

Una nuova inferenza aggiunge solo ciò che manca: le aperture già decise e quelle scartate restano come sono. Se le proposte risultano tutte spostate nello stesso verso il comando lo dice. In quel caso è sbagliata la camera, non le aperture.

## Prova sulle prime tre facciate

Prova del 28 dicembre 2026 con [SAM 3.1](https://huggingface.co/unsloth/sam3.1) su una RTX 5090, circa 0,2 secondi per foto e 2 GB di memoria. Senza scheda grafica servono circa 12 secondi per foto.

| Muro | Proposte | Scartate | Corrette | Aggiunte a mano |
|---|---:|---:|---:|---:|
| Riforma, fronte est, solo la foto del 2026 | 9 | 0 | 5, soglie nascoste dalle ringhiere | 1, sotto la tenda |
| Ex INPS, fronte centrale | 34 | 4 | 2, un bordo tagliato e un tipo | 4, fuori dal fotogramma |
| Ex clinica Santoro | 24 | 14 | 0 | 5, logge, portico e vetrina |

Le proposte scartate sono quasi tutte finestrini di auto e infissi dentro le logge.

**Riforma, verifica su una foto esclusa.** Le aperture sono state lette sulla foto pubblicata nel 2026 e confrontate con quella del 2018, che mostra il piano terra senza la tenda. Tutte e dieci corrispondono, comprese le porte che la tenda copre in parte. I centri distano fra 0,17 e 0,54 m, quasi sempre nello stesso verso: tolto lo spostamento comune di circa 0,45 m, nove su dieci stanno entro 0,25 m. Le misure prese a mano dalla stessa foto hanno lo stesso spostamento (0,11–0,63 m), quindi dipende dalla posa. La scheda finale usa le posizioni della foto del 2018.

**Ex INPS.** Il secondo piano esce `WBBBBBW` senza correzioni e i quattro piani coincidono con la [descrizione fatta a mano](../src/isonzo/inps.ts). I centri delle campate distano al massimo 0,3 m. Posa e quote dei piani sono le stesse, quindi il confronto riguarda solo la lettura delle aperture.

**Ex clinica Santoro.** Il modello trova le nove finestre laterali e nessuna delle tre logge. La scheda era stata aperta sull’isolato sbagliato, come il modello del gioco: il fronte misurava 18–19 m contro i 24,6 della sagoma, e quella differenza era il segnale. La clinica è all’angolo con via Monte Santo, dove il fronte è di 18,7 m. [Come si è capito](places/via-isonzo.md#dove-si-trova-lex-clinica)

### La posa trovata da sola

Prova del 28 dicembre 2026. Sulle quattro foto con posa già risolta a mano l'errore è misurato sul muro, senza dare al programma alcun punto.

| Foto | Lungo il muro | In altezza | Fiducia |
|---|---:|---:|---|
| Ex INPS | 0,7 m | 0,5 m | incerta |
| Riforma, foto del 2026 | 1,5 m | 0,2 m | incerta |
| Riforma, foto del 2018 | 1,8 m | 0,4 m | probabile |
| Ex clinica Santoro | 0,6 m | 2,2 m | sicura |

La riga della Santoro è stata rifatta sul muro giusto. Sull’isolato sbagliato il programma la dava «incerta» con un punteggio di 30,3. Su quello giusto dà 48,3 e «sicura». La prima lettura della gronda oltre via Monte Santo dava circa mezzo metro di scarto dal rilievo con la posa manuale e due metri con quella automatica. Il [controllo ripetibile su due pixel](verifica-fronti/riscontri.md) usa i piani di tetto ricavati dal LiDAR. Gli scarti massimi sono 1,11 e 1,42 m. Il punteggio di posa da solo lascia aperta la verifica della scala.

Poi undici foto di sei palazzi mai descritti, giudicate a occhio sulla sovrapposizione.

| Palazzo | Foto | Esito |
|---|---:|---|
| Torre di Piazza Kennedy | 4 | Giuste |
| Palazzo della Farmacia, dietro le sculture | 2 | Giuste, con meno di 2 m di scarto |
| Blocco rosa e verde di Piazza Bilotti | 2 | Una giusta, una sbagliata |
| Stazione di Casali | 1 | Giusta |
| Istituto Valentini-Majorana | 1 | Giusta |
| Palazzo rosa di via Isonzo, foto specchiata e radente | 1 | Sbagliata |

**Nove su undici sono giuste e le due sbagliate risultano «incerte».** Anche alcune giuste però lo sono: la fiducia bassa chiede un controllo, non dice che la posa è sbagliata. I pesi del punteggio sono stati scelti su nove foto, cinque delle quali compaiono anche in questa tabella, quindi su palazzi nuovi il risultato può essere un po' peggiore.

![Palazzo della Farmacia da due foto](volo/facciate/farmacia.jpg)

A sinistra il muro ritrovato in fondo alla piazza, a destra lo stesso muro raddrizzato dalle due foto: le finestre coperte dalle sculture in una si leggono nell'altra. Foto di Vittorio martire, [prima](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(3).jpg) e [seconda](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), con annotazioni.

Una foto chiara richiede circa 15–20 secondi con 14 processori, una incerta 50–100 perché il programma prova anche dall'alto e specchiata.

### Tempi

| Metodo manuale, un agente | Posa | Conteggio e misure | Scheda | Totale |
|---|---:|---:|---:|---:|
| Riforma, fronte est | 1,4 min | 2,5 min | 0,5 min | 4,4 min |
| Ex clinica Santoro | 4,9 min | 1,4 min | 0,8 min | 7,0 min |

**Il raddoppio proposto in [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92) non è ancora dimostrato.** Le tre schede sono state fatte mentre si scriveva lo strumento e non c'è un tempo assistito confrontabile. Dai tempi manuali si vede però dove sta il costo: la posa ne prende dal 32 al 70 per cento. Ora la trova il programma, ma quanto si guadagna resta da misurare su facciate nuove. La pagina di revisione registra i minuti attivi in `tempi`, per misurare le prossime facciate.

## Limiti

- La ricerca della posa conosce solo sagome e quote LiDAR del 2009–2014. Non riesce sui monumenti che nelle sagome non hanno la loro forma, come il Duomo, né di notte. Fatica sulle viste molto radenti e su quelle con poco cielo.
- La ricerca parte dal palazzo indicato nel catalogo e non lo mette in dubbio: su un isolato sbagliato può trovare lo stesso una posa plausibile. Se la larghezza o il numero dei piani non tornano con la sagoma, controlla prima di tutto che cosa si vede ai lati e oltre la traversa.
- Un errore di 1–2 m lungo il muro sposta tutte le aperture insieme. Le distanze fra loro restano giuste, ma la prima campata va controllata.
- I piani si ricavano dalle file di finestre: il piano terra e i mezzanini sono spesso da correggere.
- Il muro è un piano solo: corpi arretrati e risvolti vogliono una scheda a testa.
- I contorni del modello hanno un errore di alcuni pixel. A un pixel corrispondono circa 7 cm sul fronte della Riforma e 2 cm alla Santoro.
- Colori, tetto, insegne e ciò che sta davanti al muro si descrivono ancora a mano.

La prova con MoGe confronta la posa con i riferimenti già annotati a Kennedy e alla Riforma. [Risultati e ripetizione](prove-posa/README.md#moge-sulle-facciate)
