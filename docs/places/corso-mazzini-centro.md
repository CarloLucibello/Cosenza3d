# Corso Mazzini, tratto centrale e Piazza XI Settembre

Da Via Paul Harris a Via Cesare Marini, con i palazzi dei due lati, il Palazzo degli Uffici e la piazza. Tre ingressi: `corso-centro`, `palazzo-degli-uffici`, `piazza-xi-settembre`.

## Cosa c'è
- `src/corso/centro.ts`: 15 isolati EUBUCCO (il Palazzo degli Uffici è a parte) divisi in 51 palazzi, con campate contate sulle foto. Il generatore `palazzo.ts` produce facciate, tetti e collisioni. Il contorno `f712dc43bff7409f-0`, 33 m² in mezzo al Corso, è escluso dai dati perché nelle foto del 2026 non c'è.
- `src/corso/centro-dettagli.ts`: tre abbaini aperti sul tetto del palazzo rosso e bianco (H&M), le luci ad arco di Palazzo Rizzo, i balconi curvi di cemento sull'angolo giallo di Via Arabia, i balconi a cuneo del blocco bianco, i cartelli blu e rossi (H&M, CEPU) e la fascia blu di assicurazioni, con un nome di fantasia.
- `src/corso/uffici.ts`: il palazzo del 1936 con l'ala sul Corso più bassa (tetto a 254,4 m contro 258,5 m delle altre tre, dal LiDAR), pilastri a tutta altezza, tre porte di metallo scuro con griglia 2 x 5 e dieci gradini; corte con la torre semicircolare della scala; tetti piani con parapetto.
- `src/corso/undici-settembre.ts`: i 20 alberi OSM in tini ocra, con la vegetazione del gioco, 10 panche, gli ombrelloni, i tavoli e le fioriere con i cipressini lungo Palazzo Rizzo, due ombrelloni davanti a 5a41 e tre all'angolo sud-ovest, due edicole.
- Sculture e pavimentazione sono nella [scheda del MAB](mab.md).

## Palazzo Rizzo e i fronti rivisti il 29 dicembre 2026

Sulla foto di Piazza XI Settembre del 21 ottobre 2022, raddrizzata sul fronte (lo spigolo in fondo cade a 20 cm da quello della sagoma), Palazzo Rizzo ha una fascia marcapiano a 6,5 m, un primo tratto di 11,4 m più avanzato e cinque aperture ad arco a 15,1, 21,6, 27,8, 32,7 e 37,4 m dallo spigolo nord: singole, triple o doppie, con imbotti di pietra, persiane scure e parapetti pieni. Con le foto dell’8 marzo 2026 sono stati rivisti anche il palazzo rosso (H&M), l’arancio con la fascia blu, il beige con lesene rosa, il giallo con cantonale a bugne, l’arancio con logge (Tosti), la casa rosa chiara con gli archi (Kasanova) e l’ocra con le balaustre. Vetrine, insegne e tende sono di fantasia, tranne i cartelli già citati.

## L’uscita nord di Piazza XI Settembre (30 dicembre 2026)

La foto diurna `xi-settembre-alberi` ([23 aprile 2024](../riferimenti/indice.md)) mostra i due angoli. La posa viene da quattro spigoli e tre gronde del LiDAR.

- **A ovest, 1f53.** È una casa terracotta di tre piani (letta `#e67c4b` sulla piazza e `#d68a6d` sul Corso) sopra un piano terra di pietra chiara a fasce, con aperture rettangolari e un solo portone ad arco sulla piazza. Segue una casa gialla stretta, di cinque piani con il terra, con due colonne di balconi a parapetto pieno. Prima erano un solo palazzo beige con gli archi.
- **A est, 181d.** Palazzina salmone (`#bd9170`–`#cd9874`) con due nastri di finestre. Lo spigolo di metallo grigio che si vede in foto manca nel modello.
- **A est, 7271.** Nella foto non si vede. Cinque campate, due file di balconi e il terzo piano arretrato vengono da `corso-luigino`, senza data, e le due altezze dal LiDAR. La tinta salmone-arancio è stimata, della stessa famiglia della palazzina accanto: indicata dalla verifica.

