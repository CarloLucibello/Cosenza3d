# Corso Mazzini, tratto centrale e Piazza XI Settembre

Da Via Paul Harris a Via Cesare Marini, con i palazzi dei due lati, il Palazzo degli Uffici e la piazza. Tre ingressi: `corso-centro`, `palazzo-degli-uffici`, `piazza-xi-settembre`. Dati e fonti di dettaglio nella scheda `.cache/mazzini/refs/centro/` (non versionata).

## Cosa c'è
- `src/corso/centro.ts`: 15 isolati EUBUCCO (il Palazzo degli Uffici è a parte) divisi in 28 palazzi, con campate contate sulle foto. Il generatore `palazzo.ts` produce facciate, tetti e collisioni. Sono sostituiti anche l'ID `f712dc43bff7409f-0`, un contorno di 33 m² in mezzo al Corso che nelle foto del 2026 non c'è.
- `src/corso/centro-dettagli.ts`: tre abbaini aperti sul tetto del palazzo rosso e bianco (H&M), la trifora di Palazzo Rizzo, i balconi curvi di cemento sull'angolo giallo di Via Arabia, i balconi a cuneo del blocco bianco, i cartelli blu e rossi (H&M, CEPU, AXA).
- `src/corso/uffici.ts`: il palazzo del 1936 con ala est alta, pilastri a tutta altezza, tre porte di metallo scuro con griglia 2 x 5 e dieci gradini; corte con la torre semicircolare della scala; tetti piani con parapetto.
- `src/corso/undici-settembre.ts`: i 20 alberi OSM (tino ocra, tronco, tre chiome), 10 panche, gli ombrelloni, i tavoli e le fioriere con i cipressini lungo Palazzo Rizzo, due ombrelloni davanti a 5a41 e tre all'angolo sud-ovest, due edicole.
- Non ci sono sculture né pavimentazione (altri agenti).

## Fonti delle foto (tutte del 2015 o dopo)
Commons, CC BY-SA 4.0 salvo dove indicato: Benjamin Smith, `Cosenza - Corso Mazzini - 1, 2, 3`, 8 marzo 2026 ([1](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_1.jpg), [2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_2.jpg), [3](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_3.jpg)). Lupo silano 1914: [Edificio Corso Mazzini](https://commons.wikimedia.org/wiki/File:Edificio_Corso_Mazzini_-_Cosenza.jpg) (13 ottobre 2015), [San Giorgio e il Drago](https://commons.wikimedia.org/wiki/File:San_Giorgio_e_il_Drago_-_Cosenza.jpg) (17 ottobre 2015), [Piazza XI settembre 2022](https://commons.wikimedia.org/wiki/File:Piazza_XI_settembre_2022_Cosenza.jpg), [Piazza XI Settembre 2016](https://commons.wikimedia.org/wiki/File:Piazza_XI_Settembre_2016-_Cosenza.jpg) (neve di gennaio 2016), [Piazza XI Settembre](https://commons.wikimedia.org/wiki/File:Piazza_XI_Settembre_-_Cosenza.jpg) (8 novembre 2024, CC0). GrandeMister2022: [Corso mazzini Cosenza](https://commons.wikimedia.org/wiki/File:Corso_mazzini_Cosenza.jpg) (10 luglio 2026), [Corso mazzini cosenza 1](https://commons.wikimedia.org/wiki/File:Corso_mazzini_cosenza_1.jpg), [Piazza XI Settembre Cosenza](https://commons.wikimedia.org/wiki/File:Piazza_XI_Settembre_Cosenza.jpg) (14 luglio 2026). Pagina 79 di Enzo Le Pera, *Guida alle sculture di Cosenza*, Pellegrini, ottobre 2023 (solo riferimento visivo). Testi: [Calabria Straordinaria](https://calabriastraordinaria.it/luoghi/piazza-xi-settembre-palazzo-degli-uffici-cosenza), Wikipedia "Cosenza" (architettura, Palazzo degli Uffici e Palazzo Rizzo). Ortofoto del 10 ottobre 2025 e OpenStreetMap (ODbL) per contorni, alberi, panche e negozi.

## Misurato e stimato
- **Misurato dalle foto:** numero di piani e campate di palazzo rosso e bianco (4), arancio AXA, rosa 254e, giallo 326c, arancio 4d52 e Palazzo Rizzo; colori della parete al sole; ordine dei palazzi lungo il Corso; il fronte del Palazzo degli Uffici (pilastri, porte, gradini).
- **Dai contorni:** tutte le piante e le larghezze di fronte; la pianta degli Uffici (circa 51 x 62 m, corte di 32 x 20 m, torre semicircolare di raggio 4.5 m).
- **Stimato:** altezze di gronda (Uffici: ala est 23.4 m sopra il piano terra rialzato di 2 m, altre ali 19.5 e 21 m), numero di finestre del Palazzo degli Uffici (11 campate da 4.7 m, quattro file di finestre), disposizione dei balconi del palazzo rosa, tutti i corpi retrostanti, 181d, 7271, b691 e i piani alti di 1f53 (nessuna foto), la posizione delle edicole (aerea, nessuna foto), forma e altezza degli alberi.
- Non esiste una facciata di vetro e acciaio sul Palazzo degli Uffici: la pagina 79 della guida mostra pietra e porte di metallo.

## Conti
Palazzi 75 000 triangoli (50 000 su telefono), Uffici 5 500, piazza 8 700 (4 200). Dieci mesh per luogo al massimo.
