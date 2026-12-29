# Castello normanno-svevo

Sorgente: `src/castle.ts` (ingresso `addCastle(scene, ground)`), con `src/castle/stone.ts` (tele di muratura disegnate su canvas), `src/castle/batch.ts` (raccolta dei triangoli per materiale) e `src/castle/build.ts` (primitive: prismi, lastre con fori, archi).

## Sistema di riferimento

Origine del gruppo (−78,62; 346,31), ruotato di 11° come la [sagoma OSM 1271724657](https://www.openstreetmap.org/way/1271724657), poi spostata di 1,65 m verso ovest per sovrapporla al rilievo LiDAR. Nelle coordinate locali del modello x è circa est, z circa sud, y = 0 è il piano della corte, a 384,0 m (LiDAR, prato piano a 384,0–384,1 m; il terreno del gioco vi dà 384,06 m). Il lato nord del castello guarda a circa −11° dal nord vero.

La pianta è la sagoma OSM riportata in locale (verificata con i vertici):

| Parte | Estensione locale (x; z) |
|---|---|
| Ala nord | −24,2…19,2; −35,6…−12,3 (la torre a nord-est arriva a −36,3) |
| Corte aperta a ovest | −24…3,4; −12,3…19,1 (circa 27 × 31 m) |
| Ala est | 3,4…16,7; −20,2…30,5 |
| Ala sud | −22,8…12,4; 22,1…35,5 |
| Torre ottagonale | centro (17,7; 36), vertici OSM |

La pianta a C aperta a ovest è anche nella [pagina del castello](https://www.castellocosenza.it/mappa-del-castello/): torre ottagonale a sud-est, due torri quadrate sul lato nord. La pagina, letta con lo strumento di accesso al web, contiene solo testo e nessuna planimetria: le posizioni dei locali interni non vengono da lì.

## Fonti

Foto di riferimento da Wikimedia Commons, solo per il confronto (non sono nel repository né usate come texture).

| File | Autore | Licenza | Uso |
|---|---|---|---|
| `Castello_vista_aerea` | Giannu | CC BY-SA 4.0 | volumi, tetti, terrazze, piazzale |
| `Castello_Normanno_Svevo_Cosenza_131`, `_133`, `_135`, `_112`, `_119` | Superchilum | CC BY-SA 4.0 | portico, fronte nord, ala est, ruderi e ascensore, corte |
| `Wlm2017castello_3484`, `_5809`, `Castello_Svevo1`, `Castello_Svevo2` | Paolo Musacchio | CC BY-SA 4.0 | torre, scarpata, strada, profilo da lontano |
| `Cosenza_castello_normanno_svevo_1` | M&A | CC BY-SA 4.0 | profilo da est |
| `CASTELLO_NORMANNO_SVEVO_COSENZA` | Lupo silano 1914 | CC BY-SA 4.0 | portico di notte |
| `Colle_del_Castello_Svevo_panoramio` | Salvatore Migliari | CC BY 3.0 | profilo da nord-est |
| `Cosenza_Cortile_interno_del_Castello_Svevo` | Cottone Alessandro | CC BY-SA 3.0 | corte, rudere a fasce |
| `Castello_Normanno_Svevo_Cosenza_03` | non indicato in `meta.json` | non indicata | arco acuto in un muro in rovina |

Anche la sagoma OSM, l'EUBUCCO `10d8a800217e4421-0` e `-1` e la [pagina del castello](https://www.castellocosenza.it/mappa-del-castello/).

## Cosa è stato scelto e perché

| Elemento | Nel modello | Foto a supporto | Sicurezza |
|---|---|---|---|
| Ingresso | Portico con tre arcate sulla facciata nord, in mezzo (x −12,3…−0,3). Arcate luce 2,9 m, chiave a 5,25 m, piedritti e ghiere in pietra da taglio, tre finestre con stipiti in mattoni sopra. Gli intradossi voltati corrono per circa 3 m; una porta è arretrata nel vano centrale. | `Castello_Normanno_Svevo_Cosenza_131`, `castello-arcate`, `castello-volta`, `CASTELLO_NORMANNO_SVEVO_COSENZA` (notturna), `Castello_vista_aerea` | numero e forma da foto; misure stimate |
| Passerella | Impalcato largo 2,6 m sopra il fossato, pannelli trasversali chiari, profili laterali, parapetti con sei correnti, pavimento in pietra a filo sotto il portico e gradini verso il piazzale | `castello-portico`, `castello-arcate`, `castello-cammino`, vista aerea | Forma da foto. Larghezza, interassi e quote stimati. |
| Blocco est del lato nord («torre con le due grandi finestre») | A est del portico, sporge di 0,7 m (gradino della sagoma OSM), due finestre grandi sul fronte nord e due sul fronte est, tetto a falde che salgono verso sud (colmo a z −24,5, come nel LiDAR) con timpano a est, resto a terrazza con parapetto basso | 131 (a sinistra, finestre moderne), 133, `Castello_Normanno_Svevo_Cosenza_135` e `Cosenza_castello_normanno_svevo_1` (finestre viste da est), vista aerea | volume da foto; tetto e quote stimati |
| Blocco ovest del lato nord | A ovest del portico, tetto a una falda che scende verso ovest, finestre piccole, muro nord e sud con sommità inclinata | 131 (a destra), 119 (a sinistra, muro con coronamento inclinato) | forma da foto; altezze stimate |
| Tetto del portico | Due falde con colmo est-ovest, gronda più bassa dei blocchi vicini (circa 1,4 m sotto il blocco est) | 131, 133 | gronda da foto; pendenza stimata (circa 15°) |
| Torre ottagonale | A sud-est, ottagono irregolare come nella sagoma OSM, in conci di pietra da taglio, cornicione sporgente, tre feritoie, più alta di circa 0,8 m dell'ala est | `Wlm2017castello_3484`, 135, `Cosenza_castello_normanno_svevo_1`, `Castello_Svevo1` | posizione da OSM e foto; quota stimata |
| Ala est | Muro lungo con otto nicchie ad arco e finestre strette in alto, terrazza piana con parapetto e ringhiera in acciaio, grande lucernario a losanghe | 135, `Castello_Svevo1`, 112 (ringhiera), vista aerea (terrazze grigie, lucernario) | nicchie da foto, numero e passo stimati; lucernario da foto, posizione stimata |
| Ala sud | Massa piena con terrazza piana e parapetto, feritoie sul fronte sud | 112, vista aerea, `Colle_del_Castello_Svevo_panoramio` | stimata |
| Torre dell'ascensore | Parallelepipedo intonacato color sabbia, 3,8 × 3,8 m, striscia vetrata, sale a 14,4 m sul lato nord dell'ala sud | 112, vista aerea | forma da foto; posizione stimata |
| Corte | Prato aperto a ovest, camminamento lastricato lungo l'ala est, cordolo di pietra, un albero | 119, `Cosenza_Cortile_interno_del_Castello_Svevo` | da foto; albero e camminamento stimati |
| Muro ovest della corte | Parapetto di roccia irregolare, 2,5–3,2 m, sommità sconnessa | 119 (a sinistra), Cortile interno | da foto; altezza stimata |
| Rudere a fasce | Muro senza tetto in pietra e fasce di mattoni, due archi e una nicchia, sommità frastagliata, lungo il lato sud della corte | 112, Cortile interno | materiale e forma da foto; posizione stimata |
| Facciate sulla corte | Muro nord con due finestre ogivali e un arco, muro est con finestre ogivali e due portali ad arco | 119, 112, Cortile interno | da foto; posizioni stimate |
| Scarpata | Basamento a scarpa su tutto il perimetro, inclinato di 20° dalla verticale (il LiDAR dà 70–76° sui muri), bordato da un cordolo in pietra. Ogni colonna da 0,85 m si ferma dove la scarpata incontra il terreno e ci entra di 0,7 m; agli angoli convessi un ventaglio di colonne gira attorno senza punte | vista aerea, 3484, `Wlm2017castello_5809`, 135 | inclinazione dal LiDAR; altezza data dal terreno del gioco |
| Annesso nord-est | Blocco con terrazza a circa −1,3 m, parapetto basso, portale ad arco acuto e feritoie, raccordato da un muro quasi fino all'angolo del blocco est | vista aerea, 135, 133 | sagoma dall'EUBUCCO `10d8a800217e4421-1`; dettagli stimati |
| Muro del piazzale nord | Muro merlato con porta ad arco acuto allineata alla strada, angolo nord-ovest ridotto a rudere, muro ovest più basso | 133 (muro merlato e porta), vista aerea (muri merlati in basso a destra), 03 (arco acuto) | forma da foto; posizione stimata |
| Strada di accesso | Ciottoli con due fasce scure, muretti a secco in pietra tonda, dal tornante a est fino alla porta | 3484, 133 | da foto; tracciato dai dati OSM del gioco |

Il tetto del blocco ovest e quello del blocco est, gli abbaini e le piccole aperture secondarie non sono distinguibili con certezza nelle foto: sono ricostruzioni compatibili con le viste da nord (131, 133), da est (135) e dall'alto.

## Altezze (dal LiDAR)

Sul piano della corte (y = 0, 384,0 m), medie sulle falde e sulle terrazze del LiDAR a 1 m (ultimo ritorno): ala nord ovest da 10,2 a 13,2 m (falda unica), portico da 10,4 m alla gronda a 13,4 m al colmo, esteso a est fino a x = 3,4; torre con le due grandi finestre da 11,3 m a nord a 15,6 m al colmo (x −0,3…6,6, colmo a z = −24,5), terrazza a est di essa 10,3 m; ala est 9,3 m con il parapetto a 9,9 m; ala sud 9,5 m; torre ottagonale 10,1 m; muro ovest della corte 1,5–2 m; annesso a nord 1,2 m sopra la corte. Scarto mediano dal LiDAR sul corpo principale 0,3 m, medio 1,3 m (2,2 m con la fascia centrale dell'ala est, vedi i limiti).

Il LiDAR è del 2009–2014 e non mostra l'ascensore né il lucernario sull'ala est: restano come nelle foto di oggi (ascensore 14,4 m), perché la realtà attuale prevale sul rilievo.

## Materiali

Il pietrame irregolare delle mura e il prato della corte usano [texture fotografiche](materiali.md). Il lucernario della terrazza ha una griglia di montanti e due controventi diagonali. Le tre texture da 512 px generate su canvas in `src/castle/stone.ts` coprono gli altri tipi di muratura e pavimentazione.

- Conci regolari color sabbia chiara per spigoli, stipiti, ghiere, cornici e i piani delle terrazze.
- Pietrame con fasce di mattoni per i ruderi e per le toppe di restauro sul muro est.
- Ciottoli grigi per la strada di accesso.

Le tegole usano `surface('roof')` con tinta 0xccab93 (0xc2a38d sulla falda ovest) e `weather(…, 'tiles')`, la muratura `weather(…, 'plaster')`, come le case del centro. La luminosità sale con la quota, i piedi dei muri sono più scuri e verdastri.

## Dintorni (entro circa 60 m)

Il [modello del pendio](../src/castle/terraces.ts) segue la [foto di Benjamin Smith dell’8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_Castello_Normanno-Svevo_-_2.jpg) (CC BY-SA 4.0). Sotto la torre ottagonale il muro di sostegno gira da sud a est. La base segue il terreno del gioco e la quota superiore segue il versante a monte. Spessore al piede di 88 cm, ripiano largo fino a 1,65 m, vegetazione e posizione dei cinque lampioni con braccio ad anello sono stime. La sagoma della torre e la scarpa restano quelle precedenti.

La strada segue per circa 174 m i lati est e nord e per altri 39 m sale alla porta del piazzale. Le foto [133](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_133.jpg) e [136](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_136.jpg) di Superchilum (1° maggio 2022, CC BY-SA 4.0) mostrano la stessa salita a nord. Si vedono i ciottoli e due fasce scure, larghe circa 44 cm nel modello. Il muretto sul lato a monte segue la pendenza, quello sull’altro lato accompagna l’ultimo tratto. L’altezza dei muri e il profilo delle curve restano approssimati.

[Prima e dopo sotto la torre](volo/scale-castello-torre.jpg) · [Prove sulla salita](places/scale-terrazze.md)

## Collisioni

Le sagome di collisione seguono piattaforma, ali, terrazze, torri, rudere, passerella e muri del piazzale. Nel vano centrale la collisione aerea segue la copertura e si cammina sul pavimento fino al portone. Nella corte si può volare sopra la piattaforma bassa (+0,6 m). Su 696 punti del prato, 642 hanno quota di collisione 0,6 m. Gli altri 54 sono a meno di 1,3 m dal rudere, dall’ascensore o dai muri.

I muretti, i pali e il muro di sostegno hanno ingombri propri. Il piano di cammino usa gli stessi triangoli della strada. Le due fasce di pietra scura sono suddivisioni di quei triangoli.

Impalcato, pianerottolo, gradini e pavimento del portico forniscono le quote pedonali. Il modello sostituisce geometria e appoggio del ponte OSM `1271724653`. Il controllo in Node verifica la quota sulla passerella e sotto il portico.

Le foto [127](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_127.jpg) e [137](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_137.jpg) di Superchilum (1° maggio 2022, CC BY-SA 4.0) mostrano il tono dell’impalcato e il parapetto metallico. Fra le coordinate locali z −41,6 e −35,55 m il modello distingue sedici pannelli. Il materiale e la distanza fra i giunti restano incerti.

Nella stessa serie la [vista frontale](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_01.jpg) mostra i parapetti delle arcate laterali e la [volta](https://commons.wikimedia.org/wiki/File:Castello_Normanno-Svevo_Cosenza_02.jpg) permette di distinguere la lunetta sopra il portone liscio. La profondità della volta interna e la sagoma degli architravi restano approssimate. Nel confronto fotografico i tentativi di ricostruirle aggiungevano rientri e sporgenze troppo evidenti. [Confronto dalla passerella](volo/campagna-castello-cammino.jpg).

Il confronto dalla passerella usa la posa `castello-arcate`, stimata dalle aperture e dalla gronda. [Prima](volo/castello-isonzo/castello-prima.jpg) · [Dopo](volo/castello-isonzo/castello-dopo.jpg)

## Costi

Prima dell’unione delle mesh, il Castello completo di strada e pendio passa da 10.186 triangoli in `cee5a76` a 14.796. Le mesh rimangono sette. Gli arbusti entrano nel sistema di vegetazione della città. [Misure in volo](prova-di-volo.md#scale-e-terrazzamenti)

## Limiti

- La sagoma fuori dal castello (la Cittadella a ovest, il rivellino, la strada di accesso originale) non è modellata: nelle foto utilizzate non si vede abbastanza.
- Le aperture sono applicate sul muro con riquadri e pannelli scuri: hanno poca profondità, tranne il portico e il rudere a fasce, che sono fori veri nella muratura.
- Il tetto del blocco ovest e quello del blocco est sono ricostruiti da viste parziali. I volti interni, le volte e i locali sotterranei non esistono.
- I colori seguono foto con luce e stagioni diverse; non sono stati verificati sul posto.
- La scarpata riprende l'aspetto, non il rilievo: il terreno del gioco ha celle da 5 m, e il LiDAR mostra un fossato stretto (3 m) ai piedi dei muri ovest e sud che le celle non rendono.
- Nel LiDAR la fascia centrale dell'ala est (x 5…11, z −6…31) è a 384,6 m, cioè 4,5 m sotto le sommità dei muri: la sala era senza tetto, oppure il tetto è un vetro che i raggi attraversano. Nel gioco c'è la terrazza con il lucernario delle foto: è la differenza maggiore rimasta (media 7,5 m su circa 220 m²).
- Il rudere a fasce nel LiDAR è basso (fino a 3 m, 6,5 m solo accanto all'ascensore). Posizione e altezza restano quelle delle foto.
- Il terreno dentro le sagome EUBUCCO del castello (`10d8a800217e4421-0` e `-1`) è riempito dai bordi da `scripts/terrain.py` e scende fino a 3 m sotto il suolo del LiDAR (384,6 m sotto l'ala est). Non si vede, perché i volumi del modello partono più in basso, ma `terrain.py` dovrebbe escludere quelle due sagome dalla maschera (il DTM comprende già il basamento).

## Provato

`npm run build` senza errori di tipo; `npm run check:world` (restano quattro prove di altri incarichi: lampioni, passeggiata, ponti); `npm run check:flight` (collaudo desktop e touch emulato superato). Viste del volo guidato a 52, 60, 63, 68, 75, 82 e 90 s e dall'alto, da nord e da est, controllate a occhio; confronti con le foto 131, 133, 135, `Cosenza_castello_normanno_svevo_1` e `Castello_vista_aerea`. Scarti dal LiDAR con `scripts/heights.py`. Nessuna prova su telefono.
