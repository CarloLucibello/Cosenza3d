import * as THREE from 'three'
import { mix, type Ground, type Obstacle, type Point } from '../geo.ts'
import { accendi } from '../lampade.ts'
import { weather } from '../materials.ts'
import type { Place } from '../places.ts'
import { pavement, ribbon, type Slab } from '../corso/paving.ts'
import { corners, region, vetrine } from '../corso/vetrine.ts'
import { frame, Kit, nearby, offset, paint, type P2, type P3 } from './kit.ts'
import { poster } from './ovest/insegne.ts'

/**
 * Centro commerciale di Piazza Mancini. C3D-1D170BAF, photos 9 and 19–23, for the fronts, the canopies and the ground, and C3D-91C30C91, photos 2 and 3, for the north end. Plan from the AGEA
 * orthophoto of June 2024, heights from the LiDAR. The fronts to the north-west and along the railway are in no photograph: same pattern, no signs.
 */
const TERRACE = 236.8, BRICK = 242.2
const shops: P2[] = [[-141.2, -634.1], [-145.8, -633.1], [-151.6, -627.2], [-155.6, -624.9], [-160.1, -623.4], [-169.6, -623.5], [-177.4, -626.5],
  [-179.3, -628.8], [-182.5, -634.8], [-191.4, -685.8], [-188.9, -686.3], [-191.7, -701.7], [-194.2, -702.1], [-197.3, -715.5], [-196.6, -720.8],
  [-191.5, -728.6], [-187.4, -730.9], [-177.1, -734], [-167.9, -742], [-146.5, -746.9]]
const upper: P2[] = [[-148.7, -758.7], [-144.5, -736.5], [-158.4, -723.8], [-141.2, -634.1], [-126.8, -637.3], [-122.6, -614.1], [-112.8, -615.7], [-138.8, -760.5]]
const WELLS: [number, number, number][] = [[-169, -651, 6.4], [-180.4, -719.5, 5.9]]
/** Displays of clothes and shoes, doors and plain glass. */
const DISPLAYS = [0, 3, 7, 2, 1, 21, 15, 20, 5, 16]
const PLANT: P2[] = [[-138.6, -703], [-133.1, -670.4], [-123, -672.3], [-128.6, -703.8]], PLANT_TOP = 244.6
const ROTUNDA: [number, number, number] = [-165, -611.7, 3.4]

/** Centre, direction of the side along the front and step of the height: they stand in pairs, one a little above the other. */
const CANOPIES: [number, number, number][] = [
  ...Array.from({ length: 10 }, (_, i): [number, number, number] => [-194.8 + i * .948, -683.3 + i * 5.43, -9.9]),
  [-184.2, -628, -25], [-180.4, -623.9, -50], [-175.2, -621.6, -73], [-169.3, -620.4, -87], [-163.3, -620.4, 88], [-157.5, -621.8, 68], [-153.1, -625.1, 52],
  [-149, -629.3, 45], [-144.2, -631.9, 88], [-138.5, -632, 80], [-133.1, -633, 80],
  [-198, -702.9, -10], [-199.2, -708.5, -10], [-200.4, -714.9, -4], [-200, -721.2, 13], [-197.2, -727, 35], [-193, -731.6, 55], [-188.1, -734.4, 70],
  [-182.8, -736.1, 72], [-178, -738, 64], [-174.4, -742.1, 60], [-169.8, -745.8, 78], [-164.3, -746.8, 80], [-158.6, -747.5, 80], [-153.2, -748.4, 80],
]

const circle = ([x, z, r]: [number, number, number], n = 28): P2[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos(2 * Math.PI * i / n), z + r * Math.sin(2 * Math.PI * i / n)])
const between = (a: P2, b: P2, t: number): P2 => [mix(a[0], b[0], t), mix(a[1], b[1], t)]

