import * as THREE from 'three'
import type { Slab } from '../../corso/paving.ts'
import { ribbon } from '../../corso/paving.ts'
import type { Ground } from '../../geo.ts'
import { random } from '../../geo.ts'
import { accendi } from '../../lampade.ts'
import { elevation, type Elevation } from '../alzato.ts'
import { frame, type P2, type P3 } from '../kit.ts'
import { lines } from './stazione-casali-binari.ts'
import { azimuth, half, hall, lerp, local, slab, smooth, type Site } from './stazione-casali-comune.ts'

// Roof from the 2011 LiDAR: eaves 8 m above the ground, ridge 10.7 m, hips at both ends. Plan from the EUBUCCO outline. Openings, canopy, columns and
// everything on the wall are measured on the photograph of 2014, whose camera is known within half a metre: docs/places/stazione-casali.md
export const eave = 260.2, ridge = 262.9
/** Top of both platforms, from the LiDAR. */
const LEVEL = 252.08
/** Columns of the canopy along the building, their distance from its axis, the outer edge of the sheet. */
const columns = [8.92, 4.62, .32, -3.98, -8.28], line = -9.6, edge = -10.15

export const levels = (_: Ground) => ({ floor: LEVEL + .04 })

/** Where a track lies across the station grid at a given u: the v of the line, null beyond its ends. */
export function lateral(line: P2[], u: number) {
  const q = line.map(local)
  for (let i = 1; i < q.length; i++) {
    const [ua, va] = q[i - 1], [ub, vb] = q[i]
    if ((ua - u) * (ub - u) <= 0 && ua !== ub) return va + (vb - va) * (u - ua) / (ub - ua)
  }
  return null
}
const across = (line: P2[], u: number) => lateral(line, u) ?? lateral(line, Math.sign(u) * 40)!

/** Round bar through a list of points. */
function pipe(s: Site, m: string, points: P3[], r: number, sides = 8, steps = 10) {
  const v = points.map(p => new THREE.Vector3(...p)), curve = v.length > 2 ? new THREE.CatmullRomCurve3(v) : new THREE.LineCurve3(v[0], v[1])
  s.kit.add(m, new THREE.TubeGeometry(curve as THREE.Curve<THREE.Vector3>, v.length > 2 ? (s.mobile ? 4 : steps) : 1, r, s.mobile ? 4 : sides))
}
const upright = (s: Site, m: string, [x, z]: P2, r0: number, r1: number, y0: number, y1: number, sides = 10) =>
  s.kit.add(m, new THREE.CylinderGeometry(r1, r0, y1 - y0, s.mobile ? 5 : sides), new THREE.Matrix4().makeTranslation(x, (y0 + y1) / 2, z))

