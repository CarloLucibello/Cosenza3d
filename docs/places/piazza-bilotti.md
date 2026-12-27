# Piazza Bilotti

Piazza Carlo Bilotti, ricostruita fra il 2012 e il 2017 sopra un parcheggio interrato: un piano di pietra chiara sopraelevato rispetto alle strade, con una vela inclinata, parapetti di vetro, un padiglione di vetro e il gruppo corten di Giuseppe Gallo. Moduli: `src/places/piazza-bilotti.place.ts`, `src/corso/bilotti.ts` (piano, vela, parapetti, pavimento) e `src/corso/bilotti-arredo.ts` (padiglione, sculture, fioriere, pali). Sostituisce le sagome `e17a4fef65ea4463-0` (il padiglione) e `0e360134fbfd4a14-0` (la vela).

## Cosa è modellato
- **Piano**: poligono di circa 3 600 m² da z -1466 a z -1370. Superficie piana inclinata come il terreno (piano ai minimi quadrati sul terreno lungo il bordo, alzato di 0,3 m), con muri di contenimento fino sotto il terreno e lastre di pietra 0,6 x 1,2 m. Resta sopra il terreno di almeno 0,05 m e ha ostacoli a fasce di 6 m che ne seguono la pendenza.
- **Vela sud-ovest**: cuneo di 22 x 20 m (impronta OSM): tre lunghi gradini bassi (0,3 m) lungo l'ipotenusa, poi un'unica superficie inclinata che sale a 2,4 m nell'angolo. Una seconda rampa, larga 4 m e alta 1 m sul bordo, corre lungo il lato nord-est (da Carlo Bilotti, posizione incerta).
- **Piazzale a quota strada** fra la piazza, la vela e i negozi della Farmacia, in lastre grigie sul terreno.
- **Parapetti** di vetro alti 1,1 m sul bordo ovest, due aperture con parapetto per le scale del parcheggio e del museo.
- **Padiglione**: cubo di vetro verde su due livelli, alto 8 m, a ovest; a est il volume bianco della scala con il tetto inclinato.
- **Gruppo "I filosofi guerrieri"**: 12 figure sottili di corten alte 3,4-3,9 m su un cerchio di 3,7 m di raggio, con braccia piegate o tese, anello a 3,4 m, trave curva lunga fra due figure (Filosofi 3 e 7), lupo, toro, cilindro inclinato, corona e stemma. Pavimento con anello e tre bande radiali.
- **Arredi**: 4 fioriere con giovani alberi sul bordo est, 6 vasche grigie e 2 vasche di corten sul bordo sud, 5 pali neri alti 9-10 m, 3 ombrelloni chiari da 4 m davanti ai negozi (Carlo Bilotti).

## Misurato e stimato
- **LiDAR 2009-2014**: il lotto è libero e quasi piano (237-238 m, in lieve discesa verso nord-est), senza scavi, padiglione, vela né alberi. La piazza del 2016 è quindi un piano sopra quel terreno e non serve correggerlo. Il padiglione, la vela, le sculture e gli arredi sono posteriori al rilievo.
- Misurato: contorni (ortofoto 10 ottobre 2025, impronte OpenStreetMap e EUBUCCO), quote del terreno.
- Stimato dalle foto: quote del piano sopra le strade (0,3 m, in realtà circa 1 m a ovest), altezza e forma della vela, dimensioni di padiglione e sculture, posizione del gruppo (circa -605,-1450, ma il centro OSM della piazza è -590,-1420), posizione delle aperture delle scale e dei pali. Il pavimento è un'immagine procedurale, non rilevata.

## Cambiamenti nel 2026

Le [foto di luglio](https://quicosenza.it/news/cosenza-isole-harris-piazza-bilotti-alberi-sed/) mostrano tre isole Harris con sedute e vasche piantumate lungo la rampa est. Nelle [foto del 17 dicembre](https://quicosenza.it/news/cosenza-a-piazza-bilotti-avviati-i-lavori/) si vedono anche lastre sollevate e transenne. Il modello descrive ancora la sistemazione precedente. Nell’[indice delle riprese](../riferimenti/indice.md#bilotti) si possono confrontare gli arredi con la foto di marzo e separare i lavori temporanei dalle modifiche permanenti.

## Fonti

Le fotografie servono al confronto visivo. Per le immagini di Commons qui elencate vale la licenza CC BY-SA 4.0.
- Benjamin Smith, 8 marzo 2026: [Piazza Carlo Bilotti](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Carlo_Bilotti.jpg), [Piazza Kennedy 1](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_1.jpg), [Piazza Kennedy 2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg).
- Vittorio martire, 6 settembre 2017: [Filosofi guerrieri](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri.jpg), [(2)](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(2).jpg), [(3)](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(3).jpg), [(5)](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(5).jpg), [(6)](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(6).jpg), [(7)](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(7).jpg).
- Il Quotidiano del Sud, 24 aprile 2020, foto della Guardia di Finanza, [articolo](https://www.quotidianodelsud.it/calabria/cosenza/cronache/giudiziaria/2020/04/24/sequestrata-piazza-bilotti-a-cosenza-e-larea-parcheggio-sigilli-in-pieno-centro/): solo per l'aspetto della vela.
- Date: [La Nuova Calabria](https://www.lanuovacalabria.it/piazza-bilotti-sequestrata-quel-collaudo-rinviato-per-permettere-al-comune-di-cosenza-anche-di-festeggiare-il-capodanno-2017-i-nomi) (inaugurazione 17 dicembre 2016) e la guida alle sculture del 2023 (gruppo di Gallo, 1 aprile 2017).
- Dati: OpenStreetMap contributors (ODbL), EUBUCCO.

## Confronti
Punto di vista e foto: Carlo Bilotti (-568,-1366, verso 318°), Kennedy 1 e 2, Filosofi 0, 2, 3 e 7. Differenze rimaste: il pavimento reale è più vario, le figure di Gallo hanno sagome più complesse, il padiglione ha montanti più sottili, la posizione di aperture, pali e seconda rampa è incerta.

La scheda del [palazzo all'angolo nord-est](bilotti-angolo-nord-est.md) descrive i parapetti dei balconi e l'attico visibili dietro il lato est della piazza.
