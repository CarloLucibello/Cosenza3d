import * as THREE from 'three'
import type { Ground, Obstacle, Point } from '../geo.ts'
import { random } from '../geo.ts'
import type { Place } from '../places.ts'
import { Kit, frame, offset, paint, type P2, type P3 } from '../places/kit.ts'
import { oval, pavement, ribbon, type Slab } from './paving.ts'

/**
 * Piazza dei Bruzi with the helmet fountain, Piazza Carratelli (the last stretch of the Corso) and the XX Settembre garden in front of the Carmine.
 * Outlines are read from the aerial view of October 2025 and the photos of April 2022 and 2024.
 */

// Paved area: the Corso from Viale Trieste to the square (setts), and the square itself (slabs).
const corso: Point[] = [[-287.9, -541.4], [-264.9, -549.6], [-251.2, -517.3], [-250.5, -505], [-247.5, -490], [-246.5, -478], [-249, -468], [-252, -462], [-254.4, -455.4],
  [-264.4, -481], [-272.8, -502.4], [-277.7, -515], [-282.7, -527.8]]
const square: Point[] = [[-268, -437.8], [-176, -465.9], [-176.5, -449.6], [-196, -442.9],
  [-183.4, -406.6], [-181, -407.4], [-173.7, -387.8], [-191.8, -390.3], [-201, -416.7], [-228.8, -407.1], [-227.6, -403.9], [-233.6, -401.9], [-247.3, -436], [-265.1, -430.7]]
// Lawn of the garden: west kerb along the Corso, the convent on the north, the street on the east, the lane on the south.
const garden: Point[] = [[-249, -468], [-246.5, -478], [-247.5, -490], [-250.5, -505], [-251.2, -517.3], [-241.8, -521.2], [-224.8, -481.2], [-194, -491.4], [-184, -494.6],
  [-177.7, -496.7], [-176, -482], [-176, -470], [-198, -470], [-232, -466]]
const east = (p: Point, d: number): Point => [p[0] + .932 * d, p[1] - .363 * d]
const ahead = (p: Point, d: number): Point => [p[0] - .363 * d, p[1] - .932 * d]

function paving(ground: Ground) {
  const slabs: Slab[] = [
    { ring: corso, color: '#8f8982', kind: 'setts' },
    { ring: square, color: '#a49f97', kind: 'plain' },
    { ring: [[-270,-445.1],[-271.8,-449],[-254.4,-455.4],[-252,-462],[-249,-468],[-232,-466],[-198,-467.1]],
      color: '#878079', kind: 'setts' },
  ]
  // pale travertine bands of the Corso: two along the fronts, crossing bands, and discs on the axis
  const start: Point = [-254.4, -455.4], head: Point = [-287.9, -541.4]
  const side = (d: number): Point[] => [0, 1].map(t => east([start[0] + (head[0] - start[0]) * t, start[1] + (head[1] - start[1]) * t], d))
  slabs.push({ ring: ribbon(side(3.4), .9), color: '#d2cab8', kind: 'slabs', lift: .045 })
  slabs.push({ ring: ribbon([[-250.5, -462], [-249, -480], [-252, -505], [-258, -520], [-265, -545]], .9), color: '#d2cab8', kind: 'slabs', lift: .045 })
  for (const z of [-474, -492, -510, -528]) {
    const w = (z + 455) / -86
    const a = east([start[0] + (head[0] - start[0]) * w, start[1] + (head[1] - start[1]) * w], 3.4)
    slabs.push({ ring: ribbon([a, [a[0] + 18, a[1] + 4]], .8), color: '#d2cab8', kind: 'slabs', lift: .045 })
  }
  for (let t = 12; t < 84; t += 12) slabs.push({ ring: oval(east(ahead(start, t), 11), 1.15, 1.15, 0, 20), color: '#e0d9c8', kind: 'slabs', lift: .05 })
  // Path from the lane to the door of the church, and a kerb round the lawn.
  slabs.push({ ring: ribbon([[-182.4, -470], [-185.6, -483], [-188.8, -492]], 3.2), color: '#857d75', kind: 'setts', lift: .05 })
  slabs.push({ ring: ribbon([[-249, -468], [-246.5, -478], [-247.5, -490], [-250.5, -505]], .3), color: '#bbb7ae', kind: 'plain', lift: .06 })
  slabs.push({ ring: ribbon([[-249, -468], [-232, -466], [-198, -470], [-176, -470]], .3), color: '#bbb7ae', kind: 'plain', lift: .06 })
  return pavement(slabs, ground)
}

type Make = (k: Kit, ground: Ground, obstacles: Obstacle[]) => void

