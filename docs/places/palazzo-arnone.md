# Palazzo Arnone, Galleria Nazionale di Cosenza (`palazzo-arnone`)

Sorgente: `src/places/palazzo-arnone/` (ingresso `src/places/palazzo-arnone.place.ts`, modello in `model.ts`). 7 mesh, circa 2.900 triangoli.

## Fonti

Le foto sono solo riferimenti visivi (copie in `.cache`, non versionate). Pagine: `https://commons.wikimedia.org/wiki/File:<nome>`.

| File su Wikimedia Commons | Autore | Licenza | Uso |
|---|---|---|---|
| `Cosenza - View from the castle - 2.jpg` | Benjamin Smith | CC BY-SA 4.0 | fronte, pilastri, finestre, tetti, torre; camera ricostruita |
| `Palazzo Arnone Cosenza.jpg` | Lupo silano 1914 | CC BY-SA 4.0 | portale, cornici delle finestre, colori |
| `Torre dell'orologio Palazzo Arnone - panoramio.jpg` | Salvatore Migliari | CC BY 3.0 | torre, frontone con orologio, archi in laterizio |
| `Cosenza Palazzo Arnoni. Pinacoteca Nazionale. - panoramio.jpg` | Salvatore Migliari | CC BY 3.0 | corpi e tetti sul retro |
| `Veduta Galleria Nazionale di Cosenza.jpg` | Lupo silano 1914 | CC BY-SA 4.0 | torre e padiglione centrale |
| `Cosenza Vecchia - panoramio.jpg` | non verificato | non verificata | tetti dietro il fronte |

Pianta: OpenStreetMap, way 305856774 (ODbL), con le sagome EUBUCCO v0.2 per il confronto. Quote: TINITALY (CC BY 4.0).

## Orientamento

Il fronte lungo guarda a sud-ovest, verso la strada e la città vecchia; la torre dell'orologio è sull'estremità sud-est, il cortile resta aperto a nord-ovest. La pianta OSM è un poligono ortogonale nel riferimento del modello (azimut 128° lungo il fronte), quindi misure e quote sono tutte in quel riferimento.

## Misure

| Grandezza | Valore | Origine |
|---|---|---|
| Fronte | 85,2 m (la torre sta fra 73,4 e 85,2 m nel LiDAR; OSM dava 89,8); ala anteriore profonda 14,6 m, blocco anteriore 24 m | OSM e LiDAR |
| Ingombro | fronte, attico e blocco anteriore disegnati sulla pianta OSM; ali posteriori e cortili dalle dodici parti della sagoma EUBUCCO misurate sul LiDAR (parti 3, 4, 11–14, 19–24 di `45d2860920194665-0`) | LiDAR |
| Posizione di pilastri, finestre, portale | lette sulla foto dal Castello, scala 0,0846 m/px (1.062 px = 89,8 m) | stimata, ±0,3 m |
| Quota di riferimento | 261,2 m (il suolo davanti sale da 259,5 a 261,4 m) | dal LiDAR: gronda dell'ala anteriore e attico |
| Zoccolo, cornici marcapiano, cornicione | 2,7 / 7,1 e 12,6 / 17,9 m | stimate da foto, ±1 m |
| Finestre | tre file da 12 sul fronte, più 2 per fila sulla torre ai piani alti; al piano terra mancano quelle del portale e della torre | numero e posizione da foto |
| Colmo dell'ala anteriore, dell'attico, del blocco a sud-est | 19,7 / 22,4 / 19,8 m | dal LiDAR, ±0,5 m |
| Ali posteriori | piani dei tetti e gronde | LiDAR (`src/places/palazzo-arnone/rear.ts`), scarto mediano 0,0 m, medio 1,0–1,5 m |
| Torre | sporge 3 m, larga 11,2 m, frontone con orologio a 23,8 m | sporgenza stimata (EUBUCCO suggerisce 4,5 m) |

Camera ricostruita per il confronto con la foto dal Castello: (−61; 372; 347), rotta 34,3°, campo verticale 5,85°. Con questa camera pilastri, finestre e torre si sovrappongono alla foto; le altezze dei tetti dietro il fronte no (vedi i limiti).

## Sagome

`replace` contiene `45d2860920194665-0` (24 parti). Il fronte segue OSM; le ali posteriori e i due cortili seguono le parti della sagoma EUBUCCO, che nel LiDAR stanno da 3 a 6 m più vicine alla strada di come le disegna OSM. Nessuna sovrapposizione con le case vicine.

## Limiti

- Scarto dal LiDAR su tutto il palazzo: mediano 0,0 m, medio 1,4 m (fronte 0,9, attico 0,9, torre 1,8, blocco a sud-est 2,0, ali posteriori 0,8–1,5 m).
- Retro e cortili: finestre convenzionali sulle ali posteriori, nessuna foto; manca la loggia del cortile.
- Mancano locandine, bandiere, targhe, la scala a destra della torre, il muro di sostegno e il parcheggio davanti.
- Orologio con lancette fisse; la campana è solo un'asta.
- Il torrino dietro il fronte (a circa 40–46 m dall'angolo nord-ovest) e i tetti dietro il padiglione e la torre sono dedotti da una sola foto.
- La sagoma OSM è l'unica fonte della pianta: non verificata sul posto.
- Provato nel gioco (build di produzione, Chrome senza interfaccia su Linux): modulo caricato, sagome sostituite, `npm run check:world` e `npm run check:flight` (desktop e tocco emulato) superati. Nessuna prova su telefono.

Anteprime in `docs/places/palazzo-arnone/`: `obliqua.jpg`, `alto.jpg`, `retro.jpg`, `castello.jpg` (resa con la camera ricostruita).
