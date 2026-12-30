import * as THREE from 'three'
import type { BuildingPart } from '../../buildings.ts'
import { frame, type P2, type P3 } from '../kit.ts'
import { dir } from '../nord/chiese.ts'
import { hex, shade, type Draw } from './cimitero-comune.ts'

// Singular buildings of the cemetery, redrawn from photos and from the profile of the LiDAR of 2014.

const polar = (c: P2, azimuth: number, r: number): P2 => [c[0] + r * Math.sin(azimuth * Math.PI / 180), c[1] - r * Math.cos(azimuth * Math.PI / 180)]

/**
 * The church by the entrance (OSM way 1343811362): an octagon with a hipped roof of red tiles, 6 m to the eaves and 9.7 m
 * to the top, profile read from the LiDAR. Its door is on the face towards the forecourt (south-east), as the lighter
 * annex of the aerial view suggests; the porch and the lantern are estimated.
 */
export function church({ kit, obstacles, ground }: Draw) {
  const c: P2 = [1276.4, -541.2], apothem = 7.1, wall = 5.7, peak = 9.7, g = ground(...c) - .15
  const R = apothem / Math.cos(Math.PI / 8)
  const corner = (i: number, r = R): P2 => polar(c, 22.5 + 45 * i, r)
  const ring = Array.from({ length: 8 }, (_, i) => corner(i))
  kit.walls('plaster:e2d3ae', ring, (x, z) => ground(x, z) - 1, g + wall)
  const apex: P3 = [c[0], g + peak, c[1]], over = 1.1
  for (let i = 0; i < 8; i++) {
    const a = corner(i, R + over), b = corner(i + 1, R + over), drop = wall - over * (peak - wall) / R
    kit.face('roof:cf9076', [0, 1, 0], [a[0], g + drop, a[1]], [b[0], g + drop, b[1]], apex)
    kit.face('plaster:b9ae98', [0, -1, 0], [a[0], g + drop, a[1]], [b[0], g + drop, b[1]], [c[0], g + drop, c[1]])
    // Cornice course under the eaves.
    const p = corner(i, R + .25), q = corner(i + 1, R + .25), m = polar(c, 45 * i + 45, apothem)
    kit.face('plaster:eee6d2', [m[0] - c[0], 0, m[1] - c[1]], [p[0], g + wall - .45, p[1]], [q[0], g + wall - .45, q[1]], [q[0], g + wall, q[1]], [p[0], g + wall, p[1]])
  }
  // A small cross on the top.
  kit.add('smooth:3b3733', new THREE.BoxGeometry(.12, 1.5, .12), new THREE.Matrix4().makeTranslation(c[0], g + peak + .6, c[1]))
  kit.add('smooth:3b3733', new THREE.BoxGeometry(.7, .12, .12), new THREE.Matrix4().makeTranslation(c[0], g + peak + 1, c[1]))
  obstacles.push({ ring, top: g + peak + .2 })

  // Door on the south-east face, with a stone frame and two steps.
  const az = 135, face = frame(...polar(c, az, apothem), az), side = dir(face, 1, 0)
  const y0 = ground(...face.p2(.5, 0)) + .02
  kit.panel('plaster:cdbf9f', face.p2(0, -1.35), face.p2(0, 1.35), y0, y0 + 3.5, side, .05, 1.35)
  kit.panel('smooth:2a2724', face.p2(0, -1.05), face.p2(0, 1.05), y0, y0 + 3.2, side, .09, 1.05)
  const step = face.rect(0, 1.3, -1.9, 1.9)
  kit.prism('stone:cfc9bd', step, y0 - .5, y0 + .14)
  obstacles.push({ ring: step, top: y0 + .14, tread: true })
}

/**
 * Domed chapel (1024, -358): an octagonal drum of pale plaster and a grey metal dome, 16.6 m above the ground at its
 * centre in the LiDAR. The aerial view shows the dome with a lantern; the drum has no other detail known.
 */
