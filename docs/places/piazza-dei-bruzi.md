# Piazza dei Bruzi e testa sud di Corso Mazzini (`corso-bruzi`, `palazzo-dei-bruzi`, `ex-banca-italia`, `piazza-dei-bruzi`)

Sorgenti: `src/corso/bruzi.ts` (16 palazzi dal generatore `palazzo.ts`), `src/corso/municipio.ts`, `src/corso/banca.ts`, `src/corso/piazza-bruzi.ts`; ingressi in `src/places/*.place.ts`.
Zona da Viale Trieste (z -550) al municipio (z -350), x da -370 a -140. Triangoli (build desktop): palazzi 71.900, municipio 2.700, ex Banca 3.500, piazza e giardino 3.900.

## Che cosa è modellato
- **Lato ovest del Corso** (470b): cinque edifici, dal palazzo giallo sulla piazza al palazzo d'angolo con Viale Trieste. **Blocco del Carmine** (7558): palazzo d'angolo di tre piani, ex convento con corte (comando Carabinieri) e chiesa con la facciata a frontone. **Lato est della piazza** (2099): palazzo a portico, edificio basso, torre beige. A ovest: 2b85, d02c (due edifici), 712c con la corte, 0f17.
- **Municipio** (`47a3687fe92647d1-1`): fronte nord di 29,4 m con portico di pilastri neri, lastre romboidali, due ordini di finestre (il secondo in nicchia fra pilastri neri), cornicione e pali sul tetto; lato est e ala ovest in lastre romboidali con finestre a griglia; ala lunga 86 m che sporge 34 m davanti al fronte.
- **Ex Banca d'Italia** (`1f22a3fbf11e4ff2-0`): corpo di 38 x 36 m e padiglione nord con balcone, attico, scritta e acroteri; pilastri grigio-lilla su intonaco giallo, zoccolo bugnato, finestre con grate.
- **Piazza**: pavimento della piazza (lastre grigie) e dell'ultimo tratto del Corso (sampietrini con fasce di travertino e dischi), **Elmo dei Bruzi** nella vasca, giardino XX Settembre con sentiero in sampietrini, panchine, un cedro e cinque palme.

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
- **Misurato**: contorni (EUBUCCO) e suddivisione dei blocchi dall'ortofoto; altezza del volume nord del municipio, circa 20 m, dall'ombra (sole a circa 38°); posizione della fotocamera della foto 2024 (-203,-447), confermata dalle prospettive (asse a circa 172°, orizzonte a 12,6° sotto il centro).
- **Dalle foto, contati**: piani e campate del palazzo giallo (3 piani, 6 campate), del palazzo d'angolo (3 piani, 9 campate), della facciata del Carmine; 8 assi di finestre nel fronte del municipio.
- **Stimato**: tutte le altezze dei piani, la posizione dell'elmo (-203,-441, circa 4 m di incertezza), le dimensioni di elmo e vasca (3,2 m e 4,2 x 15,5 m), la pianta della chiesa (10,5 x 24 m, 4 m), i palazzi senza foto e i lati non visti del municipio.

## Differenze note
- Alberi di strada e di giardino dai dati OSM: due si trovano davanti alla porta della chiesa; non li ho toccati.
- Il piccolo edificio EUBUCCO `f529fdd37ec54e71-0` (31 m2, circa -221,-464) è rimasto: nell'ortofoto è un furgone sul bordo della strada.
- Le facciate sul retro e su Viale Trieste sono generiche; il tetto del municipio è schematico.
