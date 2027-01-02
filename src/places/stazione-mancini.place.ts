import * as THREE from 'three'
import { palazzi } from '../corso/palazzo.ts'
import { pavement, ribbon, type Slab } from '../corso/paving.ts'
import type { Look, Palazzo } from '../corso/types.ts'
import { random, type Ground, type Obstacle, type Point } from '../geo.ts'
import { accendi } from '../lampade.ts'
import type { Place } from '../places.ts'
import { backlit } from '../superfici.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'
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

// The square inside the two branches of the cycle path (C3D-91C30C91, photos 1 to 7). Its slabs of exposed gravel are in piazzali.json; here the
// narrow courses of dark brick laid end-on that cross it every 5 to 8 m.
const square: Point[] = [[-207.2, -849.5], [-204.4, -832.6], [-196.8, -779.4], [-195, -777.6], [-191.4, -776], [-181.9, -779.1], [-152.3, -790], [-150.4, -791],
  [-149.4, -793], [-174.6, -848.5], [-178, -847.2], [-185, -844.4], [-190.7, -843.6], [-194.7, -844.4]]
const course: Point = [1, -.35], courseLength = Math.hypot(...course)

/** Where the line through `p` along `course` is inside the outline: pairs of crossings. */
function across(p: Point): Point[][] {
  const [dx, dz] = [course[0] / courseLength, course[1] / courseLength], hits: number[] = []
  square.forEach((a, i) => {
    const b = square[(i + 1) % square.length], denom = dx * (b[1] - a[1]) - dz * (b[0] - a[0])
    if (Math.abs(denom) < 1e-9) return
    const t = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / denom, u = ((a[0] - p[0]) * dz - (a[1] - p[1]) * dx) / denom
    if (u >= 0 && u < 1) hits.push(t)
  })
  hits.sort((m, n) => m - n)
  const out: Point[][] = []
  for (let i = 0; i + 1 < hits.length; i += 2) out.push([[p[0] + dx * hits[i], p[1] + dz * hits[i]], [p[0] + dx * hits[i + 1], p[1] + dz * hits[i + 1]]])
  return out
}

