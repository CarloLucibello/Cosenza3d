import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../geo.ts'
import { Kit, frame, paint, type P2 } from '../places/kit.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'

/**
 * Piazza XI Settembre. Trees and benches are the OpenStreetMap nodes; the dehors along Palazzo Rizzo, the planters and the umbrellas
 * come from photos of 2016, 2022 and 2026. The two kiosks are read from the aerial view of 2025 (no photo): sizes are estimates.
 */
const trees: P2[] = [
  [-428.4, -947.4], [-434.6, -946.1], [-440.9, -943.9], [-426.8, -942.8], [-439.1, -939.1], [-425.3, -937.8], [-437.5, -934.3], [-423.6, -932.4], [-429.4, -930.8], [-435.8, -929.2],
  [-420, -918.5], [-425.5, -917.3], [-431.4, -915.5], [-418.2, -912.4], [-429.2, -909.2], [-416.3, -906.7],
  [-427.3, -903.8], [-414.7, -901.2], [-419.8, -899.6], [-425.4, -897.8],
]
const benches: P2[] = [[-425.4, -943.5], [-423.7, -938.3], [-421.8, -933], [-427.8, -931.4], [-434.1, -930], [-418.1, -919], [-423.4, -917.7], [-429.2, -916.4], [-416.3, -913.1], [-414.3, -907.4]]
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

  // Bare trunk to about 3.5 m and crown to about 12 m, in a round ochre tub, as in the photos of 2022.
  addPlants(trees.map(t => plant(t[0], y(t) + 0.2, t[1], kinds.broadleaf, 115 + Math.floor(rand() * 20), rand, 0.86)))
  for (const t of trees) cylinder('ochre', t, 1.05, 1.05, 0, 0.45, 12)
  for (const b of benches) box('stone', b, 2.4, 0.55, CORSO, 0, 0.45)

  // Dehors along Palazzo Rizzo: planters with cypresses at the edge, umbrellas and tables against the facade.
  const rizzo = line([-400.4, -905.4], [-411.1, -945], [-380, -925])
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
  const az = azimuth(rizzo)
  for (let s = 7; s < 40; s += 7) {
    const c = along(rizzo, s, 3.4)
    umbrella(c, az)
    for (const [ds, o] of [[-1.1, 0.3], [1.1, 0.3], [0, 1.6]]) table(along(rizzo, s + ds, 3.4 + o), az)
  }
  for (let s = 3.5; s < 40; s += 3.6) {
    const c = along(rizzo, s, 5.9)
    box('planter', c, 1.3, 0.65, az, 0, 0.6)
    for (const d of [-0.3, 0.3]) {
      const [x, z] = along(rizzo, s + d, 5.9)
      k.add('leaf', new THREE.ConeGeometry(0.34, 2.1, 6, 1), new THREE.Matrix4().makeTranslation(x, y(c) + 1.65, z))
    }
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
    trunk: paint(0x5e4c3c, 'smooth'), leaf: paint(0x56783a, 'smooth'), leafLight: paint(0x6b8f46, 'smooth'), ochre: paint(0xd4b560, 'smooth'),
    stone: paint(0xdad2bd, 'stone'), planter: paint(0xe2ddcf, 'smooth'), canvas: paint(0xf0e8d2, 'smooth'),
    metal: paint(0x2d2f30, 'smooth'), chair: paint(0x4b4036, 'smooth'), kiosk: paint(0x3f5a4a, 'smooth'),
  })
  return { object, obstacles }
}

export { build }
