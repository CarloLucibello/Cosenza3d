import type { Ground, Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { Kit, frame, paint, type P2 } from '../places/kit.ts'

/**
 * Former Banca d'Italia (1916), Corso Umberto block. Plan from EUBUCCO: a 38 x 36 m body with a 14.5 m pavilion on the north side.
 * Frame f: u points north-north-west (azimuth 341°), v runs east; origin at the south-west corner.
 */
const ring: P2[] = [[-308.5, -486.0], [-306.7, -480.2], [-297.2, -483.3], [-284.4, -446.8], [-318.7, -435.9], [-330.9, -472.2], [-320.2, -475.8], [-322.4, -481.7]]
const f = frame(-318.7, -435.9, 341)
const court: P2[] = f.rect(13, 31, 12, 24)
const CORNICE = 9.9

function build(ground: Ground, _: unknown, mobile = false) {
  const k = new Kit(), obstacles: Obstacle[] = []
  const level = ground(...f.p2(20, 18)), roof = level + CORNICE + .9
  const Y = (h: number) => level + h
  const base = (x: number, z: number) => ground(x, z) - 1.2
  const sign = Math.sign(ring.reduce((s, a, i) => { const b = ring[(i + 1) % ring.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0))

  const wall = (a: P2, b: P2, s0: number, s1: number) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = (s: number): P2 => [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]
    return { out: [(b[1] - a[1]) * sign, (a[0] - b[0]) * sign] as P2, from: t(s0), to: t(s1), L }
  }
  const quad = (m: string, a: P2, b: P2, s0: number, s1: number, h0: number, h1: number, lift = .05) => {
    const w = wall(a, b, s0, s1)
    k.panel(m, w.from, w.to, Y(h0), Y(h1), w.out, lift)
  }
  const solid = (m: string, a: P2, b: P2, s0: number, s1: number, h0: number, h1: number, out: number, cap = true) => {
    const w = wall(a, b, s0, s1), n = Math.hypot(...w.out), o: P2 = [w.out[0] / n * out, w.out[1] / n * out]
    const r: P2[] = [w.from, w.to, [w.to[0] + o[0], w.to[1] + o[1]], [w.from[0] + o[0], w.from[1] + o[1]]]
    k.walls(m, r, Y(h0), Y(h1)); if (cap) k.cap(m, r, Y(h1))
  }

  const edges = ring.map((a, i): [P2, P2] => [a, ring[(i + 1) % ring.length]])
  edges.forEach(([a, b], i) => {
    const w = wall(a, b, 0, 0), out: [number, number, number] = [w.out[0], 0, w.out[1]]
    k.face('plaster', out, [a[0], base(...a), a[1]], [b[0], base(...b), b[1]], [b[0], roof, b[1]], [a[0], roof, a[1]])
    const L = w.L
    if (L < 4) return
    // plinth of rusticated stone with small cellar windows, pilasters, two storeys of windows, cornice
    solid('stone', a, b, 0, L, 0, 1.4, .12)
    const n = Math.max(2, Math.round(L / 4)), step = L / n
    for (let j = 0; j <= n; j++) {
      const s = j * step
      solid('lilac', a, b, Math.max(0, s - .35), Math.min(L, s + .35), 1.4, CORNICE, .12)
    }
    for (let j = 0; j < n; j++) {
      const c = (j + .5) * step
      // ground floor: window with iron grille under a lintel
      quad('lilac', a, b, c - .95, c + .95, 1.7, 4.1, .08)
      quad('frame', a, b, c - .8, c + .8, 1.85, 3.95, .12)
      for (let g = -.55; g <= .56; g += .22) quad('iron', a, b, c + g - .02, c + g + .02, 1.85, 3.95, .14)
      solid('lilac', a, b, c - 1.1, c + 1.1, 4.1, 4.4, .25)
      if (!mobile) quad('frame', a, b, c - .5, c + .5, .35, .95, .14)
      // first floor: tall window with brown shutters half open
      quad('lilac', a, b, c - .9, c + .9, 5.4, 8.3, .08)
      quad('glass', a, b, c - .7, c + .7, 5.55, 8.15, .13)
      quad('wood', a, b, c - 1.15, c - .72, 5.55, 8.15, .16); quad('wood', a, b, c + .72, c + 1.15, 5.55, 8.15, .16)
      solid('lilac', a, b, c - 1.15, c + 1.15, 8.3, 8.65, .22)
      solid('lilac', a, b, c - 1.0, c + 1.0, 5.0, 5.4, .2)
    }
    solid('lilac', a, b, 0, L, 4.6, 4.9, .2)
    solid('lilac', a, b, -.3, L + .3, CORNICE, CORNICE + .55, .5)
    solid('lilac', a, b, -.3, L + .3, CORNICE + .55, CORNICE + .9, .3)
  })

  // north pavilion: balcony over the entrance, attic with the inscription and three acroteria
  const [pa, pb] = edges[7]
  const L = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), c = L / 2
  solid('stone', pa, pb, c - 2.6, c + 2.6, 0, 1.1, 1.0, false)
  solid('stone', pa, pb, c - 2.2, c + 2.2, 1.1, 1.3, .8)
  quad('wood', pa, pb, c - 1.0, c + 1.0, 1.3, 5.0, .14)
  solid('lilac', pa, pb, c - 3.2, c + 3.2, 6.0, 6.3, 1.2)
  for (let i = 0; i < 9; i++) solid('lilac', pa, pb, c - 3.1 + i * .78, c - 3.1 + i * .78 + .25, 6.3, 7.3, 1.05)
  solid('lilac', pa, pb, c - 3.2, c + 3.2, 7.3, 7.55, 1.2)
  solid('plaster', pa, pb, c - 4.2, c + 4.2, CORNICE + .9, CORNICE + 2.5, .05)
  solid('lilac', pa, pb, c - 4.4, c + 4.4, CORNICE + 2.5, CORNICE + 2.9, .35)
  quad('lilac', pa, pb, c - 3.4, c + 3.4, CORNICE + 1.0, CORNICE + 2.2, .12)
  for (let i = 0; i < 14; i++) quad('frame', pa, pb, c - 2.9 + i * .44, c - 2.9 + i * .44 + .26, CORNICE + 1.3, CORNICE + 2.0, .16)
  for (const s of [c - 4.2, c, c + 4.2]) solid('stone', pa, pb, s - .4, s + .4, CORNICE + 2.9, CORNICE + 3.7, .3)

  // flat roof, a courtyard and the solar arrays seen from above
  k.cap('roofgrey', ring, roof, [court])
  k.cap('roofgrey', court, level + 7.6)
  court.forEach((a, i) => {
    const b = court[(i + 1) % court.length], w = wall(a, b, 0, 0)
    k.face('plaster', [-w.out[0], 0, -w.out[1]], [a[0], base(...a), a[1]], [b[0], base(...b), b[1]], [b[0], roof, b[1]], [a[0], roof, a[1]])
  })
  k.band('lilac', ring, roof - .35, roof + .1, .15)
  for (const [u0, u1, v0, v1] of [[4, 11, 3, 9], [8, 30, 27, 31.5]]) {
    const r = f.rect(u0, u1, v0, v1); k.walls('solar', r, roof, roof + .25); k.cap('solar', r, roof + .25)
  }
  obstacles.push({ ring, holes: [court], top: roof + 1 }, { ring: f.rect(38, 45, 11.4, 26), top: roof + 3.6 })
  const object = k.build({
    plaster: paint(0xe6dfae), lilac: paint(0xb0afc0), stone: paint(0xc5c1b6, 'stone'), frame: paint(0x2c2e31, 'smooth'),
    glass: paint(0x3f4b56, 'smooth'), wood: paint(0x4d382c, 'smooth'), iron: paint(0x1f2022, 'smooth'),
    roofgrey: paint(0xa3a199, 'smooth'), solar: paint(0x20283a, 'smooth'),
  })
  return { object, obstacles }
}

export default { name: 'ex-banca-italia', replace: ['1f22a3fbf11e4ff2-0'], build } satisfies Place
