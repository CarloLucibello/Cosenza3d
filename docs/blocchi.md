# Città a blocchi

La città si costruisce in Node quando si genera il sito. Il gioco scarica blocchi già pronti e tiene in memoria quelli attorno al giocatore. I palazzi restano descritti come dati e codice in `src/`: i blocchi non si ritoccano a mano e non stanno nel repository.

## Dalla sorgente al gioco

| Passo | Dove | Che cosa fa |
|---|---|---|
| Costruzione | `src/citta.ts` | Assembla terreno, edifici, luoghi e arredi in una scena di Three.js. |
| Versioni lontane | `src/blocchi/lontano.ts` | Semplifica i modelli per le viste da lontano. |
| Scrittura | `src/blocchi/scrivi.ts` | Divide le mesh in blocchi e scrive l'indice con materiali, texture e soglie. |
| Collisioni | `src/blocchi/impacchetta.ts` | Scrive ostacoli, suolo e percorsi a piedi in un file unico. |
| Texture dipinte e mappa | `scripts/tele.mjs`, `src/mappa.ts` | Dipinge intonaci, insegne e mappa con caratteri inclusi nel progetto. |
| Lettura | `src/blocchi/lettore.ts` | Scarica e decodifica i file in un worker. |
| Flusso | `src/blocchi/flusso.ts` | Sceglie quali blocchi chiedere, mostrare e liberare. |

`npm run build` prepara la città da sola, in circa 20 secondi, e la conserva in `.cache/citta/`: se sorgenti e dati non cambiano, la build successiva la riusa. Lo stesso vale per `npm run dev`, che ricarica la pagina quando cambia un file della città. Per avere solo i file usa `node scripts/citta.mjs <cartella> [telefono|computer]`.

Telefono e computer hanno due versioni diverse. I nomi dei file dipendono dal contenuto: due versioni del sito non si mescolano nella cache, e un edificio nuovo cambia solo il proprio blocco e il primo.

## Come si dividono le mesh

- Una mesh con `userData.range` va nel blocco del quadrato in cui si trova: 250 m di lato per ciò che si vede entro 500 m, 500 m o 1 km per le distanze maggiori.
- Un modello di luogo senza soglie ne riceve una dalla build: completo entro 450 m sul telefono e 540 m sul computer, semplificato oltre. Lo scarto della versione lontana resta sotto un pixel.
- Le versioni lontane, i terreni e i fiumi visti da lontano vanno nel **primo blocco**, che resta sempre in memoria. Tienilo leggero: è ciò che tutti scaricano prima di partire. La build ne stampa il peso.
- Ogni **soglia** dell'indice è una distanza da una zona. Più vicino si vede la versione completa, ma solo quando tutti i suoi blocchi sono arrivati. Prima resta quella lontana.
- Le geometrie ripetute in tutta la città, come le auto, stanno una volta sola nel primo blocco.
- I blocchi con oggetti che fanno ombra, e la cui versione lontana non ne fa, restano in memoria finché la luce li raggiunge.

All'avvio il gioco aspetta il primo blocco e ciò che si vede entro 120 m. Il resto arriva durante il volo, dal più vicino al più lontano. Se un blocco non arriva resta la versione lontana: il gioco lo richiede dopo 15 secondi, poi a intervalli più lunghi, e avvisa chi gioca se le richieste continuano a fallire. Senza il primo blocco il gioco non parte e propone di riprovare.

## Materiali e shader

Un blocco contiene numeri, non funzioni. Per questo:

- Cambia uno shader solo con `patch()` di `src/ricette.ts`, che gli dà un nome. Il materiale annota nome e argomenti, e il gioco ripete la modifica. Le modifiche stanno in moduli che il gioco può caricare senza i costruttori: `src/materials.ts`, `src/superfici.ts`, `src/suolo.ts` e `src/duomo/selciato.ts`.
- I valori condivisi fra shader, come il tempo dell'acqua o le ortofoto, passano da `uniform(nome)`.
- Non usare `onBeforeRender` nelle mesh della città.
- Le luci puntiformi stanno nell'indice e restano sempre accese. Ognuna pesa su tutti i pixel della scena: usane poche.

La build si ferma se trova uno shader modificato senza ricetta, un tipo di materiale o di oggetto che il gioco non sa leggere, una funzione su una mesh o coordinate non valide.

## Formato dei file

Un file è un'intestazione JSON seguita da flussi di numeri, uno per tipo di attributo, compressi insieme con gzip. In ogni flusso gli elementi ripetuti diventano riferimenti, i numeri differenze dal precedente e i byte dello stesso peso stanno vicini (`src/blocchi/codice.ts`). Sulla stessa città pesa il 22% in meno di meshopt con gzip e non richiede WebAssembly. Meshopt resta nella build, per ordinare i triangoli e semplificare le versioni lontane.

Prima della scrittura posizioni e coordinate delle texture si arrotondano a ciò che si distingue dalla distanza minima di vista: 1 mm da vicino, 16 mm oltre 200 m.
