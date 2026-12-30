# Orizzonte

Oltre il terreno della valle un anello di montagne arriva fino a 78 km: la Sila a est, la Catena Costiera a ovest, il Reventino a sud, l’Orsomarso e il Pollino a nord. Lo scrive `scripts/orizzonte.py`, lo disegna `src/orizzonte.ts`.

## Maglia

- Le quote vengono da TINITALY. Fuori dalla valle si abbassano per la curvatura della Terra, ridotta del 13% per la rifrazione: circa 330 m a 70 km, niente lungo il bordo.
- Lo script calcola che cosa si vede da 550 m di quota su tutta l’area di volo e mette i vertici dove l’errore è maggiore **come angolo**, con peso doppio sulle creste contro il cielo. I triangoli che nessuno può vedere non ci sono: il mare e quasi tutto l’altopiano della Sila restano nascosti dal primo crinale.
- L’anello parte dal bordo di `valley.bin`, alla stessa quota entro 6 m. Una parete di 60 m sotto il bordo chiude ciò che resta aperto fra le due semplificazioni.
- Quattro lati, disegnati solo quando sono inquadrati, in un livello di Three.js che le mappe delle ombre non guardano.

## Immagini

Colore e pendenza sono immagini polari attorno al centro della valle: in larghezza l’azimut, in altezza il logaritmo della distanza. Un pixel copre così sempre lo stesso angolo, 0,09° sul computer e 0,18° sul telefono.

- Il colore è la mediana di nove riprese Sentinel-2 per riquadro, senza nuvole. Un guadagno per canale lo porta ai colori di `valley.webp`, misurato sul terreno che si vede in entrambi. Se `valley.webp` cambia, ripeti `--colore`.
- Lungo il bordo lo shader prende luminosità e tinta dalla texture della valle e le lascia in 3,5 km, senza perdere il dettaglio.
- Le case fuori dalla valle si dipingono una per una dalle sagome EUBUCCO, profonde quanto la pianta più il suolo che l’altezza nasconde: da lontano si vedono i muri, non i tetti.
- La pendenza dà la luce secondo il sole dell’ora scelta. Nel colore non c’è ombra.

## Luci dei paesi

`orizzonte.bin` contiene anche 1.600 luci, scelte fra le 31.000 case in vista. Si accendono con l’uniforme `notte` e aggiungono una chiamata di disegno, solo di notte.

## Foschia

`veil` in `src/foschia.ts` copre circa il 33% a 3 km, il 65% a 10 km e il 90% a 50 km. Si assottiglia con la quota, quindi una cresta è più nitida del suo piede, e toglie più azzurro che rosso a ciò che sta dietro. All’orizzonte il cielo prende lo stesso colore dell’aria.

La curva è regolata su [questa foto dal Castello](https://commons.wikimedia.org/wiki/File:Cosenza_-_View_from_the_castle_-_1.jpg) di Benjamin Smith, 8 marzo 2026, CC BY-SA 4.0, scattata poco prima del tramonto. Gioco dalla stessa posa, alle 17:30 dello stesso giorno:

| Punto | Foto (sRGB) | Gioco (sRGB) |
|---|---|---|
| Cielo sopra la cresta | 207, 218, 218 | 212, 222, 229 |
| Cresta della Sila | 158, 186, 200 | 155, 180, 196 |
| Fianco della Sila | 154, 179, 190 | 152, 178, 193 |

## Controllo del profilo

| Confronto | Scarto |
|---|---|
| Rilievo e [foto al crepuscolo dal Castello](https://commons.wikimedia.org/wiki/File:Panorama_Cosenza_nuova.jpg), azimut 319–358° | mediana 0,03°, meno di un pixel della foto |
| Rilievo e foto dal Castello con posizione GPS, azimut 8–22° | mediana 0,02° |
| Maglia e rilievo dal Castello, tutto l’orizzonte oltre la valle | 0,04° in media quadratica, 0,20° al massimo |
| Maglia e rilievo dai limiti dell’area, a 550 m | 0,04–0,06° in media quadratica, 0,32° al massimo |

`tests/orizzonte.test.mjs` ripete il terzo confronto con il profilo salvato in `tests/orizzonte.json`, e controlla bordo, fessure, triangoli e peso dei file. Dal Castello la Sila arriva a 6,4° verso est.