export function building(s: Site) {
  const { kit, obstacles, ground, mobile } = s, f = hall, G = LEVEL, rand = random(2014)
  const ring = f.rect(-half.u, half.u, -half.v, half.v), low = Math.min(...ring.map(p => ground(...p))) - G - .6, top = eave - G
  const C = [f.p2(half.u, -half.v), f.p2(-half.u, -half.v), f.p2(-half.u, half.v), f.p2(half.u, half.v)] as P2[]
  // Metres from the left end of each front, seen from outside, and above the platform.
  const track = elevation(kit, C[0], C[1], G), southeast = elevation(kit, C[1], C[2], G), road = elevation(kit, C[2], C[3], G), northwest = elevation(kit, C[3], C[0], G)
  type Hole = [s0: number, s1: number, h0: number, h1: number]
  const recess = mobile ? .03 : .13

  const window = (e: Elevation, [s0, s1, h0, h1]: Hole, closed = true) => {
    e.reveal('white', s0, s1, h0, h1, 0, -recess)
    e.rect('shutter', s0, s1, h0, h1, -recess)
    e.pierced('white', s0 - .14, s1 + .14, h0 - .13, h1 + .13, [[s0, s1, h0, h1]], .035)
    if (mobile) return
    e.box('white', s0 - .2, s1 + .2, h0 - .2, h0 - .1, 0, .09)
    e.box('sleeper', s0, s1, h1 - .22, h1, -recess, -recess + .06)
    if (closed) for (let h = h0 + .05; h < h1 - .24; h += .065) e.rect('dark', s0, s1, h, h + .012, -recess + .012)
  }
  const door = (e: Elevation, [s0, s1, h0, h1]: Hole) => {
    const m = (s0 + s1) / 2, bar = h1 - .47
    e.reveal('stain', s0, s1, h0, h1, 0, -recess); e.rect('door', s0, s1, h0, bar, -recess); e.rect('glass', s0, s1, bar, h1, -recess - .02)
    e.pierced('patch', s0 - .24, s1 + .2, h0 - .02, h1 + .25, [[s0, s1, h0 - .02, h1]], .03)
    if (mobile) return
    e.rect('dark', m - .012, m + .012, h0, bar, -recess + .012); e.rect('dark', s0, s1, bar - .03, bar + .02, -recess + .015)
    for (let k = 1; k < 9; k++) { const x = s0 + (s1 - s0) * k / 9; e.rect('iron', x - .012, x + .012, bar, h1, -recess + .01) }
    for (const [a, b] of [[s0 + .09, m - .08], [m + .08, s1 - .09]]) for (const [y0, y1] of [[h0 + .15, h0 + .85], [h0 + .98, bar - .12]]) { e.box('door', a, b, y0, y1, -recess, -recess + .025); e.rect('sleeper', a + .06, b - .06, y0 + .06, y1 - .06, -recess + .027) }
    e.box('patch', s0 - .1, s1 + .1, h0 - .1, h0, -recess, .06)
  }
  const doors = [2.39, 6.51, 10.64, 14.74].map((x): Hole => [x, x + 1.39, .06, 3.03]), windows = [2.54, 6.57, 10.68, 14.7].map((x): Hole => [x, x + 1.1, 5.2, 7.14])
  // The side towards via Casali is in no photograph: the same rhythm, two of the doors walled down to windows.
  const back = [1.96, 6.07, 10.2, 14.3], upper = back.map((x): Hole => [x, x + 1.1, 5.2, 7.14]), lower = back.map((x, i): Hole => i % 3 ? [x - .15, x + 1.24, .06, 3.03] : [x, x + 1.1, 1, 2.9])
  // Two narrow windows for each floor at both ends, seen at the north-western one.
  const ends = (mirror: boolean): Hole[] => [4.55, 8.6].flatMap((x): Hole[] => { const a = mirror ? 12.8 - x - 1.1 : x; return [[a, a + 1.1, 5.1, 7.2], [a, a + 1.05, 1, 2.9]] })
  for (const [e, holes] of [[track, [...windows, ...doors]], [road, [...upper, ...lower]], [northwest, ends(false)], [southeast, ends(true)]] as [Elevation, Hole[]][]) {
    e.pierced('plaster', 0, e.L, low, top, holes)
    for (const h of holes) (h[2] < .5 ? door : window)(e, h)
    const gaps = holes.filter(h => h[2] < .5)
    let x = 0
    for (const h of [...gaps, null]) { const end = h ? h[0] - .24 : e.L; e.rect('plinth', x, end, low, .56, .02); if (!mobile) e.flat('plinth', x, end, .56, 0, .02, 1); x = h ? h[1] + .2 : e.L }
    if (e !== track) e.box('white', 0, e.L, 4.22, 4.42, 0, .05)
    if (mobile) continue
    // Plaster that has come off in pieces, paler underneath, and grime low on the wall.
    const spot = (cx: number, cy: number, r: number, tall: number, m: string) => {
      if (cx < .3 || cx > e.L - .3 || holes.some(([a, b, y0, y1]) => cx + r > a - .3 && cx - r < b + .3 && cy + tall > y0 - .3 && cy - tall < y1 + .3)) return
      const n = 9, outline = Array.from({ length: n }, (_, i): P3 => { const a = i / n * 2 * Math.PI, k = .55 + .45 * rand(); return e.p(cx + Math.cos(a) * r * k, cy + Math.sin(a) * tall * k, .006) })
      for (let i = 1; i < n - 1; i++) kit.face(m, e.facing, outline[0], outline[i], outline[i + 1])
    }
    for (let i = 0; i < 26; i++) { const r = .06 + .3 * rand() ** 2; spot(rand() * e.L, 4.6 + 3.2 * rand(), r, r * (.7 + 1.1 * rand()), 'patch') }
    for (let i = 0; i < 26; i++) { const r = .1 + .45 * rand() ** 2; spot(rand() * e.L, .6 + 1.1 * rand(), r, r * (.5 + .8 * rand()), rand() < .6 ? 'patch' : 'stain') }
    // Anchor plates of the tie rods.
    for (const x of [.55, 5.35, 11.95, 17.5]) if (x < e.L) for (const [a, b] of [[-.2, .12], [-.2, -.12]]) { const [p, q] = [e.p(x + a, 7.42 + b, .02), e.p(x - a, 7.42 - b, .02)]; pipe(s, 'dark', [p, q], .015, 4) }
  }
  // Moulded cornice under the gutter, all around.
  for (const [y0, y1, o] of mobile ? [[7.95, 8.6, .3]] : [[7.92, 8.02, .06], [8.02, 8.12, .13], [8.12, 8.24, .22], [8.24, 8.42, .34]]) kit.band(o > .3 ? 'white' : 'plinth', ring, G + y0, G + y1, o)
  kit.band('sleeper', ring, G + 8.42, G + 8.6, .5)
  kit.roof('roof', 'plaster', f, [-half.u, half.u, -half.v, half.v], G + 8.55, ridge, { hip0: 5.3, hip1: 5.3, over: .55 })

  // Downpipes, the air conditioner, cables, boxes, boards and tubes of light on the side of the tracks.
  for (const x of [.09, 9.43, track.L - .09]) { upright(s, 'dark', f.p2(half.u - x, -half.v - .09), .06, .06, x === 9.43 ? G + 4.4 : G, eave + .1, 6) }
  upright(s, 'dark', f.p2(half.u - .09, half.v + .09), .06, .06, G, eave + .1, 6)
  if (!mobile) {
    track.box('board', 3.94, 4.74, 5.98, 6.45, .06, .36); track.rect('dark', 4.0, 4.44, 6.02, 6.41, .365)
    track.box('iron', 4.5, 5.71, 2.17, 3.3, 0, .09); track.rect('dark', 4.57, 5.64, 2.24, 3.23, .1); for (const [x, y] of [[4.8, 3], [4.8, 2.6], [5.2, 2.9], [5.35, 2.5]]) track.box('concrete', x, x + .14, y, y + .22, .1, .14)
    track.box('board', 5.62, 5.95, 1.35, 1.85, 0, .14); track.box('iron', 4.35, 4.85, 1.35, 1.6, 0, .2)
    track.box('iron', 8.29, 9.88, 1.5, 2.57, 0, .1); track.rect('glow', 8.35, 9.82, 1.56, 2.51, .105); for (const [x, y, w, h] of [[8.42, 1.65, .16, .8], [8.75, 1.75, .8, .6], [8.7, 1.62, .1, .1], [9.2, 1.6, .12, .12]]) track.rect(w > .5 ? 'patch' : 'blue', x, x + w, y, y + h, .108)
    track.box('board', 9.9, 10.34, 1.52, 2.25, 0, .04)
    track.box('patch', 13.4, 14.46, 1.3, 2.16, 0, .03); track.rect('dark', 13.5, 14.42, 1.37, 2.03, .035)
    track.box('dark', 16.56, 18, .75, 2.05, 0, .38); track.box('blue', 9.1, 12.3, 3.62, 3.94, .9, .95)
    for (const [a, b] of [[2.4, 3.76], [10.65, 11.95], [16.5, 17.9]]) { track.box('iron', a, b, 3.44, 3.52, 0, .1); track.box('glow', a + .03, b - .03, 3.37, 3.45, .02, .09) }
    pipe(s, 'dark', [track.p(1.2, 3.35, .03), track.p(17.6, 3.3, .03)], .022, 5); pipe(s, 'iron', [track.p(6.1, 4.62, .02), track.p(17.2, 4.55, .02)], .014, 5)
    pipe(s, 'iron', [track.p(5.5, 2.17, .05), track.p(5.5, 1.1, .05)], .03, 6); pipe(s, 'iron', [track.p(4.1, 1.1, .05), track.p(5.5, 1.1, .05)], .03, 6); pipe(s, 'iron', [track.p(4.1, 0, .05), track.p(4.1, 1.1, .05)], .03, 6)
    // Two benches of wooden slats on curled iron feet.
    for (const x of [4.46, 8.6]) {
      const w = 1.7, at = (t: number, h: number, o: number) => track.p(x + t, h, o)
      for (let k = 0; k < 4; k++) track.box('sleeper', x, x + w, .4, .44, .2 + k * .115, .29 + k * .115)
      for (let k = 0; k < 4; k++) { const h = .54 + k * .115, o = .17 - k * .022; kit.face('sleeper', track.facing, at(0, h, o), at(w, h, o), at(w, h + .09, o - .017), at(0, h + .09, o - .017)) }
      for (const t of [.2, w - .2]) { pipe(s, 'dark', [at(t, .95, .06), at(t, .5, .16), at(t, .4, .3), at(t, .38, .62), at(t, .2, .68), at(t, .02, .5), at(t, .02, .2)], .018, 5, 14) }
      obstacles.push({ ring: [track.p(x, 0, .1), track.p(x + w, 0, .1), track.p(x + w, 0, .7), track.p(x, 0, .7)].map(([a, , b]): P2 => [a, b]), top: G + .5 })
    }
  }
  obstacles.push({ ring, top: ridge })
  canopy(s)
}

