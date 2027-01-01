import type { Ground, Obstacle } from '../../geo.ts'
import { facciata, type FacadeKit } from '../facciata.ts'
import type { P2, P3 } from '../kit.ts'
import { half } from './chiesa.ts'
import { centinato, corona, ellisse, muro, rettangolo, type Face, type Vano } from './muro.ts'

const west = 11.7, end = -21.6, tall = -15.4, low = -20.1, slope = .27
export const terrazza = 244.27

/** The two storeys beside the church, with their hipped roof, the shops below and the terrace over the low building. */
export function ala(k: FacadeKit, f: Face, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const near = k.details, n = facciata(near, f.at(-half), f.at(half), 0), up: P3 = [0, 1, 0]
  const p3 = (x: number, y: number, d: number): P3 => { const [u, v] = f.at(x, d); return [u, y, v] }
  const g = facciata(k, f.at(west), f.at(west, end), 0), h = facciata(near, f.at(west), f.at(west, end), 0), s = (v: number) => v + end / 2
  const infisso = (v: Face, w: Face, x: number, y: number, l: number, a: number, d: number, leaf = 'persiana') => {
    v.panel('legno', x, y, l, a, d)
    for (const i of [-1, 1]) w.panel(leaf, x + i * l * .235, y + .09, l * .4, a - .18, d + .015)
  }

  // Front on the terrace.
  muro(k, f, 'crema', [[half, 242], [west, 242], [west, 252.36], [half, 252.36]], [
    { profilo: centinato(6.86, terrazza, .92, 2.88, 10), rientro: .28, spalla: 'pietra', fondo: 'legno' },
    { profilo: rettangolo(8.7, 245.6, 1.25, 2.05), rientro: .16, fondo: 'legno' },
    { profilo: rettangolo(8.75, 249.3, 1.22, 2.05), rientro: .1, fondo: 'legno' },
    { profilo: ellisse(8.69, 252.03, .28, .16, 16), rientro: .22, fondo: 'ombra' },
  ])
  infisso(f, n, 8.75, 249.3, 1.22, 2.05, -.09)
  infisso(f, n, 8.7, 245.6, 1.25, 2.05, -.15)
  n.panel('ombra', 6.86, 246.62, .9, .5, -.25, .44)
  for (let i = 1; i < 6; i++) {
    const a = i * Math.PI / 6
    n.relief('legno', [[6.86, 246.6], [6.86 + .44 * Math.cos(a) + .015, 246.62 + .44 * Math.sin(a)], [6.86 + .44 * Math.cos(a) - .015, 246.64 + .44 * Math.sin(a)]], -.23)
  }
  corona(k, f, 'portale2', 6.86, 246.69, .46, .75, .06, 0, 9, 0, 180)
  for (const i of [-1, 1]) {
    f.block('portale2', 6.86 + i * .605, terrazza, .29, 2.42, .06)
    n.block('portale2', 6.86 + i * .605, 246.52, .36, .16, .1)
  }
  for (let i = 0; i <= 9; i++) n.block('ferro', 8.07 + i * .14, 245.5, .025, 2.25, .1, .075)
  for (const y of [245.52, 246.3, 247.05, 247.72]) n.block('ferro', 8.7, y, 1.3, .03, .11, .07)
  n.block('ombra', 7.95, 245.6, .22, .3, .1)
  const cornice = (v: Face, w: Face, x0: number, x1: number, occhi: number[]) => {
    v.block('giallo', (x0 + x1) / 2, 252.3, x1 - x0, .12, .09)
    v.block('giallo', (x0 + x1) / 2, 252.42, x1 - x0, .12, .2)
    // A thin moulding frames the upper storey and rises around each round window.
    const riga = (a: number, b: number) => w.block('fascia', (a + b) / 2, 251.86, b - a, .035, .025)
    let from = x0 + .45
    for (const o of occhi) {
      riga(from, o - .4)
      corona(near, v, 'fascia', o, 252.03, .3, .36, .03, 0, 14)
      from = o + .4
    }
    riga(from, x1 - .45)
  }
  cornice(f, n, half + .02, west, [8.69])

  // Front on the street: two storeys of dwellings over the shops.
  const alte = [[1.51, 1.12, 248.95, 1.95], [4.3, .7, 249.15, 1], [6.25, 1.1, 248.95, 1.95], [10.97, 1.15, 248.95, 1.95], [14.15, 1, 248.95, 1.95]]
  const basse = [[1.57, 1.1, 245.5, 1.75], [6.27, 1.35, 244.72, 2.6], [11, 1.4, 244.72, 2.6], [14.32, 1, 245.5, 1.75]], occhi = [1.5, 6.25, 11, 14.2]
  const street = Math.min(...[0, 5, 10, 15, 20].map(v => ground(...g.at(s(v))))) - .4
  const vani: Vano[] = [...alte, ...basse].map(([v, l, y, a]) => ({ profilo: rettangolo(s(v), y, l, a), rientro: .14, fondo: 'legno' }))
  muro(k, g, 'crema', [[s(0), 244.2], [s(20), 244.2], [s(20), 250.7], [s(-tall), 250.7], [s(-tall), 252.36], [s(0), 252.36]],
    [...vani, ...occhi.slice(0, 3).map(v => ({ profilo: ellisse(s(v), 252.03, .28, .16, 16), rientro: .22, fondo: 'ombra' }))])
  for (const [v, l, y, a] of [...alte, ...basse]) infisso(g, h, s(v), y, l, a, -.13, y < 248 ? 'vetro' : 'persiana')
  for (const [v, l, y, a] of alte) h.block('crema', s(v), y - .07, l + .16, .07, .1)
  for (const [v, l, y, a] of basse) {
    for (const i of [-1, 1]) g.panel('giallo', s(v) + i * (l / 2 + .12), y - .05, .24, a + .3, .03)
    g.panel('giallo', s(v), y + a, l + .02, .25, .03)
    if (y < 245) {
      // Balcony on a thin slab, with a bellied railing.
      g.block('pietraScura', s(v), 244.56, 2.7, .12, .78)
      for (const y of [244.72, 245.58]) h.block('ferro', s(v), y, 2.7, .035, .77, .735)
      for (let i = 0; i <= 18; i++) h.block('ferro', s(v) - 1.33 + i * .148, 244.68, .02, .92, .765, .745)
      for (const i of [-1, 1]) for (const y of [244.72, 245.58]) h.block('ferro', s(v) + i * 1.335, y, .035, .035, .75)
      obstacles.push({ ring: g.footprint(s(v), 2.7, .78), top: 245.62, overhead: true })
    }
  }
  cornice(g, h, s(0), s(-tall), occhi.map(s))
  for (const [v, top] of [[.07, 252.3], [9, 252.3], [15.32, 250.8]]) { const y = v < 1 ? 244.3 : ground(...g.at(s(v), .1)) - .1; g.block('rame', s(v), y, .11, top - y, .15, .03) }
  g.block('pietra', s(17.75), 250.62, 4.7, .16, .14)
  g.block('pietra', s(17.75), 250.78, 4.75, .14, .26)
  // The last bay shows the stone of the convent.
  muro(k, g, 'pietra', [[s(20), street], [s(21.6), street], [s(21.6), 253.6], [s(20), 253.6]])
  k.wall('pietra', g.at(s(20)), g.at(s(20), -6), 250.6, 253.6, 1)

  // Shop with its dark sign and rolling shutters, then the café under the awnings.
  muro(k, g, 'ocra', [[s(0), street], [s(20), street], [s(20), 244.2], [s(0), 244.2]], [
    { profilo: rettangolo(s(4.28), street + .02, 6.7, 243.4 - street), rientro: .45, spalla: 'verde', fondo: 'vetroScuro' },
    { profilo: rettangolo(s(10.8), street + .02, 1.2, 243.35 - street), rientro: .3, fondo: 'vetroScuro' },
    { profilo: rettangolo(s(14.6), 241.9, 1.3, 1.35), rientro: .18, fondo: 'vetroScuro' },
    { profilo: rettangolo(s(17.6), street + .02, 1.3, 243.3 - street), rientro: .3, fondo: 'vetroScuro' },
  ])
  for (const [v, l] of [[3.5, 1.4], [4.95, 1.4]]) {
    g.panel('serranda', s(v), street, l, 243.4 - street, -.1)
    if (!mobile) for (let y = 241.1; y < 243.35; y += .12) h.block('serrandaScura', s(v), y, l, .025, -.075, -.1)
  }
  for (const v of [1.55, 2.78, 5.67, 7.05]) h.block('verde', s(v), street, .09, 243.4 - street, -.05, -.44)
  g.block('verde', s(4.28), 243.3, 7.9, .92, .16)
  for (const [v, l] of [[1.95, 2.85], [4.42, 1.55], [6.7, 2.7]]) {
    h.panel('fascia', s(v), 243.5, l, .58, .17)
    h.panel('verdeScuro', s(v), 243.53, l - .06, .52, .175)
  }
  g.block('cotto', s(4.3), 244.2, 8.5, .07, .32)
  if (!mobile) for (const v of [10.9, 13.4]) h.oval('ombra', s(v), 243.85, .12, .12, .02, 10)
  for (const [a, b, d] of [[9.7, 13, 1.9], [12.9, 16.4, 2.3], [16.3, 19.8, 1.9]]) {
    const at = (v: number, y: number, d: number): P3 => { const [u, w] = g.at(s(v), d); return [u, y, w] }
    const tenda = [at(a, 243.7, .05), at(b, 243.7, .05), at(b, 242.95, d), at(a, 242.95, d)]
    k.face('telo', up, ...tenda)
    k.face('teloSotto', [0, -1, 0], ...tenda.map(([x, y, z]): P3 => [x, y - .015, z]))
    k.face('telo', [g.out[0], 0, g.out[1]], at(a, 242.96, d), at(b, 242.96, d), at(b, 242.8, d), at(a, 242.8, d))
    for (const v of [a + .15, b - .15]) h.block('ferro', s(v), 242.9, .03, .03, d - .02, .05)
  }

  // Roofs: hipped at the corner, lower beyond the second pipe. Tiles hide the slabs, a gutter runs under the edge.
  const over = .38, e = 252.44, y = (x: number, d: number) => e + slope * Math.min(west + over - x, over - d), x1 = west + over
  const falda = (m: string, drop: number, normal: P3) => {
    k.face(m, normal, p3(half, y(half, over) - drop, over), p3(x1, e - drop, over), p3(half, y(half, -5.94) - drop, -5.94))
    k.face(m, normal, p3(x1, e - drop, over), p3(x1, e - drop, tall - .12), p3(half, y(half, tall) - drop, tall - .12), p3(half, y(half, -5.94) - drop, -5.94))
  }
  falda('tegole', 0, up)
  falda('trave', .1, [0, -1, 0])
  f.block('rame', (half + x1) / 2 - .04, e - .13, x1 - half + .16, .13, over + .07, over - .06)
  g.block('rame', s((-tall - over) / 2), e - .13, -tall + over + .1, .13, over + .07, over - .06)
  k.face('crema', [-f.out[0], 0, -f.out[1]], p3(west, 250.6, tall), p3(half, 250.6, tall), p3(half, y(half, tall) - .02, tall), p3(west, y(west, tall) - .02, tall))
  const z = (x: number) => 250.95 + slope * (west + .25 - x)
  k.face('tegole', up, p3(west + .25, z(west + .25), tall), p3(west + .25, z(west + .25), low), p3(half, z(half), low), p3(half, z(half), tall))
  k.face('tegole', up, p3(west, 253.6, low), p3(west, 253.6, end), p3(4.7, 253.6, -22.4), p3(half, 253.6, low))
  k.wall('pietra', f.at(half, low), f.at(west, low), 250.8, 253.6, 1)
  obstacles.push({ ring: [f.at(half), f.at(west), f.at(west, tall), f.at(half, tall)], top: 253.2 }, { ring: [f.at(half), f.at(9), f.at(9, tall), f.at(half, tall)], top: 254.1 },
    { ring: [f.at(half, tall), f.at(west, tall), f.at(west, end), f.at(4.7, -22.4)], top: 252.4 }, { ring: [f.at(half, low), f.at(west, low), f.at(west, end), f.at(4.7, -22.4)], top: 253.6 })

  // Low building under the terrace, with its worn plaster.
  const t0 = f.at(5.83, 3.55), t1 = f.at(11.45, 3.06), t2 = f.at(11.7, 0)
  const fronte = facciata(k, t0, t1, 0), lato = facciata(k, t1, t2, 0), fn = facciata(near, t0, t1, 0), ln = facciata(near, t1, t2, 0), foot = 240.5
  const F = fronte.width / 2, L = lato.width / 2
  muro(k, fronte, 'scrostato', [[-F, foot], [F, foot], [F, 244.1], [-F, 244.1]], [
    { profilo: rettangolo(1.55 - F, 241.22, 1.3, 2.43), rientro: .3, spalla: 'ferro', fondo: 'vetroScuro' },
    { profilo: rettangolo(3.2 - F, 243.27, .4, .27), rientro: .25, spalla: 'pietraScura', fondo: 'ombra' },
  ])
  muro(k, lato, 'scrostatoLato', [[-L, foot], [L, foot], [L, 244.1], [-L, 244.1]], [
    { profilo: rettangolo(1.45 - L, 241.55, 1.35, 1.75), rientro: .16, spalla: 'ferro', fondo: 'vetroChiaro' },
  ])
  fronte.block('ferro', 3.65 - F, 241.3, .1, 2.75, .12, .02)
  fn.panel('ferro', 1.55 - F, 241.22, .06, 2.43, -.27)
  for (const y of [241.22, 243.57]) fn.panel('ferro', 1.55 - F, y, 1.3, .08, -.27)
  k.prism('pietraScura', [f.at(5.72, 3.68), f.at(11.58, 3.18), f.at(11.84, 0), f.at(5.72, 0)], 244.06, terrazza)
  k.cap('pietraScura', [f.at(5.72, 3.68), f.at(11.58, 3.18), f.at(11.84, 0), f.at(5.72, 0)], 244.06, [], true)
  const strisce = (v: Face, x0: number, x1: number, y0: number, y1: number, d: number, passo: number, colori: string[]) => {
    const at = (x: number, y: number, d: number): P3 => { const [u, w] = v.at(x, d); return [u, y, w] }, m = Math.round((x1 - x0) / passo)
    for (let i = 0; i < m; i++) {
      const a = x0 + (x1 - x0) * i / m, b = x0 + (x1 - x0) * (i + 1) / m, c = colori[i % colori.length]
      k.face(c, up, at(a, y0, .04), at(b, y0, .04), at(b, y1, d), at(a, y1, d))
      k.face(c, [0, -1, 0], at(a, y0 - .01, .04), at(b, y0 - .01, .04), at(b, y1 - .01, d), at(a, y1 - .01, d))
      k.face(c, [v.out[0], 0, v.out[1]], at(a, y1, d), at(b, y1, d), at(b, y1 - .1, d), at(a, y1 - .1, d))
    }
  }
  strisce(fronte, -F - .02, 2.62 - F, 244.06, 243.84, .85, .19, ['telaBlu', 'telaChiara'])
  strisce(lato, .55 - L, 2.4 - L, 243.62, 243.42, .5, .18, ['teloSotto', 'telaBlu'])

  // Railing: two bands of fretwork, arches between the bars, three boxes of geraniums.
  const ringhiera = (a: P2, b: P2) => {
    const r = facciata(near, a, b, 0), w = r.width, m = Math.max(2, Math.round(w / .19)), x = (i: number) => (i / m - .5) * w
    for (const y of [244.34, 244.5, 245.1, 245.26]) r.block('ferro', 0, y, w, .02, .015, -.015)
    r.block('ferro', 0, 245.3, w, .035, .028, -.028)
    for (let i = 0; i <= m; i++) r.block('ferro', x(i), 244.3, .016, 1, .008, -.008)
    if (!mobile) for (let i = 0; i < m; i++) {
      const c = (x(i) + x(i + 1)) / 2, q = w / m / 2
      for (const s of [-1, 1]) r.relief('ferro', [[c, 245.085], [c, 245.065], [c + s * q, 244.95], [c + s * q, 244.97]], .005)
      for (const y of [244.4, 245.16]) r.panel('ferro', c, y, q, .06, .005)
    }
  }
  ringhiera(f.at(5.88, .5), f.at(5.88, 3.5))
  ringhiera(f.at(5.88, 3.5), f.at(11.42, 3.01))
  ringhiera(f.at(11.42, 3.01), f.at(11.66, .05))
  for (const v of [1.45, 2.85, 5.1]) {
    fn.block('cotto', v - F, 245.16, .55, .16, .16, -.05)
    for (let i = 0; i < 9; i++) {
      const u = v - F - .23 + i * .058, y = 245.31 + .035 * ((i * 5) % 4), out = .03 * ((i * 7) % 5), lean = .05 * (i % 3 - 1)
      fn.relief('foglie', [[u - .05, 245.3], [u + .05, 245.3], [u + lean + .035, y + .03], [u + lean - .035, y + .03]], .01 + out)
      if (i % 3 === 1) fn.panel('fiori', u + lean, y + .01, .055, .05, .03 + out)
    }
  }
  obstacles.push({ ring: [f.at(5.72, 3.68), f.at(11.58, 3.18), f.at(11.84, 0), f.at(5.72, 0)], top: terrazza })
  for (const [a, b] of [[t0, t1], [t1, t2], [f.at(5.83, .5), t0]]) {
    const r = facciata(near, a, b, 0)
    obstacles.push({ ring: r.footprint(0, r.width, .06, -.06), top: 245.34 })
  }
  return { fronte, lato }
}
