import * as THREE from 'three'
import type { Ground, Obstacle } from '../geo.ts'
import { random } from '../geo.ts'
import type { Place } from '../places.ts'
import { Kit, frame, paint, type P2, type P3 } from '../places/kit.ts'
import { freeAfterUpload } from '../telefono.ts'

/**
 * Palazzo dei Bruzi, the town hall (1950-56, Giuliani, Granata, Mari, Molezzi).
 * Plan from EUBUCCO: a west wing 86 m long that comes 34 m forward, and a main body with the portico front facing the square.
 * Frame f: u points out of the north front (azimuth 341°), v runs along it to the east, origin at the west end of the front.
 */
const ring: P2[] = [[-247.3, -436.0], [-233.6, -401.9], [-227.6, -403.9], [-228.8, -407.1], [-201.0, -416.7], [-185.2, -370.8], [-219.7, -359.1], [-218.3, -355.4], [-237.2, -349.1], [-265.1, -430.7]]
const court: P2[] = [[-228.1, -386.4], [-222.8, -371.4], [-201.4, -378.5], [-203.6, -384.5], [-199.2, -386.0], [-201.7, -393.4], [-205.7, -392.0], [-207.6, -397.0], [-219.0, -393.1], [-217.8, -389.8]]
const shaft: P2[] = [[-254.2, -416.4], [-251.0, -407.4], [-247.9, -408.7], [-251.0, -417.7]]
const AZ = Math.atan2(ring[4][1] - ring[3][1], ring[4][0] - ring[3][0]) / Math.PI * 180 + 360
const f = frame(ring[3][0], ring[3][1], AZ)
const FRONT = 29.4, H = 20.4, PORTICO = 5.2
/** Lower roofs inside the prism, roof levels of the LiDAR of 2009-2014. */
const lows: { ring: P2[], roof: number }[] = [
  { roof: 242.5, ring: [[-255.5, -415.9], [-254, -419.2], [-255, -420.5], [-259, -420.5], [-260.5, -419], [-254.9, -402.8], [-251.8, -403.6], [-249.9, -406.1], [-250.2, -406.7], [-251.7, -407], [-253.9, -413.1]] },
  { roof: 238.8, ring: [[-233.5, -376], [-233.5, -365.9], [-232.1, -364.6], [-227.8, -365.5], [-222.7, -369.6], [-222.6, -370.4], [-223.5, -371.1], [-226.6, -379.6], [-229.5, -385.9], [-230.5, -393.2], [-232.8, -395.5], [-236, -395.5], [-238.9, -390.5], [-236.5, -385.1], [-235.5, -378.9]] },
]

/** Rhomboid slabs of pale travertine, 1.2 m across: four to the 4.8 m that Kit maps onto one texture. */
let slabs: THREE.CanvasTexture | null | undefined
function diamonds() {
  if (slabs !== undefined) return slabs
  if (typeof document === 'undefined') return slabs = null
  const rand = random(5241), n = 4, d = 120, size = n * d
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  g.fillStyle = '#f4f2ee'
  g.fillRect(0, 0, size, size)
  for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) {
    const x = i * d + d / 2 * (j & 1 ? 1 : 0), y = j * d / 2
    const l = 226 + Math.floor(rand() * 26)
    g.fillStyle = `rgb(${l},${l - 2},${l - 6})`
    g.beginPath(); g.moveTo(x, y - d / 2); g.lineTo(x + d / 2, y); g.lineTo(x, y + d / 2); g.lineTo(x - d / 2, y); g.closePath(); g.fill()
  }
  g.strokeStyle = '#8c8982'
  g.lineWidth = 2.2
  g.beginPath()
  for (let m = 0; m <= 2 * n; m++) { const c = d * (m + .5); g.moveTo(c, 0); g.lineTo(c - size, size) }
  for (let m = -n; m < n; m++) { const c = d * (m + .5); g.moveTo(c, 0); g.lineTo(c + size, size) }
  g.stroke()
  g.fillStyle = '#5e5c57'
  for (let i = 0; i <= 2 * n; i++) for (let j = 0; j <= 2 * n; j++) if ((i + j) & 1) g.fillRect(i * d / 2 - 2, j * d / 2 - 2, 4, 4)
  const map = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return slabs = map
}

