# Dalla strada alla soglia

Confronto del 29 dicembre 2026 con `cee5a76`. Nelle immagini affiancate il gioco precedente è a sinistra. Le foto del [catalogo](../riferimenti/indice.md) servono per leggere forme, colori e proporzioni. Nel gioco e nei confronti pubblicati compaiono solo i modelli.

## Passaggi a piedi

Le tre zone usano i vertici delle superfici visibili per ricavare le quote di cammino. Il [controllo del mondo](../../tests/world.test.mjs) prova anche gli spigoli e confronta l’altezza dei piedi con le intersezioni verticali sulla scena. Per ripetere le quattro prove dalla radice del progetto basta questo comando.

```sh
node --experimental-strip-types --test --test-name-pattern='torre del Castello|Bilotti|Agostino' tests/world.test.mjs
```

Dopo la build abbiamo riletto anche le collisioni compresse dei due profili, computer e telefono. Lungo i segmenti la distanza fra campioni consecutivi è al massimo 10 cm. Un campione è bloccato quando la funzione di cammino lo considera impraticabile.

| Tratto | Prima | Dopo |
|---|---|---|
| [Sant’Agostino](sant-agostino.md), 9,5 m in asse e a 2 m sui due lati | A mezzo metro dalla porta, lungo l’asse si restava a quota 243,36 m sotto la scala | Tutti e tre i percorsi salgono sette gradini e arrivano a 244,71 m |
| [Castello](../castello.md), 57,17 m in salita sotto la torre | A un metro dall’asse verso monte, 14 campioni bloccati su 573 | Nessun blocco sulle tre linee. Dislivello massimo fra campioni di 3,9 cm |
| [Piazza Bilotti](piazza-bilotti.md), rampa nord-est | La collisione del volume intero bloccava 50 campioni su 59 e 48 su 68 | Tutti percorribili sul piano inclinato, con i due bordi laterali ancora chiusi |
| Piazza Bilotti, 16 m da sud lungo X −577 e −568 | Salti di 34,6 e 26 cm all’attacco del piano rialzato | Dislivelli massimi di 1,1 e 0,9 cm |

Le prove a nord-est terminano sul bordo alto della rampa. La posizione di quel bordo resta stimata. Le prove a sud passano fra le vasche.

Il controllo della [sosta davanti alle aperture](../auto-e-arredo.md#sosta-davanti-alle-aperture) restituisce gli stessi file di `cee5a76` per entrambi i profili. Restano 350 percorsi praticabili sulle 621 aperture del campione e 1.101 sulle 1.731 vicine. Nessun nuovo passo carrabile ostruito.

Il [controllo LiDAR](../rilievo.md#controllare-il-gioco-con-il-rilievo) conserva le quote massime dei tre modelli. A Sant’Agostino lo scarto medio assoluto passa da 1,50 a 1,46 m perché il controllo considera solo le parti interne più alte di 1,5 m sul suolo e il campione passa da 1.284 a 1.261 celle. Sulle 1.261 celle comuni lo scarto è 1,46 m in entrambe le versioni. Sotto il Castello le nuove superfici sono in gran parte sotto la soglia del controllo. Il rilievo di Bilotti precede il rifacimento della piazza.

## Confronti fotografici

Un primo revisore ha segnalato la porta del museo poco visibile, il pendio uniforme sotto la torre, i vasi troppo grandi e la grana debole delle lastre. Dopo le correzioni un secondo revisore ha visto per ogni foto due catture in ordine casuale, senza sapere quale fosse nuova. Ha riconosciuto entrambi i controlli con immagini identiche. Il giudizio su cinque coppie è di un solo revisore.

| Vista del [manifesto](../riferimenti/confronti/issue-61.json) | Preferenza | Elemento decisivo |
|---|---|---|
| [`agostino-facciata`](../volo/scale-agostino-facciata.jpg) | Dopo | Finestrone ad arco ribassato, oculo e portale |
| [`castello-torre`](../volo/scale-castello-torre.jpg) | Dopo | Lampioni e muro di sostegno sotto la torre |
| [`piazza-bilotti`](../volo/scale-piazza-bilotti.jpg) | Dopo | Forma delle vasche e arbusti al posto delle sfere |
| [`bilotti-harris`](../volo/scale-bilotti-harris.jpg) | Dopo | Proporzione fra sedute e vegetazione |
| `bilotti-angolo` | Pari | Il cambiamento delle lastre incide poco nell’insieme. La foto mostra la piazza durante i lavori |

Abbiamo controllato a parte la [salita nord del Castello](../volo/scale-castello-salita.jpg). Le fasce di ciottoli seguono la strada fino all’arco. Restano da verificare la curva sotto la torre, la densità della vegetazione e le quote dei muretti.

Su 96 inquadrature del manifesto, 68 JPEG coincidono byte per byte con la versione precedente. Abbiamo verificato anche nove pose ravvicinate e dall’alto. Sulle 64 viste fisse di `npm run metro` i file identici sono 50. Le due serie condividono alcune inquadrature.

[Carico della scena su telefono emulato](../prova-di-volo.md#scale-e-terrazzamenti)
