import type { Point } from './geo.ts'
import { mix, smooth } from './numeri.ts'

// Edge of the terrace and levels on either side of the retaining wall, from the 1 m LiDAR.
export const terraceEdge: [Point, Point] = [[46.7, -86.4], [33.35, -97.2]]
const [a, b] = terraceEdge
const length = Math.hypot(b[0] - a[0], b[1] - a[1])
const u = (b[0] - a[0]) / length, v = (b[1] - a[1]) / length
export const besideTerrace = (x: number, z: number) => x > 28 && x < 54 && z > -108 && z < -78
const local = (x: number, z: number) => [(x - a[0]) * u + (z - a[1]) * v, (z - a[1]) * u - (x - a[0]) * v]

export function terraceStair(x: number, z: number) {
  if (!besideTerrace(x, z)) return false
  const [s, d] = local(x, z)
  return s > -4.5 && s < 0 && d > -7 && d < 3
}

export function terraceGround(x: number, z: number, terrain: number) {
  if (!besideTerrace(x, z)) return terrain
  const [s, d] = local(x, z)
  // The square continues up to the two doorways around the corner, past the end of the terrace.
  const end = smooth((s - length + 4) / 3)
  const weight = smooth(Math.min((s + 5.2) / 2.4, (length + 3.6 - s) / 2.3, (d + 6) / 3, (7 + 2.7 * end - d) / 3))
  const square = 240.35 - .024 * s
  const under = smooth((-d - .7) / 3.8) * smooth((s + 1.6) / 2.8)
  return mix(terrain, Math.min(terrain, mix(square, 245.12, under)), weight)
}
