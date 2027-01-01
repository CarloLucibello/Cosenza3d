# Stazione di Cosenza Casali

La stazione delle Ferrovie della Calabria a scartamento ridotto (950 mm) sulla via Casali, al numero 116. Si trova sul tronco comune alle linee per Catanzaro Lido e per San Giovanni in Fiore, a 252 m di quota, con tre binari. Il modello è in [`stazione-casali.place.ts`](../../src/places/est/stazione-casali.place.ts) e nei file `stazione-casali-*.ts` accanto. Le [foto](../riferimenti/stazione-casali.json) sono nel catalogo e non servono come texture.

| Parte | Fonte dell'aspetto |
|---|---|
| Fabbricato viaggiatori | Pianta dalla sagoma EUBUCCO `20988f`. Gronda a 8 m e colmo a 10,7 m dal [LiDAR del 2011](../rilievo.md), tetto a padiglione con colmo corto. Lato binari da una foto del 2014 e da una del 2013 |
| Pensilina sul lato binari | Cinque colonne di ghisa con fasce e mensole curve ogni 4,30 m, lamiera su travetti, dalle foto del 2014 e del 2023 |
| Banchine e binari | Linee `narrow_gauge` di OpenStreetMap (vie 184298907, 184298908, 184298910, 184298911 e 1005586108), spostate di circa 2 m dove il LiDAR vede la massicciata. Ghiaia sotto i binari, banchine in lastre con la fascia gialla |
| Suolo del piazzale | Ghiaia entro 3,2 m dai binari e sterpaglia sul lato sud-ovest, dall'ortofoto AGEA 2024 |
| Magazzino merci | Sagoma `f4da89` e falde dal LiDAR. Timpano, oculo, finestra e mensole delle tettoie da una foto del 2017 |
| Portale dei segnali, pali bianchi, panche, fascia gialla | Foto del 2013, 2014 e 2023 |
| Passaggio a livello di via Monsignor Selis | Posizione da OpenStreetMap. Attrezzatura stimata, senza foto |

## Che cosa è misurato e che cosa è stimato

**Misurato.** Facciata e pensilina sulle [pose](../verifica-fronti/isolati/casali-stazione.json) delle foto del 2014 (1,9 px, ±0,77 m) e del 2023 (1,1 px, ±0,10 m). Banchina a quota 252,08 m. Magazzino largo 7,6 m, non 9,4. La posa della foto del 2017 non è utilizzabile (±4,9 m). Pianta e altezze del fabbricato e del magazzino, quota del suolo, tracciato di binari e banchine. Il piano del fabbricato e l'altezza di gronda corrispondono al LiDAR entro pochi decimetri.

**Dalle foto.** Il lato binari del fabbricato ha quattro campate: ognuna con una finestra al primo piano e una porta sotto la pensilina. Intonaco giallo chiaro, zoccolo grigio, cornici chiare, avvolgibili e porte marrone scuro. La scritta COSENZA CASALI è sulla fascia fra i piani, due panche e una bacheca stanno sotto la pensilina. Sulle banchine ci sono pali bianchi con testa lunga e una fascia gialla sul bordo. Il portale dei segnali, con due fanali rossi, è all'estremità verso Cosenza. Del magazzino si vede una sola testata, quella verso sud-est.

**Stimato.**
- Lato su via Casali e testate del fabbricato: in nessuna foto. Ripetono il ritmo delle finestre del lato binari, con due porte e due finestre al piano terra sul lato strada.
- Distanza fra i pali fuori dalle foto, posizione del portale, forma del comignolo.
- Bordo della ghiaia: disegnato a distanza fissa dai binari e controllato a occhio sull'ortofoto, ±1–2 m. È nell'elenco `SOILS` di [`scripts/suolo-classi.py`](../../scripts/suolo-classi.py).
- La texture del foglio `est.webp` ha ancora una riga bruna dove OpenStreetMap mette i binari, appena visibile accanto alla massicciata. Rifare il foglio cambierebbe anche la fascia al bordo della valle, quindi è rimasto com'era.
- Profilo della massicciata, traverse ogni metro (ogni due sul telefono), rotaie alte 13 cm. Gli scambi non sono modellati: dove due binari si uniscono le strisce si sovrappongono.
- Barriere, croci di Sant'Andrea e fanali del passaggio a livello. Le barriere sono sollevate, così non chiudono la strada.
- Colori: intonaco da una foto in piena luce del 2013. Le altre foto sono ritoccate o riprese di sera.

Tutte le foto del lato binari sono del 2013 e 2014, cioè più vecchie del 2015. Quella del 2017 mostra il magazzino, quella del 2023 conferma la pensilina senza una data di scatto. La vista aerea Esri del 9 ottobre 2025 conferma il tetto del fabbricato, rosso con quattro falde.

## Rotaie da lontano

Oltre alle mesh del modello, il [suolo disegna le ferrovie](../dintorni.md#strade-e-ferrovie) di OpenStreetMap a ogni distanza: a Casali erano un secondo binario, con la sua massicciata grigia, a pochi metri da quello del modello. Il `Place` elenca ora i propri assi in `tracks`: lì le rotaie di OpenStreetMap si interrompono e lo shader disegna quelle del modello, solo oltre la distanza a cui compare la massicciata (420 m, 120 sul telefono). Fuori dai tratti modellati resta OpenStreetMap.

## Stato attuale

La stazione risulta in uso. Wikipedia la dà sulla relazione Cosenza–Marzi, vicino a Cosenza Centro e Bosco (Rovito). Il [comunicato di Ferrovie della Calabria](https://web.ferroviedellacalabria.it/wp-content/uploads/comunicatorev.pdf) del 15 maggio 2026 dice che la tratta Cosenza–Piane Crati della linea Cosenza–Catanzaro riapre dopo il blocco causato dal maltempo del 12 febbraio 2026. Casali è su quella tratta, ma non ho verificato che i treni vi si fermino oggi. L'orario di e656.net elenca corse da e per Cosenza Casali senza data.

Il passaggio a livello è quello citato da una notizia di CosenzApp su un pullman rimasto sotto la barriera (non ho potuto aprire la pagina, solo il riassunto): non so se sia lo stesso di via Monsignor Selis.

## Da verificare sul posto

Il lato su via Casali, il piano terra dei fianchi, il numero e la posizione dei binari davanti al fabbricato, gli scambi, i segnali, tutto il passaggio a livello e le porte del magazzino.

## Limiti nel gioco

Si cammina sulle due banchine e fra le colonne della pensilina, e si attraversano i binari a piedi senza ostacoli. Il fabbricato e il magazzino non si visitano. Sotto le tettoie del magazzino e la pensilina si cammina, ma il drone non passa. I pali del passaggio a livello e della banchina sono ostacoli sottili ai lati della strada. Il piccolo edificio accanto al fabbricato (`2144bf`) è rimasto quello generico: non ho foto per sostituirlo.

I triangoli del luogo sono circa 8.500 sul computer e 4.000 sul telefono.

[Edifici](../edifici.md) · [Rilievo](../rilievo.md)
