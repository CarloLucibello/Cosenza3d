# Tetti, conci, sponde e insegne

Ogni coppia è stata catturata con `scripts/views.mjs`, alla stessa posa e con l’interfaccia nascosta. La build di riferimento è `ced1358`.

| Luogo e riferimento | Prima | Dopo |
|---|---|---|
| Piazza dei Valdesi · [ortofoto Vantor del 10 ottobre 2025](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) | ![Prima](valdesi-prima.jpg) | ![Dopo](valdesi-dopo.jpg) |
| Conci del Duomo · [foto di Benjamin Smith dell’8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_Duomo_di_Santa_Maria_Assunta_-_09.jpg) · [foto di Superchilum del 1º maggio 2022](https://commons.wikimedia.org/wiki/File:Duomo_di_Cosenza_02.jpg) | ![Prima](duomo-prima.jpg) | ![Dopo](duomo-dopo.jpg) |
| Ponte Alarico verso la confluenza · [foto di Smith dell’8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_Confluence_of_Busento_and_Crati.jpg) | ![Prima](acque-sud-prima.jpg) | ![Dopo](acque-sud-dopo.jpg) |
| Ponte Alarico verso il Crati | ![Prima](acque-nord-prima.jpg) | ![Dopo](acque-nord-dopo.jpg) |
| Piazza Kennedy, angolo est · [foto di Smith dell’8 marzo 2026](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg) | ![Prima](kennedy-est-prima.jpg) | ![Dopo](kennedy-est-dopo.jpg) |
| Piazza Kennedy, angolo ovest · [stessa foto](https://commons.wikimedia.org/wiki/File:Cosenza_-_Piazza_Kennedy_-_2.jpg) | ![Prima](kennedy-ovest-prima.jpg) | ![Dopo](kennedy-ovest-dopo.jpg) |

- **Piazza dei Valdesi.** Si distinguono le falde chiare affacciate sulla piazza, le coperture più spente verso il vicolo e il piano chiaro della terrazza. [Lettura dell’ortofoto](../../materiali.md#coperture-e-acque-dei-fiumi)
- **Duomo.** I corsi più fitti raccordano la pietra procedurale al campione già in uso sul timpano. La scala delle pareti laterali rimane una stima. [Misure e fonti](../../duomo.md)
- **Crati e Busento.** Il fondo rimane leggibile appena sotto il pelo dell’acqua. L’ampiezza della fascia trasparente è stimata. [Confronto fotografico](../../materiali.md#coperture-e-acque-dei-fiumi)
- **Kennedy.** I due risvolti dell’insegna occupano le brevi fasce accanto agli spigoli. Le lunghezze sono stimate dallo scorcio. [Scheda di Corso nord](../../places/corso-nord.md#kennedybilotti-lettura-ravvicinata)

`npm test` supera i 78 controlli del mondo, la build e le prove desktop e touch emulato. Il confronto con il LiDAR riporta uno scarto assoluto medio di 0,78 m per le case generate e di 1,09 m per il Duomo, come nella build di riferimento. [Metodo di confronto](../../rilievo.md#controllare-il-gioco-con-il-rilievo)

## Pose nel gioco

I primi tre valori sono X, Y e Z in metri locali. Gli ultimi due sono azimut e inclinazione in gradi.

| Vista | Valori per `scripts/views.mjs` |
|---|---|
| Piazza dei Valdesi | `63,330,42,24,-36` |
| Duomo | `99,264,46,120,18` |
| Ponte Alarico verso sud | `16,241.5,-423,173,-20` |
| Ponte Alarico verso nord | `16,241.5,-423,6,-20` |
| Kennedy est | `-483,234.7,-1188,203,3` |
| Kennedy ovest | `-507,235.1,-1180,147,3` |
