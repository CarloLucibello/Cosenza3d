import { shapeOf, type BuildingPart } from '../buildings.ts'
import type { Ground, Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { lift, planeHeight, roofBreaks } from '../roofs.ts'
import { facciata, FacadeKit, intonaco } from './facciata.ts'
import { offset, paint, type P2, type P3 } from './kit.ts'

const body = 'c5c06c3f9fdf4022-0', tower = 'c5c06c3f9fdf4022-1'

function build(ground: Ground, buildings: BuildingPart[], mobile = false) {
  const k = new FacadeKit(mobile), obstacles: Obstacle[] = []
  const part = (id: string) => buildings.find(b => b.id === id)!
  const nave = part(body + ':1'), rear = part(body + ':2'), aisle = part(body + ':3')
  for (const b of [nave, rear, aisle]) {
    const { planes, faces, top, bottom, eave } = shapeOf(b, ground)
    const ring = b.ring.flatMap(([x, z], i) => {
      const q = b.ring[(i + 1) % b.ring.length]
      return roofBreaks([x, z], q, planes).slice(0, -1).map((t): P2 => [x + t * (q[0] - x), z + t * (q[1] - z)])
    })
    k.walls('lime', ring, bottom, (x, z) => eave + lift(planes, [x, z]))
    for (const { triangle, plane } of faces)
      k.face('tiles', [0, 1, 0], ...triangle.map((p): P3 => [p[0], eave + planeHeight(plane, p), p[1]]))
    obstacles.push({ ring: b.ring, top: b === nave ? top + .16 : top })
  }

  const [a, b, c] = nave.ring
  const base = ground((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) + .44
  const front = facciata(k, a, b, base)
  const { width, panel, footprint } = front
  const { block, arch, oval, relief } = facciata(k.details, a, b, base)
  const half = width / 2
  panel('base', 0, -1.5, width, 1.49, .03)
  for (let i = 0; i < 3; i++) {
    const ring = footprint(-.44, 6.32, .94 + .38 * i, i ? .56 + .38 * i : 0)
    const top = base - .17 * i
    k.prism('basalt', ring, (x, z) => ground(x, z) - .3, top)
    obstacles.push({ ring, top, tread: true })
  }
  block('bronze', 3.42, -.75, .066, 3.54, .24, .16)
  block('shade', 3.42, 2.61, .8, .51, .28, .18)
  panel('bronze', 3.42, 2.65, .71, .43, .3)
  for (const [y, w] of [[2.78, .54], [2.91, .27]]) panel('trim', 3.42, y, w, .03, .32)

  // The pilasters stop at the two moulded courses. The rake follows the surveyed gable.
  const shape = shapeOf(nave, ground)
  const y = (p: P2) => shape.eave + lift(shape.planes, p) - base
  const ridge = shape.top - base
  for (const sign of [-1, 1]) {
    const x = sign * (half - .28), end = y(sign < 0 ? a : b)
    front.block('trim', x, -1.32, .51, 5.3, .11)
    front.block('trim', x, 4.93, .53, 6.19, .12)
    for (const h of [3.76, 11]) {
      block('stone', x, h, .59, .13, .18)
      block('stone', x, h + .13, .68, .09, .24)
    }
    block('stone', x, end, .42, .32, .16, -.26)
    oval('stone', x, end + .44, .1, .16, .15)
    for (const [low, h, d] of [[-.31, .28, .14], [-.03, .11, .26], [.08, .08, .32]]) {
      const tip = sign * half
      relief('trim', [[0, ridge + low], [tip, end + low], [tip, end + low + h], [0, ridge + low + h]], d, -.11)
    }
  }
  front.block('trim', 0, 4, width, .81, .14)
  for (const [h, d] of [[3.97, .21], [4.1, .22], [4.63, .22], [4.76, .3], [4.88, .34], [11.16, .21], [11.27, .16]])
    block('stone', 0, h, width + .08, .1, d)
  for (let i = -10; i <= 10; i++) {
    panel('stone', .43 * i, 4.21, .1, .41, .18)
    oval('joint', .43 * i + .21, 4.4, .05, .07, .19, 8)
  }
  front.oval('stone', 0, 12.25, .6, .59, .05)
  front.oval('shade', 0, 12.25, .51, .5, .08)
  panel('stone', 0, 8.07, 1.91, 2.88, .06)
  panel('shade', 0, 8.21, 1.54, 2.57, .09)
  panel('glass', 0, 8.3, 1.39, 2.38, .11)
  for (const x of [-.22, .22]) panel('wood', x, 8.3, .045, 2.38, .14)
  panel('wood', 0, 9.5, 1.44, .055, .15)
  block('stone', 0, 8.06, 1.98, .11, .2)

  panel('shade', 0, 0, 1.7, 3.6, .04, .85)
  panel('wood', 0, 0, 1.52, 3.46, .06, .76)
  for (let i = -4; i <= 4; i++) {
    const x = .16 * i
    panel('shade', x, .01, .012, 2.68 + Math.sqrt(.76 ** 2 - x ** 2), .08)
  }
  panel('shade', 0, 1.94, 1.51, .025, .09)
  panel('shade', 0, 0, .036, 3.45, .09)
  for (const sign of [-1, 1]) {
    front.block('stone', sign * 1.12, 0, .43, 3.85, .17)
    block('stone', sign * 1.12, 0, .56, .26, .23)
    block('trim', sign * .89, .14, .15, 2.61, .22)
    block('stone', sign * .91, 2.68, .26, .1, .26)
    block('stone', sign * 1.12, 3.7, .58, .13, .25)
    oval('bronze', sign * .12, 1.24, .038, .049, .1, 8)
    // Swept stone shoulders around the fluted shell.
    const curve = [[.53, 5.84], [.79, 5.74], [1.03, 5.54], [1.31, 5.22], [1.57, 5.07], [1.82, 5.03]]
    for (let i = 1; i < curve.length; i++) {
      const [u, v] = curve[i - 1], [w, h] = curve[i]
      relief('stone', [[u * sign, v], [w * sign, h], [w * sign, h + .17], [u * sign, v + .17]], .38, .1)
    }
    oval('trim', sign * .52, 5.83, .14, .14, .4)
    oval('stone', sign * .52, 5.83, .07, .07, .42)
  }
  arch('trim', 0, 2.75, .81, .14, .22, .04)
  arch('stone', 0, 2.75, .95, .09, .17, .03)
  block('stone', 0, 3.83, 2.94, .15, .29)
  block('stone', 0, 4.83, 3.62, .18, .42)
  for (let i = -4; i <= 4; i++) {
    const p = (t: number): P2 => [.54 * Math.sin(t * .29), 5.5 + .83 * Math.cos(t * .29)]
    relief(i % 2 ? 'trim' : 'stone', [[0, 5.45], p(i - .48), p(i + .48)], .31, .12)
  }

  const side = facciata(k, b, c, base)
  for (const x of [-5.5, 0, 5.55]) {
    side.panel('stone', x, 8.46, 1.26, 2.26, .04)
    side.panel('shade', x, 8.62, .94, 1.98, .07)
    side.block('stone', x, 10.58, 1.38, .19, .11)
    side.block('trim', x, 8.44, 1.27, .09, .14)
  }
  side.block('joint', 0, 11.46, side.width, .1, .16)
  side.block('stone', 0, 11.29, side.width, .17, .11)
  for (const x of [-7.3, 1, 8]) side.block('bronze', x, -1, .08, 12.5, .15)
  side.panel('bronze', 0, 7.18, side.width, .025, .07)
  const wing = facciata(k, aisle.ring[2], a, base)
  wing.panel('stone', .34, -1.4, 1.91, 3.35, .08, .22)
  wing.panel('wood', .34, -1.4, 1.46, 3.08, .12, .18)
  for (const sign of [-1, 1]) {
    wing.block('stone', .34 + sign * .82, -1.6, .18, 3.34, .18)
    const x = .34 + sign * .76
    wing.relief('stone', [[.34, 1.65], [.34, 1.89], [x, 1.35], [x, 1.11]], .19, .13)
  }
  wing.panel('stone', .43, 3.72, 1.22, 1.57, .04, .6)
  wing.panel('shade', .43, 3.84, 1, 1.32, .07, .5)
  wing.panel('glass', .43, 3.94, .72, 1.06, .09, .36)
  wing.panel('bronze', .43, 3.9, .06, 1.15, .12)
  wing.block('trim', -1.3, -3, .46, 8.8, .14)

  const bell = part(tower).ring, eave = 351.17, cap = offset(bell, .16)
  k.prism('trim', bell, (x, z) => ground(x, z) - 1, eave)
  k.band('stone', bell, 348.12, 348.42, .15)
  k.band('joint', bell, 348.37, 348.48, .2)
  const peak: P3 = [-77.22, 353.1, 462.51]
  bell.forEach((p, i) => {
    const j = (i + 1) % 4, wall = facciata(k, bell[j], p, 348.48)
    wall.panel('brick', 0, 0, 1.54, 2.51, .05, .77)
    wall.panel('shade', 0, .02, 1.2, 2.26, .08, .6)
    for (const x of [-.58, .58]) wall.block('brick', x, .01, .09, 1.68, .15)
    wall.panel('wood', 0, .08, .91, 1.93, .1, .45)
    wall.panel('shade', 0, .04, .06, 2.02, .13)
    wall.panel('shade', 0, 1.15, 1.02, .08, .13)
    facciata(k.details, bell[j], p, 348.48).arch('brick', 0, 1.68, .6, .2, .14, .03, 11, .035)
    for (const x of [-.96, .96]) wall.block('trim', x, 0, .22, 2.68, .11)
    k.face('slate', [0, 1, 0], [cap[i][0], eave, cap[i][1]], [cap[j][0], eave, cap[j][1]], peak)
  })
  k.cap('slate', cap, eave, [], true)
  obstacles.push({ ring: cap, top: peak[1] })

  return { object: k.build({
    lime: intonaco(0xd8cdb3), trim: intonaco(0xe4ddca), base: paint(0xb4a990), stone: paint(0xc3b69e, 'stone'), tiles: paint(0x997d6b, 'tiles'),
    basalt: paint(0x676059, 'stone'), joint: paint(0x776b5e), glass: paint(0x444348, 'smooth'),
    wood: paint(0x432822, 'smooth'), shade: paint(0x251d1b, 'smooth'), bronze: paint(0x725345, 'smooth'),
    brick: paint(0x9d6450, 'stone'), slate: paint(0x737a7c, 'smooth'),
  }), obstacles }
}

export default { name: 'san-giovanni-centro', replace: [body, tower], build } satisfies Place
