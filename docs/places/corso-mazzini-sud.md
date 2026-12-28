# Corso Mazzini sud, da Viale Trieste a Via Adige

Dodici isolati EUBUCCO divisi in 68 palazzi (`src/corso/sud.ts`, generati da `src/corso/palazzo.ts`) più i particolari che il generatore non sa fare (`src/corso/sud-dettagli.ts`: lame bianche e fascia grigia della banca, pensiline del palazzo giallo, lame della soletta bianca, toppa di mattoni della casa di mattoni, antenna, sottofondi verdi dei balconi, lesene, fregi e mensole del palazzo crema). Negozi e tavoli del tratto fotografato il 28 dicembre 2026 sono in `src/corso/negozi.ts` e `src/corso/tavoli.ts`. Luogo in `src/places/corso-sud.place.ts`. Circa 133.000 triangoli sul computer e 98.000 sul telefono, 24 mesh. `b7397bb978034285-0` (piedistallo della testa di Modigliani, 22 m²) e `c946b80f704c4538-0` (pavimentazione con fioriere nell'ortofoto 2025) non sono edifici e sono esclusi dai dati.

## Fonti

| Fonte | Autore, licenza | Data |
|---|---|---|
| [Cosenza - Corso Mazzini - 4](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_4.jpg) | Benjamin Smith, CC BY-SA 4.0 | 8 mar 2026 |
| [Cosenza - Corso Mazzini - 2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_2.jpg) | Benjamin Smith, CC BY-SA 4.0 | 8 mar 2026 |
| [CORSO MAZZINI Cosenza NOVEMBRE 2019](https://commons.wikimedia.org/wiki/File:CORSO_MAZZINI_Cosenza_NOVEMBRE_2019.jpg) | Lupo silano 1914, CC BY-SA 4.0 | nov 2019 |
| [Webcam Cosenza](https://www.skylinewebcams.com/webcam/italia/calabria/cosenza/cosenza.html), fotogramma | SkylineWebcams, solo riferimento | 25 mar 2022 |
| Cinque foto serali fra Viale Trieste e Via Piave | contributo privato `C3D-6E04C968` | 28 dic 2026 |
| Veduta aerea | vedi [Corso Mazzini](corso-mazzini.md) | 10 ott 2025 |

Le foto non sono nel repository. 

## Misurato, stimato

- **Misurato** (camera di `Cosenza_Corso_Mazzini_4` ricostruita su 5 punti noti: circa (-320, -645), azimut 341°, 24 mm, orizzonte a y = 905 px; ±25 px sul campo vicino, ±100 px lontano): ordine, posizione e altezza dei palazzi lungo il lato ovest (banca, casa di mattoni, casa verde chiaro, torre olivastra) e del palazzo giallo e della soletta a est; zoccoli di 5-6 m e piani di 4,2-4,4 m nelle case vecchie, 3,0-3,5 m in quelle moderne; la testa di Modigliani cade a 9,4 m dalla camera (2,27 m di altezza nota), dunque la camera è vicina alla bocca di Via Piave.
- **Contato in foto**: campate e piani di banca (8 vetrine, 16 lame, 4 piani), casa di mattoni (6 campate, 3 piani), casa verde chiaro (5), torre olivastra (9, 7 piani), soletta bianca (6 piani, terra compreso), palazzo giallo, palazzi bianco e ocra (webcam), due case dell'isola (foto di novembre 2019).
- **LiDAR 2009-2014**: gronda e tetto di ogni palazzo e i corpi interni (divisi lungo il rilievo, nomi con «corpo N»). Il corpo che nei dati era «bassi interni» a est è alto 22 m, la soletta BNL arriva a 17 m (cinque piani di circa 2,65 m sopra i negozi, come in foto) e la torre olivastra a 22 m (6 piani invece di 7).
- **Raddrizzato dalle foto del 28 dicembre 2026** (camera a 1,5 m, 1440 × 2560 px, errore di qualche decimetro): palazzo crema `faaf…`, un solo edificio con 51 m di fronte sul Corso. Piano terra di 5,3 m e tre piani di 4,35 m, finestre di 1,2 m, balconi larghi 3,1 m, lesene, fregi, mensole e pluviali. A nord della lesena a 15,5 m le ringhiere sono chiare e le persiane scure.
- **Negozi e tavoli, dalle stesse foto**: porte, vetrine, tende e insegne del palazzo crema e della casa gialla, nove tavoli da birreria con panche e il tavolo alto con quattro sgabelli davanti al pub, con errore di qualche decimetro. Tavoli e panche sono lunghi circa 1 m e larghi 0,5 e 0,25 m. Legno, ferro verde e plastica stanno su una sola texture dipinta, non ricavata dalle foto. I tavoli si spostano: la disposizione è quella di quella sera. Luminarie, addobbi e tappeto rosso non ci sono, volti e marchi sui manifesti sono omessi.
- **Stimato**: fronte ovest di `24325a…` (75 m), palazzo crema nel tratto fra 21 e 29 m dallo spigolo nord e su Viale Trieste, colori diurni dello stesso palazzo, dei negozi e dei tavoli (le foto sono serali), i due negozi a 8 e 11 m a sud della lesena e la merce nelle vetrine, l'insegna «CARUSO», in parte coperta dai rami, e le scritte della lavagna, che nella foto riportano marchi, fronte di `71ed…` (75 m), tutti i corpi interni e i lati su altre strade (finestre generiche); colori dei palazzi non fotografati.
- **Ipotesi**: l'angolo sud-ovest del palazzo giallo sta circa 14 m più a nord della punta del contorno EUBUCCO (misurato in foto 4), e la punta è occupata dal palazzo bianco a due piani; annesso basso con terrazza sotto la soletta bianca; altezza della torre olivastra (22-30 m, messa 25,8).

## L’angolo con Via Piave

Il palazzo ocra subito a nord del vicolo, fra il palazzo crema e Via Piave, si affaccia sul Corso lungo il lato 1 di `faaff079c2864a60-0:11`. La lettura delle cinque foto serali nella [PR #116](https://github.com/CarloLucibello/Cosenza3d/pull/116) aveva già segnalato due piani sopra gli archi e ringhiere chiare. Il modello seguiva ancora la lettura della webcam del 2022, con tre file di finestre sopra le vetrine. Il palazzo giallo con logge più a nord è un altro edificio.

Il [fronte sul Corso](../../src/corso/sud.ts) conserva la pianta, il tetto, le collisioni e la gronda a 14,27 m sopra il livello di riferimento. Tolti i 5 m del piano terra, ho diviso lo spazio in due piani uguali. Le cinque campate, il portone centrale, il disegno dei balconi e le tinte diurne sono stime. Le cornici girano sui due spigoli. Le lampade di questo fronte e del palazzo crema sono fissate ai tratti pieni fra le aperture. Anche queste posizioni sono stimate.

| Prima | Dopo |
|---|---|
| ![Tre piani sopra le vetrine squadrate](../volo/corso-sud-piave-prima.jpg) | ![Due piani con ringhiere chiare sopra gli archi](../volo/corso-sud-piave-dopo.jpg) |

Vista da `-308,235,-605,27,9` alle 9 del 22 aprile. Sul settore `corso-sud` il confronto con il LiDAR restituisce gli stessi scarti prima e dopo, con mediana di +0,06 m e media assoluta di 1,72 m. La quota del tetto da sola non risolve il numero di piani.

## Differenze note

- Palazzo crema: la terrazza scavata nel tetto a nord è resa con la sola ringhiera. Le vetrine su Viale Trieste sono generiche.
- Fra Viale Trieste e Via Piave mancano gli alberelli giovani, i dissuasori e i vasi grandi. I lampioni a globo hanno un braccio dritto, in foto è a ricciolo, e le panche sono più semplici.
- La posa di `CORSO_MAZZINI_Cosenza_NOVEMBRE_2019` non è riprodotta: da sud-est la composizione è simile (giallo `bdc4…` a sinistra, rosa `705a…` al centro), ma non ho trovato un punto di vista coerente coi contorni EUBUCCO per la faccia di 3 campate del giallo, che in foto è molto obliqua e senza il lato est visibile.
- Le vetrine della banca sono alte 3,8 m, in foto circa 4,4 m.
- Le lame della banca e della soletta sono volumi semplici; mattoni a vista, sottofondi verdi, terrazze con pergola e locali macchine sono approssimati o mancano.
