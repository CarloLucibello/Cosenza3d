# Zona nord: Torre Alta, Tribunale e Vaglio Lise

La zona va da X −2000 a 500 m e da Z −4300 a −2760 m, circa 3,9 km². Comprende il quartiere di Torre Alta, il nord del quartiere del Tribunale, il Parco Nicholas Green, la piscina comunale e la stazione di Vaglio Lise. A nord-ovest, oltre il Campagnano, la mappa entra nel comune di Rende con via Kennedy e il centro commerciale Metropolis.

[Stazione di Vaglio Lise](vaglio-lise.md) · [Piscina, palazzetto e Parco Green](zona-nord-sport.md) · [Chiese](zona-nord-chiese.md) · [Settori I1–N4 dell'atlante](../riferimenti/atlante/README.md)

## Come è fatta

| Elemento | Fonte |
|---|---|
| Terreno, altezze, tetti, alberi | [LiDAR](../rilievo.md) del ministero, voli del 2009 in questa zona |
| Sagome degli edifici | EUBUCCO v0.2, con le correzioni descritte sotto |
| Strade, binari, ponti, corsi d'acqua, parchi | OpenStreetMap, estratto del 27 dicembre 2026 |
| Edifici cambiati dopo il 2009 | ortofoto Vantor del 10 ottobre 2025, la stessa dei [settori](../riferimenti/ricerca.md) |

I dati della fascia intermedia arrivavano già a Z −3120. `scripts/nord.py` parte da lì e scrive `nord.json`, `nord.webp` e `nord.bin`. Il foglio del terreno invece comincia a Z −2560, così le due ortofoto sfumano una nell'altra. Fra Z −3120 e −2760 le case vengono da `collegamento.json`, ma `src/north.ts` le disegna insieme alle altre, con lo stile delle [zone moderne](edifici-ovest.md#palazzi-case-e-capannoni).

```sh
uv run --script scripts/lidar.py
uv run --script scripts/collegamento.py
uv run --script scripts/nord.py
uv run --script scripts/ortofoto-telefono.py
uv run --script scripts/marciapiedi.py
```

## Edifici cambiati dopo il rilievo

Il LiDAR ha più di quindici anni. Per ogni sagoma che il rilievo non conferma, e per i cantieri visibili dall'alto, il confronto con l'ortofoto del 2025 ha deciso che cosa tenere. Le correzioni sono in fondo a `scripts/building_overrides.json`.

| Caso | Esempi |
|---|---|
| Demoliti o mai esistiti, esclusi | gran parte dell'ex complesso industriale a (−1717, −3215), passerelle e parcheggi presi per case |
| Costruiti dopo, con altezza corretta | palazzi di viale Mancini a (−744, −3536) e (−721, −3564), (−434, −3216) |
| Senza sagoma, aggiunti con `add` | due palazzine a (−1697, −3252) e (−1692, −3210), un palazzo a (−1595, −3688), la piastra centrale del Metropolis, un solo tetto piano all'altezza mediana del LiDAR |

Le altezze dei palazzi nuovi sono stimate dalle ombre: su 126 edifici misurati anche dal LiDAR lo stesso metodo sbaglia di 3 m in mediana. I contorni tracciati sull'ortofoto possono essere spostati di circa 5 m. I cantieri fermi alle fondazioni restano vuoti.

## Da lontano

Oltre 900 m sul telefono e 2600 m sul computer l'intera zona è sostituita da blocchi semplici, disegnati in una sola volta. I voli guidati sul centro e sul Corso la vedono sempre così. [Misure](../prova-di-volo.md#zona-nord)

## Limiti

- Facciate, colori e piani degli edifici generici sono verosimili, non rilevati.
- Per la zona non ci sono ancora foto da terra nel catalogo, a parte quelle dei luoghi modellati. Le più utili sarebbero a Torre Alta e in via Kennedy, settori [K3](../riferimenti/atlante/README.md#k3), [J1](../riferimenti/atlante/README.md#j1), [I2](../riferimenti/atlante/README.md#i2), [J2](../riferimenti/atlante/README.md#j2), [L4](../riferimenti/atlante/README.md#l4) e [M4](../riferimenti/atlante/README.md#m4).
- OpenStreetMap non indica marciapiedi in questa zona: quelli del gioco seguono la [regola](../marciapiedi.md#come-si-generano).
- La fascia fra Z −3120 e −2760 non è stata confrontata edificio per edificio con le ortofoto recenti.
- Il gioco usa il livello dell'acqua del terreno per Crati e Campagnano, senza briglie misurate.
- `scripts/heights.mjs` confronta con il LiDAR solo il centro e l'ovest: qui il confronto automatico manca.
