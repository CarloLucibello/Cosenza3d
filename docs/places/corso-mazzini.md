# Corso Mazzini

Il Corso va da Piazza dei Bruzi a Piazza Bilotti, circa 970 m. È la parte nord dell'area di volo centrale: X da −750 a 0, Z da −1500 a −450.

![Prima a sinistra e dopo a destra. Dall'alto: via Piave, il tratto della scultura di Dalí, Piazza Bilotti e Piazza dei Bruzi](../volo/corso-mazzini.jpg)

| Zona | Contenuto |
|---|---|
| [Piazza dei Bruzi](piazza-dei-bruzi.md) | Municipio, Elmo dei Bruzi, ex Banca d'Italia, chiesa del Carmine, giardino |
| [Tratto sud](corso-mazzini-sud.md) | Da Viale Trieste a Via Adige: banca con le lame bianche, isola centrale, palazzo BNL |
| [Tratto centrale](corso-mazzini-centro.md) | Palazzo degli Uffici, Piazza XI Settembre, palazzo rosso con le balaustre |
| [Tratto nord](corso-nord.md) | Piazza Kennedy e i palazzi fino a Salita Adamo |
| [Piazza Bilotti](piazza-bilotti.md) | Piazza rialzata, padiglione di vetro, *I filosofi guerrieri* |
| [Sculture, arredo e pavimentazione](mab.md) | Le opere del MAB, lampade, panchine, aiuole, greca e cerchi della pavimentazione |

## Come sono fatti i palazzi

Ogni palazzo è descritto come dati: contorno, altezza dei piani, colori e una riga di lettere per piano, una lettera per campata. `W` è una finestra, `B` un balcone, `L` una loggia. Il formato completo è in `src/corso/types.ts` e `src/corso/palazzo.ts` ne ricava facciate, tetti e collisioni. Per correggere un palazzo basta cambiare i suoi dati. I pezzi unici, come le lame della banca, stanno nei file `*-dettagli.ts`.

## Da Via Isonzo a Piazza Kennedy

![Prima a sinistra e dopo a destra: Piazza Kennedy dal Corso, a piedi, alle 9](../volo/corso-kennedy/kennedy.jpg)

Il tratto più percorso è stato riletto il 28 e 29 dicembre 2026 su otto foto con licenza aperta. Per sei di esse la posizione della camera è stata ricavata da punti riconoscibili a terra e sui muri: così il pavimento si raddrizza sul piano del suolo e si misura in metri. Dove nessuna foto copre il suolo vale l'ortofoto AGEA del giugno 2024, e il resto è continuità dichiarata qui sotto.

| Da → a (z) | Foto e data | Materiale e disegno | Passo e misure | Tinta in luce | Certezza |
|---|---|---|---|---|---|
| Via Piave → Via Isonzo (−648 → −703) | `corso-smith-bruzi`, 8 marzo 2026 | Lastre in blocchi. Al centro di ognuno un quadrato di cubetti con una piastra di travertino. Cubetti ad arco fra i blocchi e i negozi | Blocchi ogni 8,8 m, piastra 1,3 m, striscia tattile bianca 0,56 m | Grigio viola, piastre crema | Misurato |
| Via Isonzo → San Giorgio (−703 → −793) | Ortofoto 2024, `corso-dicembre-2019` di notte | Come sopra. Striscia a 2,7–3 m dai negozi ovest, piastre 3,1 m più a est, panche lunghe 4,2 × 0,6 m | 8,8 m | Come sopra | Striscia, piastre e panche misurate; cubetti fra i blocchi stimati |
| San Giorgio → Piazza XI Settembre (−793 → −890) | `corso-smith-centrale` e `corso-smith-sud`, 8 marzo 2026; `corso-tavolini` | Cubetti da 10 cm con malta chiara. Corsia centrale di lastre 55 × 27 cm, larga 10,8 m, con un nastro sinuoso e rosette | Nastro 0,92 m, rosette di 2,8 m di raggio ogni 9,9 m circa. In una su quattro c'è un'aiuola, nelle altre un anello di marmo | Cubetti grigio caldo, nastro viola fra due corsi di lastre grigie | Misurato fino a −830, poi continuità e aiuole dall'ortofoto |
| Piazza XI Settembre (−893 → −967) | `piazza-xi-2022`, 21 ottobre 2022; `xi-settembre-alberi`, 2024 | Celle di cubetti chiuse da fasce triple ad angolo retto (crema, viola, crema) | Fasce 1,05 m, traverse ogni 6,2 m con una riga crema a metà | Crema e viola scuro | Misurato lungo Palazzo Rizzo; il resto della piazza ripete la maglia (stima) |
| Via Arabia → Piazza Kennedy (−993 → −1160) | `corso-verso-kennedy`, 8 marzo 2026 | Le stesse rosette, attorno all'Accoccolata una piazzola di lastre | Aiuole a z −991, −1030, −1069, −1108, −1146 | Come fra San Giorgio e la piazza | Misurato fino a −1050, poi continuità e aiuole dall'ortofoto |
| Piazza Kennedy, a sud di z −1209 | `kennedy-torre`, 8 marzo 2026; ortofoto 2024 | Cubetti scuri con coppie di righe chiare ad arco attorno alla vasca | Vasca di pietra di 6 m a (−494, −1192) | Grigio scuro, righe avorio | Tracciati dall'ortofoto, forma dalla foto |
| Piazza Kennedy, a nord di z −1209 | `kennedy-torre` e `kennedy-asse`, 8 marzo 2026 | Lastre grigie fra due fasce chiare, cubetti lungo i negozi, disco crema con Ettore e Andromaca, percorsi tattili | Disco di 3,45 m di raggio, fasce 0,42 m, percorsi 0,8 m | Grigio azzurro, crema | Misurato |

**Che cosa non torna con l'idea di partenza.** Il Corso non è una distesa di lastre grigie con fasce diritte: è soprattutto porfido in cubetti, con lastre al centro e un nastro viola. In Piazza Kennedy la grande aiuola in primo piano è una vasca di pietra bassa con un alberello.

**Facciate.** I fronti hanno piani terra di pietra a lastre con lo zoccolo, vetrine dipinte (24 disegni), insegne di fantasia (16) e tende. Le soglie seguono il selciato e gli architravi restano in piano. Nelle foto del 2026 il fronte est di Piazza Kennedy è circa 2 m più indietro della sagoma EUBUCCO: con quello scarto i piedi dei muri cadono a terra e i confini fra le case coincidono con quelli del rilievo. Le tre case a nord seguono la foto, la casa crema e il palazzo a balconi curvi stanno ancora sulla sagoma.

**Peso.** Con le impostazioni da telefono il volo sul Corso passa da 1.302.057 a 1.335.308 triangoli (limite 1.420.000) e da 114 a 115 MB di geometrie (limite 120). Sul telefono rosette e statue hanno metà dei lati, la pietra dei piani terra è una tinta unita e sedie e tavoli compaiono entro 55–70 m.

Altre viste prima e dopo: [San Giorgio](../volo/corso-kennedy/giorgio.jpg) · [Piazza XI Settembre](../volo/corso-kennedy/piazza-xi.jpg) · [Via Isonzo](../volo/corso-kennedy/via-isonzo.jpg) · [Piazza Kennedy da nord](../volo/corso-kennedy/kennedy-nord.jpg)

**Stimato.** La trama delle pietre (corsi di 52 cm), i nomi sulle insegne e la merce, la disposizione dei negozi dove la folla li copre, il numero dei petali dei balconi curvi, le facciate fra z −1050 e −1160.

Le coppie [`corso-accoccolata`, `corso-san-giorgio`, `corso-verso-sud` e `corso-cariatide`](../riferimenti/confronti/issue-61.json) ripetono le inquadrature del 2026. Le pose di `piazza-kennedy`, `kennedy-corso` e `piazza-xi` sono state corrette: erano spostate di 22–36 m.

## Quote e LiDAR

Gronda, tipo di tetto e corpi interni dei palazzi seguono la superficie a 1 m del Ministero dell'Ambiente (voli 2009, 2011 e 2014). Le foto contano i piani, il LiDAR dà la quota: `ground` e `floor` sono scelti perché la gronda coincida, e il numero di piani cambia solo dove l'altezza di piano sarebbe sotto 2,8 m o sopra 4,6 m e non c'è una foto. Dove un contorno copriva corpi di altezza diversa o un cortile aperto, è stato diviso lungo il rilievo con lati diritti, paralleli o perpendicolari al lato lungo, senza lati sotto 1 m e senza fessure fra un corpo e l'altro (nomi con «corpo 2», «corpo 3»; `tests/corso-contorni.test.mjs` controlla lati, area e sovrapposizioni). Scarto del gioco dal LiDAR, mediana e medio in metri: sud −0,02 e 1,72, centro +0,10 e 1,74, nord +0,05 e 1,80, Piazza dei Bruzi +0,04 e 1,86.

Il LiDAR mostra la città prima del 2014: dove le foto del 2017-2026 contano più piani (soletta BNL, torre olivastra, palazzo arancio di Tosti e KIKO, palazzo a portico di Piazza dei Bruzi) il gioco segue il rilievo e il dubbio resta aperto. Piazza Bilotti, il suo padiglione e la vela non c'erano: il terreno è libero e pianeggiante, la piazza rialzata del 2016 è un piano sopra di esso.

## Fonti

**Valgono solo foto dal 2015 in poi, con una data dimostrabile**: data di scatto, data su Wikimedia Commons, data dell'articolo o della stampa. Sono state scartate le foto precedenti e quelle senza data. Le foto servono al confronto visivo, non sono nel repository e non diventano texture. L'elenco con autori, licenze e date è nella scheda di ogni zona.

- **Foto da terra.** Le più utili sono quelle di Benjamin Smith dell'8 marzo 2026 (CC BY-SA 4.0), per esempio [Corso Mazzini 4](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_4.jpg).
- **Veduta aerea.** [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9), immagine Vantor del 10 ottobre 2025, circa 0,34 m per pixel. È stata usata a vista per dividere gli isolati, tracciare la pavimentazione e riconoscere i tetti.
- **Sculture.** Enzo Le Pera, *Guida alle sculture di Cosenza*, stampata nell'ottobre 2023. Le singole foto della guida non riportano la data di scatto.
- **Contorni, strade e nomi.** EUBUCCO v0.2 e OpenStreetMap, con licenza ODbL.

## Fuori dal Corso

- **Ponte San Francesco di Paola** di Calatrava, `src/corso/calatrava.ts`. L’asse viene da OpenStreetMap. La [scheda del ponte](../ponti.md#ponte-san-francesco-di-paola) distingue le misure di progetto dalle stime su foto e ortofoto.
- **Palazzo con giardino pensile** di via Macallè, `src/corso/giardino.ts`. Il fronte viene dalla foto [Corso Mazzini 1](https://commons.wikimedia.org/wiki/File:Cosenza_-_Corso_Mazzini_-_1.jpg), prato e piscina sul tetto dalla veduta aerea. I lati sulle altre strade sono stimati.

## Cosa resta stimato

- Le altezze dei piani. Gronda e tetti sono quelli del LiDAR (vedi sotto), il numero di piani viene dalle foto e l'altezza di piano è il resto.
- I fronti senza foto e i lati sulle strade laterali. Hanno finestre generiche.
- La posizione di molte sculture, con uno scarto di alcuni metri. Le [figure più grandi](mab.md#figure-e-piedistalli-30-dicembre-2026) sono alla misura della guida. Per la [Spirale di Pomodoro](spirale.md) il riferimento è la fascia chiara vicino a Viale Trieste. Per il [Bifrontale di Consagra](consagra.md) sono gli ombrelloni accanto alla vela di Piazza Bilotti.
- Gli edifici oltre il primo fronte, generati dalle sagome.
