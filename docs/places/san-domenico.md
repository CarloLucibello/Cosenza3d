# Complesso di San Domenico

Modulo `san-domenico`: chiesa, cupola, campanile, blocco absidale, chiostro e palazzo a nord-ovest. Ingresso `src/places/san-domenico.place.ts`, modello in `src/places/san-domenico/model.ts`.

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
- Nel modello la luce del portale misura 3,1 m e il rosone ha un diametro di circa 6 m. Entrambe le dimensioni sono stimate dalle foto.
- Stimate dalle foto (±2–3 m), sopra il suolo della facciata: gronda della navata 14 m, colmo 17,3 m (il LiDAR dà gronda 16,6 m e colmo 21,1 m, usati nel modello), tamburo ottagonale largo 10,8 m, croce della cupola circa 35,5 m, cuspide del campanile circa 24 m, facciata alta circa 18 m, rosone di 6,5 m.
- Dal LiDAR: gronde del convento (13,2 m sul cortile) e del palazzo (10,8 m). Nel chiostro il LiDAR vede le chiome degli alberi, 4 m più in alto del suolo del modello: non sono scarti da correggere.

## Sagome

`replace` contiene `25dc88463fea4fdc-1`, `-2`, `-3` e `-4`. La `-4` (10 m stimati) è la base del campanile: la posizione concorda fra ortofoto e foto da sud, est e nord. La macchia scura vicino a (−52, −321) non è la torre. La `-0` resta al generatore.

La parte sud della `-3` è occupata dal corpo in pietra con frontone e dalle cappelle basse; il resto rimane scoperto (115 m², cortile e passaggi).

## Limiti

- Niente alberi (nelle foto cipressi e cedri coprono buona parte del lato fiume) né muro d'argine.
- Il numero e la posizione delle finestre del convento, del palazzo e dei prospetti nascosti sono convenzionali.
- Il palazzo a nord-ovest è semplificato; le falde seguono rettangoli interni alla sagoma, con il resto coperto in piano.
- Nella vista di Benjamin Smith dell’8 marzo 2026 si leggono tre fasce per anta, ognuna con due pannelli verticali e un traverso. La posa `domenico-ante` mostra la ripartizione nel gioco. Intagli e colonnine del rosone sono semplificati. Le arcate del chiostro sono dipinte come aperture scure.
- Provato nel gioco (build di produzione, Chrome su MacBook Pro M1): modulo caricato, edifici sostituiti, test di volo e di tocco emulato superati. Nessuna prova su telefono.
- Sovrapposizione di circa 10 m² con la `-0` (ingombri di collisione e coperture delle cappelle).

## Anteprime

In `san-domenico/`: `obliqua.jpg`, `alto.jpg`, `confronto-ponte.jpg` (come `city.jpg`), `confronto-sponda.jpg` (da (10, −215)), `confronto-est.jpg` (come la foto 75).
