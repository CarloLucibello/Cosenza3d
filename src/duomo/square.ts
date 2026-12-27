import { Builder, Frame, type V3 } from './build.ts'
import type { G } from './church.ts'
import { front, portalY, squareLocal, squareWorld } from './plan.ts'
import { brink, columns, exposed, parapet, reach, stairs, stairTop, stepsObstacle, terrace, treadTop } from './piazza.ts'
import { random, type Obstacle, type Point } from '../geo.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'

type Tint = [number, number, number]
const WHITE: Tint = [1, 1, 1], TREAD: Tint = [.27, .262, .245], RISER: Tint = [.12, .115, .095], EDGE: Tint = [.2, .197, .195]
const WALL: Tint = [.2, .185, .15], COPING: Tint = [.1, .1, .075]
const nosing = .22

/** The two flights and what stands on the square, in the frame of the facade. The ground itself is drawn by the terrain. */
export function addSquare(b: Builder, g: G): Obstacle[] {
  const c = Math.cos(front.turn), s = Math.sin(front.turn), frame = new Frame([front.u, front.v], [c, s], [s, -c])
  b.frame = frame
  const obstacles: Obstacle[] = [], up: V3 = [0, 1, 0], y = (height: number) => height - portalY
  const ring = (points: Point[]) => points.map((p): Point => { const [u, , v] = frame.p([p[0], 0, p[1]]); return [u, v] })
  const ground = (a: number, d: number) => { const [u, , v] = frame.p([a, 0, d]); return g(u, v) }

  // Upper flight: the landing in front of the portals and twelve steps.
  const { from, to, start, end, count } = stairs, going = (end - start) / count
  const flat = (a0: number, a1: number, d0: number, d1: number, y0: number, y1: number, tint: Tint) =>
    b.quad('slabs', up, [a0, y0, d0], [a1, y1, d0], [a1, y1, d1], [a0, y0, d1], tint)
  flat(from, to, 0, start, 0, 0, TREAD)
  obstacles.push({ ring: ring([[from, 0], [to, 0], [to, start], [from, start]]), top: 0, tread: () => 0 })
  for (let k = 0; k < count; k++) {
    const d0 = start + going * k, d1 = d0 + going, high = [y(stairTop(from, k)), y(stairTop(to, k))], low = [y(stairTop(from, k + 1)), y(stairTop(to, k + 1))]
    b.quad('slabs', [0, 0, 1], [from, low[0] - .02, d0], [to, low[1] - .02, d0], [to, high[1], d0], [from, high[0], d0], RISER)
    if (k === count - 1) break
    flat(from, to, d0, d1, low[0], low[1], TREAD)
    const height = (x: number, z: number) => stairTop(squareLocal(x, z)[0], k + 1) - portalY
    obstacles.push({ ring: ring([[from, d0], [to, d0], [to, d1], [from, d1]]), top: Math.max(...low), tread: height })
  }

  // The walls on its sides come out of the facade level and then follow the steps.
  for (const [a, side] of [[from, -1], [to, 1]] as const) {
    const w = side * stairs.wall, foot = terrace(a, end)
    const profile: Point[] = [[.2, .42], [start - .4, .42], [end + .15, y(foot) + .78], [end + .5, y(foot) + .62]]
    const bottom = (d: number) => Math.min(ground(a + w * 3, d), y(foot)) - .5
    for (let i = 0; i < profile.length - 1; i++) {
      const [d0, h0] = profile[i], [d1, h1] = profile[i + 1], mid = .06
      for (const [at, out] of [[a, -side], [a + w, side]]) b.quad('slabs', [out, 0, 0], [at, bottom(d0), d0], [at, bottom(d1), d1], [at, h1 - mid, d1], [at, h0 - mid, d0], WALL)
      // Rounded coping.
      for (const [p, q, h] of [[a, a + w / 2, -side], [a + w / 2, a + w, side]] as const) {
        const [m0, m1] = h === -side ? [mid, 0] : [0, mid]
        b.quad('slabs', [h * .3, 1, 0], [p, h0 - m0, d0], [q, h0 - m1, d0], [q, h1 - m1, d1], [p, h1 - m0, d1], COPING)
      }
      obstacles.push({ ring: ring([[a, d0], [a + w, d0], [a + w, d1], [a, d1]]), top: Math.max(h0, h1) })
    }
    const [d, h] = profile.at(-1)!
    b.quad('slabs', [0, 0, 1], [a, bottom(d), d], [a + w, bottom(d), d], [a + w, h - .06, d], [a, h - .06, d], WALL)
  }

  // Lower flight: a strip of the square above it, then treads of cobbles behind a stone edge.
  const at = ([a, d]: Point, height: number): V3 => [a, y(height), d]
  const toward = (p: Point, q: Point, metres: number): Point => {
    const n = Math.max(metres, Math.hypot(q[0] - p[0], q[1] - p[1]))
    return [p[0] + (q[0] - p[0]) * metres / n, p[1] + (q[1] - p[1]) * metres / n]
  }
  for (let i = 0; i < columns.length - 1; i++) {
    const m = columns[i], n = columns[i + 1]
    const [e, h] = [m.edges[0], n.edges[0]], [p, q] = [toward(e, m.inner, nosing), toward(h, n.inner, nosing)]
    const middle = (k: Point, l: Point): Point => [(k[0] + l[0]) / 2, (k[1] + l[1]) / 2], raised = (k: Point) => at(k, terrace(...k) + .006)
    const [r, t] = [middle(p, m.inner), middle(q, n.inner)]
    b.quad('cobbles', up, raised(m.inner), raised(n.inner), raised(t), raised(r), WHITE)
    b.quad('cobbles', up, raised(r), raised(t), raised(q), raised(p), WHITE)
    b.quad('slabs', up, raised(p), raised(q), at(h, n.top + .006), at(e, m.top + .006), EDGE)
    const out: V3 = [m.outer[0] - m.inner[0], 0, m.outer[1] - m.inner[1]], count = m.edges.length
    for (let k = 0; k < count; k++) {
      if (k && !exposed(m, k - 1) && !exposed(n, k - 1)) break
      const top = (c: typeof m) => k ? treadTop(c, k - 1) : c.top + .006
      const [a0, a1] = [m.edges[k], n.edges[k]]
      b.quad('slabs', out, at(a0, treadTop(m, k) - .02), at(a1, treadTop(n, k) - .02), at(a1, top(n)), at(a0, top(m)), RISER)
      if (k === count - 1 || !exposed(m, k) && !exposed(n, k)) continue
      const [b0, b1] = [m.edges[k + 1], n.edges[k + 1]], [c0, c1] = [toward(b0, a0, nosing), toward(b1, a1, nosing)]
      const [y0, y1] = [treadTop(m, k), treadTop(n, k)]
      b.quad('cobbles', up, at(a0, y0), at(a1, y1), at(c1, y1), at(c0, y0), WHITE)
      b.quad('slabs', up, at(c0, y0), at(c1, y1), at(b1, y1), at(b0, y0), EDGE)
    }
  }
  const steps = stepsObstacle(), tread = steps.tread as (x: number, z: number) => number
  obstacles.push({
    ring: ring([...columns.map(k => k.inner), ...columns.map(k => k.edges.at(-1)!).reverse()]), top: y(steps.top),
    tread: (x, z) => tread(x, z) - portalY,
  })

  // Edge of the square along the wall over the lane.
  for (const i of [0, 1, 3]) {
    const length = Math.hypot(parapet[i + 1][0] - parapet[i][0], parapet[i + 1][1] - parapet[i][1]), n = Math.ceil(length / 2)
    // The stretches overlap, and the second goes on past the corner where the wall turns away from the square.
    const [from, to] = [i ? -.3 : -2.4, length + (i === 1 ? 5.1 : .3)]
    for (let j = 0; j < n; j++) {
      const corner = (s: number, inward: number) => { const q = brink(i, s, inward); return at(squareLocal(...q.p), q.y + .006) }
      const [s, t] = [from + (to - from) * j / n, from + (to - from) * (j + 1) / n]
      for (const [o0, o1, p1] of [[0, 2.6, 2.6], [2.6, reach(i, s), reach(i, t)]]) b.quad('cobbles', up, corner(s, o0), corner(t, o0), corner(t, p1), corner(s, o1), WHITE)
    }
  }

  // Two shrubs in pots beside the main portal.
  const rand = random(593)
  for (const a of [-4.6, 4.6]) {
    const d = 1.35, pot = (r: number, h: number, i: number): V3 => [a + r * Math.cos(i * Math.PI / 8), h, d + r * Math.sin(i * Math.PI / 8)]
    for (let i = 0; i < 16; i++) b.quad('dark', [Math.cos(i * Math.PI / 8), 0, Math.sin(i * Math.PI / 8)], pot(.24, 0, i), pot(.24, 0, i + 1), pot(.34, .42, i + 1), pot(.34, .42, i), 0x5d4a3c)
    const [x, z] = squareWorld(a, d)
    obstacles.push({ ring: Array.from({ length: 8 }, (_, i): Point => { const [u, , v] = frame.p(pot(.34, 0, 2 * i)); return [u, v] }), top: .42 })
    addPlants([plant(x, portalY + .3, z, kinds.shrub, 9, rand, .8)])
  }
  b.frame = null
  return obstacles
}
