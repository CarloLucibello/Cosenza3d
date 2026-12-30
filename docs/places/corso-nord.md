# Corso Mazzini nord

Da Via Marini Serra a Piazza Bilotti: 51 palazzi nei 14 isolati elencati in `src/corso/nord.ts`, con un volume separato per l'attico di Bilotti, generati da `src/corso/palazzo.ts` attraverso `src/places/corso-nord.place.ts`. I fronti sul retro hanno finestre semplici (`rear`).

## Cosa è documentato
- **Torre di mattoni con MANGO** (`39b755d80029423a-0`, parte nord): piano terra con pilastri chiari, vetrine e fascia antracite, più sei piani. Il fronte nord ha cinque campate di larghezza variabile: le logge laterali sono più larghe della loggia centrale, con ringhiere chiare e pareti interne di cemento; sotto le finestre delle campate 2 e 4 si vedono pannelli scuri con motivi a losanga. Altezza totale 24 m: la scala di Kennedy 2 dà 24–25 m contro i 22 m EUBUCCO.
- **6c28**, il lungo blocco rosa e verde: 5 piani con attico a logge, fronte est di 95 m diviso in 31 campate da 3,06 m e due torri di scale rivestite di ceramica verde; diviso in cinque palazzi per colorare le scale.
- **bbe9**: diviso con i sei edifici di OpenStreetMap (altezze 24, 12, 18, 7, 23, 21 m). L'edificio bianco curvo sulla piazza ha 5 piani con attico di vetro e il cortile a mezzaluna.
- **6d8f**, il palazzo della Farmacia: 4 fasce balconiere continue e attico arretrato.
- **2aee**, [angolo nord-est di Piazza Bilotti](bilotti-angolo-nord-est.md): 4 fasce balconiere con parapetti continui allo spigolo, terrazza e attico arretrato.
- **cd63 nord**, **ecbe**, **6eee sul Corso**, **bbe9 B6**: 4-6 piani, ritmo delle campate stimato da scorci.

## Il fronte ovest di Piazza Bilotti

