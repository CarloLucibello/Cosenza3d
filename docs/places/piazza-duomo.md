# Piazza Duomo

La piazza e le case attorno sono misurate su sette fotografie e sul LiDAR del Ministero a 1 m. Il codice è in `src/duomo/` (piazza, scalinate, selciato) e in `src/places/piazza-duomo/` (case e arredo).

## Metodo

1. **Camere.** Posizione, direzione e focale di ogni foto sono calcolate su punti noti: la facciata, il disegno del selciato e il suolo LiDAR. La focale trovata per la foto di Benjamin Smith corrisponde ai 24 mm dichiarati nei metadati.
2. **Raddrizzamento.** Suolo e facciate si leggono in metri proiettando le foto sul suolo LiDAR e sui piani dei muri.
3. **Controllo.** Il centro del disegno risulta a (90; 43), come nell'ortofoto. Gronde e fronti sono confrontati con la superficie LiDAR.

Sul selciato gli errori sono di qualche decimetro. Le altezze lette sulle foto risultano dal 2 all'11% più basse delle gronde LiDAR: piani e aperture tengono le proporzioni delle foto e sono portati alla gronda misurata. Una gronda LiDAR vicino a un muro è incerta di circa mezzo metro.

## Portale della cattedrale

Le fotografie del [portone](https://commons.wikimedia.org/wiki/File:Cosenza,_duomo,_esterno,_facciata_del_xiii_secolo,_portale_01.jpg) e dei [capitelli](https://commons.wikimedia.org/wiki/File:Cosenza,_duomo,_esterno,_facciata_del_xiii_secolo,_portale_02_capitelli.jpg) di Sailko (15 febbraio 2023, CC BY-SA 4.0) mostrano i riquadri del legno e il rilievo sotto l’abaco. Sul portone maggiore si contano otto colonne e sette file tra lo zoccolo e la traversa. Le quote di 47 cm e 3,10 m sono stimate. Al computer il ritaglio delle ante segue il rilievo di ciascun riquadro. Sopra la traversa si riusano le file senza maniglie. Sul telefono si distinguono i riquadri dal colore e dal rilievo. Tre foglie con nervatura centrale suggeriscono la decorazione di ogni capitello. La soglia, gli anelli delle colonnine e le modanature sono stimati. [Ricetta dei materiali e confronti](../foto-citta/cinque-zone.md)

Il modello conserva le misure del portale principale, largo 5,94 m all’archivolto esterno e alto 6,7 m alla punta. Le pose `duomo-ante` e `duomo-capitelli` servono a verificare il dettaglio da vicino.

## Piazza e scalinate

Le ascisse e le distanze sono riferite alla facciata, come in `squareLocal` di `src/duomo/plan.ts`.

| Parte | Misura | Fonte |
|---|---|---|
| Scalinata alta | 12 alzate, da 4,4 a 9,6 m dalla facciata, fra due muretti inclinati | LiDAR e foto del 2022 e 2026 |
| Piano della piazza | da 249,8 a 248,8 m, in discesa verso Corso Telesio | LiDAR, scarto tipico 5 cm |
| Scalinata bassa | 7 alzate da circa 14 cm, fino a 32 m dalla facciata | foto del 2022, quote dal LiDAR |
| Disegno centrale | ottagono regolare con otto petali, raggi 1,4 e 2,5 m, dentro una cornice larga 10 m, dritta verso il Duomo | foto del 2022 e 2026 |
| Corso Telesio | due corsie a lastre di basalto e una striscia centrale di ciottoli | foto ricevute del 1º gennaio 2027; nel 2022 le corsie erano d'asfalto |

Prima il gioco metteva le due scalinate una sotto l'altra, separate da un ripiano. Fra le due c'è invece tutta la piazza.

**Suolo.** `scripts/piazza.py` scrive in `src/duomo/rilievo.ts` il suolo ogni metro, escludendo case, muro sulla strada in discesa e gradini. In quest'area anche la maglia del terreno è tre volte più fitta.

**Selciato.** Ciottoli, disegno, lastre ed erba sono calcolati nello shader di `src/duomo/selciato.ts`, senza texture. Lo usano sia il terreno sia le pedate dei gradini. Le normali seguono la forma dei ciottoli, quindi la luce cambia con l'ora.

## Case

I dati sono in `src/places/piazza-duomo/case.ts`, nello stesso formato di Corso Mazzini.

| Casa | Da dove vengono piani e aperture | Parti stimate |
|---|---|---|
| Palazzo giallo | foto del 2009, 2018 e 2022 | lati |
| Palazzo Campagna | foto del 2012 e 2022 | piano terra oltre il portone, retro |
| Casa bassa con la fascia gialla | foto del 2018 e 2022 | scala esterna, non modellata |
| Palazzo degli archi | foto del 2018 e 2022 | gronda dal LiDAR |
| Palazzo grigio | due campate dalle foto del 2022, una d'angolo dalla vista frontale | le altre campate |
| Casa stretta e palazzo bianco | foto del 2022 e 2026 | piano terra |
| Palazzo rosato su Corso Telesio | altezza dal LiDAR | quasi tutta la facciata |
| Casa alta, Calabria Bella e casa accanto al Duomo | foto del 2022 e 2026 e una veduta dall'alto senza data | fianchi e retro |

I fronti a ovest stanno circa 2,3 m più avanti delle sagome EUBUCCO, quello giallo circa 0,9 m, come mostrano LiDAR e foto. Due sagome generiche cedono la striscia ai nuovi modelli e mantengono il tetto misurato (`reshape`).

## Arredo

- **Gradinata e fioriere** davanti al palazzo degli archi: cinque gradini in pietra su tutto il fronte, con una siepe in vaso in cima (`C3D-61476AA8`, foto 12, 25 e 26, dicembre 2026). La terrazza in legno e ferro e le botti con agavi, viste nel 2022, non ci sono più.
- **Muretto e ringhiera** sulla strada in discesa: foto del 2009, 2012 e 2022, posizione dal LiDAR.
- **Insegna** del ristorante Calabria Bella: visibile nel 2022 e nel 2026. Il carattere è approssimato.
- Mancano fili, lampade, condizionatori, vasi sui balconi, cartelli e altre insegne.

## Confronti

| Foto | Prima | Dopo |
|---|:---:|:---:|
| [Facciata, 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_Duomo_di_Santa_Maria_Assunta_-_09.jpg) | ![](../volo/piazza-duomo/facciata-prima.jpg) | ![](../volo/piazza-duomo/facciata-dopo.jpg) |
| [Gradini, 2022](https://commons.wikimedia.org/wiki/File:Duomo_di_Cosenza_01.jpg) | ![](../volo/piazza-duomo/gradini-prima.jpg) | ![](../volo/piazza-duomo/gradini-dopo.jpg) |
| [Selciato, 2022](https://commons.wikimedia.org/wiki/File:Piazza_Duomo_(Cosenza)_01.jpg) | ![](../volo/piazza-duomo/selciato-prima.jpg) | ![](../volo/piazza-duomo/selciato-dopo.jpg) |
| [Balconi, 2022](https://commons.wikimedia.org/wiki/File:Piazza_Duomo_(Cosenza)_02.jpg) | ![](../volo/piazza-duomo/balconi-prima.jpg) | ![](../volo/piazza-duomo/balconi-dopo.jpg) |

**Critica indipendente.** Un agente che non conosceva la modifica ha confrontato cinque coppie. Dopo le sue note sono cambiati grandezza dei ciottoli, larghezza delle fasce, tinta e colature della pietra, porte, rosoni, vetri, botti e terrazza. Restano: ciottoli senza rilievo da lontano, ombre bluastre sul suolo, facciate troppo regolari, scritta incisa attorno al rosone, insegne, fili e auto in sosta.

Le inquadrature si ripetono con `npm run confronti -- duomo duomo-gradini duomo-selciato duomo-balconi`.

## Fonti

| Foto | Autore e licenza |
|---|---|
| [Facciata, 8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_Duomo_di_Santa_Maria_Assunta_-_09.jpg) | Benjamin Smith, CC BY-SA 4.0 |
| [Facciata e gradini](https://commons.wikimedia.org/wiki/File:Duomo_di_Cosenza_01.jpg), [selciato](https://commons.wikimedia.org/wiki/File:Piazza_Duomo_(Cosenza)_01.jpg) e [balconi](https://commons.wikimedia.org/wiki/File:Piazza_Duomo_(Cosenza)_02.jpg), 1º maggio 2022 | Superchilum, CC BY-SA 4.0 |
| [Palazzo Campagna, 2012](https://commons.wikimedia.org/wiki/File:P.za_Duomo_Palazzo_Campagna_-_panoramio.jpg) e [palazzo giallo, 2009](https://commons.wikimedia.org/wiki/File:Piazza_Duomo_-_panoramio.jpg) | Salvatore Migliari, CC BY 3.0 |
| [Piazzetta nel centro storico, aprile 2018](https://www.fotoamatorigioiesi.it/per-le-strade-di-cosenza-vecchia/) | Giuseppe Tripodi, solo per le misure |
| [Veduta dall'alto](https://www.spuntidiviaggio.it/cosa-vedere-a-cosenza-e-perche-visitare-il-suo-antico-centro-storico/) | Spunti di viaggio, solo per il confronto |

Nessuna di queste foto è usata come texture della piazza o delle case. LiDAR: Ministero dell'Ambiente, voli 2009–2014. [Attribuzioni](../../public/data/README.txt)
