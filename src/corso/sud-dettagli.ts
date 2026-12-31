import * as THREE from 'three'
import type { Ground } from '../geo.ts'
import { Kit, paint, type P2, type P3 } from '../places/kit.ts'
import sud from './sud.ts'
import type { Palazzo, Side } from './types.ts'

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

export const find = (text: string) => sud.palazzi.find(p => p.name.includes(text))!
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
export function blade(k: Kit, m: string, w: Wall, s: number, t: number, profile: [number, number][]) {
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

/** Middle of every bay of a row, with its letter. */
function bays(w: Wall, row: string, widths = [...row].map(() => 1)) {
  const total = widths.reduce((t, x) => t + x, 0)
  let s = 0
  return [...row].map((kind, i) => { const a = s; s += widths[i] * w.length / total; return { kind, middle: (a + s) / 2 } })
}

export function shopBays(w: Wall, side: Side) {
  return bays(w, side.shops!, side.shopWidths).map(({ kind, middle }, i) => {
    const half = side.shopOpenings![i] / 2
    return { kind, middle, left: middle - half, right: middle + half }
  }).filter(b => b.kind !== '.')
}

/** Flat panel on a wall. */
export function panel(k: Kit, m: string, w: Wall, pts: [number, number][], out = .04) {
  k.face(m, [w.n[0], 0, w.n[1]], ...pts.map(([s, y]) => w.at(s, out, y)))
}

export function dettagli(ground: Ground, mobile = false) {
  const k = new Kit()

  // The plinth follows the piers, including the blind wall beside the single shutter.
  const yellow = find('Casa gialla'), pink = find('Casa rosa')
  for (const [p, i, pipes] of [[yellow, 0, [5.4, 10.55, 18.94, 23.8]], [pink, 0, [6.25, 14.8, 23.4, 32]], [pink, 3, [5.03]]] as const) {
    const w = wall(p, i, ground), plinth = p === pink ? .84 : 1.45
    let s = 0
    for (const { left, right } of shopBays(w, p.sides![i])) {
      box(k, 'fregi', w, s, left, 0, .065, -.3, plinth)
      s = right
    }
    box(k, 'fregi', w, s, w.length, 0, .065, -.3, plinth)
    if (p === pink) {
      for (const a of [0, w.length - .49]) box(k, 'cream', w, a, a + .49, 0, .075, plinth, top(p) - .3)
      for (const a of pipes) box(k, 'cream', w, a - .16, a + .16, 0, .055, p.ground, top(p) - .3)
      for (let j = 0; j < p.floors; j++) {
        const y = p.ground + p.floor * j
        box(k, 'cream', w, 0, w.length, 0, .09, y - .29, y + .09)
      }
      const side = p.sides![i]
      if (!mobile) for (const { kind, middle } of bays(w, side.rows![1], side.bayWidths)) {
        if (kind !== 'B') continue
        for (const dx of [-.94, -.32, .32, .94]) for (let j = 1; j < p.floors; j++) {
          const y = p.ground + j * p.floor - .135
          blade(k, 'pluviali', w, middle + dx, .045, [[.05, y - .23], [.05, y - .18], [.54, y], [.54, y - .045]])
        }
      }
    } else {
      if (!mobile) for (let a = .12; a < w.length - .1; a += .25) box(k, 'cream', w, a, a + .09, .12, .29, top(p) - .22, top(p) - .105)
      for (let j = 0, y = p.ground; y > plinth + .25; j++, y -= .42) {
        const width = j % 2 ? .62 : .4
        for (const a of [0, w.length - width]) box(k, 'cream', w, a, a + width, 0, .08, y - .4, y - .02)
      }
    }
    for (const a of pipes) {
      const e = top(p)
      k.add('pluviali', new THREE.CylinderGeometry(.055, .055, e, mobile ? 5 : 8).translate(...w.at(a, .16, e / 2)))
    }
  }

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

  // Palazzo giallo: cream piers between the columns of balconies, white canopies over the top ones.
  {
    const p = find('giallo con logge, Corso'), w = wall(p, 0, ground), e = top(p)
    const middles = bays(w, p.sides![0].rows![0], p.sides![0].bayWidths).filter(b => b.kind === 'B').map(b => b.middle)
    for (const s of [...middles.map(c => c - 2.22), middles.at(-1)! + 2.22]) box(k, 'cream', w, s - .62, s + .62, 0, .42, p.ground, e - .1)
    for (const c of middles) box(k, 'white', w, c - 1.75, c + 1.75, 0, 1.5, e - .1, e + .12)
    // Door to the terrace and flue, on the blind wall above it.
    const south = wall(p, 1, ground), foot = p.ground + 2 * p.floor + .3, length = e + 1.9 - foot
    panel(k, 'white', south, [[2.1, foot], [3.7, foot], [3.7, foot + 2.4], [2.1, foot + 2.4]], .03)
    panel(k, 'door', south, [[2.2, foot], [3.6, foot], [3.6, foot + 2.3], [2.2, foot + 2.3]], .05)
    k.add('flue', new THREE.CylinderGeometry(.11, .11, length, mobile ? 6 : 10), new THREE.Matrix4().makeTranslation(...south.at(.65, .2, foot + length / 2)))
  }

  // Its terrace over the corner loggia: white frame of the loggia, floor slab, zigzag railing.
  {
    const p = find('giallo con logge, Corso (est) (corpo 2)'), corso = wall(p, 0, ground), lane = wall(p, 1, ground), e = top(p), y = e + .3
    box(k, 'white', lane, -.02, .33, 0, .06, p.ground + p.floor, e)
    box(k, 'white', lane, -.1, lane.length, -.05, .12, e - .12, y)
    box(k, 'white', corso, 0, corso.length + .1, -.05, .1, e - .02, y)
    for (const [w, end] of [[corso, corso.length], [lane, 6.2]] as [Wall, number][]) {
      for (const h of [.08, .98]) box(k, 'rails', w, 0, end, -.03, .02, y + h, y + h + .04)
      const n = Math.round(end / (mobile ? .8 : .3)), d = end / n
      for (let i = 0; i < n; i++) {
        const [a, b] = i % 2 ? [y + .1, y + .98] : [y + .98, y + .1]
        k.face('rails', [w.n[0], 0, w.n[1]], w.at(i * d, 0, a), w.at(i * d + .05, 0, a), w.at((i + 1) * d + .05, 0, b), w.at((i + 1) * d, 0, b))
      }
    }
  }

  // Soletta bianca: two cages of concrete in front of the balconies, a sail-shaped blade per floor at both ends.
  {
    const p = find('Soletta bianca'), w = wall(p, 5, ground), e = top(p), widths = p.sides![5].bayWidths!
    const edges = widths.reduce((t, x) => [...t, t.at(-1)! + x * w.length / 50.96], [0])
    for (const [first, last] of [[3, 6], [10, 13]]) {
      for (const i of [first, last]) for (let f = 0; f < p.floors; f++) {
        const y = p.ground + f * p.floor
        blade(k, 'concrete', w, edges[i], .28, [[.25, y - .16], [1.32, y - .16], [1.32, y + p.floor - .16], [.8, y + p.floor - .16], [.25, y + 1.05]])
      }
      for (let i = first + 1; i < last; i++) box(k, 'concrete', w, edges[i] - .17, edges[i] + .17, 1.02, 1.32, p.ground - .16, e)
      box(k, 'concrete', w, edges[first] - .14, edges[last] + .14, 0, 1.36, e - .16, e + .12)
    }
    // The shop on the corner: a green board on the blind flank.
    const south = wall(p, 6, ground)
    panel(k, 'green', south, [[1.4, 3.35], [5, 3.35], [5, 3.95], [1.4, 3.95]], .09)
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
    const p = find('Palazzo bianco'), w = wall({ ...p, ring: [p.ring[1], p.ring[3], p.ring[4], p.ring[0]] }, 0, ground), n = p.sides![1].rows![0].length
    const bay = w.length / n, y = p.ground + p.floor - .145, half = Math.min(1.25, bay * .44)
    for (let i = 0; i < n; i++) {
      const c = (i + .5) * bay
      k.face('green', [0, -1, 0], w.at(c - half, .02, y), w.at(c + half, .02, y), w.at(c + half, 1.03, y), w.at(c - half, 1.03, y))
    }
  }

  // Palazzo crema: grey pilasters and friezes with pale discs, brackets under the balconies and, in threes, under the eaves.
  {
    const [north, south, wing] = [1, 2, 3].map(i => find(`lesene grigie, Corso (est) (corpo ${i})`))
    const first = north.ground, e = top(north), slab = first - .14
    // Pilasters as [middle, width] and downpipes, in metres from the left of each front.
    const fronts: [Palazzo, number, [number, number][], number[]][] = [
      [north, 0, [[.36, .72], [15.47, .86]], [5.5]],
      [south, 0, [[17.7, .6], [23.1, .6], [34.58, .76]], [.9, 18.3, 29.1]],
      [south, 1, [[.38, .76]], []],
      [wing, 0, [[7.8, .76]], [.3]],
    ]
    for (const [p, i, pilasters, pipes] of fronts) {
      const w = wall(p, i, ground), side = p.sides![i], openings = bays(w, side.rows![0], side.bayWidths).filter(b => b.kind !== '.')
      const strip = (y0: number, y1: number, gaps: number[], half = [.76], m = 'lesene') => {
        let s = 0
        for (const [j, g] of [...gaps, null].entries()) {
          const room = half[j % half.length], end = g === null ? w.length : g - room
          if (end - s > .1) panel(k, m, w, [[s, y0], [end, y0], [end, y1], [s, y1]], .05)
          if (g !== null) s = g + room
        }
      }
      strip(first + .02, first + .92, openings.filter(b => b.kind === 'B').map(b => b.middle))
      strip(e - 1.42, e - .92, openings.map(b => b.middle))
      if (side.shopOpenings) {
        const lots = bays(w, side.shops!, side.shopWidths).map((b, j) => ({ ...b, half: side.shopOpenings![j] / 2 + (b.kind === 'F' ? .28 : .02) })).filter(b => b.kind !== '.')
        for (const [y0, y1] of [[-.5, .98], [1.02, 1.1]]) strip(y0, y1, lots.map(b => b.middle), lots.map(b => b.half), 'zoccolo')
      }
      for (const [s, width] of pilasters) box(k, 'lesene', w, s - width / 2, s + width / 2, 0, .1, first, e - .3)
      for (const s of pipes) box(k, 'pluviali', w, s - .05, s + .05, .02, .13, .1, e - .1)
      for (const { kind, middle } of openings) {
        if (kind === 'B') for (let y = slab; y < e - 3; y += north.floor) for (const s of [-1.3, 1.3])
          blade(k, 'lesene', w, middle + s, .22, [[0, y - .7], [.16, y - .7], [.34, y - .42], [.8, y - .2], [.8, y], [0, y]])
        // Wide flat frames under a flared lintel; the top floor meets the frieze.
        for (let y = first; y < e - 1; y += north.floor) {
          const last = y > e - 5, low = y + (kind === 'B' ? .04 : .7), high = y + (last ? 2.65 : 2.95)
          for (const d of [-1, 1]) panel(k, 'lesene', w, [[middle + d * .6, low], [middle + d * .86, low], [middle + d * .86, high], [middle + d * .6, high]], .05)
          if (!last) {
            panel(k, 'lesene', w, [[middle - .86, high], [middle + .86, high], [middle + .86, high + .28], [middle - .86, high + .28]], .05)
            box(k, 'lesene', w, middle - 1, middle + 1, 0, .16, high + .28, high + .42)
          }
        }
        for (const s of [-.95, 0, .95]) blade(k, 'lesene', w, middle + s, .2, [[0, e - .9], [.16, e - .84], [.34, e - .5], [.74, e - .28], [.74, e - .1], [0, e - .1]])
      }
      if (mobile) continue
      const disc = (s: number, y: number, r: number, out: number) => panel(k, 'fregi', w, Array.from({ length: 16 }, (_, j): [number, number] => [s + r * Math.cos(j * Math.PI / 8), y + r * Math.sin(j * Math.PI / 8)]), out)
      const between = openings.slice(1).filter(b => b.kind === 'B').map((b, j) => (b.middle + openings[j].middle) / 2)
      const clear = (s: number) => pilasters.every(([q, width]) => Math.abs(s - q) > width / 2 + .3)
        && pipes.every(q => Math.abs(s - q) > .27) && s > .3 && s < w.length - .3
      for (const s of between.filter(clear)) disc(s, first + .48, .2, .06)
      // The last bay has no balcony, and its frieze carries outlined panels.
      if (p === south && i === 0) for (const [s, half] of [[28.45, 1.1], [30.7, .34], [33, 1.05]]) {
        disc(s, first + .48, .2, .062)
        for (const [a, b, c, d] of [[-half, half, .24, .28], [-half, half, .68, .72], [-half, .04 - half, .24, .72], [half - .04, half, .24, .72]])
          panel(k, 'fregi', w, [[s + a, first + c], [s + b, first + c], [s + b, first + d], [s + a, first + d]], .058)
      }
      for (const s of [...between, ...openings.flatMap(b => [b.middle - 1.2, b.middle + 1.2])].filter(clear)) disc(s, e - 1.17, .2, .06)
      for (const [s] of pilasters) {
        disc(s, first + .48, .22, .115)
        disc(s, e - 1.9, .2, .115)
        for (const [dx, low] of [[-.18, 3], [0, 3.25], [.18, 3]]) panel(k, 'fregi', w, [[s + dx - .025, e - low], [s + dx + .025, e - low], [s + dx + .025, e - 2.05], [s + dx - .025, e - 2.05]], .115)
      }
    }
    // Railing of the terrace cut into the roof at the northern end.
    const w = wall(north, 0, ground), y = e + .1
    for (const h of [.42, .8]) box(k, 'fregi', w, 6.3, 13.6, -.35, -.31, y + h, y + h + .04)
    for (let s = 6.3, n = mobile ? 6 : 24, d = 7.26 / n; s < 13.7; s += d) box(k, 'fregi', w, s, s + .03, -.35, -.31, y, y + .8)
  }

  return k.build({
    lesene: paint(0x77767b, 'smooth'),
    fregi: paint(0xd9d3c6, 'smooth'),
    pluviali: paint(0x4a3a34, 'smooth'),
    zoccolo: paint(0xb3a998, 'smooth'),
    white: paint(0xf2f3ef, 'smooth'),
    cream: paint(0xe9e1cb),
    concrete: paint(0xdcdad2),
    rails: paint(0xc3c4bf, 'smooth'),
    door: paint(0x4d4a45, 'smooth'),
    flue: paint(0xaeb4b8, 'smooth'),
    grey: paint(0x8d9194, 'smooth'),
    brick: paint(0xb4714f),
    glass: paint(0xa9bcc1, 'smooth'),
    green: paint(0x2f7a55, 'smooth'),
  })
}
