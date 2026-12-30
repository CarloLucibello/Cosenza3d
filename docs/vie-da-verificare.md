# Nomi delle vie da verificare

File generato da `uv run --script scripts/stradario.py`: non modificarlo a mano.

I nomi delle vie vengono da OpenStreetMap. Di questi, 536 si ritrovano nello stradario ufficiale ANNCSU del 1° dicembre 2026, 2 non hanno civici vicini con cui confrontarli e 79 non coincidono. Qui trovi questi ultimi. Anche lo stradario contiene errori, quindi decide la **targa sul posto**.

Dopo aver letto una targa, aggiungi una riga a `scripts/vie_correzioni.json`, anche quando il nome attuale è giusto:

```json
"Nome in OpenStreetMap": {"nome": "Nome sulla targa", "motivo": "targa"}
```

Poi esegui `uv run --script scripts/vie.py` e di nuovo `scripts/stradario.py`: la via esce dall’elenco.

**Civici** conta i numeri civici ufficiali con quel nome accanto alla via: più sono, più il dubbio è fondato. Altri 191 nomi ufficiali, soprattutto vicoli, salite e traverse, non hanno ancora una via corrispondente nel gioco.

Fonti: © OpenStreetMap contributors, ODbL 1.0. Stradario e indirizzario [ANNCSU](https://www.anncsu.gov.it/), Agenzia delle Entrate e Istat, CC BY 4.0.

## Nome diverso

I civici lungo la via portano un altro nome. Può anche essere una traversa senza civici propri.

| Nome nel gioco | Stradario | Civici | Dove |
|---|---|---:|---|
| Corso d'Italia | CORSO LUIGI FERA | 155 | [mappa](https://www.openstreetmap.org/?mlat=39.30667&mlon=16.25237#map=19/39.30667/16.25237) |
| Via Giovanni Sisca | VIA GIUSEPPE SISCA | 36 | [mappa](https://www.openstreetmap.org/?mlat=39.31657&mlon=16.25152#map=19/39.31657/16.25152) |
| Via Lazio | LARGO VINCENZO DI BENEDETTO | 32 | [mappa](https://www.openstreetmap.org/?mlat=39.31375&mlon=16.24799#map=19/39.31375/16.24799) |
| Via Antonio Siniscalchi | LUNGOCRATI DANTE ALIGHIERI | 29 | [mappa](https://www.openstreetmap.org/?mlat=39.28841&mlon=16.26300#map=19/39.28841/16.26300) |
| Via Rosario | VIA DELL'ACCOGLIENZA | 29 | [mappa](https://www.openstreetmap.org/?mlat=39.29239&mlon=16.23108#map=19/39.29239/16.23108) |
| Via Girolamo Marafioti | LARGO BENIAMINO ANDREATTA | 24 | [mappa](https://www.openstreetmap.org/?mlat=39.31231&mlon=16.25536#map=19/39.31231/16.25536) |
| Via Gaspare Conforti | VIA ISONZO | 23 | [mappa](https://www.openstreetmap.org/?mlat=39.29612&mlon=16.25550#map=19/39.29612/16.25550) |
| Via Luigi Pellegrini | VIA FRANCESCO CAMPOSANO | 22 | [mappa](https://www.openstreetmap.org/?mlat=39.30208&mlon=16.24699#map=19/39.30208/16.24699) |
| Largo Emilio Rizzuti | VICO TERZO DI VIA RIVOCATI | 16 | [mappa](https://www.openstreetmap.org/?mlat=39.29221&mlon=16.25545#map=19/39.29221/16.25545) |
| Piazzetta del Pesce | VIA SAN TOMMASO | 16 | [mappa](https://www.openstreetmap.org/?mlat=39.29028&mlon=16.25926#map=19/39.29028/16.25926) |
| Viale Busento | VIALE CRATI | 14 | [mappa](https://www.openstreetmap.org/?mlat=39.31870&mlon=16.25717#map=19/39.31870/16.25717) |
| Lungo Crati Palermo | VIA ALARICO | 11 | [mappa](https://www.openstreetmap.org/?mlat=39.29405&mlon=16.25857#map=19/39.29405/16.25857) |
| Lungo Busento Tripoli | LUNGOBUSENTO AUGUST VON PLATEN | 10 | [mappa](https://www.openstreetmap.org/?mlat=39.29078&mlon=16.25364#map=19/39.29078/16.25364) |
| Piazza dell'Unità d'Italia | VIA FRATELLI BANDIERA | 10 | [mappa](https://www.openstreetmap.org/?mlat=39.33436&mlon=16.24053#map=19/39.33436/16.24053) |
| Via Fedele Palermo | VIA BARI | 10 | [mappa](https://www.openstreetmap.org/?mlat=39.29761&mlon=16.25788#map=19/39.29761/16.25788) |
| Via Marco Aurelio Severino | PIAZZA EUGENIO CENISIO | 8 | [mappa](https://www.openstreetmap.org/?mlat=39.29287&mlon=16.25670#map=19/39.29287/16.25670) |
| Via Gabriele D'Ambrosio | VIA ALBERTO SERRA | 7 | [mappa](https://www.openstreetmap.org/?mlat=39.30610&mlon=16.25130#map=19/39.30610/16.25130) |
| Piazza Luigi Cribari | PIAZZA SPIRITO SANTO | 6 | [mappa](https://www.openstreetmap.org/?mlat=39.28785&mlon=16.26337#map=19/39.28785/16.26337) |
| Via Umbria | VIA ROBERTO FAGIANI | 6 | [mappa](https://www.openstreetmap.org/?mlat=39.31046&mlon=16.24879#map=19/39.31046/16.24879) |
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
