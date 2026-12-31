import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'

// Agenzia delle Entrate behind the PalaFerraro: two wings of blue glass around an octagonal tower of pink brick, with a white grid in front of
// the glass, on a pink ground floor. Fronts, storeys and tower are measured on two photographs of 2009 (from the car park and from the stadium),
// whose poses rest on the roofs of the LiDAR; the fronts towards the courtyard and the north are not seen and repeat the glass.
// u runs along the southern wing (azimuth 77.6), v towards the south.
const f = frame(-398.5, -3568, 77.6)
const G = 195.7, PODIUM = G + 6.9, TOP = G + 24.25, STOREY = 3.42, GRID = G + 19.57
/** Front of the glass on the west and on the south, end of the western wing. */
const WEST = -6.3, SOUTH = 6.2, NORTH = -75.9, EAST = 41.2
const BASE: P2[] = [[-426.2, -3647], [-411.5, -3580.2], [-407.9, -3581], [-406.3, -3574], [-404, -3570.3], [-402.8, -3565.2], [-399.1, -3562.3], [-390.9, -3562.9], [-383.4, -3564.6],
  [-382.5, -3560.7], [-348.3, -3568.3], [-350.2, -3577.2], [-358.2, -3575.4], [-360.4, -3582.4], [-384.7, -3577], [-386.1, -3577.9], [-394.3, -3582.7], [-408.3, -3642.6], [-415.3, -3641.2], [-417, -3649]]

