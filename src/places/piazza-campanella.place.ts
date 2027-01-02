import * as THREE from 'three'
import { mix, random, type Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'
import { Kit, nearby, type P2 } from './kit.ts'

/**
 * Low wall of pale stone with an iron railing of vertical bars along the street side of the pavement of Piazza Tommaso Campanella, on
 * C3D-51F2A76B (photos 1, 3, 5, 10) and C3D-76FC265F/2 (2 January 2027): the wall stands on the kerb and the railing on the wall. The line is
 * 3 m east of the axis of the street in network.json, with two gaps where people come up from the street. Heights (wall .75 m, bars .7 m, 2.5 m
 * between posts, bars every 13 cm) and the length are estimated from the photographs.
 */
const line: P2[] = [[-127.1, -342.7], [-123.35, -328.3], [-117.8, -303.7]]
// Gaps, as distance from the first point of the line, from and to.
const gaps: [number, number][] = [[7.5, 10.2], [33.6, 36.3]]

export default {
  name: 'piazza-campanella',
  replace: [],
  build: (ground, _, mobile) => {
    const k = new Kit(), obstacles: Obstacle[] = [], wall = .75, bars = .7, thick = .16
    const lengths = line.slice(1).map((b, i) => Math.hypot(b[0] - line[i][0], b[1] - line[i][1])), total = lengths.reduce((a, b) => a + b, 0)
    const at = (d: number): P2 => {
      let rest = d
      for (let i = 0; i < lengths.length; i++) {
        if (rest <= lengths[i] || i === lengths.length - 1) { const t = rest / lengths[i]; return [mix(line[i][0], line[i + 1][0], t), mix(line[i][1], line[i + 1][1], t)] }
        rest -= lengths[i]
      }
      return line[0]
    }
    const open = (d: number) => gaps.some(([a, b]) => d > a - .01 && d < b + .01)
    const base = (d0: number, d1: number) => Math.min(ground(...at(d0)), ground(...at(d1)), ground(...at((d0 + d1) / 2)))
    // Pieces of at most 2 m that follow the ground, each with its own foot.
    const box = (d0: number, d1: number, half: number, y0: number | ((x: number, z: number) => number), y1: number, m: string) => {
      const [a, b] = [at(d0), at(d1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * half, nz = (b[0] - a[0]) / l * half
      k.prism(m, [[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]], y0, y1)
    }
    for (let d = 0; d < total - .01;) {
      let end = Math.min(total, d + 2)
      for (const [a, b] of gaps) { if (d < a && end > a) end = a; if (d >= a && d < b) end = Math.min(end, b) }
      if (!open(d + .01) && end - d > .05) {
        const y = base(d, end), top = y + wall
        box(d, end, thick, (x, z) => ground(x, z) - .25, top, 'stone')
        const [a, b] = [at(d), at(end)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l
        obstacles.push({ ring: [[a[0] - nx * thick, a[1] - nz * thick], [b[0] - nx * thick, b[1] - nz * thick], [b[0] + nx * thick, b[1] + nz * thick], [a[0] + nx * thick, a[1] + nz * thick]], top: top + bars })
        const n = Math.max(1, Math.round((end - d) / .12))
        for (let i = 0; i < n; i++) { const c = d + (i + .5) * (end - d) / n; box(c - .009, c + .009, .009, top, top + bars, 'iron') }
        for (const h of [.04, bars - .05]) box(d, end, .02, top + h - .02, top + h + .02, 'iron')
        for (const p of [d + .04, end - .04]) box(p - .03, p + .03, .03, top, top + bars + .04, 'iron')
      }
      d = end
    }
    // The trees of the survey that the wall would take away stay, as hand-placed plants: x, z, kind, height and crown radius in dm.
    const rand = random(2207), trees: [number, number, number, number, number][] = [[-119.5, -337.5, kinds.broadleaf, 130, 68], [-116.2, -317, kinds.broadleaf, 126, 54], [-118, -318.2, kinds.pine, 105, 41], [-113, -308.5, kinds.broadleaf, 148, 55]]
    addPlants(trees.map(([x, z, kind, dm, crown]) => plant(x, ground(x, z) - .1, z, kind, dm, rand, 1, crown)))
    const built = k.build({ stone: new THREE.MeshLambertMaterial({ color: 0xc9c3b1 }), iron: new THREE.MeshLambertMaterial({ color: 0x565d64 }) })
    nearby(built, mobile ? 120 : 350)
    const group = new THREE.Group()
    group.add(built)
    return { object: group, obstacles }
  },
} satisfies Place
