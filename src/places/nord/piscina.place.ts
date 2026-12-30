import * as THREE from 'three'
import type { BuildingPart } from '../../buildings.ts'
import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { lift, roofBreaks, roofTriangles, type Plane } from '../../roofs.ts'
import { Kit, frame, paint, type P2, type P3 } from '../kit.ts'
import { sign } from '../ovest/insegne.ts'

const hall = '35acd292443145b3-0', stand = '8bb51f6011504d00-0', changing = '403236fe50c34903-0', hut = '0cc00300dbf74ff5-0'
// Parts of the indoor pool under the white roof; the others are dark annexes.
const white = new Set([1, 2, 3, 4, 12, 13, 14, 15, 16, 17, 18, 19, 20])
const part = (b: BuildingPart) => Number(b.id.split(':')[1] ?? 0)

// Outdoor pool as mapped in OpenStreetMap, 25 by 50 m: u runs north along its axis, v east.
const f = frame(-1264.2, -3483.5, -9.1)
const halfLength = 24.75, halfWidth = 12.6
const towards = (u: number, v: number): P2 => { const [x, z] = f.p2(u, v), [x0, z0] = f.p2(0, 0); return [x - x0, z - z0] }
const flat = ([x, z]: P2): P3 => [x, 0, z]

const place: Place = {
  name: 'Piscina comunale di Cosenza',
  replace: [hall, stand, changing, hut],
  build(ground, buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = [], object = new THREE.Group()
    const materials = {
      brick: paint(0xa55f49), concrete: paint(0xc9c3b4), white: paint(0xecece6, 'smooth'),
      dark: paint(0x3b4453, 'smooth'), blue: paint(0x1c4a96, 'smooth'), orange: paint(0xd9622f, 'smooth'),
      green: paint(0x47672f),
      water: mobile ? new THREE.MeshLambertMaterial({ color: 0x2aa7cc }) : new THREE.MeshPhongMaterial({ color: 0x23a0c8, specular: 0x6aa7bd, shininess: 70 })
    }
    const mine = (id: string) => buildings.filter(b => b.id === id || b.id.startsWith(id + ':'))

    const box = (m: string, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, solid = false) => {
      const ring = f.rect(u0, u1, v0, v1)
      kit.walls(m, ring, y0, y1); kit.cap(m, ring, y1); kit.cap(m, ring, y0, [], true)
      if (solid) obstacles.push({ ring, top: y1 })
    }
    const bar = (m: string, a: P3, b: P3, size: number) => {
      const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), length = d.length()
      const g = new THREE.BoxGeometry(size, length, size)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
      g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
      kit.add(m, g)
    }
    /** A part of a building with the roof planes measured by the LiDAR. Returns its exterior sides. */
    const shell = (b: BuildingPart, wall: string, cover: string, siblings: BuildingPart[]) => {
      const [x0, z0] = b.ring[0]
      const planes = b.roof!.map(([a, c, d]): Plane => [a, c, d - a * x0 - c * z0])
      const at = (x: number, z: number) => lift(planes, [x, z])
      let top = 0
      for (const { triangle } of roofTriangles(b.ring, [], planes)) {
        for (const [x, z] of triangle) top = Math.max(top, at(x, z))
        kit.face(cover, [0, 1, 0], ...triangle.map(([x, z]): P3 => [x, at(x, z), z]))
      }
      const turn = Math.sign(b.ring.reduce((s, p, i) => { const q = b.ring[(i + 1) % b.ring.length]; return s + p[0] * q[1] - p[1] * q[0] }, 0))
      const sides: { a: P2, b: P2, out: P2, low: number }[] = []
      b.ring.forEach((p, i) => {
        const q = b.ring[(i + 1) % b.ring.length], length = Math.hypot(q[0] - p[0], q[1] - p[1])
        if (length < .05) return
        const out: P2 = [(q[1] - p[1]) / length * turn, (p[0] - q[0]) / length * turn]
        const cuts = roofBreaks(p, q, planes).map((t): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
        for (let k = 1; k < cuts.length; k++) {
          const s = cuts[k - 1], e = cuts[k]
          kit.face(wall, [out[0], 0, out[1]], [s[0], ground(...s) - 1, s[1]], [e[0], ground(...e) - 1, e[1]], [e[0], at(...e), e[1]], [s[0], at(...s), s[1]])
        }
        const mx = (p[0] + q[0]) / 2 + out[0] * .4, mz = (p[1] + q[1]) / 2 + out[1] * .4
        if (!siblings.some(o => o !== b && inside(mx, mz, o.ring))) sides.push({ a: p, b: q, out, low: Math.min(at(...p), at(...q)) })
      })
      obstacles.push({ ring: b.ring, top })
      return sides
    }
    const windows = ({ a, b, out, low }: ReturnType<typeof shell>[number], from = .9, to = 2.4, step = 3.2, width = 1.7) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]), count = Math.floor((length - 1) / step)
      const base = Math.max(ground(...a), ground(...b))
      if (mobile || count < 1 || low < base + to + .4) return
      for (let i = 0; i < count; i++) {
        const mid = length / 2 + (i - (count - 1) / 2) * step
        const at = (s: number): P2 => [a[0] + (b[0] - a[0]) * s / length, a[1] + (b[1] - a[1]) * s / length]
        kit.panel('dark', at(mid - width / 2), at(mid + width / 2), base + from, base + to, out)
      }
    }

    // Indoor pool: volumes and roof from the LiDAR; no photo shows its fronts, so the windows are a plain estimate.
    const indoor = mine(hall)
    for (const b of indoor) for (const side of shell(b, 'concrete', white.has(part(b)) ? 'white' : 'dark', indoor)) windows(side)

    // Terrace of the outdoor pool: just above the highest ground, so that the water never sinks into it.
    let high = -Infinity
    for (let u = -33; u <= 30; u += 3) for (let v = -23; v <= 21; v += 3) high = Math.max(high, ground(...f.p2(u, v)))
    const deck = high + .24, water = high + .1
    const pool = f.rect(-halfLength, halfLength, -halfWidth, halfWidth)
    const coping = f.rect(-halfLength - .4, halfLength + .4, -halfWidth - .4, halfWidth + .4)
    const terrace = f.rect(-34, 31, -23.9, 21)
    kit.cap('concrete', terrace, deck, [coping])
    kit.walls('concrete', terrace, (x, z) => ground(x, z) - 1, deck)
    kit.cap('white', coping, deck + .07, [pool])
    kit.walls('white', coping, deck, deck + .07)
    kit.walls('white', pool, water, deck + .07, true)
    kit.cap('water', pool, water)
    obstacles.push({ ring: terrace, holes: [coping], top: deck, tread: true }, { ring: coping, top: deck - .02 })

    // Lane lines on the floor, seen through the water, and the floating ropes.
    for (let i = 0; i < 10; i++) {
      const v = -11.25 + i * 2.5
      kit.cap('blue', f.rect(-22.8, 22.8, v - .13, v + .13), water + .05)
      for (const u of [-22.8, 22.8]) kit.cap('blue', f.rect(u - .13, u + .13, v - .5, v + .5), water + .06)
    }
    if (!mobile) for (let i = 1; i < 10; i++) {
      const v = -12.5 + i * 2.5
      for (const [u0, u1, m] of [[-halfLength, -19.8, 'orange'], [-19.8, -15, 'white'], [-15, 15, 'green'], [15, 19.8, 'white'], [19.8, halfLength, 'orange']] as const)
        box(m, u0, u1, v - .07, v + .07, water + .02, water + .13)
    }
    // Starting blocks at the southern end.
    if (!mobile) for (let i = 0; i < 10; i++) {
      const v = -11.25 + i * 2.5
      box('white', -25.75, -25.3, v - .2, v + .2, deck, deck + .55)
      box('blue', -25.8, -25.1, v - .32, v + .32, deck + .55, deck + .68)
    }

    // Diving tower at the southern end, about 10 m as in the LiDAR survey of 2009.
    for (const v of [-2.6, 0]) box('concrete', -29.3, -28.3, v - .4, v + .4, deck, deck + 10.2, true)
    for (const [h, u0, u1, v0, v1] of [[5, -29.6, -23.4, -4.2, 1.6], [7.5, -29.6, -24.6, -3.6, 1], [10, -29.8, -23, -3.9, 1.3]]) {
      box('concrete', u0, u1, v0, v1, deck + h - .35, deck + h)
      kit.cap('blue', f.rect(u1 - 1.6, u1 - .1, v0 + .2, v1 - .2), deck + h + .05)
      obstacles.push({ ring: f.rect(u0, u1, v0, v1), top: deck + h + 1, overhead: true })
      if (!mobile) for (const v of [v0 + .08, v1 - .08]) {
        for (let u = u0 + .1; u < u1 - .9; u += 1.2) bar('white', f.p3(u, deck + h, v), f.p3(u, deck + h + 1, v), .07)
        bar('white', f.p3(u0 + .1, deck + h + 1, v), f.p3(u1 - 1.1, deck + h + 1, v), .08)
      }
    }
    kit.face('concrete', [0, 1, 0], f.p3(-34, deck + .1, -4), f.p3(-34, deck + .1, -2.8), f.p3(-29.6, deck + 5, -2.8), f.p3(-29.6, deck + 5, -4))
    kit.face('concrete', [0, -1, 0], f.p3(-34, deck + .1, -4), f.p3(-34, deck + .1, -2.8), f.p3(-29.6, deck + 4.7, -2.8), f.p3(-29.6, deck + 4.7, -4))
    obstacles.push({ ring: f.rect(-34, -29.6, -4.2, -2.6), top: deck + 4 })
    // Springboards.
    for (const [v, h] of [[5.2, 1], [8.4, 3]]) {
      box('concrete', -28, -27.2, v - .3, v + .3, deck, deck + h, true)
      box('white', -28.6, -23.9, v - .25, v + .25, deck + h, deck + h + .1)
      obstacles.push({ ring: f.rect(-28.6, -23.9, v - .3, v + .3), top: deck + h + .1, overhead: true })
    }

    // Grandstand facing the pool on the roof of the brick building, rising westwards.
    const u0 = -26, u1 = 24.4, front = -24, floor = deck + 2.6, rows = 10, tread = 1.1, rise = .44
    const back = front - .6 - rows * tread, rear = -37.2, crest = floor + rows * rise + .55
    const base = (x: number, z: number) => ground(x, z) - 1
    const underStand = f.rect(u0, u1, rear, front)
    kit.walls('brick', underStand, base, floor)
    obstacles.push({ ring: underStand, top: floor })
    box('concrete', u0 - .05, u1 + .05, front - .02, front + .12, floor - .28, floor + .02)
    kit.cap('concrete', f.rect(u0, u1, front - .6, front), floor + .03)
    for (let i = 0; i < rows; i++) {
      const v1 = front - .6 - i * tread, v0 = v1 - tread, low = floor + i * rise + .03, y = low + rise
      kit.face('white', flat(towards(0, 1)), f.p3(u0, low, v1), f.p3(u1, low, v1), f.p3(u1, y, v1), f.p3(u0, y, v1))
      kit.cap('concrete', f.rect(u0, u1, v0, v1), y)
      // Orange seats in the southern section.
      box('orange', u0 + .7, -15.6, v1 - .75, v1 - .4, y, y + .24)
      for (const [s0, s1, m] of [[-15, -13.2, 'blue'], [16.6, 18.4, 'orange']] as const) {
        box(m, s0, s1, v1 - .02, v1 + .07, low + .02, y + .05)
        box(m, s0, s1, v1 - .55, v1 - .02, y, y + .05)
      }
      if (i % 2) obstacles.push({ ring: f.rect(u0, u1, v0, v1 + tread), top: y })
    }
    box('concrete', u0, u1, rear, back, floor, crest, true)
    box('orange', u0, u1, back - .25, back + .02, crest - .3, crest + .05)
    // Sloping side walls of the stand.
    for (const [u, out] of [[u0, -1], [u1, 1]]) {
      const d = flat(towards(out, 0))
      const shape = [f.p3(u, floor - .05, front), f.p3(u, floor + 1.1, front), f.p3(u, crest + .1, back), f.p3(u, crest + .1, rear), f.p3(u, floor - .05, rear)]
      kit.face('concrete', d, ...shape)
      kit.face('concrete', flat(towards(-out, 0)), ...shape)
      bar('brick', f.p3(u, floor + 1.1, front), f.p3(u, crest + .1, back), .22)
    }
    // White railing with crossed braces along the front.
    const rail = front + .02
    bar('white', f.p3(u0, floor + 1.05, rail), f.p3(u1, floor + 1.05, rail), .09)
    for (let u = u0; u <= u1; u += 2.4) {
      bar('white', f.p3(u, floor, rail), f.p3(u, floor + 1.05, rail), .09)
      if (!mobile && u + 2.4 <= u1) {
        bar('white', f.p3(u, floor + .1, rail), f.p3(u + 2.4, floor + .98, rail), .05)
        bar('white', f.p3(u, floor + .98, rail), f.p3(u + 2.4, floor + .1, rail), .05)
      }
    }
    // Hedge behind the sunbeds and doors of the changing rooms under the stand.
    for (let u = u0 + 4; u + 5.6 <= u1; u += 8.4) box('green', u, u + 5.6, front + .12, front + .7, deck, deck + .95, true)
    if (!mobile) for (let u = u0 + 1.2; u < u1 - 1; u += 8.4)
      kit.panel('dark', f.p2(u, front), f.p2(u + 1.5, front), deck, deck + 2.1, towards(0, 1))
    // The rest of the building behind the stand.
    const annexes = mine(stand)
    for (const b of annexes.filter(b => part(b) > 2))
      for (const side of shell(b, 'brick', part(b) === 4 || part(b) === 6 ? 'dark' : 'brick', annexes)) windows(side)

    // Canopies with dark solar panels, white posts and sunbeds in their shade.
    const canopy = (a0: number, a1: number, b0: number, b1: number, h: number, alongU: boolean) => {
      const ring = f.rect(a0, a1, b0, b1)
      kit.cap('dark', ring, deck + h + .14)
      kit.cap('white', ring, deck + h, [], true)
      kit.walls('white', ring, deck + h, deck + h + .14)
      obstacles.push({ ring, top: deck + h + .14, overhead: true })
      const length = alongU ? a1 - a0 : b1 - b0, count = Math.ceil(length / 4.5)
      for (let i = 0; i <= count; i++) {
        const s = (alongU ? a0 : b0) + .15 + (length - .3) * i / count
        for (const t of alongU ? [b0 + .15, b1 - .15] : [a0 + .15, a1 - .15]) {
          const [u, v] = alongU ? [s, t] : [t, s]
          box('white', u - .06, u + .06, v - .06, v + .06, deck, deck + h, true)
        }
      }
    }
    canopy(-22, -2, -23, -19.3, 2.5, true)
    canopy(1, 21, -23, -19.3, 2.5, true)
    canopy(27.3, 30.6, -20, 5, 2.7, false)
    const sunbed = (u: number, v: number, head: number) => {
      box('white', u - .35, u + .35, v - .95, v + .95, deck + .24, deck + .38)
      box('white', u - .35, u + .35, v + head * .6, v + head * .95, deck + .38, deck + .72)
      obstacles.push({ ring: f.rect(u - .35, u + .35, v - .95, v + .95), top: deck + .72 })
    }
    if (!mobile) {
      for (const [a, b] of [[-21, -3], [2, 20]]) for (let u = a; u <= b; u += 1.6) sunbed(u, -20.2, -1)
      for (let u = -18; u <= 22; u += 2.1) if (Math.abs(u + 12) > 3) sunbed(u, 15.6, 1)
    }
    for (const u of [-19, -6, 4, 14, 22]) {
      const [x, z] = f.p2(u, 17.8)
      bar('white', [x, deck, z], [x, deck + 2.3, z], .07)
      obstacles.push({ ring: f.rect(u - .08, u + .08, 17.72, 17.88), top: deck + 2.72 })
      const cone = new THREE.ConeGeometry(1.35, .55, 8, 1, true)
      cone.translate(x, deck + 2.45, z)
      kit.add('blue', cone)
      kit.cap('blue', Array.from({ length: 8 }, (_, i): P2 => [x + 1.35 * Math.sin(i * Math.PI / 4), z + 1.35 * Math.cos(i * Math.PI / 4)]), deck + 2.175, [], true)
    }
    // Hedge along the eastern edge, floodlight mast and scoreboard.
    box('green', -29, 26, 19.9, 20.8, deck, deck + 1.15, true)
    const [px, pz] = f.p2(-.6, 19.4)
    bar('concrete', [px, deck, pz], [px, deck + 19.5, pz], .35)
    obstacles.push({ ring: f.rect(-.9, -.3, 19.1, 19.7), top: deck + 19.8 })
    box('dark', -2.2, 1, 19.2, 19.7, deck + 19.2, deck + 19.9)
    for (const u of [-1.7, -.6, .5]) box('white', u - .3, u + .3, 19.05, 19.2, deck + 19.3, deck + 19.8)
    for (const v of [11.8, 14.2]) box('white', 30.1, 30.3, v - .1, v + .1, deck, deck + 1.9)
    box('dark', 30, 30.35, 11.4, 14.6, deck + 1.9, deck + 3.8, true)
    if (!mobile) for (const [dv, dy] of [[11.9, 2.4], [12.7, 2.4], [13.5, 2.4], [11.9, 3.2], [13.5, 3.2]]) box('white', 29.95, 30, dv, dv + .35, deck + dy, deck + dy + .3)

    // Small office on the eastern side, with the name of the pool.
    box('white', -14.5, -9.5, 16.6, 19.4, deck, deck + 2.7, true)
    box('blue', -14.6, -9.4, 16.5, 19.5, deck + 2.7, deck + 2.95)
    const west = towards(0, -1)
    sign(object, f.p2(-12, 16.5), west, deck + 2.3, 4.2, .42, 'PISCINA OLIMPICA COMUNALE', '#17417f')
    sign(object, f.p2(-12, 16.5), west, deck + 1.9, 2.4, .34, 'DI COSENZA', '#17417f')

    // Low brick building at the northern end with solar panels facing south.
    for (const b of mine(changing)) {
      const eave = high + 3.6
      kit.walls('brick', b.ring, base, eave)
      kit.cap('dark', b.ring, eave + .3)
      kit.walls('concrete', b.ring, eave, eave + .3)
      obstacles.push({ ring: b.ring, top: eave + 1.2 })
    }
    for (let v = -24.4; v < 9; v += 3.4) for (const u of [32.6, 35.9]) {
      const c: P3[] = [f.p3(u, high + 4.05, v), f.p3(u, high + 4.05, v + 2.9), f.p3(u + 1.9, high + 4.9, v + 2.9), f.p3(u + 1.9, high + 4.9, v)]
      kit.face('blue', [0, 1, 0], ...c)
      kit.face('dark', [0, -1, 0], ...c)
    }
    if (!mobile) for (let v = -23; v < 10; v += 3.6) kit.panel('dark', f.p2(31.9, v), f.p2(31.9, v + 1.3), deck, deck + 2.1, towards(-1, 0))

    // Hut with a tiled roof next to it.
    for (const b of mine(hut)) {
      const eave = high + 2.8, [a, c] = [b.ring[0], b.ring[2]], apex: P3 = [(a[0] + c[0]) / 2, eave + 1.2, (a[1] + c[1]) / 2]
      kit.walls('concrete', b.ring, base, eave)
      b.ring.forEach((p, i) => {
        const q = b.ring[(i + 1) % b.ring.length]
        kit.face('orange', [0, 1, 0], [p[0], eave, p[1]], [q[0], eave, q[1]], apex)
      })
      obstacles.push({ ring: b.ring, top: eave + 1.2 })
    }

    const built = kit.build(materials)
    object.add(...built.children)
    return { object, obstacles }
  }
}

function inside(x: number, z: number, ring: P2[]) {
  return ring.reduce((c, a, i) => {
    const b = ring[(i + 1) % ring.length]
    return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c
  }, false)
}

export default place
