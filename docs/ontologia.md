# Identità degli edifici e relazioni nella scena

Il [registro](../dati/edifici.json) assegna un ID persistente a ciascuna identità. Il primo censimento comprende **35 edifici, una struttura, 9 complessi e 6.426 identità provvisorie**. Queste ultime raggruppano le parti per sagoma di origine finché manca una lettura più precisa. Il totale serve a controllare la copertura del registro. Il numero di fabbricati reali resta da verificare.

![Ogni parte di una sagoma ha una sola identità. Il registro la collega a complessi e soggetti fotografici. Le impronte dei modelli e dei gruppi di facciata si confrontano con il Catasto.](volo/ontologia/relazioni.svg)

La freccia tratteggiata indica una sovrapposizione geometrica. Una stessa impronta può intersecare più particelle e una particella può contenere più impronte.

## Dalle sagome agli edifici

Ogni pianta mostra i contorni dell’estratto con lo stesso orientamento della vista di gioco. Il colore indica l’identità nel registro e le sigle riportano la parte finale degli ID di origine.

| Via Isonzo · una sagoma, due edifici | Cimitero · due sagome, un edificio |
| --- | --- |
| ![Il condominio rosa a sinistra e l’ex clinica Santoro con il tetto in tegole a destra, nel gioco](volo/ontologia/via-isonzo.jpg) | ![Le due ali dell’edificio a terrazze collegate dal corpo vetrato centrale, nel gioco](volo/ontologia/cimitero.jpg) |
| ![La parte :1 appartiene alla clinica E000030, le parti da :2 a :4 al condominio E000026](volo/ontologia/via-isonzo.svg) | ![Le sagome con ID terminanti in -0 e -1 appartengono entrambe all’edificio E000006](volo/ontologia/cimitero.svg) |

In via Isonzo la sagoma `76666e360e0a4477-0` comprende sia l’ex clinica Santoro (`E000030`, parte `:1`) sia il condominio con logge crema (`E000026`, parti da `:2` a `:4`). Al cimitero succede il contrario. Le sagome `87656e3bc55f4da7-0` e `87656e3bc55f4da7-1` sono le due ali dello stesso [edificio a terrazze](../src/places/est/cimitero-speciali.ts), `E000006`.

## Dal modello al Catasto

Il [modello di via Isonzo](places/via-isonzo.md) ridisegna i contorni dell’estratto. La clinica e il condominio si toccano, quindi nel [confronto catastale](catasto/README.md) formano una sola impronta con entrambi gli ID.

![Via Isonzo. I due edifici del modello formano una sola impronta di 768 m². A destra il suo perimetro tratteggiato è sovrapposto alle due campiture catastali di 655 m² complessivi.](volo/ontologia/confronto.svg)

Le due campiture in giallo coprono insieme l’**84,6% dell’impronta** tratteggiata. Il confronto misura le aree in comune. Per attribuire ciascuna campitura a uno dei due edifici servono altri riscontri.

