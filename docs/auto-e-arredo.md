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

La carrozzeria è una superficie unica, generata per sezioni (`src/auto/carrozzeria.ts`). Ogni sezione ha una spalla, una rastremazione dei vetri e un passaruota tagliato nel fianco. Le normali del fianco seguono la curvatura della lamiera anche sopra le ruote, così il riflesso sulla portiera resta continuo. I vetri, i montanti, i giunti delle porte e le cornici stanno sulla stessa superficie. Fari, luci posteriori, griglia, presa d'aria e inserti dei paraurti copiano i triangoli della carrozzeria a 4–10 mm dalla superficie (`src/auto/parti.ts`). Le ruote hanno 20 lati su computer e 10 su telefono, battistrada, spalla, cerchio con cinque, sei, sette o otto razze secondo il modello e fondo scuro (`src/auto/ruote.ts`).

Il materiale è uno solo (`src/auto/vernice.ts`, ricetta `vernice`). La vernice prende il colore dell'istanza. I vetri e i fanali riusano due canali del colore del vertice per le coordinate sul pannello. Il secondo numero di `kind` porta la quota alla base del vetro, negativa per i finestrini, oppure la posizione sul particolare da disegnare. Le targhe sono due rettangoli da 52 × 11 cm a 11 mm dalla carrozzeria. Lo shader disegna la stessa sigla di fantasia sui due lati, ricavata dalla posizione dell'auto. Da lontano i caratteri sfumano per evitare sfarfallii. Non servono texture aggiuntive.

Su vetri e lamiera si riflettono cielo, profili di case e strada. I riflessi variano con la luce e l'angolo di osservazione. L'abitacolo è simulato proiettando il raggio di vista sui sedili e sui finestrini opposti. Si vedono anche le guarnizioni, lo specchio interno, la spazzola e i fili sul lunotto. Restano approssimazioni sia gli interni sia gli edifici riflessi. Una macchia scura sotto ogni auto (`ombra-auto`) non dipende dal sole.

