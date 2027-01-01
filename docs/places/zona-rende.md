# Rende: Commenda, Roges e Villaggio Europa

La zona va da X −2400 a 100 m e da Z −6700 a −4300 m, 6 km². Continua la [zona nord](zona-nord.md) nel comune di Rende: Roges, Commenda e Villaggio Europa fra l'A2 e il Crati, con lo svincolo di Cosenza Nord, la SS107, lo Stadio Lorenzon, il Municipio e il PalaPirossigeno. Via Pietro Mascagni è a (−1410, −6070), 630 m a sud del raccordo con [Quattromiglia e Arcavacata](quattromiglia-unical.md).

[Municipio e San Carlo](rende-municipio.md) · [Stadio e palazzetto](rende-sport.md) · [Chiese](rende-chiese.md) · [Settori Q1–V6 dell'atlante](../riferimenti/atlante/README.md)

![Rende dall'alto](../volo/rende.jpg)

## Come è fatta

| Elemento | Fonte |
|---|---|
| Terreno, altezze, tetti, ponti | [LiDAR](../rilievo.md) del ministero, voli del 2009 |
| Sagome degli edifici | EUBUCCO v0.2, con le correzioni descritte sotto |
| Strade, binari, ponti, corsi d'acqua, parchi | OpenStreetMap, estratto del 29 dicembre 2026 |
| Alberi, verde basso, suolo e stalli | ortofoto AGEA del giugno 2024, con gli stessi [strati](../strati/README.md) del resto della città |
| Edifici cambiati dopo il 2009 | ortofoto Vantor del 10 ottobre 2025, la stessa dei [settori](../riferimenti/ricerca.md) |

`scripts/rende.py` scrive `rende.json`, `rende.webp` e `rende.bin`. Il foglio va da X −2700 a 350 m e da Z −7060 a −4060 m, almeno 240 m oltre il limite di volo. Quello della zona nord arriva a Z −4660: dove i due si sovrappongono le case restano in `nord.json`, ma `src/district.ts` disegna con Rende quelle a nord di Z −4300. Lo script toglie anche dagli sfondi delle altre zone gli edifici che ora hanno una casa sul foglio.

Per questa zona la valle di sfondo arriva a Z −10500, cioè 4,5 km più a nord di prima. Il terreno si rifà da solo con `--valle`, il suolo con [`dintorni.py`](../dintorni.md).

```sh
uv run --script scripts/lidar.py
uv run --script scripts/terrain.py --valle
uv run --script scripts/dintorni.py
uv run --script scripts/rende.py
uv run --script scripts/profili.py
uv run --script scripts/marciapiedi.py
uv run --script scripts/alberi.py
uv run --script scripts/suolo-classi.py
uv run --script scripts/suolo-classi.py --piazzali
uv run --script scripts/verde-basso.py
uv run --script scripts/ortofoto-telefono.py rende
```

Alberi e classi del suolo si possono rifare insieme, dopo i marciapiedi. Il verde basso viene per ultimo.

![San Carlo Borromeo, PalaPirossigeno, Sant’Antonio di Padova e San Giovanni Battista nel gioco](../volo/rende-luoghi.jpg)

## Edifici cambiati dopo il rilievo

Il LiDAR ha più di quindici anni, e da allora Rende è cresciuta. Tutti i 36 settori sono stati confrontati uno per uno con la vista del 2025: 115 correzioni in fondo a `scripts/building_overrides.json`.

| Caso | Quante | Esempi |
|---|---:|---|
| Demoliti o mai esistiti, esclusi | 31 | il deposito di via Santa Chiara a (−560, −5380), le casette dove ora c'è il cortile a nord di via Mascagni |
| Sagome che il rilievo non conferma, tenute o corrette | 42 | i tre edifici attorno a (−940, −5640), il parco acquatico Santa Chiara a (−790, −4610) |
| Senza sagoma, aggiunti con `add` | 42 | il complesso fra via Mascagni e il Municipio a (−1410, −6160), le villette a (−2230, −5050) |

Le altezze degli edifici nuovi sono stimate da ombre e piani visibili dall'alto: a nord lo stesso metodo sbagliava di 3 m in mediana. Dei 42 contorni aggiunti 24 vengono da OpenStreetMap e 18 sono tracciati sull'immagine: questi possono essere spostati di qualche metro, perché dall'alto i tetti sembrano scostati dalla base. Restano vuoti i cantieri senza copertura, per esempio il centro sportivo a (−1000, −4400), le giostre e le roulotte del luna park a (−1690, −5750), che erano temporanee. Mancano anche i tre grandi padiglioni bianchi del mercato a nord del PalaPirossigeno, presi per tendoni.

Nel confronto con il rilievo le case generate hanno scarto mediano zero e medio di 0,6 m, il suolo 0,1 m.

## Da lontano

Oltre 900 m sul telefono e 2600 m sul computer edifici e luoghi della zona sono sostituiti da blocchi semplici, come a nord. I voli guidati sul centro e sul Corso la vedono sempre così. [Misure](../prova-di-volo.md#rende)

## Limiti

- Facciate, colori e piani degli edifici generici sono verosimili, non rilevati. Anche i palazzi di via Mascagni seguono la regola generale: nel catalogo non c'è una loro foto da terra.
- Le foto da terra riguardano solo i luoghi modellati. Le più utili sarebbero in via Mascagni e lungo via Kennedy e viale Principe.
- A ovest il limite segue l'A2. Fra Rende e la zona ovest resta una rientranza non esplorabile, X da −2400 a −2000 m e Z da −4300 a −2760 m.
- In via Mascagni gli alberi del filare centrale nascono dall'asfalto: mancano le aiuole.
- Verso ovest si può proseguire fino al Castello Normanno dalla SS107. [Rende centro storico](borghi-ovest.md)
- Il Crati usa il livello dell'acqua del terreno, senza briglie misurate.
