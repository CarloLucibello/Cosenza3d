import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import { weather } from '../../materials.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { bar, hull } from '../nord/chiese.ts'

// PalaPirossigeno on via Parigi. u runs east, v south, from the middle of the vault. Volumes on the LiDAR of 2009,
// the eastern front on photos of 2011 and 2025.
const f = frame(-2025.5, -6531.5, 90)
const HALF = 24.5, SPRING = 14.2, RISE = 8.6, WEST = -27.5, EAST = 26.5
const R = (HALF * HALF + RISE * RISE) / (2 * RISE)
const arch = (v: number) => SPRING + RISE - R + Math.sqrt(R * R - v * v)
/** Sill of the translucent gables and the half width over which the arch stands above it. */
const SILL = 14.6, LIMIT = Math.sqrt(R * R - (R - SPRING - RISE + SILL) ** 2)
/** Front of the low entrance block and height of its openings. */
const PORCH = 34.2, DOOR = 3.4
/** Lower edge of the grey field on the front: the white sweep below it dips towards the middle. */
const SWEEP: P2[] = [[19.5, 11.4], [14, 9.7], [8, 8.9], [2, 8.7], [-4, 9.2], [-10, 10.4], [-14, 11.6], [-19.5, 13.6]]

const render = (color: number) => weather(new THREE.MeshLambertMaterial({ color }), 'render')

