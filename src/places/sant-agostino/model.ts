import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, paint, type P2, type P3 } from '../kit.ts'

// u runs along the nave from the west facade to the apse (azimuth 62.6°), v to the right (south-east, towards the convent).
// Origin: right corner of the facade. Church and convent outlines come from OSM, the houses on the north-west side from EUBUCCO shifted onto them.
const f = frame(446.4, -14.9, 65.1)
// Same origin turned a quarter: g.u = -f.v, g.v = f.u, for ridges that run along v.
const g = frame(446.4, -14.9, -24.9)
const Y0 = 244.9
const Y = (h: number) => Y0 + h

const NAVE = { u1: 25.2, v0: -12.3, eave: 13.1, ridge: 15.3 }
const CLOISTER = { u0: 4.5, u1: 17.5, v0: 5.3, v1: 16 }
const CONVENT = { eave: 11.4, ridge: 13.2 }
// Convent ring in the frame, as measured on the OSM outline of the museum.
const OUTER: P2[] = [[0, 0], [0, 3.6], [-4.7, 3.6], [-4.7, 16.2], [-0.9, 16.2], [-0.9, 25.7], [35.1, 25.7], [35.1, 14.3], [30.4, 14.3], [29.2, 16.7], [25.2, 16.7], [25.2, 0]]

type Height = number | ((x: number, z: number) => number)
type W = (s: number, d?: number) => P2
const at = (h: Height, x: number, z: number) => typeof h === 'number' ? h : h(x, z)
const wallU = (v: number, sign: 1 | -1): W => (s, d = 0) => f.p2(s, v + sign * d)
const wallV = (u: number, sign: 1 | -1): W => (s, d = 0) => f.p2(u + sign * d, s)
const normal = (w: W): P2 => { const a = w(0), b = w(0, 1); return [b[0] - a[0], b[1] - a[1]] }
const uv = (ring: P2[]) => ring.map(([u, v]) => f.p2(u, v))