export function dome(b: BuildingPart, { kit, obstacles, ground }: Draw) {
  const c: P2 = [b.ring.reduce((s, p) => s + p[0], 0) / b.ring.length, b.ring.reduce((s, p) => s + p[1], 0) / b.ring.length]
  const g = ground(...c), apothem = 5.4, R = apothem / Math.cos(Math.PI / 8), drum = g + 11, top = g + 16.6
  const corner = (i: number, r = R): P2 => polar(c, 22.5 + 45 * i, r)
  const ring = Array.from({ length: 8 }, (_, i) => corner(i))
  kit.walls('plaster:e7dfcc', ring, (x, z) => ground(x, z) - 1.2, drum)
  const lip = Array.from({ length: 8 }, (_, i) => corner(i, R + .3))
  kit.walls('plaster:d8cdb4', lip, drum - .5, drum + .2); kit.cap('plaster:d8cdb4', lip, drum + .2, [ring])
  // Dome: rings of a flattened sphere.
  const rise = top - drum - 1.2, steps = 4
  const level = (k: number): [number, number] => {
    const t = k / steps * Math.PI / 2
    return [Math.cos(t) * (R - .05), drum + .2 + Math.sin(t) * rise]
  }
  for (let k = 0; k < steps; k++) {
    const [r0, y0] = level(k), [r1, y1] = level(k + 1)
    for (let i = 0; i < 8; i++) {
      const a0 = corner(i, r0), b0 = corner(i + 1, r0), a1 = corner(i, r1), b1 = corner(i + 1, r1)
      if (k === steps - 1) kit.face('smooth:b9bfbf', [0, 1, 0], [a0[0], y0, a0[1]], [b0[0], y0, b0[1]], [c[0], y1, c[1]])
      else kit.face('smooth:b9bfbf', [0, 1, 0], [a0[0], y0, a0[1]], [b0[0], y0, b0[1]], [b1[0], y1, b1[1]], [a1[0], y1, a1[1]])
    }
  }
  kit.add('smooth:3b3733', new THREE.CylinderGeometry(.05, .08, 1.6, 5), new THREE.Matrix4().makeTranslation(c[0], top + .6, c[1]))
  obstacles.push({ ring, top: top + .3, edificio: b.edificio })
}

/** Neo-Gothic family chapel of cream stucco (Greco mausoleum, photo of the façade): door in a pointed arch with a black iron gate. */
export function mausoleum(b: BuildingPart, { kit, obstacles, ground }: Draw, rand: () => number) {
  const ring = b.ring as P2[]
  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length
  // The facade looks to the south-west, towards the path between the cypresses (estimated).
  const az = 235, f = frame(cx, cz, az), g = ground(cx, cz), H = 8.4
  const body = f.rect(-4, 4, -3.2, 3.2)
  const cream = 'plaster:' + hex(shade(0xe9dfc8, .97 + rand() * .04))
  kit.walls(cream, body, (x, z) => ground(x, z) - 1, g + H); kit.cap('plaster:d8d0bd', body, g + H)
  const lip = f.rect(-4.25, 4.25, -3.45, 3.45)
  kit.walls('plaster:eee6d2', lip, g + H - .5, g + H + .25); kit.cap('plaster:eee6d2', lip, g + H + .25, [body])
  const out = dir(f, 1, 0), front = (v: number): P2 => f.p2(4, v)
  // Plinth, pointed portal, gate, rose window.
  const plinth = f.rect(-4.1, 4.1, -3.3, 3.3)
  kit.walls('plaster:bdb9a8', plinth, g - 1, g + .9)
  kit.panel('plaster:efe6d1', front(-1.45), front(1.45), g + .9, g + 5.6, out, .06, 1.6)
  kit.panel('gate:1d1d1f', front(-1.05), front(1.05), g + .9, g + 5.1, out, .1, 1.3)
  for (const v of [-1.5, 1.5]) kit.add('plaster:efe6d1', new THREE.CylinderGeometry(.14, .14, 3.6, 7), new THREE.Matrix4().makeTranslation(...f.p3(4.12, g + 2.7, v)))
  kit.add('smooth:495a6e', new THREE.CircleGeometry(.75, 14), new THREE.Matrix4().multiplyMatrices(f.matrix(4.07, g + 6.7, 0), new THREE.Matrix4().makeRotationY(Math.PI)))
  obstacles.push({ ring: body, top: g + H + .3, edificio: b.edificio })
}

