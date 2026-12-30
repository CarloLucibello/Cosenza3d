import type { Point } from '../geo.ts'
import { C, type Attrezzi, type Foro } from './attrezzi.ts'
import type { Key, Vec } from './batch.ts'
import { arch, frame, rect, type UV } from './build.ts'

export const north = -35.6, east = -36.3, court = -12.9
/** Arches of the portico: centre and width along the front, from left to right as seen from the entrance. */
export const arcate: [number, number][] = [[2.72, 2.7], [6.575, 2.75], [10.475, 2.75]]
export const portalBack = -32.5, passaggio = [-7.95, -5.2] as const
const spring = 3.62
const box = (u0: number, u1: number, y0: number, y1: number): UV[] => [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]

/** Everything between the ditch and the courtyard: portico, west block, block with the two large windows, terrace to its east. */
export function alaNord(k: Attrezzi) {
  const { b, foto, parete, flat, fbox, prism, walls, cap, solid, solids, toWorld, base, bar, railing, quoin, opening, facing, ring4, phone } = k
  const N = frame([0, north], [0, -1]), E = frame([0, east], [0, -1])
  const infissi: Foro = { ring: [], depth: .14, reveal: ['plain', C.brick], back: 'nord' }

  // ---- portico and west block: one wall, read on photo 138 --------------------------------------
  const finestre = [box(2.31, 3.24, 6.27, 8.26), box(6.01, 7.14, 5.91, 8.24), box(10, 10.96, 6.25, 8.22)]
  parete(N, 'nord', [[1, -.6], [12.3, -.6], [12.3, 10.25], [1, 10.25]], [
    ...arcate.map(([u, w]): Foro => ({ ring: arch(u, 0, w, spring + w / 2, false, 12), depth: .02, back: null })),
    ...finestre.map(ring => ({ ...infissi, ring })),
  ])
  parete(N, 'nord', [[12.3, -.6], [24.6, -.6], [24.6, 9.05], [14, 12.33], [12.3, 11.5]], [
    { ring: box(18.02, 18.62, 4.72, 6.5), depth: .4, fondo: box(18.02, 18.3, 4.8, 6.42), reveal: 'nord', back: C.dark },
  ])
  if (phone) {
    for (const [i, r] of finestre.entries()) {
      const [[u0, y0], [u1], [, y1]] = r
      fbox(N, 'plain', C.brick, u0 - .2, u0, y0, y1, 0, .02); fbox(N, 'plain', C.brick, u1, u1 + .2, y0, y1, 0, .02)
      flat(N, 'ashlar', C.ash, [[u0 - .15, y1 + .05], [u1 + .15, y1 + .05], [u1 + .55, y1 + .5], [u0 - .55, y1 + .5]], .03)
      if (i === 1) continue
    }
    for (const [u, w] of arcate) k.archRing(N, u, 0, w, spring + w / 2, .33)
    for (const u of [4.62, 8.52, 12.1]) quoin(N, u, 0, spring, u > 12 ? .5 : 1.1, .03)
    flat(N, 'plain', C.plaster, [[24.6, 8.1], [24.6, 9.05], [14, 12.33], [12.3, 11.5], [12.3, 11.1], [14, 11.4]], .03)
  }
  fbox(N, 'ashlar', C.ash, .9, 12.9, -.5, .02, 0, .1)
  // The foot of the wall that the photographs cut off, down to the rocks of the ditch.
  flat(N, 'intonaco', 0xd3d1cd, [[1, -1.8], [24.6, -1.8], [24.6, -.6], [1, -.6]], 0)

  // Barrel vaults behind the arches, stone for the depth of the front wall and plaster beyond.
  const stoneEnd = north + .75, steps = 14
  for (const [u, w] of arcate) {
    const x = -u, radius = w / 2
    for (const [z0, z1, key, color] of [[north, stoneEnd, 'ashlar', C.soffit], [stoneEnd, portalBack, 'plain', C.vault]] as [number, number, Key, number][]) {
      for (let j = 0; j < steps; j++) {
        const [a, c] = [Math.PI * j / steps, Math.PI * (j + 1) / steps], p = (t: number, z: number): Vec => [x + Math.cos(t) * radius, spring + Math.sin(t) * radius, z]
        b.face(key, color, [-Math.cos((a + c) / 2), -Math.sin((a + c) / 2), 0], p(a, z0), p(c, z0), p(c, z1), p(a, z1))
      }
      for (const s of [-1, 1]) b.face(key, color, [-s, 0, 0], [x + s * radius, 0, z0], [x + s * radius, 0, z1], [x + s * radius, spring, z1], [x + s * radius, spring, z0])
    }
    if (phone) for (const s of [-1, 1]) fbox(frame([x + s * radius, north], [-s, 0]), 'ashlar', C.ash, s < 0 ? -.75 : 0, s < 0 ? 0 : .75, spring - .2, spring, 0, .06)
    flat(N, 'plain', C.back, arch(u, 0, w, spring + radius, false, 12), portalBack - north > 0 ? -(portalBack - north) : 0)
    const z = -34.5
    bar([x, 3.32, z], [x, spring + radius, z], .011)
    for (const [r, y0, y1, color] of [[.15, 3.21, 3.32, C.iron], [.094, 2.94, 2.99, C.iron], [.078, 2.99, 3.21, 0xe8ac62]]) k.box('plain', color, x - r, x + r, y0, y1, z - r, z + r)
    for (const a of [-1, 1]) for (const c of [-1, 1]) bar([x + a * .093, 2.99, z + c * .093], [x + a * .139, 3.21, z + c * .139], .012)
  }
  const [door] = arcate[1], back = north - portalBack
  flat(N, 'ashlar', 0x7d7060, arch(door, 2.85, 1.88, 1.6), back + .02)
  fbox(N, 'ashlar', 0x9a8f7e, door - 1.1, door + 1.1, .02, 2.88, back - .1, back + .07)
  fbox(N, 'plain', 0x8f8474, door - .94, door + .94, .15, 2.66, back + .08, back + .14)
  cap('ashlar', C.path, rect(-12.3, -1, north, portalBack), .02)
  for (const [u, w] of [arcate[0], arcate[2]]) {
    const a: Point = [-u - w / 2, north + .12], c: Point = [-u + w / 2, north + .12]
    railing(a, c, .02, 1, 1.4, .02, [[.13, .009], [.31, .009], [.49, .009], [.67, .009], [.85, .009], [1, .029]], .022, C.steel)
    solid(ring4(a, c, .05), 1.02)
  }

  // ---- roofs --------------------------------------------------------------------------------------
  const tiles = (color: number, up: Vec, ...p: Vec[]) => b.face('roof', color, up, ...p)
  const gronda = (a: Vec, c: Vec) => bar([a[0], a[1] - .06, a[2]], [c[0], c[1] - .06, c[2]], .045, C.gutter)
  const ridge = 13.62, ridgeZ = -23.2, eaveN = 10.12, eaveS = 9.92
  tiles(C.tile, [0, 1, -.3], [-12.45, eaveN, north - .35], [-1, eaveN, north - .35], [-1, ridge, ridgeZ], [-12.45, ridge, ridgeZ])
  tiles(C.tile, [0, 1, .3], [-13.05, eaveS, court + .32], [4.35, eaveS, court + .32], [4.35, ridge, ridgeZ], [-13.05, ridge, ridgeZ])
  gronda([-12.4, eaveN, north - .37], [-1.05, eaveN, north - .37]); gronda([-13.05, eaveS, court + .34], [3.35, eaveS, court + .34])
  b.face('rubble', C.wall, [1, 0, 0], [4.2, 9.7, court], [4.2, 9.7, ridgeZ], [4.2, ridge - .05, ridgeZ], [4.2, eaveS + .05, court])
  // The ridge goes on behind the plastered gable, over the lower roof of the west block.
  tiles(C.tile, [0, 1, .3], [-13.05, 11.74, -17.8], [-13.05, ridge, ridgeZ], [-14.3, ridge, ridgeZ]); tiles(C.tile, [0, 1, -.3], [-12.45, 12, -29.1], [-12.45, ridge, ridgeZ], [-14.3, ridge, ridgeZ])
  b.face('plain', C.plaster, [-1, 0, 0], [-13.1, 11.5, -17.8], [-14.25, ridge - .04, ridgeZ], [-12.5, 11.5, -29.1])
  k.box('roof', 0xb59d89, -14.3, 4.3, ridge - .06, ridge + .12, ridgeZ - .16, ridgeZ + .16)
  // The west block falls to the west. Its ridge runs askew, as the LiDAR shows, and reaches the plastered east side at the courtyard.
  tiles(C.tileOld, [-.3, 1, 0], [-24.85, 8.97, north - .2], [-22.75, 9.86, court + .2], [-13.1, 12.95, court + .2], [-14, 12.38, north - .2])
  tiles(C.tileOld, [.3, 1, 0], [-14, 12.38, north - .2], [-13.05, 12.95, court + .2], [-11.95, 11.33, north - .2])
  b.face('plain', C.plaster, [1, 0, 0], [-12.3, 9.9, north], [-13.05, 9.7, court], [-13.05, 12.9, court], [-12.3, 11.5, north])
  const ovest: Point[] = [[-24.6, north], [-22.5, court]]
  const W = facing(ovest[0], ovest[1], [-12, -24])
  b.face('rubble', C.wall, [W.F.n[0], 0, W.F.n[1]], [ovest[0][0], -1.2, ovest[0][1]], [ovest[1][0], -.6, ovest[1][1]], [ovest[1][0], 9.93, ovest[1][1]], [ovest[0][0], 9.05, ovest[0][1]])
  for (const u of [5, 14.5]) opening(W.F, u, 5.6, .7, 1.7, { rim: .14 })

  // ---- block with the two large windows ------------------------------------------------------------
  const low = 11.05, high = 16.15, top = -23.3, se = 8.65
  const monofora = (u: number, y: number): Foro => ({ ring: arch(u, y, 1.42, 2.62), fondo: arch(u, y + .06, .92, 2.33), depth: .38, reveal: 'torre', back: 'torre' })
  const bassa = (u: number, y: number): Foro => ({ ring: arch(u, y, 1.24, 1.02, false, 7).map(([s, q]): UV => [s, Math.min(q, y + 1.02)]), depth: .3, reveal: 'torre', back: 'torre' })
  parete(E, 'torre', [[-7.9, -.9], [1, -.9], [1, low], [-7.9, low]], [monofora(-1.6, 2.68), monofora(-5.77, 3.5), bassa(-1.62, .1), bassa(-5.68, .13)])
  if (phone) {
    for (const [u, w] of [[-1.57, 1.61], [-5.53, 1.94]]) {
      fbox(E, 'plain', C.glass, u - w / 2, u + w / 2, 8.02, 9.7, 0, .03)
      flat(E, 'ashlar', C.ash, [[u - w / 2 - .2, 9.75], [u + w / 2 + .2, 9.75], [u + w / 2 + .65, 10.15], [u - w / 2 - .65, 10.15]], .03)
    }
    for (const [u, y] of [[-1.6, 2.68], [-5.77, 3.5]]) k.archRing(E, u, y, 1.42, 2.62, .33)
    quoin(E, .55, 0, 8.9, .8, .03)
  }
  fbox(E, 'ashlar', 0xc9c5ba, -7.9, 1.1, -.36, -.02, 0, .09)
  // sides above the roofs around it
  b.face('ashlar', C.ash, [-1, 0, 0], [-1, -1.2, east], [-1, -.6, north + .02], [-1, low + .26, north + .02], [-1, low, east])
  b.face('rubble', C.wall, [-1, 0, 0], [-1, 9.9, north], [-1, 9.9, top], [-1, high, top], [-1, low + .26, north])
  b.face('rubble', C.wall, [1, 0, 0], [7.9, 10.2, east], [se, 9.7, top], [se, high, top], [7.9, low, east])
  b.face('rubble', C.wall, [0, 0, 1], [-1, 9.7, top], [se, 9.7, top], [se, high, top], [-1, high, top])
  tiles(C.tile, [0, 1, -.3], [-1.18, low - .12, east - .35], [8.08, low - .12, east - .35], [se + .18, high + .04, top + .1], [-1.18, high + .04, top + .1])
  gronda([-1.15, low - .12, east - .37], [8.05, low - .12, east - .37])
  bar([-1.12, low - .2, east + .3], [-1.12, .1, east + .3], .055, C.gutter)

  // ---- terrace east of it -------------------------------------------------------------------------
  const ne: Point[] = [[7.9, east], [18, east], [18, -25], [16, -21.5], [7.9, -21.5]], terrace = 10.3
  walls('rubble', C.wall, ne, -1.2, terrace)
  cap('ashlar', C.grey, ne, terrace)
  fbox(E, 'ashlar', C.grey, -18, -7.9, -.36, -.02, 0, .09)
  for (const [p, q] of [[[7.9, east + .3], [17.7, east + .3]], [[17.7, east + .3], [17.7, -25]], [[17.7, -25], [15.7, -21.5]]] as [Point, Point][]) {
    prism('rubble', C.wall, ring4(p, q, .6), terrace - .1, terrace + .45, { key: 'ashlar', color: C.ash })
    railing(p, q, terrace + .45, .9, 2.4)
  }
  const nec = facing([18, east], [18, -25], [9, -28])
  for (const u of [3, 7.6]) opening(nec.F, u, 6.6, 1.5, 2, { glass: C.glass, rim: .1 })
  opening(nec.F, 5.3, 2.4, 1, 2.6, { arch: 1 })
  quoin(E, -17.6, -.3, terrace, .8)
  const sud: Point[] = [[4.2, top], [16, top], [15.95, -7.2], [4.2, -7.2]]
  prism('rubble', C.wall, sud, -1.2, 9.75, { key: 'ashlar', color: C.grey })

  // ---- collisions ---------------------------------------------------------------------------------
  solid([[-24.6, north], [-19.5, north], [-18, court], [-22.5, court]], 11.2)
  solid([[-19.5, north], [-12.3, north], [-12.8, court], [-18, court]], 12.9)
  const portico = rect(-12.3, 4.2, north, court), [x0, x1] = passaggio
  solids.push({ ring: portico.map(toWorld), top: base + ridge, overhead: true })
  solid([[-12.3, north], [x0, north], [x0, portalBack], [x1, portalBack], [x1, north], [4.2, north], [4.2, court], [-12.3, court]], 10.4)
  solid([[-1, east], [7.9, east], [se, top], [-1, top]], high)
  solid(ne, terrace + .6)
  solid(sud, 9.8)
}