/** Lit shop windows, on the picture that the shops of the Corso share. */
class Windows {
  private position: number[] = []
  private uv: number[] = []
  add(a: P2, b: P2, low: number, high: number, out: P2, lift: number, kind: number) {
    const l = Math.hypot(...out), at = ([x, z]: P2, y: number) => [x + out[0] / l * lift, y, z + out[1] / l * lift], p = [at(a, low), at(b, low), at(b, high), at(a, high)], t = corners(region('window', kind))
    // Seen from the street `a` is on the right.
    for (const i of [0, 3, 2, 0, 2, 1]) { this.position.push(...p[i]); this.uv.push(...t[[1, 0, 3, 2][i]]) }
  }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: vetrine(), side: THREE.DoubleSide }))
    mesh.name = 'Vetrine di piazza Mancini'
    return mesh
  }
}

function centre(k: Kit, ground: Ground, signs: THREE.Group, mobile: boolean) {
  const windows = new Windows()
  const foot = (x: number, z: number) => ground(x, z) - .4
  const low = Math.max(...shops.map(p => ground(...p)))
  const [wells, dark] = [WELLS.map(w => circle(w)), circle(ROTUNDA)]
  k.cap('terrace', [...shops, [-144.5, -736.5], [-158.4, -723.8]], TERRACE, wells)
  for (const ring of wells) {
    k.walls('frame', ring, TERRACE - 2, TERRACE + .5, true)
    k.walls('frame', offset(ring, .25), TERRACE, TERRACE + .5)
    k.cap('frame', offset(ring, .25), TERRACE + .5, [ring])
    k.cap('roof', ring, TERRACE - 2)
  }
  for (let i = 0; i < shops.length - 1; i++) {
    const [a, b] = [shops[i], shops[i + 1]], length = Math.hypot(b[0] - a[0], b[1] - a[1]), out: P2 = [b[1] - a[1], a[0] - b[0]]
    k.wall('panel', a, b, foot, TERRACE + .35, 1)
    k.wall('panel', a, b, TERRACE, TERRACE + .35, -1)
    const n = Math.max(1, Math.round(length / 2.9)), calliope = i === 8
    for (let j = 0; j < n; j++) {
      const [p, q] = [between(a, b, (j + .03) / n), between(a, b, (j + .97) / n)]
      const white = calliope && j > 0 && j < 5
      if (white && j !== 3) k.panel('cream', p, q, low + .12, low + 2.85, out, .05)
      else windows.add(p, q, low + .12, low + 2.85, out, .05, DISPLAYS[(i * 3 + j) % DISPLAYS.length])
      if (white) k.panel('cream', p, q, low + 2.9, low + 4.05, out, .07)
      else k.panel('board', p, q, low + 2.9, low + 4.05, out, .05)
      k.panel('board', p, q, low + 4.1, TERRACE + .25, out, .05)
    }
    k.panel('frame', a, b, low + 2.84, low + 2.91, out, .09)
    if (!mobile) k.panel('frame', a, b, low + 4.04, low + 4.1, out, .09)
  }
  const write = (i: number, t: number, y: number, w: number, h: number, text: string, color: string, font = '300') => {
    const [a, b] = [shops[i], shops[i + 1]], out: P2 = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...out), [x, z] = between(a, b, t)
    poster(signs, [x + out[0] / l * .13, z + out[1] / l * .13], out, low + y, w, h, 'piazza-mancini' + text, null, (g, W, H) => {
      g.fillStyle = color; g.font = `${font} ${Math.floor(H * .8)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2, W * .96)
    })
  }
  write(7, .5, 3.5, 5.2, .75, 'PIAZZA ITALIA', '#eceae4')
  write(8, .1, 3.5, 4.4, .8, 'CALLIOPE', '#26262a', 'bold')
  write(5, .3, 3.5, 2.5, .5, 'TROLLBEADS', '#dcdcd8')

  // The department store behind: ochre bricks, large windows and the faded board of a supermarket.
  k.walls('brick', upper, foot, BRICK)
  k.cap('roof', upper, BRICK - .5)
  k.walls('brick', offset(upper, -.3), BRICK - .5, BRICK, true)
  k.cap('kerb', upper, BRICK, [offset(upper, -.3)])
  const [a, b] = [upper[4], upper[5]], out: P2 = [a[1] - b[1], b[0] - a[0]]
  // Six large windows with grey frames, and under each a pair of narrow doors (C3D-1D170BAF, photo 24).
  const front = Math.hypot(b[0] - a[0], b[1] - a[1]), on = (s: number) => between(a, b, s / front), street = ground(...on(front / 2)) + .05
  for (let j = 0; j < 6; j++) {
    const s = front - 1.4 - 2.5 - j * 3.3
    if (s < .4) break
    k.panel('steel', on(s - .07), on(s + 2.57), 235.63, 238.97, out, .04)
    for (const [y0, y1] of [[235.7, 237.35], [237.45, 238.2], [238.28, 238.9]]) for (const t of [0, 1.28]) k.panel(y0 > 237.4 ? 'sky' : 'glass', on(s + t), on(s + t + 1.22), y0, y1, out, .055)
    for (const t of [.1, 1.35]) {
      k.panel('steel', on(s + t), on(s + t + 1.05), street, street + 3.3, out, .04)
      k.panel('glass', on(s + t + .07), on(s + t + .98), street + .06, street + 2.15, out, .055)
      k.panel('sky', on(s + t + .07), on(s + t + .98), street + 2.25, street + 3.23, out, .055)
    }
  }
  k.panel('board2', between(a, b, .1), between(a, b, .97), 239.6, 241.3, out, .12)
  k.prism('kerb', frame(-122.6, -614.1, -9.9).rect(-.2, .7, -.35, .35), foot, BRICK + .15)
  // The north end, towards the square of the old station: C3D-91C30C91, photos 2 and 3.
  {
    const [c, d, e] = [upper[7], upper[0], upper[1]], north: P2 = [d[1] - c[1], c[0] - d[0]], west: P2 = [d[1] - e[1], e[0] - d[0]], l = Math.hypot(e[0] - d[0], e[1] - d[1])
    const wall = (n: P2, p: P2): P2 => { const m = Math.hypot(...n); return [p[0] + n[0] / m * .12, p[1] + n[1] / m * .12] }
    poster(signs, wall(north, between(c, d, .48)), north, 240.9, 7.6, 3.2, 'due-fiumi', '#b9b8b2', (g, W, H) => {
      g.strokeStyle = '#3d4a52'; g.fillStyle = '#3d4a52'; g.lineWidth = H * .05
      g.beginPath(); g.moveTo(W * .1, H * .55); g.quadraticCurveTo(W * .45, H * .02, W * .9, H * .42); g.stroke()
      g.font = `italic bold ${Math.floor(H * .44)}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('I 2 fiumi', W * .48, H * .7, W * .84)
    })
    poster(signs, wall(north, between(c, d, .48)), north, 236.4, 7.2, 5.4, 'due-fiumi-sotto', '#c9a63f', (g, W, H) => {
      g.strokeStyle = '#4d7a3c'; g.lineWidth = H * .02; g.beginPath(); g.ellipse(W * .5, H * .26, W * .34, H * .13, -.05, 0, 7); g.stroke()
      g.fillStyle = '#4d5a34'; for (const y of [.5, .6, .72, .8, .88]) g.fillRect(W * .2, H * y, W * (y > .7 ? .42 : .6), H * .035)
    })
    k.panel('board2', between(d, e, .7 / l), between(d, e, 9.2 / l), 239.5, 241.1, west, .12)
    for (const s of [.7, 1.75]) for (const [y0, y1] of [[235.9, 237.2], [237.3, 238.9]]) k.panel('glass', between(d, e, s / l), between(d, e, (s + .95) / l), y0, y1, west, .05)
    k.panel('frame', between(d, e, 3.3 / l), between(d, e, 5.8 / l), 236.7, 238.6, west, .05)
  }
  // Solar panels and the white plant rooms on its roof.
  const f = frame(-141.2, -634.1, -9.9)
  for (let u = 19; u < 92; u += 3.6) if (u < 46 || u > 53) k.quad('solar', f.p3(u, BRICK - .1, 2), f.p3(u, BRICK - .1, 12), f.p3(u + 1.5, BRICK + .5, 12), f.p3(u + 1.5, BRICK + .5, 2))
  k.prism('white', PLANT, BRICK - .5, PLANT_TOP)

  k.walls('plaster', dark, foot, TERRACE - .3)
  k.cap('roof', dark, TERRACE - .5)
  signs.add(windows.build())
}

