import type { Ground, Obstacle, Point } from '../geo.ts'
import { portalY, squareLocal, squareWorld } from './plan.ts'
import { heights, rilievo } from './rilievo.ts'

// Piazza Duomo between the facade and the houses, measured on photographs of 2009–2026 and on the LiDAR.
// Local coordinates [a, d] are those of `squareLocal`.

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))

/** The paved slope between the two flights: 5 cm from the LiDAR. It bends down towards the houses on the left. */
export const terrace = (a: number, d: number) =>
  250.2408 - .009 * a - .0471 * d - .0001 * d * d - .012 * Math.max(0, Math.min(a, 12) - 5) ** 2 * ease((d - 9.6) / 3)

/** The flight below the facade, between two sloping walls. */
export const stairs = { from: -10.2, to: 9, start: 4.4, end: 9.6, count: 12, wall: .45 }
export const stairTop = (a: number, k: number) => mix(portalY, terrace(a, stairs.end), k / stairs.count)

/** The seven steps on the side of Corso Telesio: edges of the first riser and of the last, which fades into the street. */
const rise = .139, risers = 7
const first: Point[] = [[10.3, 15.2], [4.3, 23.9], [.3, 28.2], [-4.1, 29.7], [-5.6, 27.2], [-8.2, 19.4], [-8.9, 12.1]]
const last: Point[] = [[11.2, 15.9], [6.4, 25.6], [1.4, 31], [-4.45, 33], [-7.4, 28], [-10.1, 19.8], [-10.7, 12.3]]
/** Width of the paved strip along the first riser drawn with the steps, over a ground that dips below them. */
const lip = 4.2

export interface Column { inner: Point, edges: Point[], outer: Point, top: number, street: number }

const { x: west, z: north, cols, rows, base, digits: alphabet } = rilievo
const digits = (text: string, i: number) => (alphabet.indexOf(text[2 * i]) * alphabet.length + alphabet.indexOf(text[2 * i + 1])) / 100 + base
const survey = heights.map(row => Float32Array.from({ length: cols }, (_, i) => digits(row, i)))
function surveyed(x: number, z: number) {
  const u = Math.min(cols - 1.001, Math.max(0, x - west)), v = Math.min(rows - 1.001, Math.max(0, z - north))
  const i = Math.floor(u), j = Math.floor(v)
  return mix(mix(survey[j][i], survey[j][i + 1], u - i), mix(survey[j + 1][i], survey[j + 1][i + 1], u - i), v - j)
}

function resample(line: Point[], cuts: number[]): Point[] {
  return line.flatMap((p, i) => i === line.length - 1 ? [p]
    : Array.from({ length: cuts[i] }, (_, k): Point => [mix(p[0], line[i + 1][0], k / cuts[i]), mix(p[1], line[i + 1][1], k / cuts[i])]))
}

/** Sections across the steps, from the start on the left of the square to the end on Corso Telesio. */
export const columns: Column[] = (() => {
  const cuts = first.slice(1).map((p, i) => Math.ceil(Math.hypot(p[0] - first[i][0], p[1] - first[i][1]) / 1.6))
  const a = resample(first, cuts), b = resample(last, cuts)
  return a.map((p, i) => {
    const q = b[i], n = Math.hypot(q[0] - p[0], q[1] - p[1]), out: Point = [(q[0] - p[0]) / n, (q[1] - p[1]) / n]
    const outer: Point = [q[0] + .6 * out[0], q[1] + .6 * out[1]]
    return {
      inner: [p[0] - lip * out[0], p[1] - lip * out[1]], outer, top: terrace(...p), street: surveyed(...squareWorld(...outer)),
      edges: Array.from({ length: risers }, (_, k): Point => [mix(p[0], q[0], k / (risers - 1)), mix(p[1], q[1], k / (risers - 1))]),
    }
  })
})()

/** Height of the tread below riser `k`, counted from zero. */
export const treadTop = (c: Column, k: number) => c.top - rise * (k + 1)
/** Treads and risers that stand out of the street at a section. */
export const exposed = (c: Column, k: number) => treadTop(c, k) > c.street - .02

/** Coordinates inside a quadrilateral a-b-c-d, along a-b and across it. */
function inside([a, b, c, d]: Point[], p: Point): Point | null {
  let s = .5, t = .5
  for (let i = 0; i < 6; i++) {
    const x = mix(mix(a[0], b[0], s), mix(d[0], c[0], s), t) - p[0], y = mix(mix(a[1], b[1], s), mix(d[1], c[1], s), t) - p[1]
    const xs = mix(b[0] - a[0], c[0] - d[0], t), ys = mix(b[1] - a[1], c[1] - d[1], t)
    const xt = mix(d[0] - a[0], c[0] - b[0], s), yt = mix(d[1] - a[1], c[1] - b[1], s), det = xs * yt - xt * ys
    if (Math.abs(det) < 1e-9) return null
    s -= (x * yt - xt * y) / det
    t -= (xs * y - x * ys) / det
  }
  return s > -1e-6 && s < 1 + 1e-6 && t > -1e-6 && t < 1 + 1e-6 ? [s, t] : null
}

type Spot = { column: number, along: number, step: number, across: number }
/** Where a point lies among the steps: `step` is −1 on the strip above them, `risers` − 1 outside the last one. */
function locate(p: Point): Spot | null {
  for (let i = 0; i < columns.length - 1; i++) {
    const [m, n] = [columns[i], columns[i + 1]], whole = inside([m.inner, n.inner, n.outer, m.outer], p)
    if (!whole) continue
    const lines = (c: Column) => [c.inner, ...c.edges, c.outer]
    const [u, v] = [lines(m), lines(n)]
    for (let k = 0; k < u.length - 1; k++) {
      const q = inside([u[k], v[k], v[k + 1], u[k + 1]], p)
      if (q) return { column: i, along: q[0], step: k - 1, across: q[1] }
    }
  }
  return null
}

