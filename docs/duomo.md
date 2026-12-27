# Duomo di Cosenza

## Impronta e riferimenti

Il [modello](../src/duomo.ts) sostituisce le sagome EUBUCCO `2b4525ede96e4b17-3` (2.168 m², chiesa e corpo a nord-est) e `2b4525ede96e4b17-1` (1.100 m², annesso). Il codice è diviso in `src/duomo/`: `plan.ts` (impronte e asse), `facade.ts`, `church.ts` (navate, transetto, tiburio, abside), `annex.ts`, `square.ts` (gradinate e lastricato), `build.ts` (geometria, materiali e texture).

L'origine è il punto locale (130,4 m, 70,7 m), l'asse della navata ha azimut circa 303° e +u guarda a nord-est. Il fronte segue il lato anteriore della sagoma EUBUCCO, che ruota di 4,1° rispetto all'asse: così facciata e collisioni coincidono. Il poligono OSM della cattedrale è più stretto (18,5 m) e non è usato per le misure.

Foto di riferimento: [frontale](https://commons.wikimedia.org/wiki/File:Facciata_del_Duomo_di_Cosenza.JPG), Duomo_di_Cosenza_01, _03 e _05, la facciata del XIII secolo, il tiburio, e le due vedute dall'alto dal Corso Vittorio Emanuele II e da Cosenza Vecchia. Vedi anche la [scheda del Ministero della Cultura](https://catalogo.beniculturali.it/detail/ArchitecturalOrLandscapeHeritage/1800006714).

La superficie della facciata è calcarenite a cromaticità variabile dal biancastro al rossastro; lo studio diagnostico rileva anche erosione, depositi e tracce discontinue di scialbatura a calce. Perciò il modello usa conci chiari con variazione moderata e patina irregolare. Il modello non proietta le fotografie intere: hanno ombre e prospettiva. Un piccolo campione di conci sul lato destro del timpano usa invece un ritaglio rettificato della foto frontale di Benjamin Smith; la foto è quasi in asse, la zona scelta è illuminata in modo uniforme e la scala è ricavata dalla larghezza nota di 10,7 m della navata. Il campione copre circa 1,6 × 1,55 m e sfuma sul bordo per raccordarsi alla pietra procedurale, che resta sulle altre superfici. Il crop non rimuove del tutto l'illuminazione fotografica e non fornisce una misura colorimetrica calibrata. [Donato et al., *Decay Assessment of Stone-Built Cultural Heritage: The Case Study of the Cosenza Cathedral Façade*, Remote Sensing 13 (2021), 3925, CC BY 4.0](https://doi.org/10.3390/rs13193925).

## Forma

**Quota.** La soglia (pianerottolo davanti ai portali) è a 251,65 m, come nel LiDAR; tutte le altezze qui sotto sono sopra di essa.

**Facciata.** Larghezza 23,4 m, misurata con la scala di una persona nelle foto frontali. Pietra grigio-rosata a filari, profilo a salienti: navata alta con timpano, ali basse in pendenza, quattro contrafforti con cima inclinata, cornice modanata, due piccoli rosoni e rosone centrale con cornici concentriche, croce sul timpano. I tre portali ogivali hanno quattro ordini di archivolti, fusti agli stipiti, porte lignee a cassettoni e due stemmi sui contrafforti.

**Coperture.** Navata a due falde (colmo a 19,65 m sopra la soglia, gronda a 17,95 m; il frontone della facciata resta a 18,1 e 16,4 m, 1,5 m più basso del tetto dietro, come nel LiDAR) con lesene e finestre ad arco sotto la gronda; navate laterali a una falda più bassa, scure; bracci del transetto e abside a padiglione. Nessuna superficie ondulata: ogni falda è piana. Come per le case intorno, i coppi usano `surface('roof')` con `weather`.

**Tiburio.** Quadrato di 11,8 m di lato sopra la crociera, centrato in (−1,1; 16,4) del riferimento locale, intonaco color pesca, quattro archi per lato con fusti, fregio a mensole, tetto a piramide bassa con sporgenza. Gronda a 25,0 m, colmo a 28,4 m.

**Transetto e coro.** Il braccio sinistro e un tratto di quello destro (fino a u = 9,8) hanno un tetto a due falde con colmo a 20,3 m e gronda a 16,8 m, alto come la navata; la parte destra più a est resta bassa (gronda a 10,4 m). Il coro riprende il colmo della navata (20 m) per 12 m, con una falda bassa a destra.

**Annesso.** Sette case con muri a intonaco (atlante delle finestre dei vicini), tetti a due e quattro falde e camini: sei sulla sagoma -1 e una su quella -3. Due cortili. Quello a nord-est della navata ha muri di macerie bassi e pavimento scuro.

**Piazza.** Davanti ai tre portali il pianerottolo è piano e profondo 4,4 m. Le foto mostrano due rampe distinte: quella superiore, larga quanto la facciata, ha otto alzate quasi orizzontali; segue un ripiano, poi la rampa inferiore, più larga e con fianchi arrotondati, ha sei alzate più basse. Il DTM LiDAR a 1 m misura sull'asse 251,46 m a 4,4 m, 250,46 m a 7,8 m, circa 249,95 m a 9,4 m e 249,64 m a 12,4 m dalla facciata. Il ripiano è ricostruito a circa 250,4 m con una lieve pendenza: le foto lo mostrano come piano di riposo, mentre le celle LiDAR in quel punto includono il salto verso la rampa bassa. La rampa superiore scende circa 1,2 m; quella inferiore circa 0,7 m. Il piede della scalinata è vicino alla quota di Corso Telesio: al punto campionato (87,2; 56,6) il DTM misura 249,58 m, 2,07 m sotto la soglia. La rampa inferiore si allarga fino a circa 31 m e raccorda al lastricato, che prosegue per circa 11,6 m e sfuma nel suolo ai margini.

## Collisioni

Diciotto volumi: navata centrale (colmo + croce, 19,85 m sopra la soglia), due navate laterali, i due bracci del transetto (il destro in due pezzi), il tiburio (28,5 m), coro e abside, le sette case e le mura del cortile (con vuoto). Le quote sono quelle dei tetti, a meno del camino. Le alzate, il ripiano e il raccordo con il lastricato condividono le quote delle superfici visibili e pedonali. I test confrontano le quote con raggi sulla maglia e simulano la salita dai due lati fino a 251,65 m. Il margine minimo del volo guidato, misurato con `npm run check:world`, è 9,25 m (a 39,78 s).

## Misure e limiti

Le altezze degli edifici derivano dal LiDAR a 1 m. Il profilo della piazza è stato ricontrollato sulle tavole DTM originali a 1 m. Il terreno circostante in scena è campionato ogni 5 m. Dove il suolo supera il profilo della scalinata viene abbassato a un piano di base 24 cm sotto il profilo delle due rampe. La correzione sfuma per 3,5 m ai lati e per 2 m oltre il piede. Il lastricato parte dalla quota della rampa inferiore e si raccorda gradualmente al suolo corretto.

Il DTM campionato lungo i tre assi dei portali fornisce le seguenti quote al piede della scala, a 12,4 m dalla facciata, rispetto alla soglia comune a 251,65 m.

| Asse del portale (ascissa locale) | Quota al piede | Dislivello dalla soglia |
|---|---:|---:|
| −7,75 m | 249,61 m | 2,04 m |
| Centrale | 249,64 m | 2,01 m |
| +7,75 m | 249,49 m | 2,16 m |

L'interpolazione del DTM vicino a muri e gradini ha un'incertezza di alcuni decimetri. Il numero e la larghezza delle pedate seguono le foto frontali. Profondità del ripiano, alzate laterali e raccordo sono stime. Il LiDAR ha risoluzione limitata per la croce e il colmo sottile. La quota del colmo è presa a 19,85 m sopra la soglia. Scarto dal LiDAR su tutto il gruppo: mediano +0,02 m, errore assoluto medio 1,09 m. L'abside è rettangolare come la sagoma, senza la parte semicircolare.

Fonti verificate il 27 dicembre 2026. Le foto di Superchilum e M&A del 1º maggio 2022 mostrano i gradini e il ripiano. La foto di Benjamin Smith dell'8 marzo 2026 documenta la rampa superiore e il motivo centrale nel selciato. La piazza resta rivestita con il materiale procedurale di gioco. Le immagini e i crediti (CC BY-SA 4.0) sono nell'[indice fotografico](riferimenti/indice.md#duomo_facciata). Le quote sono stimate dal DTM LiDAR MASE 2009–2014 a 1 m.

Il modello usa sette mesh e 8.822 triangoli. I rosoni laterali hanno un bordo a otto lobi. Due fioriere poggiano sul pianerottolo davanti ai portali, ai lati della rampa superiore. La texture di pietra e lastricato è disegnata su canvas in `src/duomo/build.ts`. Per rendere leggibile la muratura anche di scorcio, la pietra procedurale usa corsi nominali da 24–36 px e conci larghi 42–110 px su una tavola da 1024 px che copre 8 m: circa 19–28 cm per corso e 33–86 cm per concio. La dimensione più fitta riprende la scala visibile nel campione fotografico del timpano. Il passo è riproducibile dai parametri `courses`, `blocks` e `repeat`, senza aggiungere una texture o una chiamata di disegno.

Sul timpano centrale, il campione di circa 1,6 × 1,55 m in `public/data/duomo-stone.webp` deriva da una foto di Benjamin Smith dell’8 marzo 2026. La rettifica usa la larghezza stimata del corpo centrale per riportare i conci in scala. La dominante calda è attenuata e l’opacità arriva al 32% al centro per mantenere leggibili le fughe. Il WebP pesa 8,7 kB. La scala dei corsi è stata confrontata anche con la foto frontale di Superchilum del 1º maggio 2022, che mostra i filari e il loro andamento sulle ali della facciata ([Duomo 02, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Duomo_di_Cosenza_02.jpg)). Il confronto è visivo: prospettiva, distanza e illuminazione non permettono una misura indipendente della tessitura sulle pareti laterali, e il campione non è una calibrazione colorimetrica. Per gli intonaci di Piazza Duomo serve ancora un campione fotografico in scala. [Foto di Smith, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Cosenza_-_Duomo_di_Santa_Maria_Assunta_-_09.jpg) · [Attribuzione del campione](../public/data/README.txt)

La prova sul portale maggiore confronta la registrazione di una foto ravvicinata con la ricostruzione sparsa da viste pubbliche. [Verifica fotogrammetrica](duomo-fotogrammetria.md)

[Confronti delle rampe prima e dopo](volo/luoghi-2026/README.md#piazza-duomo) · [Dati e attribuzioni](../public/data/README.txt)
