# Piazza degli Eroi a Rende

[Castello dall’alto](https://www.cosenza3d.it/?view=-6702.2,516.4,-4537.1,301,-15&hud=0) · [Rosario dalla piazza](https://www.cosenza3d.it/?view=-6706.8,487.14,-4567.6,319,16&hud=0) · [Fotografie e attribuzioni](../riferimenti/rende-piazza.json) · [Modelli](../../src/places/estensioni/rende-borgo/)

Fra il sagrato e il portale del castello si salgono quasi undici metri. Dalla piazza si passa accanto al monumento ai caduti, si sale lungo il fianco del belvedere e si raggiungono i gradoni curvi. Sul lato opposto si può ridiscendere verso le case.

## Pianta e quote

L’origine locale è sotto la chiave del portale del castello, in X −6743,30 e Z −4564,24. L’asse del fronte segue l’azimut 58,62°, quello del Rosario 48,14°. Le sagome vengono da EUBUCCO e le quote in metri sul livello del mare dal [rilievo laser](../rilievo.md). Per le coperture abbiamo confrontato anche l’ortofoto AGEA 2024. Le misure di dettaglio qui sotto sono stime per il gioco.

| Parte | Rilievo e interpretazione |
|---|---|
| Castello, `E010728` | Fronte centrale di 15,60 m fra le torri. Colmi a 511,8–512,2 m. Le sezioni trasversali del LiDAR mostrano terrazze a circa 504 m lungo le ali. Corte di circa 7,9 × 8,5 m a quota 498,25 m fra le quattro falde. |
| Logge e orologio | Profondità stimate di 3,63 e 3 m, archi di 3,64 m di luce. Quadrante di circa 1,5 m, torre fino a 517,45 m. Aggetto degli archetti 39 cm, davanzali 26 cm. Stime sulla [vista aerea di Fernando Santopaolo del 2022](https://commons.wikimedia.org/wiki/File:Castello_di_Rende.jpg) e sulle [foto di Francesco Stuppello](https://www.calabriaportal.com/rende/1959-rende.html). Il [fronte nel 2025](https://commons.wikimedia.org/wiki/File:Castello_Normanno_di_Rende_%28CS%29.jpg) conferma orologio e coronamento del belvedere. |
| Rosario, `E008964` | Le tre parti mantengono le falde rilevate. Tamburo ottagonale con copertura a 505,07 m. Prospetto largo 11,8 m, alto circa 14 m dalla soglia. Dal prospetto fotografato nel 2021 abbiamo stimato lesene di 74 cm con aggetto di 21–43 cm, cornice di 48 cm e nicchie di circa 1,1 m. |
| Belvedere e piazza | Soglie a 486,45 e 497,28 m. Terrazza a 496,02 m con fasce chiare di 16 cm e sette gradoni curvi. Scala principale larga circa 4 m fra i bordi esterni, pedate di 31 cm e alzate di circa 18 cm. Sono raccordi stimati sulla pendenza della scena. |
| Alberi | La vista aerea del 2022 mostra un cedro a sinistra e una latifoglia a destra, guardando verso il castello. Le altezze stimate sono 14,1 e 10,8 m, i raggi nominali delle chiome 4,9 e 4,4 m. La posizione dei tronchi lascia libere entrambe le scale. |
| Case | Cinque parti conservano contorni e falde del rilievo. La [veduta dalla scala pubblicata da Valeria Napoli nel 2015](https://www.minube.it/posto-preferito/piazza-degli-eroi-a3649403) guida la distribuzione dei portoni nel bugnato, le lesene, i balconi in ferro e il disegno dei cubetti. Sporgenza stimata dei balconi 76 cm e spessore della soletta 14 cm. |

## Riscontri

Le inquadrature del [manifesto](../riferimenti/confronti/issue-61.json) sono stimate. Si possono ripetere con `npm run confronti -- rende-castello rende-rosario`. Il confronto indipendente ha suggerito di mantenere le proporzioni dei due fronti, rendere più visibili i coppi e ridurre il giallo degli intonaci. Sul Rosario abbiamo anche alleggerito i giunti, disegnato le piombature della vetrata e raccordato la base delle lesene al portone. Le foto diurne mostrano ombre diverse sulle due metà della piazza. La luce segue l’ora del gioco.

Con `node --experimental-strip-types scripts/heights.mjs rende-borgo` e `uv run --script scripts/heights.py rende-borgo`, a passo di un metro, il confronto considera i punti interni ai volumi alti più di 1,5 m sul terreno. La riga della piazza comprende case e opere di sostegno. La misura del percorso a piedi è separata.

| Modello | Area interna | Mediana dello scarto | Errore assoluto medio | 90º percentile assoluto |
|---|---:|---:|---:|---:|
| Castello | 1.458 m² | +0,18 m | 0,86 m | 2,49 m |
| Rosario | 363 m² | +0,03 m | 0,50 m | 1,21 m |
| Piazza e case | 1.092 m² | +0,02 m | 1,00 m | 2,98 m |

Il [test](../../tests/rende-piazza.test.mjs) percorre la salita e l’uscita opposta con un campione almeno ogni 10 cm e verifica dislivelli entro 22 cm. Usa il terreno a 5 m, i volumi dei tre modelli e i tronchi dei due alberi ai lati del belvedere. Confronta anche le collisioni delle due emergenze su computer e telefono.

Restano da verificare sul posto il numero esatto dei gradini, le aperture sulle ali e sui fianchi del Rosario e il lato della piazza opposto alla chiesa. Lungo le case non si vedono per intero tutte le campate nelle foto. La vetrata, le incisioni della lapide, le decorazioni e i serramenti sono rappresentazioni semplificate. Le logge si vedono in profondità e hanno collisioni esterne. Gli interni sono chiusi.
