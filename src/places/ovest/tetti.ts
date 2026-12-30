import type { BuildingPart } from '../../buildings.ts'
import type { Obstacle, Point } from '../../geo.ts'
import { planeHeight, roofTriangles, type Plane } from '../../roofs.ts'
import type { Kit, P3 } from '../kit.ts'

// A modelled footprint with the roof planes that scripts/ovest.py measured on the LiDAR, one set for each part.
export type Part = { ring: Point[], holes?: Point[][], roof: Plane[] }
export type Surveyed = BuildingPart & { parts?: Part[] }

const inside = (ring: Point[], x: number, z: number) => ring.reduce((on, [ax, az], i) => {
  const [bx, bz] = ring[(i + 1) % ring.length]
  return (az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az) ? !on : on
}, false)

function distance(ring: Point[], x: number, z: number) {
  return Math.min(...ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(x - ax - dx * t, z - az - dz * t)
  }))
}

/** The measured roof of a building, or null if the data has none. Heights are absolute. */
export function measuredRoof(b: Surveyed, base: number) {
  if (!b.parts?.length) return null
  const parts = b.parts.map(({ ring, holes, roof }) => {
    const [x0, z0] = ring[0]
    const planes = roof.map(([a, c, d]): Plane => [a, c, d - a * x0 - c * z0])
    return { ring, holes: holes ?? [], planes, flat: planes.length === 1 && !planes[0][0] && !planes[0][1] }
  })
  const heightIn = (planes: Plane[], x: number, z: number) => Math.min(...planes.map(p => planeHeight(p, [x, z])))
  const at = (x: number, z: number) => {
    const part = parts.find(p => inside(p.ring, x, z) && !p.holes.some(h => inside(h, x, z)))
      ?? parts.reduce((best, p) => distance(p.ring, x, z) < distance(best.ring, x, z) ? p : best)
    return heightIn(part.planes, x, z)
  }
  const tops = parts.map(p => Math.max(...roofTriangles(p.ring, p.holes, p.planes).flatMap(t => t.triangle.map(q => heightIn(p.planes, ...q)))))
  const dense = (step = 1.5): Point[] => b.ring.flatMap(([ax, az], i) => {
    const [bx, bz] = b.ring[(i + 1) % b.ring.length], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step))
    return Array.from({ length: n }, (_, k): Point => [ax + (bx - ax) * k / n, az + (bz - az) * k / n])
  })
  // The eaves are the roof line along most of the outline: low annexes and gables do not count.
  const sides = dense(2).map(([x, z]) => at(x, z)).filter(h => h - base > 5).sort((p, q) => p - q)
  const eave = sides.length ? sides[Math.floor(sides.length * .3)] : Math.min(...tops)
  return {
    at, eave, top: Math.max(...tops), parts, dense,
    /** Roof surfaces: `flat` for the level ones, `pitched` for the others. */
    faces(kit: Kit, flat: string, pitched: string) {
      for (const p of parts) for (const { plane, triangle } of roofTriangles(p.ring, p.holes, p.planes))
        kit.face(p.flat ? flat : pitched, [0, 1, 0], ...triangle.map(([x, z]): P3 => [x, planeHeight(plane, [x, z]), z]))
    },
    /** One collision for each part, as high as its highest point. */
    obstacles(): Obstacle[] {
      return parts.map((p, i) => ({ ring: p.ring, holes: p.holes.length ? p.holes : undefined, top: tops[i] + .2 }))
    },
  }
}
