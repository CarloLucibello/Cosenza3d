# Piazza dei Bruzi e testa sud di Corso Mazzini (`corso-bruzi`, `palazzo-dei-bruzi`, `ex-banca-italia`, `piazza-dei-bruzi`)

Sorgenti: `src/corso/bruzi.ts` (16 palazzi dal generatore `palazzo.ts`), `src/corso/municipio.ts`, `src/corso/banca.ts`, `src/corso/piazza-bruzi.ts`; ingressi in `src/places/*.place.ts`.
Zona da Viale Trieste (z -550) al municipio (z -350), x da -370 a -140. Triangoli (build desktop): palazzi 71.900, municipio 2.700, ex Banca 3.500, piazza e giardino 3.900.

## Che cosa è modellato
- **Palazzo a portico** (`2099`, lato est della piazza): rivestimento `porfido` (`src/corso/porfido.ts`), pilastri ogni 3,84 m, campate di 7,68 m, piani di 3,41 m, parapetti verdi.
- **Lato ovest del Corso** (470b): cinque edifici, dal palazzo giallo sulla piazza al palazzo d'angolo con Viale Trieste. **Blocco del Carmine** (7558): palazzo d'angolo di tre piani, ex convento con corte (comando Carabinieri) e chiesa con la facciata a frontone. **Lato est della piazza** (2099): palazzo a portico, edificio basso, torre beige. A ovest: 2b85, d02c (due edifici), 712c con la corte, 0f17.
- **Municipio** (`47a3687fe92647d1-1`): fronte nord di 29,4 m con portico a otto pilastri, lastre romboidali di 0,684 × 0,90 m, sette finestre strette ai lati del balcone con lo stemma liscio, loggia da 4,80 a 24,56 m dal lato est, cornicione e pali sul tetto; lato est a lastre con un riquadro liscio alto tre piani e zoccolo di granito; ala lunga 86 m che sporge 34 m davanti al fronte.
- **Ex Banca d'Italia** (`1f22a3fbf11e4ff2-0`): corpo di 38 x 36 m e padiglione nord con balcone, attico, scritta e acroteri; pilastri grigio-lilla su intonaco giallo, zoccolo bugnato, finestre con grate.
- **Piazza**: pavimento della piazza (lastre grigie) e dell'ultimo tratto del Corso (sampietrini con fasce di travertino e dischi), **Elmo dei Bruzi** (`src/corso/elmo.ts`: tesa, fessura del naso, occhi, giunti e patina) nella vasca bassa con il bordo di granito nero, giardino XX Settembre con sentiero in sampietrini, panchine, un cedro e cinque palme.