Il **palazzo giallo con cantonale a bugne** (eb5f) aveva un piano di troppo. Ora ha tre piani sopra i negozi, gronda a 14 m da terra e colmo a 16, come nel LiDAR (gronda a quota 243,6–244,3, colmo 246,0). Dietro, attorno alla corte, il rilievo dà due ali con la gronda a 17–18 m, un corpo a 21 m e uno a 18: prima avevano la stessa altezza del fronte. Dalla strada sporgono sopra il tetto. Le loro finestre e le tinte sono stimate.

## Fonti delle foto (tutte del 2015 o dopo)
Commons, CC BY-SA 4.0 salvo dove indicato: Benjamin Smith, `Cosenza - Corso Mazzini - 1, 2, 3`, 8 marzo 2026 ([1](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_1.jpg), [2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_2.jpg), [3](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_3.jpg)). Lupo silano 1914: [Edificio Corso Mazzini](https://commons.wikimedia.org/wiki/File:Edificio_Corso_Mazzini_-_Cosenza.jpg) (13 ottobre 2015), [San Giorgio e il Drago](https://commons.wikimedia.org/wiki/File:San_Giorgio_e_il_Drago_-_Cosenza.jpg) (17 ottobre 2015), [Piazza XI settembre 2022](https://commons.wikimedia.org/wiki/File:Piazza_XI_settembre_2022_Cosenza.jpg), [Piazza XI Settembre 2016](https://commons.wikimedia.org/wiki/File:Piazza_XI_Settembre_2016-_Cosenza.jpg) (neve di gennaio 2016), [Piazza XI Settembre](https://commons.wikimedia.org/wiki/File:Piazza_XI_Settembre_-_Cosenza.jpg) (8 novembre 2024, CC0). GrandeMister2022: [Corso mazzini Cosenza](https://commons.wikimedia.org/wiki/File:Corso_mazzini_Cosenza.jpg) (10 luglio 2026), [Corso mazzini cosenza 1](https://commons.wikimedia.org/wiki/File:Corso_mazzini_cosenza_1.jpg), [Piazza XI Settembre Cosenza](https://commons.wikimedia.org/wiki/File:Piazza_XI_Settembre_Cosenza.jpg) (14 luglio 2026). Pagina 79 di Enzo Le Pera, *Guida alle sculture di Cosenza*, Pellegrini, ottobre 2023 (solo riferimento visivo). Testi: [Calabria Straordinaria](https://calabriastraordinaria.it/luoghi/piazza-xi-settembre-palazzo-degli-uffici-cosenza), Wikipedia "Cosenza" (architettura, Palazzo degli Uffici e Palazzo Rizzo). Ortofoto del 10 ottobre 2025 e OpenStreetMap (ODbL) per contorni, alberi, panche e negozi.

## Misurato e stimato
- **LiDAR 2009-2014:** gronda e tetto di ogni palazzo, le quattro ali degli Uffici (piano terra a 2 m sul Corso, ali N, O e S a 22,3 m, ala E a 18,2 m) e i corpi interni divisi lungo il rilievo. Scarti del gioco: centro +0,10 m e 1,74 m, Uffici 0,00 e 1,35.
- **Misurato dalle foto:** numero di piani e campate di palazzo rosso e bianco (4), arancio AXA, rosa 254e, giallo 326c, arancio 4d52 e Palazzo Rizzo; colori della parete al sole; ordine dei palazzi lungo il Corso; il fronte del Palazzo degli Uffici (pilastri, porte, gradini).
- **Dai contorni:** tutte le piante e le larghezze di fronte; la pianta degli Uffici (circa 51 x 62 m, corte di 32 x 20 m, torre semicircolare di raggio 4.5 m).
- **Stimato:** numero di finestre del Palazzo degli Uffici (11 campate da 4.7 m, quattro file di finestre), disposizione dei balconi del palazzo rosa, tutti i corpi retrostanti, b691 (nessuna foto), il fronte sul Corso di 181d, che in foto è di taglio, la tinta e i negozi di 7271, i piani alti di 1f53 sulla piazza, dietro gli alberi, la posizione delle edicole (aerea, nessuna foto), forma e altezza degli alberi.
- Non esiste una facciata di vetro e acciaio sul Palazzo degli Uffici: la pagina 79 della guida mostra pietra e porte di metallo.
