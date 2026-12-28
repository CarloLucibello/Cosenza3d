# Tre facciate per misurare il lavoro di ricostruzione

La [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92) propone di raddoppiare i fronti approvati per ora attiva, mantenendo la qualità nelle viste di controllo. Abbiamo preparato tre casi, una prima ricostruzione manuale delle parti leggibili e il confronto tra due build. **Il guadagno complessivo rimane da misurare.** La [prova dei materiali a Piazza Kennedy](../volo/materiali-facciate/README.md) riguarda un edificio già conosciuto.

[Foto e limiti di ogni caso](scelta.md) · [Manifesto delle viste](fronti.json) · [Procedura per il confronto e i tempi](metodo.md)

## Che cosa è pronto

| Muro | Porzione leggibile nello scatto di lavoro | Aperture | Prima lettura |
|---|---|---:|---:|
| Piazza della Riforma, sud | Due piani sopra alberi e auto. A sinistra due portefinestre sullo stesso balcone, poi finestra stretta e balcone singolo. | 8 | 16,2 s |
| Lungocrati de Seta | Tre file di balconi sopra i magazzini. In alto la veranda centrale vale come una sola apertura. | 9 | 15,3 s |
| Città 2000, angolo | Una vetrina e due file di una finestra e due accessi ai balconi. Sono esclusi il retro della tenda blu e i vani incerti accanto ai balconi. | 7 | 13,1 s |

La lettura manuale del 28 dicembre 2026 è di un agente senza il riconoscimento automatico delle aperture. Un secondo agente aveva già individuato i muri e scaricato le immagini. Il cronometro parte all'apertura di ogni foto di lavoro e si ferma al salvataggio dei centri approssimati e delle parti da escludere. Per i tre fronti sono trascorsi 44,6 secondi in questa fase e altri 19,2 secondi per trascrivere le [tre schede](manuale.json) nel formato [Side](../../src/corso/types.ts), una volta stabiliti i tratti e le ipotesi sulle dimensioni. I due intervalli escludono ricerca, allineamento, studio delle sagome, scelta delle dimensioni, sviluppo, collaudo, correzioni e revisione. Manca una misura dei minuti umani. Questi intervalli parziali vanno tenuti fuori dal calcolo dei fronti approvati per ora.

Le lunghezze e le altezze sono stime dalle proporzioni degli scatti di lavoro e dall'ingombro dei corpi individuati sulla mappa. Le larghezze riguardano il tratto di prova. Le sagome possono coprire più corpi. Altezze dei piani, profondità, sporgenze, tenda, tinte e avvolgibili restano da misurare o confermare. Un punto in `shops` o `rows` lascia intonaco dove la prova esclude un tratto. Una zona esclusa non attesta che lì manchi una porta. La veranda di Seta è approssimata da un balcone.

Il [test](../../tests/verifica-fronti.test.mjs) costruisce i tre prospetti su volumi di prova isolati a quota zero e conta le aperture effettive del generatore Three.js. Ne risultano 24 su computer e 24 su telefono. La profondità di 6 m, il piano di appoggio e i tetti piani del test servono soltanto a esercitare il generatore. Le schede rimangono fuori dalla città finché non si verificano posizione, piani coperti, sagome, tetti e collisioni.

## Come ripartire

1. Per la prova assistita della [#93](https://github.com/CarloLucibello/Cosenza3d/issues/93) usa lo stesso insieme di foto di lavoro. Tieni fuori le tre foto di controllo dalla taratura e dalle correzioni. Chi produce la variante assistita deve partire dalla foto e dalla sagoma senza vedere le schede manuali. Segnala ogni riuso. I controlli della Riforma e di Città 2000 erano già stati visti per altri lavori sul contesto.
2. Esegui un giro completo per metodo e per fronte, alternando l'ordine. Registra i tempi dall'inizio e annota sia le stime sia le parti coperte. Per valutare i materiali sulle immagini prive di licenza servono scatti autorizzati. La coppia di Seta ha licenza CC BY 2.0.
3. Prepara la [revisione alla cieca](metodo.md) e consegna al revisore solo la cartella `revisione/`. Chiudi la misura includendo il controllo delle viste riservate, della percorribilità e del carico sul telefono.

Per collaudare lo strumento sono state usate due build che differivano solo nella texture di Piazza Kennedy. Abbiamo verificato le tre inquadrature nel browser, evitando l'albero davanti alla Riforma e l'acqua animata del Crati. Per ogni fronte i due JPEG di controllo coincidono byte per byte. Senza misure o giudizi, il riepilogo lascia vuoti il rapporto di produttività e il numero di fronti necessari per ripagare lo sviluppo.
