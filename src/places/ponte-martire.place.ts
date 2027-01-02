import * as THREE from 'three'
import { mix, random, type Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'
import { martire } from '../martire.ts'
import { Kit, nearby, paint, type P2, type P3 } from './kit.ts'

/**
 * Banks of the Busento at the Ponte Mario Martire, on C3D-E014CA93 (2 January 2027): the iron railing along the top of the wall of the right bank, in
 * front of the small square with the cedar, and the reeds and shrubs of the left bank east of the bridge. The wall, its shelf and its footpath are in
 * banks.ts, driven by the third number of `r` in network.json. Positions come from the LiDAR at 1 m and the bearings of the photographs; heights of
 * the railing (1.25 m), of the reeds (up to 2.4 m, photo 5: the reeds of the game are cones, a stand is several of them) and the spacing of the bars (14 cm) are estimated.
 */
const top: [number, number, number][] = [[-86.89, -215.87, 233.68], [-83.92, -218.83, 233.48], [-80.28, -220.72, 233.48], [-76.52, -221.96, 233.58], [-72.6, -223.21, 233.78], [-68.73, -224.16, 233.78], [-65.11, -225.94, 233.78]]
const reeds: P2[] = [[-97.5, -241.3], [-94.4, -242.3], [-90.7, -244], [-87.1, -245.6], [-83.4, -247.2], [-79.8, -248.9], [-76.1, -250.5], [-72.6, -252.2]]
// A plane tree at the corner of the street that climbs away from the bridge, 12 m tall, in the photograph to the right of the lamp post.
const plane: P2 = [-119.2, -243.2]
// The plane trees that stand behind the wall of the right bank (photo 4). The crowns of the survey fall in front of the wall, and a tree that a wall
// (an obstacle) touches is dropped by forest(): they stand again 3.3 m behind its face. x, z, height and crown radius in dm.
const behind: [number, number, number, number][] = [[-75.3, -219.1, 84, 39], [-69, -221, 83, 38], [-63.8, -223.1, 100, 49], [-57.7, -225.3, 117, 40]]

export default {
  name: 'ponte-martire',
  replace: [],
  build: (ground, _, mobile) => {
    const k = new Kit(), obstacles: Obstacle[] = [], height = 1.25, post = .06
    for (let i = 1; i < top.length; i++) {
      const [a, b] = [top[i - 1], top[i]], length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const n = Math.max(1, Math.round(length / 2)), bars = Math.round(length / .14)
      const at = (t: number): [number, number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
      const box = (t: number, w: number, y0: number, y1: number, m: string) => {
        const [x, z, y] = at(t), u: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], s: P2 = [-u[1] * w, u[0] * w], c: P2 = [u[0] * w, u[1] * w]
        k.prism(m, [[x - c[0] - s[0], z - c[1] - s[1]], [x + c[0] - s[0], z + c[1] - s[1]], [x + c[0] + s[0], z + c[1] + s[1]], [x - c[0] + s[0], z - c[1] + s[1]]], y + y0, y + y1)
      }
      for (let j = 0; j <= n; j++) if (i === 1 || j) box(j / n, post, 0, height, 'iron')
      for (let j = 0; j < bars; j++) box((j + .5) / bars, .011, .08, height - .08, 'iron')
      // Two rails: on top and near the foot, thin strips along the line.
      const y = (a[2] + b[2]) / 2, w = .035, rx = -(b[1] - a[1]) / length * w, rz = (b[0] - a[0]) / length * w
      for (const h of [.1, height - .05]) k.prism('iron', [[a[0] - rx, a[1] - rz], [b[0] - rx, b[1] - rz], [b[0] + rx, b[1] + rz], [a[0] + rx, a[1] + rz]], y + h - .04, y + h)
      const nx = -(b[1] - a[1]) / length * .07, nz = (b[0] - a[0]) / length * .07
      obstacles.push({ ring: [[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]], top: Math.max(a[2], b[2]) + height })
    }
    // Wing walls of stone hold the street where it rises to the deck, 15 m on the north side and 4 on the south one, where the square is almost level with it, 30 cm thick, with a coping
    // 45 cm over the street. Their outer face is 6.4 m from the axis, the width of the deck and its parapets.
    const [a0, a1] = martire.axis, len = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), u: P2 = [(a1[0] - a0[0]) / len, (a1[1] - a0[1]) / len], n: P2 = [-u[1], u[0]]
    const spot = (end: 0 | 1, d: number, t: number): P2 => { const k = end ? 1 : -1, o = end ? a1 : a0; return [o[0] + u[0] * k * d + n[0] * t, o[1] + u[1] * k * d + n[1] * t] }
    for (const [end, reach] of [[0, 15], [1, 4]] as const) for (const side of [-1, 1]) for (let d = 0; d < reach; d += 2) {
      const e = Math.min(reach, d + 2), t0 = side * 6.1, t1 = side * 6.4
      const [p0, p1, q0, q1] = [spot(end, d, t0), spot(end, e, t0), spot(end, d, t1), spot(end, e, t1)]
      const top = (p: P2) => ground(...p) + .45, low = Math.min(...[spot(end, d, side * 8.6), spot(end, e, side * 8.6), q0, q1].map(p => ground(...p))) - .5
      const v = (p: P2, y: number): P3 => [p[0], y, p[1]]
      for (const [a, b, s] of [[p0, p1, -side], [q0, q1, side]] as [P2, P2, number][]) k.face('stone', [n[0] * s, 0, n[1] * s], v(a, low), v(b, low), v(b, top(b)), v(a, top(a)))
      k.face('stone', [0, 1, 0], v(p0, top(p0)), v(p1, top(p1)), v(q1, top(q1)), v(q0, top(q0)))
      for (const [p, q, out] of [[p0, q0, end ? [-u[0], 0, -u[1]] : [u[0], 0, u[1]]], [p1, q1, end ? [u[0], 0, u[1]] : [-u[0], 0, -u[1]]]] as [P2, P2, P3][]) k.face('stone', out, v(p, low), v(q, low), v(q, top(q)), v(p, top(p)))
      obstacles.push({ ring: [p0, p1, q1, q0], top: Math.max(top(p0), top(p1)) })
    }
    const extra = k.build({ iron: new THREE.MeshLambertMaterial({ color: 0x24262a }), stone: paint(0xa39a86, 'stone') })
    nearby(extra, mobile ? 90 : 260)

    const rand = random(4417), plants = []
    for (const [x, z] of reeds) for (let j = 0; j < 5; j++) {
      const u = x + (rand() - .5) * 7, v = z + (rand() - .5) * 5
      for (let r = 0; r < 3; r++) {
        const p = u + (rand() - .5) * 1.6, q = v + (rand() - .5) * 1.6
        plants.push(plant(p, ground(p, q) - .1, q, kinds.reed, 12 + Math.floor(rand() * 13), rand))
      }
      if (rand() < .45) plants.push(plant(u, ground(u, v) - .1, v, kinds.shrub, 24 + Math.floor(rand() * 10), rand, 1.1))
    }
    for (const [x, z, dm, crown] of behind) plants.push(plant(x, ground(x, z) - .1, z, kinds.broadleaf, dm, rand, 1, crown))
    plants.push(plant(plane[0], ground(...plane) - .1, plane[1], kinds.broadleaf, 120, rand, 1, 42))
    addPlants(plants)
    const group = new THREE.Group()
    group.add(extra)
    return { object: group, obstacles }
  },
} satisfies Place
