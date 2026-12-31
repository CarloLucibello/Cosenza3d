import type { Kit, P2, P3 } from './kit.ts'

/** A wall seen from outside: metres from its left end, metres above the street, metres in front of it. */
export function elevation(k: Kit, a: P2, b: P2, level: number) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t: P2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: P2 = [-t[1], t[0]], facing: P3 = [n[0], 0, n[1]]
  const p = (s: number, h: number, out = 0): P3 => [a[0] + t[0] * s + n[0] * out, level + h, a[1] + t[1] * s + n[1] * out]
  const rect = (m: string, s0: number, s1: number, h0: number, h1: number, out = 0) => { if (s1 - s0 > .001 && h1 - h0 > .001) k.face(m, facing, p(s0, h0, out), p(s1, h0, out), p(s1, h1, out), p(s0, h1, out)) }
  const side = (m: string, s: number, h0: number, h1: number, o0: number, o1: number, sign: number) => k.face(m, [t[0] * sign, 0, t[1] * sign], p(s, h0, o0), p(s, h0, o1), p(s, h1, o1), p(s, h1, o0))
  const flat = (m: string, s0: number, s1: number, h: number, o0: number, o1: number, up: number) => k.face(m, [0, up, 0], p(s0, h, o0), p(s1, h, o0), p(s1, h, o1), p(s0, h, o1))
  const box = (m: string, s0: number, s1: number, h0: number, h1: number, o0: number, o1: number, foot = true) => {
    rect(m, s0, s1, h0, h1, o1); side(m, s0, h0, h1, o0, o1, -1); side(m, s1, h0, h1, o0, o1, 1); flat(m, s0, s1, h1, o0, o1, 1)
    if (foot) flat(m, s0, s1, h0, o0, o1, -1)
  }
  /** The wall around its openings, in as few pieces as the heights where they start and end allow. */
  const pierced = (m: string, s0: number, s1: number, h0: number, h1: number, holes: number[][], out = 0) => {
    const cuts = [...new Set([h0, h1, ...holes.flatMap(h => [h[2], h[3]])])].filter(h => h >= h0 && h <= h1).sort((x, y) => x - y)
    for (let i = 1; i < cuts.length; i++) {
      let s = s0
      for (const [x0, x1, y0, y1] of [...holes].sort((x, y) => x[0] - y[0])) if (y0 < cuts[i] - .001 && y1 > cuts[i - 1] + .001) { rect(m, s, x0, cuts[i - 1], cuts[i], out); s = x1 }
      rect(m, s, s1, cuts[i - 1], cuts[i], out)
    }
  }
  /** The four inner faces of an opening. */
  const reveal = (m: string, s0: number, s1: number, h0: number, h1: number, near: number, far: number) => {
    side(m, s0, h0, h1, far, near, 1); side(m, s1, h0, h1, far, near, -1); flat(m, s0, s1, h0, far, near, 1); flat(m, s0, s1, h1, far, near, -1)
  }
  return { L, p, facing, rect, side, flat, box, pierced, reveal }
}
export type Elevation = ReturnType<typeof elevation>
