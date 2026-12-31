# San Gaetano, Santa Maria delle Vergini e Palazzo Valdesi

I fronti sono in `src/places/fronti/`. Su ciascun lato di una sagoma EUBUCCO, `fronte` chiude il muro fino alle falde esistenti. Se il prospetto scavalca una divisione fra due sagome, finestre e cornici seguono un solo asse. Il parapetto prende il posto dello sporto generico sul lato interessato. Le quote del suolo vengono dal terreno del gioco. Le dimensioni delle aperture, le sporgenze e i colori sono stime dalle foto.

## San Gaetano

La [scheda del Catalogo generale dei Beni Culturali](https://catalogo.beniculturali.it/detail/ArchitecturalOrLandscapeHeritage/1800006677CS) colloca la chiesa in Piazza Tommaso Ortale. Chiesa, ala con la terrazza e botteghe sono un modello proprio, `src/places/san-gaetano.place.ts`, che sostituisce `fcc7662e4a8c46dd-2:1`, `:2`, `:3` e `:5`. Le due case a sinistra e il convento a destra restano sagome del centro, con i fronti in `src/places/fronti/san-gaetano.ts`.

Le misure vengono da due foto di Superchilum del 1º maggio 2022 ([01 e 02](../riferimenti/indice.md#arenella-e-spirito-santo_gaetano), CC BY-SA 4.0) con [posa misurata](../foto-citta/prova.md#che-cosa-si-vede-con-la-camera-giusta) e dal LiDAR a 1 m. Un punto riconosciuto in entrambe le foto si ritrova nello spazio con un errore fra 1 e 9 cm, sulla porta della casa accanto fino a 22.

| Elemento | Quota, in metri | Fonte |
|---|---:|---|
| Colmo del timpano | 261,4 | due foto e LiDAR |
| Gronda | 258,9 | due foto e LiDAR |
| Centro del rosone | 255,8 | due foto |
| Cornice del portale | 250,4 | due foto |
| Colmo della porta | 248,9 | due foto |
| Soglia e terrazza | 244,2 e 244,3 | due foto |
| Pianerottolo | 243,86 | due foto |

- **Scala.** Sedici gradini sotto il pianerottolo, a ventaglio, con alzata di 15,25 cm. La pianta a sinistra ha un’incertezza di circa 50 cm. Il terreno della città ha un punto ogni 5 m e copriva metà dei gradini: attorno alla scala lo sostituisce la tabella di `src/sagrato.ts`, letta sul LiDAR. Una seconda tabella livella la strada lungo il convento fin sotto i muri, dove l’asfalto si gonfiava di 45 cm.
- **Case a sinistra.** Il muro piega di circa 10° al pluviale fra le due case e lì resta 1,5 m dietro la sagoma EUBUCCO. La casa accanto alla chiesa è misurata per intero. Di quella bianca le foto mostrano solo le prime due campate su cinque: le altre le ripetono.
- **Convento.** Le ultime due campate su otto ripetono le altre, perché la foto finisce a 24 m.
- **Texture.** Portale, porta, mosaico, muri scrostati e cartello vengono dalle foto 01, 02 e 04, raddrizzate con `scripts/materiali/gaetano.mjs`. Il telefono usa solo le tinte medie.
- **Piazza.** Nel 2022 è in asfalto fino ai muri: `piazza-san-gaetano` in `scripts/piazzali-rilievi.json`.

Lato della navata, cupola e campanile a vela si vedono solo dalla piazza: posizione e altezza sono misurate, la profondità è stimata. Le foto precedono i lavori in piazza e i colori di oggi restano da verificare.

## Santa Maria delle Vergini

Il codice è in `src/places/fronti/vergini/`: `convento.ts`, `cancello.ts`, `chiesa.ts`. I tre fronti sono muri con aperture vere; sul computer gli intagli sono le fotografie di Sailko (2023, CC BY 3.0) stese su rilievi che ne seguono il contorno, dal telefono restano le sole masse in pietra.

**Convento.** Il lato 3 di `818a24cd35684f8b-0:5` corre per 22,62 m lungo una salita di circa 2 m. La camera dalla strada e quella davanti al portale catalano sono misurate insieme ([caso](../verifica-fronti/isolati/vergini-convento.json)): 5,8 e 1,6 px di scarto medio su 1280, ±0,3 e ±0,2 m. Nella prima i due punti di controllo cadono a 0,02 e 0,16 m dal loro posto; la seconda non ne ha. Quote assolute: fascia alta a 293,8 m, fascia bassa a 290,2 m a sinistra del portale e 290,4 m a destra, luce del portale larga 2,6 m con vertice a 290,75 m, quattro finestre sulla fascia alta. Le quote delle fasce vengono dalla foto del cancello, che ha la scala stimata qui sotto. Le due foto mettono gli stessi spigoli a distanze fra 0,1 e 0,4 m. Sotto la fascia alta il muro è in conci, sopra è intonaco grezzo. La panca di pietra sale a gradini con la strada.

**Portale sulla strada.** Asse a 3,18 m dallo spigolo del convento, luce di 2,7 m, imposta a 292,4 m, vertice a 295,0 m. La foto da sola non fissa la scala: è un compromesso fra il segnale stradale accanto e il tetto dietro il muro, a 295,4 m nel LiDAR. La conferma è l'altezza dell'occhio, 1,8 m sulla strada. Errore probabile 5% sulle misure. Fasce a ovoli e a foglie, punte a piramide, lunetta cieca, cancello con sportello. Nel gioco resta chiuso; il passaggio coperto dietro il muro è ricavato dal LiDAR.

**Chiesa.** La facciata, larga 9,58 m fra le parti `:8` e `:11`, è misurata fra i due spigoli del sagrato e il colmo del LiDAR a 301 m. Porta di 2,9 × 4,9 m a due ante intagliate, portale alto 7,3 m, finestra di 1,86 × 3,2 m. La camera raddrizzata non è una posa: resta indicativa nelle coppie `vergini-atrio` e `vergini-ante`. Le profondità dei rilievi sono stimate. Il vescovo dipinto sopra la porta è la foto stessa.

Le [foto della chiesa e del convento](../riferimenti/indice.md#vicoli-e-piazze_vergini) di Salvatore Migliari (2012, CC BY 3.0) documentano la tamponatura e l’inferriata. Mancano i cartelli, la targa, i cavi e la maschera sullo spigolo; lo stemma del convento non ha l'iscrizione.

## Palazzo Valdesi

Il [fascicolo CSD0003 dell’Agenzia del Demanio, pagina 2](https://www.agenziademanio.it/export/sites/demanio/download/documentigare_2019_2/190614_DRC_Lotto-6_SK_CSD0003_Fascicolo-Immobiliare-.pdf#page=2) colloca l’edificio a circa 39,291047° N e 16,256669° E. Il punto del palazzo è distinto da quello della piazza nel catalogo. Il fronte verso est-nord-est unisce il lato 2 di `1e59338205cb419e-0:1` al lato 0 di `:2` per circa 14,4 m.

Nelle [due viste del palazzo](../riferimenti/indice.md#quartieri-centro_valdesi) di Superchilum (2022, CC BY-SA 4.0) si distinguono i riquadri ciechi al piano terra, le persiane, il balcone centrale e la finestra ad arco fra due coppie di lesene. Il corpo centrale arriva a 14,75 m, compresa la copertina, e il balcone sporge di 1,34 m. Le due siepi basse seguono il bordo della piccola aiuola. Posizione e ingombro degli arbusti sono stime. Lo stemma e le modanature sono schematici. La veduta di Salvatore Migliari (2004, CC BY 3.0) serve per l’orientamento della piazza.

Le due finestre laterali misurano circa 2,29 × 2,13 m, incluse le persiane aperte. Le dimensioni derivano dal confronto del gioco con le due foto a posa misurata. [Misure e catture prima e dopo](../foto-citta/valdesi.md)

## Verifica

Le pose `gaetano-*`, `vergini-*` e `valdesi-*` sono in [confronti/issue-61.json](../riferimenti/confronti/issue-61.json). Per ogni posa il file indica la fotografia e cosa confrontare. Le immagini del catalogo restano riferimenti esterni. `tests/fronti-storici.test.mjs` confronta le falde con quelle della città generata e verifica la scala di San Gaetano, il terreno sotto i gradini e le collisioni sui due profili.