const area = (r: P2[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2

function build(ground: Ground, _: unknown, mobile = false) {
  const k = new Kit(), obstacles: Obstacle[] = []
  const level = ground(...f.p2(2, 24)), roof = level + H
  const base = (x: number, z: number) => ground(x, z) - 1
  const sign = Math.sign(area(ring))
  const Y = (h: number) => level + h

  // A flat rectangle on a wall: s0, s1 along the edge from a to b (metres from a), heights above the street.
  const wall = (a: P2, b: P2, s0: number, s1: number) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = (s: number): P2 => [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]
    const out: P2 = [(b[1] - a[1]) * sign, (a[0] - b[0]) * sign]
    return { out, from: t(s0), to: t(s1), L, t }
  }
  const quad = (m: string, a: P2, b: P2, s0: number, s1: number, h0: number, h1: number, lift = .05) => {
    const w = wall(a, b, s0, s1)
    k.panel(m, w.from, w.to, Y(h0), Y(h1), w.out, lift)
  }

  // Windows of the plain fronts: pale slabs, narrow dark openings in a regular grid.
  const grid = (a: P2, b: P2, rows: number[], width: number, height: number, pitch: number, from = 1.6, to = 0) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor((L - from - to) / pitch)
    const start = from + (L - from - to - n * pitch) / 2 + pitch / 2
    for (let i = 0; i < n; i++) for (const y of rows) {
      const s = start + i * pitch, mid = wall(a, b, s, s).from
      if (ground(...mid) > Y(y) - .2) continue
      quad('frame', a, b, s - width / 2 - .12, s + width / 2 + .12, y - .12, y + height + .12, .04)
      quad('glass', a, b, s - width / 2, s + width / 2, y, y + height, .08)
    }
  }

  // Prism: pale slabs on every front except the north one, which is built below.
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (i === 3) return
    const w = wall(a, b, 0, 0)
    k.face(i === 4 || i === 0 || i === 9 ? 'slabs' : 'plaster', [w.out[0], 0, w.out[1]], [a[0], base(...a), a[1]], [b[0], base(...b), b[1]], [b[0], roof, b[1]], [a[0], roof, a[1]])
  })
  court.forEach((a, i) => {
    const b = court[(i + 1) % court.length], w = wall(a, b, 0, 0)
    k.face('plaster', [-w.out[0], 0, -w.out[1]], [a[0], base(...a), a[1]], [b[0], base(...b), b[1]], [b[0], roof, b[1]], [a[0], roof, a[1]])
  })
  shaft.forEach((a, i) => {
    const b = shaft[(i + 1) % shaft.length], w = wall(a, b, 0, 0)
    k.face('plaster', [-w.out[0], 0, -w.out[1]], [a[0], base(...a), a[1]], [b[0], base(...b), b[1]], [b[0], roof, b[1]], [a[0], roof, a[1]])
  })

  // North front: portico of black lava piers, two storeys of tall windows, the upper ones between deep piers, a plain attic.
  const at = (v: number, u = 0) => f.p3(u, 0, v)
  const column = (v0: number, v1: number, u0: number, u1: number, h0: number, h1: number, m: string) => {
    const r = [f.p2(u0, v0), f.p2(u0, v1), f.p2(u1, v1), f.p2(u1, v0)]
    k.walls(m, r, Y(h0), Y(h1)); k.cap(m, r, Y(h1)); if (h0 > 1) k.cap(m, r, Y(h0), [], true)
  }
  const front = (m: string, v0: number, v1: number, h0: number, h1: number, u = 0) => {
    const a = f.p2(u, v0), b = f.p2(u, v1)
    k.face(m, [f.p3(1, 0, 0)[0] - f.p3(0, 0, 0)[0], 0, f.p3(1, 0, 0)[2] - f.p3(0, 0, 0)[2]], [a[0], Y(h0), a[1]], [b[0], Y(h0), b[1]], [b[0], Y(h1), b[1]], [a[0], Y(h1), a[1]])
  }
  const piers = [0, 11, 14.7, 18.4, FRONT]
  // portico: back wall, piers, ceiling
  front('lava', 0, FRONT, 0, PORTICO, -3.2)
  for (let i = 0; i < piers.length; i++) {
    const v = piers[i], w = i === 0 || i === piers.length - 1 ? .9 : .8
    const v0 = i === 0 ? 0 : i === piers.length - 1 ? v - w : v - w / 2, v1 = i === 0 ? w : i === piers.length - 1 ? v : v + w / 2
    column(v0, v1, -3.2, 0, 0, PORTICO, 'lava')
  }
  for (let i = 0; i < piers.length - 1; i++) {
    const v0 = piers[i] + (i === 0 ? .9 : .4), v1 = piers[i + 1] - (i === piers.length - 2 ? .9 : .4)
    const doors = Math.max(1, Math.round((v1 - v0) / 2.8)), step = (v1 - v0) / doors
    for (let j = 0; j < doors; j++) {
      const a = v0 + step * j + .35, b = v0 + step * (j + 1) - .35
      front('glass', a, b, .1, 3.9, -3.15)
      for (let q = 1; q < 4; q++) front('metal', a + (b - a) * q / 4 - .03, a + (b - a) * q / 4 + .03, .1, 3.9, -3.1)
    }
  }
  k.face('stone', [0, -1, 0], at(0, -3.2).map((v, i) => i === 1 ? Y(PORTICO) : v) as P3, at(FRONT, -3.2).map((v, i) => i === 1 ? Y(PORTICO) : v) as P3, at(FRONT, 0).map((v, i) => i === 1 ? Y(PORTICO) : v) as P3, at(0, 0).map((v, i) => i === 1 ? Y(PORTICO) : v) as P3)

  // pale slabs above the portico; the upper band of windows sits in a recess
  const bands: [number, number][] = [[PORTICO + .6, PORTICO + 5.0], [12.9, 17.4]]
  const axes = 8, v0 = 4.4, step = (FRONT - 2 * v0) / axes
  front('slabs', 0, FRONT, PORTICO, bands[1][0])
  front('slabs', 0, v0, bands[1][0], bands[1][1]); front('slabs', FRONT - v0, FRONT, bands[1][0], bands[1][1])
  front('slabs', 0, FRONT, bands[1][1], H)
  for (const [v, sgn] of [[v0, 1], [FRONT - v0, -1]]) {
    const a = f.p3(0, Y(bands[1][0]), v), b = f.p3(-.9, Y(bands[1][0]), v), c = f.p3(-.9, Y(bands[1][1]), v), d = f.p3(0, Y(bands[1][1]), v)
    k.face('plaster', [sgn * (f.p3(0, 0, 1)[0] - f.p3(0, 0, 0)[0]), 0, sgn * (f.p3(0, 0, 1)[2] - f.p3(0, 0, 0)[2])], a, b, c, d)
  }
  k.face('stone', [0, 1, 0], f.p3(0, Y(bands[1][0]), v0), f.p3(-.9, Y(bands[1][0]), v0), f.p3(-.9, Y(bands[1][0]), FRONT - v0), f.p3(0, Y(bands[1][0]), FRONT - v0))
  for (let i = 0; i < axes; i++) {
    const c = v0 + step * (i + .5), w = 1.35
    // first order: dark frames with white bars, a dark sill panel
    column(c - w / 2 - .2, c + w / 2 + .2, -.02, .05, bands[0][0] - .2, bands[0][1] + .2, 'frame')
    front('glass', c - w / 2, c + w / 2, bands[0][0], bands[0][1], .08)
    for (const h of [1, 1.9, 2.7, 3.4]) front('white', c - w / 2, c + w / 2, bands[0][0] + h, bands[0][0] + h + .05, .1)
    front('white', c - .03, c + .03, bands[0][0], bands[0][1], .1)
    column(c - w / 2 - .25, c + w / 2 + .25, 0, .35, bands[0][0] - .5, bands[0][0] + .1, 'lava')
  }
  // second order: a recess 0.9 m deep with pale soffit and black piers
  front('plaster', v0, FRONT - v0, bands[1][0], bands[1][1], -.9)
  for (let i = 0; i <= axes; i++) {
    const v = v0 + step * i
    column(v - .32, v + .32, -.9, 0, bands[1][0], bands[1][1], 'lava')
  }
  for (let i = 0; i < axes; i++) {
    const c = v0 + step * (i + .5), w = 1.35
    front('glass', c - w / 2, c + w / 2, bands[1][0] + .55, bands[1][1] - .5, -.84)
    front('white', c - .03, c + .03, bands[1][0] + .55, bands[1][1] - .5, -.8)
    for (const h of [1.4, 2.2, 3.0]) front('white', c - w / 2, c + w / 2, bands[1][0] + h, bands[1][0] + h + .05, -.8)
    column(c - w / 2 - .1, c + w / 2 + .1, -.1, .3, bands[1][0], bands[1][0] + .5, 'lava')
  }
  k.face('stone', [0, -1, 0], f.p3(-.9, Y(bands[1][1]), v0), f.p3(-.9, Y(bands[1][1]), FRONT - v0), f.p3(.02, Y(bands[1][1]), FRONT - v0), f.p3(.02, Y(bands[1][1]), v0))
  // attic: four small dark squares, the heavy cornice
  for (let i = 0; i < 12; i++) { const c = v0 + 1.4 + i * (FRONT - 2 * v0 - 2.8) / 11; front('frame', c - .2, c + .2, 18.55, 18.95, .05) }
  const cornice = [f.p2(.5, -.4), f.p2(.5, FRONT + .4), f.p2(-3.4, FRONT + .4), f.p2(-3.4, -.4)]
  k.walls('stone', cornice, Y(H - .85), Y(H + .15)); k.cap('stone', cornice, Y(H + .15))
  k.cap('stone', cornice, Y(H - .85), [], true)

  // return of the slabs on the east and the stair window
  
  // plain fronts: ground floor and four storeys of windows
  const rows = [1.2, 5.2, 8.6, 12.1, 15.6]
  const plain: [number, number, number, number][] = [[4, 5, 2.4, 1], [5, 6, 2.2, 0], [6, 7, 1.5, 0], [7, 8, 1.5, 0], [8, 9, 3, 3], [9, 0, 1.6, 1.6], [0, 1, 1.6, 1.6], [1, 2, 0, 0]]
  for (const [i, j, from, to] of plain) {
    const a = ring[i], b = ring[j]
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 5) continue
    grid(a, b, rows, .95, 2.4, 2.9, from, to)
  }
  grid(court[0], court[1], [1.2, 6, 9, 12.5, 16], .95, 2.2, 3.4, 1.5, 1.5)

  // cornice and parapet around the roofs
  for (const [r, hole] of [[ring, false], [court, true]] as [P2[], boolean][]) {
    if (hole) continue
    k.band('stone', r, roof - .9, roof + .1, .3)
  }
  k.cap('roofgrey', ring, roof, [court, shaft, ...lows.map(l => l.ring)])
  for (const low of lows) {
    k.cap('roofgrey', low.ring, low.roof)
    k.walls('plaster', low.ring, low.roof, roof, true)
  }
  // the wing's red tiled roof inside its terrace, stair heads, plant rooms, a white box on the main roof
  const tiled = frame(...f.p2(19, -17), AZ)
  k.roof('tiles', 'plaster', tiled, [1.5, 13, -7.5, 7.5], roof + .1, roof + 2.6, { hip0: 5, hip1: 5, over: .2 })
  const box = (u0: number, u1: number, v0: number, v1: number, h: number, m: string) => {
    const r = [f.p2(u0, v0), f.p2(u0, v1), f.p2(u1, v1), f.p2(u1, v0)]
    k.walls(m, r, roof, roof + h); k.cap(m, r, roof + h)
  }
  box(-20, -8, -3, 9, 3.4, 'white')
  box(-30, -26, 22, 27, 2.6, 'white')
  box(-5, -1, 13, 17, 2.4, 'plaster')
  if (!mobile) {
    const pole = (v: number, h: number) => { const p = f.p2(-.3, v); k.walls('metal', [[p[0] - .03, p[1] - .03], [p[0] + .03, p[1] - .03], [p[0] + .03, p[1] + .03], [p[0] - .03, p[1] + .03]], roof + .1, roof + h) }
    for (let v = .9; v < FRONT; v += .9) pole(v, v > 25 && v < 26.9 ? 5.2 : 3.4)
    for (let i = 0; i < 6; i++) box(-26 + i * 3.2, -24.4 + i * 3.2, 4, 7, .9, 'metal')
  }
  // collisions
  obstacles.push({ ring, holes: [court, shaft, ...lows.map(l => l.ring)], top: roof + 1 })
  for (const low of lows) obstacles.push({ ring: low.ring, top: low.roof + 1 })
  for (const [u0, u1, v0b, v1b, h] of [[-20, -8, -3, 9, 3.4]] as number[][])
    obstacles.push({ ring: [f.p2(u0, v0b), f.p2(u0, v1b), f.p2(u1, v1b), f.p2(u1, v0b)], top: roof + h })
    const object = k.build({
    plaster: paint(0xcfc6b2), stone: paint(0xc7c3b8, 'smooth'), lava: paint(0x2c2e32, 'smooth'), glass: paint(0x46535f, 'smooth'),
    frame: paint(0x2f3135, 'smooth'), white: paint(0xe6e3da, 'smooth'), metal: paint(0x8f959b, 'smooth'), roofgrey: paint(0x9a9892, 'smooth'),
    tiles: paint(0xcfa68a, 'roof'),
    slabs: Object.assign(paint(0xc9c8c2, 'smooth'), { map: diamonds() }),
  })
  return { object, obstacles }
}

export default { name: 'palazzo-dei-bruzi', replace: ['47a3687fe92647d1-1'], build } satisfies Place