function piazza(k: FacadeKit, ground: Ground, obstacles: Obstacle[]) {
  const slabs: Slab[] = []
  let offset = 0
  for (const gap of [0, 6.2, 5.4, 7.3, 6, 5.6, 7.8, 6.4, 5.2, 7, 6.6, 5.9, 6.3, 7.4, 5.5, 6.8]) {
    offset += gap
    for (const line of across([-230, -872 + offset])) slabs.push({ ring: ribbon(line, .58), color: '#84695e', kind: 'inlay', lift: .034 })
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
  // Raised round beds with a seat all around them (C3D-91C30C91, photo 6).
  for (const [x, z] of [[-188, -838.3], [-181.6, -835.6]]) {
    const ring = (r: number): Point[] => Array.from({ length: 20 }, (_, j) => [x + r * Math.cos(j * Math.PI / 10), z + r * Math.sin(j * Math.PI / 10)]), y = ground(x, z)
    k.prism('stone', ring(2.9), y - .1, y + .44, 'wood')
    k.prism('stone', ring(2.35), y + .4, y + .72, 'soil')
    obstacles.push({ ring: ring(2.9), top: y + .44 })
    for (const [dx, dz, r] of [[-.5, .3, .5], [.7, -.5, .42], [.3, .8, .36]]) {
      k.add('bush', new THREE.IcosahedronGeometry(1, 1), new THREE.Matrix4().makeScale(r, r * .8, r).setPosition(x + dx, y + .72 + r * .5, z + dz))
    }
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
      look: lime,
      // C3D-91C30C91, photo 11: over the cornice of the park side there is a terrace with a parapet and service rooms, not a pitched roof.
      roof: i ? { kind: 'hip', planes: b.roof, over: .27, color: '#a3765b', equipment: false } : { kind: 'flat', attic: .9, color: '#a59e95', equipment: true },
      sides: i ? {
        0: { rear: true }, 1: { shops: 'WPW', rows: ['WBW'] },
        2: { shops: 'WW', rows: ['WW', 'WB'] }, 3: { blank: true },
      } : {
        0: { shops: 'WQHQ', shopOpenings: [1.32, 1.66, 1.82, 1.7], rows: ['WBWB', 'BWWB'], rollers: ['9989', '9099'] },
        1: {
          shops: 'PWW', rows: ['WBW', 'WWW'], rollers: ['999', '090'],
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
    // Enclosed balcony of the second floor, with dark wooden frames and shutters (C3D-91C30C91, photo 11).
    front.block('veranda', .25, 7.3, 2.5, 2.7, 1.05)
    front.block('stone', .25, 10, 2.7, .12, 1.12)
    for (const x of [-.4, .25, .9]) front.panel('frame', x, 7.95, .56, 1.55, 1.07)
    for (const x of [-5.34, 5.34]) detail.block('iron', x, -.28, .096, 10.96, .18, .07)
    for (const x of [0, 3.75]) for (let j = -4; j <= 4; j++)
      detail.panel('iron', x + j * .14, .8, .03, 1.72, .12)
    const side = facciata(k, main.ring[0], a, street)
    side.block('iron', -3.72, 4.01, .08, .08, .91)
    side.block('stone', -3.72, 3.78, .35, .22, .97, .62)
    const [x, z] = side.at(-3.72, .87)
    accendi('hung', [x, street + 3.74, z], { tint: 'amber', radius: 11 })
    // C3D-91C30C91, photo 11: a brick wall 2 m high with a metal gate stands against the ground floor of the condominium, along the whole front. A cypress
    // 10 m high stands at its south end, where the survey has a broad-leaved tree, and a young tree held by a stake beside it.
    {
      const [, a0, b0] = buildings.find(b => b.id === neighbour + ':3')!.ring, wall = facciata(k, a0, b0, ground(...a0)), gate = -2.2, half = wall.width / 2
      const piece = (x0: number, x1: number) => {
        wall.block('mattone', (x0 + x1) / 2, -.4, x1 - x0, 2.4, .62, .2)
        model.obstacles.push({ ring: wall.footprint((x0 + x1) / 2, x1 - x0, .62, .2), top: ground(...a0) + 2 })
      }
      piece(-half, gate - 1.75); piece(gate + 1.75, half)
      for (const x of [gate - 1.75, gate + 1.75]) wall.block('mattone', x, -.4, .5, 2.7, .66, .16)
      wall.panel('cancello', gate, 0, 3.0, 2.15, .44)
      for (let i = 0; i < 11; i++) wall.block('cancello', gate - 1.4 + i * .28, .1, .04, 2.0, .5, .42)
      model.obstacles.push({ ring: wall.footprint(gate, 3.5, .66, .2), top: ground(...a0) + 2.1 })
      const rand = random(8821), trees = [[-238.8, -884.5, kinds.cypress, 100, 13], [-240.6, -891.5, kinds.broadleaf, 34, 9]] as const
      addPlants(trees.map(([x, z, kind, h, crown]) => plant(x, ground(x, z) - .05, z, kind, h, rand, kind === kinds.cypress ? 1 : .7, crown)))
    }
    const lastre = piazza(k, ground, model.obstacles)
    lastre.userData.range = mobile ? 150 : 400
    model.object.add(lastre)
    model.object.add(k.build({
      stone: paint(0xbfb39a), iron: paint(0x484441, 'smooth'), veranda: paint(0x5b4437, 'smooth'), frame: paint(0x3a2c25, 'smooth'), wood: paint(0x9a7b55, 'smooth'), soil: paint(0x5a4a3a, 'smooth'), bush: paint(0x5d6f43, 'smooth'),
      steel: paint(0x989d9e, 'smooth'), lit: backlit(paint(0xe4eff5, 'smooth')), mattone: paint(0x93523f), cancello: paint(0x34373a, 'smooth'),
    }))
    return model
  },
} satisfies Place
