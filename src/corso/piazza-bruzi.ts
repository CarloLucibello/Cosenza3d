import * as THREE from 'three'
import type { Ground, Obstacle, Point } from '../geo.ts'
import { random } from '../geo.ts'
import type { Place } from '../places.ts'
import { Kit, frame, offset, paint, type P2, type P3 } from '../places/kit.ts'
import { elmo } from './elmo.ts'
import { oval, pavement, ribbon, type Slab } from './paving.ts'

/**
 * Piazza dei Bruzi with the helmet fountain, Piazza Carratelli (the last stretch of the Corso) and the XX Settembre garden in front of the Carmine.
 * Outlines are read from the aerial view of October 2025 and the photos of April 2022 and 2024.
 */

// Paved area: the Corso from Viale Trieste to the square (setts), and the square itself (slabs).
const corso: Point[] = [[-287.9, -541.4], [-264.9, -549.6], [-251.2, -517.3], [-250.5, -505], [-247.5, -490], [-246.5, -478], [-249, -468], [-252, -462], [-254.4, -455.4],
  [-264.4, -481], [-272.8, -502.4], [-277.7, -515], [-282.7, -527.8]]
// The first edge is the front of the town hall: the slabs are laid along it.
const square: Point[] = [[-201, -416.7], [-228.8, -407.1], [-227.6, -403.9], [-233.6, -401.9], [-247.3, -436], [-265.1, -430.7], [-268, -437.8], [-176, -465.9], [-175.3, -445.9], [-190.9, -440.4],
  [-179.7, -407.9], [-181, -407.4], [-173.7, -387.8], [-191.8, -390.3]]
// Lawn of the garden: west kerb along the Corso, the convent on the north, the street on the east, the lane on the south.
const garden: Point[] = [[-249, -468], [-246.5, -478], [-247.5, -490], [-250.5, -505], [-251.2, -517.3], [-241.8, -521.2], [-224.8, -481.2], [-194, -491.4], [-184, -494.6],
  [-177.7, -496.7], [-176, -482], [-176, -470], [-198, -470], [-232, -466]]
const east = (p: Point, d: number): Point => [p[0] + .932 * d, p[1] - .363 * d]
const ahead = (p: Point, d: number): Point => [p[0] - .363 * d, p[1] - .932 * d]

