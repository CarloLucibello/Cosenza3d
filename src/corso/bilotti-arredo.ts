import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../geo.ts'
import { accendi } from '../lampade.ts'
import { addPlants, kinds, plant, type Plant } from '../vegetation.ts'
import { Kit, offset, type P2, type P3 } from '../places/kit.ts'
import { centre, dense, sheet, strip, type Plane } from './bilotti.ts'

/** Glass pavilion with the McDonald's and the stairs to the museum: OSM footprint, glass 4.3 m high, flat white roof. */
const pavilion: P2[] = [[-572.6, -1445.1], [-574.8, -1449.1], [-577.4, -1453], [-582.3, -1458.7], [-587, -1463], [-590.1, -1464.7], [-593.4, -1465.7], [-576.4, -1466.6], [-573.8, -1466.7], [-573.7, -1464.5]]

function silhouette(points: P2[], depth: number) {
  const shape = new THREE.Shape(points.map(p => new THREE.Vector2(...p)))
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)
}
const limb = (a: P2, b: P2, w: number): P2[] => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2
  return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]
}
/** Slim standing figure 3.9 m high, head bowed; one arm bent up, or both arms held out to the ring. */
const body: P2[][] = [limb([-0.12, 0], [-0.05, 1.8], 0.17), limb([0.12, 0], [0.05, 1.8], 0.17), [[-0.2, 1.7], [0.2, 1.7], [0.26, 3], [-0.26, 3]],
  [[-0.08, 2.95], [0.08, 2.95], [0.1, 3.2], [0.26, 3.35], [0.29, 3.7], [0.1, 3.92], [-0.1, 3.86], [-0.14, 3.4], [-0.1, 3.2]]]
const humans: P2[][][] = [
  [...body, limb([0.25, 2.9], [0.8, 2.45], 0.12), limb([0.8, 2.45], [0.9, 3.2], 0.12), limb([-0.25, 2.9], [-0.32, 1.75], 0.12)],
  [...body, limb([0.25, 2.95], [1.1, 3.25], 0.12), limb([-0.25, 2.95], [-1, 3.25], 0.12)],
  [...body, limb([0.25, 2.9], [0.55, 1.8], 0.12), limb([-0.25, 2.9], [-0.7, 2.4], 0.12), limb([-0.7, 2.4], [-0.55, 3.1], 0.12)],
]
const wolf: P2[] = [[0, 0], [0.12, 0], [0.18, 0.5], [0.7, 0.5], [0.8, 0], [0.95, 0], [1, 0.62], [1.35, 0.72], [1.45, 1.1], [1.55, 0.95], [1.62, 0.75], [1.5, 0.58], [1.2, 0.52], [0.9, 0.52], [0.3, 0.52], [-0.15, 0.3], [-0.2, 0.55], [-0.28, 0.4], [-0.05, 0.18]]
const bull: P2[] = [[0, 0], [0.18, 0], [0.25, 0.9], [1.5, 0.9], [1.6, 0], [1.8, 0], [1.85, 1.1], [2.45, 1.3], [2.7, 1.9], [2.5, 1.5], [2.75, 1.5], [2.5, 1.0], [2.1, 0.7], [1.2, 1.5], [0.2, 1.4], [-0.2, 1.1]]
const crown: P2[] = [[0, 0], [1.4, 0], [1.4, 1.5], [0.7, 1.9], [0, 1.5], [0, 2.2], [0.15, 2.5], [0.35, 2.2], [0.7, 2.7], [1.05, 2.2], [1.25, 2.5], [1.4, 2.2], [1.4, 1.5]]