/** Outlines of the stone building at the south-western end of the ridge. */
export const stone = ['87656e3bc55f4da7-0', '87656e3bc55f4da7-1']

/**
 * Two wings clad in pale stone that step down the slope, with a vault of glass and dark metal between them. Built after the
 * LiDAR: plan from the aerial view of 2025, storeys and windows from the photos taken from the castle hill in 2022.
 */
export function terraces({ kit, obstacles, ground, mobile }: Draw) {
  const clad = 'stone:efe3cc', roof = 'plaster:77736d', glass = 'smooth:4f636d', metal = 'smooth:3c4246', top = 363.6, storey = 4.3
  // u runs down the slope, v to the west. Depth of each terrace from the top one, then half the width.
  for (const [x, z, azimuth, half, ends] of [[898.4, -280, 172.3, 9.6, [21.5, 27, 33.5]], [920.6, -279, 160.4, 8.2, [16, 21, 26]]] as [number, number, number, number, number[]][]) {
    const f = frame(x, z, azimuth), front = dir(f, 1, 0)
    ends.forEach((end, k) => {
      const start = k ? ends[k - 1] - .4 : 0, level = top - k * storey, ring = f.rect(start, end, -half, half)
      kit.walls(clad, ring, (a, b) => Math.min(ground(a, b), level) - 1.5, level)
      kit.cap(roof, ring, level - .35); kit.walls(clad, f.rect(start + .3, end - .3, .3 - half, half - .3), level - .4, level, true)
      kit.cap(clad, ring, level, [f.rect(start + .3, end - .3, .3 - half, half - .3)])
      obstacles.push({ ring, top: level, edificio: 'E000006' })
      const sill = Math.max(level - storey + .7, ground(...f.p2(end + .3, 0)) + .4)
      if (level - .6 - sill < 1.2) return
      for (const v of mobile ? [-half / 2, half / 2] : [-half * .68, -half * .24, half * .24, half * .68]) {
        const w = mobile ? 1.6 : .85
        kit.panel(metal, f.p2(end, v - w - .3), f.p2(end, v + w + .3), sill - .3, level - .4, front, .05)
        kit.panel(glass, f.p2(end, v - w), f.p2(end, v + w), sill, level - .7, front, .1)
      }
    })
  }
  const f = frame(909.6, -276, 166), W = 2.9, peak = top + 1.1, ring = f.rect(0, 17, -W, W)
  kit.walls(glass, ring, (a, b) => ground(a, b) - 1, top - 1)
  for (const s of [-1, 1]) kit.face(metal, [0, 1, 0], f.p3(-.5, top - .9, s * W), f.p3(17.5, top - .9, s * W), f.p3(17.5, peak, s * W * .45), f.p3(-.5, peak, s * W * .45))
  kit.cap(metal, f.rect(-.5, 17.5, -W * .45, W * .45), peak)
  for (const u of [0, 17]) kit.face(glass, [...dir(f, u ? 1 : -1, 0)].flatMap((d, i) => i ? [0, d] : [d]) as P3, f.p3(u, top - 1, -W), f.p3(u, top - 1, W), f.p3(u, peak - .05, W * .45), f.p3(u, peak - .05, -W * .45))
  obstacles.push({ ring, top: peak, edificio: 'E000006' })
}
