# Cosenza3d

Esplora Cosenza sulla mappa 3D, pilota un drone sopra i tetti o cammina per le strade. Basta il browser del computer o del telefono.

**[Mappa 3D](https://www.cosenza3d.it/gioca.html?mappa3d)** · **[Gioca](https://www.cosenza3d.it/gioca.html)** · [Sito](https://www.cosenza3d.it/) · [Fotografa la città](https://www.cosenza3d.it/fotografa.html)

**App per iPhone in prova:** installa [TestFlight](https://apps.apple.com/it/app/testflight/id899247664) e apri l’[invito alla beta](https://testflight.apple.com/join/zR9yz9jk). Serve iOS 16 o successivo. Dopo il download si gioca anche senza connessione.

![Il drone parte sopra la confluenza del Crati e del Busento e vola verso il centro storico](docs/volo/volo.gif)

La mappa copre circa 46,3 km². Dal centro storico e da Portapiana puoi volare fino a Quattromiglia e al campus UniCal, ad Andreotta, Castrolibero e Rende centro storico, a Cozzo Piscopani e alle piscine di Casali. Dalla mappa di gioco raggiungi anche Diodato, Cozzo San Lorenzo, Sant’Ippolito, Borgo Partenope e Donnici. Terreno, altezze e tetti vengono da un rilievo laser, strade e nomi soprattutto da OpenStreetMap, i palazzi più noti dalle foto. Per le facciate di molte case usiamo stime. [Borghi a ovest](docs/places/borghi-ovest.md) · [Frazioni a sud](docs/places/frazioni-sud.md)

Per vedere il [Castello Normanno e il Rosario](docs/places/rende-piazza.md), apri la mappa, scegli **Rende centro storico** e parti da **Piazza degli Eroi**. A piedi puoi salire dal sagrato al belvedere e fino al portale.

## Comandi

Con **Mappa 3D** passi dalla vista d’insieme della città alle singole strade, anche con il telefono in verticale.

Nella home, ogni scheda ti permette di aprire la **Mappa 3D** sul luogo scelto o di partire con il drone scegliendo **In volo**.

| Azione | Computer | Telefono |
|---|---|---|
| Spostarsi | Trascina | Trascina con un dito |
| Avvicinarsi e allontanarsi | Rotella, **+** e **−** | Due dita, **+** e **−** |
| Girare e inclinare la vista | Trascina con il tasto destro, o trascina la bussola | Trascina con due dita insieme, o trascina la bussola |
| Andare in un punto | Clic | Tocco |
| Nascondere o mostrare i nomi dei luoghi | L, o **Etichette** | Etichetta in alto a destra |
| Contribuire con fotografie | **Invia foto** | **Invia foto** |
| Attivare o lasciare lo schermo intero | F, o i quattro angoli | I quattro angoli in alto a destra |
| Rivedere i comandi | ?, o **Comandi** | Punto interrogativo in alto a destra |

**Torna alla mappa** ti riporta al punto da cui guardavi.

Con **Gioca** puoi pilotare il drone e scendere a piedi.

| Azione | Computer | [Telefono, in orizzontale](docs/guida.md#sul-telefono) |
|---|---|---|
| Muoversi | W A S D | Leva sinistra |
| Salire e scendere in volo | ↑ ↓ (anche E Q) | Leva destra, in alto e in basso |
| Girare | ← → o trascina il mouse | Leva destra, di lato |
| Guardare in su e in giù | Rotella o trascina il mouse. A piedi anche ↑ ↓ | Trascina il paesaggio. A piedi anche leva destra |
| Accelerare o correre | Maiusc | Leva sinistra oltre il bordo |
| Scendere a piedi o tornare in volo | T | Pedone o drone |
| Aprire la mappa | M | Tocca la minimappa |
| Cambiare l’ora | O, poi ← → | Sole in alto a destra |
| Contribuire con fotografie | Invia foto | Invia foto |
| Tornare alla partenza | R | Casa |
| Pausa | P | Pausa in alto a destra |

Sulla mappa tocca un luogo per andarci. Tieni premuto un punto per leggerne indirizzo e coordinate GPS, e toccali per copiarli.

Con **Invia foto → Fotografa** puoi scattare più foto di seguito. Tocca **Fine** per rivederle prima dell’invio. Se hai ricevuto il link [Seconda passeggiata](docs/riprese.md#seconda-passeggiata), tutte le foto di quella serie restano riservate al confronto con il gioco.

Passeggiate, schermo intero, partenze da un indirizzo e altri comandi sono nella [guida al gioco](docs/guida.md).

## Avvio in locale

Servono Node.js 22.13 o successivo e un browser con WebGL 2. I dati della città sono già inclusi.

```sh
npm ci
npm run dev
```

Apri l’indirizzo stampato nel terminale e scegli **Mappa 3D** o **Gioca**. La prima volta la costruzione della città richiede qualche minuto.

All’apertura del gioco arrivano prima il paesaggio e i dettagli della zona di partenza. Le immagini delle zone più lontane si affinano quando ti avvicini. [Come funziona il caricamento](docs/blocchi.md#che-cosa-si-carica-allavvio)

Per provare sul telefono la versione pubblicabile, collegalo alla stessa rete Wi-Fi del computer e apri l’indirizzo indicato accanto a **Network**.

```sh
npm run build
npm run preview -- --host 0.0.0.0
```

## Documenti

| Per | Leggi |
|---|---|
| Giocare | [Guida al gioco](docs/guida.md) |
| Mandare foto | [Come fotografare](docs/riprese.md) · [Che cosa succede alle foto](docs/raccolta.md) |
| Modificare il gioco | [Istruzioni di lavoro](AGENTS.md) · [Città a blocchi](docs/blocchi.md) · [Realismo](docs/realismo.md) |
| Costruire altre città | [Strumenti comuni e dati locali](docs/strumenti.md) · [Installazione, esempi e test](tools/README.md) |
| Orientare una foto | [Cercare i riferimenti con `npm run posa -- --ritrova <foto>`](docs/foto-citta/README.md#ritrovare-i-punti-su-unaltra-foto) |
| Curare foto e muri | [Regia](docs/regia.md) · [Catalogo fotografico](docs/riferimenti/README.md) · [Atlante](docs/riferimenti/atlante/README.md) · [Registro degli edifici](docs/ontologia.md) |
| Misurare dalle foto | [Pose e confronti](docs/foto-citta/README.md#misurare-una-posa) · [Aperture da più viste](docs/foto-citta/README.md#misurare-le-aperture) · [Scarti al suolo](docs/foto-citta/README.md#misurare-uno-scarto-al-suolo) |
| Conoscere i luoghi | [Centro storico](docs/places/centro-storico.md) · [Corso Mazzini](docs/places/corso-mazzini.md) · [Città 2000 e via degli Stadi](docs/places/via-stadi.md) · [Zona nord](docs/places/zona-nord.md) · [Zona est](docs/places/zona-est.md) · [Rende](docs/places/zona-rende.md) |
| Misurare la fluidità | [Rapporto di volo](docs/prova-di-volo.md) |
| Preparare le app per telefono | [Guida iOS](ios/README.md) · [Guida Android](android/README.md) |

Per un problema di gioco usa **Pausa → Segnala un problema**. Per proporre un’idea o una modifica al codice apri una [issue su GitHub](https://github.com/CarloLucibello/Cosenza3d/issues).

## Usare il modello

Il modello 3D della città, cioè le geometrie, le facciate e le texture create dal progetto, è a disposizione di tutti con licenza [CC BY 4.0](LICENSE-MODELLO). Puoi usarlo, modificarlo e distribuirlo, anche a fini commerciali, se citi Cosenza3d con un link al sito e alla licenza e dici se lo hai modificato. Per esempio:

> Modello 3D: [Cosenza3d](https://www.cosenza3d.it/) di Carlo Lucibello, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

Se lo usi in un software, ci fa piacere saperlo, anche se non è obbligatorio. Scrivi a [cosenza3d@gmail.com](mailto:cosenza3d@gmail.com) o apri una [issue](https://github.com/CarloLucibello/Cosenza3d/issues).

## Crediti e licenze

Cosenza3d è un progetto di [Carlo Lucibello](https://carlolucibello.github.io/).

| Che cosa | Licenza |
|---|---|
| Codice | [MIT](LICENSE) |
| Modello della città | [CC BY 4.0](LICENSE-MODELLO) |
| Dati, foto e texture di altri autori, anche dentro il modello | Quelle indicate nelle [attribuzioni](public/data/README.txt) e nel [catalogo fotografico](docs/riferimenti/README.md) |