[Cartografia catastale © Agenzia delle Entrate, CC BY 4.0](catasto/README.md#fonti). Contorni estratti dal WMS e semplificati per il disegno.

## Come leggere la scena

| Oggetto | Identificazione | Relazioni |
|---|---|---|
| Sagoma di origine | ID dell’estratto senza suffisso | Comprende una o più parti. Può attraversare il confine fra due edifici. |
| Parte geometrica | ID completo di `BuildingPart`, anche senza suffisso se indivisa | Appartiene a una sola identità. Porta contorno, cortili, quota o altezza, fonte della misura ed eventuali falde. |
| Edificio o struttura | ID `E` con sei cifre | Può comprendere parti di più sagome. Il Duomo ha solo un modello dedicato. |
| Complesso | ID dello stesso registro | Elenca le identità che lo compongono. Il Castello è rappresentato come complesso con un solo modello, senza inventare una suddivisione interna. |
| Gruppo di facciata | Sagoma e valore di `look`, restituiti da `gruppoFacciata` | Coordina l’aspetto di più parti. Un edificio può avere più gruppi e un gruppo può servire più edifici. |
| Muro e accesso generato | Parte e indice di lato, poi indice di campata | Il [prospetto](prospetti.md) descrive le aperture. Gradini e corrimano conservano il riferimento all’accesso. Lato e campata dipendono dalla geometria corrente. |
| Modello manuale | Percorso sotto `src/places/` senza `.place.ts`, oppure `duomo` e `castello` | Può sostituire parti di diversi edifici, cambiare il contorno di una parte vicina o aggiungere solo arredo. |
| Collisione | Origine della geometria durante la costruzione | Risale alla parte, all’accesso o al modello manuale. Un modello può produrre molti ostacoli, anche sospesi o calpestabili. |
| Soggetto fotografico | Zona e chiave nel [catalogo](riferimenti/README.md) | Può indicare un edificio, un complesso, un insieme di sagome o un luogo senza sagome. Una foto può mostrare più soggetti da angolazioni diverse. |
| Facciata misurata | ID della [scheda](riferimenti/facciate/) | Conserva il tratto di muro, le parti interessate e le foto usate. La misura resta circoscritta a quel tratto. |
| Impronta di confronto | Parti connesse di un gruppo di facciata o ingombro connesso di un modello | Può intersecare più campiture e particelle catastali. Il [rapporto](catasto/README.md) conserva i legami e le aree in comune. |

La [stazione di Vaglio Lise](places/vaglio-lise.md) (`E006464`) comprende il fabbricato viaggiatori, le coperture e strutture dello scalo. Il modello `nord/vaglio-lise` sostituisce anche un oggetto sul piazzale. Una foto delle banchine rimane sul soggetto `vaglio-lise_banchine`. L’atrio ha un legame diretto con il fabbricato viaggiatori (`E000023`). L’ingombro di una pensilina risale al modello. Attribuirlo a un singolo edificio richiede una misura più precisa.

Su un `Palazzo` o su un `Obstacle` di un modello manuale, `edificio` indica a quale identità appartiene quel volume. Il controllo verifica che l’edificio partecipi al modello. Una particella che copre parte di un’impronta condivisa potrebbe riguardare uno solo degli edifici.

## Interrogare i dati

- `node --experimental-strip-types scripts/registro.mjs` controlla la copertura dei sei estratti e la storia degli ID.
- Nella [costruzione della città](../scripts/cantiere.mjs), `city.edifici.perParte.get(id)` risale all’identità e `city.edifici.diSagoma(id)` restituisce tutte quelle associate alla sagoma. `city.modelli` espande le sostituzioni in parti esatte. `city.solids.structures` contiene le collisioni con la loro origine.
- Con `uv run --script scripts/catasto.py` si può cercare per ID o nome nella [mappa locale](catasto/README.md#ripetere-il-confronto). Il file `.cache/catasto/rapporto/edifici.json` raccoglie le relazioni. In `edifici` si trovano parti, complessi, soggetti, modelli e impronte associate direttamente. In `parti` si trovano anche le facciate. In `modelli` compaiono tutte le impronte del modello, comprese quelle ancora da attribuire. Le impronte fuori dall’area di confronto non hanno il campo `caso`. Quelle sotto soglia hanno `caso: null`.
- Per esempio, cercando `E000003` in via Monte Grappa si trovano quattro parti, due gruppi di facciata e due impronte sulla particella `D086_001700.245`. L’identità rimane provvisoria. Il codice della particella e gli ID locali del confronto descrivono il riscontro cartografico di questa edizione.

Il registro riguarda il costruito dei sei estratti di dettaglio. Il terreno dà la quota di appoggio. Strade, corsi d’acqua, ponti, vegetazione e arredo mantengono dati e collisioni propri. Le mesh riunite per materiale, le versioni lontane e i blocchi caricati durante il volo sono rappresentazioni della scena. La costruzione risolve le relazioni prima delle semplificazioni e lascia il registro fuori dai file scaricati in volo.

## Correggere il registro

1. Dopo aver rigenerato le [parti](edifici.md), controlla gli ID cambiati. Se un edificio resta riconoscibile, mantieni il suo ID e aggiorna i selettori in `parti`. Un ID senza suffisso include tutte le parti della sagoma, anche quelle aggiunte in seguito. Dove la sagoma è condivisa, elenca le parti esatte per ciascuna identità.
2. Usa `node --experimental-strip-types scripts/registro.mjs --aggiungi` per assegnare ID provvisori alle sole sagome nuove. Il comando si ferma se manca una parte già dichiarata o se resta da assegnare una parte di una sagoma già divisa. Conserva gli ID esistenti, compresi quelli ritirati.
3. Per una divisione o una fusione assegna le parti una sola volta. Sposta gli ID superati in `ritirati`, per esempio `{"id":"E009001","successori":["E009002","E009003"]}`. Una casa demolita non ha successori: scrivi `{"id":"E009001","successori":[],"demolito":true}`. `risolvi` segue anche le modifiche successive e restituisce tutte le identità attuali. Aggiorna i soggetti, i componenti dei complessi e le misure in base alle fonti disponibili.
4. Verifica le [schede fotografiche](riferimenti/README.md), esegui `npm run riferimenti` e `npm run check:world`. Le schede che puntano a un’identità ritirata richiedono una scelta esplicita. Le foto di un intero isolato restano associate all’isolato.
