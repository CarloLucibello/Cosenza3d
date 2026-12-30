import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../geo.ts'
import { Kit, frame, paint, type P2 } from '../places/kit.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'

/**
 * Piazza XI Settembre. Trees and benches are the OpenStreetMap nodes, moved 2.6 m to the west: that is how far the aerial view they were drawn on
 * lies from the 2024 orthophoto, where the crowns and the tactile strip along the trunks are. The dehors along Palazzo Rizzo are in `dehors.ts`.
 * The two kiosks are read from the aerial view of 2025 (no photo): sizes are estimates.
 */
const SHIFT = -2.6
const trees = ([
  [-428.4, -947.4], [-434.6, -946.1], [-440.9, -943.9], [-426.8, -942.8], [-439.1, -939.1], [-425.3, -937.8], [-437.5, -934.3], [-423.6, -932.4], [-429.4, -930.8], [-435.8, -929.2],
  [-420, -918.5], [-425.5, -917.3], [-431.4, -915.5], [-418.2, -912.4], [-429.2, -909.2], [-416.3, -906.7],
  [-427.3, -903.8], [-414.7, -901.2], [-419.8, -899.6], [-425.4, -897.8],
] as P2[]).map(([x, z]): P2 => [x + SHIFT, z + 0.2])
const benches = ([[-425.4, -943.5], [-423.7, -938.3], [-421.8, -933], [-427.8, -931.4], [-434.1, -930], [-418.1, -919], [-423.4, -917.7], [-429.2, -916.4], [-416.3, -913.1], [-414.3, -907.4]] as P2[]).map(([x, z]): P2 => [x + SHIFT, z + 0.2])
const CORSO = 165 // azimuth of the Corso along the square, degrees

type Line = { a: P2, d: P2, n: P2 }
// A line along a facade from `a` to `b`, with the unit normal pointing away from `inside`.
const line = (a: P2, b: P2, inside: P2): Line => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  let n: P2 = [d[1], -d[0]]
  if (n[0] * (inside[0] - a[0]) + n[1] * (inside[1] - a[1]) > 0) n = [-n[0], -n[1]]
  return { a, d, n }
}
const along = ({ a, d, n }: Line, s: number, o = 0): P2 => [a[0] + d[0] * s + n[0] * o, a[1] + d[1] * s + n[1] * o]
const azimuth = ({ d }: Line) => Math.atan2(d[0], -d[1]) * 180 / Math.PI

