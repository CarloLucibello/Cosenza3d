import * as THREE from 'three'
import { random, type Ground } from '../geo.ts'
import { weather } from '../materials.ts'
import { Kit, paint, type P2, type P3 } from '../places/kit.ts'
import { poster } from '../places/ovest/insegne.ts'
import { addPlants, kinds, plant, type Plant } from '../vegetation.ts'
import sud from './sud.ts'
import { rise } from './palazzo.ts'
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
export const top = (p: Palazzo) => p.ground + rise(p)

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
function bays(w: Wall, row: string, widths = [...row].map(() => 1), length = w.length) {
  const total = widths.reduce((t, x) => t + x, 0)
  let s = 0
  return [...row].map((kind, i) => { const a = s; s += widths[i] * length / total; return { kind, middle: (a + s) / 2 } })
}

export function shopBays(w: Wall, side: Side, length = w.length) {
  return bays(w, side.shops!, side.shopWidths, length).flatMap(({ kind, middle }, i) => {
    const width = side.shopOpenings?.[i]
    if (kind === '.' || !width) return []
    return [{ kind, middle, left: middle - width / 2, right: middle + width / 2 }]
  })
}

/** Flat panel on a wall. */
export function panel(k: Kit, m: string, w: Wall, pts: [number, number][], out = .04) {
  k.face(m, [w.n[0], 0, w.n[1]], ...pts.map(([s, y]) => w.at(s, out, y)))
}

