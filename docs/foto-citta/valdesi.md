# Finestre di Palazzo Valdesi dalle foto al gioco

Prova tecnica per il [passo 4 della #156](https://github.com/CarloLucibello/Cosenza3d/issues/156). L'agente è partito dal [modello a mano](../places/fronti-storici.md#palazzo-valdesi), con un limite di due correzioni e una cattura nel gioco dopo ciascuna. È bastato un giro per ridurre lo scarto medio sui bordi delle due finestre a circa 1,4 px in entrambe le viste.

## Foto e criterio di arresto

Le due foto pubbliche di Superchilum del 1º maggio 2022 (CC BY-SA 4.0) mostrano il prospetto principale dal lungofiume e dalla piazza. Le impronte SHA-256 sono state verificate dal [catalogo](../riferimenti/quartieri-centro.json). Le pose, incluso il rollio, e le dimensioni originali provengono dal [manifesto misurato](../verifica-fronti/isolati/gaetano-valdesi.json). Entrambi gli scatti hanno guidato la correzione. [Foto 01](https://commons.wikimedia.org/wiki/File:Palazzo_Valdesi_(Cosenza)_01.jpg) · [Foto 02](https://commons.wikimedia.org/wiki/File:Palazzo_Valdesi_(Cosenza)_02.jpg)

Il controllo della posa dà uno scarto massimo di 7,6 px dal lungofiume e 10,7 px dalla piazza. Il riscontro con la gronda LiDAR di un altro edificio dà rispettivamente 0,35 e 0,38 m, entro 0,50 m ammessi. Le due foto di San Gaetano dello stesso manifesto servono per il confronto fra le build.

La misura primaria usa il rettangolo formato dall'infisso e dalle persiane aperte di ciascuna finestra. Per ogni finestra si segnano a vista i quattro vertici sulla foto e sulla cattura a risoluzione originale. Si media la coordinata X dei due vertici di ciascun bordo verticale e la Y di ciascun bordo orizzontale. Si prende il valore assoluto della differenza, in pixel, fra foto e cattura. La media di ogni vista comprende otto bordi.

Il criterio di arresto richiedeva di dimezzare almeno la media in entrambe le viste, con al massimo 3 px di peggioramento su un singolo bordo, e di controllare visivamente cornici e resto della facciata.

## Dal confronto alla correzione

Nel gioco il bordo superiore delle persiane di entrambe le finestre era troppo alto (da 51,5 a 66,5 px), mentre quello inferiore distava da 5,5 a 9 px dal riferimento. Anche le persiane erano troppo larghe. L'errore ricorre nelle due pose, mentre gli spigoli della facciata e l'arco centrale [coincidono con la foto](prova.md#che-cosa-si-vede-con-la-camera-giusta). Si è quindi intervenuti sulle finestre mantenendo ferme le fotocamere.

Per riportare la lettura in metri si fa intersecare il raggio di ogni vertice della foto con il piano delle persiane, a 0,20 m dal muro. L'asse orizzontale di quel piano segue la facciata da sinistra a destra, a partire dal punto medio tra `ring[2]` di `1e59338205cb419e-0:1` e `ring[1]` di `1e59338205cb419e-0:2`. La quota è assoluta. I due scatti danno, con questa approssimazione, una larghezza di circa 2,3 m, un'altezza di circa 2,1 m e una base tra 241,57 e 241,63 m. Le due larghezze sono state uniformate a 2,29 m. Le sporgenze delle modanature sono stime dal modello precedente e dall'aspetto in foto.

La prima correzione riduce e riposiziona le due finestre, ridisegna le cornici sopra e sotto e aggiunge il rilievo con cinque colonnine sotto ogni davanzale. Il rilievo piccolo usa il livello di dettaglio vicino già disponibile. Il confronto verifica anche arco, portone, sagoma del tetto e contesto.

## Misure prima della cattura

Il [caso delle persiane](valdesi-aperture.json) riprende i vertici della tabella qui sotto. Il primo comando usa queste annotazioni. L’ultimo lavora direttamente sui contorni trovati da SAM, con le stesse pose e lo stesso muro.

```sh
npm run posa -- docs/foto-citta/valdesi-aperture.json --aperture persiane
npm run riferimenti -- --scarica palazzo-valdesi-cosenza-01
npm run riferimenti -- --scarica palazzo-valdesi-cosenza-02
npm run posa -- docs/foto-citta/valdesi-aperture.json --aperture persiane --sam
```

| Finestra | Vertici annotati, larghezza × altezza | SAM, larghezza × altezza |
|---|---:|---:|
| Sinistra | 2,262 × 2,132 m | 2,225 × 2,061 m |
| Destra | 2,340 × 2,128 m | 2,314 × 2,094 m |

Con i vertici annotati, misurando su una foto e verificando sull’altra, lo scarto massimo sugli angoli è di 3,84 px alla risoluzione originale. Sulle due finestre SAM si discosta dalle annotazioni fino a 3,7 cm sulla larghezza e 7,1 cm sull’altezza. Questi scarti confrontano due stime ricavate dalle stesse foto. Le annotazioni sono dell’agente e manca una misura indipendente sul posto. Le due viste danno indicazioni diverse sul tipo di apertura. Il rapporto propone le misure e lascia incerto il tipo. Il palazzo conserva il suo modello dedicato.

## Ripetere le catture

Dalla radice del progetto, usa la build di `f2e91d0` come base e quella del ramo corretto come variante. Per ciascuna prova imposta `DIST` sul percorso della build, `PROVA` su `prima` o `dopo` e, se necessario, `CHROME_PATH` sull'eseguibile Chromium. Usa gli stessi parametri di luce per entrambe le build.

```sh
npm run riferimenti -- --scarica palazzo-valdesi-cosenza-01
npm run riferimenti -- --scarica palazzo-valdesi-cosenza-02
npm run isolati -- controlla docs/verifica-fronti/isolati/gaetano-valdesi.json
node --input-type=module - <<'JS'
import { readFile } from 'node:fs/promises'
import { captureViews } from './scripts/views.mjs'

const file = 'docs/verifica-fronti/isolati/gaetano-valdesi.json'
const { foto } = JSON.parse(await readFile(file))
const views = foto.map(({ id, size, camera }) => [id, { ...camera, size }])
await captureViews('.cache/valdesi/' + process.env.PROVA, views, { photographic: true })
JS
```

Per ripetere la lettura, usa i vertici alto-sinistra, alto-destra, basso-sinistra, basso-destra. Le coordinate partono dal margine alto e sinistro. L'annotazione resta una lettura a vista, con un'incertezza di qualche pixel. Il bordo scuro sotto la cornice e l'ombra ai lati delle persiane possono spostare la lettura di un pixel o due.

| Vista | Campata | Foto | Base | Prima correzione |
|---|---|---|---|---|
| Lungofiume | Sinistra | (306,318) (409,317) (303,417) (407,416) | (278,267) (420,265) (275,424) (417,423) | (304,320) (408,318) (302,416) (406,415) |
| Lungofiume | Destra | (749,312) (861,311) (748,413) (860,412) | (734,258) (882,255) (734,419) (883,417) | (749,311) (858,310) (748,410) (859,409) |
| Piazza | Sinistra | (327,806) (457,806) (325,927) (455,926) | (294,744) (472,742) (291,937) (472,934) | (327,808) (458,806) (325,927) (458,926) |
| Piazza | Destra | (877,803) (1012,802) (877,924) (1014,923) | (858,737) (1037,735) (864,930) (1043,928) | (878,802) (1010,801) (880,920) (1014,919) |

## Misure nel gioco

| Vista | Media base → prima correzione | Massimo base → prima correzione | Catture |
|---|---:|---:|---|
| Lungofiume | 24,25 → 1,38 px | 55 → 3 px | [Prima e dopo](../volo/valdesi/lungofiume.jpg) |
| Piazza | 29,56 → 1,38 px | 66,5 → 4 px | [Prima e dopo](../volo/valdesi/piazza.jpg) |

La prima correzione supera il criterio numerico in entrambe le viste. Gli scarti residui sono dello stesso ordine dell'incertezza della lettura a vista. Gli scarti confrontano le finestre sulle foto di lavoro. Per stimare l'accuratezza altrove occorrono foto riservate, preferibilmente più oblique o di dettaglio. Il giunto orizzontale del muro sullo sfondo si vede meglio dove le nuove finestre lasciano più intonaco a vista.

Le due catture di San Gaetano sono identiche anche nei file JPEG. Nei ritagli di arco e portone a Valdesi la variazione massima è di 7 livelli su 255 per canale, compresa la compressione JPEG. I due ritagli della copertina sul tetto sono identici pixel per pixel. Il test `tests/fronti-storici.test.mjs` passa.

Fra le 12 [inquadrature del catalogo](../riferimenti/confronti/issue-61.json) di Valdesi, San Gaetano, Santa Maria delle Vergini e San Domenico, 9 producono file identici. Le differenze riguardano le due viste di Valdesi e `domenico-convento`, dove il palazzo si intravede sullo sfondo a sinistra.

## Revisione indipendente

Un secondo agente ha visto soltanto le foto e le catture A/B in ordine casuale. Ha scelto la prima correzione per entrambe le viste (A dal lungofiume e B dalla piazza), giudicando migliorate le proporzioni delle finestre laterali e la resa dei balaustrini. Il ciclo si è fermato dopo una correzione.

Dal lungofiume il piazzale rimane il difetto principale per la pavimentazione uniforme, l'aiuola e le siepi semplificate e la palma assente. Dalla piazza si notano il portale stilizzato, la ringhiera a sbarre al posto della balaustra lapidea e l'assenza delle bandiere. In entrambe le viste il bugnato appare piatto, i vetri uniformi e l'usura poco localizzata. Le differenze di luce sono compatibili con le condizioni di ripresa.

## Tempi

Su arrakis, con Node 26 e Chromium, la cattura delle quattro pose ha richiesto 8,5 s per la base già costruita e 5,7 s per la prima correzione. La build completa della correzione ha richiesto 82,6 s di orologio. Dall'avvio delle catture di base al primo modello pronto per la build sono passati circa due minuti, inclusi lettura e proiezione dei bordi e modifica della geometria. La verifica numerica e il confronto delle catture della correzione hanno richiesto circa un altro minuto. In questo intervallo le annotazioni sono state eseguite dall'agente, senza richieste a un operatore.
