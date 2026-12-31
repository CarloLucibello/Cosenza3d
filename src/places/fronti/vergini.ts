import type { BuildingPart, Facades } from '../../buildings.ts'
import type { Ground, Obstacle } from '../../geo.ts'
import { facciata, FacadeKit, intonaco } from '../facciata.ts'
import { paint, type P2 } from '../kit.ts'
import { joinModels } from '../../join.ts'
import { Foto } from '../portali.ts'
import { fronte } from './storici.ts'
import { cancello } from './vergini/cancello.ts'
import { chiesa } from './vergini/chiesa.ts'
import { convento } from './vergini/convento.ts'

const convent = '818a24cd35684f8b-0:5', north = '818a24cd35684f8b-0:8', nave = '818a24cd35684f8b-0:11'

export function vergini(ground: Ground, buildings: BuildingPart[], obstacles: Obstacle[], mobile: boolean): Record<string, Facades> {
  const materials = {
    lime: intonaco(0xf6e8cf, false), grezzo: paint(0xc4b4a4), filari: paint(0xe0c6b2, 'stone'), conci: paint(0xebd0b8, 'stone'), rosato: intonaco(0xecd6c4, false), stone: paint(0xd2bfa8, 'stone'), pietra: paint(0xc6b9a4, 'stone'), rosa: paint(0xd8b296, 'stone'), punte: paint(0xb9aa95),
    carved: paint(0xe2d2b6, 'stone'), gradini: paint(0xb9a596, 'stone'), cream: paint(0xf0e2ca), mould: paint(0xa39684), base: paint(0xb0a494, 'stone'), dirt: paint(0x8b8274),
    shadow: paint(0x32271f, 'smooth'), walnut: paint(0x6b4934, 'smooth'), oak: paint(0x7d5134, 'smooth'),
    wood: paint(0x654232, 'smooth'), iron: paint(0x59352a, 'smooth'), glass: paint(0x75838f, 'smooth'), vetro: paint(0xc9d2d8, 'smooth'),
  }
  const front = fronte.bind(null, ground, mobile, 'Santa Maria delle Vergini', materials)
  /** A front with openings cut into its wall, and photographs laid on its carvings on computers. */
  const insieme = (draw: (...a: [...Parameters<Facades[number]>, FacadeKit, Foto | null]) => void): Facades[number] => Object.assign((...a: Parameters<Facades[number]>) => {
    const k = new FacadeKit(mobile), foto = mobile ? null : new Foto()
    draw(...a, k, foto)
    const group = k.build(materials)
    joinModels(group)
    if (foto) group.add(foto.mesh())
    group.name = 'Santa Maria delle Vergini'
    return group
  }, { parapet: true })
  return {
    [convent]: { 3: insieme(({ a, b }, foot, cuts, tops, k, foto) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      convento(k, foto, a, b, [[-l / 2, foot], [l / 2, foot], ...[...cuts].reverse().map((c, i): P2 => [(c - .5) * l, tops[cuts.length - 1 - i]])])
    }) },
    [north]: { 1: front('lime'), 2: front('lime') },
    [nave]: {
      1: front('lime'),
      0: insieme(({ b }, foot, cuts, tops, k, foto) => {
        const lato = buildings.find(v => v.id === north)!.ring
        // The front of the church and the wall on the street both cross a seam in the survey.
        const f = facciata(k, lato[2], b, 0), seno = Math.hypot(lato[3][0] - lato[2][0], lato[3][1] - lato[2][1]), x = (c: number) => c ? seno - f.width / 2 + c * (f.width - seno) : -1.55
        chiesa(k, foto, lato[2], b, [[x(0), foot], [x(1), foot], ...[...cuts].reverse().map((c, i): P2 => [x(c), tops[cuts.length - 1 - i]])])
        cancello(k, foto, lato[0], buildings.find(v => v.id === nave)!.ring[2], ground, obstacles, mobile)
      }),
    },
  }
}