function canopies(k: Kit, ground: Ground, obstacles: Obstacle[]) {
  for (const [i, [x, z, azimuth]] of CANOPIES.entries()) {
    const f = frame(x, z, azimuth), top = Math.max(TERRACE + 1.1, ground(x, z) + 6) + (i % 4 < 2 ? .4 : 0), [a, b] = [2.68, 2.95]
    const base = ground(x, z), fork = base + 3.2, rod = (from: THREE.Vector3, to: THREE.Vector3, r: number, sides = 6) => {
      const d = to.clone().sub(from)
      k.add('trunk', new THREE.CylinderGeometry(r, r, d.length(), sides, 1, true), new THREE.Matrix4().compose(from.clone().lerp(to, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)))
    }
    k.cap('sheet', f.rect(-a, a, -b, b), top)
    k.walls('canopy', f.rect(-a, a, -b, b), top - .26, top)
    k.cap('canopy', f.rect(-a, a, -b, b), top - .2, [], true)
    k.cap('white', circle([x, z, .55], 10), top - .23, [], true)
    rod(new THREE.Vector3(x, base - .2, z), new THREE.Vector3(x, fork + .25, z), .13, 8)
    for (const u of [-1, 1]) for (const v of [-1, 1]) rod(new THREE.Vector3(x, fork, z), new THREE.Vector3(...f.p3(u * 1.7, top - .2, v * 1.85)), .055)
    obstacles.push({ ring: f.rect(-.13, .13, -.13, .13), top: fork }, { ring: f.rect(-a, a, -b, b), top, overhead: true })
  }
}

