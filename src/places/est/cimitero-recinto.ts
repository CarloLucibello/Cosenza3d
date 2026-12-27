import type { P2 } from '../kit.ts'
import type { Draw } from './cimitero-comune.ts'
import { perimeter } from './cimitero-dati.ts'

// The boundary of the cemetery follows OpenStreetMap. The LiDAR of 2014 shows a steady wall 1.4 to 3.2 m high in a few
// places; elsewhere, hidden by cypresses, the height is estimated at 2.3 m. Where a building or the forecourt of the entrance
// stands on the line, or at the gate of the north-west corner, there is no wall.
const HEIGHT = 2.3, THICK = .4
const measured: [number, number, number][] = [
  [854, -441, 2.2], [802, -356, 2.2], [952, -260, 1.7], [974, -271, 3.2], [1126, -385, 1.6], [1180, -410, 1.7], [1207, -411, 2.3],
  [1268, -456, 2.8], [1287, -475, 2.4], [1088, -562, 1.7], [1068, -553, 1.4], [1034, -446, 1.6], [995, -426, 2.7], [926, -420, 2.9]
]
/** Openings: the forecourt of the main entrance, the gate at the north-west corner and the gap seen in the LiDAR at the south-east. */
const openings: [number, number, number][] = [[1318, -528, 40], [999, -515, 5], [1308, -488, 7]]

const distance = ([x, z]: P2, a: P2, b: P2) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
}
const near = (p: P2, ring: P2[], d: number) => ring.some((a, i) => distance(p, a, ring[(i + 1) % ring.length]) < d)

/** Straight pieces of the line, keeping the corners. */
function simplify(points: P2[], tolerance: number): P2[] {
  if (points.length < 3) return points
  const [a, b] = [points[0], points.at(-1)!]
  let worst = 0, at = 0
  points.forEach((p, i) => { const d = distance(p, a, b); if (d > worst) { worst = d; at = i } })
  if (worst < tolerance) return [a, b]
  return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)]
}

export function recinto({ kit, obstacles, ground, mobile }: Draw, rings: P2[][]) {
  const samples: { p: P2, open: boolean }[] = []
  for (let i = 0; i < perimeter.length; i++) {
    const a = perimeter[i], b = perimeter[(i + 1) % perimeter.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.5))
    for (let k = 0; k < n; k++) {
      const p: P2 = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]
      const open = openings.some(([x, z, r]) => Math.hypot(p[0] - x, p[1] - z) < r) || rings.some(r => near(p, r, 2.4))
      samples.push({ p, open })
    }
  }
  const runs: P2[][] = []
  let current: P2[] = []
  for (const { p, open } of [...samples, ...samples]) {
    if (open) { if (current.length > 3) runs.push(current); current = [] } else current.push(p)
  }
  if (current.length > 3) runs.push(current)
  // The doubled pass started inside a run: keep each run once.
  const seen = new Set<string>(), unique = runs.filter(r => { const key = r[0].join(); if (seen.has(key)) return false; seen.add(key); return true })

  const height = ([x, z]: P2) => {
    let best = HEIGHT, d = 16
    for (const [mx, mz, h] of measured) { const e = Math.hypot(x - mx, z - mz); if (e < d) { d = e; best = h } }
    return best
  }
  for (const run of unique) {
    const line = simplify(run, .35)
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (l < 1) continue
      // Pieces short enough to follow the slope: the top is straight between the ends of each piece.
      const pieces = Math.max(1, Math.ceil(l / (mobile ? 9 : 5.5))), nx = -(b[1] - a[1]) / l * THICK / 2, nz = (b[0] - a[0]) / l * THICK / 2
      for (let k = 0; k < pieces; k++) {
        const p: P2 = [a[0] + (b[0] - a[0]) * k / pieces, a[1] + (b[1] - a[1]) * k / pieces], q: P2 = [a[0] + (b[0] - a[0]) * (k + 1) / pieces, a[1] + (b[1] - a[1]) * (k + 1) / pieces]
        const h = height([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]), up = (x: number, z: number) => ground(x, z) + h
        const side = (s: number): [P2, P2] => [[p[0] + s * nx, p[1] + s * nz], [q[0] + s * nx, q[1] + s * nz]]
        const [p0, q0] = side(1), [p1, q1] = side(-1), low = (x: number, z: number) => ground(x, z) - .7
        // Outer face, inner face and cap; the two ends of a run are closed by the next piece or left open (the gap is a gate).
        const y = (v: P2, extra = 0): number => up(...v) + extra
        kit.face('plaster:d6cebd', [nx, 0, nz], [p0[0], low(...p0), p0[1]], [q0[0], low(...q0), q0[1]], [q0[0], y(q0), q0[1]], [p0[0], y(p0), p0[1]])
        kit.face('plaster:d6cebd', [-nx, 0, -nz], [p1[0], low(...p1), p1[1]], [q1[0], low(...q1), q1[1]], [q1[0], y(q1), q1[1]], [p1[0], y(p1), p1[1]])
        kit.face('plaster:ebe5d6', [0, 1, 0], [p0[0], y(p0), p0[1]], [q0[0], y(q0), q0[1]], [q1[0], y(q1), q1[1]], [p1[0], y(p1), p1[1]])
        const ring: P2[] = [p0, q0, q1, p1]
        obstacles.push({ ring, top: Math.max(y(p0), y(q0)) + .1 })
      }
    }
    // Ends of the run.
    for (const [from, to] of [[line[0], line[1]], [line.at(-1)!, line.at(-2)!]] as [P2, P2][]) {
      const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, nx = -(to[1] - from[1]) / l * THICK / 2, nz = (to[0] - from[0]) / l * THICK / 2
      const h = height(from), y = (x: number, z: number) => ground(x, z) + h
      const e0: P2 = [from[0] + nx, from[1] + nz], e1: P2 = [from[0] - nx, from[1] - nz]
      kit.face('plaster:d6cebd', [-(to[0] - from[0]) / l, 0, -(to[1] - from[1]) / l], [e0[0], ground(...e0) - .7, e0[1]], [e1[0], ground(...e1) - .7, e1[1]], [e1[0], y(...e1), e1[1]], [e0[0], y(...e0), e0[1]])
    }
  }
}
