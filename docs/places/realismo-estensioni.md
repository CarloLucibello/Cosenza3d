# Case, suolo e vegetazione dalle frazioni di Cosenza a Rende

Per vedere insieme gli interventi, scegli **Rende centro storico** nella mappa di gioco. Dall’alto di Piazza degli Eroi si distinguono i coppi sulle ali del castello, il belvedere e la scala. A piedi si parte davanti al Rosario. Scegliendo il castello si parte invece dai gradoni. [Pianta, misure e fotografie della piazza](rende-piazza.md)

![Rende prima e dopo, dall’alto e a piedi](../volo/realismo-estensioni/rende.jpg)

## Dove sono le misure

I 23,36 km² sono la somma delle aree di volo degli [otto fogli](../../src/estensioni.json). Le schede comprendono anche le case dei margini visibili dall’alto. La colonna dei tetti conta le parti per cui si è potuto leggere **il colore** sull’ortofoto AGEA 2024. Le quote delle falde vengono dal [rilievo LiDAR](../rilievo.md).

| Foglio | Nuove schede | Tetti con colore letto | Chiome aggiunte | Chiome nel foglio |
|---|---:|---:|---:|---:|
| [Portapiana](portapiana-casali.md) | 366 | 323 | 969 | 6.469 |
| [Casali est](portapiana-casali.md) | 464 | 402 | 1.375 | 6.875 |
| [Quattromiglia e Arcavacata](quattromiglia-unical.md) | 4.315 | 3.988 | 1.500 | 7.500 |
| [Andreotta e Castrolibero](borghi-ovest.md) | 1.467 | 1.377 | 1.750 | 8.750 |
| [Rende centro storico](borghi-ovest.md) | 2.273 | 2.111 | 2.000 | 10.000 |
| [Diodato](frazioni-sud.md) | 372 | 340 | 600 | 3.000 |
| [Sant’Ippolito e Borgo Partenope](frazioni-sud.md) | 423 | 387 | 650 | 3.250 |
| [Donnici](frazioni-sud.md) | 753 | 697 | 725 | 3.625 |
| **Totale** | **10.433** | **9.625** | **9.569** | **49.469** |

