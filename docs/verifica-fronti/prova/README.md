# Tre fronti nuovi, prova del 28 dicembre 2026

> I comandi citati qui esistevano fino al [commit f2e91d0](https://github.com/CarloLucibello/Cosenza3d/tree/f2e91d0). Oggi c’è la [Regia](../../regia.md).

**Nell'archivio storico i revisori hanno preferito la lettura manuale.** Il confronto sui tre casi della [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92) resta documentazione della prova originale; il caso Riforma è escluso da misure e confronti ripetibili. Sui due casi ancora utilizzabili i revisori hanno preferito la scheda manuale. Nessuna delle sei versioni storiche ha superato la prima revisione. Il campione non dimostra un vantaggio generale per uno dei due metodi.

**Archivio storico, non ripetibile integralmente.** Il caso Riforma usava `qc-286057`, una schermata Street View. La foto è stata rimossa dal catalogo e dai manifesti attivi. Conserviamo tempi, schede e giudizi della prova originale per documentare il lavoro già svolto; non usare i relativi conteggi per calibrare modelli o valutare nuove versioni. Gli altri due casi restano ripetibili.

Il gioco usa le [versioni rifinite dopo la prova](../../volo/tre-fronti/README.md). I giudizi e i tempi qui sotto sono archivio storico; le catture A/B sono riportate solo per i due casi ripetibili.

## Confronto alla cieca

| Fronte e foto riservata | A | B | Preferita | Correzioni A / B | Aperture errate A / B |
|---|---|---|---|---:|---:|
| Riforma sud · archivio non ripetibile | — | — | A | 3 / 3 | 0 / 2 |
| [Lungocrati de Seta](../scelta.md#lungocrati-de-seta-casa-grigia-dietro-i-magazzini) | [Manuale](../../volo/tre-fronti/cieca/lungocrati-seta-A.jpg) | [Assistita](../../volo/tre-fronti/cieca/lungocrati-seta-B.jpg) | A, di poco | 3 / 3 | 2 / 2 |
| [Città 2000](../scelta.md#città-2000-condominio-a-ovest-della-rotatoria) | [Assistita](../../volo/tre-fronti/cieca/citta-2000-angolo-A.jpg) | [Manuale](../../volo/tre-fronti/cieca/citta-2000-angolo-B.jpg) | B | 4 / 4 | 1 / 1 |

Ogni intervento può correggere più dettagli. I giudizi storici sulla Riforma sono conservati nel registro, ma i conteggi e le note basati sulla schermata rimossa non sono verificabili. A Seta entrambe le versioni coprono due aperture con un'unica schermatura. A Città 2000 entrambe scambiano la finestra tra i balconi per una portafinestra. Il conteggio qui esclude i vani commerciali coperti. Le due fotografie hanno insegne differenti e solo una mostra l'allestimento temporaneo della rotatoria.

I tre agenti Sol hanno lavorato sulle [stesse fonti](../scelta.md) da `38167e5`, con i tratti e le viste decisi [prima della prova](../fronti.json). Per ogni muro un agente ha misurato a mano, uno ha corretto le proposte automatiche e il terzo ha ricevuto solo la foto riservata e le due catture in ordine sorteggiato. Ogni agente ha fatto un caso per metodo e ha giudicato il terzo. Due sono partiti dal manuale, uno dall'assistito. I due autori dello stesso fronte non hanno scambiato le schede. La posa automatica dei tre casi è partita in serie mentre gli agenti lavoravano in parallelo.

L'integrazione nella scena è comune, con lo stesso generatore Three.js, quote, illuminazione e dettagli aggiunti a entrambe le versioni. Il confronto isola principalmente la preparazione della scheda. I modelli comuni possono avere difetti in entrambe le catture. Un revisore per coppia dà una preferenza indicativa. Le viste di controllo erano già note a chi aveva selezionato i casi e alcune erano servite in altri lavori. Sono rimaste separate durante la costruzione delle due varianti. Non c'è una misura in pixel su punti indipendenti perché le foto riservate non sono allineate alle catture. La verifica sul posto della [#56](https://github.com/CarloLucibello/Cosenza3d/issues/56) resta aperta.

## Tempi in secondi

| Fronte | Agente manuale | Agente assistito | Comando automatico | Trascorso assistito |
|---|---:|---:|---:|---:|
| Riforma sud | 99,6 | 111,1 | 67,4 | 180,6 |
| Lungocrati de Seta | 114,3 | 137,8 | 49,6 | 208,5 |
| Città 2000 | 124,9 | 222,8 | 60,3 | 280,0 |
| **Somma del lavoro o del calcolo** | **338,8** | **471,7** | **177,3** | |

Il tempo agente è l'intervallo tra l'inizio della lettura e il primo collaudo della scheda in Node, incluse le risposte brevi degli strumenti. Nessun intervento umano durante queste fasi. Il tempo trascorso manuale coincide con il tempo agente. Per l'assistito parte all'avvio di `facciate nuova` e include eventuali sovrapposizioni e intervalli prima che l'agente apra il risultato. I tre comandi comprendono caricamento del modello, segmentazione, ricerca della posa e scrittura della scheda. La sola inferenza iniziale in CUDA ha richiesto rispettivamente 274, 306 e 268 ms.

I [tempi di fase](tempi.json) sono in minuti, tranne `calcoloSecondi`. Registrano le marcature alla fine di ciascuna attività. Alcune operazioni si sono svolte insieme. I tempi brevissimi di salvataggio dei dettagli non misurano il ragionamento già compreso nella fase precedente. A Seta la correzione comprende anche la scelta delle finiture. A Città 2000 la lettura manuale comprende quasi tutta la preparazione. Due autori hanno scritto il collaudo sul caso manuale e lo hanno riusato sul successivo. Il maggior costo identificabile dell'assistito è la lettura e verifica della posa, circa 241 s di agente sui tre casi.

La scelta iniziale delle foto e dei muri, lo sviluppo degli strumenti, l'integrazione comune, il collaudo della città e le rifiniture successive restano fuori dai tempi dei due metodi. Entrambi hanno prodotto **zero fronti approvati per ora attiva** al primo giro. Il rapporto tra i tassi è indeterminato. Non c'è un risparmio medio su cui stimare il recupero del costo di sviluppo. Resta da misurare il tempo fino all'approvazione finale.

## Dove si è perso tempo

| Proposte grezze | Risultato e correzione |
|---|---|
| [Lungocrati](proposte/prova-seta.json), lato 22, probabile, margine 3,7 | Il bordo di 40,66 m comprende più case. Tutti i 16 centri stanno a sinistra di x 481 nella foto larga 1280 px. La casa grigia occupa circa x 490–690. Lettura rifatta a mano. |
| [Città 2000](proposte/prova-angolo.json), lato 1, incerta, margine 2,1 | A quota 257,5 m la posa colloca il muro a x 499–873 anziché circa 464–694. Le 14 proposte comprendono anche l'altra ala. Posa corretta su quattro riferimenti, uno stimato per prolungamento. |

La prossima prova dovrebbe **delimitare il singolo corpo prima della ricerca della posa**. Un controllo rapido dei due estremi proiettati sulla foto permetterebbe di scartare subito un'ala sbagliata. Conviene riprovare su foto nuove e tenere separati i tempi di correzione delle aperture e dei materiali.

## Ripetere i conteggi

La [chiave](chiave.json) identifica le due build con i nomi degli indici della città. Il [registro](tempi.json) conserva anche le quattro schede `Side` dei due casi ripetibili e il [giudizio](giudizio.json) raccoglie i tre pareri indicando chi ha giudicato ciascuna coppia. Dalla radice del progetto si può ricalcolare il riepilogo.

```sh
node --experimental-strip-types scripts/verifica-fronti.mjs controlla
node --experimental-strip-types scripts/verifica-fronti.mjs riepilogo docs/verifica-fronti/prova docs/verifica-fronti/prova/giudizio.json
```

Per ripetere una posa usa `npm run facciate -- nuova <nome-libero> <foto> --sagoma <id> --lato <numero>` con lo scatto di lavoro, la sagoma del [manifesto](../fronti.json) e il lato indicato sopra. Il [protocollo](../metodo.md) spiega come catturare le coppie per una nuova prova.
