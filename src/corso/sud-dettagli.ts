import * as THREE from 'three'
import type { Ground } from '../geo.ts'
import { Kit, paint, type P2, type P3 } from '../places/kit.ts'
import sud from './sud.ts'
import type { Palazzo } from './types.ts'

// What the facade generator cannot draw: fins, canopies, blades, patches of brick, a mast. Heights are above the street level of each palazzo.
export type Wall = { length: number, d: P2, n: P2, level: number, at: (s: number, out: number, y: number) => P3 }

/** Front `i` of a palazzo: `s` runs left to right as seen from the street, `out` is the distance in front of the wall. */
export function wall(p: Palazzo, i: number, ground: Ground): Wall {
  const r = p.ring, a = r[i], b = r[(i + 1) % r.length]
  const sign = r.reduce((t, q, j) => { const o = r[(j + 1) % r.length]; return t + q[0] * o[1] - o[0] * q[1] }, 0) > 0 ? 1 : -1
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const n: P2 = [(b[1] - a[1]) * sign / length, (a[0] - b[0]) * sign / length]
  let d: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], o = a
  if (d[0] * n[1] - d[1] * n[0] < 0) { d = [-d[0], -d[1]]; o = b }
  const level = p.street ?? r.reduce((t, q) => t + ground(q[0], q[1]), 0) / r.length
  return { length, d, n, level, at: (s, out, y) => [o[0] + d[0] * s + n[0] * out, level + y, o[1] + d[1] * s + n[1] * out] }
}

const find = (text: string) => sud.palazzi.find(p => p.name.includes(text))!
const front = (p: Palazzo, ground: Ground, blank = false) => {
  const [i] = Object.entries(p.sides ?? {}).find(([, s]) => !!(s.blank || s.rear) === blank)!
  return wall(p, Number(i), ground)
}
const top = (p: Palazzo) => p.ground + p.floors * p.floor

