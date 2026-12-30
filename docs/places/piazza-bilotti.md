# Piazza Bilotti

Piazza Carlo Bilotti, ricostruita fra il 2012 e il 2017 sopra un parcheggio interrato: un piano di pietra chiara sopraelevato rispetto alle strade, con una vela inclinata, parapetti di vetro, un padiglione di vetro e il gruppo corten di Giuseppe Gallo. Moduli: `src/places/piazza-bilotti.place.ts`, `src/corso/bilotti.ts` (piano, vela, parapetti, pavimento) e `src/corso/bilotti-arredo.ts` (padiglione, sculture, fioriere, pali). Sostituisce le sagome `e17a4fef65ea4463-0` (il padiglione) e `0e360134fbfd4a14-0` (la vela).

## Cosa è modellato
- **Piano**: poligono di circa 3 600 m² da z -1466 a z -1370. Superficie piana inclinata come il terreno (piano ai minimi quadrati sul terreno lungo il bordo, alzato di 0,3 m), con muri di contenimento fino sotto il terreno e lastre di pietra 0,6 x 1,2 m. Resta sopra il terreno di almeno 0,05 m e ha ostacoli a fasce di 6 m che ne seguono la pendenza.
- **Vela sud-ovest**: cuneo di 22 x 20 m (impronta OSM): tre lunghi gradini bassi (0,3 m) lungo l'ipotenusa, poi un'unica superficie inclinata che sale a 2,4 m nell'angolo. Una seconda rampa, larga 4 m e alta 1 m sul bordo, corre lungo il lato nord-est (da Carlo Bilotti, posizione incerta).
- **Piazzale a quota strada** fra la piazza, la vela e i negozi della Farmacia, in lastre grigie sul terreno.
- **Parapetti** di vetro alti 1,1 m sul bordo ovest, sul margine est dietro le isole Harris e attorno alle due aperture con parapetto per le scale del parcheggio e del museo. Il tratto est segue i due segmenti della linea fotografata; le collisioni seguono gli stessi segmenti.
- **Padiglione**: cubo di vetro verde su due livelli, alto 8 m, a ovest; a est il volume bianco della scala con il tetto inclinato.
- **Gruppo "I filosofi guerrieri"**: 12 figure sottili di corten alte 3,4-3,9 m su un cerchio di 3,7 m di raggio, con braccia piegate o tese, anello a 3,4 m, trave curva lunga fra due figure (Filosofi 3 e 7), lupo, toro, cilindro inclinato, corona e stemma. Pavimento con anello e tre bande radiali.
- **Arredi**: tre isole Harris in corten sul bordo est, con sedute a doghe rossastre e giunti paralleli, zoccolo arretrato e vasche aperte a terra e vegetazione; 6 vasche grigie e 2 vasche di corten sul bordo sud, 5 pali neri alti 9-10 m, 3 ombrelloni chiari da 4 m davanti ai negozi (Carlo Bilotti).

## Misurato e stimato
- **LiDAR 2009-2014**: il lotto è libero e quasi piano (237-238 m, in lieve discesa verso nord-est), senza scavi, padiglione, vela né alberi. La piazza del 2016 è quindi un piano sopra quel terreno e non serve correggerlo. Il padiglione, la vela, le sculture e gli arredi sono posteriori al rilievo.
- Misurato: contorni (ortofoto 10 ottobre 2025, impronte OpenStreetMap e EUBUCCO), quote del terreno.
- Stimato dalle foto: quote del piano sopra le strade (0,3 m, in realtà circa 1 m a ovest), altezza e forma della vela, dimensioni di padiglione e sculture, posizione del gruppo (circa -605,-1450, ma il centro OSM della piazza è -590,-1420), posizione delle aperture delle scale e dei pali. La posa e le dimensioni delle lastre sono stimate.
- Le isole Harris sono collocate lungo la fila est precedente: centri circa `(-566.2,-1417)`, `(-564.9,-1407)` e `(-563.7,-1397)` nel sistema locale. Seduta a circa 0,47 m, vasche attorno a 1,4 m per lato e chiome circa 2,2 m: proporzioni stimate sulle foto, non misure pubblicate. I tratti di seduta seguono impronte disgiunte per evitare sovrapposizioni; gli ostacoli di seduta, vasche e alberi hanno ingombri distinti.

