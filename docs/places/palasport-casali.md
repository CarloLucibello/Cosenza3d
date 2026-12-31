# Palasport di Casali

Palazzetto circolare di cemento nel rione Casali, abbandonato da oltre dieci anni. Volumi, quote, scale e recinzione vengono dal [LiDAR del 2011](../rilievo.md), la disposizione dalla vista aerea Esri del 9 ottobre 2025, colori e particolari dalle foto del 2015–2025. L'[indice fotografico](../riferimenti/indice.md#palasport-casali) raccoglie le immagini, che non sono usate come texture.

| Luogo | Fonte dell'aspetto | Da verificare sul posto |
|---|---|---|
| [Palasport di Casali](../../src/places/est/palasport.place.ts) | Tamburo di 20 campate, profilo, copertura e scale dal LiDAR. Basamento grigio, fascia rosa, pannelli bruni inclinati, vetrata, costoloni, pensiline e recinzione dalle foto | Lati nord ed est, canne in cemento, posizione delle porte del piano terra |

OpenStreetMap lo chiama «Palasport Casali» (`leisure=sports_centre`). La Gazzetta del Sud scrive «Palazzetto dello sport di Casali» e lo conta fra i tre impianti uguali costruiti dal Comune, con quelli di via Popilia e di Donnici ([2021](https://cosenza.gazzettadelsud.it/foto/cronaca/2021/06/10/a-casali-il-palazzetto-della-vergogna-17d7a207-ef9f-4963-af58-7300f7e3f6ca/), [2023](https://cosenza.gazzettadelsud.it/articoli/cronaca/2023/08/22/cosenza-palasport-di-casali-ancora-chiuso-e-finanziamenti-mai-utilizzati-c387e9f0-3f9a-4a5d-8a87-418370e2a1e5/)). Il Comune ha approvato nel febbraio 2025 un progetto di recupero da 3,8 milioni ([quicosenza](https://www.quicosenza.it/news/area-urbana/nel-degrado-da-oltre-10-anni-il-palazzetto-dello-sport-di-cosenza-casali-tornera-a-splendere-via-libera-ai-lavori)). A luglio 2026 i lavori non risultavano iniziati ([Gazzetta del Sud](https://cosenza.gazzettadelsud.it/articoli/politica/2026/07/26/cosenza-il-palazzetto-dello-sport-di-casali-divide-il-centrosinistra-bruzio-66b83e91-2248-410b-81fa-28c1800e2c46/)). Il gioco mostra lo stato di abbandono, non il progetto.

## Non confonderlo con il PalaFerraro

Il tamburo ha lo stesso profilo del [PalaFerraro](zona-nord-sport.md) di via Popilia, e anche le foto si somigliano. Le nove foto del catalogo vengono tutte da articoli che parlano di Casali, non di via Popilia. Il LiDAR conferma che mostrano questo edificio: ha quattro scale con pensilina che salgono a una porta 3,5 m sopra il piazzale, e nessun corpo basso addossato a sud-ovest come l'atrio che il modello del PalaFerraro ha da quel lato. Il tamburo sta su un terrazzo piano a quota 261 m, con il terreno che sale a nord.

## Che cosa è misurato e che cosa è stimato

**Misurato (LiDAR 2011, risoluzione 1 m).**
- Il centro è (878,7; 169,1) in metri locali, ricavato dal cono della copertura. Un cerchio adattato al bordo dà (878,8; 169,0), a 0,2 m.
- La copertura è un cono molto schiacciato: 13,55 m sopra il terrazzo al centro, 12,55 m al bordo, pendenza di 2,8°.
- Il profilo del tamburo è la mediana della quota su tutti gli azimut, esclusi i settori delle scale: pannelli inclinati di circa 69° dall'orizzontale, fascia vetrata di 2,6 m, fascia grigia in alto. Il raggio al piede è 24,35 m agli spigoli, con un'incertezza di circa 0,4 m. Il LiDAR a 1 m non vede i lati del poligono né i costoloni.
- Il terrazzo è piano a quota 261,0 m fino a 33–36 m dal centro. A sud e a ovest il terreno scende di 2–3,5 m oltre il bordo, a nord sale di 4–6 m entro 40 m. A est resta piano oltre 45 m dal centro.
- Le quattro scale: a est (88°) e a ovest (268°), larghe circa 3 m, e a sud-est (139°) e a nord-ovest (319°), larghe 5–6 m. Il profilo del LiDAR dà circa 3,5 m di dislivello su 6–7 m di sviluppo, e circa 6,1 m in cima alle pensiline.
- Due ingrossamenti sulla fascia, a 79° e a 316°, sono le canne in cemento delle foto. Non salgono oltre la copertura: il LiDAR non vede nulla più alto di 0,3 m sopra il bordo.
- Una linea sottile, alta 0,5–0,9 m, segue il bordo sud e ovest del terrazzo a 33–37 m dal centro. È la recinzione di sbarre rosse delle foto, e il modello la segue da 155° a 278°.

**Dalle foto.** Il basamento grigio con griglie a tre luci, la fascia rosa fra pilastri a un terzo di campata, il cornicione, i pannelli bruni inclinati con tre giunti, la vetrata a cinque campi per due file, la fascia grigia e i costoloni di spigolo. Le scale hanno muri pieni, corrimano rosso al centro e pedate a lastre staccate. Sulle loro campate la parete rosa sale fino alla pensilina, a 5,75 m, con due finestre piccole in alto e due in basso.

**Venti campate.** Il progetto è simile a quello del PalaFerraro, che ne ha 18, ma qui sono 20. La foto «prima» mostra ogni scala al centro di una campata e due campate intere fra le due scale di una coppia, che il LiDAR vede a 50–52° l'una dall'altra: tre passi di 18° fanno 54°. Con questo numero anche le due canne, a 79° e 314°, cadono sugli spigoli. La posa della stessa foto, provata con 16, 18, 20, 22 e 24 campate, ha lo scarto minore da 20 in su, ma di poco, e con 20 dà le quote più vicine al LiDAR.

**Dalla vista aerea del 2025.** La copertura è scura, olivastra, con chiazze rugginose sul quarto sud-ovest e lungo il bordo ovest. Le chiazze del modello sono rettangoli di un quarto di campata che ne ricalcano la posizione, non il disegno.

**Stimato.**
- L'altezza del basamento (2,4 m grigio, 1,8 m rosa) e quella del cornicione, dalle proporzioni delle foto. La [posa](../verifica-fronti/isolati/palasport-casali.json) della foto della scala non è utilizzabile (8,9 px, ±5,7 m). La scala fotografata è quella di sud-est se il tramonto è a sinistra: è l'unica con il piazzale piano davanti. Il LiDAR non distingue un muro di 3 m da uno di 4,5 m.
- Finestre e porte del piano terra. Le foto mostrano griglie a tre luci e porte rosse a due ante, ma non su quali campate: le due porte del modello (a sud e a nord) sono in posizione inventata. Le finestre sono una per scomparto su ogni campata.
- Le scale hanno venti alzate da 17,5 cm e pedate da 33 cm, e la porta sta 3,5 m sopra il piazzale. Le porte sono scure e chiuse: non si entra.
- Larghezza delle canne (0,9 m) e posizione esatta di quella a nord-ovest, a 3° dallo spigolo.
- Profondità (2 m) e spessore (0,35 m) delle pensiline. In cima stanno a circa 6,1 m.
- Il giro della recinzione fuori dal tratto che il LiDAR vede: a nord e a est il modello non ne ha, e potrebbe esserci. Manca anche il cancello della foto «prima». Altezza (1,9 m) e passo delle sbarre sono stimati.

**Non trovato.** Una dedica a una persona: le fonti dicono solo «Palazzetto» o «Palasport» di Casali. Non ho trovato né l'anno di costruzione né il progettista. Il Corriere della Calabria ricorda soltanto che negli anni Ottanta e Novanta ci si giocavano basket, calcetto e pallamano.

**Non modellato.**
- Una pensilina a tralicci di ferro a sud-ovest, a circa 31 m dal centro: compare nella vista aerea del 2025 e non nel LiDAR del 2011.
- Il muro di sostegno a nord, a circa 34 m dal centro: il LiDAR vede un'asta alta 2–2,5 m, ma il terreno del gioco la riproduce già come pendio.
- L'interno, che le foto mostrano con gradinate di cemento, campo e travature rosse. Si vede solo dall'esterno attraverso la vetrata scura.

## Limiti nel gioco

A piedi si sale su tutte e quattro le scale fino alle porte. I muri laterali e il tamburo bloccano, e così la recinzione. Sotto le pensiline il drone non passa. I materiali si disegnano insieme quando cambia solo il colore.

[Zona nord, sport](zona-nord-sport.md) · [Edifici](../edifici.md)