function stepHeight(p: Point): number {
  const spot = locate(p)
  if (!spot) return -Infinity
  if (spot.step < 0) return terrace(...p)
  const [m, n] = [columns[spot.column], columns[spot.column + 1]]
  if (spot.step === risers - 1 || !exposed(m, spot.step) && !exposed(n, spot.step)) return -Infinity
  return mix(treadTop(m, spot.step), treadTop(n, spot.step), spot.along)
}

/** Fronts of the houses, the wall above the lane and the mouths of the streets, in world coordinates. */
export const outline: Point[] = [
  [63.8, 10.2], [61.5, 21.7], [62.9, 26.3], [64.8, 25.8], [68.04, 37.46], [69.35, 37.7], [70.79, 53], [80.05, 56.45], [89.85, 62.9], [94.2, 70.4], [94.9, 71.2], [109.4, 80.9], [113.2, 73.6], [98.4, 64.3],
  [111.2, 44.7], [111.78, 44.72], [113, 42.2], [115.5, 37.7], [117.3, 27.9], [104.8, 26.4], [104.3, 30.8], [95, 30.2], [86.8, 29.4],
  [87.03, 23.22], [70.45, 29.14], [68.7, 21], [68.3, 10.2],
]
/** Centre of the cobbled strip between the two lanes of Corso Telesio, with the height of the street. */
export const lane: Point[] = [[66.8, 8], [65.7, 16], [65.6, 23], [67.4, 29.5], [70.4, 34.8], [72.6, 40.2], [76.8, 46.8], [81, 51], [84.7, 55.2], [90.5, 60.8], [96.6, 66.6], [104, 72], [114, 79]]
export const parapet: Point[] = [[86.8, 29.4], [95, 30.2], [104.3, 30.8], [104.8, 26.4], [117.3, 27.9]]

/** Square behind the wall over the lane, in metres along a stretch and away from it. The survey counts from `clear` metres on. */
const clear = 3.4
export function brink(i: number, s: number, inward: number) {
  const [a, b] = [parapet[i], parapet[i + 1]], n = Math.hypot(b[0] - a[0], b[1] - a[1]), e: Point = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]
  const at = (s: number, k: number): Point => [a[0] + e[0] * s - e[1] * k, a[1] + e[1] * s + e[0] * k]
  // The last stretch starts beside the corner of the wall, the short one before it runs along its strip.
  return { p: at(s, inward), y: surveyed(...(i === 2 ? at(-1.5, clear) : at(i === 3 ? Math.max(clear, s) : s, Math.max(inward, clear)))) }
}

/** How far from the wall its strip goes: enough to hide the drop of the terrain, but not over the steps. */
export function reach(i: number, s: number) {
  let metres = 5.1
  while (metres > 2.7 && stepHeight(squareLocal(...brink(i, s, metres).p)) > -Infinity) metres -= .2
  return metres
}

export function within([x, z]: Point, ring: Point[]) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[j], [c, d] = ring[i]
    if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) hit = !hit
  }
  return hit
}

const margin = 4
export const near = (x: number, z: number) => x > west && x < west + cols - 1 && z > north && z < north + rows - 1

/** The ground of the square: the terrain of the city has a point every 5 m, too few for its slopes. It dips below what is built on it. */
export function squareGround(x: number, z: number, terrain: number): number {
  if (!near(x, z)) return terrain
  const edge = Math.min(x - west, west + cols - 1 - x, z - north, north + rows - 1 - z)
  const p = squareLocal(x, z), [a, d] = p
  // Inside the church and behind its corners the terrain stays as it is.
  const open = ease(edge / margin) * ease((d + 5) / 4)
  if (!open) return terrain
  let y = surveyed(x, z)
  const spot = locate(p)
  if (spot) {
    const [m, n] = [columns[spot.column], columns[spot.column + 1]], street = mix(m.street, n.street, spot.along)
    // At both ends the steps sink into the slope.
    const section = spot.column + spot.along, whole = ease(Math.min(section, columns.length - 1 - section) / 2.4)
    if (spot.step < 0) y = terrace(a, d) - .15 * whole * (1 - ease((lip * (1 - spot.across) - .9) / .5))
    else if (spot.step < risers - 1) {
      const top = mix(treadTop(m, spot.step), treadTop(n, spot.step), spot.along)
      y = mix(y, top > street ? Math.max(street - .15, top - .15) : Math.min(y, street + .1), whole)
    }
  } else if (d > stairs.end && a > first.at(-1)![0] && a < 10 && !beyond(p)) y = mix(terrace(a, d), y, ease((a - 7) / 3))
  if (d < stairs.end && a > stairs.from - .3 && a < stairs.to + .3) y = terrace(a, stairs.end) - .02
  return mix(terrain, y, open)
}

/** Outside the steps, towards the street. */
function beyond(p: Point) {
  return !within(p, [...first, [first.at(-1)![0], 0], [first[0][0], 0]])
}

/** The steps for who walks: one block whose top follows the treads. */
export function stepsObstacle(): Obstacle {
  const local = [...columns.map(c => c.inner), ...columns.map(c => c.edges[risers - 1]).reverse()]
  const tread: Ground = (x, z) => stepHeight(squareLocal(x, z))
  return { ring: local.map(p => squareWorld(...p)), top: Math.max(...columns.map(c => c.top)) + .05, tread }
}
