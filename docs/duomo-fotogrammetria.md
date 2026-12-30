# Verifica fotogrammetrica del portale del Duomo

Prova del 27 dicembre 2026 su fotografie pubbliche della facciata e del portale maggiore.

## Tentativo di localizzazione

COLMAP 4.2.1 ha estratto i punti SIFT su immagini ridotte a un massimo di 2.400 pixel per lato, con un modello di camera SIMPLE_RADIAL per foto. La ricostruzione sparsa usa sei fotografie e 2.290 punti, con errore medio di riproiezione di 0,66 px. Una seconda prova con cinque immagini ha restituito corrispondenze insufficienti per inizializzare il modello.

La foto ravvicinata `Duomo_di_Cosenza_03.jpg`, tenuta fuori dalla ricostruzione, ha dato 334 corrispondenze uniche tra pixel e punti 3D. La stima della posa usa 250 corrispondenze. Le 84 rimanenti misurano l’errore dopo aver fissato la posa.

| Stima | Inlier in posa | Focale | Verifica indipendente |
|---|---:|---:|---:|
| Focale iniziale fissata | 93/250 | 2048 px | Mediana 14,83 px, p90 53,54 px, 26/84 entro 5 px |
| Focale stimata | 149/250 | 1473 px | Mediana 3,50 px, p90 9,25 px, 53/84 entro 5 px, 76/84 entro 10 px |

La focale stimata migliora la localizzazione della foto. La nuvola sparsa valida la coerenza di alcuni punti, ma la copertura del portale e la scala metrica restano da verificare. Per ottenere una superficie da alleggerire e confrontare con una foto esclusa servono le riprese ravvicinate e sovrapposte previste nella raccolta sul posto. [Riprese per la fotogrammetria](https://github.com/CarloLucibello/Cosenza3d/issues/14)

## Fonti e limiti

Le viste di Superchilum, M&A e Benjamin Smith sono catalogate con licenza CC BY-SA 4.0, inclusa la foto di verifica di Superchilum. Lo scatto della facciata del 15 febbraio 2023 è di Sailko, con la stessa licenza. La sesta vista di riferimento è la copia locale della fotografia della facciata dal basso. [Catalogo del Duomo](riferimenti/indice.md#duomo_facciata) · [Foto di Sailko](https://commons.wikimedia.org/wiki/File:Cosenza,_duomo,_esterno,_facciata_del_xiii_secolo,_01.jpg) · [Facciata dal basso](https://commons.wikimedia.org/wiki/File:Facciata_del_Duomo_di_Cosenza.JPG)

La prova successiva confronta COLMAP, VGGT, Depth Anything 3 e Pi3-X su tre gruppi di foto e usa lo stesso scatto riservato. [Misure multivista e ripetizione](prove-posa/README.md#pose-multivista-sul-duomo)
