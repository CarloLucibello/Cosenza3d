import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { bar, column, dir, hull, square } from './chiese.ts'

// Santa Maria Madre della Chiesa at Torre Alta: a nave under a zinc roof that rises towards the curved bell wall
// at the west end, and an arched timber porch on the east front.
// u runs east, v south.
const f = frame(-1046, -3448.5, 84.8)

/** Piecewise linear value of ys over the increasing xs. */
const lerp = (xs: number[], ys: number[], x: number) => {
  const k = xs.findIndex(a => a > x), i = k < 0 ? xs.length - 2 : Math.max(0, k - 1)
  return ys[i] + (ys[i + 1] - ys[i]) * (x - xs[i]) / (xs[i + 1] - xs[i])
}
// Section of the nave roof and how much each line of it climbs westwards, both from the 2009 LiDAR.
const V = [-13.8, -13.4, -9, -6.7, -3.5, 0, 2.5, 5, 8, 13.5, 13.9]
const Y = [212.42, 212.45, 212.75, 213, 214.3, 215.35, 214.9, 213.4, 213, 212.35, 212.3]
const CLIMB = [0, 0, 0, .05, .55, 1, .82, .2, 0, 0, 0]
const roofY = (u: number, v: number) => lerp(V, Y, v) - .075 * u * lerp(V, CLIMB, v)

// Porch canopy, south to north: front and back edge and their heights.
const PV = [13.5, 11.5, 9, 6.5, 4, 1.5, -1, -4, -7.5, -11.2]
const PORCH = [
  [29.4, 29.7, 29.4, 29, 28.7, 28.2, 27.2, 26, 24.4, 21.6],
  [20.6, 20.6, 20.5, 20.3, 20.1, 19.8, 19, 17.6, 15.8, 15],
  [210.6, 212, 213, 213.4, 213, 212.2, 211.6, 211.3, 210.9, 210.4],
  [210.9, 212.2, 213.1, 213.5, 213.1, 212.6, 212.6, 212.4, 211.9, 210.8],
]
const porch = (v: number) => {
  const [front, back, yf, yb] = PORCH.map(row => lerp([...PV].reverse(), [...row].reverse(), v))
  return { front, back, yf, yb }
}
const SOFFIT = .22

// Bell wall: u, v, top, from the cross at the south to the north where it dies into the roof.
const VELA: [number, number, number][] = [
  [-14.4, 3.8, 221.2], [-14.2, 2.2, 221.4], [-13.6, .2, 220.6], [-12.4, -1.4, 219],
  [-10.8, -2.6, 217.2], [-9.6, -4.2, 215.8], [-8.8, -5.8, 214.8], [-8.6, -8, 214],
]

