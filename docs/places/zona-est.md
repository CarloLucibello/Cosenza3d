# Zona est: Casali, Serra Sottana e il cimitero

La zona va da X 500 a 1400 m e da Z −1100 a 500 m, circa 1,4 km². Comprende il cimitero, il quartiere di Casali con la stazione e il palasport, il Parco Fratelli Bandiera, via Vallone di Rovito, il viadotto della SS107 e il Crati a monte del centro storico.

[Cimitero](cimitero.md) · [Palasport di Casali](palasport-casali.md) · [Stazione di Casali](stazione-casali.md) · [Settori O1–P4 dell'atlante](../riferimenti/atlante/README.md)

![Prima e dopo, dalle stesse inquadrature](../volo/zona-est.jpg)

## I limiti

Dal Castello e da Piazza Duomo si vedono il colle del cimitero, Casali e il versante di Serra Sottana. Il limite a X 1400 passa subito dopo il parcheggio del cimitero: oltre ci sono boschi, uliveti e case sparse, fino a Cozzo Piscopani. A sud la zona si ferma a Z 500, come il centro storico. Portapiana e le piscine di Casali fanno parte della [striscia sud](https://github.com/CarloLucibello/Cosenza3d/issues/46).

## Come è fatta

| Elemento | Fonte |
|---|---|
| Terreno, altezze, tetti, alberi, ponti | [LiDAR](../rilievo.md) del ministero, voli del 2011 a Casali, del 2014 all'ingresso del cimitero, del 2009 e del 2014 nel resto della zona |
| Sagome degli edifici | EUBUCCO v0.2, con le correzioni descritte sotto |
| Strade, binari, corsi d'acqua, parchi | OpenStreetMap, estratto del 27 dicembre 2026 |
| Edifici cambiati dopo i voli | ortofoto Vantor del 9 ottobre 2025, la stessa dei [settori](../riferimenti/ricerca.md) |

I dati della fascia intermedia arrivavano già a X 750. `scripts/est.py` parte da lì e scrive `est.json`, `est.webp` ed `est.bin`. Il foglio del terreno invece comincia a X 420, così le ortofoto sfumano una nell'altra. Fra X 500 e 750 le case vengono da `collegamento.json`, ma `src/district.ts` le disegna insieme alle altre, con lo stile delle [zone moderne](edifici-ovest.md#palazzi-case-e-capannoni).

```sh
uv run --script scripts/lidar.py
uv run --script scripts/streets.py --acqua
uv run --script scripts/collegamento.py
uv run --script scripts/est.py
uv run --script scripts/ortofoto-telefono.py
uv run --script scripts/marciapiedi.py
```

## Il Crati

Livello dell'acqua, briglie e muri di sponda, prima misurati fino a X 810, ora arrivano a X 1390: `scripts/streets.py` ha trovato quattro briglie in più. Nel gioco i muri proseguono quelli del centro storico fino al bordo della zona. A monte del centro storico i muri stanno a 11–16 m dal centro del fiume: quelli che il rilievo vede oltre 20 m sono il rilevato della ferrovia, e lo script li scarta.

## Edifici

Su 529 sagome il LiDAR misura altezza e tetto di quasi tutte: nel confronto con il rilievo le case generiche hanno scarto mediano zero e medio di 0,4 m. Per le sagome che il rilievo non conferma ha deciso l'ortofoto del 2025. Le correzioni sono in fondo a `scripts/building_overrides.json`.

| Caso | Esempi |
|---|---|
| Orti, boschi e ruderi presi per edifici, esclusi | (994, −908), (809, −883), (1251, 409) e altre quattro |
| Case costruite dopo i voli | (537, −374), (614, 129), (1117, −240), (1368, 449), (1399, 472) |

Le altezze delle cinque case nuove, da 4,5 a 5,5 m, sono stimate. Restano dubbi un capannone a (656, −616), forse più basso, e due ruderi disegnati come edifici interi a (795, −882) e (575, 316).

I tetti a falde sono in coppi più spesso che a ovest: 75% sotto i 9 m, 83% fino a 13 m e 90% fino a 18 m, contati su 145 tetti dell'ortofoto. Il piazzale a (850, 310), che in OpenStreetMap manca, è ricalcato dalla stessa ortofoto.

## Da lontano

Oltre 400 m sul telefono e 2600 m sul computer edifici e luoghi della zona sono sostituiti da blocchi semplici. La soglia per il telefono è più corta di quella della zona nord perché il volo guidato sul centro storico passa a 420 m da qui. Terreno, fiume e alberi hanno le proprie soglie, uguali al resto della città. [Misure](../prova-di-volo.md#zona-est)

## Limiti

- Facciate, colori e piani degli edifici generici sono verosimili, non rilevati.
- Le [foto di Casali e del Vallone di Rovito](../riferimenti/indice.md#casali-e-rovito) mostrano il viadotto, gli accessi al parco e l’Ara dei Fratelli Bandiera. La vecchia veduta di via Casali resta da localizzare. Mancano ancora riprese recenti dei fronti lungo la via e a Serra Sottana.
- Il Parco Fratelli Bandiera ha terreno, alberi e vialetti, ma giochi e monumenti non sono modellati.
- OpenStreetMap non indica marciapiedi. La [regola](../marciapiedi.md#come-si-generano) ne aggiunge circa 300 m, lungo via Casali.
