# Corso Mazzini sud, da Viale Trieste a Via Adige

Dodici isolati EUBUCCO divisi in 68 palazzi (`src/corso/sud.ts`, generati da `src/corso/palazzo.ts`) più i particolari che il generatore non sa fare (`src/corso/sud-dettagli.ts`: lame bianche e fascia grigia della banca, pensiline del palazzo giallo, lame della soletta bianca, toppa di mattoni della casa di mattoni, antenna, sottofondi verdi dei balconi). Luogo in `src/places/corso-sud.place.ts`. Circa 69.500 triangoli, 10 mesh. `b7397bb978034285-0` (piedistallo della testa di Modigliani, 22 m²) e `c946b80f704c4538-0` (pavimentazione con fioriere nell'ortofoto 2025) non sono edifici e sono esclusi dai dati.

## Fonti

| Fonte | Autore, licenza | Data |
|---|---|---|
| [Cosenza - Corso Mazzini - 4](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_4.jpg) | Benjamin Smith, CC BY-SA 4.0 | 8 mar 2026 |
| [Cosenza - Corso Mazzini - 2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_2.jpg) | Benjamin Smith, CC BY-SA 4.0 | 8 mar 2026 |
| [CORSO MAZZINI Cosenza NOVEMBRE 2019](https://commons.wikimedia.org/wiki/File:CORSO_MAZZINI_Cosenza_NOVEMBRE_2019.jpg) | Lupo silano 1914, CC BY-SA 4.0 | nov 2019 |
| [Webcam Cosenza](https://www.skylinewebcams.com/webcam/italia/calabria/cosenza/cosenza.html), fotogramma | SkylineWebcams, solo riferimento | 25 mar 2022 |
| Veduta aerea | vedi [Corso Mazzini](corso-mazzini.md) | 10 ott 2025 |

Le foto non sono nel repository. 

## Misurato, stimato

- **Misurato** (camera di `Cosenza_Corso_Mazzini_4` ricostruita su 5 punti noti: circa (-320, -645), azimut 341°, 24 mm, orizzonte a y = 905 px; ±25 px sul campo vicino, ±100 px lontano): ordine, posizione e altezza dei palazzi lungo il lato ovest (banca, casa di mattoni, casa verde chiaro, torre olivastra) e del palazzo giallo e della soletta a est; zoccoli di 5-6 m e piani di 4,2-4,4 m nelle case vecchie, 3,0-3,5 m in quelle moderne; la testa di Modigliani cade a 9,4 m dalla camera (2,27 m di altezza nota), dunque la camera è vicina alla bocca di Via Piave.
- **Contato in foto**: campate e piani di banca (8 vetrine, 16 lame, 4 piani), casa di mattoni (6 campate, 3 piani), casa verde chiaro (5), torre olivastra (9, 7 piani), soletta bianca (6 piani, terra compreso), palazzo giallo, palazzi bianco e ocra (webcam), due case dell'isola (foto di novembre 2019).
- **LiDAR 2009-2014**: gronda e tetto di ogni palazzo e i corpi interni (divisi lungo il rilievo, nomi con «corpo N»). Il corpo che nei dati era «bassi interni» a est è alto 22 m, la soletta BNL arriva a 17 m (cinque piani di circa 2,65 m sopra i negozi, come in foto) e la torre olivastra a 22 m (6 piani invece di 7).
- **Stimato**: fronte ovest di `24325a…` (75 m), fronte est di `faaf…` lato sud, fronte di `71ed…` (75 m), tutti i corpi interni e i lati su altre strade (finestre generiche); colori dei palazzi non fotografati.
- **Ipotesi**: l'angolo sud-ovest del palazzo giallo sta circa 14 m più a nord della punta del contorno EUBUCCO (misurato in foto 4), e la punta è occupata dal palazzo bianco a due piani; annesso basso con terrazza sotto la soletta bianca; altezza della torre olivastra (22-30 m, messa 25,8).

## Differenze note

- La posa di `CORSO_MAZZINI_Cosenza_NOVEMBRE_2019` non è riprodotta: da sud-est la composizione è simile (giallo `bdc4…` a sinistra, rosa `705a…` al centro), ma non ho trovato un punto di vista coerente coi contorni EUBUCCO per la faccia di 3 campate del giallo, che in foto è molto obliqua e senza il lato est visibile.
- Le vetrine della banca sono alte 3,8 m, in foto circa 4,4 m.
- Le lame della banca e della soletta sono volumi semplici; mattoni a vista, sottofondi verdi, terrazze con pergola e locali macchine sono approssimati o mancano.
