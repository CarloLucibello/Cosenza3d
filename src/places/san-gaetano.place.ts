import type { Mesh } from 'three'
import type { Place } from '../places.ts'
import { church, leftHouses } from '../sagrato.ts'
import { facciata, FacadeKit, intonaco } from './facciata.ts'
import { paint, type P2 } from './kit.ts'
import { joinModels } from '../join.ts'
import { ala } from './san-gaetano/ala.ts'
import { chiesa, half } from './san-gaetano/chiesa.ts'
import { scala } from './san-gaetano/scala.ts'
import { materiali, stendi } from './san-gaetano/tavola.ts'

const id = 'fcc7662e4a8c46dd-2:'

const place: Place = {
  name: 'San Gaetano',
  replace: ['1', '2', '3', '5'].map(part => id + part),
  // The survey follows the eaves: the walls of the houses on the left stand behind them, by a metre and a half at the bend.
  reshape: { 'fcc7662e4a8c46dd-0:1': [[160.17, -150.19], [159.86, -148.9], ...leftHouses, [212.38, -141.91], [183.45, -149.32]] },
  build(ground, _buildings, mobile) {
    const k = new FacadeKit(mobile), foto = materiali(mobile), at = (x: number): P2 => [church.x + church.right[0] * x, church.z + church.right[1] * x]
    const f = facciata(k, at(-half), at(half), 0), obstacles: ReturnType<Place['build']>['obstacles'] = []
    chiesa(k, f, obstacles, mobile)
    const { fronte, lato } = ala(k, f, ground, obstacles, mobile)
    scala(k, f, ground, obstacles, mobile)
    const cartello = facciata(k, f.at(5.62 - .84 - .034, 5.12 + .54 + .021), f.at(5.62 + .84 - .034, 5.12 - .54 + .021), 0)
    const object = k.build({
      ...foto, scrostatoLato: foto.scrostato,
      calce: intonaco(0xf1e6bf, false), crema: intonaco(0xece3c4, false), rustico: intonaco(0xcabca6), ocra: intonaco(0xd9c48a), giallo: paint(0xc9b264), fascia: paint(0xd9cfae),
      cornici: intonaco(0xc6bd9a, false), modanatura: paint(0xa08a78), zoccolo: paint(0x85878c), pietra: paint(0xbcaa90, 'stone'), portale2: paint(0xc9bba9), pietraScura: paint(0x6f6a62, 'stone'),
      granito: paint(0x9c968c, 'stone'), cemento: paint(0xaaa598), terra: paint(0x5d4c3c), tegole: paint(0x8f7460, 'tiles'), trave: paint(0x4a3a2e, 'smooth'),
      legno: paint(0x84492f, 'smooth'), persiana: paint(0x6a5243, 'smooth'), vetro: paint(0x5b6b75, 'smooth'), vetroScuro: paint(0x2c3436, 'smooth'), vetroChiaro: paint(0x86958f, 'smooth'), ombra: paint(0x2a2522, 'smooth'),
      ferro: paint(0x3e3c38, 'smooth'), ferroChiaro: paint(0x9fb0ba, 'smooth'), bronzo: paint(0x3b3a33, 'smooth'), piombo: paint(0x5c6066, 'smooth'), cupola: paint(0x74777a, 'smooth'), rame: paint(0x4b3a33, 'smooth'), ghisa: paint(0x3b464b, 'smooth'),
      vetroLampione: paint(0xaeb6ae, 'smooth'), verde: paint(0x27382f, 'smooth'), verdeScuro: paint(0x1d2a25, 'smooth'), serranda: paint(0x6b5347, 'smooth'), serrandaScura: paint(0x4e3b32, 'smooth'),
      cotto: paint(0xa9553c, 'smooth'), coccio: paint(0xc3a58c, 'smooth'), telo: paint(0xc9c8c2, 'smooth'), teloSotto: paint(0x8f918f, 'smooth'), telaBlu: paint(0x4a76ad, 'smooth'), telaChiara: paint(0xdcd9cf, 'smooth'),
      fiori: paint(0xb23a3f, 'smooth'), foglie: paint(0x55693c, 'smooth'), fusto: paint(0x7a6a55, 'smooth'), foglieYucca: paint(0x5c7440, 'smooth'), chioma: paint(0x566c3d, 'smooth'),
    })
    if (!mobile) object.traverse(o => {
      const mesh = o as Mesh, name = mesh.name
      if (name === 'scrostato') stendi(mesh, name, fronte)
      else if (name === 'scrostatoLato') stendi(mesh, 'scrostato', lato, true)
      else if (name === 'cartello') stendi(mesh, name, cartello)
      else if (name === 'portale' || name === 'cornice' || name === 'porta' || name === 'mosaico') stendi(mesh, name, f)
    })
    joinModels(object)
    return { object, obstacles }
  },
}
export default place
