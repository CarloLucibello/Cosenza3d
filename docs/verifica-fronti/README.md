# Misurare il lavoro di ricostruzione delle facciate

> I comandi e le pagine citati qui esistevano fino al [commit f2e91d0](https://github.com/CarloLucibello/Cosenza3d/tree/f2e91d0). Oggi c’è la [Regia](../regia.md).

La [prova storica del 28 dicembre 2026](prova/README.md) ha confrontato la lettura manuale con le proposte di posa e aperture della [#93](https://github.com/CarloLucibello/Cosenza3d/issues/93) su tre casi. Quello della Riforma usava una schermata Street View ed è escluso dalle misure e dai controlli ripetibili attuali. Sui due casi ancora utilizzabili i revisori hanno preferito la lettura manuale e nessun fronte ha superato la prima revisione. Il raddoppio dei fronti approvati per ora previsto dalla [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92) resta da dimostrare. Le [catture prima e dopo](../volo/tre-fronti/README.md) documentano il lavoro successivo ai giudizi storici.

[Foto e limiti di ogni caso](scelta.md) · [Manifesto delle viste](fronti.json) · [Procedura per il confronto e i tempi](metodo.md)

La [prova per isolati](isolati/README.md) riprende le proposte grezze sui due muri rimasti e prova una posa condivisa a Bilotti e Kennedy. Prima di correggere le aperture [controlla la larghezza e la scala](riscontri.md). Sulla [torre di Kennedy](isolati/README.md#allineare-le-file-della-torre) puoi confrontare le file prima e dopo l’allineamento. Vedi anche il [censimento delle foto mancanti](copertura.md), le [misure sulle aperture](verifica.md), le [ricette per i materiali](materiali.md) e i [dettagli riutilizzabili](dettagli.md).

## Prima lettura, fuori dal confronto a tempo

| Muro | Porzione leggibile nello scatto di lavoro | Aperture | Prima lettura |
|---|---|---:|---:|
| Lungocrati de Seta | Tre file di balconi sopra i magazzini. In alto la veranda centrale vale come una sola apertura. | 9 | 15,3 s |
| Città 2000, angolo | Una vetrina e due file di una finestra e due accessi ai balconi. Sono esclusi il retro della tenda blu e i vani incerti accanto ai balconi. | 7 | 13,1 s |

I tempi e i giudizi della prova del 28 dicembre 2026 restano nell'archivio storico, inclusa la Riforma. La schermata Street View è stata rimossa e il caso della Riforma resta fuori dalla taratura e dalle nuove verifiche. La prova ripetibile usa soltanto i fronti elencati in [fronti.json](fronti.json).

Le lunghezze e le altezze sono stime dalle proporzioni degli scatti di lavoro e dall'ingombro dei corpi individuati sulla mappa. Le larghezze riguardano il tratto di prova. Le sagome possono coprire più corpi. Altezze dei piani, profondità, sporgenze, tenda, tinte e avvolgibili restano da misurare o confermare. Un punto in `shops` o `rows` lascia intonaco dove la prova esclude un tratto. Una zona esclusa non attesta che lì manchi una porta. La veranda di Seta è approssimata da un balcone.

Il [test](../../tests/verifica-fronti.test.mjs) costruisce i due prospetti ripetibili su volumi di prova isolati a quota zero e conta le aperture effettive del generatore Three.js. Ne risultano 16 su computer e 16 su telefono. La profondità di 6 m, il piano di appoggio e i tetti piani del test servono soltanto a esercitare il generatore. Queste schede preliminari restano un esempio su volumi isolati. Per la prova ogni autore ha ricominciato dalla foto e dalla sagoma.

## Per una nuova prova

Scegli altri scatti di controllo. Quelli del primo giro sono stati aperti e hanno già orientato le rifiniture. Segui il [protocollo](metodo.md) e tieni distinti il tempo della scheda e il lavoro di integrazione in città. Il [confronto dei materiali a Piazza Kennedy](../volo/materiali-facciate/README.md) riguarda un edificio già conosciuto.
