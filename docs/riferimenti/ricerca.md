# Ricerca nelle raccolte pubbliche

Verifica del 27 dicembre 2026 · [Indice e sopralluoghi](indice.md) · [Criteri di catalogazione](README.md)

## Sequenze alla quota della strada

La [ricerca Panoramax](https://api.panoramax.xyz/api/search?bbox=16.221,39.299,16.255,39.312&limit=5) ha restituito zero immagini nel rettangolo tra Kennedy, Bilotti e il Campagnano. Su KartaView ho interrogato otto punti della stessa fascia. La tabella riporta i risultati restituiti dall’API per ciascun punto, con `radius=100`. Un campione vuoto lascia aperta la possibilità di trovare scatti nelle strade vicine.

| Punto | Immagini restituite da KartaView |
|---|---|
| Piazza Bilotti | [1](https://api.kartaview.org/2.0/photo/?lat=39.302379&lng=16.252097&radius=100) |
| Piazza Kennedy | [0](https://api.kartaview.org/2.0/photo/?lat=39.30080&lng=16.2532&radius=100) |
| Rotatoria di Città 2000 | [0](https://api.kartaview.org/2.0/photo/?lat=39.310035&lng=16.243059&radius=100) |
| Sottopasso | [0](https://api.kartaview.org/2.0/photo/?lat=39.30960&lng=16.24457&radius=100) |
| Via degli Stadi 140 | [0](https://api.kartaview.org/2.0/photo/?lat=39.309745&lng=16.233604&radius=100) |
| Quattro Torri | [0](https://api.kartaview.org/2.0/photo/?lat=39.308280&lng=16.230740&radius=100) |
| Marulla | [0](https://api.kartaview.org/2.0/photo/?lat=39.31003&lng=16.23088&radius=100) |
| Campo Scuola | [0](https://api.kartaview.org/2.0/photo/?lat=39.308879&lng=16.2289&radius=100) |

A Bilotti i metadati indicano la sequenza `3579533`, fotogramma `132`, ID `1296530769`, scattato il 5 luglio 2019 a 39,30235° N e 16,251782° E verso sud (177,54°). Il server delle immagini era irraggiungibile. Il fotogramma resta escluso dal conteggio.

Mapillary non copre Cosenza, secondo l’indicazione del curatore del progetto del 27 dicembre 2026. Il controllo diretto non era riuscito perché la [mappa](https://www.mapillary.com/app/?lat=39.303&lng=16.247&z=14) restava in caricamento.

## Fotografie a licenza documentata del 29 dicembre 2026

Il catalogo aggiunge 216 fotografie, 215 da Wikimedia Commons e una da Flickr. Le nuove viste documentano soprattutto il centro storico, con riprese del Castello, del Duomo e dei vicoli, e comprendono anche il Planetario, viale Mancini, via Panebianco e Vaglio Lise. Le schede registrano licenza, fonte e data disponibile con l’impronta del file. I soggetti da posizionare restano consultabili nell’indice del luogo. [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Cosenza) · [Scalinata del centro storico su Flickr](https://www.flickr.com/photos/146832554@N06/31783588145/)

La ricerca Panoramax estesa all’intero riquadro ha restituito due record. Per quello nel centro storico il server dell’istanza ha risposto `404` sia per l’originale sia per la copia standard. L’altro punto cade fuori dall’area esplorabile, a nord-ovest. L’interrogazione della sequenza KartaView di Bilotti ha restituito `500`. [Ricerca Panoramax](https://api.panoramax.xyz/api/search?bbox=16.215,39.280,16.279,39.329&limit=12) · [Sequenza KartaView](https://api.kartaview.org/2.0/sequence/3579533/photos)

## Dove sono emerse le viste utili

Per estendere la ricerca oltre i primi 21 isolati ho incrociato le [immagini geolocalizzate di Commons](https://commons.wikimedia.org/w/api.php?action=query&format=json&list=geosearch&gscoord=39.300%7C16.2435&gsradius=2800&gslimit=500&gsnamespace=6), le categorie dei monumenti e le gallerie della stampa locale. Per le strade ho cercato anche il nome delle scuole, degli impianti e degli incroci. In [via Berlinguer](https://quicosenza.it/news/cosenza-nuova-strada-a-serra-spiga-mendicino/) le viste dei lavori aiutano a distinguere la variante di Serra Spiga dal tracciato precedente. Le [immagini del parco di fronte allo Scorza](https://quicosenza.it/news/ancora-vandali-al-parco-del-benessere-vetri-rotti-e-danni-al-campo-di-padel-altro-schiaffo-alla-citta/) mostrano il liceo dietro la recinzione dei campi.

Ho controllato gli scatti per riconoscere soggetto e punto di vista. Gli interni, le iscrizioni e gli arredi entrano come dettagli quando aiutano a capire l’edificio o lo spazio pubblico. Le riprese più vecchie mostrano anche fasi superate, per esempio le cupole di viale Magna Grecia e il viale prima dei lavori al Parco del Benessere. Le divergenze tra data nel titolo e metadati di alcuni file del Corso sono indicate nella nota dello scatto.

Le posizioni dei soggetti sono indicative. Ho usato le sagome e i punti di visita del gioco, i nomi e i tracciati di [OpenStreetMap](https://www.openstreetmap.org/#map=14/39.301/16.244) consultati via [Overpass](https://overpass-api.de/) il 27 dicembre 2026 (© OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright)) e le coordinate disponibili nelle schede delle foto. Le coordinate del fotografo aiutano a riconoscere il tratto di strada. Una veduta dal Castello su Palazzo Arnone, ad esempio, è associata al palazzo. Le immagini senza un punto abbastanza sicuro restano nell’indice per luogo.

### Confrontare lo stesso luogo in epoche diverse

L’archivio LISA dell’Università della Calabria conserva dieci vedute di Luigi Cipparrone fra la fine degli anni Ottanta e i primi Novanta. Le schede datano la ripresa nelle descrizioni dei negativi. Nell’indice il 2022 indica la messa in rete. I diritti restano agli eredi. Tre immagini del fondo Emilia Zinzi documentano via Grotte, il [portale del Duomo](https://lisa.unical.it/items/0fbb5786-1964-4e51-95f8-9066c28104b0) e il [chiostro di Sant’Agostino](https://lisa.unical.it/items/3c0c3710-438c-48a8-a8fe-84d52e270937). Per queste riprese manca una data certa.

| Luogo | Confronto |
|---|---|
| [Piazza Arenella](indice.md#arenella-e-spirito-santo_arenella) | Nella [foto di Cipparrone](https://lisa.unical.it/items/428013f7-cc63-40e2-ba9b-552e4d9792bb) si vede attraverso la carpenteria. Nelle [viste del mercato pubblicate nel 2026](https://quicosenza.it/news/cosenza-mercato-renella-coltivatori-diretti/) si distinguono falde, fascia rialzata e scale della piattaforma. |
| [Piazza Toscano](indice.md#vicoli-e-piazze_toscano) | Nella [piazza prima degli scavi](https://lisa.unical.it/items/1f0abb69-2f65-4ab9-8aff-836e23b24814) si possono seguire il porticato e i gradini. Nella vista del 2009 sono visibili i muri affioranti a una quota inferiore. |
| [Villa Vecchia](indice.md#villa-vecchia) | Confronta la parete del teatro all’aperto nel 2005 e alla [riapertura nel giugno 2025](https://quicosenza.it/news/bentornata-villa-vecchia-dopo-il-restyling-restituito-ai-cosentini-il-parco-verde-risalente-al-1600-foto/). Le foto di marzo 2026 mostrano le aiuole e le ringhiere lungo i percorsi a quote diverse. |
| [Casali e Vallone di Rovito](indice.md#casali-e-rovito) | La [veduta storica ripubblicata da Cosenza Post](https://www.cosenzapost.it/cosenza-la-memoria-del-tempo-a-casali/) mostra le case sulla strada. Per orientarsi oggi usa il [viadotto](https://commons.wikimedia.org/wiki/File:Ponte_Ferroviario_su_Vallone_di_Rovito_-_panoramio.jpg) e l’[Ara dei Fratelli Bandiera](https://www.openstreetmap.org/node/8647894251). |

Le [vedute della Calabria Film Commission](https://www.calabriafilmcommission.it/location/cosenza/) non hanno una data di scatto. La serie comprende il ponte di Calatrava e un panorama della valle in cui il ponte ancora manca. Per confrontare le sponde e la successione dei ponti usa anche le [riprese dal Crati](indice.md#ponti).

### Dalla foto al settore

- In [H5](atlante/README.md#h5) la [rampa del Planetario](https://quicosenza.it/news/286358-barriere-architettoniche-al-planetario-di-cosenza-il-comune-falsita-per-screditarci/) conduce al varco tra i fronti a griglia. La rampa e la pianta dell’edificio si riconoscono anche nella vista dall’alto.
- Sul [confine nord](indice.md#confine-nord) i punti della [sede Rai](https://www.openstreetmap.org/way/1261992512), della [casa circondariale](https://www.openstreetmap.org/way/120834735) e dell’[Hotel Europa](https://www.openstreetmap.org/way/1274224143) ricadono rispettivamente in J4, L3 e J1. L’insegna dell’albergo identifica il tratto di via Kennedy a Rende. La [piazza Kennedy di Cosenza](indice.md#bilotti_kennedy) è in F4.
- Per le [foto dei lotti di via Popilia](indice.md#nord-urbano) e i [cantieri a ovest](indice.md#ovest-urbano) l’articolo può riguardare più isolati. Dove mancano un incrocio, un’insegna o un altro riscontro, il punto indica soltanto la zona. La [fermata di via Corsonello](https://www.cosenzaduepuntozero.it/lettere-2-0-chiedo-da-mesi-se-e-possibile-avere-una-pensilina-alla-fermata-del-bus-che-conduce-allinrca/) resta da verificare sul posto.

Nelle gallerie della stampa locale una stessa foto può ricomparire con un taglio diverso, una scritta o un ritratto sovrapposto. Oltre agli URL e alle impronte dei file, abbiamo confrontato visivamente i soggetti e i ritagli simili. Per il polo sanitario di Serra Spiga, la [vista del 16 marzo](https://quicosenza.it/news/il-polo-sanitario-di-serra-spiga-verso-chiusura/) sostituisce il [montaggio del 24 marzo](https://quicosenza.it/news/asp-serra-spiga-sfratto-servizi-ugl/) e lascia visibile l’ingresso.

### Prime zone di ricerca

- **Piazza Bilotti e Kennedy.** Alla [raccolta di strade di Cosenza su Commons](https://commons.wikimedia.org/wiki/Category:Streets_in_Cosenza) si aggiunge la [ricerca geografica su Kennedy](https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gscoord=39.3001%7C16.2534&gsradius=240&gslimit=200&gsnamespace=6&format=json). Una stessa via appare sullo sfondo di fotografie intitolate alle sculture. Verifica insegne, geometria e posizione degli edifici prima di usare i GPS, per le [imprecisioni già osservate](../places/mab.md#limiti-noti). Il [gruppo Flickr Cosenza Vecchia](https://www.flickr.com/groups/cosenza_vecchia/) non ha fornito altre coppie verificabili nelle zone prioritarie.
- **Stampa locale.** La [ricerca per nome dei file su QuiCosenza](https://quicosenza.it/news/wp-json/wp/v2/media?search=piazza-bilotti&per_page=80&_fields=id,date,slug,link,caption,alt_text,source_url) ha permesso di ritrovare anche le immagini secondarie delle gallerie. Termini utili sono `piazza-bilotti`, `citta-2000`, `via-degli-stadi` e `marulla`. A Città 2000 le riprese del [16 novembre 2024](https://quicosenza.it/news/in-settimana-apertura-della-rotatoria-di-via-degli-stadi-che-si-colleghera-a-san-vito-e-serra-spiga/) inquadrano soprattutto rotatoria, rampa e negozi. Mancano ancora frontali recenti dei cinque condomini.
- **Via degli Stadi.** Le schermate Street View delle torri pubblicate da terzi sono escluse dal catalogo. Servono foto indipendenti del piano strada, dei balconi e del retro.
- **Stadio e social.** Le ricerche pubbliche per luogo e via su Facebook e Instagram non hanno dato accesso diretto a originali attribuibili. [Tifo Cosenza del 5 novembre 2026](https://www.tifocosenza.it/2026/11/05/cosenza-calcio-restyling-in-corso-al-marulla-le-immagini-dei-lavori-sul-manto-erboso/) riprende le immagini diffuse dal Cosenza Calcio sui social. La vista della nuova tribuna nel [servizio di TEN del 9 ottobre](https://www.tenonline.tv/news/sport/lavori-in-corso-al-marulla-ma-come-sara-il-nuovo-stadio/) sembra un fotoinserimento. È esclusa perché non consente di stabilire lo stato effettivo dei lavori. Nessun autore o redazione è stato contattato.

### Vedute del centro e della zona ovest

La galleria del Club Fotoamatori Gioiesi documenta vicoli, piazze e ponti nell’aprile 2018. Le riprese di Giuseppe Capalbo dopo la nevicata del 2017 mostrano il rapporto fra il Castello, Portapiana e le coperture. In via degli Stadi è documentato il murale di Mandioh. [Club Fotoamatori Gioiesi](https://www.fotoamatorigioiesi.it/per-le-strade-di-cosenza-vecchia/) · [Meteo in Calabria](https://www.meteoincalabria.com/11-gennaio-2017-le-foto-di-cosenza-innevata-dal-drone-e-non-solo/2367/) · [Foto del murale](https://www.juzaphoto.com/galleria.php?l=it&t=5263303)

Le due anteprime pubbliche di Instagram mostrano i mercatini a Piazza Bilotti e le luminarie di Corso Mazzini. [Cosenza 2.0](https://www.instagram.com/p/BqffmDSBt7t/) · [Igers Cosenza](https://www.instagram.com/p/Dg9-AYuIYEo/)

## Tetti e cortili

Sei riquadri di [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) coprono Bilotti, Kennedy, Città 2000, il civico 140, le torri e gli impianti sportivi. Per ogni riquadro il collegamento alla fonte apre i metadati interrogati nel punto indicato nell’URL. Tutti e sei riportano Vantor, 10 ottobre 2025, risoluzione di 0,34 m e accuratezza di 8,47 m. L’attribuzione è puntuale. Il mosaico può cambiare e le esportazioni possono essere ricampionate. Per le misure di dettaglio confronta sempre i contorni e le quote con il [rilievo](../rilievo.md).

L’[atlante](atlante/README.md) aggiunge 88 riquadri sul reticolo dell’area di gioco: 56 da −3120 a 500 m su X e da −2760 a 500 m su Z, 24 nella zona nord, da −2000 a 500 m su X e da −4300 a −2760 m su Z, 8 nella zona est, da 500 a 1400 m su X e da −1100 a 500 m su Z. Ogni estratto misura 460 × 474 m in WGS 84 / UTM 33N e 1380 × 1422 pixel. I bordi si sovrappongono per poter seguire una strada anche quando passa da un settore all’altro. I metadati dei centri restituiscono 73 riprese Vantor del 10 ottobre 2025, otto del 9 ottobre 2025, tre Airbus DS del 23 febbraio 2025 e quattro Vantor del 16 luglio 2024. Le 24 della zona nord sono tutte del 10 ottobre 2025, le otto della zona est del 9 ottobre 2025. Date e risoluzioni possono variare anche all’interno di un riquadro.

Per i [sopralluoghi](https://github.com/CarloLucibello/Cosenza3d/issues/14) dai priorità alle celle a zero con case, strade o incroci riconoscibili. Parti dai margini del Campagnano in A1–A3, da via degli Stadi in C2, dagli accessi a Rosario in A6–C6 e dal tratto del Busento in E6. Le celle con bosco o coltivi richiedono soprattutto viste d’insieme dei pendii e dei tornanti.
