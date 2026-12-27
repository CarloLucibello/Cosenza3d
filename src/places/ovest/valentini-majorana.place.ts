import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type Frame, type P2, type P3 } from '../kit.ts'
import { poster, sign } from './insegne.ts'

// IIS Valentini-Majorana, Castrolibero: two four-storey wings in a V with a vaulted green hall between them.
// Frames have u along the facade and v positive towards the forecourt (about south). Levels are absolute, from the LiDAR.
const L = [259.6, 262.7, 265.8], BOX = 268.9, TOP = 271.3, EAVE = 270.4, RIDGE = 271.7, TERRACE = 267, ANNEX = 260.2
const RIDGE_HALL = 267.1, HALF = 19

function build(ground: Ground, mobile: boolean) {
  const kit = new Kit(), obstacles: Obstacle[] = [], signs = new THREE.Group()
  const west = frame(-2468.03, -2678.95, 72.2), east = frame(-2393.48, -2710.47, 51.3), hall = frame(-2404, -2695, 155)

  const base = (x: number, z: number) => ground(x, z) - 1
  const box = (m: string, f: Frame, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, cap = m) => {
    const r = f.rect(u0, u1, v0, v1)
    kit.walls(m, r, y0, y1); kit.cap(cap, r, y1); kit.cap(m, r, y0, [], true)
  }
  const post = (m: string, f: Frame, u0: number, u1: number, v0: number, v1: number, y1: number) => {
    const r = f.rect(u0, u1, v0, v1)
    kit.walls(m, r, base, y1); kit.cap(m, r, y1)
  }
  const solid = (ring: P2[], top: number, overhead = false) => obstacles.push({ ring, top, overhead })
  const normal = (a: P2, b: P2, inside: P2): P2 => {
    const n: P2 = [b[1] - a[1], a[0] - b[0]]
    return n[0] * (a[0] - inside[0]) + n[1] * (a[1] - inside[1]) < 0 ? [-n[0], -n[1]] : n
  }

  /** Ribbon windows over red spandrels on the wall from a to b, up to `top`. */
  const ribbons = (a: P2, b: P2, out: P2, top: number, ground0 = true) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length < 1.5) return
    const p = (t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    const panes = Math.max(1, Math.round(length / 1.25))
    const window = (y0: number, y1: number) => {
      kit.panel('glass', a, b, y0, y1, out, .06)
      if (mobile) return
      for (let i = 0; i <= panes; i++) {
        const t = i / panes, w = .035 / length
        kit.panel('white', p(Math.max(0, t - w)), p(Math.min(1, t + w)), y0, y1, out, .1)
      }
      kit.panel('white', a, b, y1 - .5, y1 - .43, out, .11)
    }
    const sill = Math.max(ground(...a), ground(...b), ground(...p(.5))) + .35
    if (ground0 && L[0] - sill > 1.2) window(sill, L[0] - .1)
    L.forEach((y, i) => {
      if (y + .5 < sill || y >= top) return
      kit.panel('red', a, b, y, Math.min(top, y + 1.6), out, .08)
      const head = Math.min(top - .2, i === 2 ? BOX : L[i + 1])
      if (head - y > 2.3) window(Math.max(y + 1.6, sill), head)
    })
  }

  /** The front of a wing: bays between concrete fins, each closed at the top by a grey box. */
  const front = (f: Frame, edges: number[], v: number) => {
    edges.slice(1).forEach((u1, i) => {
      const u0 = edges[i]
      ribbons(f.p2(u0 + .35, v), f.p2(u1 - .35, v), normal(f.p2(u0, v), f.p2(u1, v), f.p2(u0, v - 5)), BOX)
      box('panel', f, u0 + .8, u1 - .8, v - .1, v + 1.15, BOX, TOP)
      solid(f.rect(u0 + .8, u1 - .8, v - .1, v + 1.15), TOP, true)
    })
    for (const u of edges) post('concrete', f, u - .35, u + .35, v - .1, v + .7, TOP - .6)
  }

  /** Open concrete frames standing on a terrace. */
  const pergola = (f: Frame, edges: number[], v0: number, v1: number) => {
    const y = 269.9
    for (const u of edges) {
      post('concrete', f, u - .3, u + .3, v1 - .4, v1 + .4, y + .4)
      box('concrete', f, u - .2, u + .2, v0, v1 - .4, y, y + .4)
      solid(f.rect(u - .3, u + .3, v0, v1 + .4), y + .4, true)
    }
    box('concrete', f, edges[0], edges.at(-1)!, v1 - .2, v1 + .2, y, y + .4)
    solid(f.rect(edges[0], edges.at(-1)!, v1 - .2, v1 + .2), y + .4, true)
  }

  /** A block with plain walls, ribbons on the listed sides and an optional flat top. */
  const block = (f: Frame, local: P2[], top: number, sides: number[], cap?: string) => {
    const ring = local.map(([u, v]) => f.p2(u, v))
    const c: P2 = [ring.reduce((s, p) => s + p[0] / ring.length, 0), ring.reduce((s, p) => s + p[1] / ring.length, 0)]
    kit.walls('concrete', ring, base, top)
    for (const i of sides) ribbons(ring[i], ring[(i + 1) % ring.length], normal(ring[i], ring[(i + 1) % ring.length], c), top)
    if (cap) kit.cap(cap, ring, top)
    return ring
  }
  const parapet = (ring: P2[], y: number) => {
    kit.walls('white', ring, y - .1, y + .9); kit.walls('white', ring, y, y + .9, true)
  }
  const fins = (f: Frame, edges: number[], v: number, out: number, top: number) => {
    for (const u of edges) post('concrete', f, u - .3, u + .3, Math.min(v, v + out), Math.max(v, v + out), top)
  }

  // Metal roof with standing seams; `hip0`, `hip1` as in Kit.roof.
  const metal = (f: Frame, u0: number, u1: number, v0: number, v1: number, hip0: number, hip1: number) => {
    kit.roof('roof', 'concrete', f, [u0, u1, v0, v1], EAVE, RIDGE, { hip0, hip1, over: .3 })
    if (mobile) return
    const mid = (v0 + v1) / 2
    for (let u = u0 + Math.max(hip0, 2); u <= u1 - Math.max(hip1, 1); u += 3.6) for (const v of [v0, v1]) {
      const a = f.p3(u - .06, EAVE + .07, v), b = f.p3(u + .06, EAVE + .07, v)
      kit.face('white', [0, 1, 0], a, b, f.p3(u + .06, RIDGE + .07, mid), f.p3(u - .06, RIDGE + .07, mid))
    }
  }

  // Stair lantern on the ridge.
  const lantern = (f: Frame, u: number, v: number) => {
    box('concrete', f, u - 2.6, u + 2.6, v - 2, v + 2, EAVE - .5, 272.2)
    box('glass', f, u - 2.3, u + 2.3, v - 1.75, v + 1.75, 272.2, 273)
    box('white', f, u - 2.7, u + 2.7, v - 2.1, v + 2.1, 273, 273.3)
    solid(f.rect(u - 2.7, u + 2.7, v - 2.1, v + 2.1), 273.3)
  }

  // Glazed stair tower: a cylinder with a concrete ring at each floor.
  const tower = (f: Frame, u: number, v: number, r: number, top: number) => {
    const [x, z] = f.p2(u, v), y0 = ground(x, z) - 1
    const drum = (m: string, radius: number, from: number, to: number) =>
      kit.add(m, new THREE.CylinderGeometry(radius, radius, to - from, mobile ? 10 : 18), new THREE.Matrix4().makeTranslation(x, (from + to) / 2, z))
    drum('glass', r, y0, top - 1.3)
    for (const y of [...L, BOX]) if (y < top - 1.4) drum('concrete', r + .1, y - .2, y + .2)
    drum('concrete', r + .1, top - 1.3, top)
    const ring = Array.from({ length: 10 }, (_, i): P2 => [x + Math.cos(i * Math.PI / 5) * (r + .1), z + Math.sin(i * Math.PI / 5) * (r + .1)])
    if (!mobile) for (const [px, pz] of ring) kit.add('white', new THREE.BoxGeometry(.08, top - 1.3 - y0, .08),
      new THREE.Matrix4().makeTranslation(x + (px - x) * r / (r + .1), (y0 + top - 1.3) / 2, z + (pz - z) * r / (r + .1)))
    solid(ring, top)
  }

  // Western wing: three open bays on the lower west end, then three boxed bays on each side of the entrance tower.
  solid(block(west, [[-30, -19.8], [-4, -20.5], [-4, -22.6], [48, -23.6], [48, -.3], [-4, -.3], [-4, -9], [-30, -9]], EAVE, []), RIDGE)
  for (let u = -4; u < 47; u += 7.43) {
    const u1 = Math.min(48, u + 7.43)
    ribbons(west.p2(u + .3, -23.6), west.p2(u1 - .3, -23.6), normal(west.p2(u, -23.6), west.p2(u1, -23.6), west.p2(u, -10)), EAVE)
    fins(west, [u1], -23.5, -.5, EAVE)
  }
  ribbons(west.p2(-29.7, -20.2), west.p2(-4.5, -20.8), normal(west.p2(-30, -20), west.p2(-4, -20.6), west.p2(-17, -10)), EAVE)
  ribbons(west.p2(48, -23.3), west.p2(48, -9), normal(west.p2(48, -23), west.p2(48, -9), west.p2(30, -15)), EAVE)
  ribbons(west.p2(-30, -19.5), west.p2(-30, -9), normal(west.p2(-30, -19), west.p2(-30, -9), west.p2(-10, -15)), EAVE)
  ribbons(west.p2(-29.5, -9), west.p2(-4.5, -9), normal(west.p2(-30, -9), west.p2(-4, -9), west.p2(-17, -15)), EAVE, false)
  metal(west, -30, -3.7, -20.3, -9, 4, 0)
  metal(west, -4, 48, -23.4, -.5, 0, 7)
  lantern(west, 14, -11.5)

  solid(block(west, [[-30, -9], [-4, -9], [-4, -.4], [-30, -.4]], TERRACE, [2, 3], 'paving'), TERRACE)
  fins(west, [-30, -21.3, -12.7], -.4, .6, TERRACE + .2)
  pergola(west, [-30, -21.3, -12.7, -4.6], -9, -.4)
  front(west, [-4, 3.7, 11.3, 18.8], -.3)
  front(west, [25.6, 33.1, 40.6, 48], -.3)

  // Entrance: tiled stair wall with the Province banner, and the glazed tower beside it.
  post('tile', west, 18.8, 22.3, -.4, .5, TOP + .4)
  tower(west, 23.9, .2, 1.75, 272)
  banner(signs, west.p2(20.55, .56), normal(west.p2(18, .5), west.p2(23, .5), west.p2(20, -5)), 265.2, 1.5, 10.4)

  // Steps and doors of the entrance.
  const doors = normal(west.p2(10, -.3), west.p2(35, -.3), west.p2(20, -5))
  const floor = Math.max(...[12, 17, 22].map(u => ground(...west.p2(u, 1))))
  for (let i = 0; i < 3; i++) {
    const r = west.rect(12 + i * .4, 18.4 - i * .1, -.3, 2.2 - i * .5), top = floor + .16 * (i + 1)
    kit.walls('panel', r, base, top); kit.cap('panel', r, top)
    obstacles.push({ ring: r, top, tread: true })
  }
  for (const u of [13, 15.4, 27.5]) {
    const sill = u < 20 ? floor + .5 : ground(...west.p2(u + 1, -.3)) + .05
    kit.panel('white', west.p2(u, -.3), west.p2(u + 2, -.3), sill, sill + 2.6, doors, .13)
    for (const d of [.12, 1.05]) kit.panel('glass', west.p2(u + d, -.3), west.p2(u + d + .83, -.3), sill + .05, sill + 2.45, doors, .16)
  }

  // Rounded western end.
  const bow = block(west, [[-30, -18.5], [-33.5, -16.8], [-36, -13], [-36.8, -8.5], [-35.5, -4.6], [-32.5, -2.4], [-30, -2]], 265.2, [0, 1, 2, 3, 4, 5], 'paving')
  parapet(bow, 265.2); solid(bow, 266.1)
  // Second stair tower towards the hall.
  solid(block(west, [[48, -12], [50.6, -12], [50.6, -1.5], [48, -1.5]], 268, [], 'white'), 268)
  tower(west, 49.3, -1, 1.6, 269)

  // Low wing in front of the western end, with the name of the school.
  const annex = west.rect(-22.4, 0, -.4, 7.1)
  kit.walls('tile', annex, base, ANNEX); kit.cap('paving', annex, ANNEX); parapet(annex, ANNEX - .4); solid(annex, ANNEX + .5)
  const south = normal(west.p2(-22, 7.1), west.p2(0, 7.1), west.p2(-11, 0))
  for (let u = -20.5; u < -3; u += 4.4) kit.panel('glass', west.p2(u, 7.1), west.p2(u + 2.8, 7.1), 256.3, 258.4, south, .08)
  sign(signs, west.p2(-11, 7.28), south, 259.15, 12, .9, 'I.I.S. VALENTINI - MAJORANA', '#1d3f78')

  // Eastern wing.
  solid(block(east, [[-2.6, -22.4], [48, -21.4], [48, -8], [30, -8], [30, -.3], [0, -.3]], EAVE, []), RIDGE)
  for (let u = -2.4; u < 47; u += 8.4) {
    const v = (w: number) => -22.45 + (w + 2.6) / 50.6
    ribbons(east.p2(u + .3, v(u)), east.p2(u + 8.1, v(u + 8.4)), normal(east.p2(u, v(u)), east.p2(u + 8.4, v(u + 8.4)), east.p2(u, -10)), EAVE)
    fins(east, [u + 8.4], v(u + 8.4), -.55, EAVE)
  }
  ribbons(east.p2(-2.4, -21.8), east.p2(-.1, -.8), normal(east.p2(-2.6, -22.4), east.p2(0, -.3), east.p2(20, -10)), EAVE)
  ribbons(east.p2(48, -20.8), east.p2(48, -8.3), normal(east.p2(48, -21), east.p2(48, -8), east.p2(30, -15)), EAVE, false)
  ribbons(east.p2(30.5, -8), east.p2(47.5, -8), normal(east.p2(30, -8), east.p2(48, -8), east.p2(40, -15)), EAVE, false)
  metal(east, -2.4, 30, -22.4, -.5, 6, 0)
  metal(east, 30, 48, -21.8, -8, 0, 4)
  lantern(east, 17.5, -11.5)
  front(east, [0, 7.5, 15, 22.5, 30], -.3)

  solid(block(east, [[30, -8], [48, -8], [48, -.4], [30, -.4]], TERRACE, [1, 2], 'paving'), TERRACE)
  fins(east, [36, 42, 48], -.4, .6, TERRACE + .2)
  pergola(east, [30.5, 36, 42, 47.8], -8, -.4)

  const prow = block(east, [[48, -21.4], [51.6, -18], [52, -11], [55.4, -7.5], [55, -4], [52.5, -2.6], [48, -2.8]], 265.2, [0, 1, 2, 3, 4, 5], 'paving')
  parapet(prow, 265.2); solid(prow, 266.1)
  const terrace = east.rect(26.3, 48.4, -.3, 7)
  kit.walls('concrete', terrace, base, ANNEX); kit.cap('paving', terrace, ANNEX); parapet(terrace, ANNEX - .4); solid(terrace, ANNEX + .5)
  ribbons(east.p2(27, 7), east.p2(48, 7), normal(east.p2(26, 7), east.p2(48, 7), east.p2(36, 0)), L[0])

  // The two white domes at the north-eastern end.
  for (const [u, v, y] of [[43, -16, 271.3], [43, -5, TERRACE]]) {
    const [x, z] = east.p2(u, v), n = mobile ? 10 : 18
    kit.add('white', new THREE.CylinderGeometry(2.5, 2.5, 1.4, n), new THREE.Matrix4().makeTranslation(x, y + .5, z))
    kit.add('white', new THREE.SphereGeometry(2.35, n, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(x, y + 1.2, z))
    solid(Array.from({ length: 8 }, (_, i): P2 => [x + Math.cos(i * Math.PI / 4) * 2.5, z + Math.sin(i * Math.PI / 4) * 2.5]), y + 3.55)
  }

  // Low link behind the hall.
  const link: P2[] = [hall.p2(-18, 13), [-2409.9, -2726.8], hall.p2(-20, -11)]
  kit.walls('concrete', link, base, 258); kit.cap('tile', link, 258); solid(link, 258)

  vault(kit, hall, ground, mobile, solid)

  const object = kit.build({
    concrete: paint(0xd0d0ca), panel: paint(0xe4e2da), red: paint(0xc8605a), tile: paint(0x7d8782), white: paint(0xe9e8e3, 'smooth'),
    glass: paint(0x50687a, 'smooth'), roof: paint(0xd8dcde, 'smooth'),
    green: paint(0x2e5e4d, 'smooth'), paving: paint(0xc8a89a), wood: paint(0x5b3d30, 'smooth'),
  })
  object.add(signs)
  return { object, obstacles }
}

