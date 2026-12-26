# Controllo indipendente: confronto fra modelli e foto

Controllo sulla prima versione pubblicata dei tre moduli (`src/places/*.place.ts`), fatto da un agente che non li ha modellati. Quote in metri sopra il suolo della facciata, salvo diversa indicazione. **Misurato**: ricavato da foto con camera ricostruita o da ortofoto/sagome. **Stimato**: rapporti in pixel a occhio. **Non verificabile**: nessuna prova.

## Correzioni proposte, per impatto a 25–120 m

| # | Soggetto | Fonte, punto di vista | Esito | Correzione | Certezza |
|---|---|---|---|---|---|
| 1 | Rendano, sala e torre scenica | `castello.jpg`, da ovest (camera ricostruita a (-89, 385, 340)) | Il blocco anteriore si sovrappone bene; sala e scena sono circa 3 m più basse che in foto | In `model.ts` (unità del modello, ×1,06 = m): sala, muri 12,6 → 15,6, fascia 12,45–12,85 → 15,45–15,85, colmo 14 → 17, ostacolo 14 → 17. Scena, muri 18,2 → 21, fascia 17,9–18,4 → 20,7–21,2, tetto 18,4–19,9 → 21,2–22,7, ostacolo 20 → 22,8, finestre +2,8 | misurata, ±2 m |
| 2 | San Domenico, campanile | foto 75, `city.jpg`, foto ICCD14472102 | Fusto rosa-grigio con tessitura a conci, tetto bruno. Nelle foto è laterizio/intonaco arancio con tetto grigio | `brick` 0xeccab0 → circa 0xd9956f; `lead` 0xcdbca2 → circa 0xaaa79c | alta sul colore, valore esatto da provare |
| 3 | San Francesco di Paola, cupoletta | `crati_pan` e `vve3` (luce diurna) | Bruno scuro; di giorno è grigio-beige (il bruno di `city.jpg` è luce radente) | `dome` 0x735a47 → circa 0xaa9c84 | media-alta |
| 4 | Rendano, fondi salmone | `r_c03`, `r_visto` | Arancio troppo saturo; nelle foto è rosa corallo | `salmon` 0xf08a60 → circa 0xe99a86 | media |
| 5 | Rendano, stemma sull'attico | `r_visto`, frontale | Cima circa 24,4 m, in foto circa 22–23 m | Forma dello stemma: altezza 3,1 → 2,2; corona 22,25–23,05 → 21,25–22,05 | stimata, ±0,5 m |
| 6 | San Domenico, cuspide del campanile | foto 75, camera ricostruita | Falda del tetto circa 1 m più alta | Apice `y0 + 24.9` → `y0 + 24.1` (facoltativa) | misurata, ±1 m |
| 7 | San Domenico, rame della cupola | c31, c36, foto 75 | Un poco più grigio del vero | `copper` 0x8d9c91 → circa 0x7fa08c (facoltativa) | media |

**Esito delle proposte.** Il coordinatore ha applicato 1, 3, 5 e 6. Per la 2 e la 7 ha usato tinte intermedie, scelte nei render: `brick` 0xe3a882, `lead` 0xb4b0a4, `copper` 0x869d91. La 4 non è stata applicata: nella foto più recente (`Cosenza - Teatro Comunale.jpg`, Benjamin Smith, CC BY-SA 4.0) il fondo delle ali è un arancio pieno, con tinta 17° e saturazione 0,76. Il rosa corallo compare nelle foto più vecchie.

## Cosa è già corretto

| Soggetto | Verifica | Esito |
|---|---|---|
| San Domenico, altezze | Foto 75, focale da EXIF, posizione ricostruita con minimi quadrati | Croce 33,8 m in foto contro 36,1 nel modello, con uno zero verticale incerto di ±1,5 m. Rispetto alle testate absidali lo scarto è +0,8 m (cupola), +1,2 (base lanterna), -0,3 (cima del campanile). Imposta, tamburo e cornicione entro 0,4 m. **Nessuna modifica.** La mia stima di fase 1 (31,5 m) era sbagliata: veniva da un diametro di cupola troppo piccolo |
| San Domenico, pianta | Foto 75 e ortofoto | Diametro della cupola circa 9,7 m (modello 9,6). Posizioni relative di cupola, campanile e testate coerenti. Nell'ortofoto la cupola appare circa 3 m più a sud: può essere spostamento prospettico, non verificabile |
| San Domenico, facciata | Sailko, da ovest | Rosone, portale ogivale, cappelle laterali e capanna corrispondono |
| San Francesco, altezze | `city.jpg` (rapporti sul campanile), foto ICCD anni 1970 | Croce circa 28 m sopra la porta, 30 sopra il suolo del campanile: cornici, cella e cupoletta entro circa 0,8 m. **Nessuna modifica.** La scheda di fase 1 (27 m) era approssimata |
| San Francesco, facciata e volumi | ICCD14412089, `crati_pan` | Orientamento, ordini, campate, campanile, falde e ali del convento corrispondono |
| San Francesco, abside | Ortofoto, ICCD14411791 | Il corpo con tetto a padiglione a nord è il blocco alto già modellato. L'abside semicircolare è interna, con cupola non estradossata: **non va aggiunta** |
| Rendano, fronte | `r_visto`, `r_c03` | Larghezza 21 m, tre arcate, ordine superiore, cornicione (circa 18,5–19) e attico (circa 20) corrispondono |
| Rendano, campate laterali | `r_visto` | Corrette: sono arretrate di 7 m e la prospettiva le abbassa. Il mio 16,4 di fase 1 non ne teneva conto |
| Rendano, pianta del retro | `castello.jpg` | Sala a ferro di cavallo, corridoio a falda, torre rettangolare e colori corrispondono |
| Rendano, monumenti | `telesio01`, `r_p2`, ortofoto | Identificazione, posizione e altezze (circa 7–8 m) plausibili |

