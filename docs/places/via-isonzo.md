# Via Isonzo, da via Monte Santo alla scalinata dei Leoni

Verifica del 27 dicembre 2026 · [Foto per isolato](../riferimenti/indice.md#via-isonzo) · [Formato delle descrizioni](../../src/corso/types.ts)

Prima strada descritta palazzo per palazzo fuori da Corso Mazzini. È lunga circa 220 m e sale da est a ovest, da 233 a 242 m. Il formato è quello del Corso, con due aggiunte: il tetto `court` attorno a una corte e i giunti del bugnato su un singolo piano, in `storeys`. I dati sono in `src/isonzo/`: `nord.ts` e `sud.ts` per i palazzi, `inps.ts` per l'ex INPS, `scalinata.ts` per il fondo della via, `dettagli.ts` per lampade, pluviali, portali e alberelli. Il luogo è `src/places/via-isonzo.place.ts`.

## Perché questa strada

Un fronte è leggibile se in almeno una foto dal 2015 in poi si contano piani e campate, anche solo di una parte.

| Strada | Fronti leggibili | Lunghezza | Nota |
|---|---:|---:|---|
| **Via Isonzo** | 9 su 13 | 220 m | Foto del maggio 2026 a 2048 pixel, più una di agosto |
| [Piazza della Riforma](piazza-della-riforma.md) | circa 9 su 12 | 120 m | Conteggio preliminare, da verificare sui fronti |
| Viale degli Alimena | 5 | 700 m | Ex INAM su due lati, Eurospar e i due palazzi vicini |
| Piazza Loreto e via Misasi | circa 10 | 900 m | Chiome fitte davanti ai fronti di via Misasi |
| Viale Mancini | circa 7 | 2 km | Palazzi lontani dalla camera, tratti da localizzare |
| Città 2000 e via degli Stadi | già modellate come luoghi | — | Mancano frontali recenti dei condomini |

## Fonti

| Fonte | Data | Uso |
|---|---|---|
| [Corriere della Calabria, «Una strada, tante storie»](https://www.corrieredellacalabria.it/2026/05/03/una-strada-tante-storie-cosi-via-isonzo-e-cambiata-come-lanima-di-cosenza/), otto foto | 3 mag 2026 | Quasi tutti i fronti, scalinata, marciapiede |
| [QuiCosenza, perdita idrica](https://quicosenza.it/news/cosenza-perdita-idrica-via-isonzo-acqua/) | 3 ago 2026 | Palazzi rosa e arancione, palazzo a corte |
| [Gazzetta del Sud, ex INPS](https://cosenza.gazzettadelsud.it/articoli/cronaca/2023/10/29/fitti-passivi-lasp-di-cosenza-mette-fine-agli-affari-doro-32e33bbe-b72c-43c9-8bf6-964c0686b802/) | 29 ott 2023 | Fronte dell'ex INPS prima dei ponteggi |
| [QuiCosenza, scalinata](https://quicosenza.it/news/cosenza-scalinata-dei-due-leoni-progetto/) e [Cosenza Post, araucaria](https://www.cosenzapost.it/cosenza-una-tac-per-salvare-la-storica-araucaria-della-scalinata-dei-due-leoni-controlli-a-25-metri-daltezza/) | feb e nov 2026 | Vasca, leoni, albero, palazzo ocra |
| [Cosenza 2.0, asta benefica](https://www.cosenzaduepuntozero.it/solidarieta-oggi-a-cosenza-lasta-benefica-hasta-cuanto-podemos/) | 28 dic 2025 | Nome e posizione del Foor Nada in piazza Due Leoni |
| Sei foto serali del contributo privato `C3D-58F19627` | 28 dic 2026 | Locale, arredi e affacci sulla piazzetta |
| Nove foto serali del contributo privato `C3D-15467C16` | 28 dic 2026 | Tavoli, pavimento, vetrina e ingresso. L’ottava è riservata alla verifica |
| [LiDAR del Ministero dell'Ambiente](../rilievo.md) | 2009-2014 | Gronde, tetti, corti e suolo |

Le foto sono riferimenti e non sono nel repository. **La foto di agosto è specchiata alla fonte**: la P del parcometro e la marca dell'escavatore si leggono al contrario. Raddrizzata, la sequenza dei palazzi coincide con quella di maggio.

## Come sono state misurate le campate

La posizione della fotocamera si ricava dagli spigoli dei palazzi, noti dalle sagome EUBUCCO e dal LiDAR. Da lì ogni pixel di una facciata diventa una distanza lungo il muro e una quota.

| Foto | Punti noti | Errore | Posizione |
|---|---:|---|---|
| Vista verso ovest | 7 spigoli | fino a 12 pixel su 2048 | (−491, −652), azimut 254° |
| Ex INPS | fascia, portico e uno spigolo | circa 0,2 m sulle quote | (−495, −656), azimut 201° |
| Ex clinica | gronda, spigolo est, marcapiani e finestre | circa 0,4 m sulle quote del palazzo di fronte | (−461, −657), azimut 20° |
| Agosto, raddrizzata | 6 spigoli | circa 1 m in orizzontale, quote incerte | (−585, −620), azimut 59° |

Le prime tre pose sono nel [manifesto dei confronti](../riferimenti/confronti/issue-61.json). Per ripeterle: `npm run confronti -- isonzo-ovest isonzo-inps isonzo-clinica`. I muri generici letti dalle foto si controllano nella [Regia](../regia.md).

La stessa vista dà la sezione della strada: marciapiede nord di circa 2 m, carreggiata di 9-9,5 m con sosta sui due lati, marciapiede sud di circa 3 m. Il gioco usa 9,2 m, con l'asse spostato di 1 m verso sud rispetto a OpenStreetMap. Prima la carreggiata era di 5,1 m.

## Visto e stimato

| Isolato | Visto | Stimato |
|---|---|---|
| Ex INPS `7dae…` | Fronte su via Isonzo: portico, travertino, mattoni, balconi curvi | Gli altri tre lati |
| Palazzo bugnato `8cc1…` | Cinque campate su sei, bugnato, colori, persiane, zoccolo | Campata est, portone, fianchi e retro |
| Palazzo rosa `b690…` est | Sette campate, portale, marcapiani, prima campata sul fianco | Resto del fianco, retro |
| Palazzo arancione `b690…` ovest | Metà est del fronte, portale, attico | Metà ovest, ultimi due piani |
| Ex clinica Santoro, civico 38 `7666…:1` | Tutto il fronte | Piano terra dietro le auto, porta e finestre su via Monte Santo, viste solo dall’alto |
| Edificio a corte fra via Sabotino e via Monte Grappa `7d9e…` | Colore, gronda e fianco est, da lontano | Campate, balconi e piano terra |
| Palazzo arancio a corte `42a4…` | Metà ovest del fronte, prima campata su via Monte San Michele | Metà est, portone, altri lati |
| Casa salmone, civico 65 `d527…` | Piano terra | Piani alti |
| Condominio con logge crema `7666…:2`-`:4` | Primo piano e serrande, spigolo est e passo dei piani accanto alla clinica. L'attribuzione è probabile | Fianchi, campate sopra il secondo piano |
| Casa d’angolo a est di via Monte Santo `932e…` | I due fronti, con balaustre di pietra al primo piano e ferro al secondo (`C3D-434BA73C`, foto 12–14) | Retro |
| Isolato verso la scalinata `52d2…` | Spigolo su via Monte Grappa | Tutto il resto |
| Casa chiara `0005…` | Colore, da lontano | Campate e aperture |
| Palazzo ocra `a875…` | Fronte sulla scalinata, zoccolo in pietra | Fronte su via Sabotino, ultimo piano del corpo in salita, retri |
| Angolo con via Monte Santo `4cda…` | Nastro di finestre e balconcini su via Isonzo, balconi profondi su via Monte Santo (`C3D-434BA73C`, foto 15, direzione 204°) | Retro e altezze dei piani |

I due angoli a est di via Monte Santo verso il Corso restano quelli di [Corso sud](corso-mazzini-sud.md) e [Corso centro](corso-mazzini-centro.md).

## Il portico dell’ex INPS

Le viste del [Corriere della Calabria di maggio 2026](../riferimenti/indice.md#via-isonzo) e della Gazzetta del Sud di ottobre 2023 mostrano la stessa sequenza. Fra i primi due pilastri c’è una finestra con davanzale e serranda scura. Seguono i portoni di legno a doghe verticali. Il bordo scuro in alto e la fascia a metà dell’architrave raccolgono le colature, più lunghe in corrispondenza dei giunti.

Nel [modello](../../src/isonzo/inps.ts) il passo dei corsi dei pilastri è di circa 52 cm. Quello delle stecche delle serrande e dei filari di mattoni è di 7,5 cm. Sono stime anche la larghezza dei portoni (2,1 m), la profondità degli imbotti centrali (31 cm) e l’altezza delle finestre sopra il portico (1,96 m). I materiali sono disegnati nel gioco. Le foto di stampa servono solo per leggere proporzioni, tinte e disposizione. Sul telefono restano i colori, la finestra e le due fasce scure del portico. Sul computer si vedono anche le doghe, le stecche delle tapparelle e i traversi dei vetri. Lo spessore dei pilastri e la quota del cornicione restano quelli del modello precedente. La vista di scorcio tende a nascondere la parte bassa delle finestre.

## Dove si trova l’ex clinica

La clinica è all’angolo con via Monte Santo. Fino al 28 dicembre 2026 il gioco la metteva circa 170 m più a ovest, all’angolo con via Monte Grappa. Il civico 38 è [documentato](https://www.regione.calabria.it/wp-content/uploads/2024/04/decreto_5636_del_23-04-2024revoca-santoro.pdf#page=4), ma da solo non dice quale isolato sia.

| Nella foto | Via Monte Santo | Via Monte Grappa |
|---|---|---|
| Fronte di circa 18,5 m | 18,7 m | 33 m |
| Tetto rosso scuro a destra, gronda chiara a sinistra | Sì, nella vista aerea | Tetto piano marrone |
| Vicino più alto attaccato a ovest | Condominio, 9 m più alto | Nessuno, c’è via Sabotino |
| Oltre la traversa, casa a coppi con la gronda a 246,2-246,6 m | 245,5-246 m nel LiDAR | Palazzo con attico |

L’ultima riga è la prova più forte: la foto è stata allineata alla sola clinica, e la gronda dall’altra parte della strada cade alla quota giusta. La fotocamera è fissata a 1,6 m dal suolo.

## Scalinata dei Leoni

La via finisce contro una scalinata larga 12,6 m che sale da 241 a circa 250 m fra il palazzo ocra e un giardino murato. Si percorre a piedi da entrambi i lati della vasca.

- **Visto:** prima rampa a tutta larghezza, ripiano con la vasca, due rampe laterali con corrimano neri, muri con cappa in pietra, pilastro con vaso, siepe, due lampioni in ghisa, due piccoli leoni bianchi.
- **Dal LiDAR:** quote dei ripiani, salto di 6 m fra i due corpi del palazzo ocra (gronde a 258,9 e 265 m), cime dell'araucaria e del cedro a 268 e 271 m.
- **Stimato:** numero dei gradini (circa 54), diametro della vasca (4,4 m), posizione dei ripiani lungo la salita.

L’araucaria ha un fusto inclinato, palchi di rami più larghi in alto e ciuffi di fogliame distribuiti lungo i rami. Sul telefono si usano meno palchi e ciuffi. La cima è a circa 268 m dal LiDAR. La geometria dei palchi è stimata dalle foto del 2026. I ciuffi, il cedro e le siepi riusano le [piante del gioco](../../src/vegetation.ts). Gli ostacoli della scalinata escludono gli alberi generici sovrapposti.

## La piazzetta in cima ai gradini

Il muro basso a sud della piazzetta è il fronte del Foor Nada. Nelle foto si distinguono la vetrina con le bottiglie, la porta a vetri con i ferri curvi, la tenda con la scritta, tre cactus e il paravento sul vicolo. Oltre il vicolo si vede una porta sotto una tenda chiara. Sul lato opposto della piazza si vedono due ingressi rialzati, il pluviale fra i due e la balaustra.

Il [modello](../../src/isonzo/piazzetta.ts) parte dall’ultimo gradino, a 250,09 m. Della parete di 8,8 m della sagoma `68e82d9e88794b87-0` rimangono circa 7,1 m davanti alla piazza. Il muro del giardino copre il resto. Le foto inquadrano soprattutto il piano terra. Le sagome, i tetti e i piani superiori restano quelli del gioco.

Le pose sono stimate a vista. Anche le misure degli arredi sono indicative. Il piano dei tavoli è di 72 cm di lato e 22 mm di spessore, a 1,07 m da terra. Gli sgabelli sono alti 72 cm. La disposizione dei sei tavoli, l’estensione dell’ombrellone e il contorno dell’aiuola sono ricostruiti dalle parti visibili in più scatti.

La luce rossa altera i colori delle foto. Le tinte diurne sono stimate e la stufa è spenta. I [vetri e le insegne](../../src/isonzo/vetrine.ts) sono disegnati nel gioco. Gli interni sono piatti e le scritte che non si leggono sono omesse. Nello scatto tenuto da parte per la verifica si ritrovano la porta fra i due vasi e lo zerbino. La prospettiva e i riflessi sul vetro restano approssimativi.

Nel contributo `C3D-15467C16` si vedono i fili di lampadine rosse del Foor Nada, le luci dietro il bancone e l’ingresso del Flora. Nel gioco le 36 lampadine seguono i cavi e si accendono al calare del sole. Il riflesso sullo smalto dei tavolini e sulle lastre sotto l’ombrellone è stimato. L’ottavo scatto resta riservato alla verifica.

Le tre coppie mostrano il gioco prima (a sinistra) e dopo (a destra), guardando prima il locale, poi la scala e infine l’aiuola.

![Piazzetta dei Due Leoni prima e dopo, dalle stesse inquadrature](../volo/via-isonzo/piazzetta.jpg)

La stessa piazzetta alle 21, vista da sotto l’ombrellone.

| Prima | Dopo |
|---|---|
| ![La vetrina e i tavolini al buio](../volo/via-isonzo/luci-prima.jpg) | ![Le lampadine sul filo, il bancone e il riflesso rosso sulle lastre](../volo/via-isonzo/luci-dopo.jpg) |

## Costo

| | Computer | Telefono |
|---|---:|---:|
| 33 volumi in 12 isolati, da vicino | 66.730 triangoli | 30.152 |
| Gli stessi, da lontano | 5.215 | 3.811 |
| Portico, particolari e scalinata | 9.506 | 3.630 |

Sono circa 2.000 triangoli per volume da vicino sul computer e 900 sul telefono. Sul telefono le aperture compaiono entro 120 m, contro i 230 m del Corso, e i retri sono lisci. Nel volo lungo il Corso si passa da 778.300 a 785.116 triangoli, con un limite di 795.000, e da 82,3 a 83,4 MB di geometrie, con un limite di 83 arrotondato all'intero.

Rispetto al LiDAR lo scarto mediano delle quote è −0,08 m e quello medio 1,39 m. Nei tre tratti del Corso il medio va da 1,74 a 1,82 m.

Il lavoro ha richiesto circa un'ora e mezza con quattro agenti, comprese le aggiunte al generatore e la ricerca delle foto. Con le pose già risolte, descrivere un isolato visto in foto richiede pochi minuti. Il tempo va soprattutto nelle parti fuori dal generatore: portico e scalinata hanno preso 35 e 47 minuti di agente.

La tabella riporta il costo all’integrazione iniziale di via Isonzo. Il volo è stato misurato di nuovo dopo il lavoro su Castello e araucaria. [Misure e limite attuali](../prova-di-volo.md#castello-e-araucaria)

## Differenze note

- I ponteggi sull'ex INPS e la recinzione di cantiere, visti nel 2026, sono temporanei e non ci sono.
- Il bugnato ha solo i giunti orizzontali. I timpani sopra le finestre sono cornici piatte. Le ringhiere curve della clinica sono dritte.
- Il passo dei mattoni dell’ex INPS è uniforme. La foto mostra variazioni e rappezzi.
- Le chiome generiche hanno foglie più grandi del vero da vicino.
- Mancano condizionatori, piante sui balconi, graffiti, cartelli e grate del palazzo ocra. → [#72](https://github.com/CarloLucibello/Cosenza3d/issues/72)
- Riguardano tutto il gioco: auto semplificate, asfalto uniforme e azzurrino, riflesso caldo sotto i balconi.

Le ultime tre voci vengono dalla critica di un agente che non aveva visto il lavoro. Dalla stessa lista sono già corretti il verso e il numero delle auto, il colore dei mattoni e della pietra, la sagoma dell'araucaria, i pannelli della prima loggia, i lampioni e la chioma degli alberelli.

- **Dell’edificio a corte in via Monte Grappa non c’è una foto da vicino.** Volumi e quote vengono dal LiDAR, le campate sono stimate. → [#63](https://github.com/CarloLucibello/Cosenza3d/issues/63)

## Prima e dopo

A sinistra il gioco prima della modifica, a destra dopo, dalla stessa posa. Le tre coppie sull’ex clinica sono del 28 dicembre 2026, quando è stata spostata. L’incrocio e la vista dall’alto precedono lo spostamento.

![Verso la scalinata](../volo/via-isonzo/ovest.jpg)
![Ex INPS](../volo/via-isonzo/inps.jpg)
![Ex clinica Santoro, dalla posa della foto](../volo/via-isonzo/clinica.jpg)
![Angolo con via Monte Santo](../volo/via-isonzo/monte-santo.jpg)
![Edificio a corte in via Monte Grappa](../volo/via-isonzo/monte-grappa.jpg)
![Scalinata dei Leoni](../volo/via-isonzo/scalinata.jpg)

L’araucaria è stata ripresa di nuovo dalla stessa posa fotografica. [Prima](../volo/castello-isonzo/isonzo-prima.jpg) · [Dopo](../volo/castello-isonzo/isonzo-dopo.jpg)
![Incrocio con via Monte Grappa](../volo/via-isonzo/incrocio.jpg)
![Dall'alto](../volo/via-isonzo/alto.jpg)
