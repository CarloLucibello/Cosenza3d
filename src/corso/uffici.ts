import type { Ground, Obstacle } from '../geo.ts'
import { Kit, frame, paint, type P2, type P3 } from '../places/kit.ts'

/**
 * Palazzo degli Uffici (1936), Piazza XI Settembre. Plan from the EUBUCCO outline and the aerial view of 2025, front from a photo of 2023
 * (guide to the sculptures, p. 79): plain pale stone, full-height pilasters, tall dark metal doors, ten steps.
 * Heights and the number of window bays are estimates.
 */
export const id = '4cf603496c134f95-0'

// Frame of the east front: u runs south along the front, v goes into the building (azimuth 162°).
const A: P2 = [-455.63, -940.08]
const f = frame(A[0], A[1], 162)
let FLOOR = 0 // ground floor level: the steps rise 2 m from the Corso
const ROOF = { E: 254.4, N: 258.5, W: 258.5, S: 258.6 } // roof decks in the LiDAR of 2009-2014: the street wing is the lowest
const BAY = 4.69

type Wall = { a: P2, b: P2, n: P2, len: number }
const place = (u: number, v: number) => f.p2(u, v)
const wall = (a: [number, number], b: [number, number], inside: [number, number]): Wall => {
  const [p, q, c] = [place(...a), place(...b), place(...inside)]
  const len = Math.hypot(q[0] - p[0], q[1] - p[1])
  let n: P2 = [(q[1] - p[1]) / len, -(q[0] - p[0]) / len]
  if (n[0] * (c[0] - p[0]) + n[1] * (c[1] - p[1]) > 0) n = [-n[0], -n[1]]
  return { a: p, b: q, n, len }
}
const at = (w: Wall, s: number, d = 0): P2 => [w.a[0] + (w.b[0] - w.a[0]) * s / w.len + w.n[0] * d, w.a[1] + (w.b[1] - w.a[1]) * s / w.len + w.n[1] * d]

// Outline corners in the frame (the plan is not exactly rectangular).
const uAD = (v: number) => 0.58 * v / 62.34
const uBC = (v: number) => 50.95 + 1.34 * (v + 0.04) / 61.7
const vWest = (u: number) => 62.34 - 0.68 * (u - 0.58) / 51.71
const J = { n: 10.3, s: 40.9, east: 13.6, west: 45.6 } // inner faces of the four wings around the courtyard
const wings = {
  E: { top: 0, ring: [[0, 0], [50.95, -0.04], [uBC(J.east), J.east], [uAD(J.east), J.east]] as [number, number][] },
  N: { top: 0, ring: [[uAD(J.east), J.east], [J.n, J.east], [J.n, vWest(J.n)], [0.58, 62.34]] as [number, number][] },
  W: { top: 0, ring: [[J.n, J.west], [J.s, J.west], [J.s, vWest(J.s)], [J.n, vWest(J.n)]] as [number, number][] },
  S: { top: 0, ring: [[J.s, J.east], [uBC(J.east), J.east], [52.29, 61.66], [J.s, vWest(J.s)]] as [number, number][] },
}
const inside: [number, number] = [26, 31]
const ringOf = (w: { ring: [number, number][] }) => w.ring.map(([u, v]) => place(u, v))

