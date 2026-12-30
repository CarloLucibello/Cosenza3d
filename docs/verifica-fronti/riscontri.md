# Controllare edificio e scala prima delle aperture

> Per una scheda in coda usa [Larghezza e scala in Regia](../regia.md#controllare-larghezza-e-scala). Le prove qui sotto documentano i riscontri storici della #108. I comandi e le pagine citati appartengono al [commit f2e91d0](https://github.com/CarloLucibello/Cosenza3d/tree/f2e91d0).

Usa i pixel originali e una posa stimata sulla foto di lavoro. Indica il lato EUBUCCO e, se necessario, il tratto in metri fra due giunti visibili. Per confermare la larghezza, segna i due estremi a due quote assolute ben distinte. Una sola coppia può rivelare uno scarto, ma lascia incerta una corrispondenza plausibile. Segnala gli estremi nascosti con `coperture`. Il rapporto conserva le misure e decide sulla base delle guide leggibili.

`npm run isolati -- controlla docs/verifica-fronti/isolati/bilotti-kennedy.json` confronta le guide con il muro in posa. Il rapporto riporta la larghezza della sagoma, le larghezze ricavate nel piano del muro e lo scarto massimo fra gli estremi osservati e quelli proiettati. L’intervallo in metri si ottiene spostando ciascun estremo entro la tolleranza in pixel. Un errore di posa, la lente o un volume davanti al muro possono alterare queste misure.

Se c’è uno scarto, lo strumento ordina per errore crescente fino a cinque lati interi orientati verso la camera, entro 40 m dal tratto, con gli estremi delle guide proiettati nella foto. In [revisione](isolati/README.md#prova-locale) usa **Confronta in rosa** per sovrapporli uno alla volta. Cerca un giunto, l’angolo comune o un’altra vista di lavoro. L’attribuzione e gli eventuali sottotratti restano una decisione sulla foto. Anche la sola rettifica locale può far coincidere quattro riferimenti su un lato assegnato male.

Per controllare la scala, aggiungi `scala` alla scheda del tratto. Inserisci `sagoma` con l’eventuale suffisso, `lato`, i due `pixel` su una porzione di gronda leggibile, `fonte` e `tolleranzaM`. Scegli un secondo edificio con una gronda esclusa dalla stima della posa e identifica il muro con un indizio indipendente, come lo spigolo oltre una traversa. Punta all’attacco della gronda al muro per limitare lo scarto dovuto alla sporgenza. Nei due punti in cui i raggi incontrano il lato, confronta le quote ricavate dai pixel con il profilo del tetto derivato dal LiDAR. Se un raggio non incontra il lato, la scala resta incerta.

Con **Segna la gronda** puoi aggiornare i due punti. Scarica il manifesto e ripeti il controllo. Se dichiari `scala`, entrambe le letture devono rientrare nella tolleranza prima di poter preparare il tratto. Un punto coperto, una gronda sullo stesso edificio o l’assenza di una posa lasciano il tratto fermo. Senza `scala` il rapporto segnala l’incertezza e permette di studiare le aperture con la posa o la rettifica disponibile.

## Ripetere il confronto alla Santoro

Il muro misurato della clinica attraversa più lati della sagoma. Con `"muroDaScheda": true` il manifesto riprende dalla scheda con lo stesso ID gli estremi e le quote del muro intero. Indica una delle sue sagome e ometti `lato`, `tratto` e `quote`. Nel [manifesto di esempio](isolati/santoro-riscontro.json) la posa attiva è quella manuale. Il campo `automatica` conserva la seconda posa per la prova.

```sh
caso=docs/verifica-fronti/isolati/santoro-riscontro.json
npm run isolati -- controlla "$caso"
mkdir -p .cache
jq '.foto[0].camera = .automatica' "$caso" > .cache/santoro-automatica.json
npm run isolati -- controlla .cache/santoro-automatica.json
```

I due controlli funzionano senza immagini. Per vedere sulla foto i punti di lettura in arancione esegui anche i comandi seguenti.

```sh
npm run riferimenti -- --scarica isonzo-clinica-santoro-2026
npm run isolati -- rivedi "$caso"
```

## Misure sui tre casi di lavoro

| Tratto e posa | Larghezza osservata sul piano | Larghezza del tratto | Esito |
|---|---:|---:|---|
| Santoro, manuale | 18,52 m | 18,68 m | 20,3 px di scarto, un’unica guida |
| Santoro, automatica | 16,08 m | 18,68 m | 437,3 px di scarto, un estremo fuori campo |
| Bilotti nord-est | 4,99 m | 20,76 m | Un estremo del lato è dietro la camera |
| Kennedy est | 20,20 m | 6,30 m | 194,1 px di scarto su 48 px ammessi |

Alla Santoro la larghezza e il contesto sostengono l’attribuzione a via Monte Santo. I due pixel di riscontro sono sull’attacco della gronda della casa a coppi oltre la traversa, sul lato 1 della parte `932e837f3d2b4010-0:4`. La posa manuale è stata allineata alla sola clinica. I piani di tetto danno 245,33–245,36 m, la posa manuale 246,18–246,46 m e quella automatica 243,94–244,03 m. Lo scarto massimo è rispettivamente 1,11 e 1,42 m. **La soglia di 1,25 m è illustrativa**, scelta dopo aver visto gli scarti. Per una prova su un altro edificio fissa prima la tolleranza in base alle incertezze del profilo LiDAR e della lettura della gronda. [Scheda della clinica](../riferimenti/facciate/santoro.json) · [Attribuzione a via Monte Santo](../places/via-isonzo.md#dove-si-trova-lex-clinica)

La posa automatica, ricalcolata da segmenti, bordo del cielo e proposte già in cache, ritrova il punteggio 48,35 e il giudizio «sicura». Il calcolo automatico usa la foto intera, inclusa la regione della gronda. In una seconda prova, escludendo i segmenti e i centri dei vani oltre x = 1.230 px e disattivando il contributo del cielo, la ricerca restituisce una posa «incerta», circa 81 m dalla posa manuale. Serve quindi una posa con riferimenti leggibili su più piani prima di interpretare la scala automatica.

## Pose della #61 e tratti sospesi

Le [pose della #61](../riferimenti/confronti/issue-61.json) servono a inquadrare la scena. Applicandole alle guide nei pixel originali, prima degli aggiustamenti locali, lo scarto massimo sulla torre è di 297,6 px da `kennedy-asse` e di 441,3 px da `kennedy-torre`. Per `kennedy-asse` correggere la posa sulla torre lo riduce a 47,5 px. Per `kennedy-torre` il confronto delle aperture usa la sola rettifica. Alla Santoro `isonzo-clinica` coincide con la posa manuale.

Per ripetere il controllo sostituisci le camere a parità di foto. Ripeti cambiando `bilotti-kennedy` in `vista-kennedy` o `santoro-riscontro`.

```sh
mkdir -p .cache
jq --slurpfile pose docs/riferimenti/confronti/issue-61.json '
  .foto[] |= (. as $f | .camera = ($pose[0][] | select(.foto == $f.id) | .camera))
' docs/verifica-fronti/isolati/bilotti-kennedy.json > .cache/pose-61.json
npm run isolati -- controlla .cache/pose-61.json
```

Nessuna delle alternative esaminate rientra nelle soglie dei due tratti sospesi.

- **Bilotti nord-est.** Con la posa `piazza-bilotti` della #61 lo scarto è 5.725,4 px su 42 ammessi. Con la posa di lavoro un estremo finisce dietro la camera. La gronda rossa sopra la clinica si riconosce in `bilotti-da-sud` ai pixel `[4540, 1347]` e `[4680, 1344]` e in `bilotti-cantiere`. Per associarla a un lato preciso servono l’indirizzo o uno spigolo localizzato nella stessa ripresa.
- **Kennedy est.** Con la posa `kennedy-corso` lo scarto è 394,3 px su 48 ammessi. Con la posa di lavoro scende a 194,1 px. La fascia alta della torre sopra MANGO è già servita a stimare la posa e la terrazza curva sul lato opposto sporge dal muro. Per controllare la scala serve una gronda leggibile di un altro corpo.

Le misure usano solo foto di lavoro. [Copertura e separazione delle foto](copertura.md)