function complex(k: Kit, ground: Ground, obstacles: Obstacle[]) {
  const base = (x: number, z: number) => ground(x, z) - 1.2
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
  const window = (w: W, s: number, h0: number, width: number, height: number, rich = true, arched = false) => {
    panel('stone', w, s, width + 0.5, h0 - 0.15, h0 + height + 0.2, 0.05, arched ? (width + 0.5) / 2 : 0)
    panel('glass', w, s, width, h0, h0 + height, 0.1, arched ? width / 2 : 0)
    if (rich && !arched) relief('stone', w, s - width / 2 - 0.35, s + width / 2 + 0.35, h0 - 0.14, h0, 0.18)
  }
  const column = (ring: P2[], top: number, holes?: P2[][]) => obstacles.push({ ring, top: Y(top), ...holes && { holes } })
  /** Pointed (equilateral) arch opening, like the portal. */
  const pointed = (m: string, w: W, s: number, width: number, y0: number, spring: number, lift: number, ratio = 0.62) => {
    const r = width * ratio, pts: [number, number][] = [[s - width / 2, y0], [s - width / 2, y0 + spring]]
    const end = Math.acos((width / 2 - r) / r), n = 6
    for (let i = 1; i <= n; i++) { const a = Math.PI - (Math.PI - end) * i / n; pts.push([s - width / 2 + r + r * Math.cos(a), y0 + spring + r * Math.sin(a)]) }
    for (let i = n - 1; i >= 1; i--) { const a = Math.PI - (Math.PI - end) * i / n; pts.push([s + width / 2 - r - r * Math.cos(a), y0 + spring + r * Math.sin(a)]) }
    pts.push([s + width / 2, y0 + spring], [s + width / 2, y0])
    const out = normal(w), l = Math.hypot(...out)
    k.face(m, [out[0], 0, out[1]], ...pts.map(([t, y]): P3 => { const [x, z] = w(t); return [x + out[0] / l * lift, Y(y), z + out[1] / l * lift] }))
  }

  // Church facade, v from -12.3 to 0, facing west: plain gable, ashlar quoins, pointed portal, big window, oculus.
  const fa = wallV(0, -1)
  plane('plaster', fa, NAVE.v0, 0, base, Y(NAVE.eave))
  for (const [a, b] of [[NAVE.v0, NAVE.v0 + 0.9], [-0.9, 0]]) relief('stone', fa, a, b, base, NAVE.eave + 0.9, 0.12)
  relief('stone', fa, NAVE.v0, 0, NAVE.eave - 0.25, NAVE.eave, 0.3)
  const P = -6.15
  for (let i = 0; i < 5; i++) {
    const d = 0.5 + (4 - i) * 0.45, top = Y(0.2 * (i + 1)), r = [fa(P - 5.9, d), fa(P + 5.9, d), fa(P + 5.9, -0.05), fa(P - 5.9, -0.05)]
    k.walls('stone', r, base, top); k.cap('stone', r, top)
  }
  pointed('stone', fa, P, 4.2, 1.0, 2.9, 0.06)
  pointed('glass', fa, P, 2.6, 1.0, 2.5, 0.12)
  for (const sg of [-1, 1]) relief('stone', fa, P + sg * 2.45 - 0.3, P + sg * 2.45 + 0.3, base, 4.0, 0.3)
  window(fa, P, 8.7, 2.1, 3.1, true)
  panel('stone', fa, P, 0.7, 13.0, 13.7, 0.07, 0.35)
  for (const s of [-9.3, -3.1]) panel('stone', fa, s, 0.9, 5.5, 8.6, 0.06)
  // Raking cornice along the gable.
  const rake = (sg: number) => {
    const a = fa(sg * 6.15 + P, 0), n = normal(fa), out: P3 = [n[0], 0, n[1]]
    const apex = fa(P, 0), c = (p: P2, y: number, d: number): P3 => [p[0] + n[0] * d, y, p[1] + n[1] * d]
    k.face('stone', [0, 1, 0], c(a, Y(NAVE.eave), 0.05), c(apex, Y(NAVE.ridge), 0.05), c(apex, Y(NAVE.ridge + 0.4), 0.05), c(a, Y(NAVE.eave + 0.4), 0.05))
    k.face('stone', out, c(a, Y(NAVE.eave), 0.3), c(apex, Y(NAVE.ridge), 0.3), c(apex, Y(NAVE.ridge + 0.4), 0.3), c(a, Y(NAVE.eave + 0.4), 0.3))
  }
  rake(-1); rake(1)

  // Nave side walls above the neighbouring roofs, with small clerestory windows.
  const north = wallU(NAVE.v0, -1), south = wallU(0, 1)
  plane('plaster', north, 0, NAVE.u1, base, Y(NAVE.eave)); plane('plaster', south, 0, NAVE.u1, Y(8.5), Y(NAVE.eave))
  for (const s of [4.5, 9.5, 14.5, 19.5]) { window(north, s, 8.4, 0.9, 2.2, false, true); window(south, s, 9.4, 0.9, 1.9, false, true) }
  relief('stone', north, 0, NAVE.u1, NAVE.eave - 0.3, NAVE.eave, 0.3); relief('stone', south, 0, NAVE.u1, NAVE.eave - 0.3, NAVE.eave, 0.3)
  k.roof('roof', 'plaster', f, [0, NAVE.u1, NAVE.v0, 0], Y(NAVE.eave), Y(NAVE.ridge), { over: 0.3 })

  // Polygonal apse with a half-conical roof.
  const cu = NAVE.u1, cv = NAVE.v0 / 2, R = 6.1, C = f.p2(cu, cv), apexAt = f.p3(cu, Y(11.6), cv)
  const apse: P2[] = Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 6; return [cu + R * Math.cos(a), cv + R * Math.sin(a)] })
  apse.slice(0, -1).forEach((a, i) => {
    const p = f.p2(...a), q = f.p2(...apse[i + 1]), e = Y(8.6)
    k.face('plaster', [(p[0] + q[0]) / 2 - C[0], 0, (p[1] + q[1]) / 2 - C[1]], [p[0], base(...p), p[1]], [q[0], base(...q), q[1]], [q[0], e, q[1]], [p[0], e, p[1]])
    const o = (x: P2): P3 => [C[0] + (x[0] - C[0]) * 1.08, e - 0.3, C[1] + (x[1] - C[1]) * 1.08]
    k.face('roof', [0, 1, 0], o(p), o(q), apexAt)
  })
  column(uv([[NAVE.u1, NAVE.v0], ...apse.slice(1, -1), [NAVE.u1, 0]]), 11.6)
  column(uv([[0, NAVE.v0], [NAVE.u1, NAVE.v0], [NAVE.u1, 0], [0, 0]]), NAVE.ridge)

  // Bell tower in stone, standing behind the house on the north-west side of the facade.
  const bt = f.rect(5.6, 9.8, -17.6, -13.4)
  k.walls('stone', bt, base, Y(11.4)); k.band('stone', bt, Y(11.4), Y(11.8), 0.25)
  for (const [w, s] of [[wallV(5.6, -1), -15.5], [wallV(9.8, 1), -15.5], [wallU(-17.6, -1), 7.7], [wallU(-13.4, 1), 7.7]] as [W, number][]) {
    panel('glass', w, s, 1.5, 8.2, 10.6, 0.1, 0.75); panel('stone', w, s, 2.0, 8.0, 10.9, 0.06, 1.0)
  }
  const apexT = f.p3(7.7, Y(14), -15.5), top = [f.p3(5.4, Y(11.8), -17.8), f.p3(10, Y(11.8), -17.8), f.p3(10, Y(11.8), -13.2), f.p3(5.4, Y(11.8), -13.2)]
  top.forEach((a, i) => k.face('roof', [0, 1, 0], a, top[(i + 1) % 4], apexT))
  column(bt, 14)

  // Houses on the north-west side: one flush with the facade, others behind it.
  const house = (u0: number, u1: number, v0: number, v1: number, eave: number, ridge: number, along: 'u' | 'v', m = 'house') => {
    const r = f.rect(u0, u1, v0, v1)
    k.walls(m, r, base, Y(eave))
    k.roof('roof', m, along === 'u' ? f : g, along === 'u' ? [u0, u1, v0, v1] : [-v1, -v0, u0, u1], Y(eave), Y(ridge), { over: 0.35 })
    column(r, ridge)
    return r
  }
  house(-1.2, 10.5, -21.6, -12.3, 7.2, 9.0, 'v')
  house(10.5, 21, -21.6, -12.3, 7.8, 9.6, 'v')
  house(6.4, 26, -28.4, -21.6, 6.6, 8.4, 'u')
  const front = wallV(-1.2, -1)
  for (const s of [-19.6, -14.2]) { window(front, s, 4.3, 1.0, 1.7, true); window(front, s, 1.0, 1.0, 1.9, false) }
  window(wallU(-12.3, -1), 14.5, 4.3, 0.9, 1.5, false)

  // Convent: ring of wings around the cloister, ochre render, two floors of windows.
  const outer = uv(OUTER), court = uv([[CLOISTER.u0, CLOISTER.v0], [CLOISTER.u1, CLOISTER.v0], [CLOISTER.u1, CLOISTER.v1], [CLOISTER.u0, CLOISTER.v1]])
  k.walls('ochre', outer, base, Y(CONVENT.eave))
  k.band('stone', outer, Y(5.2), Y(5.5), 0.12); k.band('stone', outer, Y(CONVENT.eave - 0.4), Y(CONVENT.eave), 0.4)
  column(outer, CONVENT.ridge, [court])
  k.cap('roof', outer, Y(CONVENT.eave - 0.6), [court])
  const windows = (w: W, s0: number, s1: number, step: number, floors = [[1.3, 2.2, true], [6.6, 2.2, false]] as [number, number, boolean][]) => {
    for (let s = s0 + step / 2; s < s1; s += step) for (const [h0, ht, arch] of floors) window(w, s, h0, 1.0, ht, false, arch)
  }
  // West wing facing the facade, and its sides.
  const west = wallV(-4.7, -1)
  windows(west, 3.6, 16.2, 3.3); windows(wallV(-0.9, -1), 16.2, 25.7, 3.2)
  windows(wallU(25.7, 1), -0.9, 35.1, 3.6); windows(wallV(35.1, 1), 14.3, 25.7, 3.6)
  windows(wallU(3.6, -1), -4.7, 0, 3.0)
  windows(wallU(16.2, 1), -4.7, -0.9, 3.8)
  windows(wallU(14.3, -1), 30.4, 35.1, 4)
  // Cloister: two superimposed arcades of round arches on piers.
  const arcade = (w: W, s0: number, s1: number, n: number) => {
    const step = (s1 - s0) / n, wd = step - 0.8
    for (let i = 0; i < n; i++) {
      const s = s0 + (i + 0.5) * step
      panel('glass', w, s, wd, 0.2, 3.8, 0.1, wd / 2); panel('glass', w, s, wd, 6, 9.6, 0.1, wd / 2)
    }
    for (let i = 0; i <= n; i++) {
      const s = s0 + i * step
      relief('stone', w, s - 0.35, s + 0.35, base, 5.9, 0.15); relief('stone', w, s - 0.3, s + 0.3, 5.9, 9.6, 0.12)
    }
    relief('stone', w, s0, s1, 5.6, 5.95, 0.2); relief('stone', w, s0, s1, 9.5, 9.9, 0.3)
  }
  const cw = [wallU(CLOISTER.v0, 1), wallV(CLOISTER.u1, -1), wallU(CLOISTER.v1, -1), wallV(CLOISTER.u0, 1)] as W[]
  k.walls('cream', court, base, Y(CONVENT.eave - 0.4), true)
  arcade(cw[0], CLOISTER.u0, CLOISTER.u1, 4); arcade(cw[2], CLOISTER.u0, CLOISTER.u1, 4)
  arcade(cw[1], CLOISTER.v0, CLOISTER.v1, 3); arcade(cw[3], CLOISTER.v0, CLOISTER.v1, 3)
  // Roofs over the wings.
  const wing = (fr: typeof f, r: [number, number, number, number], eave: number, ridge: number, o = {}) => k.roof('roof', 'ochre', fr, r, Y(eave), Y(ridge), { over: 0.4, ...o })
  wing(f, [CLOISTER.u0, 25.2, 0, CLOISTER.v0], CONVENT.eave - 0.4, CONVENT.ridge - 0.7)
  wing(f, [-0.9, 35.1, CLOISTER.v1, 25.7], CONVENT.eave, CONVENT.ridge, { hip0: 0, hip1: 0 })
  wing(g, [-CLOISTER.v1, -CLOISTER.v0, CLOISTER.u1, 25.2], CONVENT.eave - 0.4, CONVENT.ridge - 0.7)
  wing(g, [-16.2, -3.6, -4.7, 4.5], 12.4, 14.4)
}

function build(ground: Ground) {
  const kit = new Kit(), obstacles: Obstacle[] = []
  complex(kit, ground, obstacles)
  const object = kit.build({
    plaster: paint(0xe6dcc0), ochre: paint(0xdfd0b0), house: paint(0xe9d6b0), cream: paint(0xefe2c0), stone: paint(0xcdb68e, 'stone'),
    roof: paint(0x907b6a, 'tiles'), glass: paint(0x4a3f36, 'smooth'),
  })
  object.children.filter(c => c.name === 'stone').forEach(c => {
    const uv = (c as THREE.Mesh).geometry.getAttribute('uv') as THREE.BufferAttribute
    for (let i = 0; i < uv.array.length; i++) uv.array[i] *= 0.6
  })
  return { object, obstacles }
}

export default { name: 'sant-agostino', replace: ['ccb03441614c4674-1', 'ccb03441614c4674-2', 'ccb03441614c4674-3', 'ccb03441614c4674-4'], build } satisfies Place
