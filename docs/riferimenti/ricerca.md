# Ricerca nelle raccolte pubbliche

Verifica del 27 dicembre 2026 · [Indice e sopralluoghi](indice.md) · [Criteri di catalogazione](README.md)

## Sequenze alla quota della strada

La [ricerca Panoramax](https://api.panoramax.xyz/api/search?bbox=16.221,39.299,16.255,39.312&limit=5) ha restituito zero immagini nel rettangolo tra Kennedy, Bilotti e il Campagnano. Su KartaView ho interrogato otto punti della stessa fascia. La tabella riporta i risultati restituiti dall’API per ciascun punto, con `radius=100`. Un campione vuoto lascia aperta la possibilità di trovare scatti nelle strade vicine.

| Punto | Immagini restituite da KartaView | Mappa per proseguire la ricerca |
|---|---|---|
| Piazza Bilotti | [1](https://api.kartaview.org/2.0/photo/?lat=39.302379&lng=16.252097&radius=100) | [Mapillary](https://www.mapillary.com/app/?lat=39.302379&lng=16.252097&z=17) |
| Piazza Kennedy | [0](https://api.kartaview.org/2.0/photo/?lat=39.30080&lng=16.2532&radius=100) | [Mapillary](https://www.mapillary.com/app/?lat=39.30080&lng=16.2532&z=17) |
| Rotatoria di Città 2000 | [0](https://api.kartaview.org/2.0/photo/?lat=39.310035&lng=16.243059&radius=100) | [Mapillary](https://www.mapillary.com/app/?lat=39.310035&lng=16.243059&z=17) |
| Sottopasso | [0](https://api.kartaview.org/2.0/photo/?lat=39.30960&lng=16.24457&radius=100) | [Mapillary](https://www.mapillary.com/app/?lat=39.30960&lng=16.24457&z=17) |
| Via degli Stadi 140 | [0](https://api.kartaview.org/2.0/photo/?lat=39.309745&lng=16.233604&radius=100) | [Mapillary](https://www.mapillary.com/app/?lat=39.309745&lng=16.233604&z=17) |
| Quattro Torri | [0](https://api.kartaview.org/2.0/photo/?lat=39.308280&lng=16.230740&radius=100) | [Mapillary](https://www.mapillary.com/app/?lat=39.308280&lng=16.230740&z=17) |
| Marulla | [0](https://api.kartaview.org/2.0/photo/?lat=39.31003&lng=16.23088&radius=100) | [Mapillary](https://www.mapillary.com/app/?lat=39.31003&lng=16.23088&z=17) |
| Campo Scuola | [0](https://api.kartaview.org/2.0/photo/?lat=39.308879&lng=16.2289&radius=100) | [Mapillary](https://www.mapillary.com/app/?lat=39.308879&lng=16.2289&z=17) |

A Bilotti i metadati indicano la sequenza `3579533`, fotogramma `132`, ID `1296530769`, scattato il 5 luglio 2019 a 39,30235° N e 16,251782° E verso sud (177,54°). Il server delle immagini era irraggiungibile. Il fotogramma resta escluso dal conteggio.

La [mappa di Mapillary su Cosenza](https://www.mapillary.com/app/?lat=39.303&lng=16.247&z=14) è rimasta in caricamento anche dopo un secondo tentativo. La copertura resta da verificare con [tutte le acquisizioni](https://help.mapillary.com/hc/en-us/articles/29801802524316-Understanding-map-styles). I collegamenti in tabella aprono i singoli punti per riprendere la ricerca.

## Dove sono emerse le viste utili

- **Piazza Bilotti e Kennedy.** Alla [raccolta di strade di Cosenza su Commons](https://commons.wikimedia.org/wiki/Category:Streets_in_Cosenza) si aggiunge la [ricerca geografica su Kennedy](https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gscoord=39.3001%7C16.2534&gsradius=240&gslimit=200&gsnamespace=6&format=json). Una stessa via appare sullo sfondo di fotografie intitolate alle sculture. Verifica insegne, geometria e posizione degli edifici prima di usare i GPS, per le [imprecisioni già osservate](../places/mab.md#limiti-noti). Il [gruppo Flickr Cosenza Vecchia](https://www.flickr.com/groups/cosenza_vecchia/) non ha fornito altre coppie verificabili nelle zone prioritarie.
- **Stampa locale.** La [ricerca per nome dei file su QuiCosenza](https://quicosenza.it/news/wp-json/wp/v2/media?search=piazza-bilotti&per_page=80&_fields=id,date,slug,link,caption,alt_text,source_url) ha permesso di ritrovare anche le immagini secondarie delle gallerie. Termini utili sono `piazza-bilotti`, `citta-2000`, `via-degli-stadi` e `marulla`. A Città 2000 le riprese del [16 novembre 2024](https://quicosenza.it/news/in-settimana-apertura-della-rotatoria-di-via-degli-stadi-che-si-colleghera-a-san-vito-e-serra-spiga/) inquadrano soprattutto rotatoria, rampa e negozi. Mancano ancora frontali recenti dei cinque condomini.
- **Via degli Stadi.** Le [immagini delle torri](https://grattacieliditalia.weebly.com/cosenza.html) permettono di confrontare portici e balconi. In alcune si vedono una gru o i piani ancora al rustico. La data resta ignota. Servono fotografie attuali del piano strada e del retro prima di aggiornare quei dettagli nel gioco.
- **Stadio e social.** Le ricerche pubbliche per luogo e via su Facebook e Instagram non hanno dato accesso diretto a originali attribuibili. [Tifo Cosenza del 5 novembre 2026](https://www.tifocosenza.it/2026/11/05/cosenza-calcio-restyling-in-corso-al-marulla-le-immagini-dei-lavori-sul-manto-erboso/) riprende le immagini diffuse dal Cosenza Calcio sui social. La vista della nuova tribuna nel [servizio di TEN del 9 ottobre](https://www.tenonline.tv/news/sport/lavori-in-corso-al-marulla-ma-come-sara-il-nuovo-stadio/) sembra un fotoinserimento. È esclusa perché non consente di stabilire lo stato effettivo dei lavori. Nessun autore o redazione è stato contattato.

## Tetti e cortili

Sei riquadri di [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) coprono Bilotti, Kennedy, Città 2000, il civico 140, le torri e gli impianti sportivi. Per ogni riquadro il collegamento alla fonte apre i metadati interrogati nel punto indicato nell’URL. Tutti e sei riportano Vantor, 10 ottobre 2025, risoluzione di 0,34 m e accuratezza di 8,47 m. L’attribuzione è puntuale. Il mosaico può cambiare e le esportazioni possono essere ricampionate. Per le misure di dettaglio confronta sempre i contorni e le quote con il [rilievo](../rilievo.md).
