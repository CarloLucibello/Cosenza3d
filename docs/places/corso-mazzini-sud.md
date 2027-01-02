# Corso Mazzini sud, da Viale Trieste a Via Adige

Dodici isolati EUBUCCO divisi in 67 palazzi (`src/corso/sud.ts`, generati da `src/corso/palazzo.ts`) più i particolari che il generatore non sa fare (`src/corso/sud-dettagli.ts`: lame bianche e fascia grigia della banca, pilastri, pensiline, loggia e terrazza del palazzo giallo, gabbie di balconi della soletta bianca, toppa di mattoni della casa di mattoni, antenna, lesene, fregi e mensole del palazzo crema). Negozi e tavoli del tratto fotografato il 28 e il 31 dicembre 2026 sono in `src/corso/negozi.ts` e `src/corso/tavoli.ts`. All’angolo con via Adige le vetrine e i particolari delle facciate sono in `src/corso/adige.ts`, i tavolini e gli ombrelloni in `src/corso/dehors.ts`. Fra via Conforti e via Piave le vetrine, le insegne e i vasi sui balconi sono in `src/corso/conforti.ts`. Luogo in `src/places/corso-sud.place.ts`. Il modello ravvicinato conta circa 114.000 triangoli sul computer e 75.200 sul telefono, prima della suddivisione in blocchi. `b7397bb978034285-0` (piedistallo della testa di Modigliani, 22 m²) e `c946b80f704c4538-0` (pavimentazione con fioriere nell'ortofoto 2025) non sono edifici e sono esclusi dai dati.

## Fonti

| Fonte | Autore, licenza | Data |
|---|---|---|
| [Cosenza - Corso Mazzini - 4](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_4.jpg) | Benjamin Smith, CC BY-SA 4.0 | 8 mar 2026 |
| [Cosenza - Corso Mazzini - 2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_2.jpg) | Benjamin Smith, CC BY-SA 4.0 | 8 mar 2026 |
| [CORSO MAZZINI Cosenza NOVEMBRE 2019](https://commons.wikimedia.org/wiki/File:CORSO_MAZZINI_Cosenza_NOVEMBRE_2019.jpg) | Lupo silano 1914, CC BY-SA 4.0 | nov 2019 |
| [Webcam Cosenza](https://www.skylinewebcams.com/webcam/italia/calabria/cosenza/cosenza.html), fotogramma | SkylineWebcams, solo riferimento | 25 mar 2022 |
| Cinque foto serali fra Viale Trieste e Via Piave | contributo privato `C3D-6E04C968` | 28 dic 2026 |
| Sei foto della casa rosa e del Bulldog | contributo privato `C3D-0E06E8B8` | 31 dic 2026 |
| Quattordici foto del Corso tra via Adige e via Paul Harris | contributo privato `C3D-FD1F71F3` | 31 dic 2026 |
| Ventuno foto del Corso da via Isonzo a via Piave | contributo privato `C3D-8B803D54` | 31 dic 2026 |
| Nome sull’insegna della pizzeria, leggibile in parte nelle foto 12 e 14 | [Elenco dei locali convenzionati, FAILP](https://failp.it/wp-content/uploads/2026/06/Buoni-Pasto-domande-frequenti-sul-servizio.pdf) | giu 2026 |
| Veduta aerea | vedi [Corso Mazzini](corso-mazzini.md) | 10 ott 2025 |

Le foto non sono nel repository.

## Misurato, stimato

- **Misurato** (camera di `Cosenza_Corso_Mazzini_4` ricostruita su undici spigoli, le gronde del LiDAR e tre oggetti a terra: (−320,0, −642,6), azimut 338,7°, focale di 36 mm; scarto entro 35 px su 3840 per i muri, 40–95 px per gli oggetti lontani): ordine, posizione e altezza dei palazzi dei due lati; zoccoli di 5-6 m e piani di 4,2-4,4 m nelle case vecchie, 3,0-3,5 m in quelle moderne; la testa di Modigliani (2,27 m nella guida) risulta alta 2,20 m, il piedistallo 1,15 m.
- **Contato in foto**: campate e piani di banca (8 vetrine, 16 intervalli fra le lame, 4 piani), casa di mattoni (5 campate, 2 piani), casa verde chiaro (5 campate, 2 piani), torre olivastra (9, 7 piani), soletta bianca (6 piani, terra compreso), palazzo giallo (quattro colonne di balconi, tre piani sopra i negozi), palazzi bianco e ocra (webcam), due case dell’isola (foto di novembre 2019 e dicembre 2026).
- **LiDAR 2009-2014**: gronda e tetto di ogni palazzo e i corpi interni (divisi lungo il rilievo, nomi con «corpo N»). Il corpo che nei dati era «bassi interni» a est è alto 22 m, la soletta bianca a 22–23 m per 51 m di fronte, il palazzo giallo a 16,6 m con la terrazza a 13 m negli ultimi 4 m a sud, e la torre olivastra a 22 m (6 piani invece di 7).
- **Raddrizzato dalle foto del 28 dicembre 2026** (camera a 1,5 m, 1440 × 2560 px, errore di qualche decimetro): palazzo crema `faaf…`, un solo edificio con 51 m di fronte sul Corso. Piano terra di 5,3 m e tre piani di 4,35 m, finestre di 1,2 m, balconi larghi 3,1 m, lesene, fregi, mensole e pluviali. A nord della lesena a 15,5 m le ringhiere sono chiare e le persiane scure.
- **Negozi e tavoli, dalle stesse foto**: porte, vetrine, tende e insegne del palazzo crema e della casa gialla, nove tavoli da birreria con panche e il tavolo alto con quattro sgabelli davanti al pub, con errore di qualche decimetro. Tavoli e panche sono lunghi circa 1 m e larghi 0,5 e 0,25 m. Legno, ferro verde e plastica stanno su una sola texture dipinta, non ricavata dalle foto. Le posizioni dei tavoli sono aggiornate con le foto del 31 dicembre. Luminarie, addobbi e tappeto rosso non ci sono, volti e marchi sui manifesti sono omessi.
- **Stimato**: fronte ovest di `24325a…` (75 m), palazzo crema nel tratto fra 21 e 29 m dallo spigolo nord e su Viale Trieste, colori diurni dello stesso palazzo, dei negozi e dei tavoli (le foto sono serali), i due negozi a 8 e 11 m a sud della lesena e la merce nelle vetrine, l'insegna «CARUSO», in parte coperta dai rami, e le scritte della lavagna, che nella foto riportano marchi, le finestre della soletta bianca nascoste dalle gabbie e il tratto più interno del suo fianco sud, i negozi dei palazzi giallo e bianco fuori campo, tutti i corpi interni, le finestre sulle traverse oltre i tratti visibili e i colori dei palazzi non fotografati.
- **Ipotesi**: altezza della torre olivastra (22-30 m, messa 25,8).

## Il lato est riletto il 30 dicembre 2026

La vecchia posa della foto 4 abbinava il palazzo giallo all'isolato sbagliato: sul lato est tutto era spostato di un isolato, con scarti di 220–517 px. Con la posa nuova gli spigoli tornano e le altezze coincidono con il LiDAR. Da Via Piave verso nord ci sono:

| Tratto (z) | Palazzo | LiDAR | Letto in foto 4 |
|---|---|---|---|
| −655 → −678 | Casa chiara con balconi in ferro | gronda 13 m | spigolo a destra, sottofondi dei balconi |
| −683 → −706 | Palazzo giallo con logge | tetto 16,6 m, terrazza 13 m | quattro colonne di balconi fra pilastri chiari, pensiline, loggia bianca d'angolo, terrazza con ringhiera |
| −719 → −767 | Soletta bianca | tetto 22–23 m | due gruppi di balconi chiusi in gabbie di cemento, a 3,5–14 e 28–40 m dallo spigolo sud; angolo sud cieco |
| −766 → −789 | Casa ocra a tre piani | colmo 17 m | solo la sagoma |

## Corso Mazzini al civico 104 e all’angolo con via Adige

L’invio `C3D-FD1F71F3` comprende quindici scatti. Quello riservato alla verifica è escluso dalla ricostruzione. Gli altri quattordici, scattati il 31 dicembre verso le 15:22, coprono entrambi i lati del Corso. Il numero sul portone e lo spigolo in comune con OVS collocano il fronte principale sulla casa ocra a sud di via Paul Harris. Il codice della sagoma è `71ed074ebcb84efe-0:10`.

Per stimare le inquadrature ho fatto coincidere i punti in comune fra foto successive, gli spigoli e le gronde. Il campo verticale stimato è di 61,2°. Per rivedere il portone, la posa della foto 3 è `(-366.75, 232.64, -773.51, 68.18, 21.02)`. Per la pasticceria, quella della foto 11 è `(-366.67, 232.62, -773.69, 254.82, 21.94)`. Le catture qui sotto allargano la vista ai negozi vicini.

**Lato est.** Le foto 2–6 mostrano cinque campate sui 24,15 m della casa ocra. Dal lato di via Paul Harris gli assi delle aperture cadono a circa 2,8, 7,6, 11,7, 15,9 e 21 m. Sopra l’arco del 104 si alternano una finestra, un balcone e una finestra. Ai lati i balconi sporgono ai primi due piani. All’ultimo piano il ferro è a filo del muro. Le foto 4 e 7 mostrano la fila di logge sopra OVS, le tapparelle chiare fra le due file di balconi e le insegne Unipol.

**Lato ovest.** Nelle foto 9–11 e 14 si contano due piani sopra la pasticceria. Il balcone sopra Le Plaisir è isolato, quello sopra il negozio di telefonia gira su via Adige. Le foto 12 e 13 mostrano i balconi e le fasce grigie sopra Gentile e Vanity Pizza. Le foto mostrano anche le lampade a globo, gli ombrelloni e le file di tavolini.

**Stime.** Le quote di riferimento delle gronde restano 16,85 m per la casa ocra e 13,99 m per la casa rosa. La ripartizione in altezza, la profondità delle logge e delle vetrine, i colori, la merce esposta e la posizione degli arredi coperti in parte dai passanti sono approssimati. Gli interni sono disegnati. Sul tratto sud lo scarto mediano rispetto al LiDAR resta di −0,02 m e lo scarto assoluto medio di 1,72 m.

| Prima | Dopo |
|---|---|
| ![Le sei aperture del vecchio modello](../volo/corso-104-prima.jpg) | ![Il portone del 104 fra le vetrine](../volo/corso-104-dopo.jpg) |
| ![La casa rosa con tre piani sopra i negozi](../volo/corso-adige-prima.jpg) | ![Le Plaisir e i due balconi che girano su via Adige](../volo/corso-adige-dopo.jpg) |

## Fra via Isonzo e via Piave

Le foto delle traverse e i confronti degli angoli con via Monte Santo sono nella [scheda di via Piave](via-piave.md).

Dell’invio `C3D-8B803D54` ho usato i ventuno scatti del 31 dicembre disponibili per la ricostruzione. Tre scatti restano riservati alla verifica. I punti comuni tra foto adiacenti permettono di stimare le direzioni di ripresa. Le viste del primo gruppo partono da circa `(-342, 232.8, -705.3)` e quelle all’altezza della banca da circa `(-329, 232.8, -680)`.

**Via Isonzo.** Le foto 4–7, 9–11 e 14 correggono il conteggio della vista da lontano. Nella casa ocra a sud della traversa ci sono cinque campate e due file di balconi. Il portone ad arco sta fra due vetrine scure e le due di Eddicott. Nella casa chiara di fronte i balconi si alternano alle finestre con persiane scure sopra Cento50. Le gronde restano a 14,50 e 12,90 m.

Nella segnalazione `C3D-79E7433A` i mattoni a vista sul fianco della casa ocra spuntavano fra le tegole. Come nella foto 4 di Benjamin Smith, ora restano sotto la gronda, vicino allo spigolo sul Corso. La parte senza intonaco misura circa 2,9 × 2,5 m e lo sporto orizzontale sopra la cornice circa 1,4 m. Entrambe le misure sono stime.

**Verso via Piave.** Nelle foto 1–3 le insegne della libreria precedono quelle della BNL, che girano su via Conforti. Sul fianco della banca si vedono due gruppi di balconi. Le foto 12–13 e 18–22 mostrano l’ottico, le vetrine di Zuiki e Callipo, le mensole chiare e le ringhiere. Nel palazzo sul lato opposto di via Piave si vedono anche gli archi sulla traversa. Le foto 4 e 5 permettono di stimare la posizione di cinque dissuasori in acciaio, alti circa 94 cm.

**Via Livenza.** La fascia dietro le lame bianche di Intesa Sanpaolo prosegue sull’ultimo tratto prima dell’angolo. Nelle foto 14, 15 e 17 occupa un solo piano. Sopra si contano tre file di finestre con le tapparelle color cotto. La divisione delle vetrine, le sporgenze delle lame, la posizione dei vasi e le tinte sono stimate. Le decorazioni natalizie sono escluse.

| Prima | Dopo |
|---|---|
| ![Le due case di via Isonzo con tre file di finestre](../volo/corso-isonzo-prima.jpg) | ![Le due case con due piani sopra i negozi](../volo/corso-isonzo-dopo.jpg) |
| ![Le lame della banca su due piani](../volo/corso-livenza-prima.jpg) | ![La fascia vetrata continua fino all’angolo con via Livenza](../volo/corso-livenza-dopo.jpg) |

Per ripetere le due viste del gioco usa `(-334.5, 233.1, -707, 265, 14)` e `(-321.5, 233.6, -675.7, 218, 16)`, alle 9 del 22 aprile.

## La casa rosa e il Bulldog

Le sei foto del 31 dicembre formano una panoramica. Ho allineato i particolari comuni alle immagini consecutive e usato gli spigoli a terra e le gronde per stimare il punto di scatto `(-291.22, 233.03, -587.65)`. Il campo verticale stimato è di 62,2°. Per ripetere il confronto da nord a sud, gli azimut sono 318,5°, 297,2°, 269,8°, 244,5°, 217,2° e 192,1°.

Le prime due foto mostrano **otto campate** sui 37,46 m della casa rosa (`705a…`) e due sul lato corto. Le finestre del primo piano arrivano quasi a terra. Sopra ci sono due file di balconi con staffe in ferro. Sotto, due serrande e tre archi di fila si affacciano sul Corso. Sul fianco si vede una sola serranda. L’arretramento del corpo sopra la gronda resta incerto e il tetto è quello precedente.

Nelle altre quattro foto si contano **sei campate** sui 29,25 m della casa gialla (`bdc4…`). Il Bulldog è nella quinta, fra il negozio di lampadari e l’ottico. Il piano terra misura circa 4,7 m e i due superiori 4,8 m ciascuno, con la gronda sempre a 14,3 m. L’intonaco prosegue fino allo zoccolo. I conci chiari sono solo sugli spigoli.

Gli assi delle aperture sono ricavati proiettando le foto sui muri. La profondità dei balconi e delle tende, le tinte diurne, il contenuto delle vetrine e la posizione degli arredi restano stime. I tavoli seguono la disposizione del 31 dicembre. Le insegne riportano le parole leggibili. Le decorazioni natalizie e il tappeto rosso sono esclusi.

Le sagome e le quote superiori dei 67 palazzi sono rimaste uguali. Sul terreno del gioco il confronto con il LiDAR restituisce uno scarto mediano di −0,02 m e uno scarto assoluto medio di 1,72 m per l’intero tratto sud.

| Prima | Dopo |
|---|---|
| ![La casa rosa con le vetrine generiche](../volo/corso-rosa-prima.jpg) | ![I due fronti con le serrande, gli archi e le lampade](../volo/corso-rosa-dopo.jpg) |
| ![La casa gialla prima del rilievo](../volo/corso-bulldog-prima.jpg) | ![Il Bulldog fra il negozio di lampadari e l’ottico](../volo/corso-bulldog-dopo.jpg) |

## L’angolo con Via Piave

Il palazzo ocra subito a nord del vicolo, fra il palazzo crema e Via Piave, si affaccia sul Corso lungo il lato 1 di `faaff079c2864a60-0:11`. La lettura delle cinque foto serali nella [PR #116](https://github.com/CarloLucibello/Cosenza3d/pull/116) aveva già segnalato due piani sopra gli archi e ringhiere chiare. Il modello seguiva ancora la lettura della webcam del 2022, con tre file di finestre sopra le vetrine. Il palazzo giallo con logge più a nord è un altro edificio.

Il [fronte sul Corso](../../src/corso/sud.ts) conserva la pianta, il tetto, le collisioni e la gronda a 14,27 m sopra il livello di riferimento. Tolti i 5 m del piano terra, ho diviso lo spazio in due piani uguali. Le cinque campate, il portone centrale, il disegno dei balconi e le tinte diurne sono stime. Le cornici girano sui due spigoli. Le lampade di questo fronte e del palazzo crema sono fissate ai tratti pieni fra le aperture. Anche queste posizioni sono stimate.

| Prima | Dopo |
|---|---|
| ![Tre piani sopra le vetrine squadrate](../volo/corso-sud-piave-prima.jpg) | ![Due piani con ringhiere chiare sopra gli archi](../volo/corso-sud-piave-dopo.jpg) |

Vista da `-308,235,-605,27,9` alle 9 del 22 aprile. Sul settore `corso-sud` il confronto con il LiDAR restituisce gli stessi scarti prima e dopo, con mediana di +0,06 m e media assoluta di 1,72 m. La quota del tetto da sola non risolve il numero di piani.

## Riletto sulle foto il 2 gennaio 2027

- Palazzo ocra d'angolo con via Piave: tende bianche al posto delle persiane, ringhiere bianche, tinta più calda (`C3D-8B803D54`, foto 18 e 21).
- Faccia d'angolo della banca in travertino, balconi verso la via di fuga, dissuasori in acciaio lungo via Piave e via Isonzo (foto 4–6, 14, 15, 20 e 23).
- Fronte verso piazza Mancini: [scheda](piazza-mancini.md).
- Nelle foto del 31 dicembre 2026 non compare nessuna delle sculture fra via Piave e via Isonzo. Erano state tolte per le feste, come conferma chi cura il gioco: nel gioco restano al loro posto.

## Differenze note

- Palazzo crema: la terrazza scavata nel tetto a nord è resa con la sola ringhiera. Le vetrine su Viale Trieste sono generiche.
- Fra Viale Trieste e Via Piave mancano i dissuasori e i vasi grandi. Le panche sono semplificate.
- La posa di `CORSO_MAZZINI_Cosenza_NOVEMBRE_2019` non è riprodotta: da sud-est la composizione è simile (giallo `bdc4…` a sinistra, rosa `705a…` al centro), ma non ho trovato un punto di vista coerente coi contorni EUBUCCO per la faccia di 3 campate del giallo, che in foto è molto obliqua e senza il lato est visibile.
- Le vetrine della banca sono alte 3,8 m, in foto circa 4,4 m.
- Le lame della banca e della soletta sono volumi semplici. Mattoni a vista, terrazze con pergola e locali macchine sono approssimati o mancano.