export function dettagli(ground: Ground, mobile = false) {
  const k = new Kit(), boards = new THREE.Group()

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

  // The two volumes have slightly different ground levels but share one ribbon of glass.
  const bank = find('Banca Intesa'), corner = find('Banca Intesa Sanpaolo (lame bianche) (corpo 2)')
  const sill = bank.ground + .32 + wall(bank, 1, ground).level
  for (const [p, i, bays] of [[bank, 1, 12], [corner, 2, 4], [corner, 3, 5]] as const) {
    const w = wall(p, i, ground), y0 = sill - w.level, y1 = y0 + 3.9
    panel(k, 'glass', w, [[0, y0], [w.length, y0], [w.length, y1], [0, y1]], .12)
    for (let j = i === 2 ? 1 : 0; j <= bays; j++) {
      const s = j * w.length / bays
      blade(k, 'white', w, s, .16, [[0, y0], [.58, y0], [.58, y1], [0, y1]])
    }
    for (const y of [y0 + .28, y1 - .9]) box(k, 'rails', w, 0, w.length, .12, .18, y, y + .09)
    for (const y of [y0, y1]) box(k, 'white', w, 0, w.length, 0, .62, y - .12, y + .04)
    box(k, 'grey', w, 0, w.length, 0, .45, y0 - 1.18, y0 - .41)
  }

  // White house on Piazza Mancini, C3D-1D170BAF, photos 12–15: string course over the shops, smooth corners, frames of the openings, projecting plinth, signs.
  {
    const p = find('Casa bianca'), signs = [['EDICOLA SPACCAROTELLA', '#8c2f35', '#efece6'], null, ['EUROBET', '#f4f4f2', '#22262d']] as const
    for (const i of [4, 5]) {
      const w = wall(p, i, ground), openings = shopBays(w, { shopOpenings: [2.3, 3.4, 2.4], ...p.sides![i] })
      for (const [y, h, o] of [[p.ground - .42, .12, .07], [p.ground - .22, .1, .1], [p.ground - .06, .12, .16]]) box(k, 'bianco', w, 0, w.length, 0, o, y, y + h)
      for (const a of [0, w.length - .55]) box(k, 'bianco', w, a, a + .55, 0, .06, .9, top(p) - .3)
      let s = 0
      for (const { left, right } of openings) {
        box(k, 'zoccolo-bianco', w, s, left - .22, 0, .1, -.4, .9)
        box(k, 'bianco', w, left - .24, left, 0, .07, 0, 3.75)
        box(k, 'bianco', w, right, right + .24, 0, .07, 0, 3.75)
        box(k, 'bianco', w, left - .24, right + .24, 0, .09, 3.55, 3.75)
        s = right + .22
      }
      box(k, 'zoccolo-bianco', w, s, w.length, 0, .1, -.4, .9)
      // The plate of the square on the corner pier, left of the newsstand (photo 13).
      if (i === 5) {
        const [x, y, z] = w.at(.6, .11, 2.05)
        poster(boards, [x, z], w.n, y, .56, .34, 'Targa piazza Mancini', '#efece5', (g, W, H) => {
          g.strokeStyle = '#8b8780'; g.lineWidth = 2; g.strokeRect(2, 2, W - 4, H - 4)
          g.fillStyle = '#3a3a3a'; g.font = `bold ${Math.floor(H * .2)}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
          ;['PIAZZA', 'GIACOMO', 'MANCINI'].forEach((t, j) => g.fillText(t, W / 2, H * (.22 + .28 * j), W * .8))
        })
      }
      if (i === 5) for (const [j, sign] of signs.entries()) if (sign) {
        const { left, right } = openings[j], [x, y, z] = w.at((left + right) / 2, .1, 3.3)
        poster(boards, [x, z], w.n, y, right - left, .46, sign[0], sign[2], (g, W, H) => { g.fillStyle = sign[1]; g.font = `bold ${Math.floor(H * .6)}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sign[0], W / 2, H / 2, W * .94) })
      }
    }
  }

  // Yellow house beside it: cornice over the shops, shop boards, pipes, and the pots before the shutters.
  {
    const p = find('Casa gialla a balconi'), w = wall(p, 5, ground)
    box(k, 'gronda', w, 0, w.length, 0, .32, p.ground - .28, p.ground + .1)
    for (const s of [.35, 16.4, 20.3, 24.3, 28.3, 32.3, 36.3]) box(k, 'pluviali', w, s, s + .11, .02, .13, p.ground + .1, top(p) - .2)
    for (const [s, text] of [[2, 'Magie di Grano'], [6, 'Magie di Grano']] as const) {
      const [x, y, z] = w.at(s, .08, 3.5)
      poster(boards, [x, z], w.n, y, 2.5, .62, text, '#dfe2e4', (g, W, H) => { g.fillStyle = '#a83a63'; g.font = `italic ${Math.floor(H * .5)}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2, W * .9) })
    }
    for (let i = 0; i < 5; i++) {
      const s = 5.4 + i * 1.5
      box(k, 'cotto', w, s, s + 1.15, 2.1, 2.6, .1, .55)
      box(k, 'siepe', w, s + .05, s + 1.1, 2.08, 2.62, .5, .95)
    }
  }

  // Tall glazed first floor on Via Piave behind round columns, C3D-78B7D206, photo 5.
  {
    const p = find('Palazzo ovest (Corso) B2 (corpo 2)'), w = wall(p, 5, ground), y0 = p.ground + .1, y1 = p.ground + p.floor - .25, n = 6
    for (let i = 0; i <= n; i++) k.add('concrete', new THREE.CylinderGeometry(.2, .2, y1 - y0, mobile ? 7 : 12), new THREE.Matrix4().setPosition(...w.at(.35 + i * (w.length - .7) / n, .3, (y0 + y1) / 2)))
    box(k, 'grey', w, 0, w.length, 0, .62, y0 - .3, y0)
    box(k, 'grey', w, 0, w.length, 0, .62, y1, y1 + .3)
    const [x, y, z] = w.at(w.length * .42, .06, (y0 + y1) / 2)
    poster(boards, [x, z], w.n, y, 7.4, 1.5, 'SERVICE', null, (g, W, H) => { g.strokeStyle = '#e4e8ee'; g.lineWidth = H * .045; g.font = `bold ${Math.floor(H * .86)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('SERVICE', W / 2, H / 2, W * .96) })
  }

  // Palazzo giallo: cream piers between the columns of balconies, white canopies over the top ones.
  {
    const p = find('giallo con logge, Corso'), w = wall(p, 0, ground), e = p.ground + p.floors * p.floor
    const middles = bays(w, p.sides![0].rows![0], p.sides![0].bayWidths).filter(b => b.kind === 'B').map(b => b.middle)
    for (const s of [...middles.map(c => c - 2.22), middles.at(-1)! + 2.22]) box(k, 'white', w, s - .62, s + .62, 0, .42, p.ground, e - .1)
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
    const p = find('Soletta bianca'), e = top(p)
    for (const [side, first, last] of [[5, 3, 6], [5, 10, 13], [6, 2, 4], [6, 7, 9]]) {
      const w = wall(p, side, ground), widths = p.sides![side].bayWidths!
      const total = widths.reduce((a, b) => a + b)
      const edges = widths.reduce((t, x) => [...t, t.at(-1)! + x * w.length / total], [0])
      for (const i of [first, last]) for (let f = 0; f < p.floors; f++) {
        const y = p.ground + f * p.floor
        blade(k, 'concrete', w, edges[i], .2, [[.25, y - .16], [1.32, y - .16], [1.32, y + p.floor - .16], [.8, y + p.floor - .16], [.25, y + 1.05]])
      }
      for (let i = first + 1; i < last; i++) box(k, 'concrete', w, edges[i] - .12, edges[i] + .12, 1.02, 1.32, p.ground - .16, e)
      box(k, 'concrete', w, edges[first] - .14, edges[last] + .14, 0, 1.36, e - .16, e + .12)
    }
  }

  // Casa di mattoni: sandy masonry on the flank, an exposed brick patch near the corner.
  {
    const p = find('Casa di mattoni'), w = front(p, ground, true), e = top(p)
    const east = w.at(0, 0, 0)[0] > w.at(w.length, 0, 0)[0] ? 0 : w.length, dir = east === 0 ? 1 : -1
    const along = (u: number) => east + dir * u
    const patch = [[.24, 1.13], [.76, 1.18], [1.1, 1.45], [1.42, 1.36], [2.56, 1.94], [2.42, 2.25],
      [3.1, 2.54], [2.87, 2.79], [3.13, 3.17], [2.11, 3.24], [1.74, 3.63], [.56, 3.52], [.37, 3.11], [.22, 2.86]]
    for (const [i, [u, drop]] of patch.entries()) {
      const [v, next] = patch[(i + 1) % patch.length]
      panel(k, 'brick', w, [[along(1.6), e - 2.4], [along(u), e - drop], [along(v), e - next]], .025)
    }
    if (!mobile) {
      panel(k, 'brick', w, [[along(6.6), e - 2.1], [along(7.9), e - 1.8], [along(8.1), e - .6], [along(6.9), e - .8]], .025)
      const t = find('retrostante'), f = front(p, ground), roof = top(t) + (t.roof.attic ?? 0)
      box(k, 'chimney', f, f.length - 6.4, f.length - 5.5, -13.6, -12.7, roof, roof + 3.2)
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

  // Viale Trieste (C3D-1D170BAF, photo 7): maples in pits of soil along the kerb, about 8 m apart, in front of the white house and the yellow one.
  {
    const rand = random(1774), maples: Plant[] = []
    for (const [p, i, from, to] of [[find('Casa bianca'), 5, 5.5, 17], [find('Casa gialla a balconi'), 5, 3, 40]] as const) {
      const w = wall(p, i, ground)
      for (let s = from; s < Math.min(to, w.length - 1); s += 8.2) {
        const [x, , z] = w.at(s, 2.1, 0)
        maples.push(plant(x, ground(x, z) + .1, z, kinds.broadleaf, 70 + Math.floor(rand() * 10), rand, .9, 26 + Math.floor(rand() * 4)))
      }
    }
    addPlants(maples)
  }

  const group = k.build({
    lesene: paint(0x77767b, 'smooth'),
    fregi: paint(0xd9d3c6, 'smooth'),
    pluviali: paint(0x4a3a34, 'smooth'),
    zoccolo: paint(0xb3a998, 'smooth'),
    white: paint(0xf2f3ef, 'smooth'),
    cream: paint(0xe9e1cb),
    concrete: paint(0xf3f4f5, 'smooth'),
    rails: paint(0xc3c4bf, 'smooth'),
    door: paint(0x4d4a45, 'smooth'),
    flue: paint(0xaeb4b8, 'smooth'),
    grey: paint(0x8d9194, 'smooth'),
    brick: weather(new THREE.MeshLambertMaterial({ color: 0xc28b6b }), 'brick'),
    chimney: paint(0xb4714f),
    glass: paint(0x73a6bd, 'smooth'),
    bianco: paint(0xdedad1, 'smooth'),
    'zoccolo-bianco': paint(0xa79d93),
    gronda: paint(0xbda574),
    cotto: paint(0xa3755c),
    siepe: paint(0x3c5230),
  })
  boards.traverse(o => { if (o instanceof THREE.Mesh) o.userData.range = mobile ? 110 : 500 })
  return group.add(boards)
}
