import * as THREE from 'three'
import type { Obstacle } from '../geo.ts'
import { accendi } from '../lampade.ts'
import type { Place } from '../places.ts'
import { Kit, nearby, paint, type P2, type P3 } from './kit.ts'

// The lane that climbs from Via del Seggio between the palazzo of the Piazza Duomo and the house of the fish shop (C3D-06182889, foto 2-4):
// a railing with loops across its mouth, pots of yucca, a flight of wide stone steps and a landing closed by a door. The lane walls are those of
// the two footprints (3e96b5383cef4371-2:4 on the north, 95818c31f4924992-0:4 and :6 on the south). Heights are stimati on the photographs.
const north: P2[] = [[83.8, 69.8], [78.9, 71.9], [71.5, 70.4]]
const south: P2[] = [[83.2, 72.1], [83.8, 74.8], [80.1, 74.7], [66.3, 74]]
const along = (line: P2[], x: number) => {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])
  }
  return line[line.length - 1][1]
}
const top = 1.36, steps = 8, x0 = 82.3, x1 = 75.6, landing = 72.8
const inset = .03

export default {
  name: 'vicolo-del-seggio',
  replace: [],
  build: (ground, _, mobile) => {
    const k = new Kit(), obstacles: Obstacle[] = []
    const base = ground(x0, (along(north, x0) + along(south, x0)) / 2)
    // At x 83.2 the south wall steps back from the corner of the fish shop: the lane takes the whole width behind it.
    const z = (x: number): [number, number] => [along(north, x) + inset, Math.max(along(south, x), along(south, x - .01)) - inset]
    const slab = (xa: number, xb: number, y: number, material: string) => {
      const [na, sa] = z(xa), [nb, sb] = z(xb), ring: P2[] = [[xa, na], [xb, nb], [xb, sb], [xa, sa]]
      k.prism(material, ring, y - .6, y)
      obstacles.push({ ring, top: y, tread: true })
    }
    // A landing at the mouth, a little above the street, where the railing stands.
    slab(83.2, x0, base + .05, 'lastre')
    for (let i = 0; i < steps; i++) slab(x0 - (x0 - x1) * i / steps, x0 - (x0 - x1) * (i + 1) / steps, base + .05 + top * (i + 1) / steps, 'gradino')
    slab(x1, landing, base + .05 + top, 'lastre')
    // The end of the lane: a wall with a reddish door and a barred window, and a lamp over them.
    const [nz, sz] = z(landing), y = base + .05 + top
    const wall: P2[] = [[landing, nz - .2], [landing - .25, nz - .2], [landing - .25, sz + .2], [landing, sz + .2]]
    k.face('muro', [1, 0, 0], [landing, y - .5, nz - .2], [landing, y - .5, sz + .2], [landing, y + 12, sz + .2], [landing, y + 12, nz - .2])
    k.face('porta', [1, 0, 0], [landing + .01, y, (nz + sz) / 2 - .5], [landing + .01, y, (nz + sz) / 2 + .5], [landing + .01, y + 2.3, (nz + sz) / 2 + .5], [landing + .01, y + 2.3, (nz + sz) / 2 - .5])
    k.face('ferro', [1, 0, 0], [landing + .01, y + 2.9, (nz + sz) / 2 + .55], [landing + .01, y + 2.9, (nz + sz) / 2 + 1.1], [landing + .01, y + 3.8, (nz + sz) / 2 + 1.1], [landing + .01, y + 3.8, (nz + sz) / 2 + .55])
    obstacles.push({ ring: wall, top: y + 12 })
    accendi('hung', [landing + .5, y + 3.2, (nz + sz) / 2 - 1], { radius: 8, strength: 1 })

    // Railing with loops, with a gap of a metre beside the house on the south.
    const [a, b]: [P2, P2] = [[83.85, 69.95], [83.3, 72.0]], length = Math.hypot(b[0] - a[0], b[1] - a[1]), gap = 1.1
    const usable = length - gap, yRail = base + .05
    const point = (s: number, h: number): P3 => [a[0] + (b[0] - a[0]) * s / length, yRail + h, a[1] + (b[1] - a[1]) * s / length]
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0])
    const bar = (s: number, h: number, w: number, hh: number, d = .022) => {
      const p = point(s, h + hh / 2)
      k.add('ferro', new THREE.BoxGeometry(w, hh, d).rotateY(-turn), new THREE.Matrix4().setPosition(...p))
    }
    bar(usable / 2, .95, usable, .03, .04); bar(usable / 2, .12, usable, .025, .03)
    for (let s = .05; s < usable; s += .15) bar(s, .12, .02, .83)
    for (let s = .15; s < usable; s += .3) {
      const p = point(s, .78)
      k.add('ferro', new THREE.TorusGeometry(.105, .01, 4, 10, Math.PI).rotateZ(Math.PI).rotateY(-turn), new THREE.Matrix4().setPosition(...p))
    }
    bar(0, .02, .07, 1.0, .07); bar(usable, .02, .07, 1.0, .07)
    const sx = a[0] + (b[0] - a[0]) * usable / length, sz2 = a[1] + (b[1] - a[1]) * usable / length
    obstacles.push({ ring: [[a[0] - .04, a[1] - .04], [sx - .04, sz2 - .04], [sx + .04, sz2 + .04], [a[0] + .04, a[1] + .04]], top: yRail + 1 })
    // Pots of yucca behind it.
    for (const [px, pz, h] of [[82.75, 70.55, .9], [82.55, 71.6, .6], [81.5, 71.35, .7]] as [number, number, number][]) {
      const py = base + .05
      k.add('coccio', new THREE.CylinderGeometry(.22, .16, .4, 8), new THREE.Matrix4().setPosition(px, py + .2, pz))
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.4, lean = .5 + (i % 3) * .12, length2 = h * (.75 + (i % 4) * .1)
        k.add('foglie', new THREE.ConeGeometry(.035, length2, 4).translate(0, length2 / 2, 0).rotateZ(lean).rotateY(angle), new THREE.Matrix4().setPosition(px, py + .4, pz))
      }
    }
    const group = k.build({
      lastre: paint(0x7c766c, 'stone'), gradino: paint(0x726c62, 'stone'), muro: paint(0xa89480, 'plaster'), porta: paint(0x7a4030, 'smooth'),
      ferro: paint(0x2b2a28, 'smooth'), coccio: paint(0x9c5a3c, 'smooth'), foglie: paint(0x4c6b3a, 'smooth'),
    })
    nearby(group, mobile ? 150 : 400)
    return { object: group, obstacles }
  },
} satisfies Place