const place: Place = {
  name: 'PalaPirossigeno',
  replace: ['dfffe16c92374c9e-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const base = ground(...f.p2(0, 0))
    const low = (x: number, z: number) => ground(x, z) - 1
    const at = (u: number, v: number, h: number) => f.p3(u, base + h, v)
    const up: P3 = [0, 1, 0], east: P3 = [1, 0, 0], west: P3 = [-1, 0, 0], south: P3 = [0, 0, 1], north: P3 = [0, 0, -1]
    const solid = (u0: number, u1: number, v0: number, v1: number, h: number) =>
      obstacles.push({ ring: f.rect(u0, u1, v0, v1), top: base + h })
    /** Block with a flat roof behind a low parapet. */
    const block = (m: string, u0: number, u1: number, v0: number, v1: number, h: number) => {
      const ring = f.rect(u0, u1, v0, v1)
      kit.walls(m, ring, low, base + h); kit.cap('flat', ring, base + h - .35)
      kit.walls(m, ring, base + h - .35, base + h, true)
      solid(u0, u1, v0, v1, h)
    }
    /** Vertical face at u looking east (s = 1) or west, and at v looking south or north. */
    const face = (m: string, u: number, v0: number, v1: number, h0: number, h1: number, s = 1) =>
      kit.face(m, s > 0 ? east : west, at(u, v0, h0), at(u, v1, h0), at(u, v1, h1), at(u, v0, h1))
    const side = (m: string, v: number, u0: number, u1: number, h0: number, h1: number, s = 1) =>
      kit.face(m, s > 0 ? south : north, at(u0, v, h0), at(u1, v, h0), at(u1, v, h1), at(u0, v, h1))

    // Barrel vault from east to west, with its dark edge over the two gables.
    const n = mobile ? 14 : 28, U0 = WEST - .8, U1 = EAST + .8
    for (let i = 0; i < n; i++) {
      const a = -HALF + 2 * HALF * i / n, b = a + 2 * HALF / n, out: P3 = [0, 1, (a + b) / 2 / R]
      kit.face('roof', out, at(U0, a, arch(a)), at(U1, a, arch(a)), at(U1, b, arch(b)), at(U0, b, arch(b)))
      for (const [u, s, wall] of [[U1, 1, EAST], [U0, -1, WEST]]) {
        kit.face('frame', s > 0 ? east : west, at(u, a, arch(a) - .45), at(u, b, arch(b) - .45), at(u, b, arch(b)), at(u, a, arch(a)))
        kit.face('frame', [0, -1, 0], at(wall, a, arch(a) - .45), at(u, a, arch(a) - .45), at(u, b, arch(b) - .45), at(wall, b, arch(b) - .45))
      }
      // Dark walls up to the sill.
      for (const [u, s] of [[EAST, 1], [WEST, -1]])
        kit.face('dark', s > 0 ? east : west, at(u, a, -.5), at(u, b, -.5), at(u, b, Math.min(SILL, arch(b) - .2)), at(u, a, Math.min(SILL, arch(a) - .2)))
    }
    // Seams of the metal roof.
    if (!mobile) for (let u = U0 + 3; u < U1; u += 6) for (let i = 0; i < 14; i++) {
      const a = -HALF + 2 * HALF * i / 14, b = a + HALF / 7
      bar(kit, 'seam', at(u, a, arch(a) + .02), at(u, b, arch(b) + .02), .14, .08)
    }
    // Translucent ribbed gables above the walls.
    for (let i = 0; i < n; i++) {
      const a = -LIMIT + 2 * LIMIT * i / n, b = a + 2 * LIMIT / n
      for (const [u, s] of [[EAST + .02, 1], [WEST - .02, -1]])
        kit.face('panel', s > 0 ? east : west, at(u, a, SILL), at(u, b, SILL), at(u, b, Math.max(SILL, arch(b) - .4)), at(u, a, Math.max(SILL, arch(a) - .4)))
    }
    for (let v = -LIMIT + .6; v < LIMIT; v += mobile ? 2.4 : 1.1) for (const [u, s] of [[EAST, 1], [WEST, -1]])
      if (arch(v) - .5 > SILL) face('rib', u + .06 * s, v - .05, v + .05, SILL, arch(v) - .45, s)
    for (const [u, s] of [[EAST, 1], [WEST, -1]]) face('frame', u + .1 * s, -LIMIT, LIMIT, SILL - .12, SILL + .08, s)
    solid(WEST, EAST, -12, 12, 22.8)
    solid(WEST, EAST, -19, 19, 21)
    solid(WEST, EAST, -HALF, HALF, 18.4)

    // White sweep and the row of square windows on the eastern front.
    for (let i = 0; i + 1 < SWEEP.length; i++) {
      const [a, p] = SWEEP[i], [b, q] = SWEEP[i + 1]
      kit.face('white', east, at(EAST + .06, a, 5), at(EAST + .06, b, 5), at(EAST + .06, b, q), at(EAST + .06, a, p))
    }
    for (const v of [11, 7.2, 3.4, -.4, -4.2, -8, -11.8]) {
      face('light', EAST + .1, v - 1.55, v + 1.55, 10.25, 12.75)
      face('glass', EAST + .14, v - 1.4, v + 1.4, 10.4, 12.6)
      if (!mobile) {
        for (const d of [-.47, .47]) face('light', EAST + .18, v + d - .04, v + d + .04, 10.4, 12.6)
        face('light', EAST + .18, v - 1.4, v + 1.4, 11.46, 11.54)
      }
    }
    for (const v of [-9, -3, 3, 9]) face('glass', WEST - .1, v - 1.2, v + 1.2, 10.4, 12.2, -1)

    // Long wings with grey fins and three rows of windows.
    for (const [v0, v1, wall, u1, s] of [[24.5, 30.5, 30.5, 23.5, 1], [-32.5, -24.5, -32.5, 24.5, -1]]) {
      const u0 = -u1
      block('white', u0, u1, v0, v1, 14.4)
      const bays = 10, step = (u1 - u0) / bays
      for (let i = 0; i <= bays; i++) {
        const u = u0 + step * i
        hull(kit, 'mid',
          [at(u - .35, wall, 0), at(u + .35, wall, 0), at(u + .35, wall + .3 * s, 0), at(u - .35, wall + .3 * s, 0)],
          [at(u - .35, wall, 14), at(u + .35, wall, 14), at(u + .35, wall + .3 * s, 14), at(u - .35, wall + .3 * s, 14)])
        if (i === bays) continue
        for (const [h0, h1] of [[1.8, 3.8], [6, 8], [10.2, 12.2]]) side('glass', wall + .06 * s, u + 1.2, u + step - 1.2, h0, h1, s)
      }
      side('light', wall + .08 * s, u0, u1, 4.6, 5.2, s)
    }

    // Four taller corner blocks; the two towards the street slope down into the front.
    for (const [u0, u1, v0, v1] of [[23.5, 35.5, 20.5, 34.5], [24.5, 35.5, -33.5, -19.5], [-35.5, -23.5, 19.5, 33.5], [-33.5, -23.5, -30.5, -19.5]])
      block('dark', u0, u1, v0, v1, 14.4)
    for (const [inner, outer] of [[15.5, 20.5], [-14.5, -19.5]]) {
      const quad = (h0: number, h1: number) => [at(32.5, inner, h0), at(35.5, inner, h0), at(35.5, outer, h1), at(32.5, outer, h1)]
      hull(kit, 'dark', quad(0, 0), quad(3.6, 14.4))
      const half = (inner + outer) / 2
      for (const [a, b, h] of [[inner, half, 9], [half, outer, 14.4]]) solid(32.5, 35.5, Math.min(a, b), Math.max(a, b), h)
    }
    // The mural of the 2025 photos keeps only its dark ground, without the figures, beside a white wedge.
    face('mural', 35.56, 22, 33.2, 1.4, 13.6)
    kit.face('white', south, at(29, 34.56, -.3), at(35.5, 34.56, -.3), at(35.5, 34.56, 10.5))
    for (const [u, v] of [[29.5, 34.56], [-29.5, 33.56]]) for (const h of [3, 7.4]) side('glass', v + .02, u - 4.5, u - 2.3, h, h + 1.6)

    // Entrance block: red recesses between grey pillars, under a striped band.
    const openings: P2[] = [[-12.6, -9.4], [-8.2, -4.4], [-3.6, 1.2], [7.9, 14.9]]
    const porch = f.rect(EAST, PORCH, -13, 20.5)
    kit.cap('flat', porch, base + 5.2)
    side('dark', -13, EAST, PORCH, -.5, 5.6, -1); side('dark', 20.5, EAST, PORCH, -.5, 5.6)
    let from = -13
    for (const [a, b] of openings) {
      face('mid', PORCH, from, a, -.5, DOOR)
      face('red', PORCH - 2.6, a, b, -.3, DOOR)
      face('frame', PORCH - 2.55, (a + b) / 2 - .9, (a + b) / 2 + .9, -.1, 2.4)
      side('red', a, PORCH - 2.6, PORCH, -.3, DOOR)
      side('red', b, PORCH - 2.6, PORCH, -.3, DOOR, -1)
      kit.face('red', [0, -1, 0], at(PORCH - 2.6, a, DOOR), at(PORCH, a, DOOR), at(PORCH, b, DOOR), at(PORCH - 2.6, b, DOOR))
      from = b
    }
    face('mid', PORCH, from, 20.5, -.5, DOOR)
    face('mid', PORCH, -13, 20.5, DOOR, 5.6)
    for (let v = -12.6; v < 20; v += 1.5) face('stripe', PORCH + .04, v, v + .75, DOOR + .1, 5.5)
    face('mid', PORCH - .3, -13, 20.5, 5.2, 5.6, -1)
    solid(EAST, PORCH, -13, 20.5, 5.6)

    // White block at the northern end of the front, with a tiled canopy.
    block('white', EAST, 33.6, -19.5, -13, 12.6)
    kit.face('tile', [.5, 1, 0], at(33.6, -19.5, 7.9), at(33.6, -13, 7.9), at(35.2, -13, 6.8), at(35.2, -19.5, 6.8))
    kit.face('frame', [-.5, -1, 0], at(33.6, -19.5, 7.8), at(33.6, -13, 7.8), at(35.2, -13, 6.75), at(35.2, -19.5, 6.75))
    for (const [h0, h1] of [[1.2, 2.8], [3.9, 5.8], [9, 10.9]]) face('glass', 33.66, -18.6, -13.8, h0, h1)
    obstacles.push({ ring: f.rect(33.6, 35.2, -19.5, -13), top: base + 7.9, overhead: true })

    // Low sloping strip towards the motorway.
    const strip = (h0: number, h1: number) => [at(-32.5, -19.5, h1), at(WEST, -19.5, h0), at(WEST, 19.5, h0), at(-32.5, 19.5, h1)]
    hull(kit, 'dark', strip(-.5, -.5), strip(6.8, 4.8))
    solid(-32.5, WEST, -19.5, 19.5, 6.8)

    // Railing along the street front, with the red gate left open.
    const rail = 43, gate: P2 = [26, 31]
    for (const [a, b] of [[-33.5, gate[0]], [gate[1], 36]]) {
      const posts = Math.ceil((b - a) / 2.5)
      for (let i = 0; i <= posts; i++) bar(kit, 'rail', at(rail, a + (b - a) * i / posts, -.3), at(rail, a + (b - a) * i / posts, 2.25), .09)
      for (const h of [.25, 1.2, 2.1]) bar(kit, 'rail', at(rail, a, h), at(rail, b, h), .06)
      if (!mobile) for (let v = a + .3; v < b; v += .3) bar(kit, 'rail', at(rail, v, .15), at(rail, v, 2.2), .025)
      solid(rail - .1, rail + .1, a, b, 2.3)
    }
    for (const v of gate) {
      for (const u of [rail, rail - 2.4]) bar(kit, 'red', at(u, v, -.3), at(u, v, 2.5), .12)
      for (const h of [.2, 2.4]) bar(kit, 'red', at(rail, v, h), at(rail - 2.4, v, h), .1)
      for (let u = rail - 2; u < rail; u += .4) bar(kit, 'red', at(u, v, .2), at(u, v, 2.4), .04)
      solid(rail - 2.4, rail, v - .08, v + .08, 2.5)
    }

    const object = kit.build({
      dark: render(0x66676b), mid: render(0x8e8f93), light: render(0xc3c3bf), white: render(0xe2e0da), stripe: render(0xacacaa),
      roof: paint(0x54433f, 'smooth'), seam: paint(0x46383a, 'smooth'), flat: paint(0x9b9a95, 'smooth'),
      panel: paint(0x9ca1a5, 'smooth'), rib: paint(0x868c91, 'smooth'), glass: paint(0x35424c, 'smooth'),
      frame: paint(0x3e3e42, 'smooth'), red: render(0xa63c2a), mural: paint(0x2b2729, 'smooth'),
      tile: paint(0x6b4b42, 'tiles'), rail: paint(0x83878b, 'smooth'),
    })
    return { object, obstacles }
  },
}

export default place
