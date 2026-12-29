import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import { weather } from '../../materials.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { bar, column, dir, hull, square } from '../nord/chiese.ts'

// Sant'Antonio di Padova at Commenda (R. Filippelli, 1979-85): a low square roof on a deep concrete eave and,
// turned by 45 degrees, a tall metal pyramid above it. The south-west quarter of both is cut away for the convent.
// Plan and heights from the 2009 LiDAR, the rest from photographs.
// u runs north, v east, from the axis of the pyramids.
const f = frame(-1369.8, -4865.7, 359)
/** Half side of the lower square and the quarter cut out of it: u < NU and v < NV. */
const S = 20.75, NU = -4.2, NV = -1.8
const APEX = 223.2, SLOPE = .95, EAVE = 205.3, SOFFIT = 203.7
const radius = (h: number) => (APEX - h) / SLOPE
const low = (u: number, v: number) => EAVE + .19 * (S - Math.max(Math.abs(u), Math.abs(v)))
/** Outline of the lower square shrunk by d. The last two edges but one border the cut quarter. */
const outline = (d: number): P2[] => [[S - d, d - S], [S - d, S - d], [d - S, S - d], [d - S, NV], [NU, NV], [NU, d - S]]
/** Section of the upper pyramid at radius r, without the cut quarter. */
const diamond = (r: number): P2[] => r <= -NU - NV ? [[r, 0], [0, r], [-r, 0], [0, -r]]
  : [[r, 0], [0, r], [-r, 0], [-r - NV, NV], [NU, NV], [NU, -r - NU], [0, -r]]

const at = (u: number, v: number, y: number): P3 => f.p3(u, y, v)
const out = (du: number, dv: number, up = 0): P3 => { const [x, z] = dir(f, du, dv); return [x, up, z] }
const world = (r: P2[]) => r.map(p => f.p2(...p))
/** Weathering of maintained walls: the one of old plaster would draw bare blocks on concrete. */
const render = (color: number) => weather(new THREE.MeshLambertMaterial({ color }), 'render')

