import type { Point } from '../geo.ts'
import { treadTriangle } from '../places/kit.ts'
import { C, type Attrezzi } from './attrezzi.ts'
import type { Vec } from './batch.ts'
import { asse, carreggiata, half } from './terreno.ts'

const stripe = .66, tile = .22

/** The last stretch of the road, level across as in photo 133. The ground beneath is lowered in terreno.ts. */
export function salita({ b, gl, solid, solids, toWorld, base, railing, walls, rng, plants }: Attrezzi) {
  const [start, end] = [asse[0][0], asse.at(-1)![0]]
  const rows = Array.from({ length: 33 }, (_, i) => { const z = start + (end - start) * i / 32, { x, y } = carreggiata(z); return { x, z, y: y + .06 } })
  const P = (r: typeof rows[number], o: number, up = 0): Vec => [r.x + o, r.y + up, r.z]
  const world = ([x, y, z]: Vec): Vec => { const [u, v] = toWorld([x, z]); return [u, base + y, v] }
  const edges = [-half, -stripe - tile, -stripe + tile, stripe - tile, stripe + tile, half]
  rows.slice(1).forEach((q, i) => {
    const p = rows[i]
    edges.slice(1).forEach((c, j) => b.face('cobble', j % 2 ? 0x8f8f8d : 0xd2cdc2, [0, 1, 0], P(p, edges[j]), P(p, c), P(q, c), P(q, edges[j])))
    solids.push(treadTriangle(world(P(p, -half)), world(P(p, half)), world(P(q, half))), treadTriangle(world(P(p, -half)), world(P(q, half)), world(P(q, -half))))
    for (const s of [-1, 1]) {
      const [u, v] = [P(p, s * half), P(q, s * half)], foot = Math.min(gl(u[0] + s * .3, u[2]), gl(v[0] + s * .3, v[2])) - .5
      b.face('rubble', 0xcfc7b5, [s, 0, 0], [u[0], foot, u[2]], [v[0], foot, v[2]], v, u)
    }
  })
  const [p, q] = [rows.filter(r => r.z < -68.9).at(-1)!, rows.find(r => r.z > -68.5)!], band = (o: number, z: number): Vec => [p.x + o, p.y + (q.y - p.y) * (z - p.z) / (q.z - p.z) + .02, z]
  b.face('cobble', 0x8f8f8d, [0, 1, 0], band(-half, -69), band(half, -68.6), band(half, -68.2), band(-half, -68.6))
  // Rope on iron posts above the slope to the east. The low wall of the road ends where photo 133 shows only grass.
  const corda = rows.filter(r => r.z > -75 && r.z < -57.5)
  corda.slice(4).forEach((q, i) => { if (i % 4) return; const p = corda[i]; railing([p.x + half - .25, p.z], [q.x + half - .25, q.z], p.y, .95, 2.2, q.y, [[.55, .018], [.95, .018]], .035, C.steel); solid([[p.x + half - .3, p.z], [q.x + half - .3, q.z], [q.x + half, q.z], [p.x + half, p.z]] as Point[], Math.max(p.y, q.y) + .9) })
  // Thicket on the steep slope beside the rope: its top reaches the edge of the road.
  plants(rows.filter(r => r.z > -76 && r.z < -59).flatMap(r => [1.5, 3.4].map((o): [number, number, number] => {
    const x = r.x + half + o + rng() * .8, z = r.z + rng() * .8
    return [x, z, Math.max(8, Math.min(48, 10 * (r.y - gl(x, z) + .1 - .3 * rng())))]
  })))
  const muro = rows.filter(r => r.z < -78)
  muro.slice(1).forEach((q, i) => {
    const p = muro[i], ring: Point[] = [[p.x - half - .5, p.z], [p.x - half, p.z], [q.x - half, q.z], [q.x - half - .5, q.z]], top = Math.max(p.y, q.y) + .45
    walls('rubble', 0xe4ded0, ring, r => gl(...r) - .45, top)
    b.face('rubble', 0xe4ded0, [0, 1, 0], ...ring.map(([x, z]): Vec => [x, top, z]))
    solid(ring, top)
  })
}
