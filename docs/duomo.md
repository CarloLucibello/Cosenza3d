# Duomo di Cosenza

## Impronta e riferimenti

Il [modello](../src/duomo.ts) sostituisce le sagome EUBUCCO `2b4525ede96e4b17-3` (2.168 m², chiesa e corpo a nord-est) e `2b4525ede96e4b17-1` (1.100 m², annesso). Il codice è diviso in `src/duomo/`: `plan.ts` (impronte e asse), `facade.ts`, `church.ts` (navate, transetto, tiburio, abside), `annex.ts`, `square.ts` (gradinate e lastricato), `build.ts` (geometria, materiali e texture).

L'origine è il punto locale (130,4 m, 70,7 m), l'asse della navata ha azimut circa 303° e +u guarda a nord-est. Il fronte segue il lato anteriore della sagoma EUBUCCO, che ruota di 4,1° rispetto all'asse: così facciata e collisioni coincidono. Il poligono OSM della cattedrale è più stretto (18,5 m) e non è usato per le misure.

Foto di riferimento: [frontale](https://commons.wikimedia.org/wiki/File:Facciata_del_Duomo_di_Cosenza.JPG), Duomo_di_Cosenza_01, _03 e _05, la facciata del XIII secolo, il tiburio, e le due vedute dall'alto dal Corso Vittorio Emanuele II e da Cosenza Vecchia. Vedi anche la [scheda del Ministero della Cultura](https://catalogo.beniculturali.it/detail/ArchitecturalOrLandscapeHeritage/1800006714).

## Forma

**Quota.** La soglia (pianerottolo davanti ai portali) è a 251,65 m, come nel LiDAR; tutte le altezze qui sotto sono sopra di essa.

**Facciata.** Larghezza 23,4 m, misurata con la scala di una persona nelle foto frontali. Pietra grigio-rosata a filari, profilo a salienti: navata alta con timpano, ali basse in pendenza, quattro contrafforti con cima inclinata, cornice modanata, due piccoli rosoni e rosone centrale con cornici concentriche, croce sul timpano. I tre portali ogivali hanno quattro ordini di archivolti, fusti agli stipiti, porte lignee a cassettoni e due stemmi sui contrafforti.

**Coperture.** Navata a due falde (colmo a 19,65 m sopra la soglia, gronda a 17,95 m; il frontone della facciata resta a 18,1 e 16,4 m, 1,5 m più basso del tetto dietro, come nel LiDAR) con lesene e finestre ad arco sotto la gronda; navate laterali a una falda più bassa, scure; bracci del transetto e abside a padiglione. Nessuna superficie ondulata: ogni falda è piana. Come per le case intorno, i coppi usano `surface('roof')` con `weather`.

**Tiburio.** Quadrato di 11,8 m di lato sopra la crociera, centrato in (−1,1; 16,4) del riferimento locale, intonaco color pesca, quattro archi per lato con fusti, fregio a mensole, tetto a piramide bassa con sporgenza. Gronda a 25,0 m, colmo a 28,4 m.

**Transetto e coro.** Il braccio sinistro e un tratto di quello destro (fino a u = 9,8) hanno un tetto a due falde con colmo a 20,3 m e gronda a 16,8 m, alto come la navata; la parte destra più a est resta bassa (gronda a 10,4 m). Il coro riprende il colmo della navata (20 m) per 12 m, con una falda bassa a destra.

**Annesso.** Sette case con muri a intonaco (atlante delle finestre dei vicini), tetti a due e quattro falde e camini: sei sulla sagoma -1 e una su quella -3. Due cortili. Quello a nord-est della navata ha muri di macerie bassi e pavimento scuro.

**Piazza.** Gradinata sulla larghezza della facciata: pianerottolo piano di 4,4 m (come nel LiDAR), poi undici gradini da 0,16 × 0,47 m che scendono di 1,76 m e il lastricato che segue il pendio. Il rilievo digitale inclina la piazza verso nord-est, quindi la gradinata è a cuneo: i gradini a sinistra continuano più a lungo e a destra si fondono con il pendio. I gradini sono di pietra scura, con fianchi pieni che scendono sotto il terreno. Oltre i gradini il lastricato chiaro segue il rilievo a +2 cm e sfuma nel terreno ai bordi.

## Collisioni

Diciotto volumi: navata centrale (colmo + croce, 19,85 m sopra la soglia), due navate laterali, i due bracci del transetto (il destro in due pezzi), il tiburio (28,5 m), coro e abside, le sette case e le mura del cortile (con vuoto). Le quote sono quelle dei tetti, a meno del camino. Il margine minimo del volo guidato, misurato con `npm run check:world`, è 7,56 m (a 39,6 s).

## Misure e limiti

Le quote sono quelle del LiDAR a 1 m (colmo della navata, tiburio, transetto, coro, navate laterali, case dell'annesso); la facciata, i portali e le cornici restano misurati sulle foto. Il LiDAR non risolve la croce e il colmo sottile: la quota del colmo è presa a 19,85 m. Scarto dal LiDAR su tutto il gruppo: mediano 0,0 m, medio 1,1 m. L'abside è rettangolare come la sagoma, senza la parte semicircolare. Il rilievo della piazza è quello del modello digitale, più inclinato di quello reale.

Il modello impiega sei mesh (pietra, intonaco liscio, intonaco con finestre, coppi, aperture, lastricato) e 10.267 triangoli. I rosoni laterali hanno un bordo a otto lobi. Due fioriere poggiano sul pianerottolo, sopra la rampa inferiore dai bordi arrotondati. Le texture della pietra e del lastricato sono disegnate su canvas in `src/duomo/build.ts`. I [materiali fotografici](materiali.md) aggiungono coppi, patina e fogliame.

[Vista nel gioco senza etichette](volo/piazza.jpg) · [Dati e attribuzioni](../public/data/README.txt)
