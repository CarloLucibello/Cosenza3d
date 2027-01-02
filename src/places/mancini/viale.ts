import * as THREE from 'three'
import { pavement, ribbon, spline, type Slab } from '../../corso/paving.ts'
import type { Point } from '../../geo.ts'
import { accendi } from '../../lampade.ts'
import type { P2 } from '../kit.ts'
import type { Tratto } from './rilievo.ts'

// Centre line of the footway through the park, from the square to the officine. Read from the cameras that stood on it
// (C3D-91C30C91 photos 9 and 10, C3D-EBC330D3 photo 6, C3D-3DE0B9FF photo 7) and from the strip of lawn between the two cycle lanes: good to 3 or 4 m.
const axis: Point[] = [[-194, -846], [-197, -860.5], [-211, -940], [-224.3, -1016.4], [-243, -1083], [-250, -1133], [-251.3, -1142.4], [-257, -1190]]

export const viale = spline(axis, 4)

/** Point at `t` metres along the footway and `d` to its right, and its direction. */
function along(path: Point[], s: number) {
  let left = s
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (left <= l || i === path.length - 1) {
      const u: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], t = left / l
      return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as P2, u }
    }
    left -= l
  }
  throw new Error('Percorso vuoto')
}
const length = (path: Point[]) => path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0)
const side = (p: P2, u: P2, d: number): P2 => [p[0] - u[1] * d, p[1] + u[0] * d]

