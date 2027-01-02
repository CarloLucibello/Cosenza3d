import { Box3, IcosahedronGeometry, Matrix4 } from 'three'
import type { Point } from '../geo.ts'
import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import block from '../corso/bruzi.ts'
import { accendi } from '../lampade.ts'
import { facciata, FacadeKit } from './facciata.ts'
import { paint } from './kit.ts'
import { poster, sign } from './ovest/insegne.ts'

const build: Place['build'] = (ground, _, mobile) => {
  const model = palazzi([block], ground, mobile, false, undefined, { signs: false, stone: false })
  const corner = block.palazzi.find(p => p.name.startsWith("Palazzo d'angolo Corso Mazzini - Viale Trieste"))!
  const { ring } = corner, level = ring.reduce((s, p) => s + ground(...p), 0) / ring.length
  const corso: [Point, Point] = [ring[3], ring[0]], k = new FacadeKit(mobile), f = facciata(k, ...corso, level), y = corner.ground
  const near = facciata(k.details, ...corso, level)
  f.block('pietra', 0, y - .21, 4.74, .22, 1.05)
  f.block('pietra', 0, y, 4.5, .15, 1, .77)
  f.block('pietra', 0, y + .86, 4.5, .13, 1, .77)
  for (let i = -10; i <= 10; i++) {
    const x = .217 * i
    near.block('pietra', x, y + .15, .12, .71, .94, .81)
    near.block('pietra', x, y + .25, .16, .21, .97, .78)
  }
  for (const s of [-1, 1]) {
    f.block('pietra', s * 2.16, y, .21, .98, 1)
    for (const x of [.88, 1.86]) near.block('pietra', s * x, y - .57, .25, .37, .82)
    near.block('ferro', s * 2.09, 3.13, .08, .08, .52)
    const [x, z] = f.at(s * 2.09, .49)
    k.details.add('vetro', new IcosahedronGeometry(.215, 1), new Matrix4().setPosition(x, level + 3.4, z))
    accendi('globe', [x, level + 3.4, z], { radius: 8, strength: .8 })
  }
  // Viale Trieste, C3D-1D170BAF foto 3-5: signs hung between the arches, s in metres from the east end of each front.
  const viale = (from: Point, to: Point, s: number, width: number, text: string, color: string) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]), t = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
    const x = from[0] + t[0] * s, z = from[1] + t[1] * s
    sign(model.object, [x - t[1] * .14, z + t[0] * .14], [-t[1], t[0]], ground(x, z) + 3.1, width, 1, text, color)
  }
  viale([-221.15, -567.36], [-264.87, -549.62], 12.3, 3, 'BRICOOK', '#1f1f21')
  viale([-221.15, -567.36], [-264.87, -549.62], 19, 3.1, 'SCARNATI', '#c03222')
  viale([-201.25, -575.44], [-221.15, -567.36], 9, 2.7, 'AVIS', '#1f78bd')
  // Painted frieze, archivolts and paired consoles under the eaves of both fronts (C3D-1D170BAF foto 2-6).
  const arches = (name: string, side = 1) => {
    const { shops = '', shopWidths = [] } = block.palazzi.find(p => p.name.startsWith(name))!.sides![side], total = shopWidths.reduce((a, b) => a + b, 0)
    return [...shops].flatMap((kind, i) => 'AQH'.includes(kind) ? [(shopWidths.slice(0, i).reduce((a, b) => a + b, 0) + shopWidths[i] / 2) / total] : [])
  }
  for (const [from, to, axes, consoles, ring, corbel, painted] of [
    [[-201.25, -575.44], [-221.15, -567.36], arches('Palazzo arancio di Viale Trieste'), [.5, 3.6, 7.2, 10.75, 14.3, 17.9, 21], 'fregio', 'mensola', true],
    [[-221.15, -567.36], [-264.87, -549.62], arches("Palazzo d'angolo Corso Mazzini - Viale Trieste", 3), [.5, 6.5, 12.3, 19, 25.65, 31.35, 36.65, 41.95, 46.7], 'conci', 'mensola2', false],
  ] as [Point, Point, number[], number[], string, string, boolean][]) {
    const level = (ground(...from) + ground(...to)) / 2, g = facciata(k.details, from, to, level), x = (s: number) => s - g.width / 2, top = 4.8 + 2 * 4.545
    for (const s of axes) g.arch(ring, x(s * g.width), 2.2, 1.28, .42, .09, 0, 12)
    for (const s of consoles) for (const d of [-.28, .28]) {
      g.block(corbel, x(s) + d, top - .95, .2, .82, .3)
      g.block(corbel, x(s) + d, top - .42, .2, .3, .55)
    }
    if (!painted) continue
    g.panel('fregio', 0, 8.62, g.width, .5, .03)
    for (let s = .3; s < g.width; s += .6) g.oval('fregio2', x(s), 8.87, .2, .15, .05, 8)
    g.panel('fregio', 0, top - 1.18, g.width, .16, .03)
  }
  // Grey protective nets hang over the ground-floor cornice, under the string course and under the eaves of the old palazzo (C3D-1D170BAF foto 4-6).
  {
    const from: Point = [-221.15, -567.36], to: Point = [-264.87, -549.62], length = Math.hypot(to[0] - from[0], to[1] - from[1]), u: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
    for (let s = .2; s < 25.7; s += 6.3) {
      const w = Math.min(6.3, 25.7 - s), m: Point = [from[0] + u[0] * (s + w / 2), from[1] + u[1] * (s + w / 2)]
      const g = facciata(k.details, [m[0] - u[0] * w / 2, m[1] - u[1] * w / 2], [m[0] + u[0] * w / 2, m[1] + u[1] * w / 2], ground(...m))
      for (const [y, h, d] of [[4.55, .34, .3], [8.92, .4, .24], [13.15, .42, .3]]) g.block('telo', 0, y, w, h, d, .06)
    }
  }
  // Street furniture and signs on the east side of the square, C3D-102EAAFD foto 1 and 9: pot boxes with shrubs on the pavement, the tobacconist's sign on the first floor of the tower and the green cross.
  const west: [Point, Point] = [[-177.3, -386.82], [-161.44, -341.62]]
  const along = ([a, b]: [Point, Point], s: number) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: a[0] + (b[0] - a[0]) * s / l, z: a[1] + (b[1] - a[1]) * s / l, t: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as Point } }
  const planter = (front: [Point, Point], s: number, outward: Point, wide = 1.1) => {
    const { x, z, t } = along(front, s), [px, pz] = [x + outward[0] * .5, z + outward[1] * .5], g = facciata(k.details, [px - t[0], pz - t[1]], [px + t[0], pz + t[1]], ground(px, pz))
    g.block('cemento', 0, 0, wide, .5, .5); g.block('verde', 0, .5, wide - .25, .4, .38)
  }
  for (const s of [6, 12, 18.5, 27, 35, 43]) planter(west, s, [-.9416, .3366])
  {
    const { x, z } = along(west, 17.8), out: Point = [-.9416, .3366]
    sign(model.object, [x + out[0] * .2, z + out[1] * .2], out, ground(x, z) + 5.3, 2.4, .8, 'BAR TABACCHI', '#244a96')
    const c = along(west, 30.5)
    poster(model.object, [c.x - .9416 * .2, c.z + .3366 * .2], [-.9416, .3366], ground(c.x, c.z) + 4.6, 1.3, 1.3, 'croce-verde', null, (g, w, h) => {
      g.fillStyle = '#21c465'; g.fillRect(w * .36, h * .08, w * .28, h * .84); g.fillRect(w * .08, h * .36, w * .84, h * .28)
    }, 192, true)
  }
  const balcony = k.build({ pietra: paint(0xdac6a0), ferro: paint(0x443e37, 'smooth'), vetro: paint(0xe4ddca, 'smooth'), verde: paint(0x4d6b3c, 'smooth'), cemento: paint(0x9c9990, 'smooth'), telo: paint(0x8d877e, 'smooth'), mensola: paint(0x8c5446, 'smooth'), fregio: paint(0xb9826a, 'smooth'), fregio2: paint(0xe2c79d, 'smooth'), conci: paint(0xbfae8c), mensola2: paint(0x8b7c66) })
  balcony.userData = { zone: new Box3().setFromObject(balcony), range: mobile ? 145 : 390 }
  model.object.add(balcony)
  return model
}

export default { name: 'corso-bruzi', replace: block.replace, build } satisfies Place
