# Piazza Duomo

La piazza e le case attorno sono misurate su sette fotografie e sul LiDAR del Ministero a 1 m. Il codice è in `src/duomo/` (piazza, scalinate, selciato) e in `src/places/piazza-duomo/` (case e arredo).

## Metodo

1. **Camere.** Posizione, direzione e focale di ogni foto sono calcolate su punti noti: la facciata, il disegno del selciato e il suolo LiDAR. La focale trovata per la foto di Benjamin Smith corrisponde ai 24 mm dichiarati nei metadati.
2. **Raddrizzamento.** Suolo e facciate si leggono in metri proiettando le foto sul suolo LiDAR e sui piani dei muri.
3. **Controllo.** Il centro del disegno risulta a (90; 43), come nell'ortofoto. Gronde e fronti sono confrontati con la superficie LiDAR.

Gli errori restano di qualche decimetro vicino alla facciata e fino a circa mezzo metro sui fronti lontani.

## Piazza e scalinate

Le ascisse e le distanze sono riferite alla facciata, come in `squareLocal` di `src/duomo/plan.ts`.

| Parte | Misura | Fonte |
|---|---|---|
| Scalinata alta | 12 alzate, da 4,4 a 9,6 m dalla facciata, fra due muretti inclinati | LiDAR e foto del 2022 e 2026 |
| Piano della piazza | da 249,8 a 248,8 m, in discesa verso Corso Telesio | LiDAR, scarto tipico 5 cm |
| Scalinata bassa | 7 alzate da circa 14 cm, fino a 32 m dalla facciata | foto del 2022, quote dal LiDAR |
| Disegno centrale | ottagono regolare con otto petali, raggi 1,4 e 2,5 m, cornice di raggio 5,25 m aperta verso il Duomo | foto del 2022 e 2026 |
| Corso Telesio | due corsie d'asfalto e una striscia centrale di ciottoli | foto del 2022 |

Prima il gioco metteva le due scalinate una sotto l'altra, separate da un ripiano. Fra le due c'è invece tutta la piazza.

**Suolo.** `scripts/piazza.py` scrive in `src/duomo/rilievo.ts` il suolo ogni metro, escludendo case, muro sulla strada in discesa e gradini. In quest'area anche la maglia del terreno è tre volte più fitta.

**Selciato.** Ciottoli, disegno, asfalto ed erba sono calcolati nello shader di `src/duomo/selciato.ts`, senza texture. Lo usano sia il terreno sia le pedate dei gradini. Le normali seguono la forma dei ciottoli, quindi la luce cambia con l'ora.

## Case

I dati sono in `src/places/piazza-duomo/case.ts`, nello stesso formato di Corso Mazzini.

| Casa | Da dove vengono piani e aperture | Parti stimate |
|---|---|---|
| Palazzo giallo | foto del 2009, 2018 e 2022 | lati |
| Palazzo Campagna | foto del 2012 e 2022 | piano terra oltre il portone, retro |
| Casa bassa con la fascia gialla | foto del 2018 e 2022 | scala esterna, non modellata |
| Palazzo degli archi | foto del 2018 e 2022 | gronda dal LiDAR |
| Palazzo grigio | due campate dalle foto del 2022, tre ai piani alti da quelle del 2022 | le altre campate |
| Casa stretta e palazzo bianco | foto del 2022 e 2026 | piano terra |
| Palazzo rosato su Corso Telesio | altezza dal LiDAR | quasi tutta la facciata |
| Casa alta, Calabria Bella e casa accanto al Duomo | foto del 2022 e 2026 e una veduta dall'alto senza data | fianchi e retro |

I fronti a ovest stanno circa 2,3 m più avanti delle sagome EUBUCCO, quello giallo circa 0,9 m, come mostrano LiDAR e foto. Due sagome generiche cedono la striscia ai nuovi modelli e mantengono il tetto misurato (`reshape`).

## Arredo

- **Botti con agavi** lungo i gradini, **terrazza in legno e ferro** e ombrelloni chiusi davanti al palazzo degli archi: foto del 1º maggio 2022. La terrazza può essere stagionale. Nella foto del 2018 al suo posto c'è solo il marciapiede rialzato.
- **Muretto e ringhiera** sulla strada in discesa: foto del 2009, 2012 e 2022, posizione dal LiDAR.
- **Insegna** del ristorante Calabria Bella: visibile nel 2022 e nel 2026. Il carattere è approssimato.
- Mancano fili, lampade, condizionatori, vasi sui balconi, cartelli e altre insegne.

## Confronti

![Piazza Duomo: foto, prima e dopo](../volo/piazza-duomo/confronto.jpg)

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
