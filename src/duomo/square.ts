import { Builder, Frame, type V3 } from './build.ts'
import type { G } from './church.ts'
import { front } from './plan.ts'

interface Level { d0: number, d1: number, y: number }

// Profile of the stairs, in metres from the facade and below the thresholds: landing, nine steps and a terrace, then wider steps that go down until they meet the slope.
function profile() {
  const levels: Level[] = [{ d0: 0, d1: 1.3, y: 0 }]
  let d = 1.3
  for (let k = 1; k <= 9; k++) { levels.push({ d0: d, d1: d + .42, y: -.16 * k }); d += .42 }
  levels[levels.length - 1].d1 = d = 8.8
  for (let j = 1; j <= 12; j++) { levels.push({ d0: d, d1: d + .55, y: -1.44 - .17 * j }); d += .55 }
  return { levels, end: d }
}

const DARK_TREAD: [number, number, number] = [.6, .59, .57], RISER: [number, number, number] = [.3, .295, .29], LIGHT: [number, number, number] = [.92, .91, .89]
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }

export function addSquare(b: Builder, g: G) {
  const c = Math.cos(front.turn), s = Math.sin(front.turn)
  const frame = new Frame([front.u, front.v], [c, s], [s, -c])
  b.frame = frame
  const gf = (a: number, d: number) => { const [u, , v] = frame.p([a, 0, d]); return g(u, v) }
  const { levels, end } = profile()
  const AL = 13.2, AR = -13.2, step = .75, skin = .04
  const cols = Array.from({ length: Math.round((AL - AR) / step) + 1 }, (_, i) => AR + i * step)
  const height = (y: number, a: number, d: number) => Math.max(y, gf(a, d) + skin)

  const tread = (l: Level, tint: [number, number, number]) => {
    for (let i = 0; i < cols.length - 1; i++) {
      const [a0, a1] = [cols[i], cols[i + 1]]
      const p = (a: number, d: number): V3 => [a, height(l.y, a, d), d]
      b.poly('paving', [0, 1, 0], [p(a0, l.d0), p(a1, l.d0), p(a1, l.d1), p(a0, l.d1)], tint, [[a0 / 6.4, l.d0 / 6.4], [a1 / 6.4, l.d0 / 6.4], [a1 / 6.4, l.d1 / 6.4], [a0 / 6.4, l.d1 / 6.4]])
    }
  }
  const riser = (hi: Level, lo: Level) => {
    const d = hi.d1
    for (let i = 0; i < cols.length - 1; i++) {
      const [a0, a1] = [cols[i], cols[i + 1]]
      const t0 = height(hi.y, a0, d), t1 = height(hi.y, a1, d), u0 = height(lo.y, a0, d), u1 = height(lo.y, a1, d)
      if (t0 - u0 < .004 && t1 - u1 < .004) continue
      b.poly('paving', [0, 0, 1], [[a0, u0, d], [a1, u1, d], [a1, t1, d], [a0, t0, d]], RISER)
    }
  }
  const cheek = (l: Level, a: number, side: 1 | -1) => {
    const top0 = height(l.y, a, l.d0), top1 = height(l.y, a, l.d1), b0 = gf(a, l.d0) - .6, b1 = gf(a, l.d1) - .6
    if (top0 - b0 < .6 && top1 - b1 < .6) return
    b.poly('stone', [side, 0, 0], [[a, b0, l.d0], [a, b1, l.d1], [a, top1, l.d1], [a, top0, l.d0]], [.66, .63, .59])
  }
  levels.forEach((l, i) => {
    tread(l, i === 0 ? LIGHT : DARK_TREAD)
    if (i + 1 < levels.length) riser(l, levels[i + 1])
    cheek(l, AL, 1); cheek(l, AR, -1)
  })
  const last = levels[levels.length - 1]
  riser(last, { d0: end, d1: end, y: -99 })

  // The paving continues over the slope, fading into the ground at its edges.
  const aMin = AR, aMax = 17, dMax = 24, rows = Math.round((dMax - end) / 1.5)
  const ds = Array.from({ length: rows + 1 }, (_, j) => end + j * (dMax - end) / rows)
  const as = Array.from({ length: Math.round((aMax - aMin) / 1.5) + 1 }, (_, i) => aMin + i * (aMax - aMin) / Math.round((aMax - aMin) / 1.5))
  const fade = (a: number, d: number) => smooth(Math.min(a - aMin, aMax - a, dMax - d) / 1.8)
  const H = (a: number, d: number) => gf(a, d) + .02 + (skin + .02) * fade(a, d)
  for (let j = 0; j < ds.length - 1; j++) for (let i = 0; i < as.length - 1; i++) {
    const p = (a: number, d: number): V3 => [a, H(a, d), d]
    const [a0, a1, d0, d1] = [as[i], as[i + 1], ds[j], ds[j + 1]]
    b.poly('paving', [0, 1, 0], [p(a0, d0), p(a1, d0), p(a1, d1), p(a0, d1)], LIGHT, [[a0 / 6.4, d0 / 6.4], [a1 / 6.4, d0 / 6.4], [a1 / 6.4, d1 / 6.4], [a0 / 6.4, d1 / 6.4]])
  }
  b.frame = null
}