/** Footway of red-brown asphalt with a central strip of yellow grooved tiles, columns of light, a canal on the east side of the square's end. */
export function passeggiata({ k, obstacles }: Tratto, ground: (x: number, z: number) => number) {
  const slabs: Slab[] = [
    { ring: ribbon(viale, 3.1), color: '#8e6256', kind: 'seamless', lift: .04 },
    { ring: ribbon(viale, .42), color: '#b3a87e', kind: 'grooves', lift: .046 },
  ]
  // Canal, 6 to 8 m wide with a grassed bank and a rusty rail on the side of the footway (C3D-91C30C91, photos 7, 9 and 10).
  const canal = (s0: number, s1: number) => {
    const west: P2[] = [], east: P2[] = []
    for (let s = s0; s <= s1; s += 6) {
      const { p, u } = along(viale, s), wobble = .6 * Math.sin(s * .07)
      west.push(side(p, u, 5.4 + wobble))
      east.push(side(p, u, 12 + wobble))
    }
    slabs.push({ ring: [...west, ...east.reverse()], color: '#34434a', kind: 'seamless', lift: .03 })
    for (let s = s0; s <= s1; s += 1.6) {
      const { p, u } = along(viale, s), [x, z] = side(p, u, 4.9 + .6 * Math.sin(s * .07)), y = ground(x, z)
      const post: P2[] = [[x - .04, z - .04], [x + .04, z - .04], [x + .04, z + .04], [x - .04, z + .04]]
      k.prism('metal', post, y - .05, y + 1.1)
      if (s + 1.6 <= s1) {
        const n = along(viale, s + 1.6), [x2, z2] = side(n.p, n.u, 4.9 + .6 * Math.sin((s + 1.6) * .07))
        for (const h of [.42, .78, 1.04]) k.face('metal', [0, 1, 0], [x, y + h, z], [x2, ground(x2, z2) + h, z2], [x2, ground(x2, z2) + h + .05, z2], [x, y + h + .05, z])
        obstacles.push({ ring: ribbon([[x, z], [x2, z2]], .08), top: Math.max(y, ground(x2, z2)) + 1.1 })
      }
    }
  }
  canal(8, 130)
  // Low curved walls of dry stone with a travertine coping, beside the start of the footway (C3D-91C30C91, photos 9 and 10).
  const curved = (centre: P2, r: number, from: number, to: number) => {
    const arc: P2[] = Array.from({ length: 13 }, (_, i) => {
      const a = from + (to - from) * i / 12
      return [centre[0] + r * Math.cos(a), centre[1] + r * Math.sin(a)]
    })
    const ring = ribbon(arc, .42), top = arc.reduce((sum, q) => sum + ground(...q), 0) / arc.length + .5
    k.prism('pietra', ring, (x, z) => ground(x, z) - .9, top, 'travertino')
    obstacles.push({ ring, top })
  }
  {
    const { p, u } = along(viale, 17), turn = Math.atan2(u[1], u[0])
    curved(side(p, u, 7.2), 5, turn - 2.2, turn - .7)
  }
  // The same wall round a half disc of dark beaten earth, at the end of the footway, on its west side (C3D-3DE0B9FF, photo 12: the camera stands inside, the wall is 2.5 m to its left).
  curved([-256.8, -1191.3], 6, 2.3, 4.7)
  // Kerb of dark stone blocks, one metre long, along the west edge of the carriageway beside the lawns (C3D-71F8A555, photos 9 and 10).
  // The edge is the axis of the road, at x = -282 + 50 (z + 1388) / 282, and 3.95 m to the west of it.
  const edge = (z: number): P2 => [-282 + 50 * (z + 1388) / 282 - .9847 * 3.95, z + .1746 * 3.95]
  slabs.push({ ring: ribbon([edge(-1330), edge(-1235)], .3), color: '#4b4a4c', kind: 'band', lift: .05 })
  // A low wall of bare concrete, 0.8 m high, runs along the west edge of the cycle lane and holds the row of parked cars (C3D-3DE0B9FF, photos 11 and 12).
  // The lane is at x = -271.5 + .17 (z + 1195), read on the orthophoto of 2024 and on the game.
  const wall = (z: number): P2 => [-273.3 + .17 * (z + 1195), z]
  for (let z = -1232; z < -1172; z += 12) {
    const ring = ribbon([wall(z), wall(Math.min(z + 12, -1172))], .3), top = ring.reduce((sum, q) => sum + ground(...q), 0) / ring.length + .8
    k.prism('stone', ring, (x, zz) => ground(x, zz) - .3, top, 'stone')
    obstacles.push({ ring, top })
  }
  // Columns of light along the footway, on both sides, each side half a step after the other (C3D-3DE0B9FF photo 7, C3D-91C30C91 photo 10).
  const total = length(viale)
  for (let s = 14, i = 0; s < total - 8; s += 8, i++) {
    const { p, u } = along(viale, s), [x, z] = side(p, u, i % 2 ? 2.6 : -2.6), y = ground(x, z)
    const hex = (r: number): P2[] => Array.from({ length: 6 }, (_, j) => [x + r * Math.cos(j * Math.PI / 3), z + r * Math.sin(j * Math.PI / 3)])
    k.prism('steel', hex(.06), y - .1, y + 3.7)
    k.prism('lit', hex(.13), y + 3.6, y + 4.4, 'steel')
    obstacles.push({ ring: hex(.06), top: y + 4.4 })
    if (i % 2 === 0) accendi('street', [x, y + 4.2, z], { tint: 'white', radius: 17, strength: .8 })
  }
  // Round low shrubs and a bed of gravel beside the footway (C3D-EBC330D3, photo 6).
  const bed: P2[] = [[-221, -1013], [-214, -1013], [-214, -1008], [-221, -1008]]
  slabs.push({ ring: bed, color: '#8d897f', kind: 'gravel', lift: .03 })
  for (const [x, z, r] of [[-219.2, -1005.8, .85], [-216.8, -1004.2, .7], [-218, -1003.2, .55], [-215.3, -1006, .55]]) {
    const y = ground(x, z)
    k.add('arbusto', new THREE.IcosahedronGeometry(1, 1), new THREE.Matrix4().makeScale(r, r * .7, r).setPosition(x, y + r * .45, z))
    obstacles.push({ ring: Array.from({ length: 6 }, (_, j): P2 => [x + r * .8 * Math.cos(j * Math.PI / 3), z + r * .8 * Math.sin(j * Math.PI / 3)]), top: y + r })
  }
  // A post with rings in V at the edge of the lawn (C3D-3DE0B9FF, photos 10), and two low wooden beams on posts (C3D-EBC330D3, photo 17).
  {
    const [x, z] = [-258.7, -1156.6], y = ground(x, z)
    k.prism('verdepalo', [[x - .04, z - .04], [x + .04, z - .04], [x + .04, z + .04], [x - .04, z + .04]], y - .1, y + 1.25)
    for (let i = 0; i < 3; i++) {
      const h = y + .45 + .3 * i, a = i * 2.1
      for (const s of [-1, 1]) {
        const [dx, dz] = [Math.cos(a + s * .5) * .55, Math.sin(a + s * .5) * .55]
        k.face('aluminium', [0, 1, 0], [x, h, z], [x + dx, h + .3, z + dz], [x + dx, h + .34, z + dz], [x, h + .04, z])
      }
    }
    obstacles.push({ ring: [[x - .05, z - .05], [x + .05, z - .05], [x + .05, z + .05], [x - .05, z + .05]], top: y + 1.25 })
  }
  for (const d of [0, 1.1]) {
    const x = -232.5 + d * .3, z = -1081.5 + d * .95, y = ground(x, z)
    for (const t of [-1.1, 1.1]) {
      const px = x + t * .95, pz = z + t * .3
      k.prism('legno', [[px - .06, pz - .06], [px + .06, pz - .06], [px + .06, pz + .06], [px - .06, pz + .06]], y - .05, y + .5)
    }
    const beam: P2[] = [[x - 1.3, z - .4], [x + 1.3, z + .4], [x + 1.3, z + .58], [x - 1.3, z - .22]]
    k.prism('legno', beam, y + .5, y + .6)
    obstacles.push({ ring: beam, top: y + .62 })
  }
  return pavement(slabs, ground)
}