Per valutare questi particolari abbiamo usato le foto già in catalogo. In [via degli Stadi](riferimenti/via-degli-stadi.json) (`civico-140`, pubblicata il 28 aprile 2022) si vedono poggiatesta attraverso i lunotti e targhe con fasce blu. Nel [piazzale di via Popilia](riferimenti/moderna-urbana.json) (`popilia-piazzale-residenziale`, caricata il 23 febbraio 2023) si leggono le fiancate e i riflessi sui finestrini. La [veduta più lontana](riferimenti/nord-urbano.json) (`nord-241307`, pubblicata l'8 ottobre 2024) mostra le file di auto all'ombra delle case. Sono riferimenti per la resa dei materiali. I dettagli dei singoli veicoli, le dimensioni di targhe, specchi e fanali e il gioco di 42 mm fra pneumatico e passaruota sono stimati. Posizioni e ingombri di collisione restano invariati.

Livelli, in triangoli (i limiti sono in `tests/auto.test.mjs`):

| Livello | Computer | Telefono |
|---|---|---|
| vicino | 3.206–3.405, entro 45 m | 1.242–1.380, entro 18 m |
| medio | 394 (un corpo solo, allungato alla misura di ogni auto), entro 130 m | 250 senza ruote, entro 55 m |
| lontano | 54, fino a 1.500 m, fa anche l'ombra | 38, fino a 350 m |

I livelli di un'auto hanno la stessa zona, e la soglia è la distanza dalla zona. Un quadrato di 250 m si divide in quattro finché contiene più di 36 auto (64 sul telefono), fino a quadrati di 31 m: dove le auto sono molte le celle sono piccole, dove sono poche sono grandi. Le matrici delle istanze si scrivono come pose di nove numeri (`src/blocchi/posa.ts`), i colori a un millesimo.

## Dove sono le auto

`scripts/auto.py` ripete tutto dalle tessere dell'ortofoto AGEA 2024 (CC BY 4.0):

```sh
uv run --script scripts/auto.py rileva        # SAM 3.1 "car", 286 blocchi di 300 m, circa 13 minuti e 3 GB di GPU
uv run --script scripts/auto.py spostamenti   # scarto dell'ortofoto dalle sagome degli edifici (colori.py), circa 2 minuti
uv run --script scripts/auto.py esporta       # registra, allinea e scrive public/data/auto.bin e auto.json, 3 secondi
uv run --script scripts/auto.py confronto [file]   # auto del gioco contro i rilevamenti nei 20 riquadri della revisione
uv run --script scripts/auto.py vista X Z [metà]   # ortofoto con strade, edifici e auto, in .cache/auto/vista.png
```

Le tessere stanno in `.cache/agea/` (le scarica `scripts/colori.py`). Ogni rilevamento ha posizione, asse lungo, lunghezza, punteggio e colore del tetto.

`esporta`: porta le auto nel gioco con lo scarto di ciascun blocco (una griglia di 50 m, con i vicini che votano insieme) e, dove le auto lo mostrano, con un secondo spostamento di al più 3 m che le mette sulle corsie di sosta delle strade del gioco; scarta quelle dentro gli edifici, quelle in mezzo alla carreggiata (in marcia), quelle dentro le rotatorie e agli incroci (a meno che non siano in fila al bordo di un braccio); allinea alla strada quelle entro 16° dal parallelo e dal perpendicolare, e porta le file nei parcheggi a un orientamento comune; tiene 0,3 m fra i rettangoli; sceglie la carrozzeria dalla lunghezza e la vernice dal tetto. L'ortofoto mostra bene bianco, grigi, nero e blu, male il rosso e i colori rari: ciò che manca si sorteggia nelle proporzioni del traffico (bianco 30%, argento 14, grigio 10, grigio scuro 4, nero 17, blu 9, rosso 8, verde 3, beige 2, marrone 1, giallo 1).

`auto.bin` ha sei byte per auto, una colonna dopo l'altra: x e z in passi di 12,5 cm dall'angolo nord-ovest (due byte ciascuno), direzione in 256 passi, carrozzeria e vernice. 25.646 auto, 154 kB.

La costruzione della città (`src/citta.ts`, `src/auto.ts`) toglie ancora le auto sui marciapiedi (le fa scivolare verso la strada fino a 1,2 m e le gira un poco, altrimenti le scarta; restano quelle del tutto su una pavimentazione larga), sopra le pareti, sulla passeggiata guidata, nelle zone pedonali, nei punti dove si atterra a piedi e sui pendii ripidi. Via Isonzo, il municipio e le file dell'ovest restano a mano. Dove nessuna auto è stata vista entro 24 m restano le auto a caso di prima.

Nei piazzali dove ci sono almeno tre auto affiancate, il gioco stima le [righe degli stalli](stalli.md) e lascia un passaggio libero dietro i cassonetti.

## Arredo della strada

`src/arredo-strada.ts`, una mesh per tipo in ogni quadrato di 250 m, visibile entro 90 m (45 m sul telefono, dove restano cassonetti, pali e segnali di attraversamento): cassonetti e bidoni a bordo strada, cestini, armadi elettrici e telefonici, dissuasori, panchine lungo il Corso e nelle piazze, segnali su palo (attraversamento ai passaggi pedonali, divieto di sosta, stop e dare precedenza dove una strada finisce contro un'altra), pali di legno lungo le strade di collina con i cavi fra l'uno e l'altro, e cavi da muro a muro sopra le strade strette del centro. Non stanno sulla passeggiata guidata né sulle pavimentazioni fatte a mano, e hanno una collisione.

I pali sono stimati. Si collocano solo in coppia o in serie, fuori dalle chiome e dai suoli classificati come asfalto, cemento o lastre, sui tratti dove il dislivello fra i sostegni supera il 3,5% della distanza in pianta. Nei tornanti la linea si appoggia all'esterno della curva e la campata si accorcia. Le tre funi arrivano alla traversa di ogni palo, anche dove cambia direzione. La versione per computer conta 231 pali.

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