function paving(ground: Ground) {
  const slabs: Slab[] = [
    { ring: corso, color: '#8f8982', kind: 'setts' },
    { ring: square, color: '#a3a097', kind: 'plates' },
    { ring: ribbon([[-219.5, -357.6], [-186, -369.2]], 3.2), color: '#cdc5b3', kind: 'slabs', lift: .05 },
    // Rectangular pavers in irregular courses around the fountain, light grey (C3D-1E7686B6 foto 16).
    { ring: frame(-205.3, -441.65, 160).rect(-3.5, 14.9, -3.5, 6.3), color: '#aba79e', kind: 'slabs', lift: .042 },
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

/** Elmo dei Bruzi in its basin, in front of the portico of the town hall. Position and size come from the photographs of 2007 and 2024. */
function fountain(k: Kit, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  // u runs from the end near the Corso to the south, v from the east side to the west one, where the helmet looks.
  const f = frame(-205.3, -441.65, 160), L = 11.4, W = 2.8, D = .34
  const level = Math.max(...[0, L].flatMap(u => [0, W].map(v => ground(...f.p2(u, v))))), top = level + .58, below = (x: number, z: number) => ground(x, z) - .2
  const outer = f.rect(0, L, 0, W), rim = .42, bed = f.rect(rim, L - rim, rim, W - rim), trench = f.rect(-D, L + D, -D, W + D), kerb = f.rect(-D - .13, L + D + .13, -D - .13, W + D + .13)
  // The rim is black stone and the basin holds dark olive-green water (C3D-1E7686B6 foto 16).
  k.walls('lava', outer, below, top); k.cap('lava', outer, top, [bed])
  k.walls('lava', bed, top - .07, top, true); k.cap('silt', bed, top - .07); k.cap('water', bed, top - .025)
  // Slabs of black granite with a rounded edge, streaked by the lime of the water.
  const face = (a: P2, b: P2, n: number, seed: number) => {
    const rand = random(seed), l = Math.hypot(b[0] - a[0], b[1] - a[1]), t: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], out: P2 = [t[1], -t[0]]
    const p = (s: number, o = 0): P2 => [a[0] + t[0] * s + out[0] * o, a[1] + t[1] * s + out[1] * o]
    for (let i = 0; i < n; i++) {
      const s0 = l * i / n + .012, s1 = l * (i + 1) / n - .012
      k.panel(i % 3 ? 'lava' : 'slate', p(s0), p(s1), level - .1, top - .075, out, .02)
      k.panel('slate', p(s0), p(s1), top - .065, top + .008, out, .035)
      k.face('slate', [0, 1, 0], [p(s0, .035)[0], top + .008, p(s0, .035)[1]], [p(s1, .035)[0], top + .008, p(s1, .035)[1]], [p(s1, -.1)[0], top + .008, p(s1, -.1)[1]], [p(s0, -.1)[0], top + .008, p(s0, -.1)[1]])
      if (!mobile) for (let j = 0; j < 3; j++) { const s = s0 + rand() * (s1 - s0 - .1), w = .015 + rand() * .07; k.panel('lime', p(s), p(s + w), level + .02 + rand() * .2, top - .08, out, .024) }
    }
  }
  const ring = [f.p2(0, 0), f.p2(L, 0), f.p2(L, W), f.p2(0, W)] as P2[]
  face(ring[1], ring[0], 10, 5); face(ring[2], ring[1], 3, 6); face(ring[3], ring[2], 10, 7); face(ring[0], ring[3], 3, 8)
  // A narrow channel around it, behind a low kerb.
  const flat = Math.max(...kerb.map(p => ground(...p))) + .05
  k.cap('lava', trench, flat - .003, [outer]); k.walls('kerb', kerb, below, flat + .085); k.walls('kerb', trench, flat - .01, flat + .085, true); k.cap('kerb', kerb, flat + .085, [trench])
  const lip = top + .1, foot = f.rect(1.2 - .14, 1.2 + .14, 1.4 - .75, 1.4 - .5)
  k.walls('lava', foot, top - .07, lip + .12)
  obstacles.push({ ring: kerb, top: top + .02 }, { ring: oval(f.p2(1.16, 1.47), .94, .94, 0, 14), top: lip + 1.48 })
  return elmo(f, 1.16, lip, 1.47, mobile)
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
  const helmet = fountain(k, ground, obstacles, mobile)
  chapel(k, ground, obstacles)
  const street=frame(-239.3,-450.7,73)
  for (let u=-25;u<60;u+=1.75) {
    if (Math.abs(u)<4) continue
    const p=street.p2(u,4.35), y=ground(...p), ring=oval(p,.06,.06,0,mobile?6:10)
    k.prism('steel',ring,y-.12,y+.91)
    obstacles.push({ring,top:y+.91})
  }
  for (let u=-15;u<50;u+=4.5) {
    const ring=street.rect(u-.37,u+.37,8.65,9.35), y=ground(...street.p2(u,9))
    k.prism('block',ring,y-.16,y+.48)
    obstacles.push({ring,top:y+.48})
  }
  // church forecourt: cedar east of the door, tall palm to the west, fan palms in front, a holm oak and palms at the Corso edge of the lawn
  cedar(k, -182.8, -489.2, ground, 14, 4.8)
  // Two tall narrow cypresses at the top of the lane between the church and the town hall (C3D-102EAAFD foto 5, C3D-1E7686B6 foto 12).
  for (const [x, z] of [[-243, -343.5], [-246.5, -340.5]]) cedar(k, x, z, ground, 12.5, 1.35)
  palm(k, -198.5, -486.5, ground, 16, 22, 11)
  palm(k, -182.4, -485.8, ground, 1.6, 14, 12, true)
  palm(k, -195.6, -482.4, ground, 1.3, 12, 13, true)
  palm(k, -236.5, -487, ground, 15, 22, 14)
  palm(k, -233.6, -481.5, ground, 13, 20, 15)
  // C3D-1E7686B6 foto 16: more tall thin palms on the left, a low fan palm behind the fountain.
  palm(k, -229.5, -476.5, ground, 17, 22, 16)
  palm(k, -240.5, -480, ground, 14, 20, 17)
  palm(k, -203.5, -459, ground, 1.8, 14, 18, true)
  // C3D-1FFE4FA6 foto 4: a dwarf palm about 2.5 m high in the corner bed at the south end of the Corso, to the right of the camera (position +-3 m).
  palm(k, -252.4, -498.6, ground, 1.1, 14, 19, true)
  if (!mobile) {
    for (const [x, z, a] of [[-186, -478, 73], [-178.6, -479.6, 253], [-190.4, -475.5, 73], [-181.4, -476, 253]] as [number, number, number][]) bench(k, x, z, a, ground)
  }
  const object = k.build({
    lava: paint(0x3a3c41, 'smooth'), slate: paint(0x54575d, 'smooth'), lime: paint(0x9a9d9c, 'smooth'), kerb: paint(0xa8a59c, 'smooth'), ledge: paint(0xc6b89e, 'smooth'), silt: paint(0x75664d, 'smooth'),
    stone: paint(0xd9d1bd, 'smooth'), steel: paint(0x9b9d9b, 'smooth'), block: paint(0x85847f, 'smooth'),
    water: paint(0x2f3d30, 'smooth'),
    bronze: paint(0x56635d, 'smooth'), trunk: paint(0x7a7064, 'smooth'),
    fronds: Object.assign(paint(0x4f6e36, 'smooth'), { side: THREE.DoubleSide }), cedar: Object.assign(paint(0x38564a, 'smooth'), { side: THREE.DoubleSide }),
  })
  const group = new THREE.Group()
  group.add(paving(ground), object, helmet)
  return { object: group, obstacles }
}

export default { name: 'piazza-dei-bruzi', replace: [], build } satisfies Place