Le 10.433 parti appartengono a 5.351 sagome EUBUCCO e a 7.400 gruppi di facciate. Ogni [scheda](../edifici.md#schede-degli-edifici) distingue misure, deduzioni e stime. L’uso viene dalla fonte per 4.820 sagome. Le 198 sezioni del censimento ISTAT 2011 danno la distribuzione delle epoche per le abitazioni. L’età della singola casa è dedotta o stimata, come in parte il numero di piani.

Per le due classi fino al 1945 usiamo il campione di facciate del centro storico. Per le epoche successive confrontiamo le case di Rende con quelle della zona nord, Andreotta e Castrolibero con la zona ovest, le altre frazioni con la zona est. La scelta guida tinte, campate e altezza dei piani terra. Le foto di una singola facciata hanno precedenza. Sono analogie, con incertezza particolare sulle vetrine e sui portoni.

![Vicoli e case con negozi a Castrolibero e Andreotta](../volo/realismo-estensioni/fronti.jpg)

Dei colori letti, 9.184 sono nuovi e 441 corrispondono alle misure precedenti dei due borghi a ovest. Per 808 parti manca una lettura affidabile e la tinta è stimata. Le 200 parti dei Cubi UniCal mantengono le proprie schede, anche quando l’ala vicina condivide la sagoma e il gruppo di gronde.

![Quattromiglia e Cubi UniCal](../volo/realismo-estensioni/nord.jpg)

## Dalla strada al pendio

Le [classi del suolo](../suolo.md#i-riquadri-delle-estensioni) combinano l’ortofoto, le quote, le sagome, la rete stradale e le aree di OpenStreetMap. Dove un muro si affaccia sulla carreggiata si stima la profondità del passaggio. Sui pendii si misura il dislivello trasversale e si arretra il ciglio sul lato ripido. Nei fogli aggiunti si tiene più spazio tra il lampione e il bordo e si escludono le posizioni con un salto di quota superiore a 1,4 m.

Sulla SP241 presso Portapiana il segmento della [via 487022646](https://www.openstreetmap.org/way/487022646) tagliava una curva. Il [tracciato corretto](../../scripts/streets.py) segue il piano stradale individuato sul terreno e sull’ortofoto, con cinque punti prima del taglio fra i fogli. A Z 860 m l’asse si sposta da X 183,5 a X 179,2 m. Entrambi gli estratti usano lo stesso punto. Soglie, cigli e muri di sostegno sottili restano approssimati, soprattutto dove la griglia del terreno a 5 m non distingue il muro dalla scarpata.

![La provinciale di Portapiana e il pendio di Donnici Inferiore](../volo/realismo-estensioni/pendii.jpg)

La selezione delle chiome più grandi lasciava vuoti i giardini. Fra i massimi laser esclusi, [estensione.py](../../scripts/estensione.py) cerca quelli nell’area di volo a meno di 85 m da un vertice di casa, fuori dalla carreggiata e a più di 4 m dalle chiome già scelte. Almeno un quarto degli 11 × 11 campioni di ortofoto attorno al massimo deve essere verde. Si privilegiano chiome visibili, verdi e vicine agli edifici, al massimo una in più per cella di 12 m e un quarto in più per foglio. Specie e persistenza delle piante dopo il rilievo restano incerte. La scena esclude anche i tronchi che interferiscono con gli ostacoli.

![Casali est, Diodato e Sant’Ippolito](../volo/realismo-estensioni/frazioni.jpg)

## Verifiche

Nei controlli delle [quote](../rilievo.md#controllare-il-gioco-con-il-rilievo) abbiamo confrontato anche gli stessi 1.100.605 campioni a 1 m interni ai tetti generati in entrambe le versioni, escludendo una cella di bordo. Lo scarto assoluto medio rimane 0,36 m, il 90º percentile passa da 0,773 a 0,775 m. Sui 1.345 campioni in comune al castello lo scarto medio scende da 1,08 a 0,75 m. Sull’intero modello nuovo del castello è di 0,86 m. I due confronti coprono superfici diverse.

Le [33 inquadrature](viste-estensioni.txt) comprendono 16 viste in volo e 17 a piedi. Un revisore indipendente ha preferito la nuova versione nei 15 confronti anonimi diversi e riconosciuto una coppia identica. È una critica visiva di una versione intermedia. Ha portato a rivedere la SP241, gli accessi alle vetrine, i coppi del castello e il colore del Rosario.

Nel resto della città, delle 64 viste e coppie del [controllo degli strati](../strati/README.md) 39 sono identiche pixel per pixel. Lo scarto medio assoluto più alto fra le coppie è di 0,425 su 255 per canale, nella seconda veduta del collegamento. Il controllo segnala dove guardare. Uno scarto piccolo, da solo, non misura la fedeltà al luogo.

Questi comandi Bash ripetono le catture e misurano il carico dalla radice del progetto dopo la build.

```sh
mapfile -t viste < docs/places/viste-estensioni.txt
node scripts/views.mjs .cache/estensioni/mattina "${viste[@]}"
ORA=17:30 node scripts/views.mjs .cache/estensioni/pomeriggio "${viste[@]}"
PHONE=1 node scripts/views.mjs .cache/estensioni/telefono "${viste[@]}"
node scripts/carico-viste.mjs docs/places/viste-estensioni.txt
npm run confronti -- rende-castello rende-rosario
```

Il controllo del carico attraversa le pose in ordine, in un’unica sessione per profilo. Con Chromium a 1.440 × 900 e su telefono emulato a 844 × 390 con densità 3, questi sono i massimi sulle 33 pose. Le memorie sono richieste a WebGL, in MB decimali. I limiti di [phone.mjs](../../scripts/phone.mjs) sono invariati.

| Misura | Telefono prima | Telefono dopo | Computer prima | Computer dopo |
|---|---:|---:|---:|---:|
| Chiamate di disegno | 306 | 290 | 609 | 610 |
| Con aggiornamento delle ombre | 423 | 410 | 1.012 | 1.075 |
| Triangoli | 918.776 | 810.539 | 2.628.931 | 2.688.086 |
| Texture | 185,55 | 167,82 | 931,50 | 935,80 |
| Geometrie | 37,67 | 34,94 | 122,94 | 126,11 |

Il telefono comincia a riunire i luoghi lontani a 855 m anziché 900 m. La tolleranza della semplificazione scende da 1 a 0,95 m. La vista verso la città dalla SP241 evita così di disegnare due livelli di dettaglio insieme. Il [controllo degli ingombri](../blocchi.md) vale su entrambi i profili.

Il dettaglio in più aumenta il peso complessivo dei blocchi da 152,66 a 188,33 MB sul telefono e da 145,48 a 179,52 MB sul computer. Il primo blocco passa rispettivamente da 2,28 a 2,30 MB e da 5,99 a 6,00 MB. Il browser carica i dettagli in base alla posizione. Le app comprendono la città per telefono anche per i voli senza connessione.