function build(ground: Ground, _: unknown, mobile = false) {
  const k = new Kit(), obstacles: Obstacle[] = [], rand = random(11092001)
  const y = (p: P2) => ground(...p)
  const box = (m: string, c: P2, w: number, d: number, az: number, h0: number, h1: number) => {
    const r = frame(c[0], c[1], az).rect(-w / 2, w / 2, -d / 2, d / 2), g = y(c)
    k.walls(m, r, g + h0, g + h1); k.cap(m, r, g + h1)
    return r
  }
  const cylinder = (m: string, c: P2, r0: number, r1: number, h0: number, h1: number, sides = 8) =>
    k.add(m, new THREE.CylinderGeometry(r1, r0, h1 - h0, sides, 1), new THREE.Matrix4().makeTranslation(c[0], y(c) + (h0 + h1) / 2, c[1]))

  // Limes with a bare trunk to about 3.5 m and a crown to about 12 m, that grow out of the paving.
  addPlants(trees.map(t => plant(t[0], y(t) + 0.2, t[1], kinds.broadleaf, 115 + Math.floor(rand() * 20), rand, 0.86)))
  for (const t of trees) cylinder('soil', t, 0.75, 0.7, 0, 0.08, 12)
  for (const b of benches) {
    const f = frame(b[0], b[1], CORSO + 90), g = y(b), foot = f.rect(-1.3, 1.3, -0.2, 0.2), top = f.rect(-1.45, 1.45, -0.3, 0.3)
    foot.forEach((p, i) => { const j = (i + 1) % 4, out: P2 = [p[0] + foot[j][0] - 2 * b[0], p[1] + foot[j][1] - 2 * b[1]]; k.face('stone', [out[0], 0, out[1]], [p[0], g, p[1]], [foot[j][0], g, foot[j][1]], [top[j][0], g + 0.48, top[j][1]], [top[i][0], g + 0.48, top[i][1]]) })
    k.cap('stone', top, g + 0.48)
    obstacles.push({ ring: top, top: g + 0.48 })
  }

  // Tables and umbrellas on the other sides of the square.
  const table = (c: P2, az: number) => {
    cylinder('ochre', c, 0.42, 0.42, 0, 0.74, 8)
    if (mobile) return
    for (let i = 0; i < 2; i++) {
      const a = az + 90 + i * 180, q = frame(c[0], c[1], a).p2(0.62, 0)
      box('chair', q, 0.38, 0.38, a, 0, 0.45)
      box('chair', frame(q[0], q[1], a).p2(0.17, 0), 0.04, 0.38, a, 0.45, 0.88)
    }
  }
  const umbrella = (c: P2, az: number, size = 4) => {
    cylinder('metal', c, 0.05, 0.05, 0, 2.7, 5)
    const f = frame(c[0], c[1], az), g = y(c), apex: [number, number, number] = [c[0], g + 3.3, c[1]]
    const corner = (u: number, v: number): [number, number, number] => { const [x, z] = f.p2(u, v); return [x, g + 2.45, z] }
    const q = [corner(-size / 2, -size / 2), corner(size / 2, -size / 2), corner(size / 2, size / 2), corner(-size / 2, size / 2)]
    for (let i = 0; i < 4; i++) k.face('canvas', [0, 1, 0], q[i], q[(i + 1) % 4], apex)
  }
  // Umbrellas in front of the beige palazzo (5a41) and under the south-west corner (UniCredit).
  const beige = line([-397.2, -880.4], [-402, -897.2], [-380, -890])
  umbrella(along(beige, 8.5, 4.4), azimuth(beige), 4.6)
  for (const [ds, o] of [[7.4, 3.4], [9.6, 3.4], [8.5, 5.4]]) table(along(beige, ds, o), azimuth(beige))
  const arm = line([-412.9, -888.6], [-462, -871.3], [-440, -860])
  for (const s of [7, 14, 21]) {
    umbrella(along(arm, s, 3.3), azimuth(arm), 3.8)
    for (const [ds, o] of [[-1, 2.4], [1, 2.4]]) table(along(arm, s + ds, o + 0.6), azimuth(arm))
  }

  // Newsstands: green iron boxes with a pitched cap, from the aerial view.
  const stand = (c: P2, w: number, d: number, az: number, roof: 'pyramid' | 'flat') => {
    const r = box('kiosk', c, w, d, az, 0, 3), g = y(c)
    if (roof === 'flat') k.band('planter', r, g + 3, g + 3.25, 0.25)
    else {
      const apex: [number, number, number] = [c[0], g + 4.3, c[1]]
      r.forEach((p, i) => k.face('planter', [0, 1, 0], [p[0], g + 3, p[1]], [r[(i + 1) % 4][0], g + 3, r[(i + 1) % 4][1]], apex))
    }
    obstacles.push({ ring: r, top: g + (roof === 'flat' ? 3.3 : 4.3) })
    const f = frame(c[0], c[1], az), o = f.p2(0, 1), z0 = f.p2(0, 0), out: P2 = [o[0] - z0[0], o[1] - z0[1]]
    for (let i = 0; i < 3; i++) k.panel('metal', f.p2(-w / 2 + 0.3 + i * (w - 0.6) / 3, d / 2), f.p2(-w / 2 + 0.3 + (i + 0.85) * (w - 0.6) / 3, d / 2), g + 1, g + 2.4, out, 0.05)
  }
  stand([-456, -950], 7, 6.5, 165, 'pyramid')
  stand([-469.5, -948.5], 9.5, 4.8, 165, 'flat')

  const object = k.build({
    ochre: paint(0xc9b98f, 'smooth'), soil: paint(0x5a5142),
    stone: paint(0xdad2bd, 'stone'), planter: paint(0xe2ddcf, 'smooth'), canvas: paint(0xf0e8d2, 'smooth'),
    metal: paint(0x2d2f30, 'smooth'), chair: paint(0x4b4036, 'smooth'), kiosk: paint(0x3f5a4a, 'smooth'),
  })
  return { object, obstacles }
}

export { build }