export default {
  name: 'Agenzia delle Entrate',
  replace: ['01ba7bee3f8f45ae-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const low = (x: number, z: number) => ground(x, z) - 1
    const dir = (du: number, dv: number): P3 => { const [x, z] = f.p2(0, 0), [a, b] = f.p2(du, dv); return [a - x, 0, b - z] }
    const box = (m: string, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, top = m) => {
      const r = f.rect(u0, u1, v0, v1)
      kit.walls(m, r, y0, y1); kit.cap(top, r, y1); kit.cap(m, r, y0, [], true)
    }

    // Glass volume with the corners cut beside the tower.
    const glass: P2[] = [[WEST, NORTH], [WEST, -5.8], [-4.4, -3.9], [2, 0], [2, 4.4], [3.8, SOUTH], [EAST - 1, SOUTH], [EAST, SOUTH - 1], [EAST, -7], [6.7, -7], [6.7, NORTH]]
    const body = glass.map(p => f.p2(...p))
    kit.walls('glass', body, PODIUM - .1, TOP - .7)
    kit.walls('dusk', body, TOP - .7, TOP)
    kit.cap('roof', body, TOP - .05)
    obstacles.push({ ring: body, top: TOP })

    /** Point of a front: along it, height, metres in front of the glass. */
    type Front = { at: (s: number, y: number, d: number) => P3, out: P3, from: number, to: number }
    const west: Front = { at: (s, y, d) => f.p3(WEST - d, y, s), out: dir(-1, 0), from: NORTH, to: -5.8 }
    const south: Front = { at: (s, y, d) => f.p3(s, y, SOUTH + d), out: dir(0, 1), from: 3.8, to: EAST - 1 }
    const end: Front = { at: (s, y, d) => f.p3(s, y, NORTH - d), out: dir(0, -1), from: WEST, to: 6.7 }
    const court: Front = { at: (s, y, d) => f.p3(6.7 + d, y, s), out: dir(1, 0), from: NORTH, to: -7 }
    const back: Front = { at: (s, y, d) => f.p3(s, y, -7 - d), out: dir(0, -1), from: 6.7, to: EAST }
    const side: Front = { at: (s, y, d) => f.p3(EAST + d, y, s), out: dir(1, 0), from: -7, to: SOUTH - 1 }
    const quad = (w: Front, m: string, s0: number, s1: number, y0: number, y1: number, d: number) => kit.face(m, w.out, w.at(s0, y0, d), w.at(s1, y0, d), w.at(s1, y1, d), w.at(s0, y1, d))
    let seed = 7
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
    // Bars of the curtain wall, 1.075 x 1.15 m, and the panes that are lit, open or have their blinds down.
    for (const w of [west, south, end, court, back, side]) {
      const seen = w === west || w === south, step = mobile ? 4.3 : 1.075, rise = mobile ? STOREY : STOREY / 3
      for (let s = w.from + step; s < w.to - .2; s += step) quad(w, 'bar', s - .035, s + .035, PODIUM, TOP, .03)
      for (let y = TOP - .02; y > PODIUM; y -= rise) quad(w, 'bar', w.from, w.to, y - .06, y, .035)
      if (mobile) continue
      const n = Math.floor((w.to - w.from) / step)
      for (let i = 0; i < n; i++) for (let floor = 0; floor < 5; floor++) {
        const r = rand(), y = TOP - 2.4 - floor * STOREY
        if (r < (seen ? .13 : .07)) quad(w, r < .04 ? 'sky' : 'blind', w.from + (i + .06) * step, w.from + (i + .94) * step, y - rise + .1, y - .08, .025)
      }
    }

    /** White grid standing a metre in front of the glass: posts 4.3 m apart and a beam at every floor. */
    const lattice = (w: Front, first: number, pitch: number, posts: number, before: number) => {
      const d0 = .15, d1 = 1, last = first + (posts - 1) * pitch + .7, bar = (s0: number, s1: number, y0: number, y1: number) => {
        quad(w, 'white', s0, s1, y0, y1, d1)
        const [a, b] = [w.at(0, 0, 0), w.at(1, 0, 0)], along: P3 = [b[0] - a[0], 0, b[2] - a[2]]
        kit.face('white', along, w.at(s1, y0, d0), w.at(s1, y0, d1), w.at(s1, y1, d1), w.at(s1, y1, d0))
        kit.face('white', [-along[0], 0, -along[2]], w.at(s0, y0, d0), w.at(s0, y0, d1), w.at(s0, y1, d1), w.at(s0, y1, d0))
        kit.face('white', [0, 1, 0], w.at(s0, y1, d0), w.at(s1, y1, d0), w.at(s1, y1, d1), w.at(s0, y1, d1))
        kit.face('white', [0, -1, 0], w.at(s0, y0, d0), w.at(s1, y0, d0), w.at(s1, y0, d1), w.at(s0, y0, d1))
      }
      for (let i = 0; i < posts; i++) bar(first + i * pitch, first + i * pitch + .7, PODIUM, GRID - .02)
      for (let k = 0; k < 5; k++) bar(first - before - .02, last + (w === west ? .45 : 0), Math.max(PODIUM, GRID - k * STOREY - .62), GRID - k * STOREY + (k ? 0 : .01))
      const [a, b, c, e] = [w.at(first, 0, 0), w.at(last, 0, 0), w.at(last, 0, d1), w.at(first, 0, d1)]
      obstacles.push({ ring: [a, b, c, e].map(p => [p[0], p[2]] as P2), top: GRID })
    }
    lattice(west, -70.86, 4.3, 17, 0)
    lattice(south, 1.6, 4.22, 9, .6)

    // Pink ground floor. Its openings are hidden by the trees in both photographs.
    kit.walls('pink', BASE, low, PODIUM)
    kit.cap('roof', BASE, PODIUM - .05)
    kit.walls('stripe', BASE.map(([x, z]) => [x, z] as P2), PODIUM - .35, PODIUM + .02)
    obstacles.push({ ring: BASE, top: PODIUM })

    // Octagonal tower with pale courses at every floor, one column of windows and a two-tier metal roof.
    const eight = (r: number) => Array.from({ length: 8 }, (_, i): P2 => { const a = (16 + 45 * i) * Math.PI / 180; return f.p2(.5 + r * Math.cos(a), -.8 + r * Math.sin(a)) })
    const wall = eight(6.65), EAVE = G + 26.4
    kit.walls('pink', wall, low, EAVE)
    if (!mobile) for (let k = 0; k < 6; k++) for (const y of [25.65, 23.75]) kit.walls('stripe', eight(6.67), G + y - k * STOREY - .17, G + y - k * STOREY + .17)
    const tier = (r0: number, y0: number, r1: number, y1: number, m: string) => {
      const a = eight(r0), b = eight(r1), [cx, cz] = f.p2(.5, -.8)
      a.forEach((p, i) => {
        const j = (i + 1) % 8, q = a[j], out: P3 = [(p[0] + q[0]) / 2 - cx, 3, (p[1] + q[1]) / 2 - cz]
        kit.face(m, out, [p[0], y0, p[1]], [q[0], y0, q[1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]])
        if (!mobile) for (let t = .1; t < 1; t += .16) {
          const at = (t: number, k: number, lift: number): P3 => [(p[0] + (q[0] - p[0]) * t) * (1 - k) + (b[i][0] + (b[j][0] - b[i][0]) * t) * k, y0 + (y1 - y0) * k + lift, (p[1] + (q[1] - p[1]) * t) * (1 - k) + (b[i][1] + (b[j][1] - b[i][1]) * t) * k]
          kit.face('seam', out, at(t, 0, .03), at(t + .014, 0, .03), at(t + .014, .98, .03), at(t, .98, .03))
        }
      })
    }
    tier(6.95, EAVE, 5, G + 27.7, 'metal'); tier(5.1, G + 27.7, .12, G + 29.9, 'metal')
    kit.cap('metal', eight(6.95), EAVE, [], true)
    {
      // The windows stand on the face towards the south-west.
      const [p, q] = [wall[3], wall[2]], n: P3 = [(p[0] + q[0]) / 2 - f.p2(.5, -.8)[0], 0, (p[1] + q[1]) / 2 - f.p2(.5, -.8)[1]]
      const at = (t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
      for (let k = 0; k < 6; k++) kit.panel('dusk', at(.44), at(.55), G + 24.2 - k * STOREY, G + 25.25 - k * STOREY, [n[0], n[2]], .06)
    }
    obstacles.push({ ring: wall, top: EAVE }, { ring: eight(3), top: G + 28.8 })

    // Lift housings and machines on the western roof, in the order of the photographs; depth from the LiDAR.
    for (const [a, b, m] of [[-59.8, -55.3, 'pink'], [-53.6, -49, 'pink'], [-47.8, -40.9, 'plant'], [-39.5, -32.7, 'plant'], [-31.2, -24.4, 'plant'], [-21.2, -13.4, 'pink']] as [number, number, string][]) {
      box(m, -1.2, 2, a, b, TOP - .1, G + 26.2, m === 'pink' ? 'roof' : m)
      if (m === 'plant' && !mobile) for (let v = a + .5; v < b; v += .75) box('white', -1.27, -1.2, v, v + .08, TOP, G + 26.1)
      obstacles.push({ ring: f.rect(-1.2, 2, a, b), top: G + 26.2 })
    }
    box('pink', 14, 20, -2.5, 2.5, TOP - .1, G + 27, 'roof'); box('pink', 25, 31, -2.5, 2.5, TOP - .1, G + 27.7, 'roof')

    return { object: kit.build({
      glass: paint(0x2b4d62, 'smooth'), dusk: paint(0x2a3b47, 'smooth'), bar: paint(0x61798a, 'smooth'), blind: paint(0x5e8076, 'smooth'), sky: paint(0x9dbccd, 'smooth'),
      white: paint(0xf0eee8, 'smooth'), pink: paint(0xd6ab99, 'smooth'), stripe: paint(0xd3c2b1, 'smooth'), metal: paint(0x5f5a58, 'smooth'), seam: paint(0x4a4644, 'smooth'),
      roof: paint(0x9a958c, 'smooth'), plant: paint(0xa9adac, 'smooth'),
    }), obstacles }
  },
} satisfies Place