/** Steel gratings over the underground car park, as corners in the order of the plan. */
function gratings(): Point[][] {
  const out: Point[][] = [], strip = (from: Point, to: Point, width: number, cuts: number[]) => {
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]), d: Point = [(to[0] - from[0]) / l, (to[1] - from[1]) / l], n: Point = [-d[1] * width, d[0] * width]
    for (let i = 1; i < cuts.length; i++) {
      const [s, t] = [cuts[i - 1] + .3, cuts[i] - .3], at = (q: number): Point => [from[0] + d[0] * q, from[1] + d[1] * q]
      const [p, q] = [at(s), at(t)]
      out.push([p, q, [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]])
    }
  }
  strip([-196.9, -667], [-186.9, -604.2], 4.1, [0, 8.6, 17.8, 25.6, 35.6, 40.8, 47.8, 56.9, 63.6])
  for (const [s, w] of [[0, 6], [6.5, 4.2]]) strip([-160.1 + s * .17, -616.4 + s * .985], [-131.6 + s * .17, -620.9 + s * .985], w, [0, 6.9, 14.3, 21.8, 28.8])
  strip([-207.4, -733.5], [-203.2, -700.4], 3.4, [0, 8.6, 17.4, 24.8, 33.3])
  strip([-206.5, -743.2], [-192.2, -745.6], 3, [0, 14.5])
  strip([-209.2, -739.2], [-191.5, -741.3], 4.6, [0, 4, 10.6, 17.8])
  strip([-177.2, -752.7], [-157.2, -756.6], 3.2, [0, 6.6, 13.2, 20.3])
  return out
}

