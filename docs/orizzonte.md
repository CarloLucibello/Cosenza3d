# Orizzonte

Oltre il terreno della valle un anello di montagne arriva fino a 78 km: la Sila a est, la Catena Costiera a ovest, il Reventino a sud, l’Orsomarso e il Pollino a nord. Lo scrive `scripts/orizzonte.py`, lo disegna `src/orizzonte.ts`.

## Maglia

- Le quote vengono da TINITALY. Fuori dalla valle si abbassano per la curvatura della Terra, ridotta del 13% per la rifrazione: circa 330 m a 70 km, niente lungo il bordo.
- Lo script calcola che cosa si vede da 550 m di quota lungo l’area di volo originale e mette i vertici dove l’errore è maggiore **come angolo**, con peso doppio sulle creste contro il cielo. Nelle zone omesse da questo calcolo possono apparire fessure dalle nuove aree. Il comando `uv run --script scripts/orizzonte.py --chiudi` riempie i fori chiusi dell’anello usando i vertici già misurati lungo il loro perimetro. La generazione completa applica lo stesso passaggio.
- L’anello parte dal bordo di `valley.bin`, alla stessa quota entro 6 m. Una parete di 60 m sotto il bordo chiude ciò che resta aperto fra le due semplificazioni.
- Quattro lati, disegnati solo quando sono inquadrati, in un livello di Three.js che le mappe delle ombre non guardano.

## Immagini

Colore e pendenza sono immagini polari attorno al centro della valle: in larghezza l’azimut, in altezza il logaritmo della distanza. Un pixel copre così sempre lo stesso angolo, 0,09° sul computer e 0,18° sul telefono.

- Il colore è la mediana di nove riprese Sentinel-2 per riquadro, senza nuvole. Media e covarianza dei tre canali diventano quelle di `valley.webp` sul terreno che si vede in entrambi. Un guadagno per canale farebbe tutti i monti dello stesso verde. Se `valley.webp` cambia, ripeti `--colore`.
- I boschi più verdi di maggio sono faggi e castagni. Sopra i 750–1200 m prendono la tinta dei rami spogli, perché il giorno del gioco è il 22 aprile: è una stima.
- I fondi dei valloni sono più scuri dei crinali, a qualunque ora, secondo la forma del rilievo. La grana delle chiome è inventata.
- Lungo il bordo lo shader prende luminosità e tinta dalla texture della valle e le lascia in 3,5 km, senza perdere il dettaglio.
- La pendenza dà la luce secondo il sole dell’ora scelta. Lo shader la aumenta di 1,6 volte, perché in un pixel largo decine di metri i due fianchi di un vallone si annullano.

## Paesi

`orizzonte.bin` contiene le 11.000 case in vista più vicine all’area di volo, dalle sagome EUBUCCO, fino a 7,7 km. Ognuna è un quadrato di pochi pixel che guarda la camera, tegole sopra e intonaco sotto, con la luce dell’ora. In 1.700, scelte anche più lontano, di notte si accende una luce con l’uniforme `notte`. È una sola chiamata di disegno. Le altre case sono dipinte nel colore.

## Foschia

`veil` in `src/foschia.ts` copre circa il 33% a 3 km, il 65% a 10 km e il 90% a 50 km. Si assottiglia con la quota, quindi una cresta è più nitida del suo piede, e toglie più azzurro che rosso a ciò che sta dietro. All’orizzonte il cielo prende lo stesso colore dell’aria.

La curva è regolata su [questa foto dal Castello](https://commons.wikimedia.org/wiki/File:Cosenza_-_View_from_the_castle_-_1.jpg) di Benjamin Smith, 8 marzo 2026, CC BY-SA 4.0, scattata poco prima del tramonto. Gioco dalla stessa posa, alle 17:30 dello stesso giorno:

| Punto | Foto (sRGB) | Gioco (sRGB) |
|---|---|---|
| Cielo sopra la cresta | 207, 218, 218 | 212, 222, 229 |
| Cresta della Sila | 158, 186, 200 | 164, 184, 198 |
| Fianco della Sila | 154, 179, 190 | 163, 182, 195 |

Il telefono disegna un campione per pixel, e una cresta quasi orizzontale finirebbe a gradini lunghi decine di pixel. Oltre 2500 m `alongRidge` in `src/ripresa.ts` cerca i due capi del gradino e sfuma i pixel ai lati del bordo come se fosse dritto, contro il cielo e contro i monti dietro. Più vicino basta la levigatura breve di `smoothEdges`, che regge meglio foglie e ringhiere. Ogni pixel passa da una sola delle due.

## Controllo del profilo

| Confronto | Scarto |
|---|---|
| Rilievo e [foto al crepuscolo dal Castello](https://commons.wikimedia.org/wiki/File:Panorama_Cosenza_nuova.jpg), azimut 319–358° | mediana 0,03°, meno di un pixel della foto |
| Rilievo e foto dal Castello con posizione GPS, azimut 8–22° | mediana 0,02° |
| Maglia e rilievo dal Castello, tutto l’orizzonte oltre la valle | 0,04° in media quadratica, 0,20° al massimo |
| Maglia e rilievo dai limiti dell’area, a 550 m | 0,04–0,06° in media quadratica, 0,32° al massimo |

`tests/orizzonte.test.mjs` ripete il terzo confronto con il profilo salvato in `tests/orizzonte.json`, e controlla bordo, fessure, triangoli e peso dei file. Dal Castello la Sila arriva a 6,4° verso est.