/** Canopy of corrugated sheet on cast-iron columns. Each column holds four curved pipes in a sheaf of rings: two along the platform, one to the edge, one to the wall. */
function canopy(s: Site) {
  const { kit, obstacles, mobile } = s, f = hall, G = LEVEL, u0 = -9.35, u1 = 9.4, wall = -half.v, high = 4.42, low = 3.84
  const at = (u: number, v: number, dy = 0): P3 => f.p3(u, G + low + (high - low) * (v - edge) / (wall - edge) + dy, v), n = mobile ? 1 : 150, out: P3 = (() => { const [a, b] = [f.p3(0, 0, -1), f.p3(0, 0, 0)]; return [a[0] - b[0], 0, a[2] - b[2]] })()
  // Waves of the sheet every 12.5 cm, seen from below between the purlins.
  for (let i = 0; i < n; i++) {
    const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n, [p, q] = mobile ? [0, 0] : i % 2 ? [.03, 0] : [0, .03]
    kit.face('sheet', [0, 1, 0], at(a, edge, p), at(b, edge, q), at(b, wall, q), at(a, wall, p)); kit.face(mobile || i % 2 ? 'sheet' : 'sleeper', [0, -1, 0], at(a, edge, p - .01), at(b, edge, q - .01), at(b, wall, q - .01), at(a, wall, p - .01))
  }
  kit.face('dark', out, at(u0, edge - .02, -.16), at(u1, edge - .02, -.16), at(u1, edge - .02, .04), at(u0, edge - .02, .04))
  kit.face('dark', out.map(v => -v) as P3, at(u0, edge + .02, -.16), at(u1, edge + .02, -.16), at(u1, edge + .02, .02), at(u0, edge + .02, .02))
  const beam = (a: P3, b: P3, h: number) => { const d = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(...d), w = [-d[1] / l * .035, d[0] / l * .035]; for (const k of [-1, 1]) kit.face('dark', [w[0] * k, 0, w[1] * k], [a[0] + w[0] * k, a[1] - h, a[2] + w[1] * k], [b[0] + w[0] * k, b[1] - h, b[2] + w[1] * k], [b[0] + w[0] * k, b[1], b[2] + w[1] * k], [a[0] + w[0] * k, a[1], a[2] + w[1] * k]); kit.face('dark', [0, -1, 0], [a[0] - w[0], a[1] - h, a[2] - w[1]], [a[0] + w[0], a[1] - h, a[2] + w[1]], [b[0] + w[0], b[1] - h, b[2] + w[1]], [b[0] - w[0], b[1] - h, b[2] - w[1]]) }
  for (const v of mobile ? [line] : [line, -8.75, -7.9, -7.05]) beam(at(u0, v, -.03), at(u1, v, -.03), .1)
  for (const u of columns) {
    const [x, z] = f.p2(u, line), post = (r0: number, r1: number, y0: number, y1: number, m = 'iron', sides = 14) => upright(s, m, [x, z], r0, r1, G + y0, G + y1, sides)
    beam(at(u, edge, -.12), at(u, wall, -.12), .12)
    post(.13, .11, 0, .22); post(.09, .08, .22, 2.24); post(.105, .105, 2.16, 2.24); post(.08, .08, 2.2, 2.9)
    // Quarter bends, from the sheaf to the beams.
    const bend = (du: number, dv: number, reach: number, r = .045) => {
      const o = .125, top = 3.48 + .2 * (dv > 0 ? 1 : 0), p = (d: number, h: number) => f.p3(u + du * d, G + h, line + dv * d)
      pipe(s, 'iron', [p(o, 2.19), p(o, 2.78), p(o + .02, 2.95), p(o + reach * .16, 3.2), p(o + reach * .42, top - .06), p(o + reach, top)], r, 8, 16)
    }
    bend(0, 1, 2.2); bend(0, -1, .42, .042); if (!mobile) { bend(1, 0, .95); bend(-1, 0, .95) }
    if (!mobile) for (const h of [2.24, 2.4, 2.56, 2.72]) { kit.add('iron', new THREE.CylinderGeometry(.192, .192, .032, 18), new THREE.Matrix4().makeTranslation(x, G + h, z)) }
    obstacles.push({ ring: f.rect(u - .13, u + .13, line - .13, line + .13), top: G + 3.8 })
  }
  obstacles.push({ ring: f.rect(u0, u1, edge, wall), top: G + high + .1, overhead: true })
}