function square(ground: Ground) {
  const field: Point[] = [[-187.5, -592.8], [-108.7, -603.7], [-111.6, -616.2], ...([...upper.slice(4, 6)].reverse() as Point[]), ...(shops as Point[]),
    [-148.7, -758.7], [-157, -758.2], [-185, -753], [-190.5, -746.3], [-207, -743.8], [-211, -742.6], [-209.2, -724], [-205.2, -697], [-201.4, -667.5], [-191.2, -604]]
  const slabs: Slab[] = [{ ring: field, color: '#7f7a73', kind: 'setts', lift: .05 }], band = (path: Point[], width: number) => slabs.push({ ring: ribbon(path, width), color: '#8f8276', kind: 'band', lift: .062 })
  // Bands of large slabs along the gratings and across the walk, on the axes of the building.
  const f = frame(-187, -640, -9.9)
  for (const v of [-8.1, -3.3, 2.1]) band([f.p2(-34, v), f.p2(27, v)], 1.1)
  for (const v of [9, 20, 31, 42, 53, 64]) band([f.p2(-46.5, v), f.p2(-22, v)], 1.1)
  for (const u of [-26, -33, -40]) band([f.p2(u, 1), f.p2(u, 68)], 1.1)
  for (const ring of gratings()) slabs.push({ ring, color: '#6d7174', kind: 'grate', lift: .07 })
  // The ramp goes underground beside the avenue: the floor darkens towards its mouth.
  for (const [i, color] of ['#56565a', '#3b3b40', '#222226'].entries()) slabs.push({ ring: [[-206.8 + i * 1.2, -631.8 + i * 7.27], [-203.7 + i * 1.2, -632.3 + i * 7.27], [-202.5 + i * 1.2, -625.03 + i * 7.27], [-205.6 + i * 1.2, -624.53 + i * 7.27]], color, kind: 'seamless', lift: .055 })
  const mesh = pavement(slabs, ground)
  mesh.name = 'Pavimento di piazza Mancini'
  return mesh
}

