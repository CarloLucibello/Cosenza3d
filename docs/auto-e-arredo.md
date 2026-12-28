# Auto, arredo della strada e segni di vita sulle facciate

Tre strati che coprono tutta la città: le auto, dove sono davvero (`src/auto.ts`, `src/auto/`, `scripts/auto.py`), l'arredo della strada (`src/arredo-strada.ts`) e i segni di vita sulle facciate (`src/segni.ts`).

## Il modello dell'auto

Cinque carrozzerie generiche del traffico italiano, con le misure delle schede tecniche delle auto che rappresentano (in metri):

| Modello | Lunghezza | Larghezza | Altezza | Passo | Ruota | Quota del traffico |
|---|---:|---:|---:|---:|---:|---:|
| utilitaria (Fiat Panda) | 3,65 | 1,66 | 1,55 | 2,30 | 0,60 | 34% |
| compatta (Volkswagen Golf) | 4,30 | 1,80 | 1,46 | 2,62 | 0,63 | 26% |
| crossover (Peugeot 2008) | 4,30 | 1,82 | 1,60 | 2,61 | 0,66 | 17% |
| familiare (Fiat Tipo SW) | 4,57 | 1,80 | 1,49 | 2,64 | 0,63 | 12% |
| furgoncino (Citroën Berlingo) | 4,40 | 1,85 | 1,84 | 2,75 | 0,66 | 11%, quasi tutti bianchi |

Le linee (cofano, parabrezza, tetto, portellone) sono lette su viste laterali alla stessa scala: nessuna forma né logo di un marchio. I valori stanno in `src/auto/modelli.ts`.

La carrozzeria è una superficie unica, generata per sezioni (`src/auto/carrozzeria.ts`): per ogni stazione lungo l'auto una sezione con spalla, rastremazione dei vetri e passaruota tagliato nel fianco. I vetri, i montanti, i giunti delle porte e le cornici stanno sulla stessa superficie. Fari, luci posteriori, griglia, presa d'aria, inserto del paraurti e targhe sono pezze che copiano i triangoli veri della carrozzeria, a 4–8 mm (`src/auto/parti.ts`). Le ruote hanno 20 lati, battistrada, spalla, cerchio con cinque razze e fondo scuro (`src/auto/ruote.ts`).

Il materiale è uno solo (`src/auto/vernice.ts`, ricetta `vernice`): ogni vertice dice di che cosa è fatto (vernice, vetro, plastica, cromo, fanale, gomma, cerchio). La vernice prende il colore dell'istanza, il resto quello del vertice. Cielo, orizzonte e strada si riflettono in modo analitico, con Fresnel: poco sulla vernice (più sul tetto e sul cofano), molto sul vetro, che da fuori è quasi nero e mostra il cielo solo dove il raggio riflesso sale. Una macchia scura sotto ogni auto (`ombra-auto`) non dipende dal sole.

Livelli, in triangoli (i limiti sono in `tests/auto.test.mjs`):

| Livello | Computer | Telefono |
|---|---|---|
| vicino | 3.200–3.420, entro 45 m | 1.180–1.380, entro 18 m |
| medio | 394 (un corpo solo, allungato alla misura di ogni auto), entro 130 m | 250 senza ruote, entro 55 m |
| lontano | 54, fino a 1.500 m, fa anche l'ombra | 38, fino a 350 m |

I livelli di un'auto hanno la stessa zona, e la soglia è la distanza dalla zona. Un quadrato di 250 m si divide in quattro finché contiene più di 36 auto (64 sul telefono), fino a quadrati di 31 m: dove le auto sono molte le celle sono piccole, dove sono poche sono grandi. Le matrici delle istanze si scrivono come pose di nove numeri (`src/blocchi/posa.ts`), i colori a un millesimo.

## Dove sono le auto

`scripts/auto.py` ripete tutto dalle tessere dell'ortofoto AGEA 2024 (CC BY 4.0):

```sh
uv run --script scripts/auto.py rileva        # SAM 3.1 "car", 214 blocchi di 300 m, circa 9 minuti e 3 GB di GPU
uv run --script scripts/auto.py spostamenti   # scarto dell'ortofoto dalle sagome degli edifici (colori.py), circa 2 minuti
uv run --script scripts/auto.py esporta       # registra, allinea e scrive public/data/auto.bin e auto.json, 3 secondi
uv run --script scripts/auto.py confronto [file]   # auto del gioco contro i rilevamenti nei 20 riquadri della revisione
uv run --script scripts/auto.py vista X Z [metà]   # ortofoto con strade, edifici e auto, in .cache/auto/vista.png
```

Le tessere stanno in `.cache/agea/` (le scarica `scripts/colori.py`). Ogni rilevamento ha posizione, asse lungo, lunghezza, punteggio e colore del tetto.

