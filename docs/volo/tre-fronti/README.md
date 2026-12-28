# Tre fronti nella città

Il confronto usa `38167e5` e la versione rifinita dopo la [prova alla cieca](../../verifica-fronti/prova/README.md). Stessa posa, ore 9 del 22 aprile. Le tre varianti manuali preferite sono il punto di partenza. Le modifiche successive ai giudizi hanno usato anche le osservazioni sulle foto riservate. Queste immagini mostrano il risultato in gioco e non costituiscono un secondo giudizio indipendente.

| Prima | Dopo |
|---|---|
| ![Riforma, fila sud generica](sud-prima.jpg) | ![Riforma, casa in pietra accanto alla veranda](sud-dopo.jpg) |
| ![Lungocrati, finestre sopra il tetto dei magazzini](seta-prima.jpg) | ![Lungocrati, casa grigia con balconi e veranda](seta-dopo.jpg) |
| ![Città 2000, balconi ripetuti](angolo-prima.jpg) | ![Città 2000, vetrine sulla salita e spigolo bruno](angolo-dopo.jpg) |

## Piazza della Riforma

Il lato 0 della sagoma `af5804e473d043e9-0:18` è lungo 20,52 m. Ho attribuito alla casa in pietra gli ultimi 11,1 m guardando dalla piazza, con un'incertezza di circa 1,3 m. La falda misurata scende a circa 251,1 m. Le due file di quattro aperture hanno a sinistra una soletta condivisa e a destra un balcone singolo. Dopo il giudizio ho ripreso la tessitura della pietra, i toni delle chiusure e la profondità del sottogronda. La veranda a sinistra e i tratti di piano terra nascosti da auto e alberi restano indicativi. La pietra è generata alla costruzione della città. Le due foto di QuiCosenza servono solo come riferimento.

## Lungocrati de Seta

Della sagoma `e889794ae8544514-0:3` il lato 22 corre sopra i magazzini. I 12,8 m verso il vicolo, con un'incertezza di circa 2,2 m, coprono quattro livelli visibili. Ho separato gli infissi dietro la veranda, variato vasi e avvolgibili, aggiunto parabola e tenda a righe e attenuato la ripetizione del materiale fino al tetto basso. Restano approssimati il raccordo con la casa gialla e la parte dietro i magazzini.

Per il solo intonaco della casa grigia, il [selettore](../../../scripts/materiali/campioni.mjs) ha trovato quattro campioni oltre al primo in un'area di 200 × 190 pixel, escludendo aperture, veranda e parabola. Il [programma](../../../scripts/seta.mjs) compensa luce e colore prima di distribuire i cinque campioni su una tavola di 192 × 192 pixel. La risoluzione di partenza limita il dettaglio leggibile da vicino. La foto [Cosenza, Calabria, Italia](https://commons.wikimedia.org/wiki/File:Cosenza,_Calabria,_Italia_%F0%9F%87%AE%F0%9F%87%B9_-_53674546593.jpg) di Sharon Hahn Darlin, 23 aprile 2024, e la tavola derivata sono [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). [Attribuzioni](../../../public/data/README.txt)

```sh
npm run riferimenti -- --scarica seta-fronti
node scripts/seta.mjs
```

## Città 2000

Sul lato 1 di `d55791979e084427-0` la salita occupa 19,59 m. Le due foto mostrano solo il negozio e i primi due livelli residenziali. La finestra con davanzale separa i due balconi. Ho diviso le tende, arretrato i vetri, proseguito le vetrine sull'angolo e tolto il telo verticale che copriva il piano superiore. Allestimenti e insegna cambiano tra le due riprese del 2024. Il negozio rimane senza marchio. L'altezza del piano commerciale di 4,16 m è riferita allo spigolo a valle. Le file alte ripetono per stima il ritmo delle aperture fino alla gronda rilevata.

[Foto, date e limiti dei tre rilievi](../../verifica-fronti/scelta.md) · [Schede usate nel gioco](../../../src/places/fronti/schede.ts) · [Costruzione delle pareti](../../../src/places/fronti/prospetti.ts)

## Collaudo

Le nuove pareti si inseriscono sotto le falde esistenti. I balconi e le tende, come per gli altri palazzi, sono dettagli visivi. I due file `collisioni-*.bin` coincidono byte per byte con quelli della build di partenza. L'area e le quote di volo restano invariate.

Il computer carica i due materiali ravvicinati a richiesta. Sul telefono si usano la tinta e l'usura procedurale. I valori qui sotto provengono dal profilo telefono in Chromium nelle tre [pose fisse](../../verifica-fronti/fronti.json). Le chiamate con ombre sono il picco al cambio di vista.

| Vista | Chiamate prima → dopo | Con ombre | Triangoli prima → dopo |
|---|---:|---:|---:|
| Riforma | 158 → 163 | 462 → 471 | 541.101 → 541.610 |
| Lungocrati | 151 → 157 | 470 → 480 | 606.058 → 607.265 |
| Città 2000 | 111 → 116 | 364 → 371 | 433.656 → 433.970 |

- Su 280 pose libere identiche il massimo delle chiamate passa da 268 a 269, con le ombre da 514 a 517. Il massimo dei triangoli passa da 790.839 a 790.205. Le singole viste cambiano in entrambe le direzioni. Il massimo della memoria stimata è 102 MB per le texture e 62 MB per le geometrie nella build finale.
- Nei voli guidati la scena finale arriva a 234 chiamate, 528 con ombre e 773.587 triangoli. Sono massimi separati. I [limiti](../../../scripts/phone.mjs) sono invariati. Sono misure di carico in emulazione. La fluidità su un telefono fisico resta da verificare.
- `npm test` ha superato i 224 test del mondo, la build, il sito, il volo, il percorso a piedi e i comandi touch emulati. `node scripts/pagine-check.mjs` ha verificato anche la condivisione e il rilascio delle texture locali, l'anteprima in caso di errore e il telefono. Controllati anche gli scorci dal chiosco, dalla piazza, dal ponte, dalla rotatoria e verso il sottopasso, e le tre viste da telefono alle 16.

Per ripetere il confronto da due build, dalla radice del progetto si può eseguire questo ciclo. `DIST` sceglie la build e `PHONE=1` abilita il profilo telefono.

```sh
for build in .cache/prima dist; do
  DIST="$build" node scripts/views.mjs ".cache/viste-$(basename "$build")" \
    "sud=-593,247,-303,156,-2" "seta=79,245,-222,226,0" "angolo=-1378,258,-2255,265,3"
  DIST="$build" node scripts/volo-libero.mjs ".cache/volo-$(basename "$build").json"
done
```
