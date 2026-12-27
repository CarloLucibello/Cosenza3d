import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { bar, column, dir, square } from './chiese.ts'

// San Francesco Nuovo on via Popilia: a plain flat-roofed hall with the entrance to the south, at the end of a
// railed walk under iron arches.
// u runs south towards the entrance, v west.
const f = frame(-238.6, -3360.7, 167.5)
const ROOF = 204.7
/** Front wall, centre of the doorway and end of the walk. */
const FRONT = 15.5, DOOR = .9, GATE = 29

export default {
  name: 'Chiesa di San Francesco Nuovo',
  replace: ['e8294e37d69b4a0a-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const low = (x: number, z: number) => ground(x, z) - 1
    const world = (r: [number, number][]) => r.map(p => f.p2(...p))
    const at = (u: number, v: number, y: number) => f.p3(u, y, v)
    const floor = ground(...f.p2(FRONT + .1, DOOR))
    /** Panel on the wall from a to b (local u, v), facing the local direction (dv, -du). */
    const pane = (m: string, a: P2, b: P2, y0: number, y1: number, d = .06, arch = 0) =>
      kit.panel(m, f.p2(...a), f.p2(...b), y0, y1, dir(f, b[1] - a[1], a[0] - b[0]), d, arch)
    const front = (m: string, v0: number, v1: number, y0: number, y1: number, d?: number, arch?: number) =>
      pane(m, [FRONT, v0], [FRONT, v1], y0, y1, d, arch)

    // Hall and front, on the LiDAR outline.
    const hall = world([[13.3, -4.9], [-13.3, -4.9], [-13.3, 4.9], [13.2, 4.9], [13.3, 5.8], [14.4, 5.9], [FRONT, 7.5], [FRONT, -1.2]])
    kit.walls('wall', hall, low, ROOF)
    kit.cap('roof', hall, ROOF)
    kit.band('trim', hall, ROOF - .1, ROOF + .3, .12)
    kit.walls('trim', hall, ROOF, ROOF + .3, true)
    obstacles.push({ ring: hall, top: ROOF + .3 })

    // Low wing on the east side.
    const wing = world([[FRONT, -1.25], [FRONT, -2.4], [21.3, -2.3], [21.3, -3.9], [23, -5.6], [22.1, -7.3], [13.5, -7.3], [13.5, -4.85]])
    kit.walls('wall', wing, low, 201)
    kit.cap('roof', wing, 201)
    kit.band('trim', wing, 200.85, 201.15, .1)
    obstacles.push({ ring: wing, top: 201.15 })
    for (const u of [17, 19.5]) {
      pane('trim', [u + 1.2, -2.33], [u, -2.33], floor + 1.1, floor + 2.7, .05)
      pane('glass', [u + 1.1, -2.33], [u + .1, -2.33], floor + 1.2, floor + 2.6, .1)
    }

    // Tall windows on the long sides and two at the back: no picture shows them.
    for (const u of [-9.5, -5.3, -1.1, 3.1, 7.3, 11]) {
      for (const [a, b] of [[[u + .55, 4.9], [u - .55, 4.9]], [[u - .55, -4.9], [u + .55, -4.9]]] as [P2, P2][]) {
        if (!mobile) pane('trim', a, b, floor + 3.3, floor + 7.5, .04)
        pane('glass', a, b, floor + 3.4, floor + 7.4, .09)
      }
    }
    for (const v of [-2.2, 2.2]) pane('glass', [-13.3, v + .55], [-13.3, v - .55], floor + 3.4, floor + 7.4)

    // Yellow arched doorway, brown iron doors, the window above and the wooden cross.
    front('yellow', DOOR - 1.6, DOOR + 1.6, floor - .1, floor + 3.05, .05, .95)
    front('iron', DOOR - 1.12, DOOR + 1.12, floor - .05, floor + 2.3, .09)
    front('trim', DOOR - .02, DOOR + .02, floor, floor + 2.3, .11)
    if (!mobile) {
      for (const d of [-.62, .62]) front('yellow', DOOR + d - .16, DOOR + d + .16, floor + 1.15, floor + 1.95, .12)
      for (let v = DOOR - .95; v < DOOR + 1; v += .19) front('iron', v, v + .035, floor + 1.15, floor + 1.95, .14)
    }
    front('trim', DOOR - .55, DOOR + .55, floor + 3.35, floor + 5, .06)
    front('glass', DOOR - .43, DOOR + .43, floor + 3.47, floor + 4.88, .1)
    front('trim', DOOR - .03, DOOR + .03, floor + 3.47, floor + 4.88, .13)
    const cross = DOOR + 2.55
    bar(kit, 'iron', at(FRONT + .12, cross, floor + 3.1), at(FRONT + .12, cross, floor + 5.2), .2, .2)
    bar(kit, 'iron', at(FRONT + .12, cross - .68, floor + 4.4), at(FRONT + .12, cross + .68, floor + 4.4), .2, .2)

    // Iron arches over the doorway.
    const half = 1.65, spring = floor + 1.9, rise = 1.15, ribs = [15.8, 16.5, 17.2, 17.9]
    const arc = (u: number, k: number, n: number): P3 =>
      at(u, DOOR - half * Math.cos(Math.PI * k / n), spring + rise * Math.sin(Math.PI * k / n))
    for (const u of ribs) {
      const n = mobile ? 6 : 12
      for (let k = 0; k < n; k++) bar(kit, 'iron', arc(u, k, n), arc(u, k + 1, n), .09)
      for (const v of [DOOR - half, DOOR + half]) {
        const foot = f.p2(u, v)
        column(kit, 'iron', foot, low(...foot), spring, .05, 5)
        obstacles.push({ ring: square(foot, .08), top: spring })
      }
    }
    for (const k of [0, 2, 4]) bar(kit, 'iron', arc(FRONT, k, 4), arc(ribs[3], k, 4), .06)
    obstacles.push({ ring: f.rect(FRONT, 18, DOOR - half, DOOR + half), top: spring + rise, overhead: true })

    // Paved walk down to the gate.
    for (let u = FRONT; u < GATE + .9; u += 1.5) {
      const e = Math.min(GATE + 1, u + 1.5)
      const q = ([[u, DOOR - 1.65], [e, DOOR - 1.65], [e, DOOR + 1.65], [u, DOOR + 1.65]] as P2[]).map(([a, b]): P3 => {
        const [x, z] = f.p2(a, b)
        return [x, ground(x, z) + .06, z]
      })
      kit.face('path', [0, 1, 0], ...q)
    }
    // Red-brown railings on both sides and the gate at the end.
    const post = (m: string, u: number, v: number, h: number, w: number) => {
      const p = f.p2(u, v), y = ground(...p)
      bar(kit, m, [p[0], y - .2, p[1]], [p[0], y + h, p[1]], w)
    }
    const rail = (m: string, a: P2, b: P2, h: number, w: number) => {
      const p = f.p2(...a), q = f.p2(...b)
      bar(kit, m, [p[0], ground(...p) + h, p[1]], [q[0], ground(...q) + h, q[1]], w)
    }
    for (const v of [DOOR - 1.72, DOOR + 1.72]) {
      for (let u = 18.2; u < GATE - .1; u += 1.5) {
        post('red', u, v, 1.1, .09)
        const e = Math.min(GATE, u + 1.5)
        for (const h of [.2, 1.02]) rail('red', [u, v], [e, v], h, .07)
      }
      for (let u = 18.2; u < GATE; u += mobile ? .75 : .25) post('red', u, v, 1.02, .045)
      obstacles.push({ ring: f.rect(18.1, GATE, v - .08, v + .08), top: ground(...f.p2(GATE, v)) + 1.1 })
    }
    for (const v of [DOOR - 1.8, DOOR, DOOR + 1.8]) post('red', GATE, v, 2.6, .18)
    for (let v = DOOR - 1.55; v < DOOR + 1.6; v += .44) post('red', GATE, v, 2.3, .09)
    for (const h of [.25, 1.9]) rail('red', [GATE, DOOR - 1.8], [GATE, DOOR + 1.8], h, .11)
    obstacles.push({ ring: f.rect(GATE - .1, GATE + .1, DOOR - 1.9, DOOR + 1.9), top: ground(...f.p2(GATE, DOOR)) + 2.6 })

    // Lamps with white globes beside the walk.
    for (const u of [19, 23.5]) {
      const p = f.p2(u, DOOR + 2.15), y = ground(...p)
      column(kit, 'iron', p, y - .2, y + 2.7, .05, 5)
      kit.add('trim', new THREE.SphereGeometry(.2, 8, 6).translate(p[0], y + 2.85, p[1]))
      obstacles.push({ ring: square(p, .2), top: y + 3.05 })
    }

    const object = kit.build({
      wall: paint(0xf0ddb8), roof: paint(0x928d82, 'smooth'), trim: paint(0xe8e4da, 'smooth'), glass: paint(0x34414a, 'smooth'),
      iron: paint(0x50362a, 'smooth'), red: paint(0x96503f, 'smooth'), yellow: paint(0xeac25e), path: paint(0xc9bcae),
    })
    return { object, obstacles }
  },
} satisfies Place
