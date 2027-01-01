# Cimitero di Cosenza

Il cimitero di Colle Mussano, sul crinale a est della città. Nel gioco sostituisce 206 parti (161 sagome EUBUCCO) che i dati danno come case: erano disegnate con finestre, persiane e balconi. Ora sono edicole familiari, blocchi di loculi, sale e cappelle, tutte senza scritte né nomi.

## Fonti

- **Volumi e falde**: LiDAR a 1 m, voli del 2014 e, nella parte ovest, anche del 2009 (stesse sagome di `est.json`). Contorno, altezza e falde di ogni parte sono quelli misurati.
- **Colori dei tetti**: letti uno per uno nella vista aerea Esri del 9 ottobre 2025 (pixel luminosi dentro la sagoma, senza le ombre dei cipressi) e ridotti a quattro classi: coppi, bianco, lamiera verde, grigio.
- **Pareti**: nessuna foto le mostra una per una. Le tinte sono scelte in modo deterministico fra quelle viste nelle foto: bianco, crema, grigio, ocra chiaro, pesca, qualche mattone.
- **Ingresso, chiese, mausoleo**: [foto del 3 aprile 2026](../riferimenti/cimitero.json) di Seauton su Wikimedia Commons, con l'aggiunta di una locandina del 2025, di un viale del 2017 e delle foto da lontano del 2022. Il catalogo ne elenca 14 con data, autore, licenza e impronta.
- **Perimetro**: OpenStreetMap, area `landuse=cemetery` (way 243923203). **Chiesa ottagonale**: way 1343811362.
- **Nomi dei reparti**: un cartello fotografato nel 2023 dice «Campi comuni», «Nuovo cimitero», «Gruppo cappelle degli Angeli», «Complesso comunale del Bambin Gesù», «Zona ebraica». Nel modello non ci sono scritte e questi reparti non sono distinti.

## Che cosa c'è

| Parte | Come è fatta | Misurato | Stimato |
|---|---|---|---|
| **Ingresso nuovo** (`cimitero-ingresso.ts`) | Volta di cemento rosa larga 8,7 m con colmo piatto e spigoli smussati, bordo nero, fasce separate da lucernari, sospesa a 4 m da terra; ai lati due portici più bassi con il proprio lucernario; cancelli a losanghe, gradini con corrimano; ali basse con muri crema, lesene rosa, coppie di porte scure strette e cornicioni neri, fioriere rosa con siepi, lampioni a quattro lanterne, vasi con cipressini, un blocco di pietra senza lettere, tavoli dei fiorai | Sagome, quote e falde delle ali, altezza della volta (8,2 m), portici, cancelli e fioriere sulla [posa](../verifica-fronti/isolati/cimitero-ingresso.json) della foto del 2026 (3,9 px, ±1,3 m) | Forme viste solo nella veduta frontale del 2025, la cui posa non è utilizzabile; numero delle porte; lampioni e vasi fuori dalla foto, tavoli dei fiorai (macchie chiare sulla vista aerea) |
| **Chiesa ottagonale** | Ottagono con apotema 7,1 m, muro di 5,7 m, tetto a padiglione di coppi che sale a 9,7 m, croce, porta sul lato sud-est con due gradini | Profilo del tetto dal LiDAR, centro e raggio | Posizione della porta, colore dell'intonaco, croce; i volumi bassi a est e a nord non ci sono |
| **Cappella con cupola** | Tamburo ottagonale di 11 m e cupola di lamiera chiara con asta, alta 16,6 m sul suolo | Quota della cima e raggio | Altezza del tamburo e forma della cupola |
| **Mausoleo Greco** (`cimitero-greco.ts`) | Cappella neogotica di stucco crema, portale a sesto acuto con cancello nero, rosone, cornici ad archetti, due cipressi ai lati | Posizione, orientamento (facciata verso est-nord-est, azimut 67°) e cornice a 10,6 m dal LiDAR | Fianchi e retro; particolari della facciata da una foto di cui manca la posa |
| **Edicole** (102 parti) | Porta nera con cornice chiara su un lato libero, gradino, croce di ferro su alcuni frontoni | Contorno, falde, altezze | Porte e croci (posizione e scelta), tinte delle pareti |
| **Colombari** (33) | Facciate con la griglia dei loculi (una texture di 6 per 8 lastre ogni 4,8 m), cornicione colorato | Contorno, falde, altezze | Quali fianchi hanno i loculi |
| **Edifici grandi** (71) | Pareti lisce, cornicione, porta e una fascia di loculi per ogni piano sui lati liberi, come nelle foto del 2017 e del 2026 | Contorno, falde, altezze | Quali lati hanno i loculi; fra questi possono esserci sale e locali di servizio |
| **Edificio a terrazze** (912, −264) | Due ali rivestite di pietra chiara, tre gradoni verso sud con finestre alte incorniciate di scuro, atrio di metallo e vetro in mezzo. È la parte del cimitero che si vede dal Castello | Nulla: è posteriore al rilievo | Pianta dalla vista aerea del 2025, piani e finestre dalle foto del 2022, altezza dei gradoni (4,3 m) |
| **Emiciclo di cappelle** (1200, −470) | Parti dei dati con tetti in coppi misurati, aiuola circolare con cordolo | Contorno e falde | Centro e raggio dell'aiuola, porte |
| **Muro di cinta** | Muro di 2,3 m lungo il perimetro, spezzato dove ci sono edifici, piazzale d'ingresso e varchi | Altezza 1,4–3,2 m in 14 punti dove il LiDAR vede un muro | Altezza altrove, tracciato (segue OpenStreetMap), varchi: piazzale, angolo nord-ovest e angolo sud-est |
| **Campo comune** (1277, −574) | File di dossi di terra con pochi segni bianchi | Contorno e orientamento dalla vista aerea | Altezza dei dossi, numero dei segni |
| **Loculi a gradoni** (880, −320) | Quattro blocchi lungo le curve di livello, con fronte bianco sul lato basso e tetto grigio che segue il pendio, più un blocco curvo con tetto verde-grigio lungo il bordo sud-ovest | Posizione dei fronti e della curva dalla vista aerea | Tutto il resto: altezze (2,3 e 3,5 m), profondità (8 e 6,4 m), numero e lunghezza: non sono nel LiDAR del 2014 |