function building(k: Kit, ground: Ground, mobile: boolean, obstacles: Obstacle[]) {
  FLOOR = ground(...place(25.5, -2)) + 2
  for (const name of Object.keys(wings) as (keyof typeof wings)[]) wings[name].top = ROOF[name] - FLOOR
  const Y = (h: number) => FLOOR + h
  const bottom = (x: number, z: number) => ground(x, z) - 1.4
  const face = (m: string, w: Wall, s0: number, s1: number, y0: number | ((x: number, z: number) => number), y1: number) => {
    const out: P3 = [w.n[0], 0, w.n[1]], steps = Math.max(1, Math.ceil((s1 - s0) / 5))
    for (let i = 0; i < steps; i++) {
      const a = at(w, s0 + (s1 - s0) * i / steps), b = at(w, s0 + (s1 - s0) * (i + 1) / steps)
      const ya = typeof y0 === 'number' ? y0 : y0(...a), yb = typeof y0 === 'number' ? y0 : y0(...b)
      k.face(m, out, [a[0], ya, a[1]], [b[0], yb, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]])
    }
  }
  const panel = (m: string, w: Wall, s0: number, s1: number, y0: number, y1: number, lift = 0.06) =>
    k.panel(m, at(w, s0), at(w, s1), y0, y1, w.n, lift)
  const relief = (m: string, w: Wall, s0: number, s1: number, d: number, y0: number, y1: number) => {
    const r = [at(w, s0, -0.03), at(w, s1, -0.03), at(w, s1, d), at(w, s0, d)]
    k.walls(m, r, y0, y1); k.cap(m, r, y1)
  }

  // Facade with giant pilasters. Windows are plain rectangles; `first` is the floor of the first row.
  const facade = (w: Wall, top: number, { first = 6.6, rows = 4, high = 3.6, doors = [] as number[], court = false } = {}) => {
    const n = Math.max(2, Math.round(w.len / BAY)), bay = w.len / n, pw = court ? 0.7 : 1.25
    face('stone', w, 0, w.len, bottom, Y(top + 1))
    if (!court) {
      relief('base', w, 0, w.len, 0.25, ground(...at(w, w.len / 2)) - 1.4, Y(1.2))
      relief('stone2', w, 0, w.len, 0.9, Y(top - 1.3), Y(top))
      relief('stone2', w, 0, w.len, 0.45, Y(top - 2.4), Y(top - 1.3))
      relief('stone2', w, -0.03, w.len + 0.03, 0.3, Y(top + 0.9), Y(top + 1.15))
    }
    for (let i = 0; i <= n; i++) {
      const s = i * bay, a = Math.max(0, s - pw / 2), b = Math.min(w.len, s + pw / 2)
      relief('stone2', w, a, b, court ? 0.15 : 0.32, Y(1.2), Y(top - (court ? 0 : 2.4)))
    }
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * bay
      if (doors.includes(i)) {
        const dw = 2.6
        panel('frame', w, c - dw / 2 - 0.25, c + dw / 2 + 0.25, Y(0), Y(4.35), 0.04)
        panel('metal', w, c - dw / 2, c + dw / 2, Y(0), Y(4.1), 0.1)
        if (!mobile) for (let col = 0; col < 2; col++) for (let row = 0; row < 5; row++) {
          const x0 = c - dw / 2 + 0.14 + col * (dw - 0.28) / 2, x1 = x0 + (dw - 0.28) / 2 - 0.12, y0 = Y(0.2 + row * 0.76)
          panel('pane', w, x0, x1, y0, y0 + 0.62, 0.13)
        }
        else panel('pane', w, c - dw / 2 + 0.2, c + dw / 2 - 0.2, Y(0.3), Y(3.9), 0.13)
        panel('stone2', w, c - dw / 2 - 0.45, c + dw / 2 + 0.45, Y(4.35), Y(4.6), 0.14)
      } else if (first > 0.5) {
        panel('frame', w, c - 1.0, c + 1.0, Y(1.1), Y(4.5), 0.04)
        panel('glass', w, c - 0.8, c + 0.8, Y(1.3), Y(4.3), 0.09)
      }
      for (let r = 0; r < rows; r++) {
        const y = first + r * high
        if (y + high > top - 2.3) break
        panel('frame', w, c - 0.95, c + 0.95, Y(y + 0.55), Y(y + 3.0), 0.04)
        panel('glass', w, c - 0.75, c + 0.75, Y(y + 0.75), Y(y + 2.8), 0.09)
        relief('stone2', w, c - 1.0, c + 1.0, 0.12, Y(y + 0.45), Y(y + 0.55))
      }
    }
  }

  const topOf = (name: keyof typeof wings) => wings[name].top
  // East front, the monumental one.
  const front = wall([0, 0], [50.95, -0.04], inside)
  facade(front, topOf('E'), { doors: [4, 5, 6], first: 5.4, high: 3.5 })
  // Flanks of the east wing, then the long sides.
  facade(wall([0.13, J.east], [0, 0], inside), topOf('E'), { first: 6.6 })
  facade(wall([50.95, -0.04], [uBC(J.east), J.east], inside), topOf('E'), { first: 6.6 })
  facade(wall([0.13, J.east], [0.58, 62.34], inside), topOf('N'), { first: 6.6 })
  facade(wall([0.58, 62.34], [J.n, vWest(J.n)], inside), topOf('N'), { first: 6.6 })
  facade(wall([J.n, vWest(J.n)], [J.s, vWest(J.s)], inside), topOf('W'), { first: 6.6 })
  facade(wall([J.s, vWest(J.s)], [52.29, 61.66], inside), topOf('S'), { first: 6.6 })
  facade(wall([uBC(J.east), J.east], [52.29, 61.66], inside), topOf('S'), { first: 6.6 })

  // Courtyard walls and the steps of the E wing above the lower wings.
  facade(wall([J.n, J.east], [J.n, J.west], [5, 30]), topOf('N'), { first: 4.2, court: true })
  facade(wall([J.s, J.west], [J.s, J.east], [46, 30]), topOf('S'), { first: 4.2, court: true })
  facade(wall([J.n, J.west], [J.s, J.west], [25, 55]), topOf('W'), { first: 4.2, court: true })
  facade(wall([J.s, J.east], [J.n, J.east], [25, 6]), topOf('E'), { first: 4.2, court: true })

  // Roofs with parapets: stone ledge around the edge, flat covering inside.
  for (const [name, w] of Object.entries(wings) as [keyof typeof wings, typeof wings.E][]) {
    const ring = ringOf(w), roof = name === 'S' ? 'roofS' : 'roofN'
    k.cap(roof, ring, Y(w.top))
    obstacles.push({ ring, top: Y(w.top + 1.15) })
  }
  // The N and S wings stand above the street wing: close the faces that look over its roof.
  const step = (a: [number, number], b: [number, number], from: number, to: number, higher: [number, number]) => {
    const w = wall(a, b, higher)
    face('stone', w, 0, w.len, Y(from), Y(to + 1))
  }
  step([uAD(J.east), J.east], [J.n, J.east], topOf('E'), topOf('N'), [5, 30])
  step([J.s, J.east], [uBC(J.east), J.east], topOf('E'), topOf('S'), [46, 30])

  // Semicircular staircase tower in the middle of the courtyard side of the E wing.
  const tower: P2[] = [place(21.2, J.east), place(30.1, J.east)]
  for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; tower.push(place(25.65 + 4.45 * Math.cos(a), 22 + 4.45 * Math.sin(a))) }
  k.walls('stone', tower, bottom, Y(topOf('E') + 1))
  k.cap('roofN', tower, Y(topOf('E')))
  for (let i = 1; i <= 5; i++) {
    const a = Math.PI * i / 6, c = place(25.65 + 4.45 * Math.cos(a), 22 + 4.45 * Math.sin(a)), d = place(25.65 + 4.45 * Math.cos(a - 0.12), 22 + 4.45 * Math.sin(a - 0.12))
    const e = place(25.65 + 4.45 * Math.cos(a + 0.12), 22 + 4.45 * Math.sin(a + 0.12)), out: P2 = [c[0] - place(25.65, 22)[0], c[1] - place(25.65, 22)[1]]
    for (let r = 0; r < 4 && 7 + r * 3.6 + 3 <= topOf('E') && !mobile; r++) {
      const y = 7 + r * 3.6
      k.face('glass', [out[0], 0, out[1]], [d[0], Y(y + 0.6), d[1]], [e[0], Y(y + 0.6), e[1]], [e[0], Y(y + 3), e[1]], [d[0], Y(y + 3), d[1]])
    }
  }
  obstacles.push({ ring: tower, top: Y(topOf('E') + 1.15) })
  // Courtyard floor.
  k.cap('court', [place(J.n, J.east), place(J.s, J.east), place(J.s, J.west), place(J.n, J.west)], ground(...place(25, 30)) - 0.15)

  // Ten steps along the three doors.
  const u0 = 18.5, u1 = 32.4, risers = 10
  const base = ground(...place(25.5, -2))
  for (let i = 0; i < risers; i++) {
    const v0 = -0.46 * (risers - i), v1 = -0.46 * (risers - 1 - i), top = Y(-0.2 * (risers - 1 - i))
    const r = f.rect(u0, u1, v0, v1)
    k.walls('base', r, base - 0.3, top); k.cap('base', r, top)
  }
  for (const [a, b] of [[u0 - 0.7, u0], [u1, u1 + 0.7]]) {
    const r = f.rect(a, b, -4.6, 0.3)
    k.walls('stone2', r, base - 0.3, Y(0.6)); k.cap('stone2', r, Y(0.6))
  }
  obstacles.push({ ring: f.rect(u0 - 0.7, u1 + 0.7, -4.6, 0), top: Y(0.7) })
}

export function build(ground: Ground, _: unknown, mobile = false) {
  const k = new Kit(), obstacles: Obstacle[] = []
  building(k, ground, mobile, obstacles)
  const object = k.build({
    stone: paint(0xddd8c9), stone2: paint(0xd0cab8), base: paint(0xe6dfca, 'stone'),
    frame: paint(0xe2dccb), glass: paint(0x2b3238, 'smooth'), metal: paint(0x2a2c2d, 'smooth'), pane: paint(0x9aa6a8, 'smooth'),
    roofN: paint(0xcdc7b0), roofS: paint(0x8a9080), court: paint(0x8a8474),
  })
  return { object, obstacles }
}
