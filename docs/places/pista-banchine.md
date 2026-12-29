# Campo Scuola e Vaglio Lise

Confronto del 29 dicembre 2026 con [`fcf92a7`](https://github.com/CarloLucibello/Cosenza3d/commit/fcf92a763e7f41fcbd4fbe436aa4ff43221805a3). Le tavole affiancano le due versioni del gioco dalla stessa posizione, con la precedente a sinistra. Le foto restano sui siti delle fonti.

## Campo Scuola

![Curva e pedana da oltre la siepe](../volo/pista-campo-siepe.jpg)

In `campo-scuola` la camera è in quarta corsia e guarda verso il prato. La [foto di Polytan](https://www.polytan.com/en/references/campo-scuola-cosenza) è presa da oltre la siepe. Abbiamo conservato la prima vista e aggiunto `campo-siepe` per vedere il raccordo fra la pedana blu e la curva. La [scheda della pista](via-stadi.md#campo-scuola) distingue le misure di progetto dalle stime.

## Vaglio Lise

![Passaggio fra le pensiline verso sud](../volo/pista-vaglio-passaggio.jpg)

La camera di `vaglio-banchine` si trova fra le rotaie, a 91 cm dal bordo della banchina nel modello. La [foto del 2022](https://commons.wikimedia.org/wiki/File:Stazione_di_Cosenza_(IMG_20220623_071911).jpg) guarda verso sud dal passaggio pedonale. In `vaglio-passaggio` si riconoscono le due file di pilastri e la fascia verde dell’atrio a destra.

![Guida tattile, parapetto e treni verso nord](../volo/pista-vaglio-testa.jpg)

La [foto del 2019](https://commons.wikimedia.org/wiki/File:Stazione_cosenza_binario1_2.jpg) permette il controllo in senso opposto, in `vaglio-testa`. Le rotaie finiscono davanti al parapetto. La [scheda della stazione](vaglio-lise.md#fra-le-prime-due-pensiline) spiega dove la ricostruzione si discosta dalla pianta di OpenStreetMap. Sono stimate la posizione esatta dei respingenti e le dimensioni delle lastre. I convogli fermi sono indicativi.

## Verifica a piedi

Abbiamo riletto le collisioni compresse di entrambe le build per computer e telefono. Sul centro di ciascuna corsia abbiamo provato quattro punti per ognuno dei 128 segmenti dell’ovale. In stazione il passo di campionamento è al massimo di 10 cm.

| Percorso | Prima | Dopo, su entrambi i profili |
|---|---|---|
| Sei corsie, 3.072 punti | Il terreno supera il manto di oltre 1 cm in 14 punti, fino a 22,7 cm. Altrove i piedi scendono fino a 14 cm sotto la pista | Nessun blocco e scarto assoluto inferiore a 1 mm |
| Bordo esterno, 12.800 intervalli | Il terreno sporge fino a 34,6 cm | Il terreno resta almeno 3,7 cm sotto la pista |
| Due uscite dell’atrio, 24,8 m ciascuna a `u` −75,27 e −49,82 m | Oltre la prima banchina si scende fra le rotaie | Dopo il gradino di 20 cm si resta a 201,30 m fino alla seconda pensilina |
| Passaggio longitudinale a `v` 109,3 m da `u` −174 a −45,5 m | Il tragitto segue il terreno del binario | 128,5 m a quota 201,30 m senza interruzioni |

Questi risultati misurano l’accordo fra la superficie visibile e il cammino nel gioco. La precisione delle quote reali dipende dal rilievo. La correzione della curva interessa anche circa 3 m dell’asse della strada vicina, con una variazione massima di 17 cm. Rigenerando marciapiedi e mappe del suolo cambiano solo tre celle da 2 m nella carta delle classi.

Nel [confronto col LiDAR del 2009](../rilievo.md#controllare-il-gioco-con-il-rilievo) lo scarto medio assoluto della stazione passa da 1,14 a 1,13 m. Al Campo Scuola passa da 8,17 a 7,64 m. Il rilievo precede la copertura dei campi da tennis e il rifacimento della pista, perciò lo scarto sugli edifici non misura la qualità del raccordo a terra.

Per ripetere i controlli locali e le cinque catture, dopo la build, usa i comandi seguenti.

```sh
node --experimental-strip-types --test --test-name-pattern='Campo Scuola|Vaglio Lise' tests/ovest.test.mjs tests/nord.test.mjs
npm run confronti -- campo-scuola campo-siepe vaglio-banchine vaglio-passaggio vaglio-testa
```

## Controlli visivi

La prima critica indipendente ha segnalato la recinzione piena, le arcate troppo sottili, i giunti marcati e i pilastri ruvidi. Dopo le correzioni un secondo revisore ha confrontato cinque coppie con le foto, più due controlli identici. Ha preferito la nuova versione nelle tre pose aggiunte e la precedente nelle due storiche. Ha dato voti diversi a uno dei due controlli.

Abbiamo ripristinato la finitura e le righe originali della pista, allargato i capitelli e accorciato il convoglio sul primo binario. Lo stesso revisore ha ripetuto la prova alla cieca con ordine e lettere riassegnati e i JPEG separati. Ha preferito la nuova versione nelle cinque coppie, ma ha di nuovo indicato una preferenza su due immagini identiche. **La prova non è conclusiva.** Restano da verificare la disposizione delle pedane, il profilo dei sostegni, le proporzioni dei treni e il tratto in pendenza dietro la siepe. Per rivalutare il suolo in [#16](https://github.com/CarloLucibello/Cosenza3d/issues/16) serve la prova sulle 24 coppie del [metro comune](../strati/README.md).

Le 20 viste del manifesto nelle due zone e cinque viste aggiuntive sono state ricatturate nelle due build. Nelle 15 inquadrature degli altri luoghi lo scarto massimo riguarda lo 0,076% dei pixel, alla curva Bergamini. Sulle 64 viste fisse di `npm run metro`, 57 JPEG sono identici. Oltre a Campo Scuola e Vaglio Lise cambiano altre cinque viste, con uno scarto massimo dello 0,0643% al Valentini-Majorana. Contiamo un pixel se almeno un canale RGB varia di 20 livelli su 255 o più.

Un primo confronto ha rivelato variazioni degli alberi anche lontano dal campo. Le tre nuove pose servono solo al confronto e il percorso lungo la siepe esclude le piante dopo il sorteggio che ne determina l’aspetto. Ora, su 95.350 piante nel profilo computer e 39.643 nel profilo telefono, cambiano solo le quote di due piante accanto alla curva sul computer e di una sul telefono.

[Carico della scena su telefono emulato](../prova-di-volo.md#campo-scuola-e-vaglio-lise)
