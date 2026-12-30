# Quanta città possiamo già leggere dalle foto?

[Proposta per la pipeline](README.md) · Catalogo del [30 dicembre 2026](https://github.com/CarloLucibello/Cosenza3d/tree/362fd26c9fe1c6e7e7787fb3dd31e87a692cbecc/docs/riferimenti) · Solo riferimenti pubblici. I due esperimenti usano campioni diversi. Nessuna misura entra nel gioco.

## 1. Copertura nominale

Delle 1.216 immagini, 124 sono le viste verticali dell’atlante. Delle altre 1.092, 351 sono marcate storiche e 203 hanno solo viste dall’alto o dettagli. Rimangono 538 immagini con almeno un tag `frontale` o `scorcio`. Escludendo sei foto riservate ai controlli per ID o impronta, **532** entrano nello studio. L’assenza del tag storico non garantisce che l'edificio sia ancora così.

| Che cosa sappiamo di queste 532 foto | Foto distinte |
|---|---:|
| Almeno un soggetto con punto preciso nel catalogo | 401 |
| Almeno un soggetto collegato a una sagoma | 151 |
| Punto di scatto documentato | 43 |
| Anche direzione dello scatto documentata | 17 |

Le categorie si sovrappongono. La posizione del soggetto e quella della fotocamera hanno usi diversi. I 310 soggetti comprendono anche piazze e monumenti. 123 hanno almeno due viste di lavoro, 39 di questi citano sagome. Solo **2 su 39** comprendono almeno un lato ammesso dal [filtro dei prospetti generici](../../scripts/serie/generici.mjs), anche contando quelli corti o in aderenza. Questo è un limite dell’associazione per etichetta. Resta da controllare quale lato si veda, quanto e con che precisione.

| [Griglia dell’atlante](../riferimenti/atlante/README.md) | Settori con soggetto localizzato | Foto distinte |
|---|---:|---:|
| A–H, rettangolo sud con centro storico, Corso e ovest | 34 / 56 | 332 |
| I–N, nord | 11 / 24 | 28 |
| O–P, est | 4 / 8 | 21 |
| Q–V, Rende | 5 / 36 | 20 |
| Totale | **54 / 124** | **401** |

G6, G7, H6 e H7 insieme raccolgono 180 delle 401. Una foto può contare in più settori. Una sola foto basta per conteggiare un settore, quindi questa tabella sovrastima la copertura utile per ricostruire intere strade. Le celle vuote possono contenere palazzi visibili sullo sfondo di altre foto.

## 2. Cosa possiamo recuperare cercando oltre le etichette?

[Campione fisso](campione.txt) di 213 foto su 532, scelte per disponibilità locale con SHA-256 corrispondente. È sbilanciato verso il centro. Su 22.578 coppie possibili, 245 condividono almeno un soggetto frontale o di scorcio. Per altre 264 la distanza minima fra due soggetti localizzati è al massimo 100 m. Ci sono 172 immagini in queste due classi e 41 senza compagni. Come controllo esplorativo prendiamo le prime 250 coppie con distanza minima nota oltre 1 km, ordinate per SHA-256 dei due ID ordinati e separati da uno spazio.

| Coppie | Provate | Primo allineamento | Punti distribuiti | Andata e ritorno |
|---|---:|---:|---:|---:|
| Stesso soggetto | 245 | 97 | 65 | 59 |
| Soggetti diversi e vicini | 264 | 41 | 17 | 11 |
| Soggetti diversi e lontani | 250 | 25 | 0 | 0 |
| Totale | 759 | 163 | 82 | **70** |

1. [Lettore delle serie](../../scripts/serie/allinea.py) con lato lungo massimo 1.200 px, ORB e SIFT, omografia stimata con RANSAC dal primo ID al secondo. Lo usiamo qui fuori dal suo caso abituale di scatti consecutivi.
2. Richiediamo errore mediano al massimo 2 px, spostamento relativo almeno 0,01, almeno 8 punti distinti arrotondati e presenza in almeno 4 celle su 9 sia all’origine sia dopo proiezione.
3. Stimiamo da zero l’omografia nell’altro verso. Chiediamo le stesse soglie di errore, spostamento, punti e celle d’origine anche nell’altro scatto. Applicando le due trasformazioni in sequenza ai punti di ciascuna origine lo scarto mediano di ritorno deve restare entro 3 px in entrambi i versi.

Le 59 coppie confermate con lo stesso soggetto riguardano 53 immagini distinte. Le 11 in più estendono l’insieme a **57 foto**. All’ispezione visiva hanno parti comuni al Duomo (7), al Castello (3) e al Rendano (1). Tutte e sette quelle del Duomo coinvolgono `cosenza-duomo-2`. Fra le sei eliminate al terzo passaggio c’erano una vetrina e un palazzo diversi, ma anche due viste simili della salita al Castello.

Abbiamo scelto i controlli dopo aver visto degli errori. Le coppie lontane sono un controllo imperfetto e le soglie vanno provate su altre strade. Un piano comune può essere un’insegna, la chiesa sullo sfondo o una superficie diversa da quella che interessa. Questi risultati non misurano precisione, profondità, scala né velocità di aggiornamento.

## 3. Dove cadono le viste già disponibili nel gioco?

Per 73 delle 532 foto abbiamo 76 inquadrature di confronto. Usiamo la posa e la risoluzione **del gioco** come approssimazione. Per ogni inquadratura [cerchiamo](../../scripts/serie/analisi.mjs) gli edifici entro 60 m e 65° dall’asse, con lati esterni lunghi almeno 5 m e alti almeno 2 m. Su una griglia 10 × 6 contiamo i centri che cadono nell’immagine, con lo stesso edificio in primo piano nel settore angolare orizzontale e una risoluzione di 6 cm/px o migliore su entrambi gli assi. La stima può sbagliare lato e trascura ostacoli come alberi, ponteggi e tende.

La prima prova della [#156](https://github.com/CarloLucibello/Cosenza3d/issues/156) limitava la ricerca ai cinque edifici meglio classificati per foto, come nella lettura delle serie. Questi sono i risultati ripetibili in `risultati.primiCinque`.

| Minimo 12 punti su 60 | Foto | Coppie foto–lato | Lati distinti | In almeno due foto |
|---|---:|---:|---:|---:|
| Tutte le ipotesi | 45 | 92 | 75 | 15 |
| Su sagome non indicate dai tag frontali o di scorcio della foto | 21 | 38 | 32 | 6 |
| Ammessi dal filtro generico, tutti fuori da quei tag | 10 | 13 | 12 | **1** |

Una coppia foto–lato conta una volta anche se esistono più inquadrature. Alzando il minimo a 24 punti restano 56 lati, di cui 22 fuori dai tag e 7 generici. **Nessuno dei sette** ricorre in due foto. I lati sono quelli delle sagome, che non coincidono sempre con i prospetti architettonici.

La [scheda di strada](README.md#scheda-di-strada) considera **tutti** gli edifici nel cono di ricerca. Alla soglia di 12 celle le associazioni passano da 92 a 96, i lati da 75 a 78 e quelli ripetuti da 15 a 16. Con 24 celle rimangono 57 lati, di cui 11 ripetuti. Il numero di lati generici resta invariato a entrambe le soglie. Il campo `ordine` indica la posizione dell’edificio nella graduatoria di quella vista.

### Due foto, due decisioni a San Gaetano

Le viste `gaetano-scala` e `gaetano-piazza` si allineano con 75 e 55 corrispondenze nei due sensi sull’immagine intera. Le celle previste su ciascun muro raccontano una storia diversa.

| Superficie | Celle in comune | Decisione proposta |
|---|---:|---|
| Chiesa, `fcc7662e4a8c46dd-2:3` lato 1 | 58 / 60 | Verificare il modello dedicato prima di proporre ritocchi |
| Palazzo a fianco, `fcc7662e4a8c46dd-0:1` lato 2 | 3 / 60 | Chiedere una frontale del palazzo con lo spigolo e l’attacco a terra |

Per il palazzo uno scatto copre 15 celle, l’altro 25. Delle 37 celle complessive le tre in comune sono tutte sulla stessa verticale. Questo non basta a confermare le larghezze. Entrambi gli scatti sono del 2022, [prima dei lavori](../places/fronti-storici.md#san-gaetano). Serve una verifica attuale delle finiture.

## Ripetere

Dalla radice del worktree, con le dipendenze del progetto installate, il primo comando usa solo metadati e geometria. Il secondo verifica il campione e scarica le sole foto mancanti. Se sono già presenti, si può saltare. Il terzo ricontrolla tutte le impronte prima dell’allineamento.

```sh
npm run foto-citta
npm run foto-citta -- --scarica-campione
uv run --script scripts/serie/prova_coppie.py
```

In `.cache/foto-citta/`, `ricognizione.json` riporta settori, confronti, lati e celle, `campione.json` i percorsi locali e `coppie.json` gli esiti per coppia. [Inventario e proiezione](../../scripts/serie/ricognizione.mjs) · [Confronto delle foto](../../scripts/serie/prova_coppie.py). Prova su arrakis con OpenCV 5.1.0, NumPy 2.6.0 e Pillow 13.0.0. Sorgenti e impronte nel [catalogo](../riferimenti/README.md). Il confronto esaustivo dei metadati è limitato a questo campione.
