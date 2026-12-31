# Chiese, piazze, vicoli e generatore: il secondo giro

Passi [2, 4, 5 e 8 della #156](README.md) con le foto già in catalogo, senza nuove riprese. Continua [il primo giro](dalla-foto-al-gioco.md). Piazza Loreto e via Misasi conservano le regole precedenti anche nel generatore: servono al confronto fra i metodi.

![Foto, prima e dopo nel centro storico: Rendano, San Francesco di Paola, Duomo, Le Vergini, San Francesco d’Assisi, San Domenico](../volo/secondo-giro/storico.jpg)

![Foto, prima e dopo nella città moderna: piazza dei Bruzi, Municipio, palazzetto, Agenzia delle Entrate, cimitero, mausoleo Greco](../volo/secondo-giro/moderna.jpg)

## Che cosa è cambiato

| Dove | Che cosa | Scheda |
|---|---|---|
| Centro storico | Rendano e piazza XV Marzo, San Francesco di Paola, testata e portali del Duomo, Le Vergini, San Francesco d’Assisi, San Domenico | [Rendano](../places/rendano.md) · [Paola](../places/san-francesco-paola.md) · [Duomo](../places/piazza-duomo.md) · [Assisi](../places/san-francesco-assisi.md) · [San Domenico](../places/san-domenico.md) |
| Città moderna | Piazza dei Bruzi, cimitero e mausoleo Greco, stazione e palasport di Casali, San Giuseppe, Lourdes, Valentini-Majorana, rotatoria di Città 2000, palazzetto e Agenzia delle Entrate | [Bruzi](../places/piazza-dei-bruzi.md) · [Cimitero](../places/cimitero.md) · [Casali](../places/stazione-casali.md) · [Palasport](../places/palasport-casali.md) · [Città 2000](../places/citta2000.md) |
| Strade del centro storico | Ciottoli, cubetti e fasce di pietra al posto dell’asfalto: 2,1 km letti dalle foto, 2,8 km stimati. Lanterne in ferro | [Strade in pietra](../suolo.md#strade-in-pietra) |
| Vie a gradini | Gradini veri, che si salgono a piedi, al posto delle righe dipinte | [Scalinate](../suolo.md#scalinate) |
| Muri senza foto | Campate, balconi e piani terra seguono le frequenze contate sulle foto | [Frequenze](../prospetti.md#campate-balconi-e-piani-terra-contati-sulle-foto) |
| Strumenti | `npm run posa` trova da dove è stata scattata una foto. Il catalogo riconosce raffiche e ritagli dello stesso scatto | [Misurare una posa](README.md#misurare-una-posa) |

## Giudizio alla cieca

Tre agenti hanno giudicato parti costruite da altri: due catture con le lettere sorteggiate e, dove c’è, la foto. Un agente ha votato le coppie con foto, gli altri due le viste senza foto. [Voti e chiavi](../strati/giudizi/secondo-giro-2026-12-31)

| Che cosa | Voti | Nuova | Vecchia | Pari | Media prima → dopo |
|---|---:|---:|---:|---:|---|
| Luoghi rifatti, accanto alla foto | 41 | 39 | 2 | 0 | 3,7 → 7,2 |
| Foto riservate, mai aperte da chi ha costruito | 6 | 6 | 0 | 0 | 3,4 → 7,0 |
| Vicoli e scalinate in punti sorteggiati | 20 | 19 | 0 | 1 | 3,7 → 5,3 |
| Viste fisse a piedi | 56 | 11 | 9 | 36 | 5,6 → 5,6 |
| Viste fisse in volo | 23 | 0 | 0 | 23 | 6,0 → 6,0 |

![Foto riservate, prima e dopo](../volo/secondo-giro/riservate.jpg)

- **I luoghi rifatti migliorano nettamente**, anche nelle foto riservate.
- **Il generatore si avvicina alle foto nei conteggi, non all’occhio.** Su foto escluse dal conto la distanza dei balconi scende da 0,143 a 0,022 e quella dei tipi di campata da 0,174 a 0,059, ma nelle viste fisse nuova e vecchia si equivalgono. I tipi di aperture al piano terra non migliorano (0,299 → 0,302).
- **Il giudizio è cieco solo in parte.** I ciottoli e i portoni scolpiti fanno capire quale sia la versione nuova. Il conto esclude sei coppie che il giudice aveva già visto e una vista costruita da chi la giudicava. I nove controlli con due immagini identiche sono tutti pari.
- **Le pose delle foto riservate sono a occhio.** Le sei foto riguardano solo il centro storico. L’unica della città moderna, la rotatoria, era fra quelle già note al giudice.

Prima del giudizio il sorteggio dei vicoli ha mostrato assi isolate e fianchi sospesi nelle scalinate, corretti. Due punti su dodici, con la camera contro un muro, sono stati tolti prima di votare. Dopo il giudizio sono stati corretti i blocchi in cima alla scala di `piedi-scalinata-2` e l’intonaco troppo arancio del tiburio: queste correzioni non sono state rivotate.

**Viste peggiorate e lasciate così:** `galluppi-alto`, dove il generatore ha dato a un condominio poche finestre e nessun balcone. La foto ha una posa solo stimata e non dice quale edificio correggere. A piedi, entrambi i giudici preferiscono la versione precedente di `piedi-storico-1`, con più negozi, e di altre due viste: `piedi-storico-5` e, per la scala verso i negozi, `piedi-ovest-3`.

## Metri

**Nessun nuovo metro è verificato.** Nel centro storico manca una seconda gronda indipendente. Il fronte del Municipio, 29,41 m, ha larghezza e gronda compatibili con due foto, con scarti di circa 0,3 m, ma le sue quote interne usano le stesse foto.

| Quota | Prima | Dopo |
|---|---:|---:|
| Rendano, parapetto e fascia rispetto alla foto | +1,2–1,4 m | −0,39 e −0,09 m |
| Duomo, testata rispetto al LiDAR, media degli scarti | 1,61 m | 1,28 m |
| Municipio, architrave della loggia | −0,81 m | −0,07 m |

Su Corso Mazzini nessuna posa è uscita affidabile: le sagome vicine sono spostate di 1–2 m.

## Tempi e peso

Dal primo commit alla prova finale sono passate meno di quattro ore, il 31 dicembre 2026, con tre agenti in parallelo. Quattro agenti in più hanno letto le foto per il generatore.

| Scena da telefono | Prima | Dopo | Limite |
|---|---:|---:|---:|
| Triangoli, centro | 831.820 | 836.636 | 900.000 |
| Triangoli, Corso | 857.128 | 856.962 | 900.000 |
| Chiamate, Corso | 240 | 255 | 265 |
| Triangoli, peggiore di 304 pose libere | 789.600 | 803.514 | 900.000 |
| Texture, Corso | — | 146 MB | 160 MB |

Le chiamate sul Corso comprendono la #193, unita prima della prova finale. Il sito passa da 317,7 a 329,9 MB. Portali e pietrame del Duomo sono due texture nuove da 1,5 MB in tutto, caricate solo su computer. Telefoni reali e Safari non sono stati provati.

## Che cosa resta

- **Piazza XV Marzo:** biblioteca e palazzo di fronte al teatro sono ancora generati, la collina è spoglia. Il teatro è stato ridipinto fra il 2023 e il 2026: le tinte seguono la foto più recente.
- **Le Vergini:** in `vergini-catalano` una striscia scura attraversa la vista, come prima.
- **San Francesco d’Assisi:** l’altezza dipende da due soli punti e a destra il terreno scende troppo.
- **Duomo:** due capitelli si ripetono su tutti i portali.
- **Arnone, San Giovanni Battista, Sant’Agostino:** non toccati.
- **Valentini-Majorana:** l’ala est segue solo il LiDAR.
- **Palazzetto:** le conifere sono ancora latifoglie.
- **Stazione di Casali:** nel suolo restano i vecchi binari dell’ortofoto.
- **Scalinate:** larghezza e quote sono stimate dal terreno. Mancano corrimano e pianerottoli.
- **Strade in salita senza foto:** negozi e portoni in cima a un pendio ricevono scale che finiscono nella carreggiata, come in `piedi-storico-4`.