const ahead = (u: number) => across(lines.binario1, u), second = (u: number) => across(lines.binario2, u)
const platformAt = {
  /** Between the building and track 1, widening a little away from the facade. */
  building: { u: [-28, 34] as const, ne: (u: number) => -half.v + .04 + .8 * smooth((Math.abs(u) - 9.5) / 14), sw: (u: number) => ahead(u) + 1.32 },
  /** Island between tracks 1 and 2: OSM way 184299826. */
  island: { u: [-38, 33] as const, ne: (u: number) => ahead(u) - 1.25, sw: (u: number) => second(u) + 1.3 },
}
export const islandLine = (u: number) => (platformAt.island.ne(u) + platformAt.island.sw(u)) / 2

function outline({ u: [u0, u1], ne, sw }: typeof platformAt.building | typeof platformAt.island, mobile: boolean) {
  const n = Math.ceil((u1 - u0) / (mobile ? 14 : 6)), us = Array.from({ length: n + 1 }, (_, k) => u0 + (u1 - u0) * k / n)
  return { A: us.map(u => hall.p2(u, ne(u))), B: us.map(u => hall.p2(u, sw(u))) }
}

/** Paving of the two platforms: brown tiles, a coping of pale stone beside the tracks, the worn yellow line, a strip of speckled concrete down the middle of the island. */
export function floors(mobile: boolean): Slab[] {
  const level = () => LEVEL, inner = (from: P2[], to: P2[], d: number) => from.map((p, i) => lerp(p, to[i], d / Math.hypot(to[i][0] - p[0], to[i][1] - p[1])))
  return Object.entries(platformAt).flatMap(([name, at]) => {
    const { A, B } = outline(at, mobile), sides = name === 'island' ? [[A, B], [B, A]] : [[B, A]]
    return [{ ring: [...A, ...[...B].reverse()], color: '#93755a', kind: 'tile' as const, lift: 0, level },
      ...sides.flatMap(([p, q]) => [{ ring: ribbon(inner(p, q, .2), .36), color: '#9d9686', kind: 'plain' as const, lift: .012, level }, { ring: ribbon(inner(p, q, .62), .1), color: '#b89a52', kind: 'plain' as const, lift: .016, level }]),
      ...name === 'island' ? [{ ring: ribbon(inner(A, B, Math.hypot(A[0][0] - B[0][0], A[0][1] - B[0][1]) / 2), .42), color: '#a19c92', kind: 'seamless' as const, lift: .014, level }] : []]
  })
}

