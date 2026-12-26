import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, paint, type P2, type P3 } from '../kit.ts'

// u runs along the street front towards the clock tower (azimuth 128°), v towards the street (south-west).
// Origin: north-west corner of the front. Plan from the OSM outline (an orthogonal polygon in this frame).
const ORIGIN: P2 = [237.4, -170.9]
const f = frame(...ORIGIN, 128)
// Same origin with the axes turned: g.u = -f.v, g.v = f.u, for ridges that run along f.v.
const g = frame(...ORIGIN, 38)
const Y0 = 260.4
const Y = (h: number) => Y0 + h

const LEN = 89.8, DEPTH = 14.6
const TOWER = { u0: 78.6, u1: LEN, out: 3 }
const NOTCH = { u0: 54, u1: 69, v: -29 }
// Heights above Y0. Rear wings stand on much higher ground, their eaves are read off the photos (+-2 m).
const H = { eave: 17.9, ridge: 19.7, attic: 20.6, atticRidge: 25.2, deep: 21.8, plinth: 2.7, sc1: 7.1, sc2: 12.6, rearB: 16.9, rearC: 15.4, spine: 19.5, block: 21.5, blockRidge: 25.5 }
const FRONT_BLOCK = 29

type Height = number | ((x: number, z: number) => number)
type W = (s: number, d?: number) => P2
const at = (h: Height, x: number, z: number) => typeof h === 'number' ? h : h(x, z)
const wallU = (v: number, sign: 1 | -1): W => (s, d = 0) => f.p2(s, v + sign * d)
const wallV = (u: number, sign: 1 | -1): W => (s, d = 0) => f.p2(u + sign * d, s)
const normal = (w: W): P2 => { const a = w(0), b = w(0, 1); return [b[0] - a[0], b[1] - a[1]] }

