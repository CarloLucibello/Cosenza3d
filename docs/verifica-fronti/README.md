# Tre facciate per misurare il lavoro di ricostruzione

La [prova del 28 dicembre 2026](prova/README.md) ha confrontato la lettura manuale con le proposte di posa e aperture della [#93](https://github.com/CarloLucibello/Cosenza3d/issues/93). I revisori hanno preferito la lettura manuale in tutte e tre le coppie. Nessun fronte ha superato la prima revisione. Il raddoppio dei fronti approvati per ora previsto dalla [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92) resta da dimostrare. Le [catture prima e dopo](../volo/tre-fronti/README.md) mostrano il lavoro successivo ai giudizi.

[Foto e limiti di ogni caso](scelta.md) · [Manifesto delle viste](fronti.json) · [Procedura per il confronto e i tempi](metodo.md)

La [prova per isolati](isolati/README.md) riprende le proposte grezze su questi tre muri e prova una posa condivisa a Bilotti e Kennedy. Prima di correggere le aperture [controlla la larghezza e la scala](riscontri.md). Sulla [torre di Kennedy](isolati/README.md#allineare-le-file-della-torre) puoi confrontare le file prima e dopo l’allineamento. Vedi anche il [censimento delle foto mancanti](copertura.md), le [misure sulle aperture](verifica.md), le [ricette per i materiali](materiali.md) e i [dettagli riutilizzabili](dettagli.md).

## Prima lettura, fuori dal confronto a tempo

| Muro | Porzione leggibile nello scatto di lavoro | Aperture | Prima lettura |
|---|---|---:|---:|
| Piazza della Riforma, sud | Due piani sopra alberi e auto. A sinistra due portefinestre sullo stesso balcone, poi finestra stretta e balcone singolo. | 8 | 16,2 s |
| Lungocrati de Seta | Tre file di balconi sopra i magazzini. In alto la veranda centrale vale come una sola apertura. | 9 | 15,3 s |
| Città 2000, angolo | Una vetrina e due file di una finestra e due accessi ai balconi. Sono esclusi il retro della tenda blu e i vani incerti accanto ai balconi. | 7 | 13,1 s |

La lettura manuale del 28 dicembre 2026 è di un agente senza il riconoscimento automatico delle aperture. Un secondo agente aveva già individuato i muri e scaricato le immagini. Il cronometro parte all'apertura di ogni foto di lavoro e si ferma al salvataggio dei centri approssimati e delle parti da escludere. Per i tre fronti sono trascorsi 44,6 secondi in questa fase e altri 19,2 secondi per trascrivere le [tre schede](manuale.json) nel formato [Side](../../src/corso/types.ts), una volta stabiliti i tratti e le ipotesi sulle dimensioni. I due intervalli escludono ricerca, allineamento, studio delle sagome, scelta delle dimensioni, sviluppo, collaudo, correzioni e revisione. Manca una misura dei minuti umani. Questi intervalli parziali vanno tenuti fuori dal calcolo dei fronti approvati per ora.

Le lunghezze e le altezze sono stime dalle proporzioni degli scatti di lavoro e dall'ingombro dei corpi individuati sulla mappa. Le larghezze riguardano il tratto di prova. Le sagome possono coprire più corpi. Altezze dei piani, profondità, sporgenze, tenda, tinte e avvolgibili restano da misurare o confermare. Un punto in `shops` o `rows` lascia intonaco dove la prova esclude un tratto. Una zona esclusa non attesta che lì manchi una porta. La veranda di Seta è approssimata da un balcone.

Il [test](../../tests/verifica-fronti.test.mjs) costruisce i tre prospetti su volumi di prova isolati a quota zero e conta le aperture effettive del generatore Three.js. Ne risultano 24 su computer e 24 su telefono. La profondità di 6 m, il piano di appoggio e i tetti piani del test servono soltanto a esercitare il generatore. Queste schede preliminari restano un esempio su volumi isolati. Per la prova ogni autore ha ricominciato dalla foto e dalla sagoma.

## Per una nuova prova

Scegli altri scatti di controllo. Quelli del primo giro sono stati aperti e hanno già orientato le rifiniture. Segui il [protocollo](metodo.md) e tieni distinti il tempo della scheda e il lavoro di integrazione in città. Il [confronto dei materiali a Piazza Kennedy](../volo/materiali-facciate/README.md) riguarda un edificio già conosciuto.
