# Viale Mancini, dal piazzale alle officine

Il tratto comincia dove si separano i due rami della pista ciclabile. Sul lato ovest si vedono la casa con la targa COSENZA, la carrozzeria e la vetrata curva. Sull’altro lato si affacciano la torre, il fabbricato color ocra e i negozi sotto le logge. Più a nord si entra nel [cortile delle officine](officine-mancini.md).

## Letture dalle foto

| Serie del 1º gennaio 2027 | Scatti di lavoro | Cosa si riconosce |
|---|---:|---|
| `C3D-91C30C91` | 10 | Fasce di mattoni, lampioni, terrazze della torre vista da sud, tre campate e targa sul lato del parco |
| `C3D-EBC330D3` | 15 | Torre vista da nord, quattro timpani con oculi, insegna e serrande, telaio bianco del condominio, due file di finestre sul lato opposto |
| `C3D-3DE0B9FF` | 11 | Vetrata che si allarga verso il tetto, due file di archi, logge sopra i negozi, ala bordeaux degli uffici |

Le foto sono private. Quattro scatti di verifica rimangono esclusi dalla ricostruzione. Le foto di notte permettono di contare le aperture e di distinguere le lampade sul viale. Le tinte diurne, i retro degli edifici e la posizione precisa dei lampioni sono stime. Le luci stagionali sui balconi sono escluse.

## Contorni e altezze

- [Piazzale e casa con la targa](../../src/places/stazione-mancini.place.ts). Le fasce trasversali seguono il terreno fino alla pista. Passo stimato di 4,18 m e larghezza di 48 cm. Le due parti di `64e9ba0a72c64523-0` mantengono le falde del [LiDAR](../rilievo.md). Il condominio adiacente riunisce sei parti con tetto a circa 252,44 m sul mare.
- [Torre](../../src/places/mancini/torre.ts). Sul lotto delle parti 4, 5 e 6 di `958439d334a140ae-0` il rilievo del 2009 mostra ancora corpi bassi. Il cantiere nell’ortofoto AGEA del giugno 2024 e le viste dai due lati del parco permettono di stimare posizione e orientamento. Dodici file di terrazze, con un interpiano ipotizzato di 3,16 m, danno circa 42 m di altezza. Anche l’ingombro di circa 11 × 38 m è stimato.
- [Carrozzeria](../../src/places/mancini/carrozzeria.ts). Le parti 14–17 di `c5f4c687eef74738-0` danno gli estremi del capannone. I colmi, circa 6,3 m da terra, seguono i quattro timpani. Sul lato nord le foto mostrano sette piani sopra i negozi dove il rilievo conserva ancora i fabbricati bassi. Si stimano 26,7 m fino al parapetto.
- [Vetrata](../../src/places/mancini/vetrata.ts). Il profilo curvo corrisponde alla parte 2 di `15631668e3cd47be-0`. La terrazza è a 237,65 m sul mare. L’ingresso rientra di circa 2,7 m rispetto al bordo superiore. A piedi si passa fra i pilastri. Il [test](../../tests/parco-benessere.test.mjs) controlla lo sbalzo del vetro e il passaggio.
- [Negozi e uffici](../../src/places/mancini/portici.ts). Il basamento delle logge arriva a quota 232,73 m. Sopra si contano sette file, con una profondità stimata di 1,62 m. Per gli uffici di fronte si mantengono i 12 m stimati della sagoma `osm-863188104`.

## Confronto con il rilievo del 2009

Scarti in metri sulla parte interna degli edifici, misurati con [gli script delle altezze](../rilievo.md#controllare-il-gioco-con-il-rilievo). Il segno positivo indica un modello più alto del rilievo. Il gruppo centrale include entrambe le nuove costruzioni.

| Gruppo | Mediana | Errore assoluto medio | 90º percentile assoluto |
|---|---:|---:|---:|
| Casa con la targa e condominio | −0,63 | 1,67 | 3,94 |
| Dalla torre agli uffici | +0,15 | 6,26 | 21,64 |
| Officine | −0,01 | 0,19 | 0,44 |

## Secondo passaggio, 2 gennaio 2027

- **Piazza della vecchia stazione** (`C3D-91C30C91`, foto 1–7): lastroni di un metro in ghiaia a vista, di tipo `lastroni` in [`piazzali.json`](../suolo.md), con fasce di mattoni ogni 5–8 m. Due aiuole rotonde con sedute. La casa con la targa ha una terrazza al posto del tetto a falde e una veranda al secondo piano (foto 11).
- **Vialetto** rosso-bruno con striscia tattile, colonnine luminose, canale con ringhiera e muretto curvo ([`viale.ts`](../../src/places/mancini/viale.ts)). L'asse viene dalle camere e dall'ortofoto AGEA 2024, con un errore di 3–4 m.
- **Capanno con i graffiti** e uffici di fronte con il corpo bordeaux e il blocco grigio su colonne (`C3D-3DE0B9FF`, foto 9 e 10).


## Viale Mancini, secondo giro del 2 gennaio 2027

- **Edifici.** Logge con parapetti in vetro sul palazzo di nove piani, che era un blocco liscio. Pannelli scuri sulla faccia sud del condominio di via Marini. Palazzina bianca e ocra accanto alla torre: impronta dall’ortofoto AGEA 2024, piani stimati da una sola foto.
- **Suolo.** Fasce di ghiaia compatta fra ciclabile e strada, in [`piazzali.json`](../suolo.md).
- **Verde e arredo.** Muretti, colonnine luminose e alberelli con il tutore. Nessun albero adulto è stato tolto, tranne due che nelle foto sono alberelli.