`esporta`: porta le auto nel gioco con lo scarto di ciascun blocco (una griglia di 50 m, con i vicini che votano insieme) e, dove le auto lo mostrano, con un secondo spostamento di al più 3 m che le mette sulle corsie di sosta delle strade del gioco; scarta quelle dentro gli edifici, quelle in mezzo alla carreggiata (in marcia), quelle dentro le rotatorie e agli incroci (a meno che non siano in fila al bordo di un braccio); allinea alla strada quelle entro 16° dal parallelo e dal perpendicolare, e porta le file nei parcheggi a un orientamento comune; tiene 0,3 m fra i rettangoli; sceglie la carrozzeria dalla lunghezza e la vernice dal tetto. L'ortofoto mostra bene bianco, grigi, nero e blu, male il rosso e i colori rari: ciò che manca si sorteggia nelle proporzioni del traffico (bianco 30%, argento 14, grigio 10, grigio scuro 4, nero 17, blu 9, rosso 8, verde 3, beige 2, marrone 1, giallo 1).

`auto.bin` ha sei byte per auto, una colonna dopo l'altra: x e z in decimetri dall'angolo (due byte ciascuno), direzione in 256 passi, carrozzeria e vernice. 19.862 auto, 119 kB.

La costruzione della città (`src/citta.ts`, `src/auto.ts`) toglie ancora le auto sui marciapiedi (le fa scivolare verso la strada fino a 1,2 m e le gira un poco, altrimenti le scarta; restano quelle del tutto su una pavimentazione larga), sopra le pareti, sulla passeggiata guidata, nelle zone pedonali, nei punti dove si atterra a piedi e sui pendii ripidi. Via Isonzo, il municipio e le file dell'ovest restano a mano. Dove nessuna auto è stata vista entro 24 m restano le auto a caso di prima.

## Arredo della strada

`src/arredo-strada.ts`, una mesh per tipo in ogni quadrato di 250 m, visibile entro 110 m (45 m sul telefono, dove restano solo cassonetti e segnali di attraversamento): cassonetti e bidoni a bordo strada, cestini, armadi elettrici e telefonici, dissuasori, panchine lungo il Corso e nelle piazze, segnali su palo (attraversamento ai passaggi pedonali, divieto di sosta, stop e dare precedenza dove una strada finisce contro un'altra), pali di legno lungo le strade di collina con i cavi fra l'uno e l'altro, e cavi da muro a muro sopra le strade strette del centro. Non stanno sulla passeggiata guidata né sulle pavimentazioni fatte a mano, e hanno una collisione.

## Segni di vita sulle facciate

`src/segni.ts` riceve un `Front` per ogni muro dal generatore delle facciate (lato, aperture, balconi) e appende, a istanze, condizionatori (sul muro fra le finestre, o sul pavimento del balcone), pluviali alle estremità del muro, parabole (sui muri che guardano a sud-sud-est, come i satelliti), vasi e piante, stendini e tende arrotolate o a metà. Mai sulle aperture, né sospesi.

Le frequenze vengono dal conteggio su 16 fotografie (per i condizionatori vale la stima di chi conosce la città, più alta di quanto mostrano le foto, che inquadrano di rado i fronti recenti) del catalogo (circa 250 balconi; `popilia-percorsi`, `popilia-piazzale-residenziale`, `nord-241307`, `nord-241309`, `qc-218404`, `qc-287841`, `qc-287842`, `qc-287843`, `ricognizione-via-rivocati-palazzi`, `edificio-corso-2015`, `corso-smith-centrale`, `telesio-balconi`, `piazza-duomo-angolo`, `mancini-carreggiata`, `alimena-eurospar-cornicione-2023`, `cipparrone-martiri`):

| Segno | Per balcone | Note |
|---|---:|---|
| condizionatore | 5% dei balconi nelle foto; messo a un appartamento su tre o quattro, come a Cosenza (una finestra su otto nei palazzi recenti, una su venticinque nel centro storico) | negli uffici il doppio; più sul retro che sul fronte |
| vaso o pianta | 14% | 30% nei fronti vecchi |
| stendino | 6% | 9% sul retro |
| parabola | 6% | solo sui palazzi non storici |
| tenda | 8% | già disegnate dal generatore: qui solo quelle arrotolate (4%) e a metà (2%) |
| pluviale | due estremità di muro su tre | meno nei fronti storici |

## Dove sono i controlli

`tests/auto.test.mjs` (modelli, budget, vernice, posa, file dei dati), `tests/arredo.test.mjs` (segni sulle facciate), `tests/blocchi.test.mjs` (pose delle istanze). La vetrina `node --experimental-strip-types scripts/vetrina.mjs <cartella> "nome=modelli:az,el,d[:ora[:livello[:vernice]]]"` mostra le auto sotto la luce del gioco.