/** Piecewise linear interpolation of [v, u] pairs. */
const along = (line: P2[], v: number) => {
  const i = Math.max(1, line.findIndex(p => p[0] >= v))
  const [a, b] = [line[i - 1], line[i]]
  return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0])
}

/** The hall: a pointed vault of green metal, wider towards its curved and glazed southern front. */
function vault(kit: Kit, f: Frame, ground: Ground, mobile: boolean, solid: (ring: P2[], top: number) => void) {
  const north: P2[] = [[-HALF, 3], [-16.1, -9.6], [-11, -20], [13, -18], [16.4, -7], [HALF, 8]]
  const south: P2[] = [[-HALF, 18.2], [-11.4, 21], [-1.4, 23.4], [10, 23], [HALF, 21]]
  const roof = (v: number) => RIDGE_HALL - 8.1 * (Math.min(HALF, Math.abs(v)) / HALF) ** 1.75
  const stations = [-HALF, -16.1, -13.5, -11, -8, -4, 0, 4, 8, 10, 13, 16.4, HALF]
  const out = (du: number, dv: number): P3 => { const a = f.p3(du, 0, dv), o = f.p3(0, 0, 0); return [a[0] - o[0], 0, a[2] - o[2]] }
  const low = (u: number, v: number) => ground(...f.p2(u, v)) - 1
  const over = 1.6, up: P3 = [0, 1, 0]
  stations.slice(1).forEach((b, i) => {
    const a = stations[i], ya = roof(a), yb = roof(b)
    const na = along(north, a), nb = along(north, b), sa = along(south, a), sb = along(south, b)
    kit.face('green', up, f.p3(na - .3, ya, a), f.p3(sa + over, ya, a), f.p3(sb + over, yb, b), f.p3(nb - .3, yb, b))
    kit.face('wood', [0, -1, 0], f.p3(sa, ya - .06, a), f.p3(sa + over, ya - .06, a), f.p3(sb + over, yb - .06, b), f.p3(sb, yb - .06, b))
    kit.face('wood', out(1, 0), f.p3(sa + over, ya - .7, a), f.p3(sb + over, yb - .7, b), f.p3(sb + over, yb, b), f.p3(sa + over, ya, a))
    for (const [u0, u1, dir] of [[na, nb, -1], [sa, sb, 1]]) kit.face('red', out(dir, 0),
      f.p3(u0, low(u0, a), a), f.p3(u1, low(u1, b), b), f.p3(u1, yb - .03, b), f.p3(u0, ya - .03, a))
    solid([f.p2(na, a), f.p2(sa, a), f.p2(sb, b), f.p2(nb, b)], Math.max(ya, yb) + .2)
    // Curtain wall in the middle of the southern gable.
    if (a < -11 || b > 10) return
    const p0 = f.p2(sa, a), p1 = f.p2(sb, b), n: P2 = [out(1, 0)[0], out(1, 0)[2]]
    const sill = Math.max(ground(...p0), ground(...p1)) + .3
    const at = (t: number, y: number, lift: number): P3 => [p0[0] + (p1[0] - p0[0]) * t + n[0] * lift, y, p0[1] + (p1[1] - p0[1]) * t + n[1] * lift]
    kit.face('glass', out(1, 0), at(0, sill, .08), at(1, sill, .08), at(1, yb - 1.1, .08), at(0, ya - 1.1, .08))
    if (mobile) return
    for (const y of [257, 259.8, 262.4]) if (y > sill && y < Math.min(ya, yb) - 1.2) kit.panel('white', p0, p1, y, y + .1, n, .13)
    const bars = Math.max(1, Math.round((b - a) / 1.6))
    for (let k = 0; k < bars; k++) {
      const t = k / bars, y = ya + (yb - ya) * t - 1.1
      kit.face('white', out(1, 0), at(t, sill, .14), at(t + .04, sill, .14), at(t + .04, y, .14), at(t, y, .14))
    }
  })
  // Concrete pilasters on the front and ridge capping.
  for (const v of [-HALF, -11, 10, HALF]) {
    const u = along(south, v), r = f.rect(u - .3, u + .5, v - .45, v + .45)
    kit.walls('concrete', r, (x, z) => ground(x, z) - 1, roof(v) - .7); kit.cap('concrete', r, roof(v) - .7)
  }
  const r0 = along(north, 0) - .3, r1 = along(south, 0) + over
  for (const s of [-1, 1]) kit.face('tile', up, f.p3(r0, RIDGE_HALL + .12, 0), f.p3(r1, RIDGE_HALL + .12, 0), f.p3(r1, roof(.3) + .03, .3 * s), f.p3(r0, roof(.3) + .03, .3 * s))
  // Sides under the eaves.
  for (const [v, dir] of [[-HALF, -1], [HALF, 1]]) {
    const u0 = along(north, v), u1 = along(south, v)
    kit.face('red', out(0, dir), f.p3(u0, low(u0, v), v), f.p3(u1, low(u1, v), v), f.p3(u1, roof(v), v), f.p3(u0, roof(v), v))
    for (let u = u0 + 1; u + 2 < u1; u += 3.5) {
      const a = f.p2(u, v), b = f.p2(u + 2.2, v), y = Math.max(ground(...a), ground(...b)) + 1.1
      if (roof(v) - y > 1.8) kit.panel('glass', a, b, y, roof(v) - .6, [out(0, dir)[0], out(0, dir)[2]], .08)
    }
  }
}

/** Vertical blue banner of the Province. */
function banner(group: THREE.Group, p: P2, out: P2, y: number, width: number, height: number) {
  poster(group, p, out, y, width, height, 'provincia', '#2b4f8f', (g, w, h) => {
    const text = 'PROVINCIA DI COSENZA'
    g.fillStyle = '#f4f2ea'
    g.font = 'bold ' + Math.round(w * .31) + 'px serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    ;[...text].forEach((c, i) => g.fillText(c, w / 2, h * (.04 + .92 * (i + .5) / text.length)))
  }, 48)
}

export default {
  name: 'Istituto Valentini-Majorana',
  replace: ['c01b982027cb4702-0'],
  build: (ground, _buildings, mobile) => build(ground, mobile),
} satisfies Place