I cipressi sono quelli dei dati comuni (LiDAR): il modello aggiunge i cipressini in vaso all'ingresso e i due del mausoleo Greco.

## Costo

Circa 12.400 triangoli sul computer e 7.700 sul telefono. Dopo l'unione dei modelli del distretto restano 4 chiamate di disegno per tutto il cimitero.

## Limiti e dubbi

- Le sagome del 2014 non comprendono le strutture più recenti. Quelle visibili sulla vista aerea del 2025 e assenti dai dati (i loculi a gradoni, le campate curve a sud-ovest, l'anfiteatro intorno a (890, −300),) sono rese solo in parte.
- Alcune sagome del LiDAR sono probabilmente chiome di cipressi: lunghe lastre di 3 m di larghezza e più di 15 m di altezza. Restano come volumi, ma non sono verificate.
- I viali non sono disegnati: sotto i cipressi non si leggono sulla vista aerea e il suolo ha già l'ortofoto. Il viale principale è quello che il collaudo a piedi trova più largo (4 m liberi in ogni punto, a parte il varco del portico, largo circa 3 m): dal portico verso ovest a nord dell'edificio di tre piani a (1220, −497), poi in diagonale a sud-ovest fra i blocchi di loculi.
- L'ingresso monumentale sulla vecchia SS 107 e la sua cappella comunale (foto del 2026) non sono modellati: la ricerca non ha trovato la loro posizione.
- Il lato della porta della chiesa (sud-est, dove la vista aerea mostra un annesso chiaro) è un'ipotesi.
- Per camminare: dal piazzale si entra fra i pilastri del portico (i bracci laterali sono chiusi) e si arriva al piazzale interno e alla chiesa. Lungo il viale principale il collaudo non trova ostacoli e le pendenze restano sotto la soglia del camminatore.

[Edifici](../edifici.md) · [Catalogo fotografico](../riferimenti/cimitero.json)
