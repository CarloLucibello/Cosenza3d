import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { flagstones } from '../../suolo.ts'
import { addPlants, kinds, plant } from '../../vegetation.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { bar, column, dir, square } from './chiese.ts'

// Madonna di Lourdes at Roges (1985-1990): a square seen on the diagonal. The south-west corner is cut back into a
// glazed entrance under the roof, which rests on a round pillar carrying the cross.
// Everything seen from the square is measured on the photograph of 2017, whose pose rests on the corners of the LiDAR roof.
// u runs from the centre to that corner, v to its right (north-west).
const f = frame(-1139.9, -3958.8, 231.6)
// Sides of the square, following the walls of the LiDAR footprint.
const g = frame(-1139.9, -3958.8, 6.6)
/** Corners of the roof in the LiDAR of 2009: south-west, north-west, north-east, south-east. */
const [SW, NW, NE, SE]: P2[] = [[-1157.33, -3945.62], [-1154.99, -3976.25], [-1123.6, -3972.62], [-1125.54, -3941.94]]
const FLOOR = 203.5, ROOF = 213.95
/** Dark edge of the roof, light beam under it over the porch, brown ceiling, top of the canopy. */
const EDGE = ROOF - .33, BEAM = ROOF - .8, CEILING = FLOOR + 7.9, CANOPY = FLOOR + 4.07
/** White paint up to here, bare concrete above. */
const WHITE = FLOOR + 3.4

type Side = { at: (s: number, out?: number) => P2, out: P2, length: number }
/** A side of the square, s metres from a corner. */
const side = (a: P2, b: P2): Side => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), t: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const [cx, cz] = f.p2(0, 0), turn = Math.sign(-t[1] * (a[0] - cx) + t[0] * (a[1] - cz)), out: P2 = [-t[1] * turn, t[0] * turn]
  return { at: (s, d = 0) => [a[0] + t[0] * s + out[0] * d, a[1] + t[1] * s + out[1] * d], out, length }
}

