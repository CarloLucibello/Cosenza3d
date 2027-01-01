import type { P2, P3 } from '../kit.ts'
import { pavement, ribbon, type Slab } from '../../corso/paving.ts'
import { random } from '../../geo.ts'
import { up, type Site } from './stazione-casali-comune.ts'

// OpenStreetMap railway=narrow_gauge (gauge 950 mm).
const drawn = {
  principale: [[546.6, 75.2], [561.0, 97.8], [572.1, 110.6], [598.6, 135.3], [623.2, 157.5], [634.9, 166.8], [652.2, 179.5], [668.1, 190.5],
    [685.3, 199.5], [708.6, 209.3], [728.6, 215.7], [746.7, 221.4], [762.3, 225.3], [777.1, 228.0], [811.2, 231.9], [818.8, 232.7],
    [852.2, 236.1], [858.0, 236.6], [890.3, 239.7], [920.2, 243.7], [934.0, 246.0], [945.1, 248.5], [961.4, 253.2]],
  binario1: [[546.6, 75.2], [565.2, 98.7], [574.8, 109.1], [583.2, 117.5], [596.1, 128.0], [681.2, 187.6], [693.4, 194.8], [710.9, 204.2],
    [726.4, 210.5], [744.3, 216.4], [761.5, 220.1], [818.8, 232.7]],
  binario2: [[598.6, 135.3], [613.6, 146.1], [634.1, 161.0], [657.5, 178.0], [672.4, 187.9], [685.7, 195.3], [702.5, 204.3], [728.6, 215.7]],
  scalo: [[680.7, 183.0], [697.9, 192.0], [707.0, 196.2], [722.9, 202.6], [797.4, 222.2], [811.1, 225.1], [832.4, 231.6], [858.0, 236.6]],
  raccordo: [[811.1, 225.1], [826.6, 228.4], [898.4, 235.7]],
} satisfies Record<string, P2[]>
export type Line = keyof typeof drawn

/** Metres towards the south-west between those lines and the tracks that the LiDAR shows: the ground falls in a trough along each of them.
 *  The siding also passes beside the loading dock, not through it. */
const slip: Record<Line, [station: number, shed: number]> = { principale: [1.1, 1.1], binario1: [2, 1.1], binario2: [1.5, 1.1], scalo: [1.1, 1.1], raccordo: [0, 0] }
const between = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c) }
export const lines = Object.fromEntries(Object.entries(drawn).map(([name, points]) => {
  const [a, b] = slip[name as Line]
  // Every few metres, so that the shift grows and fades along the line and not at its corners.
  const dense = points.flatMap((p, i): P2[] => { const q = points[i + 1]; if (!q) return [p as P2]; const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 9); return Array.from({ length: n }, (_, k): P2 => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]) })
  return [name, dense.map(([x, z]): P2 => { const dock = name === 'scalo' ? 4.4 * Math.exp(-(((x - 747) / 24) ** 2)) : 0, d = (a + (b - a) * between((x - 670) / 40) + dock) * between((x - 575) / 40) * (1 - between((x - 790) / 60)); return [x - .589 * d, z + .808 * d] })]
})) as Record<Line, P2[]>

/** Metres to skip after the first vertex, where the viaduct ends, and the easternmost x of the modelled stretch. */
const reach: Partial<Record<Line, [number, number]>> = { principale: [4.6, 960], binario1: [4.6, Infinity] }
/** Level crossing of via Monsignor Selis. The rails run flush in the road over this half length, without ballast. */
export const crossing: P2 = [920.2, 243.7]
const flush = 3.6

const gauge = .95, railWidth = .065

function clip(points: P2[], xmax: number) {
  const out: P2[] = []
  for (const [i, p] of points.entries()) {
    if (p[0] <= xmax) { out.push(p); continue }
    const a = points[i - 1], t = (xmax - a[0]) / (p[0] - a[0])
    out.push([xmax, a[1] + (p[1] - a[1]) * t])
    break
  }
  return out
}

function sampler(points: P2[]) {
  const cum = [0]
  points.slice(1).forEach((p, i) => cum.push(cum[i] + Math.hypot(p[0] - points[i][0], p[1] - points[i][1])))
  const at = (s: number): P2 => {
    const c = Math.min(Math.max(s, 0), cum[cum.length - 1]), i = Math.min(Math.max(cum.findIndex(d => d >= c) - 1, 0), points.length - 2)
    const t = (c - cum[i]) / (cum[i + 1] - cum[i] || 1)
    return [points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t]
  }
  const frame = (s: number) => {
    const a = at(s - .6), b = at(s + .6), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return { c: at(s), n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as P2 }
  }
  return { length: cum[cum.length - 1], frame, cum }
}

/** Distance along a line of the point nearest to `p`. */
function nearest(points: P2[], p: P2) {
  const { length, frame } = sampler(points)
  let best = 0, gap = Infinity
  for (let s = 0; s <= length; s += .25) { const c = frame(s).c, d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < gap) { gap = d; best = s } }
  return best
}

const marksOf = (n: number) => { const t = Math.sin(n * 12.9898) * 43758.5453; return t - Math.floor(t) }

