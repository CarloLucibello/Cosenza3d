# Frazioni e contrade a sud di Cosenza

La mappa aggiunge tre aree di volo, per 4,93 km² complessivi. Si raggiungono dalla mappa del gioco, scegliendo un luogo e partendo in volo oppure a piedi. Ogni area segue gli abitati e i raccordi locali. La campagna fra le tre aree fa da sfondo.

| Area | Superficie | Partenze sulla rete stradale, X e Z in metri |
|---|---:|---|
| Diodato e Cozzo San Lorenzo | 1,68 km² | Diodato (149, 2044), Pantano di Diodato (498, 2375), Cozzo San Lorenzo (132, 2819) |
| Sant’Ippolito e Borgo Partenope | 1,58 km² | Sant’Ippolito (3118, 2524), Borgo Partenope (4049, 2144) |
| Donnici | 1,67 km² | Bivio Donnici (2394, 3765), Donnici Inferiore (2963, 4327), Donnici Superiore (4008, 4636) |

Le strade e i corsi d'acqua provengono dall'estratto OpenStreetMap del 1º gennaio 2027. La [provinciale del Lago Arvo](https://www.openstreetmap.org/way/487022642) collega i due nuclei di Donnici. La mappa usa le posizioni di [Diodato](https://www.openstreetmap.org/node/4361772863), [Cozzo San Lorenzo](https://www.openstreetmap.org/node/4361772862), [Sant’Ippolito](https://www.openstreetmap.org/node/4795463104), [Borgo Partenope](https://www.openstreetmap.org/node/4795463106), [Donnici Inferiore](https://www.openstreetmap.org/node/4361772864) e [Donnici Superiore](https://www.openstreetmap.org/node/4795463067) per orientare le partenze. La posizione di [Pantano di Diodato](https://www.geonames.org/9033286/pantano-di-diodato.html) viene da GeoNames.

Il rilievo LiDAR del Ministero dell'Ambiente copre tutti i nodi delle tre griglie del terreno. Da quel rilievo vengono anche le altezze di alberi e tetti. I tre fogli aggiungono 1.548 parti di edificio da EUBUCCO, di cui 1.524 con tetti misurati. Le facciate sono generate. Il rilievo precede la [riqualificazione della piazza dell’Assunta](https://www.rainews.it/amp/tgr/calabria/video/2024/10/riqualificazione-urbana-a-donnici-inaugurata-la-nuova-piazza-0808e934-0034-49d7-a8ae-6398fea43acd.html) del 2024 e la [frana in contrada Colli](https://www.rainews.it/tgr/calabria/video/2026/02/cosenza-immagini-frana-donnici-fafc5981-13f1-4c38-9dbd-146a414f7b11.html) del 2026. Le foto del [Santuario](https://santippolitoborgo.netsons.org/santippolito/il-santuario/) e di [San Nicola](https://santippolitoborgo.netsons.org/borgopartenope/san-nicola/) documentano gli elementi architettonici dei due borghi.

## Confronti dal gioco

| Luogo | Prima | Con la nuova copertura |
|---|---|---|
| Diodato | [Vista](../volo/frazioni-sud/diodato-prima.jpg) | [Vista](../volo/frazioni-sud/diodato-dopo.jpg) |
| Borgo Partenope | [Vista](../volo/frazioni-sud/borgo-partenope-prima.jpg) | [Vista](../volo/frazioni-sud/borgo-partenope-dopo.jpg) |
| Donnici Inferiore | [Vista](../volo/frazioni-sud/donnici-inferiore-prima.jpg) | [Vista](../volo/frazioni-sud/donnici-inferiore-dopo.jpg) |

A Donnici Inferiore la griglia a 5 m restituisce il pendio che regge il borgo. I bordi dei terrazzamenti e l'alternanza di roccia esposta, terra e macchia bassa sono approssimati. Nei tre fogli l’ortofoto AGEA 2024 fornisce i colori di 1.424 coperture. Tinte delle facciate, pietra a vista e composizione del selciato di Donnici Superiore restano stime. [Case, suolo e vegetazione](realismo-estensioni.md)

## Rigenerare i fogli

Servono il [parquet EUBUCCO della Calabria](../edifici.md#rigenerazione) e i prodotti DTM, DSM First e DSM Last del [portale del Ministero](https://sim.mase.gov.it/pst) per i riquadri indicati in `scripts/frazioni-sud.py`. I fogli di Portapiana e Casali vanno generati prima dei fogli delle frazioni, che conservano le sagome al margine. Per eventuali lacune del rilievo si può indicare `--tinitaly <ritaglio.tif>` con un ritaglio TINITALY a 10 m in EPSG:32632.

```sh
uv run --script scripts/frazioni-sud.py
uv run --script scripts/profili.py --estensioni
uv run --script scripts/suolo-classi.py --estensioni diodato santippolito-partenope donnici
uv run --script scripts/ortofoto-telefono.py diodato santippolito-partenope donnici
```
