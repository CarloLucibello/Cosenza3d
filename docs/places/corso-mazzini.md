# Corso Mazzini

Il Corso va da Piazza dei Bruzi a Piazza Bilotti, circa 970 m. È la parte nord dell'area di volo centrale: X da −750 a 0, Z da −1500 a −450.

![Prima a sinistra e dopo a destra. Dall'alto: via Piave, il tratto della scultura di Dalí, Piazza Bilotti e Piazza dei Bruzi](../volo/corso-mazzini.jpg)

| Zona | Contenuto |
|---|---|
| [Piazza dei Bruzi](piazza-dei-bruzi.md) | Municipio, Elmo dei Bruzi, ex Banca d'Italia, chiesa del Carmine, giardino |
| [Tratto sud](corso-mazzini-sud.md) | Da Viale Trieste a Via Adige: banca con le lame bianche, isola centrale, palazzo BNL |
| [Tratto centrale](corso-mazzini-centro.md) | Palazzo degli Uffici, Piazza XI Settembre, palazzo rosso con le balaustre |
| [Tratto nord](corso-nord.md) | Piazza Kennedy e i palazzi fino a Salita Adamo |
| [Piazza Bilotti](piazza-bilotti.md) | Piazza rialzata, padiglione di vetro, *I filosofi guerrieri* |
| [Sculture, arredo e pavimentazione](mab.md) | Le opere del MAB, lampade, panchine, aiuole, greca e cerchi della pavimentazione |

## Come sono fatti i palazzi

Ogni palazzo è descritto come dati: contorno, altezza dei piani, colori e una riga di lettere per piano, una lettera per campata. `W` è una finestra, `B` un balcone, `L` una loggia. Il formato completo è in `src/corso/types.ts` e `src/corso/palazzo.ts` ne ricava facciate, tetti e collisioni. Per correggere un palazzo basta cambiare i suoi dati. I pezzi unici, come le lame della banca, stanno nei file `*-dettagli.ts`.

## Quote e LiDAR

Gronda, tipo di tetto e corpi interni dei palazzi seguono la superficie a 1 m del Ministero dell'Ambiente (voli 2009, 2011 e 2014). Le foto contano i piani, il LiDAR dà la quota: `ground` e `floor` sono scelti perché la gronda coincida, e il numero di piani cambia solo dove l'altezza di piano sarebbe sotto 2,8 m o sopra 4,6 m e non c'è una foto. Dove un contorno copriva corpi di altezza diversa o un cortile aperto, è stato diviso lungo il rilievo con lati diritti, paralleli o perpendicolari al lato lungo, senza lati sotto 1 m e senza fessure fra un corpo e l'altro (nomi con «corpo 2», «corpo 3»; `tests/corso-contorni.test.mjs` controlla lati, area e sovrapposizioni). Scarto del gioco dal LiDAR, mediana e medio in metri: sud +0,06 e 1,74, centro +0,10 e 1,82, nord +0,08 e 1,77, Piazza dei Bruzi +0,04 e 1,86.

Il LiDAR mostra la città prima del 2014: dove le foto del 2017-2026 contano più piani (soletta BNL, torre olivastra, palazzo arancio di Tosti e KIKO, palazzo a portico di Piazza dei Bruzi) il gioco segue il rilievo e il dubbio resta aperto. Piazza Bilotti, il suo padiglione e la vela non c'erano: il terreno è libero e pianeggiante, la piazza rialzata del 2016 è un piano sopra di esso.

## Fonti

**Valgono solo foto dal 2015 in poi, con una data dimostrabile**: data di scatto, data su Wikimedia Commons, data dell'articolo o della stampa. Sono state scartate le foto precedenti e quelle senza data. Le foto servono al confronto visivo, non sono nel repository e non diventano texture. L'elenco con autori, licenze e date è nella scheda di ogni zona.

- **Foto da terra.** Le più utili sono quelle di Benjamin Smith dell'8 marzo 2026 (CC BY-SA 4.0), per esempio [Corso Mazzini 4](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_4.jpg).
- **Veduta aerea.** [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9), immagine Vantor del 10 ottobre 2025, circa 0,34 m per pixel. È stata usata a vista per dividere gli isolati, tracciare la pavimentazione e riconoscere i tetti.
- **Sculture.** Enzo Le Pera, *Guida alle sculture di Cosenza*, stampata nell'ottobre 2023. Le singole foto della guida non riportano la data di scatto.
- **Contorni, strade e nomi.** EUBUCCO v0.2 e OpenStreetMap, con licenza ODbL.

## Fuori dal Corso

- **Ponte San Francesco di Paola** di Calatrava, `src/corso/calatrava.ts`. L'asse viene da OpenStreetMap. Pilone, tirante e cavi sono in scala su una [foto dal Castello](https://commons.wikimedia.org/wiki/File:Cosenza_-_View_from_the_castle_-_1.jpg) dell'8 marzo 2026, a partire dai [104 m di altezza](https://en.wikipedia.org/wiki/San_Francesco_di_Paola_Bridge). Larghezza e appoggi sono stimati.
- **Palazzo con giardino pensile** di via Macallè, `src/corso/giardino.ts`. Il fronte viene dalla foto [Corso Mazzini 1](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_1.jpg), prato e piscina sul tetto dalla veduta aerea. I lati sulle altre strade sono stimati.

## Cosa resta stimato

- Le altezze dei piani. Gronda e tetti sono quelli del LiDAR (vedi sotto), il numero di piani viene dalle foto e l'altezza di piano è il resto.
- I fronti senza foto e i lati sulle strade laterali. Hanno finestre generiche.
- La posizione di molte sculture, con uno scarto di 3–8 m. Quella della Spirale di Pomodoro può sbagliare di 15 m lungo il Corso, quella del Bifrontale in Piazza Bilotti è un'ipotesi.
- Gli edifici oltre il primo fronte, generati dalle sagome.
