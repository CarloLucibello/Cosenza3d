# Cinque zone con foto già in catalogo

Prova dei passi [4 e 5 della #156](README.md#4-lagente-che-si-corregge) sui modelli dedicati. Dalle immagini disponibili si possono correggere dettagli riconoscibili in tutte e cinque le zone. Le inquadrature servono al confronto visivo. Per contare metri di strada verificati occorrono ancora pose misurate, controlli di scala e riprese indipendenti.

## Confronti dalla stessa camera

La colonna «prima» usa [`f2e91d0`](https://github.com/CarloLucibello/Cosenza3d/commit/f2e91d00789f0ed8d5256941ceb4d07319ef44db). I file della città sono rimasti identici dopo l’integrazione della [Regia](https://github.com/CarloLucibello/Cosenza3d/pull/163) in entrambe le versioni. Le schede dei luoghi distinguono le misure dalle stime.

| Luogo | Prima | Dopo | Cosa guardare |
|---|---|---|---|
| [Piazza Duomo](../duomo.md) | [Piazza](../volo/cinque-zone/duomo-prima.jpg) | [Piazza](../volo/cinque-zone/duomo-dopo.jpg) | Corsi della pietra, anello e vetri del rosone, bordi dei gradini |
| [Portale maggiore](../places/piazza-duomo.md) | [Portale](../volo/cinque-zone/duomo-ante-prima.jpg) | [Portale](../volo/cinque-zone/duomo-ante-dopo.jpg) | Modanature, colonnine, traversa e riquadri del legno |
| [Piazza XV Marzo](../places/rendano.md) | [Teatro](../volo/cinque-zone/rendano-fronte-prima.jpg) | [Teatro](../volo/cinque-zone/rendano-fronte-dopo.jpg) | Volte, bugnato, finestre, stemma e fregi del Rendano |
| [Piazza Bilotti](../places/piazza-bilotti.md) e [Corso nord](../places/corso-nord.md) | [Da sud](../volo/cinque-zone/piazza-bilotti-prima.jpg) | [Da sud](../volo/cinque-zone/piazza-bilotti-dopo.jpg) | Lastre, cubetti, guida tattile e ceramica del palazzo a ovest |
| [Municipio di Rende](../places/rende-municipio.md) | [Vetrata](../volo/cinque-zone/municipio-pannelli-prima.jpg) | [Vetrata](../volo/cinque-zone/municipio-pannelli-dopo.jpg) | Giunti delle lastre, montanti e due riquadri opachi |
| [San Carlo Borromeo](../places/rende-municipio.md) | [Chiesa](../volo/cinque-zone/san-carlo-prima.jpg) | [Chiesa](../volo/cinque-zone/san-carlo-dopo.jpg) | Fasce grigioverdi sul travertino e vetrata a V della cupola |
| [Via Isonzo](../places/via-isonzo.md) | [Ex INPS](../volo/cinque-zone/isonzo-inps-prima.jpg) | [Ex INPS](../volo/cinque-zone/isonzo-inps-dopo.jpg) | Laterizi, serrande, portoni e colature dell’architrave |

## Come si è arrivati alle correzioni

La sessione principale ha seguito Duomo e Rendano. Un agente ha lavorato su Bilotti e via Isonzo, un altro sui due edifici di Rende. Un terzo agente ha giudicato sette coppie foto e gioco del primo giro, senza vedere codice, intenzioni o immagini precedenti. Le correzioni dovevano conservare piante, altezze, percorsi e collisioni.

| Zona | Difetto osservato e correzione | Limite residuo |
|---|---|---|
| Duomo | Il rosone opaco tagliava la cornice. Ora l’anello vi si appoggia e il vetro riflette il cielo del gioco. Le modanature seguono l’arco. | Gli stemmi e le foglie dei capitelli sono semplificati. Manca l’incisione attorno al rosone. |
| Rendano | Il portico sembrava chiuso subito dietro gli archi. Volte, imbotti e archi di fondo ne rendono visibile la profondità. | Le rosette sono ritagli piani. Mancano i lampioni storici a più bracci e i vasi lungo la scala. |
| Bilotti | I bordi neri sopra le rampe sono diventati parapetti chiari. Una nuova cattura ha rivelato due superfici sovrapposte, ora separate lungo la fascia dei cubetti. | Restano stimate le larghezze delle vetrine e la posizione delle finiture. Le fioriere conservano la vegetazione estiva. |
| Rende | Le fughe si interrompevano lungo le diagonali del portale. Le coordinate della texture ora partono dall’edificio. | Le foto sono del 2009–2017. Dietro la grata il cortile resta chiuso. L’ingresso della chiesa e le scaglie della cupola richiedono altre viste. |
| Via Isonzo | Colature regolari e portoni uniformi. I segni seguono i giunti, i battenti hanno doghe verticali e i vetri hanno traversi. | La larghezza dei pilastri e la quota del cornicione sono quelle del modello precedente. Parte delle finestre resta nascosta nello scorcio. |

La vista `xv-monumento` ha rivelato che la tinta della corona del teatro era stata applicata anche alla statua di Telesio. Il [bronzo fotografato nel 2026](../riferimenti/indice.md#storico-rendano_monumenti) conserva la patina verde. Le finiture dei monumenti sono state separate da quelle del teatro.

## Tempi e spazio

Tempi trascorsi su arrakis il 30 dicembre 2026, dal primo avvio della build. Le attività in parallelo si sovrappongono. Dopo la scelta delle zone non c’è stata correzione manuale. La revisione umana della PR resta da misurare.

| Passaggio | Tempo trascorso | Di cui build | Esito |
|---|---:|---:|---|
| Riferimento e prima modellazione | 9 min 30 s | 102 s | 32 viste iniziali e 7 ripetute al pomeriggio |
| Primo giro e critica | 6 min 54 s | 86 s | 7 coppie sottoposte al terzo agente, correzioni sui cinque luoghi |
| Secondo giro | 4 min 28 s | 92 s | 44 viste e 12 ripetizioni, individuati i cubetti coperti e le doghe tratteggiate |
| Collaudo e confronto delle altre viste | 4 min 50 s | 85 s | Individuata la regressione sul bronzo di Telesio |
| Ripristino della patina e ricontrollo della statua | 3 min 10 s | 82 s | La vista di controllo mostra il bronzo originario davanti alla nuova facciata |

Sul computer le pagine di dettaglio passano da 13 a 22. Le prime due colonne in byte indicano le immagini e le pagine compresse su disco. L’ultima misura le sole nuove texture residenti in Chromium dopo ogni spostamento, incluse le riduzioni di scala. I due edifici di Rende sono abbastanza vicini da caricare le stesse tre pagine.

| Zona | Pagine nuove | WebP (byte) | KTX2 (byte) | Memoria WebGL (byte) |
|---|---:|---:|---:|---:|
| Duomo | 2 | 87 328 | 413 252 | 429 152 |
| Rendano | 1 | 17 016 | 64 382 | 65 584 |
| Bilotti | 3 | 45 452 | 162 519 | 207 648 |
| Municipio e San Carlo | 3 | 34 234 | 207 834 | 262 224 |
| Ex INPS | 0 | 0 | 0 | 0 |

Confrontando le build a partire da [`d201d6a`](https://github.com/CarloLucibello/Cosenza3d/commit/d201d6ab1987a5a9dcbc399a3070ed8bff167c6f), la somma delle dimensioni dei file in `dist/` passa da 273,19 a 274,39 MB (+1,20 MB). Le nove pagine vengono rilasciate allontanandosi. Il telefono usa il colore e le forme semplificate senza scaricarle. I due file delle collisioni sono identici a quelli di partenza.

## Rifare la prova

La build ordinaria usa i WebP già inclusi. Per rigenerarli da cinque foto aperte del catalogo, eseguire dalla radice del progetto

```sh
for foto in cosenza-duomo-esterno-facciata-del-xiii-secolo-portale-01 \
  rendano-cosenza-teatro-comunale-jpg bilotti-da-sud \
  rende-municipio-fronte-2011 san-carlo-fronte-2016
do
  npm run riferimenti -- --scarica "$foto"
done
node scripts/materiali/centro.mjs
node scripts/materiali/bilotti.mjs
node scripts/materiali/rende.mjs
```

[Lo strumento](../../scripts/materiali/isolati.mjs) controlla licenza, impronta e riserva di verifica prima di raddrizzare i ritagli e compensare la luce. Le [attribuzioni](../../public/data/README.txt) indicano autori e licenze dei derivati. Le foto di via Isonzo servono solo per proporzioni e colori. I materiali dell’ex INPS sono generati nel gioco.

Per confrontare una build precedente salvata in `.cache/prima` con quella corrente, usare lo [stesso elenco di viste](../../scripts/materiali/cinque-zone.mjs) per entrambe.

```sh
npm run build
DIST=.cache/prima node --experimental-strip-types scripts/materiali/cinque-zone.mjs .cache/verifica-prima
node --experimental-strip-types scripts/materiali/cinque-zone.mjs .cache/verifica-dopo
node scripts/pagine-check.mjs
```

Si ripetono 20 inquadrature del catalogo e 8 di dettaglio. Dodici sono riprese anche alle 17:30 del 22 aprile. Le viste aggiuntive non entrano nella griglia delle pose misurate. Il confronto include foto già usate per la modellazione. Non sostituisce la passeggiata riservata alla verifica della strada.

Per cercare differenze anche lontano dai cinque luoghi, ripetere le [64 viste standard](../strati/README.md#il-metro) sulle due build.

```sh
DIST=.cache/prima npm run metro -- cattura .cache/metro-prima
npm run metro -- cattura .cache/metro-dopo
```

Nella prova 54 JPEG su 64 sono identici. Ho confrontato gli altri dieci a vista e contato i pixel con uno scarto assoluto medio sui tre canali maggiore di 10 su 255. Le differenze più estese si vedono sul pavimento e sui parapetti in `bilotti-angolo` e `bilotti-harris` e sul teatro in `rendano-scorcio`. Nelle altre sette viste la quota di pixel sopra soglia è inferiore allo 0,17%. Questa misura serve a individuare quali immagini ricontrollare. Il giudizio alla cieca sul realismo resta da fare.
