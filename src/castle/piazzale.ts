import type { Point } from '../geo.ts'
import { treadTriangle } from '../places/kit.ts'
import { C, type Attrezzi } from './attrezzi.ts'
import type { Vec } from './batch.ts'
import { frame, rect } from './build.ts'
import { north, passaggio, portalBack } from './nord.ts'

/** Footbridge over the ditch, walls of the forecourt and the tower at its north-east corner, measured on photos 131, 133 and 138. */
export function piazzale(k: Attrezzi) {
  const { b, box, fbox, flat, prism, cap, solid, solids, toWorld, base, ring4, gl, lowest, railing, muretto, merli, opening, facing } = k
  const [x0, x1] = passaggio, boardEnd = north + .05, deckEnd = -48.35, slope = .114, deck = (z: number) => .025 - slope * (boardEnd - z)
  const rails = [[.13, .009], [.31, .009], [.49, .009], [.67, .009], [.85, .009], [1, .029]] as const
  const world = ([x, y, z]: Vec): Vec => { const [u, v] = toWorld([x, z]); return [u, base + y, v] }
  const piano = (a: Vec, c: Vec, d: Vec, e: Vec) => { solids.push(treadTriangle(world(a), world(c), world(d)), treadTriangle(world(a), world(d), world(e))) }

  // The deck climbs about 11 per cent towards the portico, where it is half a metre narrower.
  const sides = [(_z: number) => -7.52, (z: number) => -5.54 + .5 * (boardEnd - z) / (boardEnd - deckEnd)] as const
  const boards = 88, gap = .012, length = (boardEnd - deckEnd) / boards, [bx0, bx1] = sides
  for (let i = 0; i < boards; i++) {
    const z = deckEnd + i * length, q = z + length - gap
    b.face('plain', [0x9b9488, 0xa49d92, 0x938b80, 0x9f978c, 0xa0948a][i * 7 % 5], [0, 1, 0], [bx0(z), deck(z), z], [bx1(z), deck(z), z], [bx1(q), deck(q), q], [bx0(q), deck(q), q])
  }
  for (const [x, s] of [[bx0, -1], [bx1, 1]] as const) {
    for (const [o, h] of [[0, .32], [.12, .04]]) b.face('plain', 0x6f7472, [s, 0, 0], [x(deckEnd) + s * o, deck(deckEnd) - h, deckEnd], [x(boardEnd) + s * o, deck(boardEnd) - h, boardEnd], [x(boardEnd) + s * o, deck(boardEnd) + .05, boardEnd], [x(deckEnd) + s * o, deck(deckEnd) + .05, deckEnd])
    b.face('plain', 0x6f7472, [0, 1, 0], [x(deckEnd), deck(deckEnd) + .05, deckEnd], [x(deckEnd) + s * .12, deck(deckEnd) + .05, deckEnd], [x(boardEnd) + s * .12, deck(boardEnd) + .05, boardEnd], [x(boardEnd), deck(boardEnd) + .05, boardEnd])
    railing([x(deckEnd), deckEnd], [x(boardEnd), boardEnd], deck(deckEnd), 1, 1, deck(boardEnd), rails, .022, C.steel)
    for (let i = 0; i < 6; i++) { const z = (t: number) => deckEnd + (boardEnd - deckEnd) * t / 6; solid(ring4([x(z(i)), z(i)], [x(z(i + 1)), z(i + 1)], .05), deck(z(i + 1)) + 1) }
  }
  b.face('plain', 0x5d615f, [0, -1, 0], [bx0(deckEnd), deck(deckEnd) - .3, deckEnd], [bx1(deckEnd), deck(deckEnd) - .3, deckEnd], [bx1(boardEnd), deck(boardEnd) - .3, boardEnd], [bx0(boardEnd), deck(boardEnd) - .3, boardEnd])
  piano([bx0(deckEnd), deck(deckEnd), deckEnd], [bx1(deckEnd), deck(deckEnd), deckEnd], [bx1(boardEnd), deck(boardEnd), boardEnd], [bx0(boardEnd), deck(boardEnd), boardEnd])
  solid(rect(x0, x1, boardEnd, portalBack), .025, true)

  // Landing on a rubble base. On both sides a gentle slope, as far as the photographs show it, then steps down to the forecourt.
  const landing = deck(deckEnd), l0 = -49.95, w0 = -7.62, w1 = -4.8
  box('rubble', C.wall, w0, w1, -5.6, landing, l0, deckEnd, { key: 'ashlar', color: C.path })
  solid(rect(w0, w1, l0, deckEnd), landing, true)
  for (const [s, fall, run] of [[-1, .16, 4], [1, .22, 2.2]] as const) {
    const start = s < 0 ? w0 : w1, knee = start + s * run, low = landing - fall * run, foot = gl(knee + s * 3, -49.2), n = Math.max(1, Math.ceil((low - foot) / .17)), tread = .33, end = knee + s * n * tread
    const [p, q] = s < 0 ? [knee, start] : [start, knee], h = (x: number) => landing - fall * Math.abs(x - start), P = (x: number, z: number): Vec => [x, h(x), z]
    b.face('ashlar', C.path, [0, 1, 0], P(p, l0), P(q, l0), P(q, deckEnd), P(p, deckEnd))
    for (const z of [l0, deckEnd]) b.face('rubble', C.wall, [0, 0, z === l0 ? -1 : 1], [p, -5.6, z], [q, -5.6, z], P(q, z), P(p, z))
    piano(P(p, l0), P(q, l0), P(q, deckEnd), P(p, deckEnd))
    for (let i = 0; i < n; i++) {
      const [a, c] = [knee + s * i * tread, knee + s * (i + 1) * tread].sort((u, v) => u - v), y = low - i * .17
      box('ashlar', C.ash, a, c, foot - 1.4, y, l0, deckEnd)
      solid(rect(a, c, l0, deckEnd), y, true)
    }
    for (const z of [l0, deckEnd]) {
      const from = z === l0 ? start : s < 0 ? bx0(deckEnd) : bx1(deckEnd)
      railing([from, z], [knee, z], landing, 1, 1.3, low, rails, .022, C.steel); railing([knee, z], [end, z], low, 1, 1.4, low - n * .17, rails, .022, C.steel)
      solid(ring4([from, z], [knee, z], .05), landing + 1); solid(ring4([knee, z], [end, z], .05), low + 1)
    }
  }
  // Big river stones in front of the landing, with the rail behind their top.
  prism('rubble', C.wall, rect(w0 - .2, w1 + .2, l0 - .5, l0 - .02), -5.6, -1.32)
  solid(rect(w0 - .2, w1 + .2, l0 - .5, l0), landing + 1)
  railing([w0, l0], [w1, l0], landing, 1.12, 1.4, landing, rails, .022, C.steel)

  // ---- north-east tower: battered faces, a plastered parapet -------------------------------------------
  {
    const [ax0, ax1, az0, az1] = [6.3, 15.1, -57.9, -44.6], roof = 1.25, top = 1.68, batter = .075
    const ring: Point[] = rect(ax0, ax1, az0, az1), centre: Point = [(ax0 + ax1) / 2, (az0 + az1) / 2]
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 4], foot = lowest(p, q) - 1.2, { F } = facing(p, q, centre), n = F.n, d = batter * (top - foot)
      const corner = (r: Point): Point => [r[0] + Math.sign(r[0] - centre[0]) * d, r[1] + Math.sign(r[1] - centre[1]) * d], a = corner(p), c = corner(q), band = i === 3 || i === 0 ? .35 : -.35
      const mix = (u: Point, v: Point, y: number): Vec => { const t = (y - foot) / (top - foot); return [v[0] + (u[0] - v[0]) * t, y, v[1] + (u[1] - v[1]) * t] }
      b.face('intonaco', C.light, [n[0], .1, n[1]], mix(p, a, foot), mix(q, c, foot), mix(q, c, band), mix(p, a, band))
      b.face(i === 0 ? 'rubble' : 'plain', i === 0 ? 0xddd6c6 : C.plaster, [n[0], .1, n[1]], mix(p, a, band), mix(q, c, band), mix(q, c, top), mix(p, a, top))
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
  const cinta = (p: Point, q: Point, inside: Point, top: (u: number) => number, h: number, pitch: number, gap: number, thick = .8, key: 'rubble' | 'intonaco' = 'intonaco') => {
    const { F, len } = facing(p, q, inside), foot = lowest(p, q, 12) - 1.3, n = Math.ceil(len / 1.1), P = (u: number, o: number): Point => [F.a[0] + F.d[0] * u + F.n[0] * o, F.a[1] + F.d[1] * u + F.n[1] * o]
    for (let i = 0; i < n; i++) {
      const u0 = len * i / n, u1 = len * (i + 1) / n, y = top((u0 + u1) / 2), ring = [P(u0, 0), P(u1, 0), P(u1, -thick), P(u0, -thick)]
      prism(key, C.light, ring, foot, y)
      solid(ring, y + h)
    }
    merli(F, 0, len, top, h, pitch, gap, -.5, 0, key)
  }
  const corte: Point = [-5, -48]
  cinta([6.4, -57.35], [.5, -57.35], corte, () => -1.35, .95, 1.17, .27)
  cinta([.5, -57.35], [-1.5, -54.1], corte, () => -1.35, .95, 1.2, .27)
  cinta([-1.5, -54.1], [-8.6, -54.1], corte, () => -1.5, .85, 1.42, .34)
  // Notice boards on the wall in front of the footbridge.
  const avvisi = frame([0, -54.1], [0, -1])
  fbox(avvisi, 'plain', 0xe4e2dc, 4.77, 5.83, -2.29, -1.5, 0, .04); fbox(avvisi, 'plain', 0xb9b2a2, 7.46, 8.12, -1.36, -.93, 0, .03)
  // Gate beside the wall, its leaf left open.
  fbox(frame([0, -54.5], [0, -1]), 'plain', 0xd6d2c4, 8.62, 9.05, gl(-9, -54.6), gl(-9, -54.6) + 2.15, -.1, .5)
  cinta([-10, -57.6], [-22.2, -57.3], [-15, -50], u => -1.35 - .05 * Math.abs(u - 6) - (Math.abs(u - 2.2) < 1 ? .5 : 0), .75, 1.5, .4, 1, 'rubble')
  cinta([-22.2, -57.3], [-22.4, -45], [-15, -50], u => -1.7 - .02 * u, .9, 1.35, .35, .8, 'rubble')
  muretto([[-10, -57.6], [-10.2, -54.6]], .9, p => gl(...p) - 1, () => -1.6, 1, .5)
}
