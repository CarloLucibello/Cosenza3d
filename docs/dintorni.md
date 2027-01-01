# Oltre il limite di volo

Fra i riquadri della città e il bordo della valle, a 5–7 km dal centro, il gioco mostra suolo, case e alberi veri nella posizione e semplici nella forma. Li prepara [`dintorni.py`](../scripts/dintorni.py), li mette in scena [`src/dintorni.ts`](../src/dintorni.ts).

```sh
uv run --script scripts/dintorni.py                 # solo i passi che mancano in .cache/dintorni
uv run --script scripts/dintorni.py --rifai suolo   # da un passo in poi: foto, chiome, suolo, case, alberi
```

Il primo avvio scarica circa 60 MB di tasselli e due estratti di OpenStreetMap. Servono anche le [tavole LiDAR](rilievo.md) e il [file degli edifici](edifici.md). La codifica del suolo per computer richiede quattro minuti, il resto due. Ripetilo dopo una modifica a `valley.bin`, alle ortofoto della città o a `suolo.webp`, da cui prende i toni.

## Suolo

`valley.webp` è un disegno. Dell'ortofoto AGEA 2024 usa solo la lettura: quale fra 40 tinte di campo, prato, terra o piazzale prevale in ogni punto, e quale fra 9 tinte di bosco. Prima della lettura si tolgono i tetti, che stanno fino a 8 m dalle sagome, e la luce del sole sui versanti. Le tinte ricevono media e varianza dei colori che la città ha vista dall'alto. Grana e chiome sono inventate, strade, ferrovie, parcheggi e fiumi vengono da OpenStreetMap. Nessun pezzo della fotografia finisce nel gioco. Cave e frane, cioè le macchie molto chiare in pendenza lontane dalle case, prendono il colore della terra asciutta e i gradoni lungo le curve di livello (`quarries`).

| File | Lato di un pixel | Chi lo usa |
|---|---:|---|
| `computer/valley.ktx2` | 2,9 m | computer |
| `telefono/valley.ktx2` | 5,9 m | telefoni |
| `valley.webp` | 5,9 m | gli altri script e i browser che non leggono i primi due |

Negli ultimi 130 m prima del bordo dei riquadri il terreno della città sfuma in quello della valle, dentro lo shader (`towardsValley` in `src/suolo.ts`). La sfumatura tocca solo il terreno: le strade si disegnano dopo e attraversano il limite senza cambiare. I colori del bordo esterno servono anche a chi disegna le montagne: se cambia `valley.webp`, controlla quel raccordo.

## Strade e ferrovie

Un pixel di `valley.webp` è largo quanto mezza carreggiata, quindi le strade dipinte lì sembravano fango. Le disegna invece lo shader del terreno, da una tabella di tratti ([`src/stradeLontane.ts`](../src/stradeLontane.ts)): bordo netto a ogni distanza, larghezza vera, strisce, binari su una massicciata grigia, e nessun triangolo in più. Rispetto a nastri di geometria non serve appoggiarle al terreno, che sul telefono è più grossolano.

- Ferrovie e strade larghe almeno 6,5 m arrivano al bordo della valle, le altre a 1500 m dai riquadri. Oltre restano nel disegno del suolo.
- Dentro i riquadri, vicino al loro bordo, le stesse righe prendono il posto delle strade dettagliate oltre 250–350 m di distanza, dove quelle si dissolvono. I binari ci sono in tutta la città.
- Dove un modello disegna i propri binari (`tracks` di un `Place`, oggi la [stazione di Casali](places/stazione-casali.md#rotaie-da-lontano)), le rotaie di OpenStreetMap si interrompono: oltre la distanza della sua massicciata lo shader disegna i binari del modello.
- Le larghezze sono quelle degli script della città. La tabella è separata da quella di `src/roadShader.ts` perché quella ha celle da 16 m con marciapiedi, stalli e usura, inutili da lontano.
- Il terreno lontano ha una quota ogni 30 m. Sotto le strade larghe almeno 9 m `levelLanes` lo porta al profilo mediato lungo l'asse, come fanno trincee e rilevati. I viadotti mancano: l'autostrada segue il pendio.
- Nessuna chioma arriva a meno di 2 m dal bordo di una strada o dalla massicciata.

## Case

Sono le sagome di EUBUCCO fuori dai riquadri, più circa 570 che ha solo OpenStreetMap. Ogni sagoma diventa da uno a tre rettangoli, ciascuno con la sua altezza. Mancano quelle attraversate da una strada, che sono errori di una delle due mappe. L'altezza viene dal LiDAR dove arriva (da X −4280 a 3600 e da Z −5660 a 3340), poi dai piani di OpenStreetMap. Altrove è sorteggiata fra quelle delle case misurate che somigliano per area, forma e vicini: è verosimile per il quartiere, non per la singola casa. Il colore del tetto è letto sull'ortofoto per l'85% delle case. Forma delle falde, tinta dei muri, finestre e lati ciechi sono inventati, e metà delle ali non misurate è più bassa del corpo principale.

I computer disegnano tutte le case intere da qualsiasi distanza. I telefoni tengono in memoria volumi semplici, senza i muri che nessun punto della città può vedere, e vicino al limite ricevono le case intere entro 900 m. Oltre 2200 m una casa sotto i 500 m² è un fronte rivolto alla città con una striscia di tetto (`front` in `src/dintorni.ts`). Il materiale è uno solo, `distantHouses` in [`src/dintorniShader.ts`](../src/dintorniShader.ts): finestre, balconi e capannoni si cambiano lì.

Case e alberi poggiano sul terreno disegnato, non su quello misurato. Il terreno lontano dei telefoni è più grossolano e altrimenti le case resterebbero sospese.

## Alberi

Un classificatore addestrato sugli alberi della città ([metodo](alberi.md)) trova le chiome in tutta la valle. Entro 1500 m dai riquadri ne restano circa 161.000: quelle isolate stanno al centro della macchia trovata, quelle dentro i boschi su una griglia irregolare di 7,5 m. Si vedono entro 1500 m dal computer e, tre su cinque, entro 800 m dal telefono. Più lontano il bosco è nel disegno del suolo.

## Peso

Massimi con le impostazioni da telefono, il 30 dicembre 2026, prima (`dbff978`) e dopo, [montagne](orizzonte.md) comprese. Il giorno dopo la scena da telefono è stata alleggerita tutta insieme: [misure aggiornate](prova-di-volo.md#volo-più-leggero-sul-telefono).

| | Centro | Corso | Volo libero, 304 pose |
|---|---:|---:|---:|
| Chiamate di disegno | 331 → 335 | 295 → 300 | 369 → 374 |
| Triangoli | 936.394 → 974.172 | 1.342.634 → 1.376.204 | 1.260.785 → 1.310.933 |
| Geometrie | 81 → 82 MB | 116 → 117 MB | 91 → 91 MB |
| Texture | 129 → 138 MB | 132 → 141 MB | 132 → 141 MB |

Il primo blocco passa da 2,39 a 2,63 MB sul telefono e da 3,01 a 4,75 MB sul computer, il suolo della valle da 0,33 a 1,20 MB e da 0,77 a 4,71 MB. Nella memoria grafica il suolo occupa 3,8 MB sui telefoni con ETC2, prima 1 MB, e 7,7 MB dove si usa BC7, come nel telefono emulato. La tabella delle strade aggiunge 1,4 MB in memoria e circa 57 kB da scaricare.