export function arredo(k: Kit, ground: Ground, h: Plane, obstacles: Obstacle[], mobile: boolean) {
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
  const figure = (parts: P2[][], p: P2, face: number, scale: number, rise = 0) => {
    const m = new THREE.Matrix4().makeRotationY(-face).multiply(new THREE.Matrix4().makeScale(scale, scale, 1)).setPosition(p[0], h(...p) + rise, p[1])
    parts.forEach((part, i) => k.add('corten', silhouette(part, 0.05 + i * 0.003), m))
  }
  const groups: [number, number][] = [[150, 3.7], [168, 3.9], [186, 3.6], [204, 3.8], [222, 3.7], [292, 3.8], [310, 3.9], [328, 3.7], [18, 3.8], [38, 3.7], [58, 3.9], [100, 3.8]]
  groups.forEach(([deg, r], i) => {
    const p = at(r, deg), s = 0.88 + (i * 37 % 11) / 70
    figure(humans[i % 3], p, Math.PI / 2 - deg * Math.PI / 180 + (i % 2 ? 0.5 : -0.5), s)
    obstacles.push({ ring: [[p[0] - 0.7, p[1] - 0.7], [p[0] + 0.7, p[1] - 0.7], [p[0] + 0.7, p[1] + 0.7], [p[0] - 0.7, p[1] + 0.7]], top: h(...p) + 4 })
  })
  // The long curved beam that links two figures over the middle of the group.
  const hand = (deg: number, r: number) => { const q = at(r, deg); return new THREE.Vector3(q[0], h(...q) + 3.3, q[1]) }
  const a1 = hand(186, 3.6), a2 = hand(328, 3.7), crest = new THREE.Vector3((a1.x + a2.x) / 2, Math.max(a1.y, a2.y) + 0.8, (a1.z + a2.z) / 2 - 0.8)
  k.add('corten', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a1, a1.clone().lerp(crest, 0.45).setY(a1.y + 0.7), crest, a2.clone().lerp(crest, 0.45).setY(a2.y + 0.6), a2]), mobile ? 12 : 28, 0.11, 5))
  const hoop = new THREE.CylinderGeometry(3.7, 3.7, 0.26, mobile ? 28 : 56, 1, true)
  k.add('corten', hoop, new THREE.Matrix4().setPosition(cx + 0.2, h(cx, cz) + 3.4, cz))
  const pot = new THREE.Matrix4().makeRotationZ(-0.52).setPosition(cx - 1.0, h(cx, cz) + 0.5, cz + 0.9)
  k.add('corten', new THREE.CylinderGeometry(0.62, 0.62, 4.6, 20).translate(0, 2.2, 0), pot)
  k.add('corten', new THREE.CylinderGeometry(1.3, 1.3, 0.4, 28), new THREE.Matrix4().setPosition(cx - 1.0, h(cx, cz) + 0.2, cz + 0.9))
  obstacles.push({ ring: [[cx - 2.4, cz - 0.4], [cx + 0.4, cz - 0.4], [cx + 0.4, cz + 2.2], [cx - 2.4, cz + 2.2]], top: h(cx, cz) + 4.8 })
  figure([wolf], at(2.6, 228), 0.4, 1); figure([wolf], at(2.9, 250), 2.6, 0.8); figure([bull], at(2.4, 340), -0.6, 1)
  figure([crown], at(2.8, 300), 0.8, 1, 3.7)

  // Harris islands: staggered timber seats on inset plinths, with open soil planters at both ends.
  const island = (x: number, z: number, turn: number, seed: number) => {
    const c = Math.cos(turn), s = Math.sin(turn)
    const p = (u: number, v: number): P2 => [x + u * c - v * s, z + u * s + v * c]
    const rect = (u: number, v: number, w: number, d: number): P2[] => [p(u - w / 2, v - d / 2), p(u + w / 2, v - d / 2), p(u + w / 2, v + d / 2), p(u - w / 2, v + d / 2)]
    const seatRing = [p(-2.1, -1.95), p(0.5, -1.95), p(0.5, -1.25), p(-1.4, -1.25), p(-1.4, 0.55), p(1.4, 0.55), p(1.4, 1.25), p(-2.1, 1.25)]
    const baseRing = seatRing.map(([px, pz]): P2 => [x + (px - x) * 0.95, z + (pz - z) * 0.95])
    const low = (a: number, b: number) => h(a, b), plinth = (a: number, b: number) => h(a, b) + 0.34
    k.walls('corten', baseRing, low, plinth)
    sheet(k, 'corten', baseRing, plinth)
    k.walls('seat', seatRing, plinth, (a, b) => h(a, b) + 0.47)
    sheet(k, 'seat', seatRing, (a, b) => h(a, b) + 0.47)
    const groove = (a: P2, b: P2) => strip(k, 'seat-joint', a, b, 0.012, (px, pz) => h(px, pz) + 0.478, 0)
    for (let i = 1; i < 5; i++) {
      groove(p(-2.1, -1.95 + i * .14), p(.5, -1.95 + i * .14))
      groove(p(-2.1 + i * .14, -1.25), p(-2.1 + i * .14, .55))
      groove(p(-2.1, .55 + i * .14), p(1.4, .55 + i * .14))
    }
    for (const u of [-1.4, -.5, .4]) groove(p(u, .55), p(u, 1.25))
    for (const v of [-1.25, -.36, .55]) groove(p(-2.1, v), p(-1.4, v))
    obstacles.push({ ring: seatRing, top: Math.max(...seatRing.map(q => h(...q))) + 0.47 })

    const rng = random(seed), plants: Plant[] = []
    const planter = (u: number, v: number, tree: boolean) => {
      const w = tree ? 1.35 : 1.45, d = tree ? 1.4 : 1.35, ring = rect(u, v, w, d), inner = rect(u, v, w - 0.13, d - 0.13)
      k.walls('corten', ring, (a, b) => h(a, b), (a, b) => h(a, b) + 0.56)
      sheet(k, 'soil', inner, (a, b) => h(a, b) + 0.49)
      sheet(k, 'corten', ring, (a, b) => h(a, b) + 0.56, [inner])
      const [tx, tz] = p(u, v), floor = h(tx, tz) + 0.5
      obstacles.push({ ring, top: h(tx, tz) + 0.6 })
      if (tree) {
        const planted = plant(tx, floor, tz, kinds.broadleaf, 42 + Math.floor(rng() * 5), rng, 0.6)
        plants.push(planted)
        const diameter = planted[5] * 2.4
        obstacles.push({ ring: rect(u, v, diameter, diameter), top: floor + planted[4] + 0.1, overhead: true })
      } else {
        let top = floor
        for (const [du, dv, dm] of [[-0.34, -0.22, 8], [0.31, -0.17, 15], [-0.08, 0.31, 10]]) {
          const [sx, sz] = p(u + du, v + dv)
          const shrub = plant(sx, h(sx, sz) + 0.5, sz, kinds.shrub, dm, rng, 0.38)
          plants.push(shrub)
          top = Math.max(top, shrub[1] + shrub[4])
        }
        obstacles.push({ ring: rect(u, v, w + 0.35, d + 0.35), top })
      }
    }
    planter(2.08, -1.2, true)
    planter(2.08, 1.58, false)
    addPlants(plants)
  }
  island(-566.2, -1417, 0.02, 791)
  island(-564.9, -1407, -0.015, 907)
  island(-563.7, -1397, 0.02, 1021)

  // The concrete planters have a tapered body, projecting rim and exposed soil.
  const tub = (x: number, z: number, w: number, d: number, hh: number, angle: number, seed: number, material = 'planter') => {
    const c = Math.cos(angle), s = Math.sin(angle), at = (u: number, v: number): P2 => [x + u * c - v * s, z + u * s + v * c]
    const rect = (width: number, depth: number): P2[] => [at(-width / 2, -depth / 2), at(width / 2, -depth / 2), at(width / 2, depth / 2), at(-width / 2, depth / 2)]
    const bottom = rect(w - .18, d - .14), body = rect(w, d), rim = rect(w + .1, d + .1), inner = rect(w - .16, d - .16)
    const top = (a: number, b: number) => h(a, b) + hh
    const vertex = ([a, b]: P2, y: number): P3 => [a, h(a, b) + y, b]
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, out: P3 = [body[i][0] - x, 0, body[i][1] - z]
      k.face(material, out, vertex(bottom[i], -.04), vertex(bottom[j], -.04), vertex(body[j], hh - .09), vertex(body[i], hh - .09))
    }
    k.walls(material, rim, (px, pz) => top(px, pz) - .09, top)
    sheet(k, material, rim, top, [inner])
    sheet(k, 'soil', inner, (px, pz) => top(px, pz) - .09)
    obstacles.push({ ring: rim, top: Math.max(...rim.map(q => top(...q))) })
    const rng = random(seed), plants: Plant[] = []
    const count = Math.round(w / .95)
    for (let i = 0; i < count; i++) {
      const u = ((i + .5) / count - .5) * (w - .25), v = (rng() - .5) * d * .45
      const [px, pz] = at(u, v), height = Math.round(5 + (d + .2) * 5 * rng())
      const shrub = plant(px, top(px, pz) - .09, pz, kinds.shrub, height, rng, .44)
      plants.push(shrub)
      const r = shrub[5]
      obstacles.push({ ring: [at(u-r, v-r), at(u+r, v-r), at(u+r, v+r), at(u-r, v+r)], top: shrub[1] + shrub[4] })
    }
    addPlants(plants)
  }

  tub(-593, -1391.5, 5, 1.8, .85, .2, 341, 'corten')
  tub(-587.2, -1390.5, 3.6, 1.8, .85, .2, 812, 'corten')
  const planters = [
    [-583.5, -1383.7, 1.45, 0.82, 0.58, 0.22], [-580.9, -1384.1, 1.3, 0.76, 0.54, 0.28],
    [-578.3, -1383.3, 1.5, 0.84, 0.62, 0.34], [-575.7, -1383.8, 1.32, 0.74, 0.55, 0.4],
    [-573.1, -1382.9, 1.46, 0.8, 0.6, 0.46], [-570.5, -1383.5, 1.28, 0.72, 0.52, 0.52],
  ] as const
  planters.forEach(([x, z, w, d, hh, angle], i) => tub(x, z, w, d, hh, angle, 311 + i * 47))

  // Tall black poles with floodlights.
  for (const [x, z, hh] of [[-556.8, -1386, 10], [-559.4, -1410, 10], [-565.2, -1433, 9], [-609, -1405, 9], [-610, -1440, 9]]) {
    k.walls('steel', [[x - 0.14, z - 0.14], [x + 0.14, z - 0.14], [x + 0.14, z + 0.14], [x - 0.14, z + 0.14]], h(x, z), h(x, z) + hh)
    k.walls('steel', [[x - 0.5, z - 0.14], [x + 0.5, z - 0.14], [x + 0.5, z + 0.14], [x - 0.5, z + 0.14]], h(x, z) + hh, h(x, z) + hh + 0.3)
    accendi('street', [x, h(x, z) + hh, z], { radius: 40, tint: 'white' })
    obstacles.push({ ring: [[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]], top: h(x, z) + hh + 0.4 })
  }

  // Pale café umbrellas, 4 m wide, on the street in front of the Farmacia shops.
  for (const [x, z] of [[-597, -1365.8], [-589, -1366.4], [-581, -1367.4]] as P2[]) {
    const y = ground(x, z) + 0.06, c = y + 2.65, apex: P3 = [x, y + 3.3, z]
    k.walls('steel', [[x - 0.04, z - 0.04], [x + 0.04, z - 0.04], [x + 0.04, z + 0.04], [x - 0.04, z + 0.04]], y, y + 3.3)
    const corners: P3[] = [[x - 2, c, z - 2], [x + 2, c, z - 2], [x + 2, c, z + 2], [x - 2, c, z + 2]]
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 4], out: P3 = [(a[0] + b[0]) / 2 - x, 1.2, (a[2] + b[2]) / 2 - z]
      k.face('white', out, a, b, apex); k.face('white', [0, -1, 0], a, b, [x, c - 0.2, z])
    })
    obstacles.push({ ring: [[x - 2, z - 2], [x + 2, z - 2], [x + 2, z + 2], [x - 2, z + 2]], top: y + 3.4 })
  }
}
