# Via Piave e via Monte Santo

Tra Corso Mazzini e via Monte Santo, i due lati di via Piave alternano case basse con balconi su mensole, un palazzo con balaustre in pietra e condomìni più alti. Da via Monte Santo si vedono l’imbocco di via Livenza e i negozi all’angolo con via Isonzo.

## Foto del 31 dicembre 2026

| Invio | Scatti di rilievo | Che cosa si vede |
|---|---:|---|
| `C3D-434BA73C` | 15 | Il palazzo con balaustre, gli angoli di via Piave e via Monte Santo, via Livenza e via Isonzo |
| `C3D-78B7D206` | 5 | Le case basse di via Piave, il civico 46 e il primo piano vetrato dell’edificio più alto |

Due scatti del primo invio sono riservati alla verifica. I modelli usano contorni EUBUCCO, gronde e coperture dal confronto con il LiDAR e tinte lette nelle foto al crepuscolo. Profondità dei balconi, materiali all’interno delle vetrine e inquadrature sono stimati. I rilievi della pietra e i profilati metallici dei parapetti sono semplificati. Le foto di dicembre mostrano anche decorazioni e strutture stagionali.

## Le facciate

- **Via Piave, lato sud.** Nel primo scatto si contano quattro campate e tre piani sopra le botteghe. Al piano terra ci sono una porta, una serranda verde e due vetrine. Sopra, la pietra delle balaustre prosegue nelle cornici e nei dentelli sotto la gronda. Nelle case basse verso il Corso i balconi in ferro si alternano alle finestre sopra serrande, archi e portoni.
- **Via Piave, lato nord.** Accanto alla vetrina con l’insegna Piave 46 c’è un portone di legno con lunetta a raggiera. Sopra si vedono due piani di balconi su mensole. Il corpo più alto verso il Corso ha una fila più fitta di aperture al primo piano e balconi affiancati ai piani superiori.
- **Via Monte Santo.** All’incrocio con via Piave i balconi del condominio grigio sporgono in file sovrapposte e il palazzo di fronte ha il basamento a fasce. Nelle foto 11–14 il caffè occupa la prima campata sul lato sud di via Isonzo. Dall’altro lato si vedono le due file di balconi della casa a paraste chiare. Il condominio sul lato ovest di via Monte Santo ha una fascia di finestre basse sopra i negozi e balconi alternati nei piani alti.
- **Lampade.** Le foto mostrano globi ai lati dei portoni e lampade appese sopra via Piave e via Livenza. La luce segue l’ora del gioco. Le lampade e i cavi sono descritti in `src/corso/piave.ts`.

Le campate sono in [Corso sud](../../src/corso/sud.ts), [via Isonzo](via-isonzo.md) e nel [modello dell’incrocio con via Monte Santo](../../src/places/monte-santo-piave.place.ts). Sul fronte lungo 14 m accanto a Piave 46, l’apertura ad arco è larga circa 1,86 m. Le balaustre del fronte di 14 m dall’altro lato sporgono circa 73 cm. Entrambe le misure sono stime.

Le quattro coperture dei nuovi modelli riusano i piani del rilievo. Il confronto sui punti interni ai contorni restituisce uno scarto mediano di +0,03 m. Lo scarto assoluto medio è di 1,01 m.

## Correzioni del 2 gennaio 2027

- I due fronti del condominio all'angolo fra via Isonzo e via Monte Santo erano scambiati: lo scatto 15 di `C3D-434BA73C` guarda a 204°, quindi il nastro di finestre è su via Isonzo.
- Più a nord, su via Monte Santo, c'è un condominio rosa di cinque piani con un sesto sopra la gronda (foto 14 e 17). Prima era un isolato generico.
- La casa ocra all'imbocco di via Livenza ha archi al piano terra sopra uno zoccolo scuro (foto 7). Il primo piano vetrato di via Piave ha colonne tonde e la scritta «SERVICE» (`C3D-78B7D206`, foto 5).

## Prima e dopo nel gioco

| Vista | Prima | Dopo |
|---|---|---|
| Il palazzo con balaustre | ![Il fronte con cinque file di finestre](../volo/piave-balaustre-prima.jpg) | ![Le quattro campate con tre piani e balaustre in pietra](../volo/piave-balaustre-dopo.jpg) |
| Via Piave 46 | ![Il piano terra con finestre generiche](../volo/piave-portone-prima.jpg) | ![Le vetrine e il portone a lunetta](../volo/piave-portone-dopo.jpg) |
| L’incrocio con via Monte Santo | ![I volumi prima del rilievo fotografico](../volo/piave-monte-prima.jpg) | ![Le file di balconi e i fronti dei negozi](../volo/piave-monte-dopo.jpg) |
| Via Isonzo | ![L’angolo prima del rilievo](../volo/piave-europa-prima.jpg) | ![Il caffè e i balconi all’angolo](../volo/piave-europa-dopo.jpg) |

Le viste sono alle 9 del 22 aprile. La prima vista usa un campo verticale di 64°. Le pose `(x, y, z, azimut, inclinazione)` sono `(-386.2, 235.1, -624.07, 207, 18.3)`, `(-368.1, 234.2, -621.8, 313, 10)`, `(-408.2, 234.6, -611.1, 260, 14)` e `(-441, 234.9, -667.7, 92, 11)`.
