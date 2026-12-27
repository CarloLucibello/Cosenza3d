import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, offset, paint, type P2, type P3 } from '../kit.ts'
import { poster } from './insegne.ts'

// Parish church of San Giuseppe Sposo di Maria, Serra Spiga (opened 1987), in prefabricated ribbed panels.
// u runs along the nave towards the entrance (ESE), v to its right (SSW). Heights from the 2009 LiDAR.
const f = frame(-1573, -2100, 108.5)
const NAVE: P2[] = [[-12.5, -8.6], [16.2, -8.2], [21.2, -2.6], [21.2, 4], [15.5, 8.4], [-12.4, 8], [-16, 6.2], [-18, 3.2], [-18, -3.6], [-15.6, -6.8]]
const APSE: P2[] = [[-12, -9], [-17.8, -14.3], [-24.2, -9.1], [-24.5, 7.9], [-18.9, 13.3], [-12, 7.9]]
const NORTH: P2[] = [[-7, -8], [-0.4, -14.4], [5.2, -14.1], [10.5, -8]]
const SOUTH: P2[] = [[9.6, 8], [4, 14], [-1.5, 13.9], [-6.5, 7.7]]
const world = (r: P2[]) => r.map(p => f.p2(...p))

function build(ground: Ground, mobile: boolean, signs: THREE.Group) {
  const kit = new Kit(), obstacles: Obstacle[] = []
  const low = (x: number, z: number) => ground(x, z) - 1
  const g = ground(...f.p2(23, .7))
  const solid = (ring: P2[], top: number) => obstacles.push({ ring, top })

  /** Hexahedron from two quads (bottom, top), for the leaning and sloping pieces. */
  const hull = (m: string, b: P3[], t: P3[]) => {
    const mid = [...b, ...t].reduce((s, p) => s.map((v, i) => v + p[i] / 8) as P3, [0, 0, 0] as P3)
    const face = (q: P3[]) => kit.face(m, q.reduce((s, p) => s.map((v, i) => v + (p[i] - mid[i]) / 4) as P3, [0, 0, 0] as P3), ...q)
    face(b); face(t)
    for (let i = 0; i < 4; i++) face([b[i], b[(i + 1) % 4], t[(i + 1) % 4], t[i]])
  }
  const box = (m: string, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => {
    const q = (y: number) => [f.p3(u0, y, v0), f.p3(u1, y, v0), f.p3(u1, y, v1), f.p3(u0, y, v1)]
    hull(m, q(y0), q(y1))
  }

  /** White panel walls with their vertical ribs and coping. */
  const panels = (ring: P2[], top: number) => {
    kit.walls('panel', ring, low, top)
    kit.band('white', ring, top - .18, top + .06, .16)
    if (mobile) return
    const out = offset(ring, .1)
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 1.25)
      const da = [out[i][0] - a[0], out[i][1] - a[1]], db = [out[(i + 1) % ring.length][0] - b[0], out[(i + 1) % ring.length][1] - b[1]]
      for (let k = 0; k < n; k++) {
        const t = (k + .5) / n, w = .17 / l
        const at = (s: number, proud: number): P2 => [a[0] + (b[0] - a[0]) * s + (da[0] + (db[0] - da[0]) * s) * proud, a[1] + (b[1] - a[1]) * s + (da[1] + (db[1] - da[1]) * s) * proud]
        const q: P2[] = [at(t - w, 0), at(t - w / 2, 1), at(t + w / 2, 1), at(t + w, 0)]
        for (let j = 0; j < 3; j++) kit.face('white', [da[0], 0, da[1]],
          [q[j][0], low(...q[j]), q[j][1]], [q[j + 1][0], low(...q[j + 1]), q[j + 1][1]], [q[j + 1][0], top - .18, q[j + 1][1]], [q[j][0], top - .18, q[j][1]])
      }
    })
  }
  /** Opening on the wall from a to b (local points), `w` metres wide at fraction t. */
  const opening = (m: string, a: P2, b: P2, t: number, w: number, y0: number, y1: number, lift = .16) => {
    const [p, q] = [f.p2(...a), f.p2(...b)], l = Math.hypot(q[0] - p[0], q[1] - p[1])
    const at = (s: number): P2 => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]
    const mid = at(.5), c = f.p2(0, 0), n: P2 = [(q[1] - p[1]) / l, (p[0] - q[0]) / l]
    const s = Math.sign(n[0] * (mid[0] - c[0]) + n[1] * (mid[1] - c[1]))
    kit.panel(m, at(t - w / 2 / l), at(t + w / 2 / l), g + y0, g + y1, [n[0] * s, n[1] * s], lift)
  }

  // Nave: flat metal roof inside the parapet, crossed by white ribs.
  const nave = world(NAVE), deck = g + 8.5
  panels(nave, g + 9)
  kit.cap('metal', nave, deck)
  solid(nave, g + 9.1)
  const span = (u: number) => {
    const vs = NAVE.flatMap(([au, av], i) => {
      const [bu, bv] = NAVE[(i + 1) % NAVE.length]
      return (au > u) !== (bu > u) ? [av + (bv - av) * (u - au) / (bu - au)] : []
    })
    return [Math.min(...vs) + .15, Math.max(...vs) - .15]
  }
  for (let u = -12.6; u < 17; u += 2.65) {
    const [v0, v1] = span(u)
    box('white', u - .17, u + .17, v0, v1, deck - .05, deck + .22)
  }
  // Clerestory on both flanks, and the tall slit near the front.
  for (const s of [-1, 1]) {
    const a: P2 = [-12.4, s * 8.1], b: P2 = [15.6, s * 8.35]
    for (let i = 0; i < 7; i++) {
      const t = (7.2 + i * 2.35) / 28
      opening('white', a, b, t, 1.15, 5.95, 7.3, .14)
      opening('glass', a, b, t, .9, 6.05, 7.15, .18)
    }
  }
  opening('glass', [15.5, 8.4], [21.2, 4], .45, .7, 1.2, 7.6)

  // Five-sided wrap at the west end: two floors of rooms under a folded standing-seam roof.
  const apse = world(APSE)
  panels(apse, g + 6.6)
  const inner = world([[-13, -7.6], [-16.6, -9.6], [-19.6, -6], [-19.8, 5.4], [-17.2, 8.6], [-13, 7]])
  for (let i = 0; i < apse.length - 1; i++) {
    const [a, b, c, d] = [apse[i], apse[i + 1], inner[i + 1], inner[i]]
    const p = (q: P2, y: number): P3 => [q[0], y, q[1]]
    kit.face('metal', [0, 1, 0], p(a, g + 6.35), p(b, g + 6.35), p(c, g + 7.15), p(d, g + 7.15))
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.3)
    for (let k = 1; k <= n && !mobile; k++) {
      const t = (k - .5) / n
      const e: P2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], h: P2 = [d[0] + (c[0] - d[0]) * t, d[1] + (c[1] - d[1]) * t]
      const w: P2 = [(b[0] - a[0]) / n * .025, (b[1] - a[1]) / n * .025]
      kit.face('white', [0, 1, 0], p([e[0] - w[0], e[1] - w[1]], g + 6.41), p([e[0] + w[0], e[1] + w[1]], g + 6.41), p([h[0] + w[0], h[1] + w[1]], g + 7.21), p([h[0] - w[0], h[1] - w[1]], g + 7.21))
    }
    // Hip flashing where the roof folds.
    kit.face('white', [0, 1, 0], p(a, g + 6.42), p(d, g + 7.22), p([d[0] + .3, d[1] + .3], g + 7.22), p([a[0] + .35, a[1] + .35], g + 6.42))
  }
  kit.cap('metal', inner, g + 7.15)
  solid(apse, g + 7.3)
  for (let i = 0; i < APSE.length - 1; i++) {
    const a = APSE[i], b = APSE[i + 1], n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.8)
    for (let k = 0; k < n; k++) for (const y of [1.2, 4]) opening('glass', a, b, (k + .5) / n, .9, y, y + 1.1)
  }

  // Low side chapels with flat white roofs; the southern one has the side door under a small canopy.
  for (const side of [NORTH, SOUTH]) {
    const ring = world(side)
    panels(ring, g + 4.6)
    kit.cap('white', ring, g + 4.4)
    solid(ring, g + 4.7)
  }
  opening('door', SOUTH[0], SOUTH[1], .42, 1.3, 0, 2.5)
  opening('white', SOUTH[0], SOUTH[1], .42, 2, 2.6, 2.95, .55)
  opening('glass', SOUTH[2], SOUTH[3], .5, 1, 1.4, 2.6)

  // Front: two splayed white blades, two brick piers, the open belfry with the cross.
  const C = .7, U0 = 20.9, U1 = 23.4
  for (const s of [-1, 1]) {
    const q = (inner: number, outer: number, u1: number, y: number) =>
      [f.p3(U0, y, C + s * inner), f.p3(u1, y, C + s * inner), f.p3(u1, y, C + s * outer), f.p3(U0, y, C + s * outer)]
    hull('white', q(2.5, 3.7, U1 + .15, g - 1), q(2.4, 3.05, U1 + .4, g + 12.9))
    box('brick', U0 + .5, U1 - .15, C + (s < 0 ? -2.5 : 1.1), C + (s < 0 ? -1.1 : 2.5), g - 1, g + 12.45)
  }
  // Sloping cap, higher at the front.
  const cap = (y: number, h: number) => [f.p3(U0 - .1, y, C - 3.05), f.p3(U1 + .55, y + h, C - 3.05), f.p3(U1 + .55, y + h, C + 3.05), f.p3(U0 - .1, y, C + 3.05)]
  hull('white', cap(g + 12.45, .45), cap(g + 12.85, .5))
  // Centre bay: door, name, window, then the open slot.
  box('panel', U0, U0 + .6, C - 1.1, C + 1.1, g - 1, g + 8.9)
  box('white', U0 + .5, U1 - .2, C - 1.1, C + 1.1, g + 3.8, g + 4.4)
  box('white', U0 + .5, U1 - .5, C - 1.1, C + 1.1, g + 7.6, g + 8.9)
  const origin = f.p2(0, 0), ahead = f.p2(1, 0).map((x, i) => x - origin[i]) as P2
  const front = (m: string, w: number, y0: number, y1: number, lift: number, v = C) => {
    kit.panel(m, f.p2(U0 + .6, v - w / 2), f.p2(U0 + .6, v + w / 2), g + y0, g + y1, ahead, lift)
  }
  front('door', 2.05, 0, 3.05, .06)
  front('glass', 1.3, .05, 2.5, .09)
  front('glass', 1.95, 4.45, 7.5, .06)
  // Figures of the stained glass and its leading.
  front('brick', .45, 4.7, 6.3, .09, C - .35); front('panel', .4, 6.3, 6.8, .1, C - .35)
  front('metal', .55, 4.7, 5.9, .09, C + .4); front('panel', .32, 5.9, 6.35, .1, C + .4)
  for (const y of [5.4, 6.5]) front('metal', 1.95, y, y + .05, .12)
  for (const v of [-.62, 0, .62]) front('metal', .05, 4.45, 7.5, .13, C + v)
  const lettering = f.p3(U0 + .72, g + 3.42, C)
  poster(signs, [lettering[0], lettering[2]], ahead, lettering[1], 2.15, .7, 'san-giuseppe', '#f1eee6', (g, w, h) => {
    g.fillStyle = '#2d2620'
    g.font = 'italic bold ' + Math.floor(h * .36) + 'px serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    ;['Comunità Parrocchiale', 'San Giuseppe Sposo di Maria'].forEach((line, i) => g.fillText(line, w / 2, h * (i + .5) / 2, w * .97))
  })
  box('cross', U1 - .3, U1 - .08, C - .13, C + .13, g + 7.7, g + 12.6)
  box('cross', U1 - .3, U1 - .08, C - 1.5, C + 1.5, g + 11.1, g + 11.36)
  solid(f.rect(U0, U1 + .4, C - 3.6, C + 3.6), g + 13.4)

  // Dark steps before the door.
  for (let i = 0; i < 4; i++) {
    const u = U1 + .5 + i * .38, y = g + .64 - i * .16
    box('metal', U1 - 1.6, u, C - 3.4 - i * .1, C + 3.4 + i * .1, g - 1, y)
  }
  obstacles.push({ ring: f.rect(U1, U1 + 1.7, C - 3.6, C + 3.6), top: g + .4, tread: true })

  return { kit, obstacles }
}

const place: Place = {
  name: 'Chiesa di San Giuseppe',
  replace: ['c85888f7949d4eaa-0'],
  build(ground, _buildings, mobile) {
    const signs = new THREE.Group()
    const { kit, obstacles } = build(ground, mobile, signs)
    const object = kit.build({
      panel: paint(0xd9d7cf), white: paint(0xecebe5, 'smooth'), metal: paint(0x6f7272, 'smooth'),
      brick: paint(0xd39480), glass: paint(0x2b3a4a, 'smooth'), door: paint(0x6b3f2c, 'smooth'), cross: paint(0xa0674a, 'smooth'),
    })
    if (signs.children.length) object.add(...signs.children)
    return { object, obstacles }
  },
}
export default place
