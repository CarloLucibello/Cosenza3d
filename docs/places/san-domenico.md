# Complesso di San Domenico

Modulo `san-domenico`: chiesa, cupola, campanile, blocco absidale, chiostro e palazzo a nord-ovest. Ingresso `src/places/san-domenico.place.ts`, modello in `src/places/san-domenico/model.ts`, facciata, portico e rosone in `facciata.ts`.

## Fonti

- Ortofoto PCN 2012 e sagome EUBUCCO/OSM: posizioni in pianta. Terreno di gioco: quote.
- [Voce Wikipedia](https://it.wikipedia.org/wiki/Chiesa_di_San_Domenico_(Cosenza)) (CC BY-SA 4.0): cupola a tamburo ottagonale con occhi e lanterna, facciata gotica con rosone a 16 colonnine.
- [Scheda FAI](https://fondoambiente.it/luoghi/complesso-di-san-domenico): facciata e convento.
- Foto da Wikimedia Commons, usate solo come riferimento (copie in `.cache`):

| File | Autore | Licenza |
| --- | --- | --- |
| [Chiesa di San Domenico (Cosenza) 75](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Domenico_(Cosenza)_75.jpg), [76](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Domenico_(Cosenza)_76.jpg), [77](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Domenico_(Cosenza)_77.jpg), [78](https://commons.wikimedia.org/wiki/File:Chiesa_di_San_Domenico_(Cosenza)_78.jpg), [Cosenza San Domenico 76](https://commons.wikimedia.org/wiki/File:Cosenza_San_Domenico_76.jpg) | Superchilum | CC BY-SA 4.0 |
| [Convento di San Domenico](https://commons.wikimedia.org/wiki/File:Cosenza_-_Convento_di_San_Domenico.jpg), [portale](https://commons.wikimedia.org/wiki/File:Cosenza_-_Chiesa_di_San_Domenico_-_06.jpg), [rosone](https://commons.wikimedia.org/wiki/File:Cosenza_-_Chiesa_di_San_Domenico_-_07.jpg) | Benjamin Smith | CC BY-SA 4.0 |
| [facciata](https://commons.wikimedia.org/wiki/File:Cosenza,_san_domenico,_esterno,_facciata_01.jpg), [cappella rinascimentale](https://commons.wikimedia.org/wiki/File:Cosenza,_san_domenico,_esterno,_facciata,_cappella_rinascimentale.jpg), [chiostro](https://commons.wikimedia.org/wiki/File:Cosenza,_san_domenico,_chiostro_02.jpg) | Sailko | CC BY-SA 4.0 |
| [San Domenico dal fiume](https://commons.wikimedia.org/wiki/File:Cosenza_San_Domenico_dal_fiume.jpg) | M&A | CC BY-SA 4.0 |
| [veduta del 2023](https://commons.wikimedia.org/wiki/File:Cosenza_-_Chiesa_di_San_Domenico_-_2023-09-08_23-38-59_001.JPG) | Aniello Bizzoco | CC BY-SA 4.0 |
| [San Domenico - panoramio (2)](https://commons.wikimedia.org/wiki/File:San_Domenico_-_panoramio_(2).jpg) | Salvatore Migliari | CC BY 3.0 |

## Misure

Non ho trovato misure documentate.

- Misurate sull'ortofoto (±1–2 m): asse della chiesa (azimut 75°), navata larga circa 13 m, centro della cupola circa (−57, −313), ali del chiostro di 11–13 m.
- **Facciata, dal LiDAR a 1 m.** Il muro alto sta 3,7 m dietro il filo della sagoma, non sul filo: davanti ci sono il portico, con il colmo a 238,5 m, e le due cappelle laterali, coperte fra 235,6 e 237 m. Colmo della navata a 250,5 m, gronda a 247,8 m. Prima il muro alto era sul filo, il colmo 0,9 m più su e la gronda 1 m più giù.
- **Facciata, stimate** sulla foto di M&A del 1º maggio 2022 con la focale dichiarata (27 mm equivalenti) e il LiDAR. La camera ricavata mette il colmo 0,9 m più in alto del LiDAR, cioè ingrandisce tutto del 4,5%: le misure qui sono ridotte di altrettanto, con un errore residuo di circa 0,15 m: bocca del portico larga 4,5 m con imposta a 4,6 m e vertice a 7,45 m, cappelle fino a 5,45 m, rosone di 6,2 m di diametro con il centro a 11,7 m. Il portale interno, dalla foto di Smith con la focale dichiarata, ha una luce di 3 × 6,4 m e una ghiera esterna di 5,3 m: il portico è quindi più largo della sua bocca.
- Profondità di rosone, rulli e battenti stimate. Sul computer rosone, portale interno e battenti sono le due foto di Smith dell'8 marzo 2026 stese sul rilievo. I piedi dei piedritti, coperti dai cavalletti nella foto, ripetono i conci due metri più in alto.
- Stimate dalle foto (±2–3 m), sopra il suolo della facciata: gronda della navata 14 m, colmo 17,3 m tamburo ottagonale largo 10,8 m, croce della cupola circa 35,5 m, cuspide del campanile circa 24 m.
- Dal LiDAR: gronde del convento (13,2 m sul cortile) e del palazzo (10,8 m). Nel chiostro il LiDAR vede le chiome degli alberi, 4 m più in alto del suolo del modello: non sono scarti da correggere.

## Sagome

`replace` contiene `25dc88463fea4fdc-1`, `-2`, `-3` e `-4`. La `-4` (10 m stimati) è la base del campanile: la posizione concorda fra ortofoto e foto da sud, est e nord. La macchia scura vicino a (−52, −321) non è la torre. La `-0` resta al generatore.

La parte sud della `-3` è occupata dal corpo in pietra con frontone e dalle cappelle basse; il resto rimane scoperto (115 m², cortile e passaggi).

## Il convento su piazza Campanella

Il fronte verso la piazza è di intonaco ocra, con cornici di pietra chiara, archi di mattoni sopra le finestre, cantonale in pietra a vista, portone ad arco e un arco grande murato attorno a una finestra (`C3D-51F2A76B`, foto 6 e 7). Davanti ci sono un passaggio lastricato e un'aiuola rialzata con un lampione. Il passo delle finestre è stimato.

## Limiti

- Niente alberi (nelle foto cipressi e cedri coprono buona parte del lato fiume) né muro d'argine.
- Il numero e la posizione delle finestre del convento, del palazzo e dei prospetti nascosti sono convenzionali.
- Il palazzo a nord-ovest è semplificato; le falde seguono rettangoli interni alla sagoma, con il resto coperto in piano.
- Dal telefono rosone e battenti restano semplici. Le macchie d'intonaco grigio sulla facciata sono indicative. Mancano panche, dissuasori, targhe e il selciato di ciottoli davanti al portico. Le arcate del chiostro sono dipinte come aperture scure.
- Provato nel gioco (build di produzione, Chrome su MacBook Pro M1): modulo caricato, edifici sostituiti, test di volo e di tocco emulato superati. Nessuna prova su telefono.
- Sovrapposizione di circa 10 m² con la `-0` (ingombri di collisione e coperture delle cappelle).

## Anteprime

In `san-domenico/`: `obliqua.jpg`, `alto.jpg`, `confronto-ponte.jpg` (come `city.jpg`), `confronto-sponda.jpg` (da (10, −215)), `confronto-est.jpg` (come la foto 75).