export default {
  name: 'Chiesa di Santa Maria Madre della Chiesa',
  replace: ['98b3d06b763543df-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const low = (x: number, z: number) => ground(x, z) - 1
    const world = (r: [number, number][]) => r.map(p => f.p2(...p))
    const at = (u: number, v: number, y: number) => f.p3(u, y, v)
    const foot = (u: number, v: number) => low(...f.p2(u, v))
    const out = (du: number, dv: number): P3 => { const [x, z] = dir(f, du, dv); return [x, 0, z] }
    /** Window or door on the straight wall from a to b (local u, v), between the fractions s0 and s1. */
    const pane = (m: string, a: P2, b: P2, s0: number, s1: number, y0: number, y1: number, d = .06) => {
      const p = (s: number) => f.p2(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s)
      kit.panel(m, p(s0), p(s1), y0, y1, dir(f, b[1] - a[1], a[0] - b[0]), d)
    }

    // Nave: gable ends follow the section, side walls stop under the eaves.
    const profile = V.slice(1, -1)
    for (const [u, side] of [[-14.4, -1], [14.3, 1]]) {
      profile.slice(1).forEach((b, i) => {
        const a = profile[i]
        kit.face('white', out(side, 0), at(u, a, foot(u, a)), at(u, b, foot(u, b)),
          at(u, b, roofY(u, b) - SOFFIT), at(u, a, roofY(u, a) - SOFFIT))
      })
    }
    for (const [v, side] of [[-13.4, -1], [13.5, 1]]) {
      for (let u = -14.4; u < 14.2; u += 4.1) {
        const e = Math.min(14.3, u + 4.1)
        kit.face('white', out(0, side), at(u, v, foot(u, v)), at(e, v, foot(e, v)),
          at(e, v, roofY(e, v) - SOFFIT), at(u, v, roofY(u, v) - SOFFIT))
      }
    }
    const step = mobile ? 4.9 : 1.18, U: number[] = []
    for (let u = -14.8; u < 14.6; u += step) U.push(u)
    U.push(14.7)
    U.slice(1).forEach((u1, i) => {
      const u0 = U[i]
      V.slice(1).forEach((v1, j) => {
        const v0 = V[j]
        const q = (d: number) => [at(u0, v0, roofY(u0, v0) - d), at(u1, v0, roofY(u1, v0) - d),
          at(u1, v1, roofY(u1, v1) - d), at(u0, v1, roofY(u0, v1) - d)]
        kit.face('metal', [0, 1, 0], ...q(0))
        kit.face('wood', [0, -1, 0], ...q(SOFFIT))
        if (!mobile && i) kit.face('coping', [0, 1, 0], at(u0, v0, roofY(u0, v0) + .03), at(u0 + .05, v0, roofY(u0 + .05, v0) + .03),
          at(u0 + .05, v1, roofY(u0 + .05, v1) + .03), at(u0, v1, roofY(u0, v1) + .03))
      })
    })
    // Fascia around the roof.
    for (const [u, side] of [[-14.8, -1], [14.7, 1]]) {
      V.slice(1).forEach((b, i) => kit.face('coping', out(side, 0), at(u, V[i], roofY(u, V[i]) - SOFFIT), at(u, b, roofY(u, b) - SOFFIT),
        at(u, b, roofY(u, b)), at(u, V[i], roofY(u, V[i]))))
    }
    for (const [v, side] of [[-13.8, -1], [13.9, 1]]) {
      kit.face('coping', out(0, side), at(-14.8, v, roofY(-14.8, v) - SOFFIT), at(14.7, v, roofY(14.7, v) - SOFFIT),
        at(14.7, v, roofY(14.7, v)), at(-14.8, v, roofY(-14.8, v)))
    }
    obstacles.push(
      { ring: f.rect(-14.4, 14.3, -13.4, -6.7), top: 213.1 },
      { ring: f.rect(-14.4, 14.3, -6.7, 5), top: 216.5 },
      { ring: f.rect(-14.4, 14.3, 5, 13.5), top: 213.6 },
    )
    // Small high windows seen in the pictures of the inside.
    for (const u of [-10, -5, 0, 5, 10]) {
      for (const [a, b] of [[[u + 1, 13.5], [u - 1, 13.5]], [[u - 1, -13.4], [u + 1, -13.4]]] as [P2, P2][]) {
        pane('coping', a, b, 0, 1, 207.4, 208.4, .04)
        pane('glass', a, b, .06, .94, 207.5, 208.3, .1)
      }
    }

    // Narthex behind the porch, with the doors.
    const narthex = world([[14.2, -8.4], [15.5, -8.2], [17.7, -4.6], [20.4, 2.9], [21.2, 11.3], [14.2, 13.35]])
    kit.walls('white', narthex, low, 211.8)
    kit.cap('metal', narthex, 211.8)
    obstacles.push({ ring: narthex, top: 211.8 })
    const A: P2 = [20.4, 2.9], B: P2 = [21.2, 11.3]
    const door = (m: string, v0: number, v1: number, y0: number, y1: number, d?: number) =>
      pane(m, A, B, (v0 - A[1]) / (B[1] - A[1]), (v1 - A[1]) / (B[1] - A[1]), y0, y1, d)
    const sill = ground(...f.p2(20.9, 7)) + .02
    door('wood', 2.95, 4.75, sill, sill + 3.5, .05)
    door('door', 3.1, 4.6, sill, sill + 3.35, .1)
    door('wood', 4.9, 9.2, sill, sill + 3.6, .05)
    for (const v of [5.05, 7.1]) {
      door('amber', v, v + 1.95, sill + .25, sill + 3.4, .1)
      for (const y of [1.1, 1.9, 2.7]) door('wood', v, v + 1.95, sill + y, sill + y + .08, .13)
      door('wood', v + .95, v + 1.01, sill + .25, sill + 3.4, .13)
    }
    door('amber', 9.4, 11.1, sill + .4, sill + 3.2, .08)
    for (const v of [9.4, 10.22, 11.04]) door('wood', v, v + .07, sill + .4, sill + 3.2, .11)
    /** Underside of the porch roof. */
    const soffit = (u: number, v: number) => { const p = porch(v); return p.yb + (p.yf - p.yb) * (u - p.back) / (p.front - p.back) - SOFFIT }
    // The front of the narthex rises to the porch roof and closes the arch.
    const face: P2[] = [[17.7, -4.6], A, B]
    for (let j = 0; j < 2; j++) {
      const [a, b] = [face[j], face[j + 1]], n = mobile ? 2 : 6
      for (let k = 0; k < n; k++) {
        const [p, q] = [k, k + 1].map((i): P2 => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n])
        const top = ([u, v]: P2, d: number) => Math.max(211.8, soffit(u - d, v) + .02)
        for (const [d, to] of [[0, 1], [.35, -1]]) {
          kit.face('white', out(to, 0), at(p[0] - d, p[1], 211.8), at(q[0] - d, q[1], 211.8), at(q[0] - d, q[1], top(q, d)), at(p[0] - d, p[1], top(p, d)))
        }
      }
    }
    for (const [[u, v], to] of [[face[0], -1], [B, 1]] as [P2, number][]) {
      kit.face('white', out(0, to), at(u, v, 211.8), at(u - .35, v, 211.8), at(u - .35, v, Math.max(211.8, soffit(u - .35, v))), at(u, v, Math.max(211.8, soffit(u, v))))
    }
    // Arched clerestory following the porch.
    for (let v = 3.05, k = 0; v < 10.8; v += 1.6, k++) {
      const top = Math.min(212.5, soffit(21, v + .7) - .35)
      door(k === 2 ? 'glass' : 'amber', v, v + 1.45, 210.2, top, .06)
      door('wood', v + 1.45, v + 1.6, 210.1, top, .1)
    }
    door('wood', 2.95, 11.2, 209.95, 210.2, .12)

    // Arched porch roof: zinc above, timber below and on the front edge.
    const stations: number[] = []
    PV.slice(1).forEach((b, i) => {
      const n = mobile ? 1 : 3
      for (let k = 0; k < n; k++) stations.push(PV[i] + (b - PV[i]) * k / n)
    })
    stations.push(PV[PV.length - 1])
    stations.slice(1).forEach((b, i) => {
      const a = stations[i], p = porch(a), q = porch(b)
      const slab = (d: number) => [at(p.back, a, p.yb - d), at(p.front, a, p.yf - d), at(q.front, b, q.yf - d), at(q.back, b, q.yb - d)]
      kit.face('metal', [0, 1, 0], ...slab(0))
      kit.face('wood', [0, -1, 0], ...slab(SOFFIT))
      if (!mobile && i % 3 === 2) kit.face('coping', [0, -1, 0], at(p.back, a, p.yb - SOFFIT - .03), at(p.front - .45, a, p.yf - SOFFIT - .03),
        at(p.front - .45, a - .18, p.yf - SOFFIT - .03), at(p.back, a - .18, p.yb - SOFFIT - .03))
      // Deep timber arch just behind the edge, under a thin metal drip.
      const edge = (du: number, y0: number, y1: number): P3[] => [at(p.front - du, a, p.yf + y0), at(q.front - du, b, q.yf + y0),
        at(q.front - du, b, q.yf + y1), at(p.front - du, a, p.yf + y1)]
      kit.face('coping', out(1, 0), ...edge(0, -SOFFIT, 0))
      kit.face('wood', out(1, 0), ...edge(.25, -SOFFIT - .45, -SOFFIT))
      kit.face('wood', out(-1, 0), ...edge(.4, -SOFFIT - .45, -SOFFIT))
      kit.face('coping', out(-1, 0), at(p.back, a, p.yb - SOFFIT), at(q.back, b, q.yb - SOFFIT), at(q.back, b, q.yb), at(p.back, a, p.yb))
      if (!mobile && i % 2) kit.face('coping', [0, 1, 0], at(p.back, a, p.yb + .03), at(p.front, a, p.yf + .03),
        at(p.front, a - .05, p.yf + .03), at(p.back, a - .05, p.yb + .03))
    })
    for (const [v, side] of [[PV[0], 1], [PV[PV.length - 1], -1]]) {
      const p = porch(v)
      kit.face('coping', out(0, side), at(p.back, v, p.yb - SOFFIT), at(p.front, v, p.yf - SOFFIT), at(p.front, v, p.yf), at(p.back, v, p.yb))
    }
    obstacles.push({ ring: [...PV.map(v => f.p2(porch(v).front, v)), ...[...PV].reverse().map(v => f.p2(porch(v).back, v))], top: 213.6, overhead: true })
    for (const [u, v] of [[29, 13], [28.2, .8], [25.4, -5.8], [22, -10.4]]) {
      const p = porch(v), top = p.yb + (p.yf - p.yb) * (u - p.back) / (p.front - p.back) - SOFFIT + .03
      const c = f.p2(u, v)
      column(kit, 'white', c, low(...c), top, .24, mobile ? 6 : 10)
      obstacles.push({ ring: square(c, .24), top })
    }

    // Low wing at the north end of the porch, with its pilasters.
    const wing = world([[14.25, -13.25], [18.6, -13.25], [20.3, -11.3], [16.3, -8.55], [14.25, -8.55]])
    kit.walls('white', wing, low, 208.2)
    kit.cap('metal', wing, 208.2)
    obstacles.push({ ring: wing, top: 208.2 })
    for (const [a, b] of [[[18.6, -13.25], [20.3, -11.3]], [[20.3, -11.3], [16.3, -8.55]], [[14.4, -13.25], [18.6, -13.25]]] as [P2, P2][]) {
      const base = Math.max(ground(...f.p2(...a)), ground(...f.p2(...b)))
      for (const s of [.1, .55]) pane('amber', a, b, s, s + .3, base + 1, base + 3, .06)
      for (const s of [0, .47, .94]) pane('coping', a, b, s, s + .06, base - 1, 208.2, .14)
    }

    // Bell wall with its curved band of openings, coping and cross.
    const normal = VELA.map((_, i): P2 => {
      const a = VELA[Math.max(0, i - 1)], b = VELA[Math.min(VELA.length - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv)
      return [-dv / l, du / l]
    })
    const side = (i: number, w: number, y: number) => at(VELA[i][0] + normal[i][0] * w, VELA[i][1] + normal[i][1] * w, y)
    const length = [0]
    VELA.slice(1).forEach((b, i) => length.push(length[i] + Math.hypot(b[0] - VELA[i][0], b[1] - VELA[i][1])))
    for (let i = 0; i < VELA.length - 1; i++) {
      const [a, b] = [VELA[i], VELA[i + 1]]
      hull(kit, 'white', [side(i, .35, 211), side(i + 1, .35, 211), side(i + 1, -.35, 211), side(i, -.35, 211)],
        [side(i, .35, a[2]), side(i + 1, .35, b[2]), side(i + 1, -.35, b[2]), side(i, -.35, a[2])])
      hull(kit, 'coping', [side(i, .52, a[2] - .25), side(i + 1, .52, b[2] - .25), side(i + 1, -.52, b[2] - .25), side(i, -.52, a[2] - .25)],
        [side(i, .52, a[2] + .05), side(i + 1, .52, b[2] + .05), side(i + 1, -.52, b[2] + .05), side(i, -.52, a[2] + .05)])
      obstacles.push({ ring: [side(i, .52, 0), side(i + 1, .52, 0), side(i + 1, -.52, 0), side(i, -.52, 0)].map(([x, , z]): P2 => [x, z]), top: Math.max(a[2], b[2]) + .05 })
    }
    const S0 = .7, S1 = 5.4
    const onVela = (s: number) => {
      const i = Math.max(0, Math.min(VELA.length - 2, length.findIndex(l => l > s) - 1)), t = (s - length[i]) / (length[i + 1] - length[i])
      const [a, b] = [VELA[i], VELA[i + 1]]
      const n = [0, 1].map(k => normal[i][k] + (normal[i + 1][k] - normal[i][k]) * t)
      return { p: (d: number, y: number) => at(a[0] + (b[0] - a[0]) * t + n[0] * d, a[1] + (b[1] - a[1]) * t + n[1] * d, y), top: a[2] + (b[2] - a[2]) * t, n }
    }
    const band = (s: number) => ({ y0: 218.2 - 1.3 * (s - S0) / (S1 - S0), y1: onVela(s).top - .9 })
    const cuts = [S0, ...length.filter(l => l > S0 && l < S1), S1]
    cuts.slice(1).forEach((s1, i) => {
      const a = onVela(cuts[i]), b = onVela(s1), p = band(cuts[i]), q = band(s1)
      kit.face('glass', out(a.n[0], a.n[1]), a.p(.39, p.y0), b.p(.39, q.y0), b.p(.39, q.y1), a.p(.39, p.y1))
      for (const [y0, y1, w, z] of [[p.y0, q.y0, -.12, .06], [p.y1, q.y1, 0, .12]]) {
        hull(kit, 'coping', [a.p(.3, y0 + w), b.p(.3, y1 + w), b.p(.36 + z, y1 + w), a.p(.36 + z, y0 + w)],
          [a.p(.3, y0 + w + .12), b.p(.3, y1 + w + .12), b.p(.36 + z, y1 + w + .12), a.p(.36 + z, y0 + w + .12)])
      }
    })
    for (let s = S0; s <= S1 + .01; s += (S1 - S0) / 5) {
      const p = band(s), q = onVela(s)
      bar(kit, 'coping', q.p(.42, p.y0), q.p(.42, p.y1), .12)
    }
    {
      const u = -14.3, v = 2.9, y = 221.3
      const box = (du: number, dv: number, h: number): P3[] => [at(u - du, v - dv, h), at(u + du, v - dv, h), at(u + du, v + dv, h), at(u - du, v + dv, h)]
      hull(kit, 'coping', box(.3, .45, y), box(.2, .22, y + 2.4))
      // Openwork latin cross: two rails each way, closed at the ends.
      for (const d of [-.16, .16]) {
        bar(kit, 'coping', at(u, v + d, y + 2.35), at(u, v + d, y + 4.6), .14)
        bar(kit, 'coping', at(u, v - 1.1, y + 3.65 + d), at(u, v + 1.1, y + 3.65 + d), .14)
      }
      bar(kit, 'coping', at(u, v - .23, y + 4.6), at(u, v + .23, y + 4.6), .15)
      for (const d of [-1.1, 1.1]) bar(kit, 'coping', at(u, v + d, y + 3.42), at(u, v + d, y + 3.88), .15)
      obstacles.push({ ring: f.rect(u - .3, u + .3, v - 1.15, v + 1.15), top: y + 4.65 })
    }

    // Link and the block of parish rooms to the west.
    for (const [v0, v1, top] of [[-3.5, 13.5, 212.9], [-13.3, -3.5, 206.6]]) {
      const ring = f.rect(-23, -14.3, v0, v1)
      kit.walls('white', ring, low, top)
      kit.cap('metal', ring, top)
      obstacles.push({ ring, top })
    }
    const house = world([[-31.7, -13.3], [-22.85, -13.3], [-22.85, 14.9], [-33.6, 14.9], [-33.6, 6.3], [-31.7, 6.3]])
    kit.walls('white', house, low, 213.2)
    kit.cap('metal', house, 213.2)
    kit.band('white', house, 213, 213.6, .12)
    obstacles.push({ ring: house, top: 213.6 })
    // Wall runs that stay visible, each ordered so that the panes look outwards.
    for (const [a, b] of [[[-22.85, -13.3], [-31.7, -13.3]], [[-33.6, 14.9], [-22.85, 14.9]], [[-31.7, -13.3], [-31.7, 6.3]], [[-33.6, 6.3], [-33.6, 14.9]]] as [P2, P2][]) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 3.3), w = .6 / l
      for (let k = 0; k < n; k++) {
        const s = (k + .5) / n
        for (const y of [205, 209.4]) {
          if (mobile) pane('glass', b, a, 1 - s - w, 1 - s + w, y, y + 1.5)
          else { pane('coping', b, a, 1 - s - w - .02, 1 - s + w + .02, y - .1, y + 1.6, .04); pane('glass', b, a, 1 - s - w, 1 - s + w, y, y + 1.5, .08) }
        }
      }
    }
    // Rows of dark skylights on the roof, as in the aerial view.
    for (const [v0, count] of [[-12, 3], [7, 4]]) {
      for (let k = 0; k < count; k++) kit.face('glass', [0, 1, 0], ...f.rect(-31, -24, v0 + k * 1.7, v0 + k * 1.7 + 1.1).map(([x, z]): P3 => [x, 213.26, z]))
    }

    const object = kit.build({
      white: paint(0xdfe0dc), metal: paint(0x929ea6, 'smooth'), wood: paint(0x74503a, 'smooth'), door: paint(0x8a5a34, 'smooth'),
      glass: paint(0x2a353e, 'smooth'), coping: paint(0x454c53, 'smooth'), amber: paint(0xa7834f, 'smooth'),
    })
    return { object, obstacles }
  },
} satisfies Place