/** Box set against a wall: along s0..s1, out o0..o1, height y0..y1. */
export function box(k: Kit, m: string, w: Wall, s0: number, s1: number, o0: number, o1: number, y0: number, y1: number) {
  const [x, y, z] = w.at((s0 + s1) / 2, (o0 + o1) / 2, (y0 + y1) / 2)
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(w.d[0], 0, w.d[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(w.n[0], 0, w.n[1]))
  k.add(m, new THREE.BoxGeometry(s1 - s0, y1 - y0, o1 - o0), basis.setPosition(x, y, z))
}

/** Vertical blade of thickness `t` at `s`, profile given as (out, height) points. */
function blade(k: Kit, m: string, w: Wall, s: number, t: number, profile: [number, number][]) {
  const at = (h: number, [o, y]: [number, number]) => w.at(s + h, o, y)
  const cap = (h: number) => profile.map(q => at(h, q))
  k.face(m, [w.d[0], 0, w.d[1]], ...cap(t / 2))
  k.face(m, [-w.d[0], 0, -w.d[1]], ...cap(-t / 2))
  const c = profile.reduce(([a, b], [o, y]) => [a + o / profile.length, b + y / profile.length], [0, 0])
  profile.forEach((q, i) => {
    const r = profile[(i + 1) % profile.length], mid = at(0, [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]), centre = at(0, c as [number, number])
    k.face(m, [mid[0] - centre[0], mid[1] - centre[1], mid[2] - centre[2]], at(-t / 2, q), at(t / 2, q), at(t / 2, r), at(-t / 2, r))
  })
}

/** Flat panel on a wall. */
function panel(k: Kit, m: string, w: Wall, pts: [number, number][], out = .04) {
  k.face(m, [w.n[0], 0, w.n[1]], ...pts.map(([s, y]) => w.at(s, out, y)))
}

export function dettagli(ground: Ground, mobile = false) {
  const k = new Kit()

  // Banca Intesa Sanpaolo: two floors of glass behind white fins every 1.5 m, grey band above the shopfronts, dark plinth.
  {
    const p = find('Banca Intesa'), w = front(p, ground), bays = 16
    const y0 = p.ground + .15, y1 = p.ground + 2 * p.floor
    panel(k, 'glass', w, [[0, y0], [w.length, y0], [w.length, y1], [0, y1]], .07)
    for (let i = 0; i <= bays; i++) {
      const s = i * w.length / bays
      blade(k, 'white', w, s, .12, [[0, y0], [.4, y0], [.4, y1], [0, y1]])
    }
    box(k, 'grey', w, 0, w.length, 0, .45, p.ground - .7, p.ground + .15)
    box(k, 'grey', w, 0, w.length, 0, .14, 0, .5)
  }

  // Palazzo giallo: white canopies over the balconies of the top floor.
  {
    const p = find('Palazzo giallo'), w = front(p, ground), rows = p.sides![Number(Object.entries(p.sides!).find(([, s]) => !s.blank && !s.rear)![0])].rows!
    const bay = w.length / rows[0].length, e = top(p)
    ;[...rows[0]].forEach((c, i) => { if (c === 'B') box(k, 'white', w, (i + .5) * bay - Math.min(1.4, bay * .56), (i + .5) * bay + Math.min(1.4, bay * .56), 0, 1.6, e - .3, e) })
  }

  // Soletta bianca: tall tapered white blades between the bays, green BNL sign on the blind south wall.
  {
    const p = find('Soletta'), w = front(p, ground), bays = 4, e = top(p)
    for (let i = 0; i <= bays; i++) blade(k, 'white', w, i * w.length / bays, .2, [[0, p.ground], [1.2, p.ground], [.25, e], [0, e]])
    const south = front(p, ground, true), near = south.at(0, 0, 0)[0] < south.at(south.length, 0, 0)[0] ? 0 : south.length
    const s0 = near === 0 ? .8 : south.length - 4.2
    panel(k, 'green', south, [[s0, 3.4], [s0 + 3.4, 3.4], [s0 + 3.4, 4.4], [s0, 4.4]], .05)
  }

  // Casa di mattoni: sandy masonry on the flank, an exposed brick patch near the corner.
  {
    const p = find('Casa di mattoni'), w = front(p, ground, true), e = top(p)
    const east = w.at(0, 0, 0)[0] > w.at(w.length, 0, 0)[0] ? 0 : w.length, dir = east === 0 ? 1 : -1
    const along = (u: number) => east + dir * u
    const patch = [[.7, 10.2], [3.4, 10.9], [5.1, 12.8], [4.6, 15.6], [2.2, 16.4], [.9, 14.6]] as [number, number][]
    panel(k, 'brick', w, patch.map(([u, y]) => [along(u), y] as [number, number]), .06)
    if (!mobile) {
      panel(k, 'brick', w, [[along(6.6), 12.4], [along(7.9), 12.7], [along(8.1), 14.4], [along(6.9), 14.2]], .06)
      const t = find('retrostante'), f = front(p, ground), roof = top(t) + (t.roof.attic ?? 0)
      box(k, 'brick', f, f.length - 6.4, f.length - 5.5, -13.6, -12.7, roof, roof + 3.2)
    }
  }

  // Torre olivastra: cell-phone mast on the roof, with its three panels.
  {
    const p = find('Torre olivastra'), w = front(p, ground), e = top(p) + (p.roof.attic ?? 0), s = w.length * .55, out = -7
    box(k, 'grey', w, s - .09, s + .09, out - .09, out + .09, e, e + 6.2)
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094, du = Math.cos(a) * .55, dv = Math.sin(a) * .55
      box(k, 'white', w, s + du - .28, s + du + .28, out + dv - .09, out + dv + .09, e + 3.6, e + 6.4)
    }
  }

  // Palazzo bianco d'angolo: green undersides of the balconies of the second floor.
  {
    const p = find('Palazzo bianco'), w = front(p, ground), n = p.sides![Number(Object.keys(p.sides!)[0])].rows![0].length
    const bay = w.length / n, y = p.ground + p.floor - .145, half = Math.min(1.25, bay * .44)
    for (let i = 0; i < n; i++) {
      const c = (i + .5) * bay
      k.face('green', [0, -1, 0], w.at(c - half, .02, y), w.at(c + half, .02, y), w.at(c + half, 1.03, y), w.at(c - half, 1.03, y))
    }
  }

  return k.build({
    white: paint(0xf2f3ef, 'smooth'),
    grey: paint(0x8d9194, 'smooth'),
    brick: paint(0xb4714f),
    glass: paint(0xa9bcc1, 'smooth'),
    green: paint(0x2f7a55, 'smooth'),
  })
}
