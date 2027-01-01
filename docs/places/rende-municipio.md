# Municipio di Rende e piazza San Carlo Borromeo

Il municipio e la chiesa di San Carlo Borromeo, affiancati fra via Rossini e Villaggio Europa. Piante e quote vengono dal [LiDAR del 2009](../rilievo.md), la disposizione dei tetti dalla vista aerea del 10 ottobre 2025, fronti e materiali dalle foto su Wikimedia Commons (2009–2017). Il [catalogo](../riferimenti/rende-municipio.json) riporta fonti e date. Mancano foto recenti per confermare lo stato dei rivestimenti.

| Luogo | Fonte dell'aspetto | Da verificare sul posto |
|---|---|---|
| [Municipio](../../src/places/rende/municipio.place.ts) | Blocco d'ingresso a lastre scure con vetrata, portale strombato, scritta e stemma, ali chiare a tre vetrate, ferro di cavallo attorno al cortile, pannelli solari | Lato nord e scala rossa, fianchi est e ovest, cortile, finestre del corpo posteriore |
| [Chiesa di San Carlo Borromeo](../../src/places/rende/san-carlo.place.ts) | Cupola in ardesia con la vetrata a sud, tamburo in travertino con fascia grigioverde, portico a due piloni con pensilina in legno, lato aperto a nord con il tetto lungo | Lato nord con la torretta, forma delle vetrate, stato recente della copertura |
| Piazza San Carlo Borromeo | Lampioni a tre globi attorno alla chiesa | Pavimentazione, aiuole, panchine e posizione dei lampioni |

## Che cosa è misurato e che cosa è stimato

**Municipio.** Sono misurati la pianta, le quote dei tetti (blocco d'ingresso circa 12 m, ferro di cavallo 11,4 m, ali 8 m), il raggio del ferro di cavallo e del cortile. Le campate del fronte sud sono contate e proporzionate sulle foto. La posizione dei sei gruppi di pannelli viene dalla vista aerea. Sono stimate le finestre del ferro di cavallo, del cortile e dei fianchi, i gradoni verso il cortile e la scala nel passaggio nord.

**Chiesa.** Sono misurati il profilo della cupola (raggio di circa 18 m, sommità a 32 m sul suolo sotto l'edificio), il raggio del tamburo, il colmo del tetto lungo e l'altezza del portico (circa 11 m sulla piazza). La vetrata della cupola segue la vista aerea e le foto da sud. Sono stimati le vetrate del lato nord e ovest, la torretta, il secondo guscio e l'altezza della guglia.

**Piazza e viale.** Il viale d'ingresso in cubetti, largo circa 5 m, e i vialetti che lo incrociano seguono la vista aerea del 2025. Mancano i cordoli, le aiuole fiorite, i paletti luminosi e i tutori degli alberi. Il resto del suolo, gli alberi e le auto vengono dagli strati comuni. La pavimentazione grigioverde con le aiuole curve non è modellata. I lampioni sono in posizione stimata.

## Materiali e dettagli dei due ingressi

Sul computer i rivestimenti derivano da due foto. Lo [script](../../scripts/materiali/rende.mjs) controlla l’impronta delle immagini, rettifica i campioni e corregge le variazioni di luce. Ciascuna texture di 256 × 256 pixel copre 4,8 m di lato. Sul telefono si usano i colori medi.

- Dal [fronte del municipio](https://commons.wikimedia.org/wiki/File:Municipio_-_panoramio_(4).jpg) di Salvatore Migliari, 25 settembre 2011, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), provengono quattro campioni del rivestimento scuro. Si stimano circa 60 cm per lastra contando i giunti sul fronte di 12 m. La stessa foto mostra le otto file di vetri, i due riquadri più scuri, lo stemma e la griglia del cancello. Lo stemma è semplificato.
- Dal [fronte di San Carlo](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Carlo_Borromeo_(Rende).jpg) di Fernando Santopaolo, caricato il 16 aprile 2016, dominio pubblico, vengono sei file di lastre di travertino a destra del portico e cinque campioni della fascia grigioverde sovrastante. L’altezza stimata di una fila di travertino è 80 cm. Il bordo scuro alla base, il montante centrale della vetrata della cupola e i traversi a V seguono la foto. La distribuzione dei colori dei vetri è approssimata.

Per rigenerare i rivestimenti dalla radice del progetto si usano questi comandi.

```sh
npm run riferimenti -- --scarica rende-municipio
node scripts/materiali/rende.mjs
```

Il [controllo delle lastre](../../tests/rende.test.mjs) confronta le coordinate della texture nei vertici comuni ai triangoli della stessa faccia, con tolleranza di mezzo pixel. Al portale e sulla cima dei piloni si usano coordinate locali per evitare che gli arrotondamenti delle normali spostino i giunti.

## Limiti nel gioco

Sotto il portico e nel portale del municipio si cammina, il drone non passa. Il cortile del municipio è chiuso dal blocco d'ingresso. Nella foto si vede attraverso il cancello, ma la vista non basta per ricostruire il passaggio interno. Nel gioco dietro la grata c’è un vetro. Sulla cupola di San Carlo la grana e la tinta dell’ardesia sono stimate. Oltre la distanza dei dettagli i due edifici diventano blocchi semplici, come gli altri luoghi di Rende.

[Edifici](../edifici.md) · [Rilievo](../rilievo.md)
