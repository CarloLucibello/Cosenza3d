# Nomi delle vie da verificare

File generato da `uv run --script scripts/stradario.py`: non modificarlo a mano.

I nomi delle vie vengono da OpenStreetMap. Altri 100, di strade che lì non hanno nome o non sono disegnate, vengono dallo stradario ufficiale ANNCSU del 1° dicembre 2026. In tutto 629 nomi si ritrovano nello stradario, 2 non hanno civici vicini con cui confrontarli e 80 non coincidono. Qui trovi questi ultimi. Anche lo stradario contiene errori, quindi decide la **targa sul posto**.

Dopo aver letto una targa, aggiungi una riga a `scripts/vie_correzioni.json`, anche quando il nome attuale è giusto:

```json
"Nome in OpenStreetMap": {"nome": "Nome sulla targa", "motivo": "targa"}
```

Poi esegui `uv run --script scripts/vie.py` e di nuovo `scripts/stradario.py`: la via esce dall’elenco.

**Civici** conta i numeri civici ufficiali con quel nome accanto alla via: più sono, più il dubbio è fondato. In fondo ci sono i 136 nomi ufficiali che non hanno ancora una via nel gioco.

Quando invece la targa conferma uno dei [nomi senza una via](#nomi-senza-una-via), aggiungi il suo tracciato a `scripts/vie_aggiunte.json`: gli ID delle strade senza nome in OpenStreetMap o i punti disegnati sull’ortofoto, in metri locali.

Fonti: © OpenStreetMap contributors, ODbL 1.0. Stradario e indirizzario [ANNCSU](https://www.anncsu.gov.it/), Agenzia delle Entrate e Istat, CC BY 4.0.

## Nome diverso

I civici lungo la via portano un altro nome. Può anche essere una traversa senza civici propri.

| Nome nel gioco | Stradario | Civici | Dove |
|---|---|---:|---|
| Corso d'Italia | CORSO LUIGI FERA | 155 | [mappa](https://www.openstreetmap.org/?mlat=39.30667&mlon=16.25237#map=19/39.30667/16.25237) |
| Via Giovanni Sisca | VIA GIUSEPPE SISCA | 36 | [mappa](https://www.openstreetmap.org/?mlat=39.31657&mlon=16.25152#map=19/39.31657/16.25152) |
| Via Antonio Siniscalchi | LUNGOCRATI DANTE ALIGHIERI | 29 | [mappa](https://www.openstreetmap.org/?mlat=39.28841&mlon=16.26300#map=19/39.28841/16.26300) |
| Via Rosario | VIA DELL'ACCOGLIENZA | 28 | [mappa](https://www.openstreetmap.org/?mlat=39.29239&mlon=16.23108#map=19/39.29239/16.23108) |
| Via Lazio | VIA EUGENIO MARTORELLI | 25 | [mappa](https://www.openstreetmap.org/?mlat=39.31375&mlon=16.24799#map=19/39.31375/16.24799) |
| Via Girolamo Marafioti | LARGO BENIAMINO ANDREATTA | 24 | [mappa](https://www.openstreetmap.org/?mlat=39.31231&mlon=16.25536#map=19/39.31231/16.25536) |
| Via Gaspare Conforti | VIA ISONZO | 23 | [mappa](https://www.openstreetmap.org/?mlat=39.29612&mlon=16.25550#map=19/39.29612/16.25550) |
| Via Luigi Pellegrini | VIA FRANCESCO CAMPOSANO | 22 | [mappa](https://www.openstreetmap.org/?mlat=39.30208&mlon=16.24699#map=19/39.30208/16.24699) |
| Largo Emilio Rizzuti | VICO TERZO DI VIA RIVOCATI | 16 | [mappa](https://www.openstreetmap.org/?mlat=39.29221&mlon=16.25545#map=19/39.29221/16.25545) |
| Via Antonio Urso | PIAZZA ZALEUCO DI LOCRI | 14 | [mappa](https://www.openstreetmap.org/?mlat=39.30614&mlon=16.22955#map=19/39.30614/16.22955) |
| Viale Busento | VIALE CRATI | 14 | [mappa](https://www.openstreetmap.org/?mlat=39.31870&mlon=16.25717#map=19/39.31870/16.25717) |
| Lungo Crati Palermo | VIA ALARICO | 11 | [mappa](https://www.openstreetmap.org/?mlat=39.29405&mlon=16.25857#map=19/39.29405/16.25857) |
| Lungo Busento Tripoli | LUNGOBUSENTO AUGUST VON PLATEN | 10 | [mappa](https://www.openstreetmap.org/?mlat=39.29078&mlon=16.25364#map=19/39.29078/16.25364) |
| Piazza dell'Unità d'Italia | VIA FRATELLI BANDIERA | 10 | [mappa](https://www.openstreetmap.org/?mlat=39.33436&mlon=16.24053#map=19/39.33436/16.24053) |
| Via Fedele Palermo | VIA BARI | 10 | [mappa](https://www.openstreetmap.org/?mlat=39.29761&mlon=16.25788#map=19/39.29761/16.25788) |
| Via Marco Aurelio Severino | PIAZZA EUGENIO CENISIO | 8 | [mappa](https://www.openstreetmap.org/?mlat=39.29287&mlon=16.25670#map=19/39.29287/16.25670) |
| Via Gabriele D'Ambrosio | VIA ALBERTO SERRA | 7 | [mappa](https://www.openstreetmap.org/?mlat=39.30610&mlon=16.25130#map=19/39.30610/16.25130) |
| Piazza Luigi Cribari | PIAZZA SPIRITO SANTO | 6 | [mappa](https://www.openstreetmap.org/?mlat=39.28785&mlon=16.26337#map=19/39.28785/16.26337) |
| Via Umbria | VIA ROBERTO FAGIANI | 6 | [mappa](https://www.openstreetmap.org/?mlat=39.31046&mlon=16.24879#map=19/39.31046/16.24879) |
| Piazzetta del Pesce | VIA SAN TOMMASO | 5 | [mappa](https://www.openstreetmap.org/?mlat=39.29028&mlon=16.25926#map=19/39.29028/16.25926) |
| Piazzetta Antonio Mirabelli | VIA BARI | 4 | [mappa](https://www.openstreetmap.org/?mlat=39.32314&mlon=16.24137#map=19/39.32314/16.24137) |
| Largo Francesco Vetere | VIA FRANCESCO ACRI | 3 | [mappa](https://www.openstreetmap.org/?mlat=39.29858&mlon=16.24925#map=19/39.29858/16.24925) |
| Via Campania | VIA ANTONIO MESSINA | 3 | [mappa](https://www.openstreetmap.org/?mlat=39.31069&mlon=16.24838#map=19/39.31069/16.24838) |
| Via Somalia | VIA LUIGI GINO PICCIOTTO | 3 | [mappa](https://www.openstreetmap.org/?mlat=39.29134&mlon=16.25158#map=19/39.29134/16.25158) |
| Via Toscana | VIA SERGIO STRAZZULLI | 3 | [mappa](https://www.openstreetmap.org/?mlat=39.31082&mlon=16.24883#map=19/39.31082/16.24883) |

## Grafia diversa

La via è la stessa, il nome è scritto in due modi.

| Nome nel gioco | Stradario | Civici | Dove |
|---|---|---:|---|
| Via Giovan Battista Martini | VIA GIOVANNI BATTISTA MARTINI | 47 | [mappa](https://www.openstreetmap.org/?mlat=39.30790&mlon=16.25798#map=19/39.30790/16.25798) |
| Via Gregorio La Manna | VIA GREGORIO LAMANNA | 45 | [mappa](https://www.openstreetmap.org/?mlat=39.31186&mlon=16.25816#map=19/39.31186/16.25816) |
| Via Edoardo e Mario Cristofaro | VIA EDUARDO E MARIO CRISTOFARO | 37 | [mappa](https://www.openstreetmap.org/?mlat=39.31065&mlon=16.24996#map=19/39.31065/16.24996) |
| Via Giovanbattista D'Amico | VIA GIOVAMBATTISTA D'AMICO | 37 | [mappa](https://www.openstreetmap.org/?mlat=39.31030&mlon=16.25847#map=19/39.31030/16.25847) |
| Via Guglielmo e Annamaria Nucci | VIA GUGLIELMO E ANNA MARIA NUCCI | 37 | [mappa](https://www.openstreetmap.org/?mlat=39.30287&mlon=16.25082#map=19/39.30287/16.25082) |
| Via Giovambattista Lupia | VIA GIOVANBATTISTA LUPIA | 34 | [mappa](https://www.openstreetmap.org/?mlat=39.30703&mlon=16.25870#map=19/39.30703/16.25870) |
| Piazza San Pio da Pietrelcina | PIAZZA SAN PIO DA PIETRALCINA | 18 | [mappa](https://www.openstreetmap.org/?mlat=39.30838&mlon=16.25931#map=19/39.30838/16.25931) |
| Via Alberico Talarico | VIA ALBERIGO TALARICO | 17 | [mappa](https://www.openstreetmap.org/?mlat=39.29645&mlon=16.24823#map=19/39.29645/16.24823) |
| Via Antonio Catera | VIA ANTONINO CATERA | 12 | [mappa](https://www.openstreetmap.org/?mlat=39.31569&mlon=16.25061#map=19/39.31569/16.25061) |
| Via Carmelo Bruno | VIA CARMELO BRUNI | 11 | [mappa](https://www.openstreetmap.org/?mlat=39.30413&mlon=16.24826#map=19/39.30413/16.24826) |
| Via Giovanni Pezzulli | VIA GIOVANNI PEZZULLO | 9 | [mappa](https://www.openstreetmap.org/?mlat=39.28721&mlon=16.26259#map=19/39.28721/16.26259) |
| Via Duca Giuseppe Spirito | VIA GIUSEPPE SPIRITI | 6 | [mappa](https://www.openstreetmap.org/?mlat=39.30735&mlon=16.24635#map=19/39.30735/16.24635) |
| Piazzetta Keith Haring | PIAZZETTA KEIT HARING | 4 | [mappa](https://www.openstreetmap.org/?mlat=39.31514&mlon=16.25557#map=19/39.31514/16.25557) |

## Tipo diverso

Cambia solo la prima parola: via, viale, traversa, largo.

| Nome nel gioco | Stradario | Civici | Dove |
|---|---|---:|---|
| Via delle Medaglie d'Oro | VIALE DELLE MEDAGLIE D'ORO | 135 | [mappa](https://www.openstreetmap.org/?mlat=39.30481&mlon=16.25338#map=19/39.30481/16.25338) |
| Piazza Santa Lucia | VICOLETTO DI VIA SANTA LUCIA | 43 | [mappa](https://www.openstreetmap.org/?mlat=39.29041&mlon=16.25839#map=19/39.29041/16.25839) |
| Via Giuseppe Peppino Impastato | PIAZZA GIUSEPPE PEPPINO IMPASTATO | 35 | [mappa](https://www.openstreetmap.org/?mlat=39.31784&mlon=16.25368#map=19/39.31784/16.25368) |
| Via Giuseppe Garibaldi | CORSO GIUSEPPE GARIBALDI | 34 | [mappa](https://www.openstreetmap.org/?mlat=39.29025&mlon=16.25484#map=19/39.29025/16.25484) |
| Salita Liceo | VIA DEL LICEO | 32 | [mappa](https://www.openstreetmap.org/?mlat=39.28753&mlon=16.26068#map=19/39.28753/16.26068) |
| Traversa Luigi Pellegrini | VIA LUIGI PELLEGRINI | 29 | [mappa](https://www.openstreetmap.org/?mlat=39.31732&mlon=16.25349#map=19/39.31732/16.25349) |
| Vico Tommaso Cornelio | VIA TOMMASO CORNELIO | 28 | [mappa](https://www.openstreetmap.org/?mlat=39.28747&mlon=16.26266#map=19/39.28747/16.26266) |
| Via Francesco Gioia | TRAVERSA FRANCESCO GIOIA | 26 | [mappa](https://www.openstreetmap.org/?mlat=39.30308&mlon=16.25109#map=19/39.30308/16.25109) |
| Traversa Milone | VIA MILONE | 24 | [mappa](https://www.openstreetmap.org/?mlat=39.30844&mlon=16.23270#map=19/39.30844/16.23270) |
| Via Venerabile Madre Elena Aiello | TRAVERSA VENERABILE MADRE ELENA AIELLO | 23 | [mappa](https://www.openstreetmap.org/?mlat=39.31289&mlon=16.24537#map=19/39.31289/16.24537) |
| Elettra Assunta Battaglia | PIAZZA ELETTRA ASSUNTA BATTAGLIA | 22 | [mappa](https://www.openstreetmap.org/?mlat=39.30820&mlon=16.25782#map=19/39.30820/16.25782) |
| Via Nicola Zupo | TRAVERSA NICOLA ZUPO | 22 | [mappa](https://www.openstreetmap.org/?mlat=39.30774&mlon=16.25625#map=19/39.30774/16.25625) |
| Piazza San Tommaso | VIA SAN TOMMASO | 21 | [mappa](https://www.openstreetmap.org/?mlat=39.28993&mlon=16.25944#map=19/39.28993/16.25944) |
| Via Vincenzo Di Benedetto | LARGO VINCENZO DI BENEDETTO | 17 | [mappa](https://www.openstreetmap.org/?mlat=39.31469&mlon=16.24713#map=19/39.31469/16.24713) |
| Via Nicola Vaccaro | VICOLO NICOLA VACCARO | 15 | [mappa](https://www.openstreetmap.org/?mlat=39.31003&mlon=16.24830#map=19/39.31003/16.24830) |
| Traversa Temesa | VIA TEMESA | 11 | [mappa](https://www.openstreetmap.org/?mlat=39.30687&mlon=16.22989#map=19/39.30687/16.22989) |
| Traversa Pitagora di Crotone | VIA PITAGORA DI CROTONE | 9 | [mappa](https://www.openstreetmap.org/?mlat=39.30849&mlon=16.23288#map=19/39.30849/16.23288) |
| Via Vallone di Rovito | CONTRADA VALLONE DI ROVITO | 9 | [mappa](https://www.openstreetmap.org/?mlat=39.29001&mlon=16.26958#map=19/39.29001/16.26958) |
| Via Poseidonia | VICOLO POSEIDONIA PAESTUM | 7 | [mappa](https://www.openstreetmap.org/?mlat=39.30964&mlon=16.23555#map=19/39.30964/16.23555) |
| Piazza S. Giovanni Gerosolimitano | VICO SAN GIOVANNI GEROSOLIMITANO | 5 | [mappa](https://www.openstreetmap.org/?mlat=39.29127&mlon=16.25884#map=19/39.29127/16.25884) |
| Via Cesare Firrao | TRAVERSA CESARE FIRRAO | 5 | [mappa](https://www.openstreetmap.org/?mlat=39.30824&mlon=16.25542#map=19/39.30824/16.25542) |
| Via Oreste Dito | TRAVERSA ORESTE DITO | 3 | [mappa](https://www.openstreetmap.org/?mlat=39.31467&mlon=16.25541#map=19/39.31467/16.25541) |
| Via Don Luigi Ruffolo | TRAVERSA DON LUIGI RUFFOLO | 2 | [mappa](https://www.openstreetmap.org/?mlat=39.30382&mlon=16.24564#map=19/39.30382/16.24564) |
| Via Luigi Filosa | TRAVERSA LUIGI FILOSA | 2 | [mappa](https://www.openstreetmap.org/?mlat=39.31457&mlon=16.25450#map=19/39.31457/16.25450) |
| Via Mario Borretti | TRAVERSA MARIO BORRETTI | 2 | [mappa](https://www.openstreetmap.org/?mlat=39.31370&mlon=16.25579#map=19/39.31370/16.25579) |
| Via Riccardo de Luca | TRAVERSA RICCARDO DE LUCA | 1 | [mappa](https://www.openstreetmap.org/?mlat=39.31397&mlon=16.25527#map=19/39.31397/16.25527) |

## Assente nello stradario

Il Comune non registra questo nome e accanto ci sono pochi civici.

| Nome nel gioco | Stradario | Civici | Dove |
|---|---|---:|---|
| Gradoni Bruno da Longobucco | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.28760&mlon=16.26157#map=19/39.28760/16.26157) |
| Gradoni Don Aldo del Giudice | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.28508&mlon=16.25907#map=19/39.28508/16.25907) |
| Largo Antonio Di Luro | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.32275&mlon=16.25378#map=19/39.32275/16.25378) |
| Largo Maria Pizzuti Cozza | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.28773&mlon=16.26385#map=19/39.28773/16.26385) |
| Piazza Demetrio Crea | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.31238&mlon=16.24961#map=19/39.31238/16.24961) |
| Piazza Flavio Magno Aurelio Cassiodoro | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.30703&mlon=16.22887#map=19/39.30703/16.22887) |
| Piazza Francescomaria Amendola | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.30489&mlon=16.25277#map=19/39.30489/16.25277) |
| Piazza Suor Maria Teresa De Vincenti | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.33198&mlon=16.24509#map=19/39.33198/16.24509) |
| Traversa Don Francesco Mottola | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.30587&mlon=16.24116#map=19/39.30587/16.24116) |
| Via Antonio Spadafora | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.28557&mlon=16.26272#map=19/39.28557/16.26272) |
| Via Giuseppe Bilotti | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.34731&mlon=16.23596#map=19/39.34731/16.23596) |
| Via Piemonte | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.34349&mlon=16.23316#map=19/39.34349/16.23316) |
| Via Rodi | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.29085&mlon=16.25290#map=19/39.29085/16.25290) |
| Via Saverio Cavalcanti | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.31089&mlon=16.25059#map=19/39.31089/16.25059) |
| Via Vincenzo Vocaturo | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.30458&mlon=16.24542#map=19/39.30458/16.24542) |
| Vicolo Giuseppe Ciacco | — | — | [mappa](https://www.openstreetmap.org/?mlat=39.28800&mlon=16.26075#map=19/39.28800/16.26075) |

## Nomi senza una via

Nomi ufficiali con civici nell’area esplorabile, ma senza una via corrispondente nel gioco. Molti sono il nome vecchio o il secondo nome di una via già presente: accanto alla **via più vicina** c’è quanti dei civici le stanno vicino. Per gli altri i civici sono troppo pochi, sparsi fra più vicoli o tutti nello stesso **punto**, e non dicono dove passa la strada. Sono escluse le contrade e le strade statali, provinciali e comunali.

| Stradario | Civici | Punti | Via più vicina | Dove |
|---|---:|---:|---|---|
| VIA ERNESTO D'IPPOLITO | 91 | 86 | Via Luigi Miceli, 76 su 91 | [mappa](https://www.openstreetmap.org/?mlat=39.30086&mlon=16.25156#map=19/39.30086/16.25156) |
| VIA ENRICO SALFI | 69 | 31 | Via Saverio Albo, 69 su 69 | [mappa](https://www.openstreetmap.org/?mlat=39.30877&mlon=16.24317#map=19/39.30877/16.24317) |
| VIA GIUSEPPE SISCA | 44 | 44 | Via Giovanni Sisca, 36 su 44 | [mappa](https://www.openstreetmap.org/?mlat=39.31670&mlon=16.25156#map=19/39.31670/16.25156) |
| VIA DONATO MORELLI | 42 | 4 | Strada Provinciale 241 ex SS19 delle Calabrie, 42 su 42 | [mappa](https://www.openstreetmap.org/?mlat=39.28508&mlon=16.25664#map=19/39.28508/16.25664) |
| VIA ALFONSO SALFI | 39 | 34 | Via Paparelle, 39 su 39 | [mappa](https://www.openstreetmap.org/?mlat=39.29215&mlon=16.26113#map=19/39.29215/16.26113) |
| VIA MARIO CIACCIO | 30 | 30 | Via Idria, 29 su 30 | [mappa](https://www.openstreetmap.org/?mlat=39.29603&mlon=16.25415#map=19/39.29603/16.25415) |
| VIA VINCENZO RENZELLI | 30 | 30 | Via Molinella, 23 su 30 | [mappa](https://www.openstreetmap.org/?mlat=39.30083&mlon=16.25504#map=19/39.30083/16.25504) |
| VIA DEI NORMANNI | 27 | 5 | Via del Castello, 26 su 27 | [mappa](https://www.openstreetmap.org/?mlat=39.28545&mlon=16.25760#map=19/39.28545/16.25760) |
| CORSO RUTILIO BENINCASA | 25 | 12 | Via Cafarone, 15 su 25 | [mappa](https://www.openstreetmap.org/?mlat=39.28810&mlon=16.26235#map=19/39.28810/16.26235) |
| LARGO PASQUALE DE STEFANO | 23 | 3 | Via Lucania, 23 su 23 | [mappa](https://www.openstreetmap.org/?mlat=39.31184&mlon=16.24759#map=19/39.31184/16.24759) |
| VICO SECONDO DI VIA SANTA LUCIA | 22 | 18 | Piazza Santa Lucia, 7 su 22 | [mappa](https://www.openstreetmap.org/?mlat=39.29070&mlon=16.25829#map=19/39.29070/16.25829) |
| VICO TERZO DI VIA RIVOCATI | 21 | 18 | Largo Emilio Rizzuti, 16 su 21 | [mappa](https://www.openstreetmap.org/?mlat=39.29219&mlon=16.25584#map=19/39.29219/16.25584) |
| VIA ALARICO | 20 | 20 | Strada Statale 278 di Potame, 20 su 20 | [mappa](https://www.openstreetmap.org/?mlat=39.28806&mlon=16.23639#map=19/39.28806/16.23639) |
| VICO DI VIA ABATE FRANCESCO SAVERIO SALFI | 20 | 20 | Via Abate Francesco Saverio Salfi, 11 su 20 | [mappa](https://www.openstreetmap.org/?mlat=39.28992&mlon=16.25911#map=19/39.28992/16.25911) |
| VICO DI VIA GAETA | 20 | 20 | Via Gaeta, 14 su 20 | [mappa](https://www.openstreetmap.org/?mlat=39.29096&mlon=16.25942#map=19/39.29096/16.25942) |
| VICOLO GIUSEPPE RUGGIERO FUCILLA | 20 | 19 | Via Giuseppe Marini Serra, 20 su 20 | [mappa](https://www.openstreetmap.org/?mlat=39.29022&mlon=16.26139#map=19/39.29022/16.26139) |
| PIAZZA FRATELLI EMILIO E ATTILIO BANDIERA | 19 | 16 | Via dei Martiri, 14 su 19 | [mappa](https://www.openstreetmap.org/?mlat=39.28935&mlon=16.26356#map=19/39.28935/16.26356) |
| VIA VITTORIO FRANCESCO SERRA | 19 | 18 | Via Nicola Serra, 14 su 19 | [mappa](https://www.openstreetmap.org/?mlat=39.30628&mlon=16.25078#map=19/39.30628/16.25078) |
| VICO TERZO DI VIA SAN TOMMASO | 18 | 12 | Piazza Santa Lucia, 9 su 18 | [mappa](https://www.openstreetmap.org/?mlat=39.29055&mlon=16.25849#map=19/39.29055/16.25849) |
| LARGO LISA EDWIGE BILOTTI | 17 | 6 | Corso Giuseppe Mazzini, 17 su 17 | [mappa](https://www.openstreetmap.org/?mlat=39.29874&mlon=16.25366#map=19/39.29874/16.25366) |
| VIA BARI | 17 | 12 | Via Fedele Palermo, 10 su 17 | [mappa](https://www.openstreetmap.org/?mlat=39.29781&mlon=16.25816#map=19/39.29781/16.25816) |
| VIA NEGHELLI | 17 | 13 | Via Ettore Loizzo, 17 su 17 | [mappa](https://www.openstreetmap.org/?mlat=39.30009&mlon=16.25500#map=19/39.30009/16.25500) |
| VIA SOLUZZO CAVALCANTI | 17 | 17 | Via Gian Vincenzo Gravina, 9 su 17 | [mappa](https://www.openstreetmap.org/?mlat=39.29284&mlon=16.26531#map=19/39.29284/16.26531) |
| VICO PRIMO DI VIA GIOSTRA VECCHIA | 17 | 12 | Via Giostra Vecchia, 9 su 17 | [mappa](https://www.openstreetmap.org/?mlat=39.28853&mlon=16.25899#map=19/39.28853/16.25899) |
| VICOLO FERDINANDO BARTOLOMEO | 17 | 9 | Via Giosuè Carducci, 11 su 17 | [mappa](https://www.openstreetmap.org/?mlat=39.28673&mlon=16.26397#map=19/39.28673/16.26397) |
| TRAVERSA EUGENIO GINUZZU DIONESALVI | 16 | 16 | Vicolo Enrico Abbati, 15 su 16 | [mappa](https://www.openstreetmap.org/?mlat=39.28833&mlon=16.26007#map=19/39.28833/16.26007) |
| VICO SERTORIO CLAUSI | 16 | 10 | Corso Bernardino Telesio, 4 su 16 | [mappa](https://www.openstreetmap.org/?mlat=39.28958&mlon=16.25986#map=19/39.28958/16.25986) |
| VIA ABATE GIOACCHINO | 15 | 12 | Via Antonio Siniscalchi, 15 su 15 | [mappa](https://www.openstreetmap.org/?mlat=39.28854&mlon=16.26290#map=19/39.28854/16.26290) |
| VIA FRANCESCO CAPODEROSE | 15 | 12 | Via Arturo Scola, 15 su 15 | [mappa](https://www.openstreetmap.org/?mlat=39.30043&mlon=16.25502#map=19/39.30043/16.25502) |
| VIA GIOVANNI PELLEGRINO | 15 | 15 | Traversa Luigi Pellegrini, 13 su 15 | [mappa](https://www.openstreetmap.org/?mlat=39.31755&mlon=16.25395#map=19/39.31755/16.25395) |
| VICOLO ALBERTO BEBE CANNATARO | 15 | 14 | Via Spirito Santo, 9 su 15 | [mappa](https://www.openstreetmap.org/?mlat=39.28849&mlon=16.26215#map=19/39.28849/16.26215) |
| LARGO ORESTE RIGGIO | 14 | 14 | Via Ludovico Ariosto, 8 su 14 | [mappa](https://www.openstreetmap.org/?mlat=39.30632&mlon=16.24745#map=19/39.30632/16.24745) |
| TRAVERSA TIZIANO | 14 | 14 | Via Tiziano, 14 su 14 | [mappa](https://www.openstreetmap.org/?mlat=39.32022&mlon=16.23680#map=19/39.32022/16.23680) |
| VIA BERNARDINO BERNAUDO | 14 | 14 | Via Francesco Cilea, 10 su 14 | [mappa](https://www.openstreetmap.org/?mlat=39.30723&mlon=16.24293#map=19/39.30723/16.24293) |
| VIA GIOVANNI VALENTINO GENTILE | 14 | 14 | Via Giovanni Gronchi, 11 su 14 | [mappa](https://www.openstreetmap.org/?mlat=39.31180&mlon=16.24081#map=19/39.31180/16.24081) |
| VIA GIUSTINO FORTUNATO | 14 | 14 | Via Gaetano Salvemini, 13 su 14 | [mappa](https://www.openstreetmap.org/?mlat=39.30403&mlon=16.25185#map=19/39.30403/16.25185) |
| VIA MAESTRI DEL COMMERCIO | 14 | 14 | Via Alcide de Gasperi, 13 su 14 | [mappa](https://www.openstreetmap.org/?mlat=39.32454&mlon=16.25703#map=19/39.32454/16.25703) |
| SALITA BERNARDINO GIANNUZZI SAVELLI | 13 | 6 | Via del Seggio, 9 su 13 | [mappa](https://www.openstreetmap.org/?mlat=39.28880&mlon=16.25922#map=19/39.28880/16.25922) |
| SOTTOPORTICO MARCO BERARDI | 13 | 13 | Piazza Marco Berardi, 8 su 13 | [mappa](https://www.openstreetmap.org/?mlat=39.28953&mlon=16.25861#map=19/39.28953/16.25861) |
| VIA ACHILLE MAURO | 13 | 12 | Via Domenico Mauro, 9 su 13 | [mappa](https://www.openstreetmap.org/?mlat=39.28735&mlon=16.26104#map=19/39.28735/16.26104) |
| VICO POSTIERLA | 13 | 5 | Via Giuseppe Campagna, 13 su 13 | [mappa](https://www.openstreetmap.org/?mlat=39.28902&mlon=16.26083#map=19/39.28902/16.26083) |
| VIA GIUDITTA LEVATO | 12 | 12 | Strada Statale 278 di Potame, 12 su 12 | [mappa](https://www.openstreetmap.org/?mlat=39.28912&mlon=16.24663#map=19/39.28912/16.24663) |
| VIA LUIGI EINAUDI | 12 | 6 | Via degli Stadi, 8 su 12 | [mappa](https://www.openstreetmap.org/?mlat=39.31089&mlon=16.24165#map=19/39.31089/16.24165) |
| VICOLO PASQUALE D'IPPOLITO | 12 | 12 | Via Tommaso Cornelio, 7 su 12 | [mappa](https://www.openstreetmap.org/?mlat=39.28762&mlon=16.26243#map=19/39.28762/16.26243) |
| GRADONI LUCREZIA DELLA VALLE | 11 | 8 | Via Lucrezia della Valle, 4 su 11 | [mappa](https://www.openstreetmap.org/?mlat=39.28878&mlon=16.25940#map=19/39.28878/16.25940) |
| VIA RAFFAELE CARRAVETTA | 11 | 4 | Via Raffaele Cardamone, 6 su 11 | [mappa](https://www.openstreetmap.org/?mlat=39.30775&mlon=16.24346#map=19/39.30775/16.24346) |
| VICO DI VIA MARTIRANO | 11 | 11 | Via Martirano, 11 su 11 | [mappa](https://www.openstreetmap.org/?mlat=39.28886&mlon=16.26158#map=19/39.28886/16.26158) |
| VICOLO FRANCESCO CARELLI | 11 | 8 | Via Antonio Siniscalchi, 3 su 11 | [mappa](https://www.openstreetmap.org/?mlat=39.28559&mlon=16.26180#map=19/39.28559/16.26180) |
| LUNGOBUSENTO AUGUST VON PLATEN | 10 | 9 | Lungo Busento Tripoli, 10 su 10 | [mappa](https://www.openstreetmap.org/?mlat=39.29070&mlon=16.25340#map=19/39.29070/16.25340) |
| PIAZZA SPIRITO SANTO | 10 | 8 | Piazza Luigi Cribari, 6 su 10 | [mappa](https://www.openstreetmap.org/?mlat=39.28791&mlon=16.26290#map=19/39.28791/16.26290) |
| SALITA DI VIA MESSER ANDREA | 10 | 10 | Via Messer Andrea, 10 su 10 | [mappa](https://www.openstreetmap.org/?mlat=39.29020&mlon=16.25817#map=19/39.29020/16.25817) |
| SOTTOPORTICO SANT'AGOSTINO | 10 | 7 | Traversa Cesare Morrone, 5 su 10 | [mappa](https://www.openstreetmap.org/?mlat=39.28985&mlon=16.26321#map=19/39.28985/16.26321) |
| VICO DI VIA PAPARELLE | 10 | 8 | Via Gian Vincenzo Gravina, 5 su 10 | [mappa](https://www.openstreetmap.org/?mlat=39.29228&mlon=16.26022#map=19/39.29228/16.26022) |
| VICOLETTO DI VIA PADOLISI | 10 | 10 | Vicolo Enrico Abbati, 8 su 10 | [mappa](https://www.openstreetmap.org/?mlat=39.28836&mlon=16.26008#map=19/39.28836/16.26008) |
| VICOLETTO DI VIA RIVOCATI | 10 | 4 | Via Davide Andreotti, 10 su 10 | [mappa](https://www.openstreetmap.org/?mlat=39.29239&mlon=16.25330#map=19/39.29239/16.25330) |
| VICOLO FRANCESCO E LUIGI FIORENTINO | 10 | 9 | Vicolo Luigi Magnelli, 6 su 10 | [mappa](https://www.openstreetmap.org/?mlat=39.28996&mlon=16.26146#map=19/39.28996/16.26146) |
| PIAZZA LAO | 9 | 3 | Via Temesa, 9 su 9 | [mappa](https://www.openstreetmap.org/?mlat=39.30760&mlon=16.22884#map=19/39.30760/16.22884) |
| TRAVERSA SAN TOMMASO | 9 | 3 | Piazza Santa Lucia, 9 su 9 | [mappa](https://www.openstreetmap.org/?mlat=39.29048&mlon=16.25832#map=19/39.29048/16.25832) |
| VIA LUCA GIORDANO | 9 | 8 | Via Pomponio Leto, 3 su 9 | [mappa](https://www.openstreetmap.org/?mlat=39.30712&mlon=16.24533#map=19/39.30712/16.24533) |
| VICO DI VIA ABATE GIOACCHINO | 9 | 9 | Via Antonio Siniscalchi, 7 su 9 | [mappa](https://www.openstreetmap.org/?mlat=39.28879&mlon=16.26266#map=19/39.28879/16.26266) |
| VICO SECONDO DI VIA SAN TOMMASO | 9 | 8 | Via San Tommaso, 8 su 9 | [mappa](https://www.openstreetmap.org/?mlat=39.29029&mlon=16.25907#map=19/39.29029/16.25907) |
| VICOLO FRANCESCO CICCIO ANDRETTI | 9 | 1 | Piazza Santa Lucia, 9 su 9 | [mappa](https://www.openstreetmap.org/?mlat=39.29049&mlon=16.25833#map=19/39.29049/16.25833) |
| SOPPORTICO PORTAPIANA | 8 | 6 | Via Archi di Ciaccio, 4 su 8 | [mappa](https://www.openstreetmap.org/?mlat=39.28513&mlon=16.26073#map=19/39.28513/16.26073) |
| VIA PAOLO ORSI | 8 | 7 | Via Giuseppe Santoro, 5 su 8 | [mappa](https://www.openstreetmap.org/?mlat=39.30739&mlon=16.24251#map=19/39.30739/16.24251) |
| VICO DI VIA MESSER ANDREA | 8 | 8 | Via Messer Andrea, 8 su 8 | [mappa](https://www.openstreetmap.org/?mlat=39.29014&mlon=16.25830#map=19/39.29014/16.25830) |
| TRAVERSA MARIO MISASI | 7 | 4 | Via Fiume, 2 su 7 | [mappa](https://www.openstreetmap.org/?mlat=39.29341&mlon=16.24909#map=19/39.29341/16.24909) |
| VICO QUARTO DI VIA GIUSEPPE MARINI SERRA | 7 | 6 | Via Carlo D'Aquino, 4 su 7 | [mappa](https://www.openstreetmap.org/?mlat=39.28955&mlon=16.26209#map=19/39.28955/16.26209) |
| VICOLO ADOLFO DIMIZIO | 7 | 7 | Vicolo Enrico Abbati, 3 su 7 | [mappa](https://www.openstreetmap.org/?mlat=39.28831&mlon=16.26016#map=19/39.28831/16.26016) |
| LARGO SAN TOMMASO | 6 | 5 | Via San Tommaso, 4 su 6 | [mappa](https://www.openstreetmap.org/?mlat=39.29015&mlon=16.25924#map=19/39.29015/16.25924) |
| PIAZZA ANTONIO GUARASCI | 6 | 6 | — | [mappa](https://www.openstreetmap.org/?mlat=39.33826&mlon=16.23235#map=19/39.33826/16.23235) |
| TRAVERSA LUIGI DE ROSE | 6 | 6 | Via Mario Borretti, 6 su 6 | [mappa](https://www.openstreetmap.org/?mlat=39.31334&mlon=16.25503#map=19/39.31334/16.25503) |
| VIA SANTA CHIARA DI MENNA | 6 | 6 | Strada Provinciale 234 Riva Destra Crati, 5 su 6 | [mappa](https://www.openstreetmap.org/?mlat=39.33387&mlon=16.25999#map=19/39.33387/16.25999) |
| VICO DI VIA GAETANO ARGENTO | 6 | 6 | Via Gaetano Argento, 5 su 6 | [mappa](https://www.openstreetmap.org/?mlat=39.28691&mlon=16.26001#map=19/39.28691/16.26001) |
| VICOLO ARMANDO ELIA | 6 | 3 | Via Giosuè Carducci, 6 su 6 | [mappa](https://www.openstreetmap.org/?mlat=39.28697&mlon=16.26367#map=19/39.28697/16.26367) |
| ARCO SAN BIASE | 5 | 5 | Via Grotte San Francesco d'Assisi, 5 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.28923&mlon=16.25849#map=19/39.28923/16.25849) |
| GRADONI GAETA | 5 | 2 | Via Gaeta, 5 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.29004&mlon=16.25989#map=19/39.29004/16.25989) |
| LARGO ANNA LUCENTE | 5 | 5 | Via Giulio Adimari, 4 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.30693&mlon=16.24004#map=19/39.30693/16.24004) |
| PIAZZA ANTONIO TOSCANO | 5 | 3 | Piazza Aulo Giano Parrasio, 5 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.28856&mlon=16.26058#map=19/39.28856/16.26058) |
| PIAZZA MONSIGNORE FRANCESCO CARUSO | 5 | 5 | Via Roberto Caruso, 1 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.28908&mlon=16.25577#map=19/39.28908/16.25577) |
| RAMPA DI VIA MESSER ANDREA | 5 | 5 | Via Messer Andrea, 5 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.29021&mlon=16.25797#map=19/39.29021/16.25797) |
| SOTTOPORTICO ABATE FRANCESCO SAVERIO SALFI | 5 | 4 | Piazza San Tommaso, 3 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.28997&mlon=16.25913#map=19/39.28997/16.25913) |
| SOTTOPORTICO AGOSTINO CASINI | 5 | 4 | Via del Seggio, 3 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.28915&mlon=16.25917#map=19/39.28915/16.25917) |
| TRAVERSA GAETANO PERUGINI | 5 | 4 | Elettra Assunta Battaglia, 5 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.30816&mlon=16.25780#map=19/39.30816/16.25780) |
| VIA FILIPPO AMANTEA MANNELLI | 5 | 2 | Via Gerolamo De Rada, 5 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.30341&mlon=16.24604#map=19/39.30341/16.24604) |
| VIA SAN NICOLA DI BARI | 5 | 3 | Via Monsignor Enea Selis, 3 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.28599&mlon=16.27179#map=19/39.28599/16.27179) |
| VICO DOMENICO MAURO | 5 | 3 | Vicoletto di Via Santa Lucia, 5 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.29067&mlon=16.25858#map=19/39.29067/16.25858) |
| VICO PIETRO PETROZZA | 5 | 5 | Via Fortunato La Camera, 5 su 5 | [mappa](https://www.openstreetmap.org/?mlat=39.31084&mlon=16.25699#map=19/39.31084/16.25699) |
| PIAZZA ENRICO CARLOMAGNO | 4 | 4 | Via Eugenio Martorelli, 3 su 4 | [mappa](https://www.openstreetmap.org/?mlat=39.31151&mlon=16.24865#map=19/39.31151/16.24865) |
| VIA MIMMO ROTELLA | 4 | 4 | Piazza Robert Kennedy, 2 su 4 | [mappa](https://www.openstreetmap.org/?mlat=39.32815&mlon=16.24017#map=19/39.32815/16.24017) |
| VIA PAPA GIOVANNI PAOLO II | 4 | 4 | — | [mappa](https://www.openstreetmap.org/?mlat=39.29032&mlon=16.22934#map=19/39.29032/16.22934) |
| VIA SAN ZACCARIA PAPA | 4 | 4 | — | [mappa](https://www.openstreetmap.org/?mlat=39.29174&mlon=16.23105#map=19/39.29174/16.23105) |
| VICO DI VIA CARLO D'AQUINO | 4 | 4 | Lungocrati Domenico Miceli, 1 su 4 | [mappa](https://www.openstreetmap.org/?mlat=39.28969&mlon=16.26040#map=19/39.28969/16.26040) |
| VICO FRANCESCO FALVO | 4 | 4 | Via Giuseppe Galliano, 4 su 4 | [mappa](https://www.openstreetmap.org/?mlat=39.29822&mlon=16.25441#map=19/39.29822/16.25441) |
| VICO PRIMO DI VIA SAN GIOVANNI BATTISTA | 4 | 4 | Via San Giovanni Battista, 4 su 4 | [mappa](https://www.openstreetmap.org/?mlat=39.28530&mlon=16.25850#map=19/39.28530/16.25850) |
| GRADONI TIMPONE | 3 | 3 | Via del Seggio, 3 su 3 | [mappa](https://www.openstreetmap.org/?mlat=39.28894&mlon=16.25933#map=19/39.28894/16.25933) |
| LARGO FRANCO MARI | 3 | 3 | Via Achille Morcavallo, 1 su 3 | [mappa](https://www.openstreetmap.org/?mlat=39.31068&mlon=16.24854#map=19/39.31068/16.24854) |
| PIAZZA ADOLFO LENTO | 3 | 3 | Via Mario Borretti, 3 su 3 | [mappa](https://www.openstreetmap.org/?mlat=39.31365&mlon=16.25595#map=19/39.31365/16.25595) |
| PIAZZA PASQUALE MANFREDI | 3 | 3 | — | [mappa](https://www.openstreetmap.org/?mlat=39.30505&mlon=16.23097#map=19/39.30505/16.23097) |
| PIAZZA SAN NICOLA | 3 | 2 | — | [mappa](https://www.openstreetmap.org/?mlat=39.29265&mlon=16.25428#map=19/39.29265/16.25428) |
| VIA ANTONINO SCOPELLITI | 3 | 3 | Via Giovanni Falcone, 2 su 3 | [mappa](https://www.openstreetmap.org/?mlat=39.29058&mlon=16.23480#map=19/39.29058/16.23480) |
| VIA PARADISO | 3 | 3 | Via Antonio Spadafora, 2 su 3 | [mappa](https://www.openstreetmap.org/?mlat=39.28565&mlon=16.26221#map=19/39.28565/16.26221) |
| VIA SERGIO STRAZZULLI | 3 | 3 | Via Toscana, 3 su 3 | [mappa](https://www.openstreetmap.org/?mlat=39.31087&mlon=16.24887#map=19/39.31087/16.24887) |
| VIA VENTICINQUE APRILE | 3 | 3 | — | [mappa](https://www.openstreetmap.org/?mlat=39.32554&mlon=16.26399#map=19/39.32554/16.26399) |
| VICO PRIMO DI VIA BIAGIO MIRAGLIA | 3 | 3 | Via Biagio Miraglia, 3 su 3 | [mappa](https://www.openstreetmap.org/?mlat=39.28758&mlon=16.25950#map=19/39.28758/16.25950) |
| VICO SECONDO DI VIA SAN MICHELE | 3 | 3 | Via Monte San Michele, 3 su 3 | [mappa](https://www.openstreetmap.org/?mlat=39.29492&mlon=16.25277#map=19/39.29492/16.25277) |
| VICOLETTO GAETA | 3 | 3 | Vico di Via Galeazzo di Tarsia, 2 su 3 | [mappa](https://www.openstreetmap.org/?mlat=39.29025&mlon=16.25977#map=19/39.29025/16.25977) |
| LARGO TRE VENEZIE | 2 | 2 | Via Silvio Sesti, 1 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.31108&mlon=16.24743#map=19/39.31108/16.24743) |
| PIAZZA PICCOLA | 2 | 2 | Corso Bernardino Telesio, 1 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.29053&mlon=16.25918#map=19/39.29053/16.25918) |
| PIAZZA VENTI SETTEMBRE | 2 | 2 | Corso Umberto Primo, 1 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.29377&mlon=16.25677#map=19/39.29377/16.25677) |
| TRAVERSA TERZA DI VIA GIUSEPPE VERDI | 2 | 2 | — | [mappa](https://www.openstreetmap.org/?mlat=39.34995&mlon=16.24493#map=19/39.34995/16.24493) |
| VIA GAETANO DONIZETTI | 2 | 2 | — | [mappa](https://www.openstreetmap.org/?mlat=39.34998&mlon=16.24334#map=19/39.34998/16.24334) |
| VIA MARIO ALESSIO | 2 | 2 | Via Giulio Adimari, 2 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.30660&mlon=16.23959#map=19/39.30660/16.23959) |
| VIA SAN PAOLO | 2 | 2 | Via Papa Paolo Sesto, 1 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.29013&mlon=16.22786#map=19/39.29013/16.22786) |
| VIALE DELLA TOLLERANZA | 2 | 2 | Via Rosario, 1 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.29260&mlon=16.23210#map=19/39.29260/16.23210) |
| VICO BUSENTO | 2 | 2 | Via Rivocati, 1 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.29187&mlon=16.25486#map=19/39.29187/16.25486) |
| VICO DI VIA SAN GIOVANNI BATTISTA | 2 | 2 | Via Portapiana, 1 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.28508&mlon=16.25880#map=19/39.28508/16.25880) |
| VICO GIUSEPPE MAZZINI | 2 | 1 | Via Giuseppe Marini Serra, 2 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.28974&mlon=16.26156#map=19/39.28974/16.26156) |
| VICO SECONDO DI VIA GIOSTRA VECCHIA | 2 | 2 | Via Timpone, 1 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.28838&mlon=16.25931#map=19/39.28838/16.25931) |
| VICO SECONDO DI VIA TIMPONE | 2 | 2 | Via Timpone, 1 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.28874&mlon=16.25897#map=19/39.28874/16.25897) |
| VICO TERZO DI VIA TRIESTE | 2 | 2 | Via Trieste, 1 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.32343&mlon=16.24396#map=19/39.32343/16.24396) |
| VICOLETTO DI VIA SAN TOMMASO | 2 | 2 | Via San Tommaso, 2 su 2 | [mappa](https://www.openstreetmap.org/?mlat=39.29039&mlon=16.25868#map=19/39.29039/16.25868) |
| PIAZZA ROMA | 1 | 1 | Via Campagnano, 1 su 1 | [mappa](https://www.openstreetmap.org/?mlat=39.30570&mlon=16.22376#map=19/39.30570/16.22376) |
| PIAZZA SAN GIOVANNI BATTISTA | 1 | 1 | Via San Giovanni Battista, 1 su 1 | [mappa](https://www.openstreetmap.org/?mlat=39.28516&mlon=16.25853#map=19/39.28516/16.25853) |
| PIAZZA VITTIME CIVILI DI GUERRA | 1 | 1 | Via Gaeta, 1 su 1 | [mappa](https://www.openstreetmap.org/?mlat=39.28993&mlon=16.26010#map=19/39.28993/16.26010) |
| PIAZZETTA PAOLO ANTONIO FOSCARINI | 1 | 1 | — | [mappa](https://www.openstreetmap.org/?mlat=39.31617&mlon=16.25546#map=19/39.31617/16.25546) |
| TRAVERSA PRIMA DI VIA JOHN FITZGERALD KENNEDY | 1 | 1 | — | [mappa](https://www.openstreetmap.org/?mlat=39.32536&mlon=16.24477#map=19/39.32536/16.24477) |
| VIA ALDO MORO | 1 | 1 | — | [mappa](https://www.openstreetmap.org/?mlat=39.33875&mlon=16.23671#map=19/39.33875/16.23671) |
| VIA COLLE MUSSANO | 1 | 1 | — | [mappa](https://www.openstreetmap.org/?mlat=39.29255&mlon=16.27080#map=19/39.29255/16.27080) |
| VIA FAUSTO GULLO | 1 | 1 | — | [mappa](https://www.openstreetmap.org/?mlat=39.31696&mlon=16.26471#map=19/39.31696/16.26471) |
| VIA FRANCESCO PERRIS | 1 | 1 | — | [mappa](https://www.openstreetmap.org/?mlat=39.30506&mlon=16.23045#map=19/39.30506/16.23045) |
| VIA PRIMO LEVI | 1 | 1 | Via Papa Paolo Sesto, 1 su 1 | [mappa](https://www.openstreetmap.org/?mlat=39.29209&mlon=16.22799#map=19/39.29209/16.22799) |
| VIA SERRA SOTTANA | 1 | 1 | — | [mappa](https://www.openstreetmap.org/?mlat=39.28917&mlon=16.27409#map=19/39.28917/16.27409) |
| VICO PRIMO DI VIA RIVOCATI | 1 | 1 | Via Rivocati, 1 su 1 | [mappa](https://www.openstreetmap.org/?mlat=39.29201&mlon=16.25670#map=19/39.29201/16.25670) |
| VICO QUARTO DI VIA SAN MICHELE | 1 | 1 | Via Monte San Michele, 1 su 1 | [mappa](https://www.openstreetmap.org/?mlat=39.29435&mlon=16.25308#map=19/39.29435/16.25308) |
| VICO TERZO DI VIA SANTA LUCIA FRAZIONE SANT IPPOLITO | 1 | 1 | Corso Bernardino Telesio, 1 su 1 | [mappa](https://www.openstreetmap.org/?mlat=39.29050&mlon=16.25915#map=19/39.29050/16.25915) |
| VICO TERZO DI VIA SANTA MARIA | 1 | 1 | Vicoletto di Via Santa Lucia, 1 su 1 | [mappa](https://www.openstreetmap.org/?mlat=39.29091&mlon=16.25824#map=19/39.29091/16.25824) |
