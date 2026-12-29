# San Giovanni Battista nel centro storico

La chiesa sul pendio a sud del Castello guarda a est. Le [foto 41–43](../riferimenti/indice.md#vicoli-e-piazze_battista) di Superchilum del 1º maggio 2022 (Wikimedia Commons, CC BY-SA 4.0) mostrano il sagrato, la salita a destra e il fianco a monte. La [foto del 2013](https://commons.wikimedia.org/wiki/File:San_Giovanni_Battista_-_panoramio.jpg) di Salvatore Migliari (CC BY 3.0) conferma la posizione dell’oculo e dell’ala bassa.

| Parte | Rilievo e stime nel [modello](../../src/places/san-giovanni-centro.place.ts) |
|---|---|
| Aula, corpo posteriore e ala sud | Le parti `c5c06c3f9fdf4022-0:1`, `:2` e `:3` di `buildings.json` conservano i perimetri e i piani dei tetti. L’aula misura circa 9,15 × 17,9 m. Il colmo è a quota 349,56 m. |
| Campanile | Sagoma `c5c06c3f9fdf4022-1`, a nord-ovest. Il piano unico del generatore era a 350,22 m. Nel rilievo a passo di un metro si legge un massimo di 352,8 m. Dalla vista 43 stimiamo la gronda a 351,17 m e il vertice della cuspide a 353,1 m. |
| Facciata | Dalle foto 41 e 42 stimiamo la luce del portale a 1,62 m, le lesene a 51–53 cm e il diametro interno dell’oculo a circa 1 m. Le cornici sporgono fra 10 e 42 cm. La conchiglia e le volute sono stilizzate. |
| Sagrato | Tre alzate di circa 17 cm al centro. La soglia è 44 cm sopra il terreno al centro del muro. Il dislivello aumenta verso l’ala sud. La larghezza di 6,32 m e il limite dei ciottoli sono stimati. |

Sulle 260 celle interne da un metro il [confronto con il LiDAR](../rilievo.md#controllare-il-gioco-con-il-rilievo) dà uno scarto assoluto medio di 0,50 m e una mediana con segno di −0,04 m.

La foto 43 determina la posizione delle tre finestre sul fianco. Restano approssimati i serramenti della cella campanaria, gli spessori delle modanature e il margine fra la salita e la vegetazione. Le auto in sosta variano rispetto alle foto.

![San Giovanni Battista dalla salita, prima e dopo](../volo/pilota-battista.jpg)

Dopo la build ripeti le tre viste con `npm run confronti -- battista-sagrato battista-salita battista-campanile`.
