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
| Fronte | 89,8 m; ala anteriore profonda 14,6 m, blocco anteriore 29 m | misurata (OSM) |
| Rettangolo d'ingombro | 89,8 × 54,6 m, cortile aperto a nord-ovest, secondo cortile dietro il portale | misurata (OSM) |
| Posizione di pilastri, finestre, portale | lette sulla foto dal Castello, scala 0,0846 m/px (1.062 px = 89,8 m) | stimata, ±0,3 m |
| Quota di riferimento | 261,2 m (il suolo davanti sale da 259,5 a 261,4 m) | dal LiDAR: gronda dell'ala anteriore e attico |
| Zoccolo, cornici marcapiano, cornicione | 2,7 / 7,1 e 12,6 / 17,9 m | stimate da foto, ±1 m |
| Finestre | tre file da 12 sul fronte, più 2 per fila sulla torre ai piani alti; al piano terra mancano quelle del portale e della torre | numero e posizione da foto |
| Colmo dell'ala anteriore, dell'attico, del blocco a sud-est | 19,7 / 22,4 / 19,8 m | dal LiDAR, ±0,5 m |
| Ali posteriori (gronde 15,4–19,5 m) | altezza e forma dei tetti | stimate, ±2 m |
| Torre | sporge 3 m, larga 11,2 m, frontone con orologio a 23,8 m | sporgenza stimata (EUBUCCO suggerisce 4,5 m) |

Camera ricostruita per il confronto con la foto dal Castello: (−61; 372; 347), rotta 34,3°, campo verticale 5,85°. Con questa camera pilastri, finestre e torre si sovrappongono alla foto; le altezze dei tetti dietro il fronte no (vedi i limiti).

## Sagome

`replace` contiene `45d2860920194665-0` (12 parti). La sagoma EUBUCCO è spostata di 2–6 m verso nord-est rispetto a OSM e ha il cortile più stretto: il modello segue OSM (3.506 m² contro 3.033). Restano scoperti 540 m² della sagoma sostituita (cortile e testata nord-ovest), nessuna sovrapposizione con le case vicine.

## Limiti

- Il LiDAR concorda con il fronte lungo e con l'attico (scarto mediano 0,0 m) ma non con le ali posteriori e con il blocco a sud-est: nel rilievo stanno da 3 a 6 m più vicine al fronte (verso la strada) di come le disegna la sagoma OSM, e il loro scarto medio resta di 4–7 m, 12–19 m al 90° percentile. Le posizioni sono nel rapporto di lavoro; per correggerle bisogna ridisegnare la pianta posteriore dal rilievo.
- Retro e cortili hanno pochi riferimenti: le ali posteriori sono rettangoli con tetti a falde e finestre convenzionali; manca la loggia del cortile.
- Mancano locandine, bandiere, targhe, la scala a destra della torre, il muro di sostegno e il parcheggio davanti.
- Orologio con lancette fisse; la campana è solo un'asta.
- Il torrino dietro il fronte (a circa 40–46 m dall'angolo nord-ovest) e i tetti dietro il padiglione e la torre sono dedotti da una sola foto.
- La sagoma OSM è l'unica fonte della pianta: non verificata sul posto.
- Provato nel gioco (build di produzione, Chrome senza interfaccia su Linux): modulo caricato, sagome sostituite, `npm run check:world` e `npm run check:flight` (desktop e tocco emulato) superati. Nessuna prova su telefono.

Anteprime in `docs/places/palazzo-arnone/`: `obliqua.jpg`, `alto.jpg`, `retro.jpg`, `castello.jpg` (resa con la camera ricostruita).