/** The bodies of the platforms, and what stands on them. */
export function platforms(s: Site) {
  const { kit, obstacles, ground, mobile } = s
  for (const at of Object.values(platformAt)) {
    const { A, B } = outline(at, mobile), ring = [...A, ...[...B].reverse()], foot = (x: number, z: number) => ground(x, z) - .3
    kit.walls('concrete', ring, foot, LEVEL); kit.cap('concrete', ring, LEVEL - .02)
    obstacles.push({ ring, top: LEVEL, tread: () => LEVEL })
  }
  // Lamp posts: a tapered pole and a pair of tubes on bent wires. Two of them are measured, the others keep the distance seen from the air.
  const pole = (u: number, v: number, tall: number) => {
    const [x, z] = hall.p2(u, v), y = LEVEL + tall
    upright(s, 'cream', [x, z], .1, .06, LEVEL, y)
    const lamp = frame(x, z, azimuth + 90)
    slab(kit, 'iron', lamp.rect(-.72, .72, -.05, .05), y + .42, y + .49)
    if (!mobile) for (const e of [-1, 1]) for (const d of [-.05, .05]) { const p = (a: number, b: number): P3 => { const q = lamp.p2(a * e, d); return [q[0], y + b, q[1]] }; pipe(s, 'iron', [p(0, -.02), p(.4, .1), p(.78, .25), p(.8, .45), p(.7, .52)], .012, 4, 9) }
    accendi('street', [x, y + .35, z])
    obstacles.push({ ring: [[x - .1, z - .1], [x + .1, z - .1], [x + .1, z + .1], [x - .1, z + .1]], top: y })
  }
  for (const u of [18.8, .55, -17.7, -36]) pole(u, islandLine(u), 5.35)
  for (const u of [11.7, -12.5]) pole(u, edge + .35, 5.35)
}

