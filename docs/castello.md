# Castello normanno-svevo

Sorgente: `src/castle.ts` (ingresso `addCastle(scene, ground)`), con `src/castle/stone.ts` (tele di muratura disegnate su canvas), `src/castle/batch.ts` (raccolta dei triangoli per materiale) e `src/castle/build.ts` (primitive: prismi, lastre con fori, archi).

## Sistema di riferimento

Origine del gruppo (−77; 346), ruotato di 11° come la [sagoma OSM 1271724657](https://www.openstreetmap.org/way/1271724657). Nelle coordinate locali del modello x è circa est, z circa sud, y = 0 è il piano della corte (360,2 m, 4,8 m sopra il terreno campionato all'origine). Il lato nord del castello guarda a circa −11° dal nord vero.

La pianta è la sagoma OSM riportata in locale (verificata con i vertici):

| Parte | Estensione locale (x; z) |
|---|---|
| Ala nord | −24,2…19,2; −36,3…−12,3 |
| Corte aperta a ovest | −24…3,4; −12,3…19,1 (circa 27 × 31 m) |
| Ala est | 3,4…16,7; −20,2…30,5 |
| Ala sud | −22,8…12,4; 19,1…34,6 |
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
| Ingresso | Portico con tre arcate sulla facciata nord, in mezzo (x −12,3…−0,3). Arcate luce 2,9 m, chiave a 5,25 m, piedritti e ghiere in pietra da taglio, tre finestre con stipiti in mattoni sopra. | `Castello_Normanno_Svevo_Cosenza_131`, `CASTELLO_NORMANNO_SVEVO_COSENZA` (notturna), `Castello_vista_aerea` | numero e forma da foto; misure stimate |
| Passerella | Impalcato in legno piano da 7 m sopra il fossato, parapetti in acciaio, scalinata di 18 gradini verso il piazzale | 131 (passerella e ringhiere), vista aerea | passerella da foto; scalinata e quote stimate |
| Blocco est del lato nord («torre con le due grandi finestre») | A est del portico, sporge di 1,7 m (gradino della sagoma OSM), due finestre grandi sul fronte nord e due sul fronte est, tetto a due falde con colmo est-ovest e timpano a est, resto a terrazza con parapetto | 131 (a sinistra, finestre moderne), 133, `Castello_Normanno_Svevo_Cosenza_135` e `Cosenza_castello_normanno_svevo_1` (finestre viste da est), vista aerea | volume da foto; tetto e quote stimati |
| Blocco ovest del lato nord | A ovest del portico, tetto a una falda che scende verso ovest, finestre piccole, muro nord e sud con sommità inclinata | 131 (a destra), 119 (a sinistra, muro con coronamento inclinato) | forma da foto; altezze stimate |
| Tetto del portico | Due falde con colmo est-ovest, gronda più bassa dei blocchi vicini (circa 1,4 m sotto il blocco est) | 131, 133 | gronda da foto; pendenza stimata (circa 15°) |
| Torre ottagonale | A sud-est, ottagono irregolare come nella sagoma OSM, in conci di pietra da taglio, cornicione sporgente, tre feritoie, più alta di circa 2 m dell'ala est | `Wlm2017castello_3484`, 135, `Cosenza_castello_normanno_svevo_1`, `Castello_Svevo1` | posizione da OSM e foto; quota stimata |
| Ala est | Muro lungo con otto nicchie ad arco e finestre strette in alto, terrazza piana con parapetto e ringhiera in acciaio, grande lucernario a losanghe | 135, `Castello_Svevo1`, 112 (ringhiera), vista aerea (terrazze grigie, lucernario) | nicchie da foto, numero e passo stimati; lucernario da foto, posizione stimata |
| Ala sud | Massa piena con terrazza piana e parapetto, feritoie sul fronte sud | 112, vista aerea, `Colle_del_Castello_Svevo_panoramio` | stimata |
| Torre dell'ascensore | Parallelepipedo intonacato color sabbia, 3,8 × 3,8 m, striscia vetrata, sale a 14,4 m sul lato nord dell'ala sud | 112, vista aerea | forma da foto; posizione stimata |
| Corte | Prato aperto a ovest, camminamento lastricato lungo l'ala est, cordolo di pietra, un albero | 119, `Cosenza_Cortile_interno_del_Castello_Svevo` | da foto; albero e camminamento stimati |
| Muro ovest della corte | Parapetto di roccia irregolare, 2,5–3,2 m, sommità sconnessa | 119 (a sinistra), Cortile interno | da foto; altezza stimata |
| Rudere a fasce | Muro senza tetto in pietra e fasce di mattoni, due archi e una nicchia, sommità frastagliata, lungo il lato sud della corte | 112, Cortile interno | materiale e forma da foto; posizione stimata |
| Facciate sulla corte | Muro nord con due finestre ogivali e un arco, muro est con finestre ogivali e due portali ad arco | 119, 112, Cortile interno | da foto; posizioni stimate |
| Scarpata | Basamento a scarpa su tutto il perimetro, inclinazione circa 52°, bordato da un cordolo in pietra, sprofondato di 0,7 m nel terreno | vista aerea, 3484, `Wlm2017castello_5809`, 135 | forma da foto; altezza data dal terreno del gioco |
| Annesso nord-est | Blocco con terrazza a circa −1,3 m, parapetto basso, portale ad arco acuto e feritoie, raccordato da un muro quasi fino all'angolo del blocco est | vista aerea, 135, 133 | sagoma dall'EUBUCCO `10d8a800217e4421-1`; dettagli stimati |
| Muro del piazzale nord | Muro merlato con porta ad arco acuto allineata alla strada, angolo nord-ovest ridotto a rudere, muro ovest più basso | 133 (muro merlato e porta), vista aerea (muri merlati in basso a destra), 03 (arco acuto) | forma da foto; posizione stimata |
| Strada di accesso | Ciottoli con due fasce scure, muretti a secco in pietra tonda, dal tornante a est fino alla porta | 3484, 133 | da foto; tracciato dai dati OSM del gioco |

Il tetto del blocco ovest e quello del blocco est, gli abbaini e le piccole aperture secondarie non sono distinguibili con certezza nelle foto: sono ricostruzioni compatibili con le viste da nord (131, 133), da est (135) e dall'alto.

## Altezze (stime)

Sul piano della corte (y = 0): ala nord 10,4 m alla gronda del portico, 13,4 m al colmo; blocco est 11,8 m alla gronda, 14 m al colmo; blocco ovest da 9,3 a 12,3 m; ala est 9,7 m al parapetto, 10,7 m alla ringhiera; ala sud 10,1 m; torre ottagonale 12,35 m; torre dell'ascensore 14,4 m; muro ovest della corte 2,5–3,2 m. La scarpata arriva da −0,15 m fino a 7–9 m sotto, secondo il terreno: lato est 7–9 m, lato nord 3–4 m. Le altezze sono ricavate dal rapporto con le arcate e le finestre nelle foto 131, 133 e 135 (±1,5 m) e non da un rilievo.

## Materiali

Il pietrame irregolare delle mura e il prato della corte usano [texture fotografiche](materiali.md). Il lucernario della terrazza ha una griglia di montanti e due controventi diagonali. Le tre texture da 512 px generate su canvas in `src/castle/stone.ts` coprono gli altri tipi di muratura e pavimentazione.

- Conci regolari color sabbia chiara per spigoli, stipiti, ghiere, cornici e i piani delle terrazze.
- Pietrame con fasce di mattoni per i ruderi e per le toppe di restauro sul muro est.
- Ciottoli grigi per la strada di accesso.

Le tegole usano `surface('roof')` con tinta 0xccab93 (0xc2a38d sulla falda ovest) e `weather(…, 'tiles')`, la muratura `weather(…, 'plaster')`, come le case del centro. La luminosità sale con la quota, i piedi dei muri sono più scuri e verdastri.

## Dintorni (entro circa 60 m)

Strada di accesso con ciottoli e fasce scure: 167 m lungo il lato est e nord, più 39 m fino alla porta del piazzale. Muretto a secco sul lato verso il castello lungo tutta la strada, su entrambi i lati nell'ultimo tratto verso la porta. Piazzale nord con scalinata, muro merlato e rudere d'angolo. Il terreno non è stato modificato: la scarpata si adatta alla quota campionata e finisce 0,7 m sotto di essa. I muretti seguono il terreno e non hanno collisione (sono più bassi di 1,2 m, il drone vola almeno 2,5 m sopra il suolo).

## Collisioni

Venti sagome in `solids`, tutte con la stessa quota della geometria visibile (±0,5 m): piattaforma e scarpata a +0,6 m, tre corpi dell'ala nord (portico incluso), blocco est (colmo e terrazza), ala est con ringhiera, ala sud, torre dell'ascensore, torre ottagonale, rudere a fasce, muro ovest, passerella e scalinata, annesso, muri del piazzale (porta lasciata libera). La corte resta libera: nessuna sagoma copre il prato oltre la piattaforma bassa (+0,6 m), cioè il drone può entrarvi a 2,1 m dal prato. Verificato con un controllo a parte, non salvato nel repository: su 696 punti del prato 642 hanno quota di collisione 0,6 m; gli altri 54 sono a meno di 1,3 m dal rudere, dall'ascensore o dai muri.

## Costi

| | Prima | Dopo |
|---|---|---|
| Mesh (chiamate di disegno) | 3 | 7 (pietrame, conci, fasce di mattoni, ciottoli, tegole, prato, tinte unite) |
| Triangoli | 7.644 | 6.324 |

Limite: 8 mesh e 20.000 triangoli. Il numero di triangoli è stampato da un controllo in Node, non è nel collaudo del repository.

## Limiti

- La sagoma fuori dal castello (la Cittadella a ovest, il rivellino, la strada di accesso originale) non è modellata: nelle foto utilizzate non si vede abbastanza.
- Le aperture sono applicate sul muro con riquadri e pannelli scuri: hanno poca profondità, tranne il portico e il rudere a fasce, che sono fori veri nella muratura.
- Il tetto del blocco ovest e quello del blocco est sono ricostruiti da viste parziali. I volti interni, le volte e i locali sotterranei non esistono.
- I colori seguono foto con luce e stagioni diverse; non sono stati verificati sul posto.
- La scarpata riprende l'aspetto, non il rilievo: il terreno del gioco ha celle da 5 m.

## Provato

`npm run build` senza errori di tipo; `npm run check:world` (7 prove superate); `npm run check:flight` (collaudo desktop e touch emulato superato). Viste del volo guidato a 52, 60, 63, 68, 75, 82 e 90 s e viste `castello-nord=-85,379,250,176,-10` e `da-lontano=30,291,-241,190,3` controllate a occhio; confronti con le foto 131, 133, 135, `Cosenza_castello_normanno_svevo_1` e `Castello_vista_aerea`. Nessuna prova su telefono.
