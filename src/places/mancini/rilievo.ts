import { shapeOf, type BuildingPart } from '../../buildings.ts'
import { mix, type Ground, type Obstacle } from '../../geo.ts'
import { lift, planeHeight, roofBreaks } from '../../roofs.ts'
import type { FacadeKit } from '../facciata.ts'
import type { P2, P3 } from '../kit.ts'

export type Tratto = {
  ground: Ground, k: FacadeKit, obstacles: Obstacle[], part: (id: string) => BuildingPart
}

export const along = (a: P2, b: P2, t: number): P2 => [mix(a[0], b[0], t), mix(a[1], b[1], t)]

export function volume({ ground, k, obstacles }: Tratto, b: BuildingPart, wall: string, roof = 'roof') {
  const { planes, faces, top, bottom, eave } = shapeOf(b, ground)
  const ring = b.ring.flatMap((p, i) => {
    const q = b.ring[(i + 1) % b.ring.length]
    return roofBreaks(p, q, planes).slice(0, -1).map(t => along(p, q, t))
  })
  k.walls(wall, ring, bottom, (x, z) => eave + lift(planes, [x, z]))
  for (const { triangle, plane } of faces)
    k.face(roof, [0, 1, 0], ...triangle.map((p): P3 => [p[0], eave + planeHeight(plane, p), p[1]]))
  obstacles.push({ ring: b.ring, top, edificio: b.edificio })
}
