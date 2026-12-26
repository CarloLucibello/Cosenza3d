import * as THREE from 'three'
import type { Obstacle } from '../geo.ts'
import { Kit, offset, type P2, type P3 } from '../places/kit.ts'
import { centre, dense, sheet, type Plane } from './bilotti.ts'

/** Glass pavilion with the McDonald's and the stairs to the museum: OSM footprint, glass 4.3 m high, flat white roof. */
const pavilion: P2[] = [[-572.6, -1445.1], [-574.8, -1449.1], [-577.4, -1453], [-582.3, -1458.7], [-587, -1463], [-590.1, -1464.7], [-593.4, -1465.7], [-576.4, -1466.6], [-573.8, -1466.7], [-573.7, -1464.5]]

function silhouette(points: P2[], depth: number) {
  const shape = new THREE.Shape(points.map(p => new THREE.Vector2(...p)))
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)
}
const man: P2[] = [[-0.3, 0], [-0.1, 0], [0, 1.7], [0.1, 0], [0.32, 0], [0.22, 1.9], [0.36, 2.6], [0.26, 3.4], [0.12, 3.62], [0.22, 3.78], [0.16, 4.02], [-0.04, 4.12], [-0.22, 3.96], [-0.2, 3.7], [-0.32, 3.55], [-0.36, 2.8], [-0.22, 1.9]]
const wolf: P2[] = [[0, 0], [0.12, 0], [0.18, 0.5], [0.7, 0.5], [0.8, 0], [0.95, 0], [1, 0.62], [1.35, 0.72], [1.45, 1.1], [1.55, 0.95], [1.62, 0.75], [1.5, 0.58], [1.2, 0.52], [0.9, 0.52], [0.3, 0.52], [-0.15, 0.3], [-0.2, 0.55], [-0.28, 0.4], [-0.05, 0.18]]
const bull: P2[] = [[0, 0], [0.18, 0], [0.25, 0.9], [1.5, 0.9], [1.6, 0], [1.8, 0], [1.85, 1.1], [2.45, 1.3], [2.7, 1.9], [2.5, 1.5], [2.75, 1.5], [2.5, 1.0], [2.1, 0.7], [1.2, 1.5], [0.2, 1.4], [-0.2, 1.1]]
const crown: P2[] = [[0, 0], [1.4, 0], [1.4, 1.5], [0.7, 1.9], [0, 1.5], [0, 2.2], [0.15, 2.5], [0.35, 2.2], [0.7, 2.7], [1.05, 2.2], [1.25, 2.5], [1.4, 2.2], [1.4, 1.5]]

