import { random } from '../../geo.ts'
import { addPlants, kinds, plant, type Plant } from '../../vegetation.ts'
import type { P2 } from '../kit.ts'
import type { Tratto } from './rilievo.ts'

const square = ([x, z]: P2, r: number): P2[] => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]

/**
 * A tree planted after the survey of 2024, 3 to 4 m high and with a thin crown, held by a wooden stake. A tree of the survey within
 * 1.2 m of it is the same tree and gives way (`forest()` in src/vegetation.ts).
 */
function giovane({ k, ground, obstacles }: Tratto, rand: () => number, [x, z]: P2, h = 3.3): Plant {
  const y = ground(x, z)
  k.prism('legno', square([x + .2, z], .022), y - .05, y + h * .5)
  obstacles.push({ ring: square([x + .2, z], .03), top: y + h * .5 })
  return plant(x, y - .05, z, kinds.broadleaf, Math.round(h * 10), rand, .7, Math.round(h * 2.7))
}

export function verde(t: Tratto) {
  const rand = random(7141), trees: Plant[] = []
  // The lawn in front of the arcade of via del Tigrai: the survey has full crowns where the photographs show bare saplings
  // (C3D-3DE0B9FF, photos 3, 4 and 5).
  for (const at of [[-242.3, -1129], [-244.8, -1138.3]] as P2[]) trees.push(giovane(t, rand, at, 3.4))
  // In front of the tower of via Cesare Marini, two on the pavement, at both ends of the front (C3D-EBC330D3, photo 14).
  for (const at of [[-251.2, -1048], [-254.5, -1068.2]] as P2[]) trees.push(giovane(t, rand, at, 3.6))
  // Along the east pavement of viale Mancini beside the workshops: one every 8 m in a pit of soil (C3D-71F8A555, photo 6).
  for (let z = -1262; z > -1320; z -= 8.2) {
    const a = (z + 1388) / 282, x = -282 + 50 * a
    trees.push(giovane(t, rand, [x + 5.2 * .9847, z - 5.2 * .1746], 4.2))
  }
  // Trees of the survey that the new concrete wall, the curved wall and the strips of gravel would take away: the photographs show them, so they are set by hand
  // where they were. [x, z, kind, height in m, crown radius in m]
  for (const [x, z, kind, h, r] of [
    [-279.5, -1225.5, 0, 9, 4.42], [-277.75, -1214.75, 0, 8.6, 3.84], [-275.5, -1204.25, 3, 5.8, 2.42], [-274.25, -1194, 0, 7.1, 3.07],
    [-272.75, -1183.5, 3, 7.3, 3.34], [-271, -1174.25, 3, 6.7, 2.98], [-261.75, -1184, 0, 11.4, 5.53], [-226, -1040, 3, 6.8, 2.98], [-255.5, -1198.5, 0, 6.3, 2.61],
  ]) trees.push(plant(x, t.ground(x, z) - .1, z, kind, Math.round(h * 10), rand, 1, Math.round(r * 10)))
  addPlants(trees)
}
