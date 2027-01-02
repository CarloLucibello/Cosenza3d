import { shapeOf } from '../../buildings.ts'
import type { P2, P3 } from '../kit.ts'
import type { Tratto } from './rilievo.ts'

// Outline of the strips 3c60e7544a9242a1-0:1 and :2 of the survey, which the tent covers.
const southWest: P2 = [-252.26, -974.59], southEast: P2 = [-243.7, -976.04], northEast: P2 = [-249.33, -1009.26], northWest: P2 = [-257.89, -1007.82]

/**
 * The tent of white translucent cloth behind the stone wall along the road, a pitched roof 8.6 × 33.7 m that covers the two strips the LiDAR shows
 * (C3D-EBC330D3, photo 4; the roof panels are in the orthophoto of 2024). Eaves at 4.3 m, ridge at 6.3 m above the ground of the street.
 */
export function tenda({ k, ground, obstacles }: Tratto) {
  const [se, ne, sw, nw] = [southEast, northEast, southWest, northWest]
  const low = Math.min(...[se, ne, sw, nw].map(p => ground(...p))), eave = low + 4.3, ridge = low + 6.3
  obstacles.push({ ring: [sw, se, ne, nw], top: ridge })
  const south: P2 = [(sw[0] + se[0]) / 2, (sw[1] + se[1]) / 2], north: P2 = [(nw[0] + ne[0]) / 2, (nw[1] + ne[1]) / 2]
  const at = ([x, z]: P2, y: number): P3 => [x, y, z]
  // West slope, east slope, and the two gables.
  k.face('tela', [-.5, .8, 0], at(sw, eave), at(south, ridge), at(north, ridge), at(nw, eave))
  k.face('tela', [.5, .8, 0], at(south, ridge), at(se, eave), at(ne, eave), at(north, ridge))
  k.face('tela', [0, 0, 1], at(sw, eave), at(se, eave), at(south, ridge))
  k.face('tela', [0, 0, -1], at(nw, eave), at(north, ridge), at(ne, eave))
  // The two floodlights on the ridge of the tent.
  for (const [p, q] of [[south, north], [north, south]] as [P2, P2][]) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = p[0] + (q[0] - p[0]) * 1.5 / l, z = p[1] + (q[1] - p[1]) * 1.5 / l
    k.prism('faro', [[x - .2, z - .15], [x + .2, z - .15], [x + .2, z + .15], [x - .2, z + .15]], ridge - .1, ridge + .35)
  }
}

/**
 * The stair turret on the ridge of the red-tiled house (C3D-EBC330D3, photo 15): a box of plaster 2.6 × 2.4 m with a window on the side of the road, under a
 * small hip roof of tiles. The ridge is the one the game draws from the roof planes of the survey; the place of the turret is the middle of the roof, read on the photograph.
 */
export function torrino({ k, obstacles, ground, part }: Tratto) {
  // The house is not one of the parts the place replaces: without it (tests build the place with those alone) there is nothing to set the turret on.
  const house = part('3f1d9f09a4f64ef9-0:3')
  if (!house) return
  const x = -188.15, z = -1077.4, w = 1.3, d = 1.2, base = shapeOf(house, ground).top - 1, top = base + 3, apex = top + 1.2
  const ring: P2[] = [[x - w, z - d], [x + w, z - d], [x + w, z + d], [x - w, z + d]]
  k.prism('intonaco', ring, base, top, 'tiles')
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4], mid: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    k.face('tiles', [mid[0] - x, .6, mid[1] - z], [a[0], top, a[1]], [b[0], top, b[1]], [x, apex, z])
  }
  // Window on the west side, towards the road.
  k.face('vetro', [-1, 0, 0], [x - w - .02, top - 2, z - .45], [x - w - .02, top - 2, z + .45], [x - w - .02, top - .8, z + .45], [x - w - .02, top - .8, z - .45])
  obstacles.push({ ring, top: apex, overhead: true })
}