function furniture(k: Kit, ground: Ground, obstacles: Obstacle[]) {
  const kerb = (path: P2[]) => {
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P2 = [(a[1] - b[1]) / l * .15, (b[0] - a[0]) / l * .15]
      for (let s = 0; s < l; s += 6) {
        const [p, q] = [between(a, b, s / l), between(a, b, Math.min(1, (s + 6) / l))], ring: P2[] = [[p[0] - n[0], p[1] - n[1]], [q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]]
        const top = Math.max(ground(...p), ground(...q)) + .24
        // Not an obstacle: whoever walks steps over it, and the trees beside it stay.
        k.prism('kerb', ring, (x, z) => ground(x, z) - .2, top)
      }
    }
  }
  // The lawns themselves are in scripts/suolo-classi.py, so that trees and grass stay.
  kerb([[-202, -664.8], [-192.4, -604.6], [-195.6, -602.2], [-198.6, -607.5], [-200.4, -612]])
  kerb([[-195.6, -597.2], [-189.6, -598.2], [-189.2, -595.4]])
  // Grey-green iron portal at the mouth of the long grating: two posts 3.2 m high with balls, a bar with a scroll above and a ring (C3D-1D170BAF, photo 20).
  {
    const [x, z] = [-191.5, -603.5], y = ground(x, z), d: P2 = [.987, .157], w = .75, at = (s: number): P2 => [x + d[0] * s, z + d[1] * s]
    for (const s of [-w, w]) {
      const [px, pz] = at(s)
      k.prism('ferro', [[px - .04, pz - .04], [px + .04, pz - .04], [px + .04, pz + .04], [px - .04, pz + .04]], y - .05, y + 3.2)
      k.add('ferro', new THREE.SphereGeometry(.09, 8, 6), new THREE.Matrix4().setPosition(px, y + 3.28, pz))
      obstacles.push({ ring: [[px - .07, pz - .07], [px + .07, pz - .07], [px + .07, pz + .07], [px - .07, pz + .07]], top: y + 3.3 })
    }
    const [a, b] = [at(-w), at(w)]
    for (const h of [2.85, 3.1]) {
      const bar: P2[] = [[a[0], a[1] - .02], [b[0], b[1] - .02], [b[0], b[1] + .02], [a[0], a[1] + .02]]
      k.prism('ferro', bar, y + h, y + h + .05); k.cap('ferro', bar, y + h, [], true)
    }
    const turn = Math.atan2(d[1], d[0])
    k.add('ferro', new THREE.TorusGeometry(.26, .022, 6, 18).rotateY(-turn), new THREE.Matrix4().setPosition(at(-w + .3)[0], y + 2.5, at(-w + .3)[1]))
    obstacles.push({ ring: [[a[0], a[1] - .03], [b[0], b[1] - .03], [b[0], b[1] + .03], [a[0], a[1] + .03]], top: y + 3.3, overhead: true })
  }
  for (const [x, z, scale] of [[-190.6, -597, 1]]) {
    const y = ground(x, z)
    k.add('bark', new THREE.CylinderGeometry(.2 * scale, .26 * scale, .7 * scale, 8), new THREE.Matrix4().setPosition(x, y + .3 * scale, z))
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, rise = .25 + .55 * (i % 5) / 4, [c, s] = [Math.cos(a), Math.sin(a)], at = (t: number, w: number): P3 => [x + (c * t * 1.25 - s * w) * scale, y + (.62 + rise * 1.3 * t - .95 * t * t) * scale, z + (s * t * 1.25 + c * w) * scale]
      for (const [t, u, v, w] of [[0, .5, .05, .13], [.5, 1, .13, .01]]) for (const side of [1, -1]) k.face('frond', [0, side, 0], at(t, -v), at(t, v), at(u, w), at(u, -w))
    }
  }
  const box = (m: string, x: number, z: number, r: number, h: number, sides: number, y = 0) => {
    const base = ground(x, z) + y
    k.add(m, new THREE.CylinderGeometry(r, r, h, sides), new THREE.Matrix4().setPosition(x, base + h / 2, z))
    return base + h
  }
  // Grey posts with a drum for a head.
  for (const [x, z] of [[-186.3, -606], [-188.9, -621.5], [-191.4, -637], [-193.9, -652.5], [-196.4, -668], [-181.5, -599.8], [-148, -605], [-203, -704], [-205, -722]] as P2[]) {
    const top = box('post', x, z, .07, 4.7, 8)
    k.add('post', new THREE.CylinderGeometry(.17, .17, .5, 10), new THREE.Matrix4().setPosition(x + .28, top - .2, z))
    accendi('street', [x + .28, top - .35, z])
    obstacles.push({ ring: frame(x, z, 0).rect(-.1, .1, -.1, .1), top })
  }
  for (const [x, z] of [[-189, -602.2], [-187.3, -616], [-169.8, -606.3], [-150.5, -603.8]] as P2[]) {
    const top = box('bin', x, z, .32, .95, 14)
    k.add('board', new THREE.CylinderGeometry(.35, .35, .07, 14), new THREE.Matrix4().setPosition(x, top + .03, z))
    obstacles.push({ ring: circle([x, z, .32], 8), top })
  }
  // The north edge stands on a retaining wall with a railing, above the lawn that slopes to the street.
  {
    const path: P2[] = [[-150.2, -761.2], [-168, -758.1], [-185.5, -754.6]], top = 231.75
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P2 = [(a[1] - b[1]) / l * .15, (b[0] - a[0]) / l * .15]
      const ring: P2[] = [[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]]
      k.prism('kerb', ring, (x, z) => ground(x, z) - .4, top)
      for (const h of [.5, .98]) k.quad('rail', [a[0], top + h, a[1]], [b[0], top + h, b[1]], [b[0], top + h + .05, b[1]], [a[0], top + h + .05, a[1]])
      for (let s = 0; s <= l; s += 1.5) { const [x, z] = between(a, b, s / l); k.add('rail', new THREE.BoxGeometry(.04, 1, .04), new THREE.Matrix4().setPosition(x, top + .5, z)) }
      obstacles.push({ ring, top: top + 1 })
    }
  }
  // Railing around the mouth of the ramp.
  const mouth: P2[] = [[-206.8, -631.8], [-203.2, -610], [-200.1, -610.5], [-203.7, -632.3]]
  for (let i = 0; i < 3; i++) {
    const [a, b] = [mouth[i], mouth[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), y = (t: number) => ground(...between(a, b, t))
    for (const h of [.12, 1.02]) k.quad('rail', [a[0], y(0) + h, a[1]], [b[0], y(1) + h, b[1]], [b[0], y(1) + h + .06, b[1]], [a[0], y(0) + h + .06, a[1]])
    for (let s = 0; s <= l; s += .22) { const [x, z] = between(a, b, s / l); k.add('rail', new THREE.BoxGeometry(.025, .95, .025), new THREE.Matrix4().setPosition(x, y(s / l) + .58, z)) }
    const n: P2 = [(a[1] - b[1]) / l * .06, (b[0] - a[0]) / l * .06]
    obstacles.push({ ring: [[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]], top: Math.max(y(0), y(1)) + 1.1 })
  }
}

