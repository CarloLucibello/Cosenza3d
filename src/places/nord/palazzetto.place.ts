import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, paint, type P2, type P3 } from '../kit.ts'

// Centre fitted on the LiDAR circle. 18 bays, counted on the ribs of the photo from the west.
const cx = -513.5, cz = -3581.7, sides = 18, first = 16
const step = 360 / sides

const place: Place = {
  name: 'Palazzetto dello sport PalaFerraro',
  replace: ['2297e3e600684146-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const g = ground(cx, cz)
    const materials = {
      salmon: paint(0xd07f6e, 'smooth'), concrete: paint(0xbdb0a2, 'smooth'), roof: paint(0x54433d, 'smooth'),
      glass: mobile ? paint(0x4c667e, 'smooth') : new THREE.MeshPhongMaterial({ color: 0x48637b, specular: 0x8fa6bd, shininess: 60 }),
      frame: paint(0x2b2f36, 'smooth'), white: paint(0xd9d6cc, 'smooth')
    }
    const polar = (azimuth: number, r: number): P2 => [cx + r * Math.sin(azimuth * Math.PI / 180), cz - r * Math.cos(azimuth * Math.PI / 180)]
    const at = (azimuth: number, r: number, y: number): P3 => { const [x, z] = polar(azimuth, r); return [x, y, z] }
    const ring = (r: number) => Array.from({ length: sides }, (_, i) => polar(first + i * step, r))

    // Profile from the ground up: radius and height, with the material of the face above each point.
    const profile: [number, number, string][] = [
      [24.3, -1, 'concrete'], [24.3, 1.6, 'salmon'], [24.3, 3.1, 'concrete'], [24.55, 3.1, 'concrete'], [24.55, 3.35, 'concrete'],
      [24.25, 3.35, 'salmon'], [22.65, 7.85, 'concrete'], [22.65, 8.15, 'glass'], [21.45, 11.1, 'concrete'], [21.55, 11.2, 'concrete'], [21.55, 12.35, 'roof']
    ]
    for (let i = 0; i < sides; i++) {
      const a = first + i * step, b = a + step, mid = a + step / 2
      const out: P3 = [Math.sin(mid * Math.PI / 180), .4, -Math.cos(mid * Math.PI / 180)]
      for (let k = 0; k + 1 < profile.length; k++) {
        const [r0, h0, m] = profile[k], [r1, h1] = profile[k + 1]
        const flat = h0 === h1, facing: P3 = flat ? [0, r1 < r0 ? 1 : -1, 0] : out
        kit.face(m, facing, at(a, r0, g + h0), at(b, r0, g + h0), at(b, r1, g + h1), at(a, r1, g + h1))
      }
      // Window frames: five panes by two, with the opening one at the top of the middle.
      const pane = (s: number, t: number, lift = .05): P3 => {
        const r = 22.65 - 1.2 * t + lift, p = at(a, r, g + 8.15 + 2.95 * t), q = at(b, r, g + 8.15 + 2.95 * t)
        const side = .035 + s * .93
        return [p[0] + (q[0] - p[0]) * side, p[1], p[2] + (q[2] - p[2]) * side]
      }
      const strip = (s0: number, s1: number, t0: number, t1: number, lift?: number) =>
        kit.face('frame', out, pane(s0, t0, lift), pane(s1, t0, lift), pane(s1, t1, lift), pane(s0, t1, lift))
      for (let c = 0; c <= 5; c++) if (!mobile || c === 0 || c === 5) strip(c / 5 - .007, c / 5 + .007, 0, 1)
      for (const t of [0, .5, 1]) strip(0, 1, Math.max(0, t - .02), Math.min(1, t + .02))
      if (!mobile) for (const [s0, s1, t0, t1] of [[.4, .6, .5, .56], [.4, .6, .92, .98], [.4, .425, .5, .98], [.575, .6, .5, .98]]) strip(s0, s1, t0, t1, .09)
      // Concrete rib at every corner, from the ground to the ring beam.
      const rib: [number, number][] = [[24.3, -.9], [24.3, 3.2], [24.25, 3.35], [22.65, 7.85], [22.65, 8.15], [21.45, 11.15]]
      const half = (r: number) => .3 / r * 180 / Math.PI
      for (let k = 0; k + 1 < rib.length; k++) {
        const [r0, h0] = rib[k], [r1, h1] = rib[k + 1], d = .36
        const front = [at(a - half(r0), r0 + d, g + h0), at(a + half(r0), r0 + d, g + h0), at(a + half(r1), r1 + d, g + h1), at(a - half(r1), r1 + d, g + h1)]
        const normal: P3 = [Math.sin(a * Math.PI / 180), .3, -Math.cos(a * Math.PI / 180)]
        kit.face('concrete', normal, ...front)
        for (const s of [-1, 1]) {
          const tangent: P3 = [s * Math.cos(a * Math.PI / 180), 0, s * Math.sin(a * Math.PI / 180)]
          kit.face('concrete', tangent, at(a + s * half(r0), r0 - .1, g + h0), at(a + s * half(r0), r0 + d, g + h0), at(a + s * half(r1), r1 + d, g + h1), at(a + s * half(r1), r1 - .1, g + h1))
        }
      }
      // Shallow dark roof with a small eave and rows of pale studs along the ridges.
      const eave = g + 12.35, apex: P3 = [cx, g + 13.45, cz]
      kit.face('roof', [0, 1, 0], at(a, 21.95, eave), at(b, 21.95, eave), apex)
      kit.face('roof', [0, -1, 0], at(a, 21.95, eave), at(b, 21.95, eave), at(b, 21.5, eave - .02), at(a, 21.5, eave - .02))
      if (!mobile) {
        const stud = (p: P3) => { const box = new THREE.BoxGeometry(.22, .14, .22); box.translate(p[0], p[1] + .08, p[2]); kit.add('white', box) }
        for (let r = 4; r <= 21; r += 2.4) stud(at(a, r, apex[1] - (apex[1] - eave) * r / 21.95))
        for (const s of [.2, .4, .6, .8]) {
          const p = at(a, 21.5, eave + .02), q = at(b, 21.5, eave + .02)
          stud([p[0] + (q[0] - p[0]) * s, p[1], p[2] + (q[2] - p[2]) * s])
        }
      }
    }
    obstacles.push({ ring: ring(24.5), top: g + 4.5 }, { ring: ring(23.2), top: g + 8.4 }, { ring: ring(22), top: g + 12.6 }, { ring: ring(12), top: g + 13.5 })

    // Flue rising past the roof on the western side, where the photo shows it.
    const flue = first + 11 * step
    const column = frame(...polar(flue, 0), flue)
    const shaft = column.rect(21.7, 22.5, -.4, .4), foot = column.rect(22.5, 23.1, -.4, .4)
    kit.walls('concrete', shaft, g + 7.6, g + 14.2); kit.cap('concrete', shaft, g + 14.2); kit.cap('concrete', shaft, g + 7.6, [], true)
    kit.walls('concrete', foot, g + 3.3, g + 8.4); kit.cap('concrete', foot, g + 8.4)
    obstacles.push({ ring: shaft, top: g + 14.2 })

    // Entrances of the aerial view, on the southern half: heights are estimates.
    const block = (azimuth: number, r0: number, r1: number, width: number, height: number, wall: string, cover: string) => {
      const f = frame(cx, cz, azimuth), footprint = f.rect(r0, r1, -width / 2, width / 2)
      kit.walls(wall, footprint, (x, z) => ground(x, z) - 1, g + height)
      kit.cap(cover, footprint, g + height)
      obstacles.push({ ring: footprint, top: g + height })
      return f
    }
    const lobby = block(217, 23.8, 30, 7, 3.2, 'salmon', 'concrete')
    if (!mobile) for (const v of [-2.2, .9]) kit.panel('frame', lobby.p2(30, v), lobby.p2(30, v + 1.4), g, g + 2.3, [Math.sin(217 * Math.PI / 180), -Math.cos(217 * Math.PI / 180)])
    for (const azimuth of [178, 150]) {
      const f = frame(cx, cz, azimuth), roof = f.rect(24.6, 30.5, -4.6, 4.6)
      kit.cap('frame', roof, g + 3.22)
      kit.cap('concrete', roof, g + 3, [], true)
      kit.walls('concrete', roof, g + 3, g + 3.22)
      obstacles.push({ ring: roof, top: g + 3.22, overhead: true })
      for (const v of [-4.3, 0, 4.3]) {
        const post = f.rect(30, 30.25, v - .12, v + .12)
        kit.walls('concrete', post, g - .5, g + 3)
        obstacles.push({ ring: post, top: g + 3 })
      }
      if (!mobile) for (const v of [-2.6, 1.2]) kit.panel('frame', f.p2(24.35, v), f.p2(24.35, v + 1.5), g, g + 2.4, [Math.sin(azimuth * Math.PI / 180), -Math.cos(azimuth * Math.PI / 180)], .1)
    }
    // Stair on the east and ramp walls on the north-east.
    for (let i = 0; i < 4; i++) block(100, 23.9 + i * 1.2, 25.1 + i * 1.2, 4.2, 1.4 - i * .32, 'concrete', 'concrete')
    block(46, 24.2, 25, 13, 1.1, 'concrete', 'concrete')
    block(46, 27.2, 27.7, 13, 1.1, 'concrete', 'concrete')

    return { object: kit.build(materials), obstacles }
  }
}

export default place
