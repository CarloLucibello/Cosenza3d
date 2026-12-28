import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { flagstones } from '../../suolo.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { bar, column, dir, square } from './chiese.ts'

// Madonna di Lourdes at Roges (1985-1990): a square seen on the diagonal. The south-west corner is cut back into a
// glazed entrance under the roof, which rests on a round pillar carrying the cross.
// u runs from the centre to that corner, v to its right (north-west).
const f = frame(-1139.9, -3958.8, 231.6)
// Sides of the square, following the walls of the LiDAR footprint.
const g = frame(-1139.9, -3958.8, 6.6)
/** Half diagonal, and how far the entrance wall stands behind the corner. */
const D = 21, C = 6.5, SIDE = D * Math.SQRT2
/** Flat roof of the 2009 LiDAR: about 9.5 m at the north side and 10.3 m at the south. */
const roof = (x: number, z: number) => 213.1 + (z + 3972) * .031
const FLOOR = 204, SLAB = .45

export default {
  name: 'Chiesa della Madonna di Lourdes',
  replace: ['69b9fdcb54f24d55-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const low = (x: number, z: number) => ground(x, z) - 1
    const world = (r: [number, number][]) => r.map(p => f.p2(...p))
    const under = (x: number, z: number) => roof(x, z) - SLAB
    const lift = (p: P2, y: (x: number, z: number) => number, d = 0): P3 => [p[0], y(...p) + d, p[1]]
    const peak = roof(...f.p2(D, 0))

    // Walls: a pentagon, the square without its south-west corner.
    const walls = world([[-D, 0], [0, D], [D - C, C], [D - C, -C], [0, -D]])
    kit.walls('white', walls, low, FLOOR + 3)
    kit.walls('concrete', walls, FLOOR + 3, under)
    obstacles.push({ ring: walls, top: peak + .2 })

    // Roof slab over the whole square, with the porch of the cut corner.
    const slab = world([[D + .5, 0], [0, D + .5], [-D - .5, 0], [0, -D - .5]])
    kit.face('roof', [0, 1, 0], ...slab.map(p => lift(p, roof)))
    kit.face('wood', [0, -1, 0], ...slab.map(p => lift(p, under)))
    slab.forEach((a, i) => {
      const b = slab[(i + 1) % 4], [cx, cz] = f.p2(0, 0), out: P3 = [(a[0] + b[0]) / 2 - cx, 0, (a[1] + b[1]) / 2 - cz]
      kit.face('dark', out, lift(a, roof, -.2), lift(b, roof, -.2), lift(b, roof), lift(a, roof))
      kit.face('concrete', out, lift(a, under), lift(b, under), lift(b, roof, -.2), lift(a, roof, -.2))
    })
    obstacles.push({ ring: world([[D + .5, 0], [D - C, C + .5], [D - C, -C - .5]]), top: peak, overhead: true })

    // Solar panels in four fields, as in the aerial view of 2025.
    const fields = [[.9, 13.9, -13.9, -4.2], [.9, 13.9, -3.6, 12.6], [-8, .3, -13.9, -4.2], [-13.6, -8.2, -8, -4.2], [-13.6, .3, -3.6, 12.6]]
    for (const [u0, u1, v0, v1] of fields) {
      kit.face('panel', [0, 1, 0], ...g.rect(u0, u1, v0, v1).map(p => lift(p, roof, .07)))
      if (mobile) continue
      for (let u = u0 + 1.6; u < u1 - .5; u += 1.6)
        kit.face('white', [0, 1, 0], ...g.rect(u, u + .07, v0 + .1, v1 - .1).map(p => lift(p, roof, .09)))
    }

    /** A vertical rectangle on a face: along(s) gives the point, out the direction it looks. */
    const face = (along: (s: number) => P2, out: P2) => (m: string, s0: number, s1: number, y0: number, y1: number, d = .06) =>
      kit.panel(m, along(s0), along(s1), y0, y1, out, d)

    // The entrance wall across the corner, s = v.
    const front = face(v => f.p2(D - C, v), dir(f, 1, 0))
    front('white', -6.5, 6.5, FLOOR + 3, FLOOR + 3.6, .04)
    front('glass', -1.7, 1.7, FLOOR, FLOOR + 3.3)
    for (const v of [-1.7, -.85, 0, .85, 1.7]) front('dark', v - .05, v + .05, FLOOR, FLOOR + 3.3, .09)
    front('pane', -6.4, 6.4, FLOOR + 4, FLOOR + 7.4)
    for (const [a, b] of [[-6.4, -4.5], [-4.4, -2.4], [2.4, 4.4], [4.5, 6.4]]) front('glass', a, b, FLOOR + 4.8, FLOOR + 6, .08)
    for (let k = 0; k <= 8; k++) front('dark', -6.4 + k * 1.6 - .06, -6.4 + k * 1.6 + .06, FLOOR + 4, FLOOR + 7.4, .1)
    for (const y of [4, 4.8, 6, 7.4]) front('dark', -6.4, 6.4, FLOOR + y - .05, FLOOR + y + .05, .12)
    const [left, right] = [f.p2(D - C, C), f.p2(D - C, -C)]
    kit.panel('wood', right, left, FLOOR + 7.45, Math.min(under(...right), under(...left)) - .02, dir(f, 1, 0), .07)
    // The canopy over the doors comes to a point towards the pillar.
    const canopy = world([[D - C, -6.7], [D - C + 1, -6.7], [D - C + 1.9, 0], [D - C + 1, 6.7], [D - C, 6.7]])
    kit.walls('roof', canopy, FLOOR + 3.45, FLOOR + 3.8)
    kit.cap('roof', canopy, FLOOR + 3.8)
    kit.cap('dark', canopy, FLOOR + 3.45, [], true)
    obstacles.push({ ring: canopy, top: FLOOR + 3.8, overhead: true })

    // The two outer sides, s metres from the south-west corner: side +1 looks west, -1 looks south.
    const flank = (side: number) => (s: number, proud = 0): P2 => {
      const k = Math.SQRT1_2
      return f.p2(D - s * k + proud * k, side * (s * k + proud * k))
    }
    const west = face(s => flank(1)(s), dir(f, 1, 1)), south = face(s => flank(-1)(s), dir(f, 1, -1))
    // Brown slatted screens hanging under the roof along the porch.
    for (const side of [1, -1]) {
      const at = flank(side), a = at(.5, -.3), b = at(C * Math.SQRT2, -.3), out = dir(f, 1, side)
      const screen = [lift(a, under, -1.3), lift(b, under, -1.3), lift(b, under), lift(a, under)]
      kit.face('wood', [out[0], 0, out[1]], ...screen)
      kit.face('wood', [-out[0], 0, -out[1]], ...screen)
      if (!mobile) for (let s = .7; s < C * Math.SQRT2; s += .5) {
        const p = at(s, -.25)
        bar(kit, 'dark', lift(p, under, -1.3), lift(p, under), .07)
      }
    }
    // Glass turning the corner on the west side.
    west('pane', 9.25, 13, FLOOR, FLOOR + 7.4)
    for (const s of [9.3, 11.1, 12.95]) west('dark', s - .06, s + .06, FLOOR, FLOOR + 7.4, .09)
    for (const y of [3.5, 4.8, 6, 7.4]) west('dark', 9.25, 13, FLOOR + y - .05, FLOOR + y + .05, .11)
    // Sloping concrete fin and grey-blue plinth on the south side.
    {
      const at = flank(-1), out = dir(f, 1, -1), y0 = FLOOR + 4.2, y1 = FLOOR + 7.7
      const wall: P3[] = [[...at(11.4), y1], [...at(14.5), y1], [...at(17.6), y0]].map(([x, z, y]) => [x, y, z])
      const tip: P3[] = [[...at(11.4, .5), y1], [...at(14.5, .5), y1], [...at(17.6, .5), y0]].map(([x, z, y]) => [x, y, z])
      const mid = wall.reduce((s, p) => s.map((v, i) => v + p[i] / 3) as P3, [0, 0, 0] as P3)
      kit.face('roof', [out[0], 0, out[1]], ...tip)
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3
        const away = wall[i].map((v, k) => (v + wall[j][k]) / 2 - mid[k]) as P3
        kit.face('concrete', away, wall[i], wall[j], tip[j], tip[i])
      }
    }
    south('roof', 17, SIDE - .1, FLOOR - .6, FLOOR + 2.3, .08)
    south('glass', 27.4, 28.6, FLOOR, FLOOR + 2.4, .11)

    if (!mobile) {
      // Joints of the precast panels.
      for (let s = 18; s < SIDE - 1; s += 3.7) south('dark', s, s + .05, FLOOR + 3, under(...flank(-1)(s)) - .05, .03)
      for (let s = 16.5; s < SIDE - 1; s += 3.7) west('dark', s, s + .05, FLOOR + 3, under(...flank(1)(s)) - .05, .03)
      for (const [a, b] of [[walls[0], walls[1]], [walls[4], walls[0]]] as [P2, P2][]) {
        const out: P2 = [b[1] - a[1], a[0] - b[0]], [cx, cz] = f.p2(0, 0)
        const turn = Math.sign(out[0] * (a[0] - cx) + out[1] * (a[1] - cz))
        for (let t = .26; t < .99; t += .124) {
          const p: P2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
          const q: P2 = [a[0] + (b[0] - a[0]) * (t + .0017), a[1] + (b[1] - a[1]) * (t + .0017)]
          kit.panel('dark', p, q, FLOOR + 3, under(...p) - .05, [out[0] * turn, out[1] * turn], .03)
        }
      }
    }

    // V of stained glass behind the altar, on the north-east corner: known from inside, placed by estimate.
    for (const side of [1, -1]) {
      const at = (t: number): P2 => f.p2(-D + t * Math.SQRT1_2, side * t * Math.SQRT1_2), out = dir(f, -1, side)
      const l = Math.hypot(...out), n: P2 = [out[0] / l, out[1] / l]
      const p = (t: number, y: number, d: number): P3 => { const [x, z] = at(t); return [x + n[0] * d, y, z + n[1] * d] }
      kit.face('panel', [n[0], 0, n[1]], p(.4, FLOOR + 2, .06), p(.4, FLOOR + 8.6, .06), p(6, FLOOR + 8.6, .06))
      bar(kit, 'dark', p(.4, FLOOR + 2, .08), p(6, FLOOR + 8.6, .08), .12)
      bar(kit, 'dark', p(.4, FLOOR + 8.6, .08), p(6, FLOOR + 8.6, .08), .12)
      bar(kit, 'dark', p(.4, FLOOR + 2, .08), p(.4, FLOOR + 8.6, .08), .12)
      if (!mobile) for (const t of [1.8, 3.2, 4.6]) bar(kit, 'dark', p(t, FLOOR + 2 + (t - .4) * 6.6 / 5.6, .08), p(t, FLOOR + 8.6, .08), .07)
    }

    // The pillar at the corner and the cross on top of it.
    const corner = f.p2(D - .05, 0), top = roof(...corner) + .3
    column(kit, 'white', corner, low(...corner), FLOOR + 3, .42, 10)
    column(kit, 'concrete', corner, FLOOR + 3, top, .42, 10)
    const cross = (y: number, v = 0): P3 => f.p3(D - .05, y, v)
    bar(kit, 'wood', cross(top), cross(top + 3), .17)
    bar(kit, 'wood', cross(top + 2.05, -.95), cross(top + 2.05, .95), .17)
    for (const v of [-.95, .95]) bar(kit, 'wood', cross(top + 1.9, v), cross(top + 2.2, v), .1, .22)
    bar(kit, 'wood', cross(top + 3, -.14), cross(top + 3, .14), .2, .1)
    obstacles.push({ ring: square(corner, .42), top: top + 3.05 })

    // Raised forecourt and the steps down to the chequered square.
    const stair = (u0: number, u1: number, half: number, y: number) => {
      const ring = f.rect(u0, u1, -half, half)
      kit.walls('roof', ring, low, y)
      kit.cap('roof', ring, y)
      obstacles.push({ ring, top: y, tread: true })
    }
    stair(D - C, D + 2.2, 7, FLOOR)
    for (let k = 1; k <= 8; k++) {
      const u = D + 2.2 + (k - 1) * .34, y = FLOOR - k * .17
      if (y < ground(...f.p2(u + .17, 0)) + .04) break
      stair(u, u + .34, 6.5, y)
    }

    // Chequered square in front of the steps.
    for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) {
      const u = D + 2.2 + i * 2, v = -12 + j * 2
      const q = ([[u, v], [u + 2, v], [u + 2, v + 2], [u, v + 2]] as P2[]).map(([a, b]): P3 => {
        const [x, z] = f.p2(a, b)
        return [x, ground(x, z) + .08, z]
      })
      kit.face('square', [0, 1, 0], ...q)
    }

    const object = kit.build({
      concrete: paint(0xcbc7bb), white: paint(0xd4d4cf, 'smooth'), dark: paint(0x50534f, 'smooth'), pane: paint(0xa9bcb4, 'smooth'),
      glass: paint(0x2b363d, 'smooth'), wood: paint(0x684536, 'smooth'), roof: paint(0x7d838a, 'smooth'),
      panel: paint(0x35425a, 'smooth'),
      square: flagstones(paint(0x868988, 'smooth'), f.p2(D + 2.2, -12), dir(f, 1, 0), true),
    })
    return { object, obstacles }
  },
} satisfies Place
