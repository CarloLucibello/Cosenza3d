# Monastero delle Cappuccinelle

Modulo `cappuccinelle`: monastero a pianta curva, testata a timpano, punta sud-est, chiesa di Santa Croce con la facciata sulla strada e ala lunga con finestre a nastro. Ingresso `src/places/cappuccinelle.place.ts`, modello in `src/places/cappuccinelle/model.ts`.

## Quale edificio è

L'edificio lungo, giallo pallido e un po' curvo, con le file regolari di finestre, che nelle foto sta sotto il castello (Cosenza20231, Crati_River_and_Busento_River_Cosenza) **non è l'«Ex Monastero dei Cappuccini»** (`898d024a1b7146ad-0`, vicino a (−160, 175)). È il **Monastero delle Cappuccinelle** (OSM way 933816260, chiesa way 933816259), sagoma `73a4df1d34af4aa9-0`, centro circa (−100, 15), con l'ala lunga a nord-ovest che corrisponde a `1a12edde3ea84c88-0`. L'ex convento dei Cappuccini si vede nelle stesse foto più in alto, sul crinale a destra del castello: è l'edificio lungo e basso sotto la sua cima.

Prove, in ordine di peso:

1. **Camera ricostruita su Cosenza20231** (1512×1220) a minimi quadrati, con tre punti noti (croce della cupola e vertice del campanile di San Domenico, estremo est del castello) e due ascisse: la punta sud-est del monastero e l'estremo ovest dell'ala. Posa ottenuta: (82, 244, −433), direzione 211°, inclinazione −2°, focale 1765 px. I residui valgono circa 15 px, la quota della camera (244 m) è assunta. Proiettate le sagome con quella posa, **tre sagome diverse cadono su tre corpi diversi della foto**: `73a4…` (parti 1 e 2) sul blocco curvo e sul corpo basso con il timpano accanto, `1a12…` sull'ala con finestre a nastro, `898d…` sul crinale. Lo scarto è entro circa 10 m. Le ascisse imposte sono solo due, perciò le altre coincidenze non sono forzate; la posa non è però indipendente dall'ipotesi.
2. **Quota.** Un primo adattamento con soli tre punti noti e la quota della camera assunta (233 m), senza ipotesi sull'edificio, dà per la base dei corpi un terreno a 307–321 m, circa 30–45 m sotto il crinale dei Cappuccini (350–355 m). La voce Wikipedia indica la chiesa a 317 m s.l.m., il terreno di gioco lì ne ha 314–316. L'incertezza lungo la visuale è di ±40 m.
3. **Forma.** La way del monastero è un arco di quattro tratti che gira da 45° a 84° in circa 70 m, una curvatura lieve verso nord-est come nelle foto. Le proporzioni blocco curvo : testata : ala sono 1 : 0,28 : 0,55 in Cosenza20231 e 1 : 0,25 : 0,6 dalle sagome con quella camera.
4. **Descrizione.** La scheda FAI dell'ex convento dei Cappuccini parla di un quadrilatero a due livelli con chiostro di 7 campate per lato: coincide con `898d…` (sagoma quadrata di 47 × 54 m con cortile), non con un blocco curvo di quattro piani.

Non ho analizzato in modo quantitativo Castello_Svevo1, Castello_Svevo2 e Colle_del_Castello_Svevo_panoramio, né verificato l'ala lunga con altra fonte: l'attribuzione di `1a12…` si fonda sulla posizione nella foto e sulla forma (blocco di 38 × 10 m, tre file di finestre).

## Fonti

