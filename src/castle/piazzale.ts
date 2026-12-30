import type { Point } from '../geo.ts'
import { treadTriangle } from '../places/kit.ts'
import { C, type Attrezzi } from './attrezzi.ts'
import type { Vec } from './batch.ts'
import { frame, rect } from './build.ts'
import { north, passaggio, portalBack } from './nord.ts'

/** Footbridge over the ditch, walls of the forecourt and the tower at its north-east corner, measured on photos 131, 133 and 138. */
export function piazzale(k: Attrezzi) {
  const { b, box, fbox, prism, cap, solid, solids, toWorld, base, ring4, gl, lowest, railing, muretto, merli, opening, facing } = k
  const [x0, x1] = passaggio, boardEnd = north + .05, deckEnd = -49.6, slope = .114, deck = (z: number) => .025 - slope * (boardEnd - z)
  const rails = [[.13, .009], [.31, .009], [.49, .009], [.67, .009], [.85, .009], [1, .029]] as const
  const world = ([x, y, z]: Vec): Vec => { const [u, v] = toWorld([x, z]); return [u, base + y, v] }
  const piano = (a: Vec, c: Vec, d: Vec, e: Vec) => { solids.push(treadTriangle(world(a), world(c), world(d)), treadTriangle(world(a), world(d), world(e))) }

  // The deck climbs about 11 per cent towards the portico.
  const boards = 46, gap = .017, length = (boardEnd - deckEnd) / boards
  for (let i = 0; i < boards; i++) {
    const z = deckEnd + i * length, q = z + length - gap
    b.face('plain', i % 3 ? 0xb0a190 : 0xa5968a, [0, 1, 0], [x0, deck(z), z], [x1, deck(z), z], [x1, deck(q), q], [x0, deck(q), q])
  }
  for (const [x, s] of [[x0, -1], [x1, 1]]) {
    for (const [o, h] of [[0, .32], [.12, .04]]) b.face('plain', 0x6f7472, [s, 0, 0], [x + s * o, deck(deckEnd) - h, deckEnd], [x + s * o, deck(boardEnd) - h, boardEnd], [x + s * o, deck(boardEnd) + .05, boardEnd], [x + s * o, deck(deckEnd) + .05, deckEnd])
    b.face('plain', 0x6f7472, [0, 1, 0], [x, deck(deckEnd) + .05, deckEnd], [x + s * .12, deck(deckEnd) + .05, deckEnd], [x + s * .12, deck(boardEnd) + .05, boardEnd], [x, deck(boardEnd) + .05, boardEnd])
    railing([x, deckEnd], [x, boardEnd], deck(deckEnd), 1, 1, deck(boardEnd), rails, .022, C.steel)
    for (let i = 0; i < 6; i++) { const z = (t: number) => deckEnd + (boardEnd - deckEnd) * t / 6; solid(ring4([x, z(i)], [x, z(i + 1)], .05), deck(z(i + 1)) + 1) }
  }
  b.face('plain', 0x5d615f, [0, -1, 0], [x0, deck(deckEnd) - .3, deckEnd], [x1, deck(deckEnd) - .3, deckEnd], [x1, deck(boardEnd) - .3, boardEnd], [x0, deck(boardEnd) - .3, boardEnd])
  piano([x0, deck(deckEnd), deckEnd], [x1, deck(deckEnd), deckEnd], [x1, deck(boardEnd), boardEnd], [x0, deck(boardEnd), boardEnd])
  solid(rect(x0, x1, boardEnd, portalBack), .025, true)

  // Landing on a rubble base, with steps on both sides.
  const landing = deck(deckEnd), l0 = -52, w0 = x0 - .3, w1 = x1 + .8
  box('rubble', C.wall, w0, w1, -5.6, landing, l0, deckEnd, { key: 'ashlar', color: C.path })
  solid(rect(w0, w1, l0, deckEnd), landing, true)
  prism('rubble', C.wall, rect(w0 - .1, w1 + .1, l0 - .5, l0), -5.6, landing + .32)
  solid(rect(w0 - .1, w1 + .1, l0 - .5, l0), landing + 1.3)
  railing([w0, l0 - .25], [w1, l0 - .25], landing + .32, .95, 1.5, landing + .32, rails, .022, C.steel)
  for (const s of [-1, 1]) {
    const start = s < 0 ? w0 : w1, foot = gl(start + s * 4, -50.8), n = Math.max(2, Math.ceil((landing - foot) / .17)), run = .31, end = start + s * n * run
    for (let i = 0; i < n - 1; i++) {
      const [a, c] = [start + s * i * run, start + s * (i + 1) * run].sort((p, q) => p - q), y = landing - (i + 1) * .17
      box('ashlar', C.ash, a, c, foot - 1.4, y, l0, deckEnd)
      solid(rect(a, c, l0, deckEnd), y, true)
    }
    for (const z of [l0, deckEnd]) { railing([start, z], [end, z], landing, 1, 1.6, landing - n * .17, rails, .022, C.steel); solid(ring4([start, z], [end, z], .05), landing + 1) }
  }

  // ---- north-east tower: battered faces, a plastered parapet -------------------------------------------
  {
    const [ax0, ax1, az0, az1] = [6.3, 15.1, -57.9, -44.6], roof = 1.25, top = 1.68, batter = .075
    const ring: Point[] = rect(ax0, ax1, az0, az1), centre: Point = [(ax0 + ax1) / 2, (az0 + az1) / 2]
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 4], foot = lowest(p, q) - 1.2, { F } = facing(p, q, centre), n = F.n, d = batter * (top - foot)
      const corner = (r: Point): Point => [r[0] + Math.sign(r[0] - centre[0]) * d, r[1] + Math.sign(r[1] - centre[1]) * d], a = corner(p), c = corner(q), band = i === 3 || i === 0 ? .35 : -.35
      const mix = (u: Point, v: Point, y: number): Vec => { const t = (y - foot) / (top - foot); return [v[0] + (u[0] - v[0]) * t, y, v[1] + (u[1] - v[1]) * t] }
      b.face('rubble', C.light, [n[0], .1, n[1]], mix(p, a, foot), mix(q, c, foot), mix(q, c, band), mix(p, a, band))
      b.face(i === 0 ? 'rubble' : 'plain', i === 0 ? C.wall : C.plaster, [n[0], .1, n[1]], mix(p, a, band), mix(q, c, band), mix(q, c, top), mix(p, a, top))
      solid([p, q, c, a], roof)
    })
    cap('ashlar', C.grey, ring, roof)
    for (const [p, q] of [[[ax0 + .3, az0], [ax0 + .3, az1]], [[ax1 - .3, az0], [ax1 - .3, az1]], [[ax0, az0 + .3], [ax1, az0 + .3]], [[ax0, az1 - .3], [ax1, az1 - .3]]] as [Point, Point][])
      prism('plain', C.plaster, ring4(p, q, .55), roof - .05, top + .01)
    const N = frame([0, az0 - .32], [0, -1]), W = frame([ax0 - .28, 0], [-1, 0])
    opening(N, -9.6, -3.35, .5, .9, { rim: .16, frame: C.brick })
    const y = gl(5.6, -48)
    fbox(W, 'plain', 0xb9bdba, -47.6, -46.6, y, y + 2.15, -.3, .24); opening(W, -51.2, y, 1.25, 2.3, { arch: 1, rim: .16, frame: C.brick })
    solid(ring, top)
  }

  muretto([[14.4, -44.6], [14.4, -36.4]], 1.3, p => gl(...p) - 1.5, () => .5, 1.5, .3)

  // ---- crenellated walls ------------------------------------------------------------------------------------
  const cinta = (p: Point, q: Point, inside: Point, top: (u: number) => number, h: number, pitch: number, gap: number, thick = .8, from = 0, to = 99) => {
    const { F, len } = facing(p, q, inside), foot = lowest(p, q, 12) - 1.3, n = Math.ceil(len / 1.1), P = (u: number, o: number): Point => [F.a[0] + F.d[0] * u + F.n[0] * o, F.a[1] + F.d[1] * u + F.n[1] * o]
    for (let i = 0; i < n; i++) {
      const u0 = len * i / n, u1 = len * (i + 1) / n, y = top((u0 + u1) / 2), ring = [P(u0, 0), P(u1, 0), P(u1, -thick), P(u0, -thick)]
      prism('rubble', C.wall, ring, foot, y)
      solid(ring, y + h)
    }
    merli(F, from, Math.min(to, len), top, h, pitch, gap, -.5, 0)
  }
  const corte: Point = [-5, -48]
  cinta([6.4, -57.35], [.5, -57.35], corte, () => -1.35, .95, 1.17, .2)
  cinta([.5, -57.35], [-1.5, -54.1], corte, () => -1.35, .95, 1.2, .2)
  cinta([-1.5, -54.1], [-8.6, -54.1], corte, () => -1.5, .85, 1.42, .34)
  // gate beside the wall, its leaf left open
  fbox(frame([0, -54.5], [0, -1]), 'plain', 0xd6d2c4, 8.62, 9.05, gl(-9, -54.6), gl(-9, -54.6) + 2.15, -.1, .5)
  cinta([-10, -57.6], [-22.2, -57.3], [-15, -50], u => -1.75 - .05 * Math.abs(u - 6) - (Math.abs(u - 2.2) < 1 ? .5 : 0), .75, 1.5, .4, 1)
  cinta([-22.2, -57.3], [-22.4, -45], [-15, -50], u => -1.7 - .02 * u, .9, 1.35, .35, .8)
  muretto([[-10, -57.6], [-10.2, -54.6]], .9, p => gl(...p) - 1, () => -1.6, 1, .5)
}