/** Elmo dei Bruzi (Mimmo Paladino) in its basin, in front of the portico of the town hall. */
const fountain: Make = (k, ground, obstacles) => {
  const f = frame(-203, -441, 341)
  const top = Math.max(...[-3, 13].flatMap(u => [-2.4, 2.4].map(v => ground(...f.p2(u, v))))) + .05
  const rim = top + .42, rect = (u0: number, u1: number, v0: number, v1: number) => f.rect(u0, u1, v0, v1)
  const outer = rect(-3, 13, -2.5, 2.5), inner = rect(-2.6, 12.6, -2.1, 2.1)
  const below = (x: number, z: number) => ground(x, z) - .4
  k.walls('lava', outer, below, rim)
  k.walls('stone', inner, top + .02, rim, true)
  k.cap('stone', outer, rim, [inner])
  k.cap('stone', inner, top + .03)
  k.cap('water', inner, top + .3)
  const plinth = rect(-1.1, 1.1, -1.1, 1.1)
  k.walls('stone', plinth, top, top + .5); k.cap('stone', plinth, top + .5)
  // helmet: a bell-shaped dome with a flared rim and a seam near the top
  const profile = [[1.62, 0], [1.54, .1], [1.47, .4], [1.4, .85], [1.28, 1.3], [1.05, 1.75], [.72, 2.05], [.36, 2.24], [0, 2.3]].map(([r, y]) => new THREE.Vector2(r, y))
  k.add('bronze', new THREE.LatheGeometry(profile, 36), new THREE.Matrix4().makeTranslation(...f.p3(0, top + .5, 0)))
  obstacles.push({ ring: outer, top: rim + .05 }, { ring: oval(f.p2(0, 0), 1.6, 1.6, 0, 12), top: top + 2.9 })
}

/** Details the facade generator cannot draw on the front of the Carmine: arched niches, the round window and the bell gable with its two bells. */
const chapel: Make = (k, ground) => {
  const ring: P2[] = [[-184.01, -494.63], [-193.99, -491.36], [-201.47, -514.16], [-191.49, -517.43]]
  const level = ring.reduce((sum, p) => sum + ground(...p), 0) / ring.length
  const f = frame(-189, -493, 162), Y = (h: number) => level + h
  for (const v of [-3.4, 3.4]) k.panel('lava', f.p2(0, v + .65), f.p2(0, v - .65), Y(5.4), Y(8.6), [f.p2(1, 0)[0] - f.p2(0, 0)[0], f.p2(1, 0)[1] - f.p2(0, 0)[1]], .12, .65)
  const round = Array.from({ length: 16 }, (_, i): P3 => f.p3(.12, Y(7.9 + Math.sin(i * Math.PI / 8) * 1.05), Math.cos(i * Math.PI / 8) * 1.05))
  k.face('lava', [f.p3(1, 0, 0)[0] - f.p3(0, 0, 0)[0], 0, f.p3(1, 0, 0)[2] - f.p3(0, 0, 0)[2]], ...round)
  const gable = f.rect(-.55, .3, -1.7, 1.7)
  k.walls('stone', gable, Y(9.8), Y(13.9)); k.cap('stone', gable, Y(13.9))
  const top = [f.p2(-.7, -2), f.p2(-.7, 2), f.p2(.45, 2), f.p2(.45, -2)]
  k.walls('stone', top, Y(13.9), Y(14.3)); k.cap('stone', top, Y(14.3))
  for (const v of [-.62, .62]) {
    k.panel('lava', f.p2(.3, v + .38), f.p2(.3, v - .38), Y(11.9), Y(13.4), [f.p2(1, 0)[0] - f.p2(0, 0)[0], f.p2(1, 0)[1] - f.p2(0, 0)[1]], .06, .38)
    const c = f.p3(.1, Y(12.4), v)
    k.add('bronze', new THREE.SphereGeometry(.28, 6, 4), new THREE.Matrix4().makeTranslation(...c))
  }
}

function palm(k: Kit, x: number, z: number, ground: Ground, height: number, fronds: number, seed: number, fan = false) {
  const rand = random(seed), y = ground(x, z)
  const lean = (rand() - .5) * .8, r0 = fan ? .16 : .32
  k.add('trunk', new THREE.CylinderGeometry(r0 * .72, r0, height, 7, 1, true).translate(0, height / 2, 0).rotateZ(lean * .04),
    new THREE.Matrix4().makeTranslation(x, y - .1, z))
  const cx = x - Math.sin(lean * .04) * height, cy = y + height
  const L = fan ? 1.5 : 3.1, w = fan ? .5 : .55
  for (let i = 0; i < fronds; i++) {
    const a = i / fronds * Math.PI * 2 + rand() * .3, c = Math.cos(a), s = Math.sin(a), tilt = (fan ? .35 : .55) + rand() * .25
    const base: P3 = [cx, cy, z], p = (d: number, drop: number, side: number): P3 => [cx + c * d - s * side, cy + (fan ? 0.3 * d : 0.9 * d * (1 - d / L * .4)) - drop, z + s * d + c * side]
    const mid = L * .5, tip = L
    k.tri('fronds', base, p(mid, mid * tilt * .5, -w), p(tip, tip * tilt, 0))
    k.tri('fronds', base, p(tip, tip * tilt, 0), p(mid, mid * tilt * .5, w))
  }
}