/** The merry-go-round and the shoe stall stand where the orthophoto of 2024 has them. */
function stalls(k: Kit, ground: Ground, obstacles: Obstacle[], signs: THREE.Group) {
  const ride = frame(-163, -602, -9.9), y = ground(-163, -602), top = y + 3.4
  k.prism('steel', ride.rect(-4.2, 4.2, -3.5, 3.5), y - .3, y + .32)
  for (const u of [-3.7, 3.7]) for (const v of [-3, 3]) k.prism(u * v > 0 ? 'yellow' : 'green', ride.rect(u - .25, u + .25, v - .3, v + .3), y + .3, top - .5)
  const roof = ride.rect(-4.6, 4.6, -3.9, 3.9), tints = ['red', 'yellow', 'green', 'blue', 'white']
  k.cap('steel', roof, top - .5, [], true)
  roof.forEach((a, i) => {
    const b = roof[(i + 1) % 4], n = i % 2 ? 7 : 8
    for (let j = 0; j < n; j++) k.wall(tints[(i * 2 + j) % 5], between(a, b, j / n), between(a, b, (j + 1) / n), top - .55, top, 1)
  })
  k.cap('steel', roof, top)
  k.add('red', new THREE.ConeGeometry(3.1, .9, 12, 1, true), new THREE.Matrix4().setPosition(-163, top + .45, -602))
  k.add('yellow', new THREE.CylinderGeometry(.7, .7, 2.6, 10), new THREE.Matrix4().setPosition(-163, y + 1.6, -602))
  for (let j = 0; j < 8; j++) {
    const a = j * Math.PI / 4
    k.add(tints[j % 4], new THREE.SphereGeometry(.55, 8, 5), new THREE.Matrix4().makeScale(1, .85, .7).setPosition(-163 + 2.2 * Math.cos(a), y + .85, -602 + 2.2 * Math.sin(a)))
  }
  obstacles.push({ ring: roof, top: top + .9 })

  const stall = (ring: P2[], height: number, cloth: string[], base: string) => {
    const level = Math.min(...ring.map(p => ground(...p))), eave = level + height, over = offset(ring, .45)
    k.prism(base, ring, level - .3, level + .75)
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % 4], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.05)), s = 1, [c, d] = [over[i], over[(i + 1) % 4]]
      for (let j = 0; j < n; j++) {
        k.wall(j % 2 ? cloth[0] : cloth[1], between(a, b, j / n), between(a, b, (j + 1) / n), level + .75, eave, s)
        k.wall(j % 4 < 2 ? cloth[2] : cloth[3], between(c, d, j / n), between(c, d, (j + 1) / n), eave - .32, eave + .08, s)
      }
    })
    k.cap('white', over, eave + .08)
    obstacles.push({ ring, top: eave + .1 })
  }
  // Moved by ten metres since the orthophoto: placed from photos 19 and 20.
  const sweets = frame(-175.6, -606, -21.8), shoes = frame(-201.7, -677.2, -10.5)
  stall(sweets.rect(-3.25, 3.25, -1.25, 1.25), 2.9, ['red', 'curtain', 'yellow', 'red'], 'blue')
  stall(shoes.rect(-9.9, 9.9, -2.2, 2.2), 3.3, ['cream', 'cream', 'brown', 'brown'], 'frame')
  const [x, z] = shoes.p2(-10.4, 0)
  poster(signs, [x, z], [.18, .98], ground(x, z) + 3.15, 3.6, .5, 'shoes', '#4b3a36', (g, w, h) => { g.fillStyle = '#f2ece0'; g.font = `bold ${Math.floor(h * .7)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SHOES & SHOES', w / 2, h / 2, w * .94) })
}

export default {
  name: 'piazza-mancini',
  replace: ['e12680e88d544d2b-0', '77b7f1c437914f7f-0', 'a7ed2c3f0ee9468f-0'],
  build: (ground, _, mobile) => {
    const k = new Kit(), near = new Kit(), obstacles: Obstacle[] = [], signs = new THREE.Group(), object = new THREE.Group()
    centre(k, ground, signs, mobile)
    canopies(k, ground, obstacles)
    furniture(near, ground, obstacles)
    stalls(near, ground, obstacles, signs)
    const smooth = (c: number) => paint(c, 'smooth'), materials = {
      panel: smooth(0x1c1c20), board: smooth(0x232428), glass: new THREE.MeshPhongMaterial({ color: 0x343a3e, specular: 0x667078, shininess: 60 }), cream: smooth(0xd6d1c5), frame: smooth(0x8b908e), board2: smooth(0xb3ab9b),
      brick: weather(new THREE.MeshLambertMaterial({ color: 0xa69279 }), 'brick'), sky: smooth(0x8d989f), plaster: paint(0xcdc2a0), terrace: paint(0xb8a68c), roof: paint(0xa89f95), white: smooth(0xe3e1da), solar: smooth(0x2a3442),
      kerb: paint(0xb4b3ae, 'stone'), bark: paint(0x5d4d3c), frond: smooth(0x2f4a2a), canopy: smooth(0x2c6650), sheet: smooth(0xa9cdbd), trunk: smooth(0x5c8d79), post: smooth(0xb9bcbb), bin: paint(0xa98a76), rail: smooth(0x8d9497), steel: smooth(0x77797a),
      red: smooth(0x8f4248), ferro: smooth(0x56625b), yellow: smooth(0xcdb245), green: smooth(0x3f8f63), blue: smooth(0x4f93b5), brown: smooth(0x5b4741), curtain: smooth(0xb5aa9c),
    }
    const details = near.build(materials)
    nearby(details, mobile ? 180 : 500)
    nearby(signs, mobile ? 180 : 500)
    object.add(k.build(materials), details, signs, square(ground))
    obstacles.push({ ring: [...shops, [-144.5, -736.5], [-158.4, -723.8]], top: TERRACE + .35 }, { ring: upper, top: BRICK }, { ring: PLANT, top: PLANT_TOP }, { ring: circle(ROTUNDA, 12), top: TERRACE - .3 })
    return { object, obstacles }
  },
} satisfies Place