/** Bed of broken stone under every line, in one piece with the paving of the platforms. */
export function ballast(mobile: boolean): Slab[] {
  return (Object.keys(lines) as Line[]).flatMap(name => {
    const [from, xmax] = reach[name] ?? [0, Infinity], points = clip(lines[name], xmax), { length, frame } = sampler(points), stop = name === 'principale' ? nearest(points, crossing) : Infinity
    const piece = (a: number, b: number): Slab[] => {
      if (b - a < 2) return []
      const n = Math.max(1, Math.round((b - a) / (mobile ? 12 : 6))), path = Array.from({ length: n + 1 }, (_, k) => frame(a + (b - a) * k / n).c)
      return [{ ring: ribbon(path, 2.9), color: '#b3aea2', kind: 'gravel', lift: .06 }]
    }
    return stop < length ? [...piece(from, stop - flush), ...piece(stop + flush, length)] : piece(from, length)
  })
}

/** Loose stones on the bed between the platforms, where the eye is close to them. */
export function stones(s: Site) {
  const rand = random(4127), tones = ['stoneA', 'stoneB', 'stoneC']
  for (const name of ['principale', 'binario1', 'binario2'] as const) {
    const { length, frame } = sampler(lines[name])
    for (let d = 0; d < length; d += .03) {
      const { c, n } = frame(d)
      if (c[0] < 618 || c[0] > 690) continue
      const v = (rand() - .5) * 2.9, r = .014 + .02 * rand(), x = c[0] + n[0] * v, z = c[1] + n[1] * v, y = s.ground(x, z) + .055, a = rand() * 6.28, m = tones[Math.floor(rand() * 3)]
      const base = [0, 2.1, 4.2].map((t): P3 => [x + Math.cos(a + t) * r * 1.3, y, z + Math.sin(a + t) * r]), top: P3 = [x + (rand() - .5) * r, y + r * (1 + rand()), z + (rand() - .5) * r]
      for (let i = 0; i < 3; i++) { const p = base[i], q = base[(i + 1) % 3]; s.track.face(m, [(p[0] + q[0]) / 2 - x, .4, (p[2] + q[2]) / 2 - z], p, q, top) }
    }
  }
}

/** Rails and sleepers of every line. A phone gets half of the sleepers. */
export function rails(s: Site) {
  const { track, ground, mobile } = s, step = mobile ? 8 : 5, sleeperEvery = mobile ? 2 : 1
  const stop = nearest(lines.principale, crossing)
  for (const name of Object.keys(lines) as Line[]) {
    const [from, xmax] = reach[name] ?? [0, Infinity], points = clip(lines[name], xmax)
    const { length, frame, cum } = sampler(points), own = name === 'principale'
    const marks = new Set<number>(), n = Math.max(1, Math.ceil((length - from) / step))
    for (let k = 0; k <= n; k++) marks.add(from + (length - from) * k / n)
    if (own) { marks.add(stop - flush); marks.add(stop + flush) }
    if (!mobile) cum.forEach(d => { if (d > from + 1 && d < length - 1) marks.add(d) })
    const list = [...marks].sort((a, b) => a - b).filter((d, i, all) => i === 0 || d - all[i - 1] > .3)
    const section = (d: number) => {
      const { c, n } = frame(d), g = ground(...c)
      return { c, n, g, flat: own && Math.abs(d - stop) <= flush + .001 }
    }
    type Section = ReturnType<typeof section>
    const pt = (q: Section, across: number, y: number): P3 => [q.c[0] + q.n[0] * across, y, q.c[1] + q.n[1] * across]
    const sections = list.map(section)
    sections.slice(1).forEach((b, i) => {
      const a = sections[i]
      const y = (q: Section) => q.g + (q.flat ? .07 : .27), w = railWidth / 2
      for (const e of [-1, 1]) {
        const rail = (q: Section, across: number, h: number): P3 => pt(q, e * (gauge / 2 + w) + across, h)
        track.face('worn', up, rail(a, -w * .8, y(a)), rail(b, -w * .8, y(b)), rail(b, w * .8, y(b)), rail(a, w * .8, y(a)))
        if (!mobile) { track.face('rust', up, rail(a, -.075, y(a) - .12), rail(b, -.075, y(b) - .12), rail(b, .075, y(b) - .12), rail(a, .075, y(a) - .12)) }
        for (const f of [-1, 1]) {
          const out: P3 = [b.n[0] * f, 0, b.n[1] * f]
          track.face('rust', out, rail(a, f * w, y(a) - .13), rail(b, f * w, y(b) - .13), rail(b, f * w, y(b)), rail(a, f * w, y(a)))
        }
      }
    })
    for (let d = from + .5; d < length; d += sleeperEvery) {
      if (own && Math.abs(d - stop) < flush) continue
      const { c, n } = frame(d), t: P2 = [n[1], -n[0]], g = ground(...c) + .135, l = .98, w = .11
      const p = (ahead: number, across: number): P3 => [c[0] + t[0] * ahead + n[0] * across, g, c[1] + t[1] * ahead + n[1] * across]
      const wood = marksOf(Math.round(d * 7)) < .4 ? 'timber' : 'sleeper'
      track.face(wood, up, p(-w, -l), p(w, -l), p(w, l), p(-w, l))
      if (!mobile) for (const e of [-1, 1]) {
        const low = (q: P3): P3 => [q[0], q[1] - .1, q[2]], [q, r] = [p(e * w, -l), p(e * w, l)]
        track.face(wood, [t[0] * e, 0, t[1] * e], q, r, low(r), low(q))
        const [h, k] = [p(-w, e * l), p(w, e * l)]; track.face(wood, [n[0] * e, 0, n[1] * e], h, k, low(k), low(h))
      }
    }
  }
}
