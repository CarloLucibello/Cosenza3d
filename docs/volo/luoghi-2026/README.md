# Confronti fotografici del 27 dicembre 2026

Le viste del gioco prima e dopo sono state catturate con `scripts/views.mjs`, alla stessa posizione e orientamento e con le impostazioni desktop. La versione iniziale è `main` a `9e878ca`. Le foto reali sono consultabili nei riferimenti indicati.

## Piazza Duomo

Le [foto dei gradini di Superchilum e M&A](../../riferimenti/indice.md#duomo_facciata) del 1º maggio 2022 mostrano entrambe le rampe. La foto di Benjamin Smith dell'8 marzo 2026 documenta il fronte e la rampa superiore (CC BY-SA 4.0). Le quote derivano dal DTM a 1 m, con le stime descritte nella [scheda del Duomo](../../duomo.md#misure-e-limiti).

| Vista | Prima | Dopo |
|---|---|---|
| Facciata e piazza | ![Prima](duomo-prima.jpg) | ![Dopo](duomo-dopo.jpg) |
| Due rampe e ripiano | ![Prima](duomo-piazza-prima.jpg) | ![Dopo](duomo-piazza-dopo.jpg) |

## Piazza Bilotti

Nel [catalogo di Piazza Bilotti](../../riferimenti/indice.md#bilotti_piazza), le viste delle isole Harris sono state pubblicate il 30 luglio 2026. Il montaggio delle sedute è documentato il 13 giugno, il cantiere della piazza il 17 dicembre. Le misure e le posizioni restano stime, descritte nella [scheda](../../places/piazza-bilotti.md).

| Vista | Prima | Dopo |
|---|---|---|
| Sedute dal lato est | ![Prima](bilotti-prima.jpg) | ![Dopo](bilotti-dopo.jpg) |
| Posizione delle tre isole in volo | ![Prima](bilotti-volo-prima.jpg) | ![Dopo](bilotti-volo-dopo.jpg) |

## Piazza Kennedy

[Piazza Kennedy 2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg) e [Piazza Kennedy 1](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_1.jpg) di Benjamin Smith, scattate l'8 marzo 2026, CC BY-SA 4.0. Si distinguono le campate di larghezza variabile, le logge, le tapparelle e le insegne del fronte nord. Le proporzioni e i dettagli riprodotti sono descritti nella [scheda di Corso nord](../../places/corso-nord.md#torre-di-piazza-kennedy-verifica-del-27-dicembre-2026).

| Vista | Prima | Dopo |
|---|---|---|
| Facciata intera | ![Prima](kennedy-prima.jpg) | ![Dopo](kennedy-dopo.jpg) |
| Logge, pannelli e insegne | ![Prima](kennedy-dettaglio-prima.jpg) | ![Dopo](kennedy-dettaglio-dopo.jpg) |
| Dal Corso in volo | ![Prima](kennedy-volo-prima.jpg) | ![Dopo](kennedy-volo-dopo.jpg) |

## Stadio Marulla

La [veduta aerea pubblicata il 28 settembre](https://www.corrieredellacalabria.it/2026/09/28/cosenza-al-via-i-lavori-di-restyling-del-san-vito-marulla/) e lo [scatto del 20 ottobre 2026](https://www.tifocosenza.it/2026/10/20/cosenza-e-tutto-pronto-per-riprendersi-il-marulla-o-quasi/) mostrano la recinzione di cantiere e le vecchie gradinate. La [scheda dello stadio](../../places/marulla.md#curva-sud-e-lavori-del-2026) indica le stime e la fase documentata.

| Vista | Prima | Dopo |
|---|---|---|
| Curva sud e area di cantiere | ![Prima](marulla-obliqua-prima.jpg) | ![Dopo](marulla-obliqua-dopo.jpg) |
| Distanza dalla porta | ![Prima](marulla-porta-prima.jpg) | ![Dopo](marulla-porta-dopo.jpg) |

## Coordinate delle inquadrature

Valori di X, Y, Z in metri locali, azimut e inclinazione in gradi, da passare a `node scripts/views.mjs <cartella> "nome=x,y,z,azimut,inclinazione"`.

| Vista | Coordinate |
|---|---|
| duomo | `80.92,252,36.27,127,11` |
| duomo-piazza | `85.71,253.5,39.88,127,-5` |
| bilotti | `-576,241,-1426,130,0` |
| bilotti-volo | `-580,269,-1448,150,-30` |
| kennedy | `-491,238.4,-1195,185,11` |
| kennedy-dettaglio | `-490,243,-1182,190,7` |
| kennedy-volo | `-497,272,-1230,178,-15` |
| marulla-obliqua | `-2407.9,255,-2233,167,-20` |
| marulla-porta | `-2422.7,239,-2206.3,168,-5` |

## Confronto con il LiDAR

Scarti sulla superficie dei modelli, con `scripts/heights.mjs` e `scripts/heights.py`. I valori sono in metri.

| Luogo | Mediana prima | Mediana dopo | Errore assoluto medio prima | Errore assoluto medio dopo |
|---|---:|---:|---:|---:|
| Duomo | +0,02 | +0,02 | 1,09 | 1,09 |
| Corso nord | +0,07 | +0,07 | 1,78 | 1,78 |
| Marulla | +0,21 | +0,21 | 0,69 | 0,69 |

Le quote assolute della piazza del Duomo sono confrontate anche con il DTM a 1 m nella [scheda](../../duomo.md#misure-e-limiti). Per Bilotti e il cantiere del Marulla il LiDAR precede le opere del 2026. Si usano le fotografie per localizzare gli arredi e le recinzioni. Rigenerando i marciapiedi si ottengono gli stessi 83,69 km di cordoli e gli stessi dati del main.