/** Lattice of angle irons between two points: four chords and the diagonals of its faces. */
function truss(s: Site, a: P3, b: P3, w: number, h: number, bays: number) {
  const { mobile } = s, A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), up = Math.abs(d.y) > .9 ? new THREE.Vector3(...hall.p3(1, 0, 0)).sub(new THREE.Vector3(...hall.p3(0, 0, 0))) : new THREE.Vector3(0, 1, 0)
  const side = d.clone().cross(up).normalize(), rise = side.clone().cross(d).normalize()
  const corner = (t: number, i: number): P3 => A.clone().lerp(B, t).addScaledVector(side, i === 0 || i === 3 ? -w / 2 : w / 2).addScaledVector(rise, i < 2 ? -h / 2 : h / 2).toArray() as P3
  for (let i = 0; i < 4; i++) pipe(s, 'steel', [corner(0, i), corner(1, i)], .035, 4)
  if (mobile) return
  for (let k = 0; k < bays; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; pipe(s, 'steel', k % 2 ? [corner(k / bays, i), corner((k + 1) / bays, j)] : [corner(k / bays, j), corner((k + 1) / bays, i)], .018, 4); pipe(s, 'steel', [corner(k / bays, i), corner(k / bays, j)], .016, 4) }
}

/** The signal gantry: a lattice tower between the last track and the fence, a footway over that track and two signals under it. Read on the photograph of 2023. */
export function gantry(s: Site) {
  const { kit, obstacles, ground, mobile } = s, f = hall, u = 13.5, far = -23.9, near = -18.8, base = ground(...f.p2(u, far)), y = LEVEL + 6.05
  truss(s, f.p3(u, base - .2, far), f.p3(u, y, far), .5, .5, 13)
  truss(s, f.p3(u, y + .35, far - .3), f.p3(u, y + .35, near), .62, .75, 9)
  slab(kit, 'steel', f.rect(u - .31, u + .31, far - .3, near), y - .08, y - .02)
  obstacles.push({ ring: f.rect(u - .3, u + .3, far - .3, far + .3), top: y + .8 }, { ring: f.rect(u - .35, u + .35, far - .3, near), top: y + .8, overhead: true })
  const towards = f.p3(-1, 0, 0), zero = f.p3(0, 0, 0), turn = Math.atan2(towards[0] - zero[0], towards[2] - zero[2])
  for (const [v, heads] of [[far + .75, 2], [near - .7, 1]] as const) {
    slab(kit, 'steel', f.rect(u - .3, u + .3, v - .45, v + .45), y - 1.75, y - 1.7)
    if (!mobile) for (const [a, b] of [[-.28, -.42], [.28, -.42], [-.28, .42], [.28, .42]]) pipe(s, 'steel', [f.p3(u + a, y - 1.72, v + b), f.p3(u + a, y, v + b)], .02, 4)
    for (let k = 0; k < heads; k++) {
      const c = f.p3(u - .36, y - .65 - .8 * k - (heads === 1 ? .75 : 0), v), put = (m: string, g: THREE.BufferGeometry, d: number) => { const p = f.p3(u - .36 - d, c[1], v); kit.add(m, g, new THREE.Matrix4().makeRotationY(turn).setPosition(...p)) }
      put('white', new THREE.CircleGeometry(.36, mobile ? 10 : 24), 0); put('dark', new THREE.CircleGeometry(.31, mobile ? 10 : 24), .01); put('red', new THREE.CircleGeometry(.07, 8), .02)
      if (!mobile) put('dark', new THREE.CylinderGeometry(.1, .1, .3, 10, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), .16)
    }
  }
}

