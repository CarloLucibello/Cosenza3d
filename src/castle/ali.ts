import type { Point } from '../geo.ts'
import { C, type Attrezzi } from './attrezzi.ts'
import type { Vec } from './batch.ts'
import { arch, area, frame, rect } from './build.ts'
import { court } from './nord.ts'

export const octagon: Point[] = [[15.7, 30.5], [19.5, 30.9], [22.9, 33.7], [22.8, 38.9], [19.4, 41.5], [15.1, 41.2], [12.7, 39.3], [12.4, 35]]
/** Crest of the east wall: z and height, from the LiDAR and from photo castello-ottagono. */
const cresta: [number, number][] = [[-7.2, 9.75], [-5, 9.35], [-1, 9.1], [2, 8.95], [5, 8.7], [8, 8.75], [10, 8.4], [12, 7.6], [14.5, 7], [17, 6.55], [19.5, 6.7], [21, 5.9], [24, 5.6], [27, 5.1], [30.5, 5]]

/** East range with the glass roof of the hall, south wing, octagonal tower. */
export function ali(k: Attrezzi) {
  const { b, box, fbox, flat, prism, walls, cap, solid, railing, ring4, opening, niche, facing, quoin } = k

  // ---- west wall of the range: a walk between two parapets, with a door to the courtyard --------------
  const x0 = 3.35, x1 = 5.1, walk = 9.15, end = 23.3
  prism('intonaco', C.light, rect(x0, x1, court, 30.5), -.6, walk, { key: 'cobble', color: C.grey })
  // The parapet steps down after the north corner, as in photo 57.
  for (const [a, c, h] of [[court, 3.5, 10.05], [3.5, end, 9.5]]) prism('intonaco', C.light, rect(x0, x0 + .5, a, c), walk - .1, h, { key: 'rubble', color: C.light })
  railing([x1 - .1, -7], [x1 - .1, end], walk, 1, 2.4); railing([x0 + .6, court + .4], [x0 + .6, end], walk, 1.35, 2.4)
  const O = frame([x0, 0], [-1, 0])
  opening(O, 3.25, .5, 1.6, 3.1, { arch: 2, rim: .22, glass: C.glass })
  for (const y of [1.6, 2.5]) fbox(O, 'plain', C.steel, 2.47, 4.03, y, y + .06, .06, .1)
  fbox(O, 'plain', C.steel, 3.21, 3.29, .5, 2.5, .06, .1)
  for (const [i, r] of [.8, .45].entries()) box('ashlar', C.ash, x0 - r, x0, 0, .22 * (i + 1), 2.2, 4.3)
  solid(rect(x0, x1, court, 30.5), 10.05)

  // ---- east wall: roofless, its crest falls towards the tower -------------------------------------------
  const face = 15.75, thick = 1.5, at = (z: number) => {
    const i = Math.max(1, cresta.findIndex(([c]) => c >= z)), [a, p] = cresta[i - 1], [c, q] = cresta[i]
    return p + (q - p) * (z - a) / (c - a)
  }
  k.muretto([[face - thick / 2, -7.2], [face - thick / 2, 30.6]], thick, () => -.6, ([, z]) => at(z), 1.05, .5, C.sun, 'intonaco')
  const F = facing([face, -7.2], [face, 30.6], [8, 5]), s = (z: number) => F.F.d[1] > 0 ? z + 7.2 : 30.6 - z
  for (const [z, y, w, h] of [[13.2, 3.4, 1.7, 3], [6.1, 4.4, 1.5, 2.1], [-1.6, 3.8, 1.5, 2.3], [-5.9, 4.2, 1.3, 2.1], [20.4, 2.4, 1.4, 2.1]]) niche(F.F, s(z), y, w, h)

  // ---- hall between the two walls, under glass; open to the sky further south ----------------------------
  const [n, m] = [-7.2, 8.6], eave = 9.15, peak = 10.15, mid = (x1 + face - thick) / 2, e = face - thick
  const vetro = (up: Vec, ...p: Vec[]) => b.face('plain', 0x8fa3a8, up, ...p), A: Vec = [mid, peak, n + 3.6], B: Vec = [mid, peak, m - 3.6]
  const P = { nw: [x1, eave, n], ne: [e, eave - .5, n], se: [e, eave - .9, m], sw: [x1, eave, m] } as unknown as Record<'nw' | 'ne' | 'se' | 'sw', Vec>
  vetro([-.2, 1, 0], P.nw, A, B, P.sw); vetro([.2, 1, 0], P.ne, A, B, P.se); vetro([0, 1, -.2], P.nw, P.ne, A); vetro([0, 1, .2], P.sw, P.se, B)
  const up = ([x, y, z]: Vec): Vec => [x, y + .06, z], mix = (p: Vec, q: Vec, t: number): Vec => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]
  for (const [p, q] of [[A, B], [P.nw, A], [P.ne, A], [P.sw, B], [P.se, B], [P.nw, P.sw], [P.ne, P.se]]) k.bar(up(p), up(q), .06, C.steel)
  for (let i = 1; i < 6; i++) { const t = i / 6; k.bar(up(mix(P.nw, P.sw, t)), up(mix(A, B, t)), .035, C.steel); k.bar(up(mix(P.ne, P.se, t)), up(mix(A, B, t)), .035, C.steel) }
  const V = frame([0, m], [0, 1])
  flat(V, 'plain', C.glass, [[x1, .6], [e, .6], [e, eave - .9], [mid, peak], [x1, eave]], 0)
  for (let i = 0; i <= 6; i++) { const x = x1 + (e - x1) * i / 6, y = x < mid ? eave + (peak - eave) * (x - x1) / (mid - x1) : eave - .9 + (peak - eave + .9) * (e - x) / (e - mid); fbox(V, 'plain', C.steel, x - .05, x + .05, .6, y, 0, .1) }
  fbox(V, 'plain', C.steel, x1, e, 4.1, 4.25, 0, .12)
  const arco = arch(mid, .6, e - x1, 8, false, 14)
  arco.slice(1).forEach((q, i) => { const p = arco[i]; k.bar([p[0], p[1], m + .1], [q[0], q[1], m + .1], .05, C.steel) })
  prism('rubble', C.wall, rect(x1, e, n - .3, n), -.6, 9.7)
  solid(rect(x1, e, n, m), peak)
  cap('soil', 0x9a9670, rect(x1, e, m, 30.6), .6)
  k.muretto([[x1, 23.6], [e, 23.6]], .8, () => -.6, ([x]) => 2.4 + .4 * Math.abs(x - 9.6), 1.3, .8)
  solid(rect(x1, e, m, 30.6), .6)

  // ---- south wing -----------------------------------------------------------------------------------------
  const south: Point[] = [[-19.6, end], [12.4, end + 7.2], [12.4, 35.3], [-22.4, 35.3], [-22.4, 24.8], [-19.6, 24.8]], deck = 9.5
  south.splice(1, 1, [x0, end], [x0, 30.5], [12.4, 30.5])
  south.forEach((p, i) => { const q = south[(i + 1) % south.length], lawn = Math.max(p[1], q[1]) < end + .1, s = Math.sign(area(south)), n: Vec = [(q[1] - p[1]) * s, 0, -(q[0] - p[0]) * s]; b.face(lawn ? 'rubble' : 'intonaco', lawn ? C.wall : C.sun, n, [p[0], -.6, p[1]], [q[0], -.6, q[1]], [q[0], deck + .45, q[1]], [p[0], deck + .45, p[1]]) })
  cap('ashlar', C.grey, south, deck)
  for (const [p, q] of [[[-19.6, end + .3], [x0, end + .3]], [[-22.1, 35], [12.4, 35]], [[-22.1, 25], [-22.1, 35]]] as [Point, Point][]) {
    prism('rubble', C.wall, ring4(p, q, .6), deck - .1, deck + .46, { key: 'ashlar', color: C.ash })
    railing(p, q, deck + .45, .9, 2.4)
  }
  const nord = frame([0, end], [0, -1]), sud = frame([0, 35.3], [0, 1])
  opening(nord, 8, 5.05, 1.05, 2, { rim: .22 }); opening(nord, -.1, 6.1, .72, .62, { arch: 1, rim: .15 }); opening(nord, -2.55, 6.6, 1.5, 1.85, { arch: 1, rim: .18 })
  opening(sud, -.5, 4.3, .8, 2.1, { arch: 1, rim: .35, frame: C.ash })
  for (const [x, y] of [[-6, 4.4], [-12.5, 4.7], [-18, 4.2]]) opening(sud, x, y, .45, .8, { rim: .1 })
  quoin(sud, -22, -.3, deck, .8)
  solid([[-22.4, 24.8], [-19.6, 24.8], [-19.6, end], [12.4, end], [12.4, 35.3], [-22.4, 35.3]], 10.3)

  // ---- octagonal tower: ashlar without a cornice. The east and south-east sides, read on photo castello-ottagono, serve the others too ----
  const top = 9.85
  octagon.forEach((p, i) => {
    const q = octagon[(i + 1) % 8], { F, len } = facing(p, q, [17.7, 36]), [nome, wide] = i % 2 ? ['ottagonoSE', 4.28] as const : ['ottagonoE', 5.2] as const, mirror = i % 4 < 2
    k.foto(F, nome, [[0, -1.6], [len, -1.6], [len, top], [0, top]], [], 0, ['ashlar', C.tower], ([s, y]) => [(mirror ? len - s : s) * wide / len, y])
  })
  walls('ashlar', C.tower, octagon, -2.4, -1.6)
  cap('ashlar', C.grey, octagon, top)
  solid(octagon, top + .1)
}
