# Arredo della strada e segni di vita sulle facciate

Nella scena si cammina fra lampioni, panchine, cassonetti e stalli liberi. La segnaletica dei parcheggi è descritta a parte. [Stalli](stalli.md)

## Dove sono le auto

Le auto sono state rimosse dalla scena insieme ai loro ingombri e alle ombre. Il generatore delle carrozzerie e il rilevamento dalla foto aerea sono documentati nella versione v0.0.95. [Modelli e rilevamento](https://github.com/CarloLucibello/Cosenza3d/blob/d1b9ee404c33e53f410241d3f552abf3a3a4573f/docs/auto-e-arredo.md#dove-sono-le-auto)

## Sosta davanti alle aperture

La versione v0.0.95 spostava le auto che bloccavano i portoni. Le misure di quell’intervento rimangono nella guida agli accessi. [Raccordi e verifiche](accessi.md#dalla-soglia-al-marciapiede)

## Arredo della strada

`src/arredo-strada.ts`, una mesh per tipo in ogni quadrato di 250 m, visibile entro 90 m (45 m sul telefono, dove restano cassonetti, pali e segnali di attraversamento): cassonetti e bidoni a bordo strada, cestini, armadi elettrici e telefonici, dissuasori, panchine lungo il Corso e nelle piazze, segnali su palo (attraversamento ai passaggi pedonali, divieto di sosta, stop e dare precedenza dove una strada finisce contro un'altra), pali di legno lungo le strade di collina con i cavi fra l'uno e l'altro, e cavi da muro a muro sopra le strade strette del centro. Non stanno sulla passeggiata guidata né sulle pavimentazioni fatte a mano, e hanno una collisione.

I pali sono stimati. Si collocano solo in coppia o in serie, fuori dalle chiome e dai suoli classificati come asfalto, cemento o lastre, sui tratti dove il dislivello fra i sostegni supera il 3,5% della distanza in pianta. Nei tornanti la linea si appoggia all'esterno della curva e la campata si accorcia. Le tre funi arrivano alla traversa di ogni palo, anche dove cambia direzione. La versione per computer conta 231 pali.

## Segni di vita sulle facciate

`src/segni.ts` riceve un `Front` per ogni muro dal generatore delle facciate (lato, aperture, balconi) e appende, a istanze, condizionatori (sul muro fra le finestre, o sul pavimento del balcone), pluviali alle estremità del muro, parabole (sui muri che guardano a sud-sud-est, come i satelliti), vasi e piante dietro il parapetto, stendini e tende arrotolate o a metà. Mai sulle aperture, né sospesi.

Le frequenze vengono dal conteggio su 16 fotografie (per i condizionatori vale la stima di chi conosce la città, più alta di quanto mostrano le foto, che inquadrano di rado i fronti recenti) del catalogo (circa 250 balconi; `popilia-percorsi`, `popilia-piazzale-residenziale`, `nord-241307`, `nord-241309`, `qc-218404`, `qc-287841`, `qc-287842`, `qc-287843`, `ricognizione-via-rivocati-palazzi`, `edificio-corso-2015`, `corso-smith-centrale`, `telesio-balconi`, `piazza-duomo-angolo`, `mancini-carreggiata`, `alimena-eurospar-cornicione-2023`, `cipparrone-martiri`):

| Segno | Per balcone | Note |
|---|---:|---|
| condizionatore | 5% dei balconi nelle foto; messo a un appartamento su tre o quattro, come a Cosenza (una finestra su otto nei palazzi recenti, una su venticinque nel centro storico) | negli uffici il doppio; più sul retro che sul fronte |
| vaso o pianta | 14% | 30% nei fronti vecchi |
| stendino | 6% | 9% sul retro |
| parabola | 6% | solo sui palazzi non storici |
| tenda | 8% | già disegnate dal generatore: qui solo quelle arrotolate (4%) e a metà (2%) |
| pluviale | due estremità di muro su tre | meno nei fronti storici |

## Dove sono i controlli

I test verificano i segni sulle facciate, i lampioni e le collisioni, le strisce degli stalli e la posizione dei cassonetti e dei pali. [Facciate](../tests/arredo.test.mjs) · [Lampioni](../tests/strade.test.mjs) · [Stalli e arredo](../tests/stalli.test.mjs)