## Pietra e ceramica

Dalla [vista da sud di Benjamin Smith dell’8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Carlo_Bilotti.jpg) provengono otto campioni della pietra grigia in primo piano, un riquadro di cubetti a ventaglio e un tratto del mosaico del vano scala a ovest. La [ricetta](../../scripts/materiali/bilotti.mjs) raddrizza i ritagli, compensa la variazione di luce e assegna una tinta media stimata. I tre file derivati [lastre](../../public/data/bilotti-lastre.webp), [cubetti](../../public/data/bilotti-cubetti.webp) e [ceramica](../../public/data/bilotti-ceramica.webp) mantengono la licenza [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Sul computer la pietra segue i due assi del lastricato grigio, anche nel passaggio dalla strada alla piazza. Camminando dal Corso si distinguono la guida tattile, quattro chiusini e il passaggio dalle lastre ai cubetti sul lato destro. Le posizioni sono stime dalla posa di confronto. L’andamento dei cubetti si ripete ogni 2,4 m. Le fioriere conservano l’ingombro e le chiome del modello estivo. Nella foto di marzo la vegetazione è più rada. L’area chiara, le fughe fra le lastre e gli smussi sono generati dal gioco. Il [fronte ovest](corso-nord.md#il-fronte-ovest-di-piazza-bilotti) usa la ceramica. Sul telefono si mantengono i colori delle superfici e le fughe senza caricare le immagini.

Per rigenerare i tre file dalla radice del progetto si eseguono questi comandi.

```sh
npm run riferimenti -- --scarica bilotti-da-sud
node scripts/materiali/bilotti.mjs
```

## Cambiamenti nel 2026

Le [foto di luglio](https://quicosenza.it/news/cosenza-isole-harris-piazza-bilotti-alberi-sed/) mostrano tre isole Harris con sedute a doghe e vasche piantumate lungo la rampa est. Il modello include tre sedute a doghe rossastre, zoccolo arretrato e due vasche aperte per isola, con alberi e arbusti generati dal sistema di vegetazione del gioco. Nelle [foto del 17 dicembre](https://quicosenza.it/news/cosenza-a-piazza-bilotti-avviati-i-lavori/) si vedono lastre sollevate o rimosse e transenne in un’area circoscritta; non si vede una nuova gradinata o un parapetto completato. Gli ulteriori lavori descritti nell’articolo come annunciati non sono rappresentati come opere concluse. Le foto di giugno dei gradini rotti aiutano a riconoscere danni e giunti, ma non localizzano ogni lesione; non sono stati aggiunti danni puntuali.

Il 17 dicembre l’amministrazione ha indicato gradinate, vetri e illuminazione per la fase successiva alle festività natalizie. Alla verifica del 27 dicembre le immagini reperite documentano la prima messa in sicurezza. La prossima verifica richiede foto della gradinata e del parapetto una volta concluso l’intervento. [Aggiornamento del Comune riportato da CosenzaOk](https://www.cosenzaok.it/cosenza-al-via-i-lavori-in-piazza-bilotti-dopo-natale-il-recupero-dellintera-area)

## Fonti

Le fotografie servono al confronto visivo e, per la vista da sud, anche alla preparazione dei tre materiali. Per le immagini di Commons qui elencate vale la licenza CC BY-SA 4.0.
- Benjamin Smith, 8 marzo 2026: [Piazza Carlo Bilotti](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Carlo_Bilotti.jpg), [Piazza Kennedy 1](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_1.jpg), [Piazza Kennedy 2](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg).
- Vittorio martire, 6 settembre 2017: [Filosofi guerrieri](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri.jpg), [(2)](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(2).jpg), [(3)](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(3).jpg), [(5)](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(5).jpg), [(6)](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(6).jpg), [(7)](https://commons.wikimedia.org/wiki/File:Filosofi_guerrieri_(7).jpg).
- Il Quotidiano del Sud, 24 aprile 2020, foto della Guardia di Finanza, [articolo](https://www.quotidianodelsud.it/calabria/cosenza/cronache/giudiziaria/2020/04/24/sequestrata-piazza-bilotti-a-cosenza-e-larea-parcheggio-sigilli-in-pieno-centro/): solo per l'aspetto della vela.
- Date: [La Nuova Calabria](https://www.lanuovacalabria.it/piazza-bilotti-sequestrata-quel-collaudo-rinviato-per-permettere-al-comune-di-cosenza-anche-di-festeggiare-il-capodanno-2017-i-nomi) (inaugurazione 17 dicembre 2016) e la guida alle sculture del 2023 (gruppo di Gallo, 1 aprile 2017).
- QuiCosenza, 13 giugno 2026, [montaggio delle isole](https://quicosenza.it/news/decoro-cosenza-caruso-arredi-urbani-4/): profilo a gradoni, giunti e fori delle vasche prima della piantumazione.
- QuiCosenza, 27 giugno 2026, [particolari della pavimentazione](https://quicosenza.it/news/cosenza-piazza-bilotti-degrado-vele-pavimentaz/); QuiCosenza, 30 luglio 2026, [isole Harris e alberi](https://quicosenza.it/news/cosenza-isole-harris-piazza-bilotti-alberi-sed/).
- QuiCosenza, 17 dicembre 2026, [avvio dei lavori](https://quicosenza.it/news/cosenza-a-piazza-bilotti-avviati-i-lavori/): lastre e transenne visibili; altre opere citate come annunciate.
- Dati: OpenStreetMap contributors (ODbL), EUBUCCO.

## Confronti

Il [confronto da sud](../volo/scale-piazza-bilotti.jpg) usa la [foto di Benjamin Smith dell’8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Carlo_Bilotti.jpg) (CC BY-SA 4.0). Le fasce chiare attraversano la pietra grigia fino alle vasche. Posizione e larghezza delle fasce (25–47 cm) sono stime. Le sei fioriere grigie, alte fra 52 e 62 cm nel modello, hanno il piede più stretto del bordo. Il raccordo all’imbocco del Corso e la rampa nord-est danno ora la quota a chi cammina. [Verifica dei passaggi](scale-terrazze.md)

La foto di marzo precede le isole Harris. Per le doghe, le vasche in corten e gli alberi il riferimento è [la vista pubblicata da QuiCosenza il 30 luglio](https://quicosenza.it/news/cosenza-isole-harris-piazza-bilotti-alberi-sed/). La [foto dei lavori del 17 dicembre](https://quicosenza.it/news/cosenza-a-piazza-bilotti-avviati-i-lavori/) permette di controllare le fughe delle lastre. Gli allestimenti temporanei restano esclusi. Le foto di stampa servono solo per il confronto visivo.

Punto di vista e foto: Carlo Bilotti (-568,-1366, verso 318°), Kennedy 1 e 2, Filosofi 0, 2, 3 e 7. Per le isole, confronto con le viste di luglio dal bordo est e le foto del cantiere di dicembre; vista del gioco da terra a `(-576,241,-1426)`, heading 130°, pitch 0°. Differenze rimaste: il pavimento reale è più vario, le figure di Gallo hanno sagome più complesse, il padiglione ha montanti più sottili, la posizione di aperture, pali e seconda rampa è incerta. Verifica delle immagini e dei riferimenti aggiornata al 27 dicembre 2026.

La scheda del [palazzo all'angolo nord-est](bilotti-angolo-nord-est.md) descrive i parapetti dei balconi e l'attico visibili dietro il lato est della piazza. Le nuove sedute sono visibili nelle [catture prima e dopo](../volo/luoghi-2026/README.md#piazza-bilotti).