export default {
  name: 'Chiesa e convento di Sant’Antonio di Padova',
  replace: ['fdc65da8f9f24142-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const G = ground(...f.p2(0, 0)), deck = G + 2.2
    const foot = (u: number, v: number) => ground(...f.p2(u, v)) - 1
    const solid = (r: P2[], top: number) => obstacles.push({ ring: world(r), top })
    const quad = (m: string, o: P3, ...p: P3[]) => kit.face(m, o, ...p)
    /** Vertical face over the segment from a to b, towards the local direction n. */
    const wall = (m: string, a: P2, b: P2, n: P2, y0: number, y1: number, y2 = y1) =>
      quad(m, out(...n), at(...a, y0), at(...b, y0), at(...b, y2), at(...a, y1))
    /** Upright box between two opposite local corners. */
    const box = (m: string, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) =>
      hull(kit, m, [at(u0, v0, y0), at(u1, v0, y0), at(u1, v1, y0), at(u0, v1, y0)],
        [at(u0, v0, y1), at(u1, v0, y1), at(u1, v1, y1), at(u0, v1, y1)])

    // Upper pyramid. Each face spans two corners of the square turned by 45 degrees.
    const faces: [P2, P2][] = [[[1, 0], [0, 1]], [[1, 0], [0, -1]], [[-1, 0], [0, 1]]]
    for (const [a, b] of faces) {
      const nu = (a[0] + b[0]) * Math.SQRT1_2, nv = (a[1] + b[1]) * Math.SQRT1_2, n = out(nu * .8, nv * .8, .6)
      /** Point of the face at height h, a fraction t of the way from a to b, lifted off the surface. */
      const p = (h: number, t: number, lift = 0): P3 => {
        const r = radius(h)
        return at(r * (a[0] * (1 - t) + b[0] * t) + .8 * lift * nu, r * (a[1] * (1 - t) + b[1] * t) + .8 * lift * nv, h + .6 * lift)
      }
      const strip = (m: string, h0: number, h1: number, t0: number, t1: number, lift: number) =>
        quad(m, n, p(h0, t0, lift), p(h0, t1, lift), p(h1, t1, lift), p(h1, t0, lift))
      quad('zinc', n, p(204.8, 0), p(204.8, 1), at(0, 0, APEX))
      // Standing seams, straight up the face.
      const gap = mobile ? 2.4 : 1.15
      for (let s = -11.5; s <= 11.6; s += gap) {
        const top = APEX - SLOPE * Math.SQRT2 * Math.abs(s) - .5
        const t = (h: number, x: number) => .5 + x / (radius(h) * Math.SQRT2)
        if (top > 206) quad('seam', n, p(205, t(205, s - .06), .03), p(205, t(205, s + .06), .03), p(top, t(top, s + .06), .03), p(top, t(top, s - .06), .03))
      }
      strip('seam', 208.55, 208.8, 0, 1, .05)
      strip('seam', 213, 213.25, 0, 1, .05)
      // Five skylights that widen downwards.
      for (const c of [.2, .35, .5, .65, .8]) {
        strip('frame', 209.05, 212.75, c - .058, c + .058, .09)
        for (const [t0, t1] of [[c - .05, c - .004], [c + .004, c + .05]]) {
          for (const [h0, h1] of [[209.25, 210.85], [210.97, 212.55]]) strip('pane', h0, h1, t0, t1, .12)
        }
      }
    }
    // What is left of the south-west face: two glazed strips beside the hips.
    {
      const y = (u: number, v: number) => APEX + SLOPE * (u + v)
      const p = (u: number, v: number, lift = 0): P3 => at(u - .56 * lift, v - .56 * lift, y(u, v) + .6 * lift)
      const n = out(-.57, -.57, .6), r = radius(204.8), apex = p(0, 0)
      const rim: P2[] = [[0, -r], [NU, -r - NU], [NU, NV], [-r - NV, NV], [-r, 0]]
      rim.slice(1).forEach((b, i) => quad('zinc', n, apex, p(...rim[i]), p(...b)))
      const pane = (u0: number, u1: number, v0: number, v1: number) => {
        quad('frame', n, p(u0 - .12, v0 - .12, .06), p(u1 + .12, v0 - .12, .06), p(u1 + .12, v1 + .12, .06), p(u0 - .12, v1 + .12, .06))
        quad('skylight', n, p(u0, v0, .1), p(u1, v0, .1), p(u1, v1, .1), p(u0, v1, .1))
      }
      for (let v = -13.8; v < -2.5; v += 1.6) pane(-3.4, -1.1, v, v + 1.3)
      for (let u = -16; u < -5; u += 1.6) pane(u, u + 1.3, -1.55, -.45)
    }
    for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const r = radius(205.2)
      bar(kit, 'seam', at(u * r, v * r, 205.3), at(u * .9, v * .9, APEX - .7), .28, .18)
    }
    for (let h = 205.5; h < APEX; h += 3) solid(diamond(radius(Math.min(h + 1.5, APEX - .6))), Math.min(h + 3, APEX))

    // Concrete boxes on the north and east corners; the east one carries Saint Anthony.
    for (const east of [false, true]) {
      const q = (w: number, t: number, y: number): P3 => east ? at(t, w, y) : at(w, t, y)
      const end = east ? 17.7 : 16.6
      hull(kit, 'concrete', [q(10, -1.3, 208.6), q(end, -1.3, 208.6), q(end, 1.3, 208.6), q(10, 1.3, 208.6)],
        [q(10, -1.3, 211.6), q(end, -1.3, 212), q(end, 1.3, 212), q(10, 1.3, 211.6)])
      const n = east ? out(0, 1) : out(1, 0)
      const panel = (m: string, w: number, t: number, y0: number, y1: number, top = t) =>
        quad(m, n, q(w, -t, y0), q(w, t, y0), q(w, top, y1), q(w, -top, y1))
      if (east) {
        panel('icon', 17.76, .8, 209, 211.6)
        panel('habit', 17.79, .55, 209.2, 210.8, .25)
        panel('habit', 17.79, .22, 210.85, 211.3)
      } else panel('pane', end + .06, .9, 209, 211.5)
      solid(east ? [[-1.3, 14], [1.3, 14], [1.3, end], [-1.3, end]] : [[14, -1.3], [end, -1.3], [end, 1.3], [14, 1.3]], 212)
    }

    // Glass lantern with red ribs and the iron cross.
    {
      const c: P2[] = [[1.1, 1.1], [1.1, -1.1], [-1.1, -1.1], [-1.1, 1.1]]
      kit.walls('lantern', world(c), 221.3, 223.9)
      c.forEach((a, i) => {
        const b = c[(i + 1) % 4]
        kit.face('lantern', out((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .6), at(...a, 223.9), at(...b, 223.9), at(0, 0, 226.1))
        bar(kit, 'red', at(...a, 221.3), at(...a, 223.9), .16)
        bar(kit, 'red', at(...a, 223.9), at(...b, 223.9), .16)
        bar(kit, 'red', at(...a, 223.9), at(0, 0, 226.1), .14)
      })
      bar(kit, 'iron', at(0, 0, 226), at(0, 0, 227.8), .09)
      bar(kit, 'iron', at(0, -.45, 227.2), at(0, .45, 227.2), .08)
      for (const d of [-.3, .3]) bar(kit, 'iron', at(0, -d, 226.5), at(0, d, 226.95), .05)
      solid(c, 227.8)
    }

    // Low roof, its chamfered concrete fascia and the soffit.
    {
      const up: P3 = [0, 1, 0]
      const roof = (...r: P2[]) => kit.face('deckroof', up, ...r.map(([u, v]) => at(u, v, low(u, v))))
      roof([S, -S], [S, S], [0, 0])
      roof([S, S], [-S, S], [0, 0])
      for (const t of [[[NU, NU], [NU, NV]], [[NU, NV], [-S, NV]], [[-S, NV], [-S, S]]] as [P2, P2][]) roof([0, 0], ...t)
      roof([0, 0], [S, -S], [NU, -S])
      roof([0, 0], [NU, -S], [NU, NU])
      const [a, b, c] = [outline(0), outline(.9), outline(2.3)]
      const sides: [number, number, P2][] = [[0, 1, [1, 0]], [1, 2, [0, 1]], [2, 3, [-1, 0]], [5, 0, [0, -1]]]
      for (const [i, j, n] of sides) {
        quad('concrete', out(n[0], n[1], -.5), at(...a[i], EAVE), at(...a[j], EAVE), at(...b[j], 203.9), at(...b[i], 203.9))
        quad('fin', [0, -1, 0], at(...b[i], 203.9), at(...b[j], 203.9), at(...c[j], SOFFIT), at(...c[i], SOFFIT))
        // Board marks of the shuttering.
        for (const k of [.3, .62]) {
          const mid = (s: number) => at(a[s][0] + (b[s][0] - a[s][0]) * k + n[0] * .03, a[s][1] + (b[s][1] - a[s][1]) * k + n[1] * .03,
            EAVE + (203.9 - EAVE) * k)
          bar(kit, 'board', mid(i), mid(j), .07, .05)
        }
        // Lip along the edge of the roof.
        bar(kit, 'seam', at(...a[i], EAVE + .06), at(...a[j], EAVE + .06), .22, .12)
      }
      solid(outline(0), EAVE + .1)
      // Joints of the metal sheets, from each edge up to the hips.
      if (!mobile) for (let t = -18; t <= 18.1; t += 2.4) {
        const seam = (a: P2, b: P2) => {
          const d: P2 = a[0] === b[0] ? [.04, 0] : [0, .04]
          kit.face('seam', up, ...[[a[0] - d[0], a[1] - d[1]], [b[0] - d[0], b[1] - d[1]], [b[0] + d[0], b[1] + d[1]], [a[0] + d[0], a[1] + d[1]]]
            .map(([u, v]) => at(u, v, low(u, v) + .03)))
        }
        seam([S, t], [Math.abs(t), t])
        seam([t, S], [t, Math.abs(t)])
        const from = t < NV ? NU : -S
        if (-Math.abs(t) > from) seam([from, t], [-Math.abs(t), t])
        if (t >= NU) seam([t, -S], [t, -Math.abs(t)])
      }
      // Ribs of the soffit.
      if (!mobile) for (let t = -13; t <= 13.1; t += 3.25) {
        for (const [u, v, du, dv] of [[S, t, 1, 0], [t, S, 0, 1], [-S, t, -1, 0], [t, -S, 0, -1]]) {
          if (u < NU && v < NV) continue
          bar(kit, 'concrete', at(u - du * 2.4, v - dv * 2.4, 203.55), at(u - du * 1, v - dv * 1, 203.75), .28)
        }
      }
      // Panels on the south-east quarter, seen from above in 2025.
      for (let u = -16.5; u < -11; u += 1.5) kit.face('solar', up, ...([[u, 7.5], [u + 1.1, 7.5], [u + 1.1, 14], [u, 14]] as P2[])
        .map(([x, v]) => at(x, v, low(x, v) + .12)))
    }

    // Walls under the eave, chamfered at the three free corners.
    const w = S - 2.3, c = 3.6
    const runs: [P2, P2, P2][] = [
      [[w, c - w], [w, w - c], [1, 0]], [[w - c, w], [c - w, w], [0, 1]],
      [[-w, w - c], [-w, NV], [-1, 0]], [[NU, -w], [w - c, -w], [0, -1]],
    ]
    for (const [a, b, n] of runs) {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const p = (s: number, d = 0): P2 => [a[0] + (b[0] - a[0]) * s / length + n[0] * d, a[1] + (b[1] - a[1]) * s / length + n[1] * d]
      wall('concrete', a, b, n, foot(...a), SOFFIT)
      wall('board', p(0, .03), p(length, .03), n, foot(...a), G + .35)
      const opening = (m: string, s: number, half: number, y0: number, y1: number, d = .06) => wall(m, p(s - half, d), p(s + half, d), n, y0, y1)
      // Groups of three slit windows, and the dark grilles of the basement.
      for (const g of [.24, .76]) {
        for (const k of [-1.25, 0, 1.25]) {
          if (g * length + k < .6 || g * length + k > length - .6) continue
          if (!mobile) opening('fin', g * length + k, .48, deck + .65, deck + 2.3, .04)
          opening('glass', g * length + k, .36, deck + .75, deck + 2.2, .08)
        }
        opening('grille', g * length, Math.min(3, length * .2), G + .1, G + 1.7)
      }
      // Walkway with its planter and the red coping.
      const q = (s: number, d: number) => p(s, 2.3 + d)
      const slab: P2[] = [q(0, -2.3), q(length, -2.3), q(length, 1), q(0, 1)]
      kit.cap('fin', world(slab), deck)
      kit.cap('fin', world(slab), deck - .35, [], true)
      wall('concrete', q(0, 1), q(length, 1), n, deck - .35, deck + .55)
      wall('concrete', q(0, .55), q(length, .55), [-n[0], -n[1]], deck, deck + .55)
      for (const s of [0, length]) wall('concrete', q(s, .55), q(s, 1), s ? [(b[0] - a[0]) / length, (b[1] - a[1]) / length] : [(a[0] - b[0]) / length, (a[1] - b[1]) / length], deck, deck + .55)
      kit.cap('red', world([q(0, .5), q(length, .5), q(length, 1.06), q(0, 1.06)]), deck + .56)
      solid([q(0, 0), q(length, 0), q(length, 1), q(0, 1)], deck + .55)
      if (!mobile) for (let s = 1.5; s < length - 1; s += 1.6) {
        kit.add('leaves', new THREE.IcosahedronGeometry(.34, 0).scale(1, .7, 1).translate(...at(...q(s, .25), deck + .62)))
        bar(kit, 'concrete', at(...q(s, .2), deck - .6), at(...q(s, 1.05), deck - .3), .22)
      }
    }
    // Corner bays: brick plinth, dark glazing with fins, and a stair between two slanting walls.
    const corners: [P2, P2, P2][] = [
      [[w, w - c], [w - c, w], [1, 1]], [[w - c, -w], [w, c - w], [1, -1]], [[c - w, w], [-w, w - c], [-1, 1]],
    ]
    for (const [a, b, sign] of corners) {
      const n: P2 = [sign[0] * Math.SQRT1_2, sign[1] * Math.SQRT1_2]
      const p = (s: number, d = 0): P2 => [a[0] + (b[0] - a[0]) * s + n[0] * d, a[1] + (b[1] - a[1]) * s + n[1] * d]
      wall('brick', a, b, n, foot(...a), deck + 1)
      wall('glass', a, b, n, deck + 1, SOFFIT)
      for (let s = 0; s <= 1.001; s += 1 / 7) bar(kit, 'iron', at(...p(s, .08), deck + 1), at(...p(s, .08), SOFFIT), .09)
      wall('wood', p(.36, .1), p(.64, .1), n, deck, deck + 2.3)
      wall('iron', p(.496, .12), p(.504, .12), n, deck, deck + 2.3)
      // The corner of the soffit above the chamfer.
      const corner: P2 = [sign[0] * w, sign[1] * w]
      kit.face('fin', [0, -1, 0], at(...a, SOFFIT), at(...b, SOFFIT), at(...corner, SOFFIT))
      const tip = (s: number, d: number) => p(s, d)
      const landing: P2[] = [tip(0, 0), tip(1, 0), tip(1, 2.6), tip(0, 2.6)]
      kit.cap('fin', world(landing), deck)
      for (let k = 0; k < 9; k++) {
        const d = 2.6 + k * .34, y = deck - (k + 1) * .24
        const step: P2[] = [tip(.12, d), tip(.88, d), tip(.88, d + .36), tip(.12, d + .36)]
        kit.cap('fin', world(step), y + .24)
        wall('concrete', step[3], step[2], n, Math.min(y, G) - .2, y + .24)
      }
      for (const s of [.04, .96]) {
        const e = [p(s - .045), p(s + .045)], far = [p(s + .045, 6.4), p(s - .045, 6.4)]
        hull(kit, 'concrete', [at(...e[0], G - .6), at(...e[1], G - .6), at(...far[0], G - .6), at(...far[1], G - .6)],
          [at(...e[0], deck + 1.9), at(...e[1], deck + 1.9), at(...far[0], G + .5), at(...far[1], G + .5)])
      }
      solid([p(0), p(1), p(1, 4), p(0, 4)], deck + .4)
      solid([p(0, 4), p(1, 4), p(1, 6.4), p(0, 6.4)], G + 1.2)
    }

    // Walls of the cut quarter: two concrete blades that climb to the apex, edged in red.
    const blade = (p: (s: number, d: number) => P2, n: P2, stations: number[]) => {
      const top = (s: number) => Math.max(EAVE + .1, APEX + SLOPE * (s + (n[0] ? NV : NU)) + 1.5)
      stations.slice(1).forEach((b, i) => {
        const a = stations[i], ring = [p(a, -.3), p(b, -.3), p(b, .3), p(a, .3)]
        hull(kit, 'fin', ring.map(q => at(...q, foot(...q))),
          [at(...ring[0], top(a)), at(...ring[1], top(b)), at(...ring[2], top(b)), at(...ring[3], top(a))])
        bar(kit, 'red', at(...p(a, 0), top(a) + .05), at(...p(b, 0), top(b) + .05), .68, .1)
        if (!mobile) for (let y = G + 1.2; y < Math.min(top(a), top(b)) - .4; y += 1.2) {
          for (const d of [-.32, .32]) bar(kit, 'board', at(...p(a, d), y), at(...p(b, d), y), .03, .05)
        }
        solid(ring, (top(a) + top(b)) / 2)
      })
    }
    blade((s, d) => [NU + d, s], [0, -1], [-S + .4, -16.4, -13.5, -10.6, -7.7, -4.8, NV])
    blade((s, d) => [s, NV + d], [-1, 0], [-S + .4, -18.9, -16, -13.1, -10.2, -7.3, NU])
    // Stepped glazing of the presbytery, in the angle between the blades.
    {
      const a: P2 = [NU - .3, NV - 3.4], b: P2 = [NU - 3.4, NV - .3], top = 219.6
      wall('concrete', a, b, [-1, -1], G - 1, top)
      kit.cap('zinc', world([a, b, [NU, NV]]), top)
      for (let y = G + 3.4; y < top - 2; y += 3.1) {
        const p = (s: number, d: number): P2 => [a[0] + (b[0] - a[0]) * s - d * .71, a[1] + (b[1] - a[1]) * s - d * .71]
        for (const s of [.08, .39, .7]) wall('skylight', p(s, .06), p(s + .22, .06), [-1, -1], y, y + 2.1)
        hull(kit, 'fin', [p(0, 0), p(1, 0), p(1, .55), p(0, .55)].map(q => at(...q, y - .55)),
          [p(0, 0), p(1, 0), p(1, .55), p(0, .55)].map(q => at(...q, y - .25)))
      }
      solid([a, b, [NU, NV]], top)
    }

    // Round white bell tower with its sloping top and the bells in round openings.
    {
      const u = -7.2, v = -8.6, r = 2.5, bottom = G - 1, top = 223.6
      const g = new THREE.CylinderGeometry(r, r, top - bottom, mobile ? 10 : 20)
      const p = g.getAttribute('position')
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + .55 * p.getX(i) / r)
      g.computeVertexNormals()
      kit.add('tower', g, new THREE.Matrix4().makeTranslation(...at(u, v, (top + bottom) / 2)))
      for (const azimuth of [315, 135]) {
        const a = azimuth * Math.PI / 180, turn = Math.PI - a
        const on = (y: number, d: number) => new THREE.Matrix4().makeRotationY(turn)
          .setPosition(at(u, v, 0)[0] + Math.sin(a) * d, y, at(u, v, 0)[2] - Math.cos(a) * d)
        for (const [y, size] of [[222.2, .62], [220.5, .62], [217.5, .5]]) {
          kit.add('fin', new THREE.CircleGeometry(size + .16, 14), on(y, r + .03))
          kit.add('glass', new THREE.CircleGeometry(size, 14), on(y, r + .06))
          if (size > .55) kit.add('habit', new THREE.CylinderGeometry(.14, .34, .5, 8), on(y - .05, r + .06))
        }
      }
      solid([[u + r, v], [u + .7 * r, v + .7 * r], [u, v + r], [u - .7 * r, v + .7 * r], [u - r, v], [u - .7 * r, v - .7 * r], [u, v - r], [u + .7 * r, v - .7 * r]], top + .55)
      // The smaller white turret of the convent, with its brick slot.
      const t = f.p2(-17.4, -19.6)
      column(kit, 'white', t, G, 215.6, 1.7, 14)
      kit.panel('brick', [t[0] - 1.5, t[1] - 1.05], [t[0] - .65, t[1] - 1.8], 212.4, 214.9, [-.6, -.8], .2)
      obstacles.push({ ring: square(t, 1.7), top: 215.6 })
    }

    // Convent: two wings under single pitches that fall outwards, closed by concrete gables.
    const wing = (p: (a: number, s: number) => P2, n: P2, along: P2, section: [number, number][], s0: number, s1: number, gable: number) => {
      const [first, last] = [section[0], section[section.length - 1]]
      section.slice(1).forEach(([b, yb], i) => {
        const [a, ya] = section[i]
        quad('zinc', [0, 1, 0], at(...p(a, s0), ya), at(...p(b, s0), yb), at(...p(b, s1), yb), at(...p(a, s1), ya))
        for (const [s, side] of [[s0, -1], [s1, 1]]) {
          quad('concrete', out(along[0] * side, along[1] * side),
            at(...p(a, s), foot(...p(a, s))), at(...p(b, s), foot(...p(b, s))), at(...p(b, s), yb), at(...p(a, s), ya))
        }
        // Raised edge of the gable that faces the church.
        bar(kit, 'fin', at(...p(a, gable), ya + .25), at(...p(b, gable), yb + .25), .55, .5)
        solid([p(a, s0), p(b, s0), p(b, s1), p(a, s1)], (ya + yb) / 2 + .3)
      })
      wall('white', p(first[0], s0), p(first[0], s1), [-n[0], -n[1]], foot(...p(first[0], s0)), first[1])
      wall('white', p(last[0], s0), p(last[0], s1), n, foot(...p(last[0], s0)), last[1])
    }
    // The west wing stops under the ridge of the south one.
    wing((v, u) => [u, v], [0, 1], [1, 0], [[-27.2, 207.4], [-20.2, 212.5], [-17.2, 210.2]], -20.2, -1.2, -1.2)
    wing((u, v) => [u, v], [1, 0], [0, 1], [[-29.2, 207], [-20.2, 212.2], [-18.2, 212.2]], -27.2, -.5, -.5)
    // Two floors of loggias on the outer fronts.
    for (const [a, b, n] of [[[-28.7, -27.2], [-1.2, -27.2], [0, -1]], [[-29.2, -26], [-29.2, -.5], [-1, 0]]] as [P2, P2, P2][]) {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const p = (s: number, d: number): P2 => [a[0] + (b[0] - a[0]) * s / length + n[0] * d, a[1] + (b[1] - a[1]) * s / length + n[1] * d]
      for (const y of [G + 3.2, G + 6]) {
        const slab: P2[] = [p(0, 0), p(length, 0), p(length, 1.2), p(0, 1.2)]
        hull(kit, 'concrete', slab.map(q => at(...q, y - .3)), slab.map(q => at(...q, y)))
        hull(kit, 'fin', [p(0, 1.05), p(length, 1.05), p(length, 1.3), p(0, 1.3)].map(q => at(...q, y - .1)),
          [p(0, 1.05), p(length, 1.05), p(length, 1.3), p(0, 1.3)].map(q => at(...q, y + .85)))
        solid(slab, y + .85)
      }
      for (let s = 2; s < length - 1; s += 3.3) {
        for (const y of [G + .9, G + 3.3, G + 6.1]) wall('glass', p(s - .6, .06), p(s + .6, .06), n, y, y + (y > G + 6 ? 1.6 : 2.1))
      }
    }
    // Panels on the south wing.
    for (let v = -23; v < -4; v += 2.2) {
      const y = (u: number) => 207 + (u + 29.2) * 5.2 / 9 + .14
      kit.face('solar', [0, 1, 0], at(-27.6, v, y(-27.6)), at(-22, v, y(-22)), at(-22, v + 1.9, y(-22)), at(-27.6, v + 1.9, y(-27.6)))
    }
    // Plain concrete closes the basement where the two wings meet the church.
    box('concrete', -20.2, -18.2, NV, -.5, G - 1, 206)

    // The painted cross of San Damiano before the front; its place is estimated.
    {
      const u = -9.5, v = S + 3.2, y = ground(...f.p2(u, v))
      bar(kit, 'iron', at(u, v, y - .2), at(u, v, y + 2.6), .14)
      const cross = (m: string, du: number, y0: number, y1: number, d: number) => box(m, u - du, u + du, v - d, v + d, y + y0, y + y1)
      cross('red', .42, 2.5, 4.9, .07)
      cross('red', .95, 3.9, 4.55, .07)
      cross('red', .55, 4.9, 5.25, .07)
      cross('gold', .12, 2.8, 4.45, .09)
      cross('gold', .6, 4.12, 4.3, .09)
      obstacles.push({ ring: square(f.p2(u, v), .5), top: y + 5.3 })
    }

    const object = kit.build({
      zinc: paint(0x747876, 'smooth'), seam: paint(0x5e6260, 'smooth'), deckroof: paint(0x7b7e7a, 'smooth'), tower: render(0xdcd9cf),
      concrete: render(0x86827a), fin: render(0x9c988d), board: render(0x6d6960), white: render(0xdedbd1), brick: weather(new THREE.MeshLambertMaterial({ color: 0x8c4f39 }), 'brick'),
      glass: paint(0x2c353e, 'smooth'), pane: paint(0x45535d, 'smooth'), skylight: paint(0x8fa3ab, 'smooth'),
      frame: paint(0xa8946a, 'smooth'), grille: paint(0x383634, 'smooth'), lantern: paint(0xb4bfbf, 'smooth'),
      red: paint(0x97503e, 'smooth'), wood: paint(0x4f3022, 'smooth'), iron: paint(0x383433, 'smooth'),
      icon: paint(0xc3d3df, 'smooth'), habit: paint(0x5a3f2e, 'smooth'), gold: paint(0xd09b3d, 'smooth'),
      solar: paint(0x2e374a, 'smooth'), leaves: paint(0x5b7338, 'smooth'),
    })
    return { object, obstacles }
  },
} satisfies Place