export function arredo(k: Kit, h: Plane, obstacles: Obstacle[], mobile: boolean) {
  // Pavilion: a glass cube on the west half of the footprint, a white stair box with a sloping roof on the east half.
  const cube: P2[] = [[-593.4, -1465.7], [-590.1, -1464.7], [-587, -1463], [-582.3, -1458.7], [-580, -1456], [-580, -1466.4]]
  const box: P2[] = [[-580, -1456], [-577.4, -1453], [-574.8, -1449.1], [-572.6, -1445.1], [-573.7, -1464.5], [-573.8, -1466.7], [-576.4, -1466.6], [-580, -1466.4]]
  const roof = offset(cube, 0.45), mid = (x: number, z: number) => h(x, z) + 3.6, top = (x: number, z: number) => h(x, z) + 8
  k.walls('glass', dense(cube, 3), (x, z) => h(x, z) - 0.02, mid)
  k.walls('glass2', dense(cube, 3), mid, top)
  sheet(k, 'white', roof, (x, z) => top(x, z) + 0.3)
  sheet(k, 'white', roof, (x, z) => top(x, z))
  k.walls('white', dense(roof, 3), top, (x, z) => top(x, z) + 0.3)
  k.walls('white', dense(offset(cube, 0.2), 3), (x, z) => mid(x, z) - 0.25, (x, z) => mid(x, z) + 0.1)
  const rise = (x: number, z: number) => h(x, z) + 0.7 + 2.7 * Math.min(1, Math.max(0, ((x + 580) + (-1456 - z) * 0.5) / 12))
  k.walls('white', dense(box, 2), (x, z) => h(x, z) - 0.02, rise)
  sheet(k, 'white', box, rise)
  for (const p of dense(cube, 3)) {
    const w = 0.1, r: P2[] = [[p[0] - w, p[1] - w], [p[0] + w, p[1] - w], [p[0] + w, p[1] + w], [p[0] - w, p[1] + w]]
    k.walls('steel', r, mid(...p), top(...p))
  }
  obstacles.push({ ring: roof, top: h(...cube[0]) + 8.6 }, { ring: box, top: h(...box[7]) + 3.8 })
  // The yellow M of the restaurant, on a post in front of the glass.
  const m: P2[] = [[-583.8, -1453.4], [-582.4, -1453.4], [-582.4, -1452.8], [-583.8, -1452.8]]
  k.walls('green', m, h(-583, -1453), h(-583, -1453) + 3.2); k.cap('green', m, h(-583, -1453) + 3.2)

  // Corten group: twelve figures in three clusters, a ring of plate at 3.4 m on five of them, animals, a tilted cylinder, the crown and arms of Cosenza.
  const [cx, cz] = centre, at = (r: number, deg: number): P2 => [cx + Math.cos(deg * Math.PI / 180) * r, cz + Math.sin(deg * Math.PI / 180) * r]
  const figure = (poly: P2[], p: P2, face: number, scale: number, rise = 0, wide = 1) => {
    const g = silhouette(poly, 0.05)
    k.add('corten', g, new THREE.Matrix4().makeRotationY(-face).multiply(new THREE.Matrix4().makeScale(scale * wide, scale, 1)).setPosition(p[0], h(...p) + rise, p[1]))
  }
  const toward = (p: P2) => Math.atan2(cz - p[1], cx - p[0]) - Math.PI / 2 + Math.PI / 2
  const groups: [number, number][] = [[150, 3.7], [168, 3.9], [186, 3.6], [204, 3.8], [222, 3.7], [292, 3.8], [310, 3.9], [328, 3.7], [18, 3.8], [38, 3.7], [58, 3.9], [100, 3.8]]
  groups.forEach(([deg, r], i) => {
    const p = at(r, deg), s = 1.0 + (i * 37 % 11) / 55
    figure(man, p, -Math.atan2(cz - p[1], cx - p[0]) + (i % 2 ? 0.3 : -0.3), s, 0, 1.2)
    obstacles.push({ ring: [[p[0] - 0.6, p[1] - 0.6], [p[0] + 0.6, p[1] - 0.6], [p[0] + 0.6, p[1] + 0.6], [p[0] - 0.6, p[1] + 0.6]], top: h(...p) + 4.2 })
  })
  void toward
  const hoop = new THREE.CylinderGeometry(3.7, 3.7, 0.3, mobile ? 28 : 56, 1, true)
  k.add('corten', hoop, new THREE.Matrix4().setPosition(cx + 0.2, h(cx, cz) + 3.4, cz))
  const pot = new THREE.Matrix4().makeRotationZ(-0.52).setPosition(cx - 1.0, h(cx, cz) + 0.5, cz + 0.9)
  k.add('corten', new THREE.CylinderGeometry(0.62, 0.62, 4.6, 20).translate(0, 2.2, 0), pot)
  k.add('corten', new THREE.CylinderGeometry(1.3, 1.3, 0.4, 28), new THREE.Matrix4().setPosition(cx - 1.0, h(cx, cz) + 0.2, cz + 0.9))
  obstacles.push({ ring: [[cx - 2.4, cz - 0.4], [cx + 0.4, cz - 0.4], [cx + 0.4, cz + 2.2], [cx - 2.4, cz + 2.2]], top: h(cx, cz) + 4.8 })
  figure(wolf, at(2.6, 228), 0.4, 1); figure(wolf, at(2.9, 250), 2.6, 0.8); figure(bull, at(2.4, 340), -0.6, 1)
  figure(crown, at(2.8, 300), 0.8, 1, 3.7)

  // Planters: two corten tubs with shrubs, four with young trees along the east edge, a row of low concrete troughs.
  const tub = (x: number, z: number, w: number, d: number, hh: number, m: string, angle = 0.34, tree = false) => {
    const c = Math.cos(angle), s = Math.sin(angle), r: P2[] = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]): P2 => [x + u * c - v * s, z + u * s + v * c])
    k.walls(m, r, h(x, z) - 0.05, h(x, z) + hh); k.cap(m, r, h(x, z) + hh)
    if (tree && !mobile) {
      const g = new THREE.SphereGeometry(1.15, 8, 6).scale(1, 1.15, 1)
      k.add('green', g, new THREE.Matrix4().setPosition(x, h(x, z) + hh + 2.6, z))
      k.walls('steel', [[x - 0.06, z - 0.06], [x + 0.06, z - 0.06], [x + 0.06, z + 0.06], [x - 0.06, z + 0.06]], h(x, z) + hh, h(x, z) + hh + 2.0)
    } else if (!mobile) k.add('green', new THREE.SphereGeometry(Math.min(w, d) * 0.55, 7, 5).scale(1.3, 0.8, 1), new THREE.Matrix4().setPosition(x, h(x, z) + hh + 0.3, z))
    obstacles.push({ ring: r, top: h(x, z) + hh + (tree ? 4.3 : 0.1) })
  }
  tub(-593, -1391.5, 5, 1.8, 0.85, 'corten', 0.2); tub(-587.2, -1390.5, 3.6, 1.8, 0.85, 'corten', 0.2)
  for (const z of [-1421, -1413, -1405, -1397]) tub(-564.8 + (z + 1421) * 0.07, z, 1.6, 1.6, 0.55, 'corten', 0, true)
  for (let i = 0; i < 6; i++) tub(-584 + i * 3.4, -1383.5 - (i % 3) * 0.5, 2.5, 1, 0.65, 'planter', 0.25 + i * 0.04)

  // Tall black poles with floodlights.
  for (const [x, z, hh] of [[-556.8, -1386, 10], [-559.4, -1410, 10], [-565.2, -1433, 9], [-609, -1405, 9], [-610, -1440, 9]]) {
    k.walls('steel', [[x - 0.14, z - 0.14], [x + 0.14, z - 0.14], [x + 0.14, z + 0.14], [x - 0.14, z + 0.14]], h(x, z), h(x, z) + hh)
    k.walls('steel', [[x - 0.5, z - 0.14], [x + 0.5, z - 0.14], [x + 0.5, z + 0.14], [x - 0.5, z + 0.14]], h(x, z) + hh, h(x, z) + hh + 0.3)
    obstacles.push({ ring: [[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]], top: h(x, z) + hh + 0.4 })
  }
}
