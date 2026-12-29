import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import { weather } from '../../materials.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { bar, column, dir, hull, square } from '../nord/chiese.ts'

// Stadio Marco Lorenzon. u runs north along the pitch, v east, heights from the middle of the pitch. Stands, roof and
// floodlights on the LiDAR of 2009, pitches and walls on the aerial view of 2025.
const f = frame(-1783, -4892.9, -1.2)
const along = dir(f, 1, 0), across = dir(f, 0, 1)

/** Main stand, to the west: ends, front wall, foot of the first row, back wall and covered stretch. */
const SOUTH = -51, NORTH = 44, FRONT = -37, FOOT = -38.2, BACK = -46.6, ROOF0 = -28, ROOF1 = 18
/** Stand behind the southern goal: front and back walls, sides. */
const END = -69.2, REAR = -77.9, LEFT = -28.6, RIGHT = 25.7

const render = (color: number) => weather(new THREE.MeshLambertMaterial({ color }), 'render')

const place: Place = {
  name: 'Stadio Marco Lorenzon',
  replace: ['e78b3a7fed0548b6-0', 'a007e1aa199d4a5e-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const base = ground(...f.p2(0, 0))
    const low = (x: number, z: number) => ground(x, z) - 1
    const at = (u: number, v: number, h: number) => f.p3(u, base + h, v)
    const on = (u: number, v: number, h: number): P3 => { const [x, z] = f.p2(u, v); return [x, ground(x, z) + h, z] }
    const out = ([x, z]: P2, s = 1): P3 => [x * s, 0, z * s]
    const up: P3 = [0, 1, 0]
    const box = (m: string, u0: number, u1: number, v0: number, v1: number, h0: number, h1: number, floating = false) => {
      const ring = f.rect(u0, u1, v0, v1)
      kit.walls(m, ring, base + h0, base + h1); kit.cap(m, ring, base + h1)
      if (floating) kit.cap(m, ring, base + h0, [], true)
    }
    /** Wall that goes into the ground, with its collision. */
    const wall = (m: string, u0: number, u1: number, v0: number, v1: number, h: number) => {
      const ring = f.rect(u0, u1, v0, v1)
      kit.prism(m, ring, low, base + h)
      obstacles.push({ ring, top: base + h })
    }
    /** Panel on a face that looks east (s = 1) or west, or on one that looks north or south. */
    const east = (m: string, u0: number, u1: number, v: number, h0: number, h1: number, s = 1, lift = .05) =>
      kit.panel(m, f.p2(u0, v), f.p2(u1, v), base + h0, base + h1, dir(f, 0, s), lift)
    const north = (m: string, u: number, v0: number, v1: number, h0: number, h1: number, s = 1, lift = .05) =>
      kit.panel(m, f.p2(u, v0), f.p2(u, v1), base + h0, base + h1, dir(f, s, 0), lift)

    // Surfaces that follow the ground.
    const sheet = (m: string, u0: number, u1: number, v0: number, v1: number, lift: number) => {
      const n = Math.max(1, Math.ceil((u1 - u0) / 5)), k = Math.max(1, Math.ceil((v1 - v0) / 5))
      const p = (i: number, j: number) => on(u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * j / k, lift)
      for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) kit.face(m, up, p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1))
    }
    const mark = (u0: number, u1: number, v0: number, v1: number) => sheet('line', u0, u1, v0, v1, .22)
    const arc = (u: number, v: number, r: number, from: number, to: number) => {
      const n = Math.ceil((to - from) * r / 1.2)
      const p = (a: number, d: number) => on(u + d * Math.cos(a), v + d * Math.sin(a), .22)
      for (let i = 0; i < n; i++) {
        const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n
        kit.face('line', up, p(a, r - .07), p(b, r - .07), p(b, r + .07), p(a, r + .07))
      }
    }
    const goal = (u: number, v: number, s: number, half: number, height: number) => {
      const y = ground(...f.p2(u, v)), deep = u + s * height * .8
      const p = (a: number, b: number, h: number) => f.p3(a, y + h, b)
      for (const side of [v - half, v + half]) {
        bar(kit, 'line', p(u, side, 0), p(u, side, height), .12)
        bar(kit, 'line', p(u, side, height), p(deep, side, height * .75), .05)
        bar(kit, 'line', p(deep, side, height * .75), p(deep, side, 0), .05)
      }
      bar(kit, 'line', p(u, v - half - .06, height), p(u, v + half + .06, height), .12)
      bar(kit, 'line', p(deep, v - half, height * .75), p(deep, v + half, height * .75), .05)
      if (!mobile) for (let w = v - half + .6; w < v + half; w += .6) {
        bar(kit, 'net', p(u, w, height), p(deep, w, height * .75), .025)
        bar(kit, 'net', p(deep, w, height * .75), p(deep, w, 0), .025)
      }
      obstacles.push({ ring: f.rect(Math.min(u, deep), Math.max(u, deep), v - half, v + half), top: y + height + .06 })
    }

    // Grass mown in lengthwise stripes, and the lines of a 105 by 64 m field.
    const stripes = 13, v0 = -36.9, width = (34.4 - v0) / stripes
    for (let i = 0; i < stripes; i++) sheet(i % 2 ? 'grass' : 'mown', -64.2, 58.8, v0 + i * width, v0 + (i + 1) * width, .16)
    mark(-.07, .07, -32, 32)
    arc(0, 0, 9.15, 0, 2 * Math.PI)
    mark(-.2, .2, -.2, .2)
    for (const s of [-1, 1]) {
      mark(-52.5, 52.5, s * 32 - .07, s * 32 + .07)
      mark(s * 52.5 - .07, s * 52.5 + .07, -32, 32)
      for (const [depth, half] of [[16.5, 20.16], [5.5, 9.16]]) {
        const e = s * (52.5 - depth)
        mark(e - .07, e + .07, -half, half)
        for (const t of [-half, half]) mark(Math.min(e, s * 52.5), Math.max(e, s * 52.5), t - .07, t + .07)
      }
      mark(s * 41.5 - .15, s * 41.5 + .15, -.15, .15)
      const half = Math.acos(5.5 / 9.15), middle = s < 0 ? 0 : Math.PI
      arc(s * 41.5, 0, 9.15, middle - half, middle + half)
      goal(s * 52.5, 0, s, 3.66, 2.44)
    }

    // Second pitch with artificial turf, west of the main stand.
    sheet('turf', -37, 55, -101.5, -51.5, .16)
    for (const v of [-98.5, -54.5]) mark(-34, 52, v - .06, v + .06)
    for (const u of [-34, 9, 52]) mark(u - .06, u + .06, -98.5, -54.5)
    arc(9, -76.5, 7, 0, 2 * Math.PI)
    for (const s of [-1, 1]) {
      const end = 9 + s * 43, e = end - s * 12
      mark(e - .06, e + .06, -90.5, -62.5)
      for (const v of [-90.5, -62.5]) mark(Math.min(e, end), Math.max(e, end), v - .06, v + .06)
      goal(end, -76.5, s, 2.5, 2)
    }

    // Main stand: changing rooms below, ten rows with risers painted red and white by turns.
    const row = (k: number) => 2.6 + .5 * k
    const floor = f.rect(SOUTH, NORTH, BACK, FRONT)
    kit.walls('white', floor, low, base + row(0))
    kit.face('concrete', up, at(SOUTH, FOOT, row(0)), at(NORTH, FOOT, row(0)), at(NORTH, FRONT, row(0)), at(SOUTH, FRONT, row(0)))
    const stairs = [-39.5, -10, 30]
    for (let k = 1; k <= 10; k++) {
      const a = FOOT - .8 * (k - 1), b = a - .8, h = row(k), m = k % 2 ? 'red' : 'white'
      kit.face(m, out(across), at(SOUTH, a, row(k - 1)), at(NORTH, a, row(k - 1)), at(NORTH, a, h), at(SOUTH, a, h))
      kit.face('concrete', up, at(SOUTH, a, h), at(NORTH, a, h), at(NORTH, b, h), at(SOUTH, b, h))
      for (const [u, s] of [[SOUTH, -1], [NORTH, 1]]) kit.face('white', out(along, s), at(u, a, row(0)), at(u, b, row(0)), at(u, b, h), at(u, a, h))
      for (const u of stairs) east('concrete', u - .7, u + .7, a, row(k - 1), h, 1, .03)
    }
    kit.face('concrete', up, at(SOUTH, FOOT - 8, row(10)), at(NORTH, FOOT - 8, row(10)), at(NORTH, BACK, row(10)), at(SOUTH, BACK, row(10)))
    box('white', SOUTH, NORTH, BACK, BACK + .2, 2.6, 8.5)
    for (const u of stairs) for (const d of [-.75, .75]) {
      bar(kit, 'red', at(u + d, FOOT, row(1) + .9), at(u + d, FOOT - 7.6, row(10) + .9), .07)
      for (let k = 1; k <= 10; k += 3) bar(kit, 'red', at(u + d, FOOT - .8 * k + .4, row(k)), at(u + d, FOOT - .8 * k + .4, row(k) + .95), .07)
    }
    bar(kit, 'red', at(SOUTH, BACK + .1, 9.3), at(NORTH, BACK + .1, 9.3), .08)
    for (let u = SOUTH; u <= NORTH; u += 2.5) bar(kit, 'red', at(u, BACK + .1, 8.5), at(u, BACK + .1, 9.3), .06)
    // Buttresses on the back, which no photograph shows.
    for (let i = 0; i <= 16; i++) {
      const u = SOUTH + .3 + (NORTH - SOUTH - .6) * i / 16
      kit.prism('concrete', f.rect(u - .25, u + .25, BACK - .3, BACK), low, base + 8.1)
    }
    // Small windows and the players' tunnel on the pitch, plain windows on the back.
    for (let u = SOUTH + 2; u < NORTH - 2; u += 3.4) {
      if (Math.abs(u + 5) > 3) east('glass', u, u + 1.5, FRONT, 1.2, 1.9)
      if (!mobile) east('glass', u, u + 1.4, BACK, 1.1, 2, -1)
    }
    east('glass', -6.6, -3.4, FRONT, 0, 2.2)
    box('concrete', SOUTH, NORTH, FRONT, FRONT + .35, 2.4, 2.62, true)

    /** Green see-through panels between steel posts, from a to b (u, v). */
    const screen = (a: P2, b: P2, h0: number, h1: number) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(length / (mobile ? 4.8 : 2.4))
      const p = (i: number) => f.p2(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)
      for (let i = 0; i <= n; i++) {
        const [x, z] = p(i)
        bar(kit, 'iron', [x, base + h0 - .15, z], [x, base + h1 + .1, z], .09)
        if (i === n) continue
        const [x1, z1] = p(i + 1)
        kit.quad('screen', [x, base + h0, z], [x1, base + h0, z1], [x1, base + h1, z1], [x, base + h1, z])
      }
      bar(kit, 'iron', at(...a, h1), at(...b, h1), .06)
    }
    screen([SOUTH, FRONT + .3], [NORTH, FRONT + .3], 2.62, 4.7)
    screen([NORTH, FRONT], [58.8, FRONT], .4, 2.4)
    screen([-64.2, FRONT], [SOUTH, FRONT], .4, 2.4)
    for (const [u0, u1] of [[NORTH, 58.8], [-61, SOUTH]]) {
      wall('concrete', u0, u1, FRONT - .15, FRONT + .15, .4)
      obstacles.push({ ring: f.rect(u0, u1, FRONT - .15, FRONT + .15), top: base + 2.4 })
    }
    obstacles.push(
      { ring: f.rect(SOUTH, NORTH, FOOT - 2.4, FRONT + .35), top: base + 4.8 },
      { ring: f.rect(SOUTH, NORTH, BACK - .3, FOOT - 2.4), top: base + 9.35 })

    // Flat roof on red trusses over the middle of the stand, with the white press box under its southern end.
    box('roof', ROOF0, ROOF1, BACK - .3, -38.3, 10.65, 10.95, true)
    const bays = 8
    for (let i = 0; i <= bays; i++) {
      const u = ROOF0 + .2 + (ROOF1 - ROOF0 - .4) * i / bays
      bar(kit, 'roof', at(u, BACK + .35, 7.6), at(u, BACK + .35, 10.65), .2)
      bar(kit, 'roof', at(u, BACK + .35, 10.5), at(u, -38.45, 10.55), .12, .22)
      bar(kit, 'roof', at(u, BACK + .35, 8.9), at(u, -40.4, 10.5), .11)
      if (i % 2 === 0) bar(kit, 'red', at(u, -42.6, 5.6), at(u, -42.6, 10.6), .14)
    }
    bar(kit, 'roof', at(ROOF0, -38.45, 10.55), at(ROOF1, -38.45, 10.55), .12, .2)
    box('white', ROOF0 + .5, -19.5, BACK + .2, -43, 5.6, 9.7)
    for (let u = ROOF0 + 1.3; u < -21; u += 2.6) {
      east('glass', u, u + 1.5, -43, 7.9, 9)
      east('glass', u, u + 1.5, -43, 6.1, 6.9)
    }
    box('white', -13, 3, BACK + .2, -44.4, 6.8, 9.6)
    east('glass', -12.6, 2.6, -44.4, 8.1, 9.3)
    obstacles.push({ ring: f.rect(ROOF0, ROOF1, BACK - .3, -38.3), top: base + 10.95, overhead: true })

    // Southern stand: rooms below, eight rows with grey seats in four blocks, sloping side walls.
    const tier = (k: number) => 2.75 + .5 * k
    const rooms = f.rect(REAR, END, LEFT, RIGHT)
    kit.walls('white', rooms, low, base + tier(0))
    kit.face('concrete', up, at(END, LEFT, tier(0)), at(END, RIGHT, tier(0)), at(END - .6, RIGHT, tier(0)), at(END - .6, LEFT, tier(0)))
    const blocks = [LEFT + .4, -15, -1.6, 11.8, RIGHT - .4]
    for (let k = 1; k <= 8; k++) {
      const a = END - .6 - .85 * (k - 1), b = a - .85, h = tier(k)
      kit.face('concrete', out(along), at(a, LEFT, tier(k - 1)), at(a, RIGHT, tier(k - 1)), at(a, RIGHT, h), at(a, LEFT, h))
      kit.face('concrete', up, at(a, LEFT, h), at(a, RIGHT, h), at(b, RIGHT, h), at(b, LEFT, h))
      for (let i = 0; i < 4; i++) box('seat', b + .2, b + .55, blocks[i] + .7, blocks[i + 1] - .7, h, h + .42)
    }
    kit.face('concrete', up, at(END - 7.4, LEFT, tier(8)), at(END - 7.4, RIGHT, tier(8)), at(REAR, RIGHT, tier(8)), at(REAR, LEFT, tier(8)))
    box('white', REAR, REAR + .25, LEFT, RIGHT, 2.75, 7.6)
    for (const [a, b] of [[LEFT - .4, LEFT], [RIGHT, RIGHT + .4]]) {
      const foot = [at(END, a, 0), at(REAR, a, 0), at(REAR, b, 0), at(END, b, 0)]
      hull(kit, 'white', foot, [at(END, a, 3.7), at(REAR, a, 7.9), at(REAR, b, 7.9), at(END, b, 3.7)])
    }
    north('band', END, LEFT, RIGHT, 2.3, 2.75)
    for (let v = LEFT + 1.5; v < RIGHT - 1.5; v += 3.2) north('glass', END, v, v + 1.3, 1.1, 1.9)
    for (const v of [-19, 3, 17]) north('glass', END, v, v + 1.2, 0, 2)
    bar(kit, 'iron', at(END - .1, LEFT, 3.75), at(END - .1, RIGHT, 3.75), .07)
    for (let v = LEFT; v <= RIGHT; v += 2.7) bar(kit, 'iron', at(END - .1, v, 2.75), at(END - .1, v, 3.75), .06)
    obstacles.push(
      { ring: f.rect(END - 4, END, LEFT - .4, RIGHT + .4), top: base + 4.9 },
      { ring: f.rect(REAR, END - 4, LEFT - .4, RIGHT + .4), top: base + 7.8 })

    // Tall ball-stop net behind the southern goal: the mesh is too fine to show, the ropes are not.
    for (let v = -30; v <= 30; v += 10) bar(kit, 'steel', at(-64.4, v, -.3), at(-64.4, v, 6.6), .1)
    for (const h of [2.3, 6.55]) bar(kit, 'steel', at(-64.4, -30, h), at(-64.4, 30, h), .02)
    obstacles.push({ ring: f.rect(-64.55, -64.25, -30.1, 30.1), top: base + 6.6 })

    // East side: kerb with green panels, three low steps and the white boundary wall with hoardings.
    wall('concrete', -62.8, 58.8, 34.55, 34.85, .5)
    screen([-62.8, 34.7], [58.8, 34.7], .5, 2.5)
    obstacles.push({ ring: f.rect(-62.8, 58.8, 34.55, 34.85), top: base + 2.5 })
    for (let i = 0; i < 3; i++) wall('concrete', -34, 43, 35.6 + i * 1.2, 36.8 + i * 1.2, .35 * (i + 1))
    wall('white', -78, 59.3, 40, 40.3, 2.2)
    for (const [u, length, m] of [[-38, 9, 'white'], [-22, 8, 'white'], [-10, 5, 'band'], [4, 9, 'white'], [22, 6, 'white']] as const) {
      east(m, u, u + length, 40.1, 2.25, 3.15, -1, .12)
      for (const d of [.3, length - .3]) bar(kit, 'iron', at(u + d, 40.15, 2.2), at(u + d, 40.15, 3.15), .07)
      obstacles.push({ ring: f.rect(u, u + length, 39.95, 40.2), top: base + 3.15 })
    }
    wall('grey', 59, 59.35, -37, 40.3, 3)

    // Low fence around the second pitch.
    if (!mobile) {
      for (const [a, b] of [[[-37.5, -102], [55.5, -102]], [[55.5, -102], [55.5, -51]], [[-37.5, -102], [-37.5, -51]]] as [P2, P2][]) {
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)
        const p = (i: number, h: number) => on(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, h)
        for (let i = 0; i <= n; i++) bar(kit, 'steel', p(i, -.3), p(i, 3), .08)
        for (let i = 0; i < n; i++) for (const h of [1.1, 2.95]) bar(kit, 'steel', p(i, h), p(i + 1, h), .05)
        const ring = f.rect(Math.min(a[0], b[0]) - .1, Math.max(a[0], b[0]) + .1, Math.min(a[1], b[1]) - .1, Math.max(a[1], b[1]) + .1)
        obstacles.push({ ring, top: ground(...f.p2(...a)) + 3 })
      }
    }

    // A floodlight mast at each corner of the main pitch, the lamps turned to the middle.
    for (const [u, v] of [[55, -35.4], [53.6, 34.1], [-63.1, -37.3], [-64.4, 33.9]]) {
      const [x, z] = f.p2(u, v), y = ground(x, z)
      column(kit, 'steel', [x, z], y - 1, y + 12, .34)
      column(kit, 'steel', [x, z], y + 12, y + 23.4, .22, 6)
      const [cx, cz] = f.p2(0, 0), d = Math.hypot(cx - x, cz - z), fx = (cx - x) / d, fz = (cz - z) / d
      const p = (side: number, h: number, ahead = 0): P3 => [x - fz * side + fx * ahead, y + h, z + fx * side + fz * ahead]
      for (const h of [23.4, 24.6, 25.8]) {
        bar(kit, 'iron', p(-1.8, h), p(1.8, h), .12)
        for (const side of [-1.35, -.45, .45, 1.35]) bar(kit, 'lamp', p(side, h + .45, .05), p(side, h + .45, .45), .62, .62)
      }
      for (const side of [-1.8, 0, 1.8]) bar(kit, 'iron', p(side, 23.4), p(side, 26.2), .1)
      obstacles.push({ ring: square([x, z], .4), top: y + 23.4 }, { ring: square([x, z], 1.8), top: y + 26.4, overhead: true })
    }

    const object = kit.build({
      mown: render(0x587f36), grass: render(0x476c2b), turf: render(0x466a48),
      line: paint(0xe4e8de, 'smooth'), net: paint(0xb9bfc0, 'smooth'),
      white: render(0xcfccc2), red: render(0x8c4441), band: render(0xa04a3c), concrete: render(0xb6b2a8), grey: render(0x9e9c96),
      seat: paint(0x6f7175, 'smooth'), glass: paint(0x2c353b, 'smooth'), roof: paint(0x40302b, 'smooth'),
      iron: paint(0x3d4043, 'smooth'), steel: paint(0x8d9398, 'smooth'), lamp: paint(0xd5d8da, 'smooth'),
      screen: Object.assign(paint(0x2f8a5c, 'smooth'), { transparent: true, opacity: .46, depthWrite: false, side: THREE.DoubleSide }),
    })
    object.getObjectByName('screen')!.castShadow = false
    return { object, obstacles }
  },
}

export default place
