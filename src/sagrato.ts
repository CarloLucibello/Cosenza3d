import type { Point } from './geo.ts'

// The steps of San Gaetano and the small square before them, measured on two photographs of 2022 and on the LiDAR at 1 m.
// Local coordinates: x to the right of the middle of the façade, d away from it. The terrain of the city has a point
// every 5 m, too few here: it rose over half of the steps.

export const church = { x: 201.78, z: -134.565, right: [-.8354, .5497] as Point, out: [-.5497, -.8354] as Point }
export const churchLocal = (x: number, z: number): Point => {
  const u = x - church.x, v = z - church.z
  return [u * church.right[0] + v * church.right[1], u * church.out[0] + v * church.out[1]]
}

/** Foot of the wall of the two houses on the left, from the far end to the façade: it bends at the drainpipe between them. */
export const leftHouses: Point[] = [[182.01, -145.2], [198.3, -141.3], [206.6, -137.75]]
const [far, pipe, near0] = leftHouses.map(p => churchLocal(...p))
/** Where that wall stands at distance `d` from the façade. */
export const leftWall = (d: number) => {
  const [a, b] = d < pipe[1] ? [near0, pipe] : [pipe, far]
  return a[0] + (b[0] - a[0]) * (d - a[1]) / (b[1] - a[1])
}

export const landing = 243.86, rise = .1525
/** Edge of tread `i`, from the left end to the right one. Edge 0 is that of the landing. */
export const edge = (i: number): [Point, Point] => [[-.45 + .11 * i, 2.7 + .39 * i], [2.3 + .285 * i, 2 + .25 * i]]
export const treads = 16

// Heights every 1.5 m, in steps of 5 cm above 240 m. Under the steps and the planters the ground stays 40 cm below them.
const west = -9, near = -3, step = 1.5, cols = 15
const heights = [
  '686868686868686868614842322419', '686868686868686867594842332722', '686868686868686868682222222214',
  '686868686868686868682222222214', '686868686868666258532222222216', '686868686259555146413523201918',
  '686868685349444035292324202019', '686868686839342924272623222019', '686868686829243130282625232220',
  '686868682537353432302826242321', '686868686840383634323129262524', '686868686868413937353332302726',
  '686868686868684139373533323027', '686868686868686838363432302927',
].map(row => Array.from({ length: cols }, (_, i) => 240 + Number(row.slice(2 * i, 2 * i + 2)) / 20))
const rows = heights.length, margin = 3

const inset = (x: number, d: number) => Math.min(x - west, west + step * (cols - 1) - x, d - near, near + step * (rows - 1) - d)
/** Where the ground needs more points than one every 5 m. */
export const besideChurch = (x: number, z: number) => {
  const [a, d] = churchLocal(x, z)
  return inset(a, d) > 0 && d > -1
}

export function churchGround(x: number, z: number, terrain: number): number {
  const [a, d] = churchLocal(x, z), t = Math.min(1, inset(a, d) / margin)
  if (t <= 0) return terrain
  const u = (a - west) / step, v = (d - near) / step, i = Math.min(cols - 2, Math.floor(u)), j = Math.min(rows - 2, Math.floor(v)), p = u - i, q = v - j
  const y = (heights[j][i] * (1 - p) + heights[j][i + 1] * p) * (1 - q) + (heights[j + 1][i] * (1 - p) + heights[j + 1][i + 1] * p) * q
  return terrain + (y - terrain) * t * t * (3 - 2 * t)
}
