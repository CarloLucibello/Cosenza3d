import type { Point } from '../geo.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'
import { C, type Attrezzi, type Foro } from './attrezzi.ts'
import type { Vec } from './batch.ts'
import { arch, frame, rect, type UV } from './build.ts'
import { court } from './nord.ts'

const rudere = 18.4
/** Crest of the banded ruin from left to right as seen from the lawn, read on photo 36. */
const cresta: UV[] = [[1.05, 6.2], [1.5, 6.75], [2.5, 6.6], [2.93, 6.15], [3, 4.75], [3.6, 4.6], [4.2, 4.6], [4.3, 5.5], [4.75, 5.95], [5.35, 6.4], [5.9, 6.85], [7.15, 6.85], [7.25, 6], [7.75, 4.85], [8.5, 4.75], [9.5, 4.85],
  [10.9, 4.68], [12.2, 4.9], [13.4, 4.68], [14.1, 4.6], [15.7, 4.95], [18.2, 5.25], [19.9, 5.3], [20.7, 5]]

export function corte(k: Attrezzi) {
  const { b, parete, flat, fbox, prism, walls, cap, solid, solids, toWorld, base, ring4, rng, phone, gl, quoin } = k
  const S = frame([0, court], [0, 1]), R = frame([0, rudere], [0, -1])

  // ---- north side of the courtyard, read on photo 120 --------------------------------------------
  const portale: Foro = { ring: arch(-14.6, .5, 1.62, 3.2, true), depth: .28, back: 'corte' }, finestra: Foro = { ring: arch(-8.57, 2.1, 1.28, 2.3, true), depth: .3, back: 'corte' }
  const buchi: UV[][] = [[[-20.72, 2.68], [-20.18, 2.66], [-20.28, 3.9], [-20.45, 4.7], [-20.72, 4.88]], [[-18.76, .98], [-18.2, .98], [-18.22, 1.72], [-18.5, 1.93], [-18.76, 1.72]]]
  const loggia: UV[] = [[.02, 6.55], [2.6, 6.55], [2.45, 7.2], [2, 7.72], [1.36, 8], [.8, 7.72], [.32, 7.2]]
  parete(S, 'corte', [[-22.5, -.1], [3.35, -.1], [3.35, 9.82], [-13.12, 9.82], [-13.12, 12.85], [-22.5, 9.93]],
    [portale, finestra, ...buchi.map((ring): Foro => ({ ring, depth: .5, reveal: ['rubble', 0xb9b2a4] })), { ring: loggia, depth: .6, back: C.dark }])
  if (phone) {
    k.archRing(S, -14.6, .5, 1.62, 3.2, .28, true); k.archRing(S, -8.57, 2.1, 1.28, 2.3, .28, true)
    for (const y of [1.55, 2.6]) fbox(S, 'plain', C.steel, -15.35, -13.85, y, y + .07, -.27, -.2)
    fbox(S, 'plain', C.steel, -14.64, -14.56, .5, 2.6, -.27, -.2)
  }
  k.bar([-2.35, 9.8, court + .07], [-2.35, 6.6, court + .07], .05, C.gutter)
  for (let i = 0; i < 3; i++) k.box('ashlar', C.ash, -15.65, -13.55, 0, .5 - i * .165, court, court + .4 + .34 * i)

  // ---- lawn, raised strip to the west, paving along the east wall ---------------------------------
  const lawn = .1, raised = .62, z0 = -10.1, z1 = 18.4
  const curb: Point[] = [[-14.7, -9.4], [-15.3, 4], [-14.7, z1]]
  k.strisce('soil', C.grass, [[-15.3, lawn], [-1.45, lawn]], z0, z1)
  cap('soil', C.grass, [[-23.6, -9.4], ...curb, [-23.4, z1]], raised)
  cap('soil', 0xb3a57c, [...curb, ...curb.map(([x, z]): Point => [x - 1.7, z]).reverse()], raised + .012)
  k.strisce('cobble', C.gravel, [[-22.6, .47], [-15.6, .47], [-14.7, .13], [3.35, .13]], court, z0 + .02)
  for (const [i, q] of curb.slice(1).entries()) prism('rubble', C.curb, ring4(curb[i], q, .4), -.2, raised + .03)
  prism('rubble', C.curb, ring4([-23.4, -9.4], [-14.6, -9.4], .35), -.2, raised + .03)
  k.strisce('cobble', C.gravel, [[-1.5, lawn + .02], [.45, .14]], z0, z1)
  k.strisce('ashlar', C.path, [[.45, .15], [1.95, .16]], z0 - 2.6, z1)
  k.strisce('soil', C.grass, [[1.95, lawn + .02], [3.4, lawn + .02]], z0, z1)
  k.box('plain', 0x5d4d42, -12.1, -4.4, lawn, lawn + .1, -11.9, -10.2)

  // ---- the tree by the north-east arch: a dense evergreen crown on a bare trunk ----------------------
  {
    const [x, z] = toWorld([-2.85, -3.6]), albero = plant(x, base + .05, z, kinds.broadleaf, 74, rng, 1, 30)
    albero[6] = .52; albero[7] *= .95; albero[8] *= 1; albero[9] *= .8
    addPlants([albero])
    solid(rect(-3.05, -2.65, -3.8, -3.4), 3); solids.push({ ring: rect(-4.6, -1.1, -5.4, -1.9).map(toWorld), top: base + 7, overhead: true })
  }

  // ---- arched block in the north-east corner --------------------------------------------------------
  {
    const z = -8.2, F = frame([0, z], [0, 1]), w = 3.4, u = 1.35, spring = 4, top = 6.5
    const sommo: UV[] = [[3.35, 6.6], [2.2, 6.42], [1, 6.55], [-.2, 6.35], [-1.3, 6.5], [-2.2, 6.3]]
    const ring = arch(u, 0, w, spring + w / 2, false, 12)
    k.slab('intonaco', C.light, F, [[-2.2, -.1], [3.35, -.1], ...sommo], [ring], .7)
    k.archRing(F, u, 0, w, spring + w / 2, .32)
    fbox(F, 'ashlar', C.ash, -2.05, -.35, 0, 4.7, 0, .1); fbox(F, 'ashlar', C.ash, -2.15, -.3, 4.7, 5, 0, .18); fbox(F, 'ashlar', C.ash, -2.15, -.3, 0, .5, 0, .16)
    walls('intonaco', C.light, rect(-2.2, -.35, court, z), -.1, top - .1)
    cap('cobble', C.gravel, rect(-2.2, 3.35, court, z), top - .1)
    const steps = 10, r = w / 2, c = z - .7
    for (let j = 0; j < steps; j++) {
      const [p, q] = [Math.PI * j / steps, Math.PI * (j + 1) / steps], P = (t: number, z: number): Vec => [u + Math.cos(t) * r, spring + Math.sin(t) * r, z]
      b.face('plain', 0xd2cab9, [-Math.cos((p + q) / 2), -Math.sin((p + q) / 2), 0], P(p, c), P(q, c), P(q, court + .05), P(p, court + .05))
    }
    for (const s of [-1, 1]) b.face('plain', 0xd2cab9, [-s, 0, 0], [u + s * r, 0, c], [u + s * r, 0, court], [u + s * r, spring, court], [u + s * r, spring, c])
    flat(S, 'plain', 0xb3aa99, ring, .06)
    fbox(S, 'plain', C.dark, 1.9, 2.9, .1, 2.3, .06, .09)
    flat(frame([u + r, -10.4], [-1, 0]), 'plain', C.dark, arch(0, .1, 1, 2.3), .02)
    solid(rect(-2.2, -.35, court, z), top)
    solids.push({ ring: rect(-2.2, 3.35, court, z).map(toWorld), top: base + top, overhead: true })
  }

  // ---- arched block in the south-east corner -------------------------------------------------------
  {
    const z = 18.2, F = frame([0, z], [0, -1]), w = 2.9, u = -1.55, spring = 3.75, top = 6.55
    const ring = arch(u, 0, w, spring + w / 2, false, 12)
    k.slab('rubble', C.wall, F, [[-3.35, -.1], [1, -.1], [1, 6.3], [.2, 6.5], [-1, 6.4], [-2.2, 6.6], [-3.35, 6.5]], [ring], .8)
    k.archRing(F, u, 0, w, spring + w / 2, .3)
    fbox(F, 'ashlar', C.ash, -.1, 1, 0, 4.85, 0, .1); fbox(F, 'ashlar', C.ash, -.15, 1.08, 4.85, 5.1, 0, .18); fbox(F, 'ashlar', C.ash, -.15, 1.08, 0, .55, 0, .16)
    flat(F, 'plain', 0x5b5145, ring, -.78)
    walls('rubble', C.wall, rect(-1, 3.35, z + .8, 23.3), -.1, top)
    cap('cobble', C.gravel, rect(-1, 3.35, z, 23.3), top)
    solid(rect(-1, 3.35, z, 23.3), top)
  }

  // ---- roofless ruin with bands of brick, read on photo 36 -----------------------------------------
  {
    const spesso = .95, outline: UV[] = [[1.05, -.1], [20.7, -.1], ...[...cresta].reverse()]
    const vani: Foro[] = [
      { ring: arch(3.5, 1.76, 1.46, 2.48), depth: spesso, reveal: ['rubble', 0xd9d0bd], back: null },
      { ring: arch(8.44, 1.68, 1.6, 2.58), depth: spesso, reveal: ['rubble', 0xd9d0bd], back: null },
      { ring: arch(13.1, -.1, 2.2, 3.44), depth: spesso, reveal: ['ashlar', C.ash], back: null },
    ]
    parete(R, 'rudere', outline, vani, ['banded', C.light])
    if (phone) k.archRing(R, 13.1, 0, 2.2, 3.34, .32)
    const T = frame([0, rudere + spesso], [0, 1])
    k.slab('rubble', C.wall, T, outline.map(([s, y]): UV => [-s, y]).reverse(), vani.map(f => f.ring.map(([s, y]): UV => [-s, y])), .02)
    cresta.slice(1).forEach(([s, y], i) => {
      const [t, q] = cresta[i]
      // Broken top: each piece is a ridge of loose stones, higher in the middle and a little off line.
      const n = Math.max(1, Math.round((s - t) / .55)), m = rudere + spesso / 2
      for (let j = 0; j < n; j++) {
        const [u, v] = [t + (s - t) * j / n, t + (s - t) * (j + 1) / n], [a, c] = [q + (y - q) * j / n, q + (y - q) * (j + 1) / n], h = .06 + rng() * .3, P: Vec = [-(u + v) / 2 + (rng() - .5) * .3, (a + c) / 2 + h, m + (rng() - .5) * .4]
        const ring: Vec[] = [[-u, a, rudere], [-v, c, rudere], [-v, c, rudere + spesso], [-u, a, rudere + spesso]]
        ring.forEach((p, i) => { const r = ring[(i + 1) % 4]; b.face('rubble', i ? 0xc2baa6 : 0xd6cebc, [0, 1, 0], p, r, P) })
      }
    })
    for (const [a, c, h] of [[1.05, 12, 6.9], [14.2, 20.7, 5.3]]) solid(rect(-c, -a, rudere, rudere + spesso), h)
    solids.push({ ring: rect(-14.2, -12, rudere, rudere + spesso).map(toWorld), top: base + 5, overhead: true })
    quoin(R, 20.45, .6, 4.9, .5, .08)
    k.muretto([[-20.7, 18.9], [-22.3, 18.9]], .9, () => -.6, () => 4.1, .8, .5)
    k.muretto([[-22.1, 19.3], [-22, 24.8]], .9, () => -.6, p => 4.3 + .35 * (p[1] - 19), 1.1, .7)
  }

  // Red boxes of the fire hoses.
  for (const [F, u, y] of [[R, 1.49, 1.17], [S, -3.1, 1.02]] as const) { fbox(F, 'plain', 0xc9c3bb, u - .36, u + .36, y, y + .72, 0, .16); flat(F, 'plain', 0x5e221f, [[u - .31, y + .05], [u + .31, y + .05], [u + .31, y + .67], [u - .31, y + .67]], .165) }

  // ---- lift tower -----------------------------------------------------------------------------------
  {
    const [x0, x1, a, c, top] = [-4.68, -2.08, 19.66, 22.3, 12.5], F = frame([0, a], [0, -1])
    k.box('plain', C.lift, x0, x1, -.1, top, a, c, { color: C.grey })
    k.box('plain', C.gutter, x0 - .05, x1 + .05, top, top + .07, a - .05, c + .05)
    fbox(F, 'plain', C.glass, 2.98, 3.75, 1, 11.88, 0, .03)
    for (let y = 2.5; y < 11; y += 1.55) fbox(F, 'plain', C.steel, 2.98, 3.75, y, y + .05, .03, .05)
    solid(rect(x0, x1, a, c), top + .1)
  }

  // ---- low wall that closes the courtyard to the west -----------------------------------------------
  k.muretto([[-23.4, court + .3], [-24, -4], [-23.95, 8], [-23.6, z1]], .9, p => Math.min(gl(...p), 0) - 1.2, ([, z]) => z < 6 ? 4.2 + .6 * Math.min(1, (z + 13) / 14) : Math.max(2.4, 4.8 - .4 * (z - 6)), 1.4, .4)
}
