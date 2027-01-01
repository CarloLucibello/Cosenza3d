# Portapiana, piscine di Casali e Cozzo Piscopani

L'estensione aggiunge 3,67 km² a sud e a est del centro di Cosenza. Via Portapiana sale verso il Conservatorio e la chiesa di Santa Maria della Sanità. A est si può proseguire dal cimitero verso Cozzo Piscopani. Il tratto di via Luigi Lilio a sud di Casali raccorda il limite di volo al complesso delle piscine.

| Luogo | X, Z in metri | Fonte della posizione |
|---|---:|---|
| Via Portapiana | 30, 594 | [Tracciato OpenStreetMap](https://www.openstreetmap.org/way/438432607) |
| Conservatorio Giacomantonio | 106, 737 | Accesso presso la [chiesa della Sanità](https://www.openstreetmap.org/way/933798052) e [indirizzo della sede storica](https://www.cosmocosenza.com/punti-interesse/conservatorio-di-musica-stanislao-giacomantonio/) |
| Torre Montechierico | 635, 762 | [Località su OpenStreetMap](https://www.openstreetmap.org/node/13559409782) |
| Cozzo Piscopani | 1657, −801 | [Località su OpenStreetMap](https://www.openstreetmap.org/node/5830897540) |
| Piscine Comunali Casali | 1748, 1219 | [Sagoma OpenStreetMap](https://www.openstreetmap.org/way/1419150536) |

Il foglio di Portapiana porta 366 parti di edificio e quello di Casali est 464. Le sagome vengono da EUBUCCO e le quote del terreno e dei tetti dal LiDAR del Ministero dell'Ambiente. Tutti i nodi delle griglie dei due fogli hanno misure LiDAR. Dove il rilievo non descrive un edificio recente si usa un'altezza stimata, come negli altri quartieri. Si conservano i volumi del Conservatorio e di Cozzo Piscopani nei fogli che li contenevano già.

Le strade e i corsi d'acqua provengono dall'estratto OpenStreetMap del 1º gennaio 2027. Il [catalogo delle vedute](../riferimenti/vedute.json) raccoglie immagini utili per controllare l'andamento degli isolati di Portapiana sul pendio. Nel 2026 il Conservatorio ha trasferito temporaneamente le attività alle Canossiane durante il restauro della sede storica. [Avviso del Conservatorio](https://www.conservatoriocosenza.it/wp-content/uploads/2026/10/16188-2026-DECISIONE-DI-CONTRARRE-e-CAPITOLATO-FULL-SERVICE-DI-PIETRO-ORRICO-RDO-6673551_signed.pdf#page=1)

Il confronto a griglia di 1 m con il rilievo dà uno scarto medio del suolo di 22 cm a Portapiana e 23 cm a Casali est. Per i tetti ricavati dal LiDAR lo scarto assoluto medio è rispettivamente 44 cm e 37 cm. Lungo la SP241 l’asse della curva è corretto sull’ortofoto e sul rilievo, fino a 4,3 m verso ovest al passaggio fra i due fogli. Le foto da terra mostrano cordoli e murature irregolari che richiedono un rilievo dedicato. [Case, accessi e pendii](realismo-estensioni.md)

## Rigenerare i fogli

Servono le [tavole LiDAR](../rilievo.md#rigenerazione) e il [parquet EUBUCCO della Calabria](../edifici.md#rigenerazione). I fogli si generano in ordine così che le sagome e le strade in comune appartengano al primo foglio che le contiene.

```sh
uv run --script scripts/portapiana.py
uv run --script scripts/profili.py --estensioni
uv run --script scripts/suolo-classi.py --estensioni portapiana casali-est
uv run --script scripts/ortofoto-telefono.py portapiana casali-est
```
