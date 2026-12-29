import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import { weather } from '../../materials.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { bar, column, dir, square } from '../nord/chiese.ts'

// The old chapel of San Giovanni Battista at Commenda: one gabled room with a pilastered front to the east-north-east.
// u runs out of the front from the middle of its base line, v to the south; s is rightwards for who looks at it.
const f = frame(-1231.86, -5118.96, 76.2)
const HALF = 3.54, LENGTH = 17.35
/** Heights above the ground: top of the main cornice and ridge. */
const EAVE = 4.88, RIDGE = 6.3
const render = (color: number) => weather(new THREE.MeshLambertMaterial({ color }), 'render')

export default {
  name: 'Chiesa di San Giovanni Battista a Commenda',
  replace: ['3ab8acd0a6014889-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const G = ground(...f.p2(.6, 0)), out: [number, number] = dir(f, 1, 0)
    const at = (s: number, y: number, u: number): P3 => f.p3(u, G + y, -s)
    /** Flat piece on the front, arched when `arch` is its rise. */
    const front = (m: string, s0: number, s1: number, y0: number, y1: number, d: number, arch = 0) =>
      kit.panel(m, f.p2(0, -s0), f.p2(0, -s1), G + y0, G + y1, out, d, arch)
    /** Moulding that projects d from the front. */
    const block = (m: string, s0: number, s1: number, y0: number, y1: number, d: number) =>
      kit.add(m, new THREE.BoxGeometry(s1 - s0, y1 - y0, d), f.matrix(d / 2, G + (y0 + y1) / 2, -(s0 + s1) / 2))
    /** Projecting arch of dressed stone around the centre (s, y). */
    const arch = (s: number, y: number, r: number, width: number, d: number) => {
      const n = mobile ? 6 : 12
      const p = (k: number) => at(s - r * Math.cos(Math.PI * k / n), y + r * Math.sin(Math.PI * k / n), d / 2)
      for (let k = 0; k < n; k++) bar(kit, 'stone', p(k), p(k + 1), d, width)
    }

    const ring = f.rect(-LENGTH, 0, -HALF, HALF)
    kit.walls('plaster', ring, (x, z) => ground(x, z) - .8, G + EAVE)
    kit.roof('roof', 'plaster', f, [-LENGTH, 0, -HALF, HALF], G + EAVE, G + RIDGE, { over: .3 })
    obstacles.push({ ring, top: G + EAVE + .2 }, { ring: f.rect(-LENGTH, .3, -1.7, 1.7), top: G + RIDGE })

    // Plinth of irregular slabs on either side of the door.
    for (const [a, b] of [[-HALF - .06, -1.12], [1.12, HALF + .06]]) {
      block(mobile ? 'slab' : 'joint', a, b, -.4, 1.04, .08)
      block('stone', a - .04, b + .04, 1.04, 1.17, .17)
      if (mobile) continue
      const nx = 6, ny = 3
      const jitter = (k: number) => { const s = Math.sin(k * 12.9898 + a * 3.7) * 43758.5453; return s - Math.floor(s) - .5 }
      const p = (i: number, j: number): [number, number] => [
        a + (b - a) * (i + (i % nx ? jitter(i + 31 * j) * .8 : 0)) / nx, 1.04 * (j + (j % ny ? jitter(97 + i + 31 * j) * .7 : 0)) / ny]
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]
        const m = q.reduce((c, v) => [c[0] + v[0] / 4, c[1] + v[1] / 4], [0, 0])
        kit.face((i + j) % 3 ? 'slab' : 'stone', [out[0], 0, out[1]],
          ...q.map(([s, y]) => at(s + (m[0] - s) * .07, y + (m[1] - y) * .07, .095)))
      }
    }
    // Four Ionic pilasters.
    for (const s of [-2.96, -1.37, 1.37, 2.96]) {
      block('stone', s - .29, s + .29, 1.17, 1.4, .16)
      block('stone', s - .23, s + .23, 1.4, 3.92, .11)
      if (!mobile) {
        for (const d of [-.13, -.045, .045, .13]) front('joint', s + d - .018, s + d + .018, 1.48, 2.08, .12)
        for (let y = 2.45; y < 3.8; y += .46) front('joint', s - .23, s + .23, y, y + .014, .115)
      }
      block('stone', s - .29, s + .29, 4.02, 4.17, .2)
      for (const d of [-.2, .2]) {
        const [x, y, z] = at(s + d, 3.98, .13)
        kit.add('stone', new THREE.CylinderGeometry(.1, .1, .14, 10).rotateX(Math.PI / 2).rotateY(Math.atan2(out[0], out[1])).translate(x, y, z))
      }
    }
    // Entablature and pediment.
    block('stone', -HALF - .05, HALF + .05, 4.17, 4.34, .14)
    block('stone', -HALF - .16, HALF + .16, 4.72, 4.84, .24)
    block('dark', -HALF - .2, HALF + .2, 4.84, 4.9, .3)
    for (const side of [-1, 1]) {
      bar(kit, 'stone', at(side * (HALF + .18), 4.95, .14), at(0, RIDGE - .1, .14), .3, .2)
      bar(kit, 'dark', at(side * (HALF + .3), 5.04, .18), at(0, RIDGE + .06, .18), .42, .09)
    }
    // Arched opening in the tympanum, floodlight and the two horn speakers.
    front('dark', -.19, .19, 5.2, 5.76, .08, .19)
    arch(0, 5.57, .27, .13, .14)
    block('metal', -.2, .2, 4.98, 5.22, .42)
    if (!mobile) for (const side of [-1, 1]) {
      const [x, y, z] = at(side * 2.35, 5.12, .34), mouth = f.p3(.55, 0, -side), o = f.p3(0, 0, 0)
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(mouth[0] - o[0], 0, mouth[2] - o[2]).normalize())
      kit.add('metal', new THREE.CylinderGeometry(.17, .05, .4, 10).applyQuaternion(q).translate(x, y, z))
    }

    // Portal and the wooden door with the two carved figures.
    for (const side of [-1, 1]) {
      block('stone', side < 0 ? -1.1 : .83, side < 0 ? -.83 : 1.1, 0, 2.2, .16)
      block('stone', side < 0 ? -1.16 : .8, side < 0 ? -.8 : 1.16, 0, .34, .19)
    }
    front('stone', -.98, .98, 2.1, 3.16, .05, .98)
    arch(0, 2.18, .96, .27, .16)
    block('stone', -.2, .2, 3.02, 3.34, .2)
    front('wood', -.83, .83, .06, 3.01, .1, .83)
    front('dark', -.012, .012, .06, 2.95, .12)
    for (const side of [-1, 1]) {
      const s = side * .41
      for (const [y0, y1] of [[.24, .84], [1.04, 1.86], [2.02, 2.55]]) front('panel', s - .27, s + .27, y0, y1, .12)
      // Saint with a raised arm: robe, head and the arm with the staff.
      const carve = (...q: [number, number][]) => kit.face('wood', [out[0], 0, out[1]], ...q.map(([d, y]) => at(s + d * side, y, .14)))
      carve([-.11, 1.12], [.11, 1.12], [.06, 1.62], [-.06, 1.62])
      carve([-.045, 1.64], [.045, 1.64], [.035, 1.75], [-.035, 1.75])
      carve([.05, 1.5], [.14, 1.66], [.11, 1.69], [.04, 1.57])
      carve([.12, 1.3], [.14, 1.3], [.14, 1.82], [.12, 1.82])
    }
    block('stone', -1.2, 1.2, -.2, .07, .45)

    // Empty arched niches.
    for (const s of [-2.18, 2.18]) {
      front('stone', s - .48, s + .48, 1.17, 2.95, .03, .48)
      front('niche', s - .34, s + .34, 1.22, 2.8, .05, .34)
      arch(s, 2.46, .42, .13, .1)
      for (const side of [-1, 1]) block('stone', s + side * .42 - .065, s + side * .42 + .065, 1.17, 2.46, .1)
    }

    // Paved forecourt, the brick wall on the south and the railings beside the chapel.
    for (let u = 0; u < 6.4; u += 1.6) {
      for (let s = -4.2; s < 4.1; s += 1.4) {
        const q = ([[u, -s], [u + 1.56, -s], [u + 1.56, -s - 1.36], [u, -s - 1.36]] as P2[]).map(([a, b]): P3 => {
          const [x, z] = f.p2(a, b)
          return [x, ground(x, z) + .06, z]
        })
        kit.face('paving', [0, 1, 0], ...q)
      }
    }
    const lowWall = f.rect(.6, 5.4, 4.5, 4.85)
    kit.walls('brick', lowWall, (x, z) => ground(x, z) - .3, G + .85)
    kit.prism('stone', f.rect(.54, 5.46, 4.44, 4.91), G + .85, G + .96)
    obstacles.push({ ring: lowWall, top: G + .96 })
    for (const v of [-4.7, 4.7]) {
      const rail = (u: number, y: number): P3 => { const [x, z] = f.p2(u, v); return [x, ground(x, z) + y, z] }
      for (let u = -14; u < -.1; u += 2) for (const y of [.35, 1.35]) bar(kit, 'rail', rail(u, y), rail(u + 2, y), .06)
      for (let u = -14; u <= 0; u += mobile ? .5 : .2) bar(kit, 'rail', rail(u, -.1), rail(u, 1.45), .035)
      for (let u = -14; u <= 0; u += 2) column(kit, 'rail', f.p2(u, v), ground(...f.p2(u, v)) - .2, ground(...f.p2(u, v)) + 1.5, .05, 5)
      obstacles.push({ ring: f.rect(-14, 0, v - .08, v + .08), top: ground(...f.p2(0, v)) + 1.5 })
    }
    for (const u of [.6, 5.4]) obstacles.push({ ring: square(f.p2(u, 4.67), .2), top: G + 1 })

    const object = kit.build({
      plaster: render(0xbdbbb0), stone: render(0xc3b69c), slab: paint(0xbcaa86), joint: paint(0x8f8470),
      roof: paint(0xae8d6c, 'tiles'), dark: paint(0x57534b, 'smooth'), niche: render(0x969287),
      wood: paint(0x4a2a1a, 'smooth'), panel: paint(0x351c10, 'smooth'), metal: paint(0x9aa0a2, 'smooth'),
      brick: weather(new THREE.MeshLambertMaterial({ color: 0xa4674a }), 'brick'), paving: paint(0xaca89e, 'stone'), rail: paint(0x8d8660, 'smooth'),
    })
    return { object, obstacles }
  },
} satisfies Place