function cedar(k: Kit, x: number, z: number, ground: Ground, height: number, radius: number) {
  const y = ground(x, z), rand = random(77)
  k.add('trunk', new THREE.CylinderGeometry(.35, .8, height * .55, 7).translate(0, height * .27, 0), new THREE.Matrix4().makeTranslation(x, y - .2, z))
  for (let i = 0; i < 9; i++) {
    const t = i / 9, r = radius * (1 - t * .85) * (.9 + rand() * .2), h = height * .16
    const m = new THREE.Matrix4().makeRotationY(rand() * 6.28).setPosition(x + (rand() - .5) * .8, y + height * (.2 + t * .8) - h * .7, z + (rand() - .5) * .8)
    k.add('cedar', new THREE.ConeGeometry(r, h, 11, 1, true).translate(0, h / 2, 0), m)
  }
}

function bench(k: Kit, x: number, z: number, azimuth: number, ground: Ground) {
  const f = frame(x, z, azimuth), y = ground(x, z)
  const box = (u0: number, u1: number, v0: number, v1: number, h0: number, h1: number) => {
    const r = f.rect(u0, u1, v0, v1); k.walls('cedar', r, y + h0, y + h1); k.cap('cedar', r, y + h1)
  }
  box(-.25, .25, -.8, .8, .42, .47); box(-.3, -.22, -.8, .8, .47, .9)
  for (const v of [-.7, .7]) box(-.25, .25, v - .03, v + .03, 0, .42)
}

function build(ground: Ground, _: unknown, mobile = false) {
  const k = new Kit(), obstacles: Obstacle[] = []
  fountain(k, ground, obstacles)
  chapel(k, ground, obstacles)
  const street=frame(-239.3,-450.7,73)
  for (let u=-25;u<60;u+=1.75) {
    if (Math.abs(u)<4) continue
    const p=street.p2(u,4.35), y=ground(...p), ring=oval(p,.075,.075,0,6)
    k.prism('bronze',ring,y-.12,y+.91,'stone')
    obstacles.push({ring,top:y+.91})
  }
  for (let u=-15;u<50;u+=4.5) {
    const ring=street.rect(u-.37,u+.37,8.65,9.35), y=ground(...street.p2(u,9))
    k.prism('stone',ring,y-.16,y+.48)
    obstacles.push({ring,top:y+.48})
  }
  // church forecourt: cedar east of the door, tall palm to the west, fan palms in front, a holm oak and palms at the Corso edge of the lawn
  cedar(k, -182.8, -489.2, ground, 14, 4.8)
  palm(k, -198.5, -486.5, ground, 16, 22, 11)
  palm(k, -182.4, -485.8, ground, 1.6, 14, 12, true)
  palm(k, -195.6, -482.4, ground, 1.3, 12, 13, true)
  palm(k, -236.5, -487, ground, 15, 22, 14)
  palm(k, -233.6, -481.5, ground, 13, 20, 15)
  if (!mobile) {
    for (const [x, z, a] of [[-186, -478, 73], [-178.6, -479.6, 253], [-190.4, -475.5, 73], [-181.4, -476, 253]] as [number, number, number][]) bench(k, x, z, a, ground)
  }
  const object = k.build({
    lava: paint(0x2c2e32, 'smooth'), stone: paint(0xd9d1bd, 'smooth'),
    water: Object.assign(paint(0x6f8b90, 'smooth'), { transparent: true, opacity: .72 }),
    bronze: paint(0x56635d, 'smooth'), trunk: paint(0x7a7064, 'smooth'),
    fronds: Object.assign(paint(0x4f6e36, 'smooth'), { side: THREE.DoubleSide }), cedar: Object.assign(paint(0x38564a, 'smooth'), { side: THREE.DoubleSide }),
  })
  const group = new THREE.Group()
  group.add(paving(ground), object)
  return { object: group, obstacles }
}

export default { name: 'piazza-dei-bruzi', replace: [], build } satisfies Place
