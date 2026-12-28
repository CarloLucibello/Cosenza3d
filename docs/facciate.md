# Facciate dalle foto

Dalla foto di una strada alla descrizione di un palazzo: si sceglie un muro, si allinea la foto, si correggono le aperture proposte e si esportano i dati per il [generatore dei palazzi](../src/corso/types.ts). Le decisioni restano in una scheda per muro, così una facciata si può rigenerare quando migliora il generatore o arriva una foto nuova.

![Pagina di revisione del fronte est di Piazza della Riforma](volo/riforma/revisione.jpg)

## Provarlo su un muro già descritto

Servono le dipendenze del progetto e [uv](https://docs.astral.sh/uv/). Al primo uso lo script scarica circa 1,6 GB di modello.

```sh
npm run riferimenti -- --scarica qc-95968
npm run facciate -- rivedi riforma-est
```

Apri l'indirizzo stampato nel terminale. In alto c'è il muro raddrizzato, in basso la foto con le stesse aperture. Trascina le aperture, i loro bordi o le linee dei piani. Con `Invio` confermi le proposte selezionate, con `Canc` le scarti, con `Ctrl+Z` annulli. Il pannello a destra dice che cosa manca prima di esportare.

| Comando | Che cosa fa |
|---|---|
| `npm run facciate -- elenco` | Muri descritti e quello che manca a ciascuno |
| `npm run facciate -- allinea <muro> [foto]` | Scarti dei punti di controllo. Con `--risolvi` stima la camera e la salva |
| `npm run facciate -- proponi <muro> [foto]` | Cerca le aperture e aggiunge quelle nuove. Con `--prova` conta senza salvare |
| `npm run facciate -- prospetto <muro> [foto]` | Disegna in `.cache/facciate/prospetti/` il muro raddrizzato e la foto con le aperture |
| `npm run facciate -- rivedi <muro>` | Pagina di correzione, solo su questo computer |
| `npm run facciate -- esporta [muro]` | Scrive i dati per il gioco. Con `--controlla` li confronta soltanto |

## Descrivere un muro nuovo

1. **Scheda.** Crea `docs/riferimenti/facciate/<muro>.json` partendo da [riforma-est.json](riferimenti/facciate/riforma-est.json). `muro.da` e `muro.a` sono gli estremi in pianta, da sinistra a destra per chi guarda dalla strada, presi dalla sagoma EUBUCCO. `piani` elenca le quote assolute dei solai. In `foto` bastano l'identificativo del [catalogo](riferimenti/README.md), l'impronta e le dimensioni in pixel. Le foto restano fuori dal repository.
2. **Allineamento.** Per una foto quasi frontale bastano quattro punti ben distribuiti, `[s, y]`: metri da sinistra e quota. Tieni almeno due punti con `"uso": "verifica"`, che non entrano nel calcolo. Se il muro è di scorcio o gli angoli non si vedono, parti da una `camera` del [manifesto dei confronti](riferimenti/confronti/issue-61.json) e usa anche `rette`: spigoli, pluviali e stipiti sono verticali, marcapiani e davanzali orizzontali.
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

**Ex clinica Santoro.** Il modello trova le nove finestre laterali e nessuna delle tre logge. La nuova posa e una misura manuale separata indicano che il fronte è largo 18–19 m, non i 24,6 del lato della sagoma usato nel gioco, e i piani alti circa 3,9 m invece di 4,5. Le due misure differiscono fra loro fino a 1 m. Il modello di via Isonzo non è stato cambiato.

### Tempi

| Metodo manuale, un agente | Posa | Conteggio e misure | Scheda | Totale |
|---|---:|---:|---:|---:|
| Riforma, fronte est | 1,4 min | 2,5 min | 0,5 min | 4,4 min |
| Ex clinica Santoro | 4,9 min | 1,4 min | 0,8 min | 7,0 min |

**Il raddoppio proposto in [#92](https://github.com/CarloLucibello/Cosenza3d/issues/92) non è ancora dimostrato.** Le tre schede sono state fatte mentre si scriveva lo strumento e non c'è un tempo assistito confrontabile. Dai tempi manuali si vede però dove sta il costo: la posa ne prende dal 32 al 70 per cento, e le proposte automatiche non la toccano. La pagina di revisione registra i minuti attivi in `tempi`, per misurare le prossime facciate.

## Limiti

- La posa resta manuale. Depth Anything 3 e VGGT non sono stati collegati.
- Il muro è un piano solo: corpi arretrati e risvolti vogliono una scheda a testa.
- I contorni del modello hanno un errore di alcuni pixel. A un pixel corrispondono circa 7 cm sul fronte della Riforma e 2 cm alla Santoro.
- Nella pagina i punti di controllo si spostano, ma si aggiungono modificando la scheda.
- Colori, tetto, insegne e ciò che sta davanti al muro si descrivono ancora a mano.