export default {
  name: 'Chiesa della Madonna di Lourdes',
  replace: ['69b9fdcb54f24d55-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const low = (x: number, z: number) => ground(x, z) - 1
    const lift = ([x, z]: P2, y: number): P3 => [x, y, z]
    const west = side(SW, NW), south = side(SW, SE), north = side(NW, NE), east = side(SE, NE)
    const inset = -.12

    /** A rectangle on a side, `d` metres proud of its wall. */
    const on = (w: Side) => (m: string, s0: number, s1: number, y0: number, y1: number, d = .04) =>
      kit.face(m, [w.out[0], 0, w.out[1]], lift(w.at(s0, inset + d), y0), lift(w.at(s1, inset + d), y0), lift(w.at(s1, inset + d), y1), lift(w.at(s0, inset + d), y1))
    /** A box on a side, from `d0` to `d1` out of its wall. */
    const block = (w: Side, m: string, s0: number, s1: number, y0: number, y1: number, d0: number, d1: number) => {
      const ring = [w.at(s0, inset + d0), w.at(s1, inset + d0), w.at(s1, inset + d1), w.at(s0, inset + d1)]
      kit.walls(m, ring, y0, y1)
      kit.cap(m, ring, y1)
      kit.cap(m, ring, y0, [], true)
    }
    const W = on(west), S = on(south)

    // Entrance wall across the corner, 7 m behind it.
    const U = 14.8, A = west.at(10.5, inset), B = f.p2(U, 7.75), C = f.p2(U, -6.5), D = south.at(9.95, inset)
    const outer = [A, west.at(west.length - .12, inset), north.at(north.length - .12, inset), east.at(.12, inset), D, C, B]
    kit.walls('white', outer, low, WHITE)
    kit.walls('concrete', outer, WHITE, EDGE)
    obstacles.push({ ring: outer, top: ROOF })

    // Flat roof over the whole square, with the porch of the cut corner.
    const slab: P2[] = [SW, NW, NE, SE]
    kit.cap('roof', slab, ROOF)
    kit.walls('edge', slab, EDGE, ROOF)
    kit.cap('edge', slab, EDGE, [], true)
    const porch = [SW, west.at(14.4), south.at(14.5)]
    for (const [w, end] of [[west, 14.4], [south, 14.5]] as [Side, number][]) block(w, 'beam', 0, end, BEAM, EDGE, -.3, .1)
    kit.cap('wood', [SW, west.at(9.8), south.at(10.1)], CEILING, [], true)
    obstacles.push({ ring: porch, top: ROOF, overhead: true })

    // Brown slatted screens hanging under the beam along the porch.
    for (const [w, end, bars] of [[west, 9.65, [1.55, 2.75, 3.9, 5, 6.15, 7.2, 8.1, 8.95]], [south, 14.6, [1.55, 2.6, 3.65, 4.75, 5.85, 6.95, 8, 9.05, 10.1]]] as [Side, number, number[]][]) {
      const deep = Math.min(end, 10.1)
      block(w, 'wood', .5, deep, CEILING, BEAM - .12, -.2, .02)
      if (end > deep) on(w)('wood', deep, end, CEILING + .95, BEAM - .12, .03)
      if (!mobile) for (let y = CEILING + .1; y < BEAM - .2; y += .13) on(w)('slat', .5, deep, y, y + .035, .03)
      for (const s of bars) on(w)('beam', s - .025, s + .025, CEILING, BEAM - .12, .05)
    }

    // Entrance wall, from the photograph; t runs along v.
    const face = (m: string, v0: number, v1: number, y0: number, y1: number, d = .04) => kit.panel(m, f.p2(U, v0), f.p2(U, v1), FLOOR + y0, FLOOR + y1, dir(f, 1, 0), d)
    face('dark', -2, 3.2, 0, 3.35)
    for (const [a, b] of [[-1.2, .45], [.55, 2.25]]) face('glass', a, b, .08, 3.2, .06)
    for (const v of [-1.25, .5, 2.3]) face('frame', v - .05, v + .05, 0, 3.35, .09)
    face('frame', -1.25, 2.3, 1.1, 1.17, .08)
    face('dark', 7.1, 7.75, 0, 3.35)
    face('frame', -6.5, -6.02, 0, 3.4, .08)
    // Two rows of tilting panes, the open ones dark, under a line of sloping glazing bars.
    const V = [-6.45, -4.05, -1.62, .5, 2.96, 5.47, 7.7]
    face('pane', V[0], V[6], 4.1, 7.9)
    const dark: [number, number, number, number][] = [[V[0], V[1], 5.25, 6.75], [V[1], V[2], 5.25, 6.75], [V[4], V[5], 4.8, 6.25], [V[5], V[6], 4.85, 6.3]]
    for (const [a, b, y0, y1] of dark) face('glass', a, b, y0, y1, .06)
    const line = (v0: number, y0: number, v1: number, y1: number) => bar(kit, 'frame', f.p3(U + .07, FLOOR + y0, v0), f.p3(U + .07, FLOOR + y1, v1), .07)
    for (const v of V) line(v, 4.1, v, 7.9)
    line(V[0], 6.72, V[2], 7.35); line(V[0], 5.25, V[2], 5.2); line(V[2], 7.3, V[4], 7.25); line(V[2], 6.3, V[4], 5.5); line(V[2], 4.8, V[4], 4.7)
    line(V[4], 7.2, V[5], 7.3); line(V[4], 6.25, V[6], 6.3); line(V[4], 4.75, V[6], 4.8)
    // The canopy follows the two sides and closes the corner behind the pillar.
    const canopy = [f.p2(U - .1, 7.7), f.p2(21, 1.7), f.p2(21, -.65), f.p2(U - .1, -6.6)]
    kit.walls('beam', canopy, FLOOR + 3.5, CANOPY - .07)
    kit.walls('edge', canopy, CANOPY - .07, CANOPY)
    kit.cap('roof', canopy, CANOPY)
    kit.cap('soffit', canopy, FLOOR + 3.5, [], true)
    obstacles.push({ ring: canopy, top: CANOPY, overhead: true })

    // West side: white pier, glass turning the corner in two orders, then the concrete panels.
    block(west, 'white', 9.85, 10.5, FLOOR - .4, FLOOR + 3.5, -.5, .06)
    W('frame', 9.7, 14.35, FLOOR - .2, BEAM, .03)
    W('pane', 9.95, 12, FLOOR + 4.2, FLOOR + 8.4, .05)
    W('pane', 12.12, 14.1, FLOOR + 4.2, FLOOR + 8.4, .05)
    W('soffit', 9.75, 12, FLOOR + 8.5, BEAM, .05)
    W('soffit', 12.12, 14.1, FLOOR + 8.5, BEAM, .05)
    W('film', 10.55, 14.1, FLOOR + .05, FLOOR + 4.1, .05)
    const slope = (s0: number, y0: number, s1: number, y1: number, w = .07) => bar(kit, 'frame', lift(west.at(s0, inset + .07), FLOOR + y0), lift(west.at(s1, inset + .07), FLOOR + y1), w)
    slope(9.95, 6.5, 14.1, 7); slope(9.95, 4.95, 12, 5); slope(12.1, 5.3, 14.1, 5.3); slope(10.9, 8.4, 11.7, 4.2)
    slope(10.55, 1.3, 14.1, 1.8, .12); slope(10.55, 3.6, 14.1, 3.4, .12)
    if (!mobile) for (let s = 10.8; s < 14; s += .24) W('frame', s, s + .03, FLOOR + .05, FLOOR + 4.1, .06)

    // South side: a leaning fin of concrete, its lead-covered back, the painted plinth.
    {
      const p = (s: number, y: number, d: number): P3 => lift(south.at(s, inset + d), FLOOR + y)
      const out: P3 = [south.out[0], 0, south.out[1]]
      const fin: [number, number][] = [[9.95, -.4], [16.6, -.4], [17.05, 5.1], [11.4, 8.9], [9.95, 8.9]]
      kit.face('concrete', out, ...fin.map(([s, y]) => p(s, Math.max(y, 3.4), .32)))
      kit.face('white', out, p(9.95, -.4, .32), p(16.6, -.4, .32), p(16.9, 3.4, .32), p(9.95, 3.4, .32))
      fin.forEach(([s, y], i) => {
        const [t, z] = fin[(i + 1) % fin.length]
        kit.face(y < 0 && z < 0 ? 'white' : 'concrete', [south.at(1)[0] * 0 + (z - y) * (south.at(1)[0] - south.at(0)[0]), s - t, (z - y) * (south.at(1)[1] - south.at(0)[1])], p(s, y, .32), p(t, z, .32), p(t, z, 0), p(s, y, 0))
      })
      kit.face('lead', out, p(11.4, 8.9, .1), p(17.05, 5.1, .1), p(15.5, 9.2, .1), p(14.7, 8.95, .1))
      kit.face('dark', out, p(17.05, 5.1, .06), p(16.6, .7, .06), p(17.2, .7, .06), p(17.45, 5.1, .06))
    }
    S('bare', 17.7, 26.95, FLOOR + 2.75, FLOOR + 3.45, .03)
    S('plinth', 17.7, 26.95, FLOOR - .4, FLOOR + 1.95, .05)
    S('door', 28.1, 29.7, FLOOR + .3, FLOOR + 3.2, .05)
    W('door', 28.3, 29.7, FLOOR + .6, FLOOR + 3.4, .05)
    if (!mobile) {
      // Recessed corner bay and joints of the precast panels, as far as the photograph shows them.
      for (const [w, s] of [[south, 27.2], [west, 27.3], [south, 14.75]] as [Side, number][]) on(w)('joint', s, s + .06, FLOOR + .2, EDGE, .035)
      for (const w of [south, west]) on(w)('joint', 17.6, 27.2, FLOOR + 4.55, FLOOR + 4.6, .035)
      for (const w of [north, east]) for (let s = 3.7; s < w.length - 1; s += 3.7) on(w)('joint', s, s + .05, WHITE, EDGE, .03)
    }

    // Solar panels in four fields, as in the aerial view of 2025.
    const fields = [[.9, 13.9, -13.9, -4.2], [.9, 13.9, -3.6, 12.6], [-8, .3, -13.9, -4.2], [-13.6, -8.2, -8, -4.2], [-13.6, .3, -3.6, 12.6]]
    for (const [u0, u1, v0, v1] of fields) {
      kit.face('panel', [0, 1, 0], ...g.rect(u0, u1, v0, v1).map(p => lift(p, ROOF + .07)))
      if (mobile) continue
      for (let u = u0 + 1.6; u < u1 - .5; u += 1.6)
        kit.face('white', [0, 1, 0], ...g.rect(u, u + .07, v0 + .1, v1 - .1).map(p => lift(p, ROOF + .09)))
    }

    // V of stained glass behind the altar, on the north-east corner: known from inside, placed by estimate.
    for (const [w, at] of [[north, (t: number) => north.length - t], [east, (t: number) => east.length - t]] as [Side, (t: number) => number][]) {
      const p = (t: number, y: number, d: number): P3 => lift(w.at(at(t), inset + d), FLOOR + y)
      kit.face('panel', [w.out[0], 0, w.out[1]], p(.4, 2.5, .06), p(.4, 9.1, .06), p(6, 9.1, .06))
      bar(kit, 'dark', p(.4, 2.5, .08), p(6, 9.1, .08), .12)
      bar(kit, 'dark', p(.4, 9.1, .08), p(6, 9.1, .08), .12)
      bar(kit, 'dark', p(.4, 2.5, .08), p(.4, 9.1, .08), .12)
      if (!mobile) for (const t of [1.8, 3.2, 4.6]) bar(kit, 'dark', p(t, 2.5 + (t - .4) * 6.6 / 5.6, .08), p(t, 9.1, .08), .07)
    }

    // The pillar at the corner: painted at its foot, rusty collar, and the thin cross above the roof.
    const foot = f.p2(22, .5), top = FLOOR + 9.87
    column(kit, 'white', foot, low(...foot), FLOOR + 2.45, .45, 14)
    column(kit, 'pillar', foot, FLOOR + 2.45, top - .2, .45, 14)
    column(kit, 'rust', foot, top - .2, top, .46, 14)
    column(kit, 'rust', foot, top, ROOF + .15, .17)
    const cross = (y: number, v = 0): P3 => f.p3(22, y, v + .5), head = FLOOR + 13.6, arms = FLOOR + 12.68
    bar(kit, 'rust', cross(ROOF), cross(head), .15)
    bar(kit, 'rust', cross(arms, -1), cross(arms, 1), .15)
    for (const v of [-1.02, 1.02]) bar(kit, 'rust', cross(arms - .15, v), cross(arms + .15, v), .1, .2)
    bar(kit, 'rust', cross(head, -.15), cross(head, .15), .2, .1)
    obstacles.push({ ring: square(foot, .45), top: head })

    // Raised forecourt with a long flight of steps, which the ground swallows from the left.
    const step = (u0: number, u1: number, y: number, v0 = -5.9, v1 = 6.6) => {
      const ring = f.rect(u0, u1, v0, v1)
      kit.walls('riser', ring, low, y)
      kit.cap('tread', ring, y)
      obstacles.push({ ring, top: y, tread: true })
    }
    step(U - 1, 26.6, FLOOR, -8.4, 8.4)
    for (let k = 1; k <= 7; k++) {
      const u = 26.6 + (k - 1) * .34, y = FLOOR - k * .16
      if (Math.min(ground(...f.p2(u, -5.9)), ground(...f.p2(u, 6.6))) > y - .02) break
      step(u, u + .34, y)
    }
    const cheek = f.rect(26.6, 28.3, 6.6, 8.1)
    kit.walls('riser', cheek, low, FLOOR)
    kit.cap('tread', cheek, FLOOR)
    obstacles.push({ ring: cheek, top: FLOOR })

    // Square in front of the steps: three greys in diagonal order, in fields of 1.69 x 1.31 m read on the straightened photograph.
    const du = 1.31, dv = 1.69, tones = [0x8b9094, 0x5a6067, 0x727679].map(c => new THREE.Color(c)), corners: number[] = [], tints: number[] = []
    for (let i = 0; i < 9; i++) for (let j = 0; j < 14; j++) {
      const u = 26.96 + i * du, v = -11.4 + j * dv
      const q = ([[u, v], [u + du, v], [u + du, v + dv], [u, v + dv]] as P2[]).map(([a, b]): P3 => {
        const [x, z] = f.p2(a, b)
        return [x, ground(x, z) + .06, z]
      })
      const tone = tones[(i + 2 * j + 1) % 3], turn = (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) > 0
      for (const k of turn ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { corners.push(...q[k]); tints.push(tone.r, tone.g, tone.b) }
    }
    // One material for the three greys.
    const square3 = new THREE.BufferGeometry()
    square3.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)); square3.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3)); square3.computeVertexNormals()
    const floor = new THREE.Mesh(square3, flagstones(new THREE.MeshLambertMaterial({ vertexColors: true }), f.p2(26.96, -11.4), dir(f, 1, 0)))
    floor.receiveShadow = true

    // Two concrete planters beside the steps and the olive tree by the glass, placed on the photograph.
    const tufts: P2[] = []
    for (const [u, v] of [[29.6, -6.3], [33.2, -6.6]]) {
      const ring = f.rect(u - 1.25, u + 1.25, v - .5, v + .5), [x, z] = f.p2(u, v), y = ground(x, z) + .6
      kit.walls('concrete', ring, low, y)
      kit.cap('soil', ring, y - .01)
      obstacles.push({ ring, top: y })
      for (const k of [-.8, 0, .8]) tufts.push(f.p2(u + k, v))
    }
    let seed = 5
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    addPlants(tufts.map(([x, z]) => plant(x, ground(x, z) + .5, z, kinds.shrub, 8, rand, .9)))
    if (!mobile) addPlants([plant(-1160.4, ground(-1160.4, -3953.9), -3953.9, kinds.olive, 63, rand, 1, 27)])

    const smooth = (c: number) => paint(c, 'smooth')
    const object = kit.build({
      concrete: smooth(0xb9b3a6), bare: smooth(0xc6c8c8), white: smooth(0xd8d6d4), pillar: smooth(0xb4ac9f), joint: smooth(0x918c81), plinth: smooth(0x8d96a6),
      beam: smooth(0x98a09f), edge: smooth(0x5c5550), soffit: smooth(0xa5a393), wood: smooth(0x604438), slat: smooth(0x452e26), rust: smooth(0x6b463b),
      frame: smooth(0x5b615d), dark: smooth(0x30373b), door: smooth(0x5d636b), glass: smooth(0x1b2123), pane: smooth(0xc2ccb9), film: smooth(0x8f9883), lead: smooth(0x7d8088),
      roof: smooth(0x7d838a), panel: smooth(0x35425a), tread: smooth(0x7b7977), riser: smooth(0x5f5c5a), soil: smooth(0x6b5c45),
    })
    object.add(floor)
    return { object, obstacles }
  },
} satisfies Place