## Confronti
`elmo.jpg` (come la foto del 22 aprile 2024 con l'elmo), `corso.jpg` (come la foto 1, verso nord), `volo.jpg` (guida lungo il Corso, `corso:2`).

![Elmo e municipio](piazza-dei-bruzi/elmo.jpg)

## Fonti
Le foto sono riferimenti visivi, non sono nel repository. Pagine Commons: `https://commons.wikimedia.org/wiki/File:<nome>`.

| File | Autore | Data | Licenza | Uso |
|---|---|---|---|---|
| `Piazza dei Bruzi, Cosenza, Calabria, Italia 🇮🇹.jpg` | Sharon Hahn Darlin | 22 apr 2024 | CC BY 2.0 | palazzo giallo, piazza, giardino |
| `Piazza dei Bruzi, Cosenza, Calabria, Italia 🇮🇹 - 2024.jpg` | Sharon Hahn Darlin | 22 apr 2024 | CC BY 2.0 | municipio, elmo, vasca, palazzo a portico |
| `Cosenza, Calabria, Italia Street with sleeper, April 2024.jpg` | Sharon Hahn Darlin | 23 apr 2024 | CC BY 2.0 | palazzo d'angolo, palazzo con banca |
| `Cosenza chiesa del Carmine esterno.jpg`, `... esterno 2.jpg` | M&A | 1 mag 2022 | CC BY-SA 4.0 | chiesa, ali del convento, giardino |
| `Chiesa del Carmine - Cosenza.jpg` | Lupo silano 1914 | 2 gen 2017 | CC BY-SA 4.0 | facciata |
| `Corso mazzini - Cosenza.jpg` | Lupo silano 1914 | 29 mar 2021 | CC BY-SA 4.0 | municipio in fondo, palme |
| Foto di un [articolo di Cosenza 2.0](https://www.cosenzaduepuntozero.it/cosenza-via-al-recupero-dellex-banca-ditalia-sara-la-nuova-sede-delle-scuole-misasi/) | redazione | 4 apr 2024 | non indicata | ex Banca d'Italia (solo consultata) |

Testi: [scheda 3313 del Censimento delle architetture contemporanee](https://censimentoarchitetturecontemporanee.cultura.gov.it/scheda-opera?id=3313) (municipio, 1950-56, quattro livelli, lastre romboidali, portico in granito scuro); [Comune di Cosenza](https://www.comune.cosenza.it/it/novita/page/inaugurazione-di-piazza-dei-bruzi) (piazza); guida alle sculture del MAB, ott 2023. Ortofoto del 10 ott 2025 ed EUBUCCO v0.2 per i contorni.

## Misurato e stimato
- **Misurato**: contorni (EUBUCCO) e suddivisione dei blocchi dall'ortofoto; altezza del volume nord del municipio, 20,4 m (il LiDAR dà 20-21 m); fronte nord del municipio, elmo e palazzo a portico dalle [pose](../verifica-fronti/isolati/piazza-bruzi.json) delle foto del 2024 (scarto 2,0 px, ±0,35 m), del 2007 e del 2009. La larghezza del municipio torna in tutte e tre, la gronda in due (+0,29 e +0,31 m).
- **Dalle foto, contati**: piani e campate del palazzo giallo (3 piani, 6 campate), del palazzo d'angolo (3 piani, 9 campate), della facciata del Carmine; 8 assi di finestre nel fronte del municipio.
- **LiDAR 2009-2014**: gronda e tetto dei 16 palazzi (scarto del gioco: mediana +0,04 m, medio 1,86 m), le due coperture basse del municipio (242,5 e 238,8 m) dentro il prisma di 20 m (mediana -0,27 m, medio 1,53 m) e la gronda dell'ex Banca d'Italia a 10,8 m con la copertura bassa della corte (mediana +0,04 m, medio 1,90 m).
- **Stimato**: i piani di ogni palazzo (le altezze di piano sono il resto fra gronda e zoccolo), il lato dell'elmo rivolto a ovest, che nessuna foto del catalogo mostra da vicino, la pianta della chiesa (10,5 x 24 m, 4 m), i palazzi senza foto e i lati non visti del municipio.

## Viale Trieste, municipio e piazza Cenisio, 2 gennaio 2027

- **Viale Trieste** (`C3D-1D170BAF`, foto 1–6, diurne). Il palazzo arancio ha tre assi con archi, balconi in ferro al primo piano, finestre senza persiane al secondo, fregio dipinto e mensole sotto la gronda. Accanto c'è un solo palazzo più vecchio, di otto assi, con portone ad arco, botteghe e teli di protezione. Gli assi sono contati sulle foto, con un errore di circa 0,7 m. Mancano le chiazze di intonaco caduto.
- **Palazzo dei Bruzi** (`C3D-1E7686B6` e `C3D-102EAAFD`). Zoccolo di granito con inferriate, file di finestre quadrate, fascia alta con i rombi e portale di travertino, la cui posizione è stimata a ±2 m.
- **Piazza Cenisio**: suolo di tipo `lastroni` in [`piazzali.json`](../suolo.md).
- **Chiesa di piazza Cenisio** (`src/places/fronti/chiese.ts`, `C3D-102EAAFD`, foto 6 e 7, e `C3D-1E7686B6`, foto 5 e 6). La facciata è una curva convessa, seguita dalla fascia scura e dalla cornice. Il fianco nord ha un telaio grigio con vetrata e tre pannelli di mattoni. Davanti corre un muro di travertino di 35 × 2,5 m con il portale a telaio, posizione ±3 m. Mancano le lettere in rilievo sulla fascia e la gronda a gradoni.
- **Suolo e scalinata di piazza Cenisio.** Lastre di 1,5 m con due fasce di travertino a spina di pesce, posizione dall’ortofoto. La scalinata è larga quanto la facciata e ne segue la curva. Gli edifici `416ba4a33904472d-0:1` e `-0:4` sono in mattoni: al posto dei fori nel muro ci sono finestrelle.
- **Portico** (`C3D-1E7686B6`, foto 14, 15 e 17). Pilastri d’angolo intonacati, cassonetti a bandiera, fasce bianche e blu sulle botteghe, bar con vetrata.
- **Fronte sul Corso del blocco del Carmine**: tre edifici distinti, con il portone monumentale su quello centrale. L’ex convento ha tre piani di 3,7 m.

## Differenze note
- La sagoma EUBUCCO `f529fdd37ec54e71-0` (31 m², circa -221,-464) è esclusa: nell'ortofoto è un furgone sul bordo della strada.
- Le facciate sul retro e su Viale Trieste sono generiche; il tetto del municipio è schematico. Le palme e il cedro della chiesa hanno altezze plausibili ma posizioni diverse dalle chiome del LiDAR (medio 8 m sui 63 m² del luogo).