Nella [vista da sud](piazza-bilotti.md#pietra-e-ceramica) le fasce bianche seguono le colonne dei balconi. Nei parapetti un pannello chiude circa metà della ringhiera e si restringe in alto. Il [modello](../../src/corso/bilotti-ovest.ts) usa la ceramica fotografata sulla scala sud anche per la seconda scala, le fasce sopra i negozi, la fascia sotto la gronda e i parapetti. Questi ultimi hanno una tinta più chiara. I balconi sono larghi circa 2,9 m su una campata di 3,06 m, le finestre arretrano di 25 cm. Sono stime ricavate dalle proporzioni in foto, come la posizione e la taglia dei condizionatori.

Le due scale e i balconi rimangono riconoscibili sul telefono grazie ai colori del muro e delle solette. I pannelli inclinati, il disegno delle ceramiche e i condizionatori compaiono solo da vicino sul computer. I negozi sotto i balconi sono in parte coperti dalla vela. Le fasce rosse sopra le vetrine centrali riprendono quelle visibili nello scatto. La larghezza delle vetrine è approssimata e le scritte restano da verificare.

## Kennedy–Bilotti: lettura ravvicinata

Le foto di Benjamin Smith dell’8 marzo 2026 ([Kennedy 1 e 2](../riferimenti/indice.md#bilotti_kennedy-mattoni)) documentano il fronte commerciale della torre, le sue cinque campate e le logge arretrate. `src/corso/nord.ts` riproduce le due insegne MANGO sul fronte e i due risvolti agli angoli. La fascia prosegue per circa 3 m sul lato est e occupa la breve testata sul lato opposto. L’insegna ZARA visibile più a sud appartiene a un altro edificio. Nelle facciate più vicine, le finestre hanno imbotti e vetri arretrati: `src/corso/palazzo.ts` applica 17 cm di rientro ai dettagli ravvicinati e usa vetri con riflesso speculare. Per la torre, le logge sono modellate a 1,35 m di profondità.

Le vedute del 2017 del gruppo scultoreo permettono di leggere il fronte e la curva del palazzo della Farmacia; la foto notturna del 2016 ne mostra il piano terra, in parte coperto dalla folla. Non forniscono una sequenza leggibile dei civici sulle traverse. Restano quindi stimate le campate dei fianchi senza foto utile, i prospetti oltre il primo fronte e la disposizione di negozi e serrande dietro gli angoli. Non assegno insegne o accessi alle traverse senza una vista riconoscibile.

## Piazza Kennedy dal vivo

Con le due foto dell’8 marzo 2026 raddrizzate sui muri, la piazza ha ora i suoi fronti:

- **Palazzo giallo a nord-ovest**: lesene crema e campate ocra, cinque piani di balconi verdi, piano terra di pietra alto 6,1 m con due vetrine ad arco. La campata dei balconi e il piano terra sono misurati, l’attico no.
- **Casa ocra e palazzo bianco a sud-ovest**: primo piano in mattoni e ringhiere verdi sulla prima, lesene rosso arancio sul secondo.
- **Case pesca, corallo e gialla a nord-est**: tre case affiancate, di 2, 3 e 2 piani sopra i negozi. Muri e confini cadono circa 2 m a est della sagoma EUBUCCO, e la casa pesca prosegue almeno 2 m oltre il suo spigolo. Piani e gronde sono misurati sulla foto e tornano con il LiDAR (15, 20 e 14 m).
- **Casa crema d’angolo e palazzo a balconi curvi a sud-est**: la prima è lunga circa 16 m, con bugne agli spigoli; il numero dei petali del secondo è stimato.

## Ettore e Andromaca

La statua era troppo grande: 2,6 m di figura su uno zoccolo di 0,75 m. La *Guida* di Le Pera dà 230 × 124 × 94 cm. Nella foto `kennedy-torre` lo zoccolo è 0,28 della figura senza lancia e 0,26 con la lancia. L’ortofoto del 2024 mostra la statua al centro del disco chiaro (raggio 3,42 m) e uno zoccolo di circa 1,3 m.

Con il disco come riferimento la camera della foto sta a (−492,7, −1224,7), 2,7 m più vicina di quanto stimato prima, con fov 38,3° e azimut 182,8°. A quella distanza la figura è alta 2,1 m, con la lancia 2,3 come nella guida, e lo zoccolo misura 0,60 × 1,3 × 0,9 m. Al variare della focale lo zoccolo resta fra 0,58 e 0,62 m. **Misurati:** altezza, posizione e lato lungo dello zoccolo. **Stimati:** il lato corto (0,9–1,0 m) e il retro della figura.

Il volto è un ovale liscio senza lineamenti sotto l’elmo con la cresta, come nella foto. La veste di Andromaca ha pieghe in diagonale e il bronzo è bruno (`#6a5f54`), con le creste più chiare e gli incavi più scuri: la tinta varia nei vertici, senza texture.

## LiDAR
Gronda e tetto di ogni palazzo vengono dal LiDAR 2009-2014: gli edifici sono 3-4 m più alti di quanto stimato dalle sagome. Il cortile aperto del palazzo della Farmacia e quelli del blocco 6c28 sono ritagliati dal rilievo. Scarto del gioco: mediana +0,05 m, medio 1,80 m. Il giardino pensile (`giardino-pensile`) ha mediana +0,28 m e medio 2,56 m: nel LiDAR ci sono le chiome sul tetto.

## Stimato
Facciate senza foto utile (39b7 sud, cd63 centro e sud, 23af, 6eee retro, 15bd, a852, c7b5, 0979, bbe9 B2-B5, 8a78): altezze dalle sagome, colori e ritmo di facciata. I tagli dei blocchi 39b7, cd63 e 6eee sono ipotesi dai tetti dell'ortofoto. Per 2aee restano da accertare le campate dei fianchi e quelle dell'attico.

## Fonti
Wikimedia Commons, CC BY-SA 4.0: Benjamin Smith, 8 marzo 2026 ([Piazza Carlo Bilotti](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Carlo_Bilotti.jpg), [Kennedy 1](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_1.jpg), [Kennedy 2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg)); Lupo silano 1914, [Piazza Kennedy](https://commons.wikimedia.org/wiki/File:Piazza_Kennedy_Cosenza.jpg), 30 giugno 2019, e [Testa di cariatide](https://commons.wikimedia.org/wiki/File:Testa_di_cariatide_-_Cosenza.jpg), 17 ottobre 2015; Vittorio martire, [Filosofi guerrieri](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri.jpg) e le altre cinque foto del 6 settembre 2017. Contorni: OpenStreetMap contributors (ODbL), EUBUCCO, ortofoto del 10 ottobre 2025.

## Confronti

L’[indice di Bilotti e Kennedy](../riferimenti/indice.md#bilotti) copre i 14 isolati del modulo, compresi quelli documentati solo dall’alto. A Kennedy si distinguono bene il fronte e un fianco della torre, mentre le case basse a sud restano nascoste. Sulla salita occorre ancora riprendere uno per uno i corpi B2–B5 e il lato opposto. Per l’angolo nord-est di Bilotti si può ora confrontare la testata nelle foto di marzo e dicembre 2026. Le stime sopra descrivono il modello attuale.

Kennedy 1 e 2 (verso sud, a x = -497, z = -1237 e -1276), Carlo Bilotti (-568,-1366), Filosofi 3 e 0. Rimangono da verificare il ritmo dei prospetti laterali e l'apertura delle persiane nelle altre facciate.

### Torre di Piazza Kennedy (verifica del 28 dicembre 2026)

Le due [foto di Benjamin Smith dell’8 marzo 2026](../riferimenti/indice.md#bilotti_kennedy-mattoni) mostrano sei piani sopra MANGO, con tre logge e due finestre per piano. Sui 17,06 m della sagoma ho riportato le proporzioni lette sulla foto frontale. Da sinistra, guardando verso sud, le cinque aperture misurano circa 3,28, 1,90, 1,89, 1,84 e 3,13 m. Le tapparelle seguono le trenta aperture della foto. Restano stime la profondità delle logge (1,55 m), l’arretramento dei vetri (25 cm), lo spessore delle solette (23 cm) e la loro sporgenza (26 cm). La sagoma, il tetto, le altezze dei piani e i prospetti laterali restano quelli del modello precedente.

Sul computer la [tavola fotografica](../../public/data/kennedy.webp) riveste solo il fronte nord. Le superfici riflettenti, gli imbotti, i parapetti, le scritte e le piante sono costruiti a parte. Sul telefono rimangono i mattoni e i pannelli disegnati nel gioco. [Confronto delle quattro versioni e costi](../volo/kennedy-e-soglie/README.md) · [Viste del 27 dicembre](../volo/luoghi-2026/README.md#piazza-kennedy)