## Orientamento, sovrapposizioni, aggetti

`controlla.mjs`: nessun errore bloccante, 10 mesh per modello. Orientamenti coerenti con ortofoto e foto.

| Modulo | Sovrapposizione coi vicini | Sostituito e rimasto vuoto | Vertici a più di 1 m dagli ostacoli |
|---|---|---|---|
| `san-domenico` | 10,5 m² con `25dc…-0` | 115 m² | 11, al massimo 1,4 m |
| `san-francesco-paola` | nessuna | 60 m² | nessuno |
| `rendano` | 0,75 m² con `ab79…-0` | 23 m² | nessuno |

Nessuno di questi richiede modifiche.

## Verifica con il LiDAR

Le quote sono state confrontate con il LiDAR a 1 m (voli 2009–2014) con `scripts/heights.py`. Dove le foto e il rilievo divergono, nel modello vale il rilievo. San Domenico: nave 2,6 m più alta (gronda 16,6 m, colmo 21,1 m), contro la stima di questa scheda; Rendano: tetti sopra il portico 3,1 m più alti, scena compresa (la correzione 1 qui sopra era troppo prudente di circa 1 m); San Francesco d'Assisi: navata più larga e spostata di 2,3 m (asse a v = 2,3 m), colmo a 19,4 m; Duomo: tetto della navata 1,55 m sopra il frontone della facciata. Le altezze di San Domenico alle testate absidali (cupola, lanterna, croce, campanile) risultano giuste entro 0,5 m, e quelle di San Francesco di Paola vanno bene dopo averle alzate tutte di 4,8 m, come richiede il terreno nuovo. Il LiDAR a 1 m non risolve croci, cuspidi e lanterne: le loro quote vengono ancora dalle foto.

## Limiti

- Non verificati: fronte est del convento di San Francesco, palazzo a nord-ovest di San Domenico, retro della scena da sud-est.
- La quota della scena del Rendano dipende da una sola foto. La camera ricostruita dà una gronda fra 20,5 e 21,7 (unità del modello); togliendo il punto sul colmo posteriore sale a circa 26. Il valore proposto, 21, è quello prudente.
- Il terreno di gioco dietro il Rendano sale fino a circa 277: anche dopo la correzione la torre sporgerà dal pendio meno che in foto.
- Gli alberi che nelle foto coprono San Domenico non sono modellati.

## Foto usate

| Sigla | File | Autore | Licenza |
|---|---|---|---|
| foto 75 | [Chiesa di San Domenico (Cosenza) 75](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Domenico_(Cosenza)_75.jpg) | Superchilum | CC BY-SA 4.0 |
| Sailko | [San Domenico, facciata 01](https://commons.wikimedia.org/wiki/File:Cosenza,_san_domenico,_esterno,_facciata_01.jpg) | Sailko | CC BY-SA 4.0 |
| c31, c36 | [Cosenza20231](https://commons.wikimedia.org/wiki/File:Cosenza20231.jpg), [20236](https://commons.wikimedia.org/wiki/File:Cosenza20236.jpg) | Pianopera | CC BY-SA 4.0 |
| `city.jpg` | [Cosenza, centro storico](https://commons.wikimedia.org/wiki/File:Cosenza,_centro_storico.jpg) | Giorgio Grano | CC0 |
| `crati_pan` | [Centro storico Fiume Crati](https://commons.wikimedia.org/wiki/File:Centro_storico_Fiume_Crati_-_panoramio.jpg) | Salvatore Migliari | CC BY 3.0 |
| `vve3` | [Veduta da corso Vittorio Emanuele II, 03](https://commons.wikimedia.org/wiki/File:Cosenza,_veduta_da_corso_vittorio_emanuele_II,_03.jpg) | Sailko | CC BY-SA 4.0 |
| ICCD | schede [14472102](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14472102), [14412089](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14412089), [14411791](https://sigecweb.beniculturali.it/sigec/item/print/ICCD14411791) | MiC | non dichiarata |
| `r_visto` | [Teatro Rendano dal Palazzo di Provincia](https://commons.wikimedia.org/wiki/File:Teatro_Rendano_visto_dal_Palazzo_di_Provincia.JPG) | Settimioma | CC BY-SA 3.0 |
| `r_c03`, `telesio01` | [Teatro Rendano 03](https://commons.wikimedia.org/wiki/File:Teatro_Rendano_Cosenza_03.jpg), [Monumento a Telesio 01](https://commons.wikimedia.org/wiki/File:Monumento_a_Telesio,_Cosenza_01.jpg) | Superchilum | CC BY-SA 4.0 |
| `r_p2` | [Piazza XVI Marzo 2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_XVI_Marzo_-_2.jpg) | Benjamin Smith | CC BY-SA 4.0 |
| `castello.jpg` | [Cosenza vista dal castello](https://commons.wikimedia.org/wiki/File:Cosenza_vista_dal_castello.jpg) | non verificato | CC BY-SA 3.0 (come da `rendano.md`) |
