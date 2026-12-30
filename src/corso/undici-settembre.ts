import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../geo.ts'
import { Kit, frame, paint, type P2 } from '../places/kit.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'

/**
 * Piazza XI Settembre. Trees and benches are the OpenStreetMap nodes, moved 2.6 m to the west: that is how far the aerial view they were drawn on
 * lies from the 2024 orthophoto, where the crowns and the tactile strip along the trunks are. The dehors around the square are in `dehors.ts`.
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
    soil: paint(0x5a5142),
    stone: paint(0xdad2bd, 'stone'), planter: paint(0xe2ddcf, 'smooth'),
    metal: paint(0x2d2f30, 'smooth'), kiosk: paint(0x3f5a4a, 'smooth'),
  })
  return { object, obstacles }
}

export { build }
