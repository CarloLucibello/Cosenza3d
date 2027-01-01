import { palazzi } from '../corso/palazzo.ts'
import { pavement, ribbon, type Slab } from '../corso/paving.ts'
import type { Look, Palazzo } from '../corso/types.ts'
import type { Ground, Obstacle } from '../geo.ts'
import { accendi } from '../lampade.ts'
import type { Place } from '../places.ts'
import { backlit } from '../superfici.ts'
import { facciata, FacadeKit } from './facciata.ts'
import { frame, paint } from './kit.ts'
import { sign } from './ovest/insegne.ts'

const station = '64e9ba0a72c64523-0'
const neighbour = '933427e3c79d46f3-0'
const replace = [station, neighbour]
const lime: Look = {
  wall: '#bcac99', trim: '#cabcaa', base: '#cebeaa', bands: 'continuous', shutters: '#643f34',
  frames: '#513c32', rail: 'iron', railColor: '#403a33', balconyOut: .68, balconyWidth: 1.94,
  brackets: true, head: 2.67, boards: false, gate: '#786554',
}

function piazza(k: FacadeKit, ground: Ground, obstacles: Obstacle[]) {
  const slabs: Slab[] = []
  for (let i = 0; i < 13; i++) {
    const z = -833 + i * 4.18
    const west = -204.22 + (z + 832.7) * .143
    // Brick courses stop at the two branches of the cycle path.
    const east = (-175.4 + .452 * (z + 849.8 + .35 * west)) / (1 + .452 * .35)
    const ring = ribbon([[west, z], [east, z - .35 * (east - west)]], .48)
    slabs.push({ ring, color: '#b58a78', kind: 'setts', lift: .032 })
  }
  for (const [x, z] of [[-183.5, -838.1], [-177.4, -815.6], [-170.4, -794.7], [-201.1, -830.8], [-195.2, -803.1]]) {
    const { rect } = frame(x, z, 0), ring = rect(-.09, .09, -.09, .09), y = ground(x, z)
    k.prism('steel', ring, y - .12, y + 7.72)
    k.prism('iron', rect(-.12, .12, -.46, .46), y + 7.56, y + 7.71)
    for (const s of [-1, 1])
      k.prism('lit', rect(-.1, .1, s * .31 - .13, s * .31 + .13), y + 7.48, y + 7.56)
    accendi('street', [x, y + 7.47, z], { tint: 'white', radius: 21 })
    obstacles.push({ ring, top: y + 7.72 })
  }
  return pavement(slabs, ground)
}

export default {
  name: 'stazione-mancini',
  replace,
  build(ground, buildings, mobile) {
    const [main, rear] = [1, 2].map(n => buildings.find(b => b.id === station + ':' + n)!)
    const street = ground(...main.ring[1])
    const parts: Palazzo[] = [main, rear].map((b, i) => ({
      name: i ? 'Stazione, lato città' : 'Stazione, lato parco',
      edificio: b.edificio, ring: b.ring, street, ground: 3.73, floors: 2, floor: 3.57,
      look: lime, roof: { kind: 'hip', planes: b.roof, over: .27, color: '#a3765b', equipment: false },
      sides: i ? {
        0: { rear: true }, 1: { shops: 'WPW', rows: ['WBW'] },
        2: { shops: 'WW', rows: ['WW', 'WB'] }, 3: { blank: true },
      } : {
        0: { shops: 'WQHQ', shopOpenings: [1.32, 1.66, 1.82, 1.7], rows: ['WBWB', 'BWWB'], rollers: ['9989', '9099'] },
        1: {
          shops: 'PWW', rows: ['WBW'], rollers: ['999', '090'],
          bayWidths: [3.8, 4.1, 3.32], openingWidths: [1.32, 1.36, 1.31],
        },
        2: { shops: 'WPGW', rows: ['WWBW'] }, 3: { blank: true },
      },
    }))
    const [south, frontWing, back, westWing] = [1, 3, 5, 6].map(n => buildings.find(b => b.id === neighbour + ':' + n)!.ring)
    const level = ground(...frontWing[1])
    parts.push({
      name: 'Terrazze accanto alla stazione',
      edificio: buildings.find(b => b.id === neighbour + ':1')!.edificio,
      ring: [westWing[1], south[0], frontWing[1], frontWing[2], frontWing[3], back[1], back[2]],
      street: level, ground: 3.85, floors: 6, floor: (252.44 - level - 3.85 - .72) / 6,
      roof: { kind: 'flat', color: '#b5ada4', attic: .72, equipment: false },
      look: {
        wall: '#d8d2c8', trim: '#eee9e1', base: '#a9a197', shutters: null, boards: false,
        balconyOut: 1.66, rail: 'solid', railColor: '#dedbd3', frames: '#78726d',
      },
      sides: {
        0: { rear: true }, 1: { shops: 'PG', rows: ['BW'] },
        2: { shops: 'GGPGGG', rows: ['CCLCCC'], bayWidths: [4, 4, 3, 4, 4, 5] },
        3: { blank: true }, 4: { rear: true }, 5: { rear: true }, 6: { rear: true },
      },
    })
    const model = palazzi([{ replace, palazzi: parts }], ground, mobile, true, mobile ? 135 : 450)
    const k = new FacadeKit(mobile), [, a, b] = main.ring
    const front = facciata(k, a, b, street), detail = facciata(k.details, a, b, street)
    front.block('stone', 3.43, 6.47, 3.09, .83, .19)
    sign(model.object, front.at(3.43, .22), front.out, street + 6.89, 2.99, .74, 'COSENZA', '#262722')
    front.block('iron', .24, 9.89, 2.13, .11, .96)
    front.block('canvas', .24, 9.19, 2.1, .7, .85, .79)
    for (const x of [-.69, 1.17]) detail.block('iron', x, 7.27, .046, 2.66, .83, .78)
    for (const x of [-5.34, 5.34]) detail.block('iron', x, -.28, .096, 10.96, .18, .07)
    for (const x of [0, 3.75]) for (let j = -4; j <= 4; j++)
      detail.panel('iron', x + j * .14, .8, .03, 1.72, .12)
    const side = facciata(k, main.ring[0], a, street)
    side.block('iron', -3.72, 4.01, .08, .08, .91)
    side.block('stone', -3.72, 3.78, .35, .22, .97, .62)
    const [x, z] = side.at(-3.72, .87)
    accendi('hung', [x, street + 3.74, z], { tint: 'amber', radius: 11 })
    model.object.add(piazza(k, ground, model.obstacles))
    model.object.add(k.build({
      stone: paint(0xbfb39a), iron: paint(0x484441, 'smooth'), canvas: paint(0x8c7865),
      steel: paint(0x989d9e, 'smooth'), lit: backlit(paint(0xe4eff5, 'smooth')),
    }))
    return model
  },
} satisfies Place
