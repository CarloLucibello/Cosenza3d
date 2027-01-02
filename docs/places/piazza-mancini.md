# Piazza Mancini e viale Trieste

La piazza davanti al centro commerciale, le case all'imbocco di viale Trieste e il capannone sull'isola di fronte vengono dalle foto ricevute il 2 gennaio 2027 (`C3D-1D170BAF`). Il codice è in [`piazza-mancini.place.ts`](../../src/places/piazza-mancini.place.ts), la stazione in [`vecchia-stazione.place.ts`](../../src/places/vecchia-stazione.place.ts), le case in [`sud.ts`](../../src/corso/sud.ts) e [`bruzi.ts`](../../src/corso/bruzi.ts).

Prima le 37 parti del centro commerciale erano case generiche di mattoni rossi, e il fronte verso la piazza era un'ipotesi fatta sull'ortofoto.

## Da dove vengono le misure

| Parte | Misura | Fonte |
|---|---|---|
| Contorno del centro commerciale, terrazza a 236,8 m, corpo alto a 242,2 m | sagome EUBUCCO e LiDAR | i due pozzi circolari e i pannelli solari sono sull'ortofoto AGEA del giugno 2024 |
| 35 pensiline quadrate di circa 5,4 × 5,9 m | posizione e direzione dall'ortofoto | pilastro con quattro bracci, lastra piatta e disco luminoso dalle foto 20, 21 e 23; quote dal LiDAR, alternate a coppie come nelle foto |
| Vetrine, fascia scura e pannelli | passo di circa 2,9 m, stimato | foto 20, 21 e 23 |
| Griglie del parcheggio sotterraneo | contorni dall'ortofoto | foto 20–23 |
| Bancarella dei dolci | (−175,6; −606) | foto 19 e 20: dall'ortofoto si è spostata di circa dieci metri |
| Corpo in mattoni a est delle griglie | sei finestre a passo 3,3 m e coppie di porte strette | foto 24: se ne vedono tre, le altre ripetono il passo |
| Casa bianca a balaustre, 17,7 m su piazza Mancini | tre campate, tre piani da 4,1 m sopra un piano terra di 4,1 m | foto 12–15, gronda dal LiDAR |
| Vecchia stazione, corpo centrale 17 × 12,6 m e due ali | gronda a 10,7 m, ali a 6 m | sagoma e LiDAR; aperture e pensilina dalle foto 16–18. Il lato verso gli autobus ripete quello sulla strada |
| Fabbricato ferroviario basso, 25 × 5 m | gronda a 4,2 m | foto 8, di scorcio |
| Casa gialla a balconi, 40 m | dieci campate, finestre al primo piano e balconi ai tre piani sopra | foto 10, 11, 14 e 15, tutte di scorcio |

La testata nord, con il grande cartello «I 2 fiumi» e il muro di sostegno, viene dalle foto serali 2 e 3 di `C3D-91C30C91`.

**Nessuna foto mostra** il lato est del centro commerciale né le vetrine a nord-ovest: ripetono lo stesso passo, senza insegne. Anche i retri delle case sono ipotesi.

Oltre la piazza c’è la [palazzina crema](../../src/places/mancini/palazzina-crema.ts) di due piani con la pensilina, dalla foto 24. L’aiuola, il portale in ferro all’imbocco della griglia e il cartello dell’isola ecologica vengono dalle foto 16–20; la posizione del portale è stimata entro 5 m.

## Che cosa manca

- Le rampe del parcheggio sono disegnate sul terreno, che non si può forare: la ringhiera c'è, la discesa no.
- Marciapiedi in ghiaia a vista con fasce di cotto, striscia di basalto lungo viale Trieste, aceri nei quadrotti e vasi davanti ai negozi.
- Il palo nero davanti alla piazza viene dall'arredo generato: nelle foto i lampioni sono grigi con testa a cilindro.
