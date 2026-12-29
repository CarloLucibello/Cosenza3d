# Stazione di Vaglio Lise

La stazione ferroviaria di Cosenza, progettata dal 1971 da Sara Rossi e Cesare Tropea con lo Studio Nervi e Mario Desideri, secondo la [scheda dell'Atlante dell'architettura contemporanea](https://atlantearchitetturacontemporanea.cultura.gov.it/it/stazione-vagliolise/). Il modello è in [`vaglio-lise.place.ts`](../../src/places/nord/vaglio-lise.place.ts) e nei file `vaglio-lise-*.ts` accanto. L'[indice fotografico](../riferimenti/indice.md#vaglio-lise) raccoglie le immagini, che non sono usate come texture.

| Parte | Fonte dell'aspetto |
|---|---|
| Piazzale superiore a quota 201,5 m, rampa di accesso, rampa elicoidale e rampa a mezzaluna | Pianta dalla vista aerea, quote dal [LiDAR del 2009](../rilievo.md), guardrail e ringhiere rosse dalle foto |
| Torri degli uffici, moduli quadrati, atrio, portico e cappella | Pianta e altezze dal LiDAR e dalla vista aerea; pilotis, cornici, finestre, parapetti verdi, cilindri delle scale e insegna dalle foto |
| Sette pensiline e banchine | Ingombri dalle coperture di OpenStreetMap, pilastri a calice, fasce, soffitti e arcate reticolari dalle foto. L’ortofoto AGEA del giugno 2024 aiuta a contare le campate fra le arcate. |
| Binari, respingenti, treni e carri merci | Posizioni da OpenStreetMap con la correzione descritta sotto per i primi due binari RFI. Livree semplificate dalle foto. |
| Officina a est e capannone merci | Ingombri dal LiDAR e dalla vista aerea; facciate dell'officina da una foto |
| Torre dell'acqua dello scalo | Posizione, larghezza e altezza (27 m) dal LiDAR e dalla vista aerea |

## Fra le prime due pensiline

Nella [foto di Simon Legner del 23 giugno 2022](https://commons.wikimedia.org/wiki/File:Stazione_di_Cosenza_(IMG_20220623_071911).jpg) il fronte verde è a destra, dietro i pilastri. Si guarda verso sud. Le lastre coprono lo spazio fra le due pensiline e dagli archi sopra il passaggio non scendono fili. Dalla parte opposta la [foto di Emanu37429 del 23 luglio 2019](https://commons.wikimedia.org/wiki/File:Stazione_cosenza_binario1_2.jpg) mostra la guida tattile, il parapetto e i treni oltre il parapetto. Nel [catalogo](../riferimenti/vaglio-lise.json), `vl-pilastro` mostra il lato fra i binari 2 e 3. I respingenti di `vl-tronchini` appartengono invece alle Ferrovie della Calabria, sul lato opposto dell’atrio.

Nell’estratto OpenStreetMap le vie [121162955](https://www.openstreetmap.org/way/121162955) e [121162972](https://www.openstreetmap.org/way/121162972) proseguono sotto il passaggio visibile nelle due foto e nell’ortofoto. Nella [pianta del modello](../../src/places/nord/vaglio-lise-binari.ts) i binari 1 e 2 terminano vicino all’arcata che precede la zona pavimentata. Il binario 3 e i successivi restano passanti. La modifica riguarda solo il modello.

L’[asse locale](../../src/places/nord/vaglio-lise-comune.ts) parte da (0, −3250) m. La coordinata `u` cresce verso nord-nord-ovest a 347°, `v` verso il Crati. I primi due binari, con scartamento di 1,435 m, hanno gli assi a `v` 108 e 112,4 m. La stima del limite del pavimento è a `u` −44 m, con il parapetto a −44,25 m e i respingenti a −43 m. Serve un rilievo per precisare queste distanze.

## Che cosa è stimato

- Le sezioni dei pilastri, il passo di 10 m, la quota delle banchine (201,3 m) e il profilo delle arcate.
- Le lastre quadrate da 1 m, la fascia gialla da 38 cm a 54 cm dal bordo e la guida da 30 cm sul passaggio. Lo shader disegna i giunti e le scanalature. Il colore del calcestruzzo e l’alone alla base dei pilastri sono stime visive.
- Il passo delle finestre, gli interni visibili attraverso le porte aperte, le colonne dell'atrio e il disegno dei lacunari.
- Il piano basso sotto il piazzale, con le aperture scure, e i pilastri delle rampe.
- Le auto in sosta, i lampioni e la posizione dei treni fermi.
- La facciata del capannone merci e la forma della torre dell'acqua (fusto e serbatoio), di cui non ci sono foto.

## Da verificare sul posto

Il fronte verso i binari e il retro delle torri, il piano basso e gli accessi, il sottopasso (non modellato), la numerazione dei binari, le scale interne e i cartelli attuali.

## Limiti nel gioco

Si cammina sulla rampa di accesso, sul piazzale, nell'atrio, sulle banchine e sotto le pensiline. Da due porte dell’atrio si raggiunge la seconda pensilina passando dietro i respingenti dei binari 1 e 2, con un dislivello di 20 cm all’uscita dall’atrio. Per raggiungere la terza pensilina nel gioco si attraversano ancora i binari. Le rampe verso il piano basso non si percorrono. Il drone non passa sotto le solette, perché per il volo ogni ostacolo sospeso è pieno fino a terra.

[Verifica a piedi e viste di confronto](pista-banchine.md) · [Zona nord](zona-nord.md)