- Sagome EUBUCCO e OSM (`osm-edifici.json`, ODbL): posizione in pianta. Terreno di gioco: quote.
- [Voce Wikipedia](https://it.wikipedia.org/wiki/Chiesa_e_convento_delle_Cappuccinelle) (CC BY-SA 4.0): chiesa di Santa Croce del 1581, portale cinquecentesco in tufo con rosone a torciglione, chiostro quadrangolare, su corso Vittorio Emanuele II a 317 m.
- [Scheda FAI](https://fondoambiente.it/luoghi/ex-convento-dei-cappuccini-sopra-colle-pancrazio) dell'ex convento dei Cappuccini, per escludere la prima ipotesi.
- Foto da Wikimedia Commons, usate solo come riferimento (copie in `.cache`, non nel repository):

| File | Autore | Licenza |
| --- | --- | --- |
| [Cosenza20231](https://commons.wikimedia.org/wiki/File:Cosenza20231.jpg) | Pianopera | CC BY-SA 4.0 |
| [Crati River and Busento River (Cosenza)](https://commons.wikimedia.org/wiki/File:Crati_River_and_Busento_River_(Cosenza).jpg) | Asia | CC BY-SA 4.0 |
| [Facciata della chiesa, 8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_Chiesa_di_Santa_Maria_di_Gerusalemme.jpg) | Benjamin Smith | CC BY-SA 4.0 |

La [galleria di Cosenza Cristiana](https://www.cosenzacristiana.it/gallery/chiesa-delle-cappuccinelle/index.html) riporta anche il nome Santa Maria di Gerusalemme usato da Smith. La [foto dal sagrato](../riferimenti/indice.md#storico-cappuccinelle) mostra i gradini, le due ante lignee, il portale chiaro, il rosone e la croce sul timpano.

## Misure

Non ho trovato misure documentate. Tutto quello che segue è **stimato** dalle foto, con un errore di 2–3 m.

- Blocco curvo: quattro file di finestre (la più alta più piccola), passo di circa 3,3 m, cornicione con aggetto. Gronda a 328,5 m assoluti per tutto l'arco (LiDAR), cioè circa 23 m sul terreno a sud-est, dove la parete cresce sul pendio. Colmo 2,9 m sopra la gronda.
- Testata: gronda a 320,8 m, 7,7 m sotto il blocco, timpano verso nord-est, basamento in pietra con portale ad arco. Punta sud-est: tre file di finestre.
- Ala lunga: tre file di finestre a nastro, gronda a 328 m assoluti, tetto a padiglione basso.
- Per la chiesa restano stimate la larghezza della facciata di 13,2 m e le altezze della gronda e del colmo, rispettivamente 10,3 e 14 m sul piano della facciata ricavato dal LiDAR. Nella veduta da valle il tetto della chiesa supera la gronda del blocco curvo di circa 1 m, in accordo con il modello.
- Colori: intonaco giallo caldo, ala più chiara, persiane marroni, tegole come le case ordinarie.

## Sagome

`replace`: `73a4df1d34af4aa9-0` (parti 1 e 2, 1535 m², ricoprono l'arco, la testata, la punta, il passaggio lungo la strada, la chiesa e il chiostro) e `1a12edde3ea84c88-0` (390 m²). La parte 2 è tagliata in tre volumi: blocco curvo (842 m²), testata (121 m²) e punta (62 m²). Il chiostro (110 m²) resta scoperto. Collisioni: sei ingombri, uno per volume, con la quota del colmo.

## Limiti

- La curva è poligonale (quattro tratti, come la sagoma). Dei corpi bassi fra il blocco curvo e l'ala restano solo testata e basamento: scale, rampa e muri di sostegno della foto sono semplificati.
- Nessun camino, nessuna balaustra, nessun dettaglio dei cornicioni oltre a due fasce.
- Il terreno di gioco intorno è liscio e chiaro; nelle foto l'edificio sorge su un pendio con boschetti e muri di sostegno. Non ho toccato il terreno.
- Restano da verificare i fianchi della chiesa, il cortile e il lato sud-ovest del monastero.
- Provato con `npm run check:world` (7 prove superate, margine minimo del volo guidato 7,56 m a 39,6 s, 22,4 m fra 46 e 60 s; il punto più vicino del percorso ai due moduli dista circa 112 m dal centro) e `npm run check:flight` (desktop e touch emulato superati, Chromium su Linux). Nessuna prova su telefono.

## Anteprime

In `cappuccinelle/`: `da-nord.jpg` (dalla posa ricostruita su Cosenza20231), `obliqua.jpg` (da nord-est), `retro.jpg` (da nord-ovest, con la chiesa).