function palace(k: Kit, ground: Ground, obstacles: Obstacle[]) {
  const base = (x: number, z: number) => ground(x, z) - 1.2
  const shape = (u: number, y: number, v: number) => {
    const o = f.p2(0, 0), a = f.p2(1, 0), b = f.p2(0, 1), p = f.p2(u, v)
    return new THREE.Matrix4().makeBasis(
      new THREE.Vector3(a[0] - o[0], 0, a[1] - o[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - o[0], 0, b[1] - o[1])).setPosition(p[0], y, p[1])
  }

  /** Vertical wall along `w` from s0 to s1, cut every 4 m so the foot follows the ground. */
  const plane = (m: string, w: W, s0: number, s1: number, y0: Height, y1: number) => {
    const n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 4)), out = normal(w)
    for (let i = 0; i < n; i++) {
      const a = w(s0 + (s1 - s0) * i / n), b = w(s0 + (s1 - s0) * (i + 1) / n)
      k.face(m, [out[0], 0, out[1]], [a[0], at(y0, ...a), a[1]], [b[0], at(y0, ...b), b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]])
    }
  }
  const panel = (m: string, w: W, s: number, width: number, h0: number, h1: number, lift = 0.06, arch = 0) =>
    k.panel(m, w(s - width / 2), w(s + width / 2), Y(h0), Y(h1), normal(w), lift, arch)
  const relief = (m: string, w: W, s0: number, s1: number, h0: Height, h1: number, depth: number) => {
    const r = [w(s0, -0.05), w(s1, -0.05), w(s1, depth), w(s0, depth)]
    k.walls(m, r, typeof h0 === 'number' ? Y(h0) : h0, Y(h1)); k.cap(m, r, Y(h1))
  }
  const window = (w: W, s: number, h0: number, width: number, height: number, rich = true) => {
    panel('stone', w, s, width + 0.5, h0 - 0.15, h0 + height + 0.2, 0.05)
    panel('glass', w, s, width, h0, h0 + height, 0.1)
    if (!rich) return
    panel('stone', w, s, 0.07, h0, h0 + height, 0.13)
    relief('stone', w, s - width / 2 - 0.4, s + width / 2 + 0.4, h0 - 0.14, h0, 0.2)
    relief('stone', w, s - width / 2 - 0.45, s + width / 2 + 0.45, h0 + height + 0.22, h0 + height + 0.5, 0.3)
  }
  const rows = [[3.1, 1.8], [7.7, 2.4], [12.9, 2.5]]
  const arch = (w: W, s: number, h0: number, width: number, height: number, rise: number, lift: number, m = 'brick') =>
    panel(m, w, s, width, h0, h0 + height, lift, rise)
  const column = (ring: P2[], top: number) => obstacles.push({ ring, top: Y(top) })

  // Front, v = 0. Salmon render between pale stone pilasters, ashlar plinth, three window rows.
  const front = wallU(0, 1)
  plane('plaster', front, 0, TOWER.u0, base, Y(H.eave))
  plane('stone', wallU(0.12, 1), 0, TOWER.u0, base, Y(H.plinth))
  k.cap('stone', f.rect(0, TOWER.u0, 0, 0.12), Y(H.plinth))
  const PILASTERS: [number, number][] = [[0, 2.7], [15.6, 17.9], [29.2, 31.5], [41, 43.3], [53.9, 56.4], [66.4, 69.1]]
  for (const [a, b] of PILASTERS) relief('stone', front, a, b, base, H.eave - 0.6, 0.3)
  for (const h of [H.sc1, H.sc2]) relief('stone', front, 0, TOWER.u0, h - 0.18, h + 0.18, 0.12)
  relief('stone', front, 0, TOWER.u0, H.eave - 0.75, H.eave - 0.3, 0.45)
  relief('stone', front, 0, TOWER.u0, H.eave - 0.3, H.eave, 0.8)
  const bays = [7.7, 14.2, 20.9, 27.8, 34.4, 39.9, 45.4, 52, 58.1, 64.8, 70.8, 77.3]
  for (const s of bays) {
    rows.forEach(([h0, ht], i) => { if (i || (s !== 58.1 && s !== 64.8)) window(front, s, h0, 1.45, ht) })
  }
  // Stone portal: round arch with an archivolt between slim jambs, entablature on top.
  const P = 61.5, gz = ground(...front(P))
  for (const sg of [-1, 1]) {
    const edge = (a: number, b: number) => [P + sg * Math.min(a, b), P + sg * Math.max(a, b)] as const
    relief('stone', front, ...edge(1.55, 2.25), base, 5.0, 0.45)
    relief('stone', front, ...edge(2.25, 2.7), base, 5.0, 0.3)
  }
  panel('stone', front, P, 3.1, gz - Y0, 4.9, 0.08, 1.55)
  k.panel('glass', front(P - 1.3), front(P + 1.3), gz + 0.05, Y(4.5), normal(front), 0.16, 1.3)
  relief('stone', front, P - 2.9, P + 2.9, 5.0, 6.1, 0.6)
  relief('stone', front, P - 3.1, P + 3.1, 6.1, 6.4, 0.85)
  panel('stone', front, P, 1.1, 5.2, 5.9, 0.64)

  // Pavilion over the portal: pale stone attic above the cornice.
  plane('stone', front, NOTCH.u0, NOTCH.u1, Y(H.eave), Y(H.attic))
  relief('stone', front, NOTCH.u0 - 0.2, NOTCH.u1 + 0.2, H.attic - 0.3, H.attic + 0.2, 0.3)

  // Clock tower: projects 3 m, ashlar to the first string course, two windows per floor, brick arches, clock gable.
  const tf = wallU(TOWER.out, 1), tl = wallV(TOWER.u0, -1), tr = wallV(LEN, 1)
  plane('stone', tf, TOWER.u0, LEN, base, Y(H.sc1))
  plane('plaster', tf, TOWER.u0, LEN, Y(H.sc1), Y(18.3))
  plane('stone', tl, 0, TOWER.out, base, Y(H.sc1)); plane('plaster', tl, 0, TOWER.out, Y(H.sc1), Y(18.3))
  plane('stone', tr, 0, TOWER.out, base, Y(H.sc1)); plane('plaster', tr, 0, TOWER.out, Y(H.sc1), Y(18.3))
  for (const [a, b] of [[TOWER.u0, TOWER.u0 + 1.1], [LEN - 1.1, LEN]]) relief('stone', tf, a, b, base, 18.3, 0.2)
  for (const h of [H.sc1, H.sc2]) relief('stone', tf, TOWER.u0, LEN, h - 0.18, h + 0.18, 0.15)
  relief('stone', tf, TOWER.u0, LEN, 17.5, 17.9, 0.5)
  relief('stone', tf, TOWER.u0, LEN, 17.9, 18.3, 0.85)
  for (const s of [82.4, 86]) {
    window(tf, s, rows[1][0], 1.15, rows[1][1]); window(tf, s, rows[2][0], 1.15, rows[2][1])
    arch(tf, s, 8.3, 3.0, 2.6, 1.3, 0.04); arch(tf, s, 8.55, 2.5, 2.35, 1.1, 0.07, 'plaster')
  }
  k.cap('roof', f.rect(TOWER.u0, LEN, 0, TOWER.out), Y(18.3))
  const attic = f.rect(TOWER.u0, LEN, 1.9, TOWER.out - 0.1)
  k.walls('plaster', attic, Y(18.3), Y(20.5)); k.cap('plaster', attic, Y(20.5))
  relief('stone', tf, TOWER.u0 - 0.1, LEN + 0.1, 20.5, 20.8, 0.1)
  const cx = (TOWER.u0 + LEN) / 2, half = new THREE.Shape()
  half.moveTo(-3.3, 0); half.lineTo(3.3, 0); half.absarc(0, 0, 3.3, 0, Math.PI, false)
  k.add('plaster', new THREE.ExtrudeGeometry(half, { depth: 0.9, bevelEnabled: false, curveSegments: 12 }), shape(cx, Y(20.5), 1.95))
  k.add('stone', new THREE.TorusGeometry(3.3, 0.14, 4, 16, Math.PI), shape(cx, Y(20.5), 2.9))
  const dial = shape(cx, Y(21.8), 2.9 + 0.02)
  k.add('stone', new THREE.CircleGeometry(1.1, 18), dial.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.02)))
  k.add('white', new THREE.CircleGeometry(0.95, 18), dial.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.05)))
  panel('glass', wallU(2.95, 1), cx + 0.2, 0.09, 21.7, 22.55, 0.08)
  panel('glass', wallU(2.95, 1), cx - 0.3, 0.1, 21.65, 21.8, 0.08)
  panel('glass', wallU(2.95, 1), cx, 0.9, 24.3, 24.7, 0.06)
  panel('glass', wallU(2.95, 1), cx, 0.12, 23.5, 24.4, 0.06)

  // NW end of the front wing and the SE end below the tower.
  const nw = wallV(0, -1), se = wallV(LEN, 1)
  for (const [w, s0, wins] of [[nw, -DEPTH, [-10.3, -4.3]], [se, -FRONT_BLOCK, [-4.3, -10.3, -16.3, -22.3]]] as [W, number, number[]][]) {
    plane('plaster', w, s0, 0, base, Y(H.eave))
    plane('stone', w, s0, 0, base, Y(H.plinth))
    for (const [a, b] of [[s0, s0 + 1.1], [-1.1, 0]]) relief('stone', w, a, b, base, H.eave - 0.6, 0.2)
    for (const h of [H.sc1, H.sc2]) relief('stone', w, s0, 0, h - 0.18, h + 0.18, 0.1)
    relief('stone', w, s0, 0, H.eave - 0.75, H.eave, 0.6)
    for (const s of wins) rows.forEach(([h0, ht]) => window(w, s, h0, 1.3, ht, false))
  }

  // Courtyard open to the north-west, between the front wing and the rear wing.
  const courtA = wallU(-DEPTH, -1), courtC = wallV(39.2, -1), courtB = wallU(-42.6, 1)
  plane('cream', courtA, 0, 39.2, base, Y(H.eave)); plane('cream', courtA, 39.2, 54, Y(14), Y(H.eave))
  plane('cream', courtC, -42.6, -DEPTH, base, Y(H.spine)); plane('cream', courtB, -1, 39.2, base, Y(H.rearB))
  relief('stone', courtA, 0, 39.2, H.eave - 0.5, H.eave, 0.5)
  for (const s of [4, 10.5, 17, 23.5, 30, 36]) rows.forEach(([h0, ht]) => window(courtA, s, h0, 1.2, ht))
  for (const s of [-39, -33, -27, -21]) rows.slice(1).forEach(([h0, ht]) => window(courtC, s, h0 + 0.5, 1.1, ht - 0.3, false))
  for (const s of [4, 11, 18, 25, 32]) rows.slice(0, 2).forEach(([h0, ht]) => window(courtB, s, h0 + 3, 1.1, ht - 0.4, false))

  // Rear wings on the hill and the inner yard behind the portal.
  const rear = wallU(-54.6, -1)
  plane('cream', rear, -1, 39.2, base, Y(H.rearB)); plane('cream', rear, 39.2, 54, base, Y(H.spine)); plane('cream', rear, 69, LEN, base, Y(H.rearC))
  plane('cream', wallV(-1, -1), -54.6, -42.6, base, Y(H.rearB))
  plane('cream', wallV(NOTCH.u0, 1), -54.6, NOTCH.v, base, Y(H.spine))
  plane('cream', wallV(NOTCH.u1, -1), -54.6, NOTCH.v, base, Y(H.rearC))
  plane('cream', wallU(NOTCH.v, -1), NOTCH.u0, NOTCH.u1, base, Y(H.attic))
  plane('cream', se, -54.6, -FRONT_BLOCK, base, Y(H.rearC))
  plane('cream', wallU(-FRONT_BLOCK, -1), 69, LEN, Y(12), Y(H.eave))
  plane('cream', wallU(-DEPTH, 1), 39.2, 46.5, Y(17), Y(H.block))
  for (const [w, s0, s1] of [[wallV(46.5, 1), -24, -DEPTH], [wallV(39.2, -1), -24, -DEPTH], [wallU(-24, -1), 39.2, 46.5]] as [W, number, number][]) plane('cream', w, s0, s1, Y(H.spine - 1), Y(H.block))
  for (const sg of [-1, 1] as const) {
    const w = wallV(sg < 0 ? NOTCH.u0 : NOTCH.u1, sg)
    plane('cream', w, NOTCH.v, 0, Y(14), Y(H.attic))
    window(w, NOTCH.v / 2, 21.3, 1.0, 1.7, false)
  }
  for (const s of [57.4, 61.5, 65.6]) rows.forEach(([h0, ht]) => window(wallU(NOTCH.v, -1), s, h0 + 3, 1.2, ht - 0.4, false))
  for (const s of [6, 14, 22, 30, 38]) rows.slice(0, 2).forEach(([h0, ht]) => window(rear, s, h0 + 4, 1.1, ht - 0.4, false))
  for (const s of [72, 78, 84]) window(rear, s, 9, 1.1, 1.9, false)
  for (const s of [-50, -44, -38, -33]) window(se, s, 9, 1.1, 1.9, false)

  // Roofs. Front wing with hips at the ends, taller one over the portal, rear gables.
  const tile = (fr: typeof f, r: [number, number, number, number], e: number, ridge: number, o = {}) => k.roof('roof', 'cream', fr, r, e, ridge, o)
  tile(f, [0, 54, -DEPTH, 0], Y(H.eave), Y(H.ridge), { hip0: 7.3, over: 0.4 })
  tile(f, [69, LEN, -FRONT_BLOCK, 0], Y(H.eave), Y(H.deep), { hip1: 9, over: 0.4 })
  tile(f, [NOTCH.u0, NOTCH.u1, NOTCH.v, 0], Y(H.attic), Y(H.atticRidge), { over: 0 })
  tile(f, [-1, 39.2, -54.6, -42.6], Y(H.rearB), Y(H.rearB + 2.2), { hip0: 5.5, over: 0.4 })
  tile(g, [DEPTH, 54.6, 39.2, 54], Y(H.spine), Y(H.spine + 2.8), { hip1: 7.3, over: 0.4 })
  tile(g, [FRONT_BLOCK, 54.6, 69, LEN], Y(H.rearC), Y(H.rearC + 2.7), { hip1: 8, over: 0.4 })
  tile(g, [DEPTH, 24, 39.2, 46.5], Y(H.block), Y(H.blockRidge), { hip0: 3.5, hip1: 3.5, over: 0.3 })

  // Collision volumes.
  column(f.rect(0, 54, -DEPTH, 0.5), H.ridge)
  column(f.rect(NOTCH.u0, NOTCH.u1, NOTCH.v, 0.5), H.atticRidge)
  column(f.rect(69, LEN, -FRONT_BLOCK, 0.5), H.deep)
  column(f.rect(TOWER.u0, LEN, 0, TOWER.out), 24)
  column(f.rect(-1, 39.2, -54.6, -42.6), H.rearB + 2.2)
  column(f.rect(39.2, 54, -54.6, -DEPTH), H.spine + 2.8)
  column(f.rect(69, LEN, -54.6, -FRONT_BLOCK), H.rearC + 2.7)
  column(f.rect(39.2, 46.5, -24, -DEPTH), H.blockRidge)
}

function build(ground: Ground) {
  const kit = new Kit(), obstacles: Obstacle[] = []
  palace(kit, ground, obstacles)
  const object = kit.build({
    plaster: paint(0xd39c88), cream: paint(0xece0c8), stone: paint(0xe3d3b4, 'stone'), roof: paint(0xc4a792, 'roof'),
    glass: paint(0x50443a, 'smooth'), white: paint(0xf3f0e6, 'smooth'), brick: paint(0xb36a4c, 'smooth'),
  })
  // The shared ashlar texture reads as brickwork at this scale: stretch it to blocks of about 0.4 x 0.8 m.
  object.children.filter(c => c.name === 'stone').forEach(c => {
    const uv = (c as THREE.Mesh).geometry.getAttribute('uv') as THREE.BufferAttribute
    for (let i = 0; i < uv.array.length; i++) uv.array[i] *= 0.6
  })
  return { object, obstacles }
}

export default { name: 'palazzo-arnone', replace: ['45d2860920194665-0'], build } satisfies Place
