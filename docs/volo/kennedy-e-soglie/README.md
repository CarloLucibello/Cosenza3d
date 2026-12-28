# Piazza Kennedy e aperture in pendenza

Prova del 28 dicembre 2026 su [#94](https://github.com/CarloLucibello/Cosenza3d/issues/94) e [#84](https://github.com/CarloLucibello/Cosenza3d/issues/84). Il riferimento è [ae7e0ac](https://github.com/CarloLucibello/Cosenza3d/commit/ae7e0ac).

## Quale intervento si vede da Piazza Kennedy?

| Versione iniziale | Geometria e arredi |
|---|---|
| ![Prima](torre-prima.jpg) | ![Nuove logge, infissi e negozio](torre-geo.jpg) |
| **Solo rivestimento fotografico** | **Geometria, arredi e rivestimento** |
| ![Mattoni e pannelli sul modello iniziale](torre-foto.jpg) | ![Torre con le due modifiche](torre-unita.jpg) |

Di scorcio contano la sporgenza delle solette e quanto arretrano le portefinestre. Di fronte il rivestimento distingue i pilastri in laterizio, gli architravi grigi e il motivo a quattro barre sotto ogni finestra. **Sul computer conviene usare entrambi.** Sul telefono conserviamo le misure e i materiali procedurali. Fioriere, condizionatori, insegna alta e corrimani aggiuntivi si vedono solo su computer.

| Logge alle 17:30, prima | Dopo |
|---|---|
| ![Logge iniziali](logge-prima.jpg) | ![Logge con fioriere, serramenti e pannelli](logge-unita.jpg) |

La [scheda](../../places/corso-nord.md#torre-di-piazza-kennedy-verifica-del-28-dicembre-2026) distingue le misure stimate. La [foto frontale di Benjamin Smith](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg) è l’unica sorgente della tavola. La seconda vista, `kennedy-asse`, serve al controllo. Una revisione indipendente delle due coppie e del dettaglio ha fatto emergere i vetri scuri e l’uniformità delle logge. Abbiamo differenziato gli infissi e aggiunto le fioriere al secondo piano, i condizionatori e il pluviale. I vetri approssimano il colore dei riflessi. Restano da verificare i lati della torre e la pavimentazione del Corso.

### Materiale e riproducibilità

Le 25 maschere in [kennedy.mjs](../../../scripts/kennedy.mjs) isolano campioni all’ombra, evitando vetri, ringhiere e vegetazione. Lo script verifica il file originale, raddrizza ogni striscia, stima un piano di luminosità per canale e riporta il colore medio alla tinta scelta per il gioco. Restano i giunti e le tracce di usura. Quattro pixel di margine attorno a ogni riquadro proteggono i bordi durante il filtraggio. [Attribuzione e licenza CC BY-SA 4.0](../../../public/data/README.txt).

```sh
npm run riferimenti -- --scarica kennedy-torre
node --experimental-strip-types scripts/kennedy.mjs
npm run build
node scripts/pagine-check.mjs
```

Le quattro build isolate partono dalla stessa città, senza le correzioni generali di #84. Nella [scheda del fronte nord](../../../src/corso/nord.ts) la geometria usa i dati di `kennedy`. Per i soli materiali si mantengono le campate e le tapparelle iniziali e si aggiunge `cladding: 'kennedy'`. Per la sola geometria si omette `cladding`. La variante geometrica comprende anche infissi, arredi, colori e insegna. Il confronto non isola il solo arretramento dei vetri.

Ogni versione ha 12 catture con [views.mjs](../../../scripts/views.mjs). Alle due viste del catalogo, `piazza-kennedy` e `kennedy-corso`, si aggiungono cinque pose da 1.000 × 800 pixel ripetute l’8 marzo alle 10:02 e il 22 aprile alle 17:30. Non abbiamo osservato ombre doppie o bordi delle maschere visibili.

| Vista | X, Y, Z, azimut, inclinazione | Campo verticale |
|---|---|---:|
| Frontale | −499, 238, −1194, 172.3, 11 | 49° |
| Logge | −497, 246, −1178, 172.3, 2 | 44° |
| Scorcio | −481, 237, −1179, 213, 19 | 56° |
| Dall’alto | −507, 267, −1186, 156, −34 | 53° |
| Negozio | −494, 234.5, −1175, 182, 6 | 52° |

### Costo nella frontale

Misure WebGL nella stessa posa e con la stessa ottica della prima tabella, dopo il caricamento. La memoria somma texture e geometrie e indica la variazione rispetto alla versione iniziale.

| Versione | Chiamate | Triangoli | Differenza di memoria |
|---|---:|---:|---:|
| Iniziale | 336 | 1.628.565 | — |
| Geometria e arredi | 337 | 1.630.657 | +111.274 B |
| Materiali | 337 | 1.628.253 | +860.112 B |
| Entrambi | 338 | 1.630.345 | +972.382 B |

Il pannello fotografico sostituisce le losanghe a triangoli. La tavola 512 × 1024 usa un’anteprima WebP da 48.336 byte e una pagina KTX2 da 625.845 byte. La pagina occupa 699.088 byte sulla GPU di prova, si carica entro 160 m e viene rilasciata oltre 240 m. Il telefono non la richiede. Per la torre sono serviti circa 18 minuti di lavoro assistito fino alle ultime modifiche, comprese le prove intermedie e la revisione, in parallelo con #84. Il tempo dipende dalla disponibilità delle due foto già catalogate.

## Porte e finestre in pendenza

| Prima | Dopo |
|---|---|
| ![Aperture sul pendio nel centro storico](soglie-case-colle-prima.jpg) | ![Soglia orizzontale e intonaco sotto la porta](soglie-case-colle-dopo.jpg) |
| ![Vetrine tagliate dal terreno vicino al Galluppi](galluppi-soglia-prima.jpg) | ![Accessi del Galluppi su livelli diversi](galluppi-soglia-dopo.jpg) |
| ![Portale e vetrine di Corso Telesio](vetrina-prima.jpg) | ![Soglie sopra la salita](vetrina-dopo.jpg) |

- **Case tradizionali.** Il limite delle finestre segue la quota di ciascuna campata. Per le porte si prova prima a ridurre la larghezza e poi a cambiare campata. Sulla sagoma `2b332d3df5f743a1-0` le finestre tagliate passano da 13 a zero. Restano cinque porte su sei, con almeno 6 cm di margine sul terreno campionato. Sul solo estratto grezzo del centro, le porte generate passano da 2.793 a 2.599 su computer e da 1.853 a 1.715 su telefono. La riduzione riguarda i punti dove non c’è un accesso plausibile.
- **Palazzi moderni.** Si raggruppano le campate che possono condividere una soglia. Lo spazio sotto la porta diventa zoccolo. Il lato 2 di `c9f2eb8bbcf04b45-0:2` vicino al Galluppi passa da una quota unica, fino a 1,85 m sotto il terreno, a otto fasce per dieci campate. Le soglie superano il massimo locale di 4,7–8,8 cm. Si omettono le balconate che taglierebbero gli ingressi.
- **Facciate descritte a mano.** Si campionano l’imbotte, il muro e il bordo esterno per tutta la larghezza. Si rialza la soglia oppure si lascia la parete piena se manca altezza. Nella verifica delle aperture rappresentate anche da lontano, esclusi i fronti in mattoni, 115 su 11.874 entravano nel terreno di oltre 1 cm. Dopo la correzione sono zero su 11.825. Le 49 aperture omesse sono 44 finestre, 3 portoni e 2 vetrine. Il controllo usa nove punti in larghezza e cinque in profondità per apertura.

Questi controlli misurano il terreno campionato. Sul posto un marciapiede, un gradino o una rampa possono dare una quota diversa. Le porte restano parte della facciata, senza accesso agli interni.

## Controlli sulla città completa

Nella frontale della torre, aggiungendo anche le correzioni di #84, la scena arriva a 338 chiamate e 1.649.517 triangoli, con 2,37 MB in più rispetto alla città iniziale. Il telefono usa lo stesso insieme di texture di prima. Le misure seguenti sono i massimi di ciascun volo con impostazioni da telefono in Chromium, da sinistra a destra prima e dopo. I limiti di [phone.mjs](../../../scripts/phone.mjs) restano invariati.

| Percorso | Chiamate | Con ombre | Triangoli | Texture, MB | Geometrie, MB |
|---|---:|---:|---:|---:|---:|
| Centro storico | 232 → 232 | 522 → 522 | 693.328 → 716.585 | 98 → 98 | 44 → 45 |
| Corso Mazzini | 223 → 223 | 514 → 514 | 753.524 → 773.593 | 102 → 102 | 59 → 61 |
| 280 pose libere | 268 → 268 | 514 → 514 | 772.516 → 790.839 | 102 → 102 | 60 → 62 |

I due file di collisione e i marciapiedi rigenerati coincidono byte per byte con quelli iniziali. Lo scarto medio assoluto dal [LiDAR](../../rilievo.md) rimane 1,78 m per il gruppo Corso nord. Per gli edifici generici confrontabili resta 1,64 m in centro, 0,61 m a ovest, 0,72 m a nord e 0,39 m a est. La superficie campionata cambia dove si eliminano balconi bassi o si aggiungono gradini. Nei gruppi costruiti dopo il rilievo la variazione della superficie cambia anche la media, da 9,39 a 9,60 m a ovest e da 10,37 a 10,38 m a nord. Il rilievo precedente alla costruzione non permette di verificare le loro altezze.

Per ripetere le viste delle soglie dopo la build e la misura sulle pose libere si possono usare i comandi seguenti.

```sh
node scripts/views.mjs .cache/soglie \
  "colle=23.13,264.60,-23.26,331.38,0" \
  "galluppi=-913.11,251.47,-1422.57,157.84,-3" \
  "telesio=119.62,255.04,81.71,-146.18,0"
node scripts/volo-libero.mjs
```
