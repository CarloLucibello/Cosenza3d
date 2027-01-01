# Facciate generiche per epoca

Il [censimento](../edifici.md#schede-degli-edifici) dà la distribuzione delle epoche per sezione. La foto mostra la facciata al momento dello scatto. Intonaci, serramenti e tende possono essere molto più recenti della struttura. Perciò il confronto serve a scegliere forme e dettagli plausibili. Solo un edificio dell’estratto ha l’anno in EUBUCCO.

## Dal volo alla strada

Le dimensioni nella tabella sono **stime di modellazione** in centimetri. La prima misura è la larghezza della fascia visibile della cornice attorno all’apertura, la seconda lo spessore del davanzale. Le foto oblique non consentono misure dirette. Dove manca una foto ravvicinata della stessa famiglia, gli intervalli riprendono quelli della famiglia vicina. I rimandi indicano analogie visive, senza attribuire una data a un palazzo. Le ultime due classi sono particolarmente difficili da distinguere.

| Classe | Da lontano e a mezza distanza | Da vicino, cornice / davanzale | Usura e aggiunte da cercare nelle foto |
|---|---|---|---|
| E8 · fino al 1918 | Muratura intonacata, calce, ocra e rosa spenti. Aperture verticali e piccoli balconi, come a Valdesi | 12–20 / 7–12. Persiane, portoni, ferro e botteghe | Rappezzi allo zoccolo, colature sotto la pietra, tende alle botteghe |
| E9 · 1919–1945 | Intonaci crema o sabbia, file di finestre più regolari, pochi aggetti | 10–16 / 7–12. Persiane o avvolgibili e balconcini in ferro | Aloni ai lati dei davanzali, cavi e tende inseriti dopo |
| E10 · 1946–1960 | Fronti continui chiari e qualche facciata salmone, balconi singoli o larghi su più aperture come in via Galluppi | 6–10 / 6–10. Portefinestre, avvolgibili, portoni tra vetrine e serrande | Colature sui frontalini, tende, fioriere e unità esterne accanto alle finestre |
| E11 · 1961–1970 | Intonaci avorio e ocra, aggetti lineari sui corpi maggiori, ritmo fitto come in via Misasi | 5–10 / 6–10. Cassonetti, ringhiere e basamento commerciale | Sporco sotto i balconi e agli scarichi, tende a bracci e condizionatori |
| E12 · 1971–1980 | Blocchi alti più isolati, mattone o fasce terracotta su fondo chiaro, come a Popilia | 4–8 / 5–9. Tapparelle, fasce marcapiano, parapetti pieni o in ferro | Aloni lungo i bordi delle lastre, schermature e impianti nei rientri |
| E13 · 1981–1990 | Campiture crema, grigie e rosate, balconi continui e vani di servizio | 4–8 / 5–9. Telai chiari, ingressi e serrande al piede | Colature alle giunzioni dei pannelli, tende e unità esterne nei balconi |
| E14 · 1991–2000 | Terrazzi, parapetti chiari e pannelli ocra, come a Città 2000 | 4–8 / 5–9. Portefinestre larghe e accessi alle autorimesse | Bordi anneriti sotto le solette, tende e impianti nelle logge |
| E15 · 2001–2005 | Palazzine intonacate e complessi a fasce, toni chiari e sabbia | 4–8 / 5–8. Serramenti chiari, parapetti pieni, piani terra di servizio | Colature locali sotto le soglie, tende tra i pilastri e vani tecnici |
| E16 · dal 2006 | Avorio e grigi chiari, corpi sfalsati e balconi profondi. Le Quattro Torri illustrano la varietà dei basamenti | 4–8 / 5–8. Grandi aperture, portici e accessi carrabili | Giunti e scarichi più scuri, schermature e impianti in posizione riparata |

Le [regole delle facciate](../../src/palazzi.ts) incrociano queste famiglie con uso, area e piani. Il generatore ricava la [descrizione di ogni muro](../prospetti.md) dal seme dell'edificio e dal lato. Sui fronti di una o due campate varia gli ingressi secondo l’epoca e lo spazio disponibile. Nessun fronte [ripete entro 100 m di strada](../prospetti.md#ripetizioni-entro-100-m-di-strada) aperture e larghezze di un altro.

Campate, balconi, logge e piano terra di un fronte vengono dalle [facciate contate sulle foto](../prospetti.md#campate-balconi-e-piani-terra-contati-sulle-foto) nella stessa zona ed epoca. Il fianco ha meno aperture e più tratti ciechi. Il retro ha finestre irregolari, balconi di servizio e verande. I piani alti seguono la colonna del piano sotto con qualche eccezione, e l'ultimo piano cambia dove cambiava nella foto.

| Classe | Balconi | Infissi | Zoccolo e cornice | Muro |
|---|---|---|---|---|
| E8–E9 | pietra con ringhiera di ferro, 0,8 m | persiane verdi, marroni o grigie, spalle di 30 cm, finestre non allineate | lastre di pietra alte 0,4–1,0 m, bugnato solo su pochi fronti, cornicione | intonaco ruvido con chiazze e tratti di pietra scoperti |
| E10 | pietra o ferro, 0,9–1 m | persiane o tapparelle | pietra o fascia, cornicione o fascia | crema, salmone, ocra |
| E11 | sbarre sottili o ferro; pieno se continuo | tapparelle | fascia, davanzali di pietra | avorio e ocra |
| E12–E14 | parapetto pieno di cemento o mattoni, continuo sui corpi grandi | tapparelle | fascia o niente, parapetto sul tetto | mattone solo sul fronte e a volte sul retro, i fianchi sono intonaco |
| E15–E16 | pieno, in parte vetro | tapparelle, telai chiari | niente o parapetto | bianchi e grigi chiari |

Il colore del muro è uno di quelli [contati sulle foto](../prospetti.md#tinte-contate-sulle-foto) nella stessa zona ed epoca. Cambia di poco per edificio, segue la piccola deriva di tono della sua strada e differisce da quello dei vicini. Le tinte delle foto sono più scure e varie dei toni chiari indicati nella prima tabella: gialli e ocra sono un terzo dei muri, salmone e rosa uno su dieci. Dal 1961 i parapetti pieni sono i più frequenti. Quelli in vetro dopo il 2000 sono una stima: nelle otto facciate contate non ce ne sono. I mattoni hanno otto tinte lette sulle foto, da #9b695f a #c49788, e corsi di 6,5 cm.

Il gioco riproduce tende, serrande a diverse altezze con le lamelle, persiane aperte, chiuse o a metà (le finestre dello stesso appartamento hanno la stessa abitudine), tende alle finestre, vetri che riflettono il cielo solo su alcuni riquadri, e colature sotto i davanzali, le cornici e i balconi, umidità alla base, tinta più sbiadita sui muri a sud. Davanzali e cornici sporgono davvero entro 70 m. Le aggiunte elencate nella tabella servono anche da riferimento per [l’usura](https://github.com/CarloLucibello/Cosenza3d/issues/16) e per [i dettagli dei balconi](https://github.com/CarloLucibello/Cosenza3d/issues/72). Le singole fioriere, i condizionatori e i cavi restano da rilevare.

## Foto del catalogo

- [Quartieri fra Loreto e il Busento](../riferimenti/quartieri-centro.json) · `qc-230500` mostra via Galluppi dall’alto. La foto è stata pubblicata nel 2024. [Dai balconi](https://quicosenza.it/news/cosenza-da-via-galluppi-a-via-misasi-le-lamentele-dei-cittadini-mai-visto-un-traffico-cosi/)
- Nello stesso catalogo, `loreto-slargo-2018` aiuta a distinguere i fronti con e senza balconi e `misasi-traffico-2018` mostra la successione dei palazzi dietro le chiome. `valdesi-botteghe` mostra nel 2004 intonaci, persiane, tende e rappezzi dei negozi. Lo stato di conservazione attuale può essere diverso.
- [Via Popilia](../riferimenti/moderna-urbana.json) · `popilia-piazzale-residenziale` e `popilia-ultimo-lotto-2018` mostrano blocchi, rientri e accessi.
- [Città 2000](../riferimenti/citta-2000.json) · `residenze-quartiere-archivio` mostra parapetti continui e campiture. Per via degli Stadi restano le ortofoto e le immagini ammesse della scheda, ma non le schermate Street View.

## Prova tra Loreto e il Busento

Le due colonne usano la stessa posizione, la stessa ottica e lo stesso sole. La posa rispetto alle foto è approssimativa. Si leggono ora le sporgenze e le ombre delle file di balconi, i portoni e le serrande. Restano più regolari che nelle foto. La sosta ai bordi e la vegetazione coprono meno il piano strada.

| Vista | Prima, `099aa06` | Con le schede |
|---|---|---|
| Via Galluppi dai balconi | ![Prima dall’alto](../volo/profili/galluppi-alto-prima.jpg) | ![Dopo dall’alto](../volo/profili/galluppi-alto-dopo.jpg) |
| Piazza Loreto | ![Prima a Loreto](../volo/profili/loreto-prima.jpg) | ![Dopo a Loreto](../volo/profili/loreto-dopo.jpg) |

Per affiancare le foto e il gioco, dopo la build esegui `npm run confronti -- galluppi-alto loreto-palazzi`. Le due pose sono nel [manifesto](../riferimenti/confronti/issue-61.json).