/** Fence of concrete pales along the south-western side of the yard, where the LiDAR has a low ridge. */
export function pale(s: Site) {
  const { kit, ground, obstacles, mobile } = s, f = hall, v = -24.6, step = mobile ? 2.4 : .17
  for (let u = -36; u < 38; u += step) {
    const w = mobile ? step / 2 : .055, [a, b] = [f.p2(u - w, v), f.p2(u + w, v)], y = Math.min(ground(...a), ground(...b)), h = 1.15 + .05 * Math.sin(u * 7.3), q: P3[] = [[a[0], y - .2, a[1]], [b[0], y - .2, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]], out: P3 = [f.p2(0, 1)[0] - f.p2(0, 0)[0], 0, f.p2(0, 1)[1] - f.p2(0, 0)[1]]
    kit.face('plinth', out, ...q); kit.face('plinth', out.map(x => -x) as P3, ...q)
  }
  for (let u = -36; u < 38; u += 2.4) { const p = f.rect(u - .07, u + .07, v - .12, v), y = ground(...f.p2(u, v)); slab(kit, 'concrete', p, y - .2, y + 1.3) }
  for (let u = -36; u < 36; u += 12) obstacles.push({ ring: f.rect(u, u + 12, v - .1, v + .05), top: ground(...f.p2(u + 6, v)) + 1.2 })
}
