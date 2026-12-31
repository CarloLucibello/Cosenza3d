import * as THREE from 'three'
import { addPlants, kinds, plant, type Plant } from '../vegetation.ts'
import { random, type Ground, type Point } from '../geo.ts'
import type { Batch, Vec } from './batch.ts'
import { lerp, rect } from './build.ts'

type Solid = (ring: Point[], top: number) => void
const up: Vec = [0, 1, 0]
const vertex = ([x, z]: Point, y: number): Vec => [x, y, z]

/** The retaining wall turns around the south-east corner of the hill, below the octagonal tower. */
export function terraces(b: Batch, ground: Ground, solid: Solid, toWorld: (p: Point) => Point, base: number) {
  const anchors: Point[] = [[1, 50], [11, 51], [21, 51.8], [26, 51.2], [30.5, 48], [32, 43],
    [32.4, 33], [32.1, 24], [32.8, 15], [32.5, 6], [31.3, -6], [30.6, -18], [29.5, -26]]
  const path: Point[] = [anchors[0]]
  for (let i = 1; i < anchors.length; i++) {
    const p = anchors[i - 1], q = anchors[i], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2)
    for (let j = 1; j <= n; j++) path.push(lerp(p, q, j / n))
  }
  const rng = random(8107)
  const rows = path.map(([x, z], i) => {
    const a = path[Math.max(0, i - 1)], c = path[Math.min(i + 1, path.length - 1)]
    const d = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = (c[1] - a[1]) / d, nz = (a[0] - c[0]) / d
    const inward = (w: number): Point => [x + w * nx, z + w * nz]
    const end = Math.min(i, path.length - 1 - i, 3) / 3
    const toe = inward(0), rim = inward(.23), back = inward(.88), shelf = inward(.88 + 1.65 * end)
    const low = ground(...toe), h = Math.max(low + .28, ground(...shelf)) + .07 * rng()
    return { toe, rim, back, shelf, low, h }
  })
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], c = rows[i]
    const outward: Vec = [a.toe[0] - a.back[0], 0, a.toe[1] - a.back[1]]
    const pa = vertex(a.rim, a.h), pc = vertex(c.rim, c.h), qa = vertex(a.back, a.h), qc = vertex(c.back, c.h)
    b.face('rubble', [0x807d63, 0x88816a, 0xc3b9a2, 0xb9b09b], outward,
      vertex(a.toe, a.low - .5), vertex(c.toe, c.low - .5), pc, pa)
    b.face('rubble', 0xada688, up, pa, pc, qc, qa)
    b.face('soil', 0x919954, up, qa, qc, vertex(c.shelf, c.h + .04), vertex(a.shelf, a.h + .04))
    solid([a.toe, c.toe, c.shelf, a.shelf], Math.max(a.h, c.h) + .04)
  }
  for (const [j, s] of [[0, -1], [rows.length - 1, 1]]) {
    const {toe, rim, shelf, low, h} = rows[j]
    b.face('rubble', 0xad9d89, [s, 0, -s], vertex(toe, low - .5), vertex(rim, h), vertex(shelf, h + .04), vertex(shelf, low - .5))
  }

  const shrubs: Plant[] = []
  for (const { toe, back, shelf, h } of rows) {
    for (const distance of [-.7, 1.8]) {
      if (rng() < .36) continue
      const p = distance > 0 ? lerp(back, shelf, .55) : lerp(toe, back, distance / .88), [x, z] = toWorld(p)
      const y = distance < 0 ? ground(...p) : Math.max(ground(...p), h)
      shrubs.push(plant(x, base + y - .12, z, kinds.shrub, 6 + Math.floor(9 * rng()), rng, .87))
    }
  }
  addPlants(shrubs)
}

/** Loop arms and pendant shades on the uphill side of the cobbled approach. */
export function lamps(b: Batch, ground: Ground, solid: Solid) {
  const lights: Vec[] = []
  for (const z of [50, 33, 16, -1, -18]) {
    const x = 41.4 + (z - 47.5) * 5 / 57.1 - 4.65, y = ground(x, z)
    const pole = 0xd5d4cb, shade = 0x606460
    b.mesh('plain', pole, new THREE.CylinderGeometry(.055, .097, 5.85, 7).translate(x, y + 2.85, z))
    b.mesh('plain', pole, new THREE.TorusGeometry(.36, .029, 4, 16).translate(x + .37, y + 4.65, z))
    b.mesh('plain', pole, new THREE.CylinderGeometry(.035, .035, .69, 5).translate(x + .73, y + 4.33, z))
    b.mesh('plain', shade, new THREE.CylinderGeometry(.09, .24, .21, 8).translate(x + .73, y + 3.94, z))
    b.mesh('plain', 0xe9e9d8, new THREE.SphereGeometry(.18, 8, 4).scale(1, .6, 1).translate(x + .73, y + 3.83, z))
    solid(rect(x - .1, x + .1, z - .1, z + .1), y + 5.78)
    lights.push([x + .73, y + 3.8, z])
  }
  return lights
}
