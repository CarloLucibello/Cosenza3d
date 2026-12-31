import * as THREE from 'three'
import { sulla } from '../places/portali.ts'
import type { Builder, Kind, V3 } from './build.ts'

// The three portals, cut into the front of the church. Widths and heights from the photograph of 8 March 2026, order of the mouldings and
// capitals from the ones of 15 February 2023; the depths are estimated from the splay. Points are [across, out of the wall] and heights are above the landing.
type P2 = [number, number]
interface Fusto { a: number, d: number, r: number }
/** Capital over a stretch of pier from `da` to `a` standing at `d`, and over the shaft beside it. */
interface Capitello { da: number, a: number, d: number, fusto: number }
interface Imposta { via: P2[], alto: number }
interface Portale {
  /** The arcs are struck `centro` metres beyond the axis; above `da` radians a flatter one, with a radius `k` metres longer, runs up to the point. */
  centro: number, colmo?: { da: number, k: number }, imposta: number, porta: { mezza: number, d: number, soglia: number, passo: number, colonne: number[], file: number[], traversa?: number }
  /** Section of the arch from the outside in, [distance from the axis at the springing, out of the wall]; `scolpito` marks the carved bands. */
  arco: { profilo: P2[], tinta: number, scolpito?: boolean }[]
  piedritto: P2[], fusti: Fusto[], capitelli: Capitello[], imposte: Imposta[], zoccolo: number, anello?: [number, number]
}
const warm = (k: number): V3 => [k * 1.34, k * 1.31, k * 1.26]
const PIETRA: V3 = [1.5, 1.6, 1.78], SPORCO: V3 = [.62, .62, .6], NOCE: V3 = [.82, .84, 1]

/** Round moulding between two points of the section, bulging by `h`, or a hollow if negative. */
const toro = ([a0, d0]: P2, [a1, d1]: P2, h: number, n = 6): P2[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, k = Math.sin(Math.PI * t) * h, l = Math.hypot(a1 - a0, d1 - d0)
  return [a0 + (a1 - a0) * t - (d1 - d0) / l * k * -1, d0 + (d1 - d0) * t - (a1 - a0) / l * k]
})

const MAGGIORE: Portale = {
  centro: 0, colmo: { da: .9, k: 2.5 }, imposta: 3.6,
  porta: { mezza: 1.605, d: -.86, soglia: .33, passo: .354, colonne: [.237, .611, .985, 1.359], file: [1, 1.354, 1.708, 2.062, 2.416, 2.77, 3.124, 3.6, 3.954, 4.308, 4.662, 5.016], traversa: 3.36 },
  arco: [
    { profilo: [[2.85, 0], [2.85, .13], [2.811, .15], [2.792, .12]], tinta: .9 },
    { profilo: [[2.792, .12], [2.724, .135], [2.656, .12]], tinta: 1.1, scolpito: true },
    { profilo: [[2.656, .12], [2.642, .15], [2.618, .15], ...toro([2.608, .1], [2.473, .02], -.035), [2.454, .05], ...toro([2.444, .05], [2.299, -.08], .06), ...toro([2.289, -.1], [2.222, -.24], -.03), [2.202, -.22], [2.183, -.24]], tinta: 1.18 },
    { profilo: [[2.183, -.24], [2.116, -.25], [2.048, -.3]], tinta: .95, scolpito: true },
    { profilo: [[2.048, -.3], [2.038, -.33], [1.816, -.345], [1.806, -.38], ...toro([1.797, -.4], [1.739, -.46], -.025), ...toro([1.739, -.45], [1.613, -.56], .055), [1.604, -.6], [1.604, -.86]], tinta: 1.12 },
  ],
  piedritto: [[2.85, 0], [2.512, 0], [2.512, -.09], [2.299, -.09], [2.299, -.31], [2.058, -.31], [2.048, -.33], [1.932, -.33], [1.918, -.31], [1.889, -.31], [1.874, -.33], [1.835, -.33], [1.835, -.56], [1.613, -.56], [1.613, -.86]],
  fusti: [{ a: 2.401, d: -.02, r: .066 }, { a: 2.164, d: -.24, r: .068 }, { a: 1.715, d: -.48, r: .066 }],
  capitelli: [{ da: 2.647, a: 2.512, d: 0, fusto: 0 }, { da: 2.299, a: 2.26, d: -.2, fusto: 1 }, { da: 2.058, a: 1.816, d: -.33, fusto: 2 }],
  imposte: [{ via: [[2.821, -.02], [2.821, .02], [2.222, .02], [2.222, -.1]], alto: 3.6 }, { via: [[2.231, -.02], [2.231, -.16], [1.951, -.16], [1.922, -.31], [1.642, -.31], [1.642, -.86]], alto: 3.54 }],
  zoccolo: .8, anello: [1.86, 1.99],
}
const LATERALE: Portale = {
  centro: .3, imposta: 2.67,
  porta: { mezza: 1.01, d: -.72, soglia: .2, passo: .335, colonne: [.19, .5, .81], file: [.7, 1.035, 1.37, 1.705, 2.04, 2.375, 2.71, 3.045, 3.38] },
  arco: [
    { profilo: [[1.95, 0], [1.95, .14], [1.92, .16], [1.905, .13]], tinta: .62 },
    { profilo: [[1.905, .13], [1.85, .145], [1.8, .13]], tinta: 1, scolpito: true },
    { profilo: [[1.8, .13], [1.785, .15], [1.765, .15], [1.76, .05], [1.67, .04], ...toro([1.66, .03], [1.56, -.03], -.03), ...toro([1.55, -.02], [1.42, -.12], .055), [1.41, -.22]], tinta: 1.15 },
    { profilo: [[1.41, -.22], [1.25, -.23], [1.24, -.26], ...toro([1.23, -.28], [1.17, -.34], -.025), ...toro([1.17, -.33], [1.03, -.44], .055), [1.01, -.48], [1.01, -.72]], tinta: 1.1 },
  ],
  piedritto: [[1.95, 0], [1.57, 0], [1.57, -.09], [1.36, -.09], [1.36, -.22], [1.25, -.22], [1.24, -.205], [1.22, -.205], [1.21, -.22], [1.175, -.22], [1.175, -.44], [1.02, -.44], [1.02, -.72]],
  fusti: [{ a: 1.465, d: -.02, r: .064 }, { a: 1.1, d: -.36, r: .06 }],
  capitelli: [{ da: 1.74, a: 1.57, d: 0, fusto: 0 }, { da: 1.35, a: 1.185, d: -.22, fusto: 1 }],
  imposte: [{ via: [[1.96, -.02], [1.96, .02], [1.36, .02], [1.36, -.1]], alto: 2.67 }, { via: [[1.37, -.02], [1.37, -.17], [1.05, -.17], [1.05, -.72]], alto: 2.61 }],
  zoccolo: .8,
}
export const maggiore = MAGGIORE, laterale = LATERALE

/** One pale block of the painted masonry, without joints: narrow pieces must not pick up a course of another colour. */
const chiaro = (l: number): P2[] => [[.012, .043], [.012 + l / 12, .043], [.012 + l / 12, .045], [.012, .045]]
/** Section of an impost or of a base: [out, up] from its top edge. */
const IMPOSTA: P2[] = [[.0, 0], [.13, 0], [.135, -.045], [.12, -.055], [.13, -.065], [.13, -.085], [.115, -.095], ...toro([.105, -.1], [.03, -.17], -.032, 6), [.045, -.18], [.06, -.2], [.055, -.225], [.03, -.235], [0, -.235]]

/** Arcs of the right half of the arch that springs `m` metres from the axis: centre, radius, first and last angle. */
function archi(p: Portale, m: number): { c: P2, r: number, da: number, a: number }[] {
  const r = m + p.centro, c: P2 = [-p.centro, p.imposta]
  if (!p.colmo) return [{ c, r, da: 0, a: Math.acos(p.centro / r) }]
  const { da, k } = p.colmo, d: P2 = [c[0] - k * Math.cos(da), c[1] - k * Math.sin(da)]
  return [{ c, r, da: 0, a: da }, { c: d, r: r + k, da, a: Math.acos(-d[0] / (r + k)) }]
}
const vertice = (p: Portale, m: number) => { const q = archi(p, m).at(-1)!; return q.c[1] + q.r * Math.sin(q.a) }
/** Half width of the opening at height `y`, for a door whose half width at the springing is `m`. */
const mezzaA = (p: Portale, m: number, y: number) => {
  if (y <= p.imposta) return m
  const q = archi(p, m).find(q => y <= q.c[1] + q.r * Math.sin(q.a))
  return q ? q.c[0] + Math.sqrt(q.r ** 2 - (y - q.c[1]) ** 2) : 0
}
/** Outline of the opening `m` metres from the axis, from the floor at the right up over the arch. */
export function contorno(p: Portale, m: number, y0: number, n = 20): P2[] {
  const pezzi = archi(p, m), meta: P2[] = [[m, p.imposta]]
  for (const q of pezzi) { const k = n / pezzi.length; for (let i = 1; i <= k; i++) { const t = q.da + (q.a - q.da) * i / k; meta.push([q.c[0] + q.r * Math.cos(t), q.c[1] + q.r * Math.sin(t)]) } }
  meta[meta.length - 1][0] = 0
  return [[m, y0], ...meta, ...meta.slice(0, -1).reverse().map(([a, y]): P2 => [-a, y]), [-m, y0]]
}

/** Points of an open path moved outwards by `k`, corners kept sharp. */
function fuori(via: P2[], k: number): P2[] {
  const n = via.slice(1).map((b, i): P2 => { const a = via[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] })
  return via.map((p, i) => { const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i)], q = 1 + a[0] * b[0] + a[1] * b[1]; return [p[0] + k * (a[0] + b[0]) / q, p[1] + k * (a[1] + b[1]) / q] })
}

export function portale(b: Builder, x: number, p: Portale) {
  const D = p.porta, passi = 22
  // Arch: every segment of the section is carried round the two arcs, with the joints of the voussoirs across it.
  for (const { profilo, tinta, scolpito } of p.arco) for (let i = 0; i < profilo.length - 1; i++) {
    const [q, s] = [profilo[i], profilo[i + 1]], fuoriQ = contorno(p, q[0], 0, passi).slice(1, -1), fuoriS = contorno(p, s[0], 0, passi).slice(1, -1), n: P2 = [-(s[1] - q[1]), s[0] - q[0]]
    let u = 0
    for (let j = 0; j < fuoriQ.length - 1; j++) {
      const [A, B, C, E] = [fuoriQ[j], fuoriQ[j + 1], fuoriS[j + 1], fuoriS[j]], l = Math.hypot(B[0] - A[0], B[1] - A[1]), t = Math.atan2((A[1] + B[1]) / 2 - p.imposta, (A[0] + B[0]) / 2), v = u + l
      const pts: V3[] = [[x + A[0], A[1], q[1]], [x + B[0], B[1], q[1]], [x + C[0], C[1], s[1]], [x + E[0], E[1], s[1]]], out: V3 = [n[0] * -Math.cos(t), n[0] * -Math.sin(t), -n[1]]
      if (scolpito) {
        const lung = .19, k = (w: number) => 1 - Math.abs((w / lung) % 2 - 1) * .92 - .04, [c0, c1] = [i / (profilo.length - 1), (i + 1) / (profilo.length - 1)]
        // The strip of acanthus is short: cut each piece in two halves so that it repeats back and forth.
        const m: V3 = pts[0].map((w, z) => (w + pts[1][z]) / 2) as V3, o: V3 = pts[3].map((w, z) => (w + pts[2][z]) / 2) as V3, g = (u + v) / 2
        for (const [a, c, e, f, g0, g1] of [[pts[0], m, o, pts[3], u, g], [m, pts[1], pts[2], o, g, v]] as const) b.quad('scolpito', out, a, c, e, f, [tinta * 1.3, tinta * 1.22, tinta * 1.08], [sulla('duomo-acanto', c0, k(g0)), sulla('duomo-acanto', c0, k(g1)), sulla('duomo-acanto', c1, k(g1)), sulla('duomo-acanto', c1, k(g0))])
      } else b.quad('stone', out, ...pts as [V3, V3, V3, V3], [PIETRA[0] * tinta * .8, PIETRA[1] * tinta * .8, PIETRA[2] * tinta * .8], [[u / 8, .043 + .001 * i % .006], [v / 8, .043 + .001 * i % .006], [v / 8, .044 + .001 * i % .006], [u / 8, .044 + .001 * i % .006]])
      u = v
    }
  }
  for (const q of [-1, 1]) {
    const P = ([a, d]: P2, y: number): V3 => [x + q * a, y, d], out = (a: P2, c: P2): V3 => [q * (c[1] - a[1]), 0, -(c[0] - a[0])]
    /** Carries a section [out, up] along a path, closing its two ends. */
    const corsa = (via: P2[], sezione: P2[], y: number, tinta: (i: number) => V3, kind: Kind = 'stone') => {
      const giri = sezione.map(([o]) => fuori(via, o))
      for (let j = 0; j < sezione.length - 1; j++) for (let i = 0; i < via.length - 1; i++) {
        const o = out(via[i], via[i + 1]), l = Math.hypot(o[0], o[2]), up = sezione[j + 1][0] - sezione[j][0], giu = sezione[j][1] - sezione[j + 1][1]
        b.quad(kind, [o[0] / l * giu, up, o[2] / l * giu], P(giri[j][i], y + sezione[j][1]), P(giri[j][i + 1], y + sezione[j][1]), P(giri[j + 1][i + 1], y + sezione[j + 1][1]), P(giri[j + 1][i], y + sezione[j + 1][1]), tinta(j), chiaro(Math.hypot(via[i + 1][0] - via[i][0], via[i + 1][1] - via[i][1])))
      }
    }
    // Jambs, plinth, imposts.
    const alto = p.imposta - .06, via = p.piedritto
    for (let i = 0; i < via.length - 1; i++) b.quad('stone', out(via[i], via[i + 1]), P(via[i], p.zoccolo), P(via[i + 1], p.zoccolo), P(via[i + 1], alto), P(via[i], alto), i % 4 === 1 ? warm(1.02) : warm(1.16))
    const base = via.filter((_, i) => i < 2 || i > via.length - 3 || Math.abs(via[i][1] - via[i - 1][1]) > .1 || Math.abs(via[i + 1]?.[1] - via[i][1]) > .1).slice(1)
    corsa([[via[0][0] + .1, 0], ...base.map(([a, d], i): P2 => [a, i === base.length - 1 ? d : d + .07])], [[0, 0], [.03, -.02], [.035, -.1], [.075, -.17], [.075, -p.zoccolo]], p.zoccolo, j => j < 1 ? warm(.8) : warm(.98))
    for (const { via, alto } of p.imposte) { corsa(via, IMPOSTA, alto, j => j < 1 ? SPORCO : j < 6 ? warm(.86) : warm(1.1)); b.poly('stone', [0, 1, 0], [...via.map(v => P(v, alto)), P([via[0][0], -.9], alto)].slice(0, 3).concat([P([via[via.length - 1][0], via[via.length - 1][1]], alto)]), SPORCO) }
    for (const { a, d, r } of p.fusti) {
      const fino = (k: number) => p.zoccolo + k, giri: [number, number][] = [[r * 1.7, 0], [r * 1.75, .035], [r * 1.35, .05], [r * 1.3, .075], [r * 1.5, .095], [r * 1.05, .12], [r, .14], [r, alto - p.zoccolo - .28]]
      const pelle = giri.map(([k, y]) => Array.from({ length: 13 }, (_, i): V3 => { const t = Math.PI * (i / 12 * 1.35 - .175); return [x + q * (a + k * Math.cos(t)), fino(y), d + k * Math.sin(t)] }))
      b.pelle('stone', [0, 0, 1], pelle, r === .068 && q > 0 ? [1.6, 1.28, 1.05] : PIETRA, (i, j) => [j / 90, pelle[i][0][1] / 8])
    }
    if (p.anello) {
      const [y0, y1] = p.anello, h = y1 - y0
      for (const { a, d, r } of p.fusti.slice(0, 2)) corsa(Array.from({ length: 11 }, (_, i): P2 => { const t = Math.PI * i / 10; return [a + r * Math.cos(t), d + r * Math.sin(t)] }), [[0, 0], [.05, -.01], [.06, -h * .3], [.02, -h * .45], [.035, -h * .7], [0, -h]], y1, () => warm(.92))
      corsa([[4.87, 0], [2.512, 0], [2.512, -.05]], [[0, 0], [.09, -.005], [.1, -h * .3], [.04, -h * .45], [.06, -h * .7], [0, -h]], y1, j => j < 1 ? SPORCO : warm(.84))
    }
    for (const c of p.capitelli) capitello(b, x, q, c, p.fusti[c.fusto], p.imposte[c.fusto === p.fusti.length - 1 ? 1 : 0].alto - .235)
  }
  porta(b, x, p)
  // Sill between the plinths, and the course under it.
  const w = D.mezza - .06, g = D.soglia * .58
  for (const [e, y0, y1, d0, d1, k] of [[w, g, D.soglia, D.d - .02, .03, 1.12], [p.piedritto[1][0] - .3, 0, g, .02, .22, 1.02]] as const) {
    b.quad('stone', [0, 1, 0], [x - e, y1, d0], [x + e, y1, d0], [x + e, y1, d1], [x - e, y1, d1], warm(.8)); b.quad('stone', [0, 0, 1], [x - e, y0, d1], [x + e, y0, d1], [x + e, y1, d1], [x - e, y1, d1], warm(k))
    for (const s of [-1, 1]) b.quad('stone', [s, 0, 0], [x + s * e, y0, 0], [x + s * e, y0, d1], [x + s * e, y1, d1], [x + s * e, y1, 0], warm(.9))
  }
}

// Relief of the photographed capital, in pixels of the board: centre, radius and height in metres of the curled leaves.
const FOGLIE: [number, number, number, number][] = [[298, 620, 42, .045], [482, 612, 46, .05], [665, 612, 44, .05], [380, 668, 46, .055], [578, 668, 46, .055], [662, 716, 38, .05], [380, 545, 20, .018], [574, 545, 20, .018], [482, 545, 24, .024],
  [292, 765, 36, .014], [380, 765, 46, .016], [440, 765, 22, .012], [515, 768, 22, .012], [578, 768, 46, .016], [642, 775, 26, .016]]
const STELI: [number, number, number, number][] = [[376, 640, 352, 585], [352, 585, 316, 552], [386, 640, 410, 585], [410, 585, 446, 552], [572, 640, 548, 585], [548, 585, 514, 552], [584, 640, 610, 585], [610, 585, 650, 552], [380, 700, 380, 830], [578, 700, 578, 830]]
const rilievo = (px: number, py: number) => {
  let h = 0
  for (const [x, y, r, k] of FOGLIE) h = Math.max(h, k * Math.sqrt(Math.max(0, 1 - ((px - x) ** 2 + (py - y) ** 2) / r / r)))
  for (const [x0, y0, x1, y1] of STELI) { const u = [x1 - x0, y1 - y0], t = Math.min(1, Math.max(0, ((px - x0) * u[0] + (py - y0) * u[1]) / (u[0] ** 2 + u[1] ** 2))); h = Math.max(h, .014 * Math.max(0, 1 - Math.hypot(px - x0 - u[0] * t, py - y0 - u[1] * t) / 14)) }
  return h
}

/** Leaf capital: the photograph of one of them laid over its own relief, from the astragal up to the abacus. */
function capitello(b: Builder, x: number, q: number, { da, a, d, fusto: _ }: Capitello, f: Fusto, y1: number) {
  const y0 = y1 - .3, dt = Math.max(d, f.d) + .15, giro = (t: number, r = f.r * 1.45): P2 => [f.a + r * Math.cos(t * Math.PI), f.d + r * Math.sin(t * Math.PI)], cor = f.a - .13
  // Column of the board, point on the astragal, column, point under the abacus, subdivisions up to the next one.
  const stretto = da - a < .1, nodi: [number, P2, number, P2, number][] = [
    [stretto ? 440 : 262, [da, d + .015], stretto ? 440 : 262, [da + .02, dt], stretto ? 1 : 9], [462, [a, d + .015], 470, [a - .01, dt], 1], [478, giro(0), 485, [f.a + .09, dt], 3], [510, giro(.25), 520, [f.a + .05, dt], 4], [565, giro(.5), 580, [f.a, dt], 4], [620, giro(.75), 640, [f.a - .07, dt], 4], [644, giro(1), 700, [cor, dt], 3], [600, giro(1.2), 640, [cor, f.d - .07], 0]]
  const righe = 22, griglia: V3[][] = [], uv: [number, number][][] = []
  for (let i = 0; i <= righe; i++) {
    const t = i / righe, py = 878 - 358 * t, k = Math.max(0, (t - .1) / .9) ** 1.7, anello = t < .11 ? .022 * Math.sin(Math.PI * t / .11) + .006 : 0, riga: V3[] = [], letti: [number, number][] = []
    for (let j = 0; j < nodi.length; j++) for (let s = 0; s < Math.max(1, nodi[j][4]); s++) {
      const [n0, n1] = [nodi[j], nodi[Math.min(nodi.length - 1, j + 1)]], w = nodi[j][4] ? s / nodi[j][4] : 0, mix = (u: number, v: number, m: number) => u + (v - u) * m
      const P: P2 = [0, 1].map(z => mix(mix(n0[1][z], n1[1][z], w), mix(n0[3][z], n1[3][z], w), k)) as P2, px = mix(mix(n0[0], n1[0], w), mix(n0[2], n1[2], w), t)
      const verso = j >= 6 ? [-1, 0] : j >= 2 ? [(P[0] - f.a) * .9 / .13 * (1 - k * .5), 1] : [0, 1], l = Math.hypot(...verso), h = rilievo(px, py) + anello
      riga.push([x + q * (P[0] + verso[0] / l * h), y0 + (y1 - y0) * t, P[1] + verso[1] / l * h]); letti.push([(px - 260) / 448, (py - 516) / 364])
    }
    griglia.push(riga); uv.push(letti)
  }
  b.pelle('scolpito', [0, 0, 1], griglia, [1.6, 1.54, 1.4], (i, j) => sulla('duomo-capitelli', ...uv[i][j]))
  // Abacus.
  const S = [da + .03, dt + .01], e = cor - .015
  b.quad('stone', [0, 0, 1], [x + q * S[0], y1 - .005, S[1]], [x + q * e, y1 - .005, S[1]], [x + q * e, y1 + .06, S[1]], [x + q * S[0], y1 + .06, S[1]], warm(1.15), chiaro(.2))
  b.quad('stone', [-q, 0, 0], [x + q * e, y1 - .005, S[1]], [x + q * e, y1 - .005, f.d - .1], [x + q * e, y1 + .06, f.d - .1], [x + q * e, y1 + .06, S[1]], warm(1), chiaro(.2))
  b.quad('stone', [q, 0, 0], [x + q * S[0], y1 - .005, S[1]], [x + q * S[0], y1 - .005, f.d - .1], [x + q * S[0], y1 + .06, f.d - .1], [x + q * S[0], y1 + .06, S[1]], warm(1), chiaro(.2))
  b.quad('stone', [0, -1, 0], [x + q * S[0], y1 - .005, S[1]], [x + q * e, y1 - .005, S[1]], [x + q * e, y1 - .005, f.d - .1], [x + q * S[0], y1 - .005, f.d - .1], warm(.7))
  if (!stretto) b.quad('scolpito', [q, 0, 0], [x + q * da, y0, d], [x + q * da, y0, d + .02], [x + q * (da + .02), y1, dt], [x + q * (da + .02), y1, d], [.8, .8, .8], [sulla('duomo-capitelli', .02, .98), sulla('duomo-capitelli', .1, .98), sulla('duomo-capitelli', .12, .02), sulla('duomo-capitelli', .02, .02)])
}

/** Panelled leaves of dark wood: the boards of the photograph, each panel raised and cut to the arch. */
function porta(b: Builder, x: number, p: Portale) {
  const D = p.porta, m = D.mezza, d = D.d, meno = D.colonne[1] - D.colonne[0], n = D.colonne.length * 2
  const foglio = (pts: P2[]) => b.poly('wood', [0, 0, 1], pts.map(([a, y]): V3 => [x + a, y, d]), NOCE.map(v => v * .72) as V3, pts.map(([a, y]) => [.5 + a / m / 2, y / 2.6]))
  // A strip of the photographed wood that has no panels in it covers the whole leaf; the relief comes from the panels.
  const giro = contorno(p, m + .01, D.soglia, 10)
  b.poly('dark', [0, 0, 1], giro.map(([a, y]): V3 => [x + a, y, d - .01]), 0x2c1d1a); foglio(giro)
  const taglia = (pts: P2[], k: number): P2[] => {
    let r = pts
    for (const s of [-1, 1]) for (const q of archi(p, m - k)) for (let i = 0; i <= 6; i++) {
      const t = q.da + (q.a - q.da) * i / 6, nx = Math.cos(t) * s, ny = Math.sin(t), c = q.r + s * nx * q.c[0] + ny * q.c[1], dentro = (q: P2) => q[0] * nx + q[1] * ny - c, out: P2[] = []
      r.forEach((q, j) => { const w = r[(j + 1) % r.length], e = dentro(q), f = dentro(w); if (e <= 0) out.push(q); if (e < 0 !== f < 0 && e !== f) out.push([q[0] + (w[0] - q[0]) * e / (e - f), q[1] + (w[1] - q[1]) * e / (e - f)]) })
      r = out
      if (r.length < 3) return []
    }
    return r
  }
  const u = (a: number, i: number) => .5 + Math.sign(i) * ((Math.abs(a) - D.colonne[0]) / meno + .5) / n * (8 / n), alta = D.passo * .45, larga = meno * .43, primo = D.file[0] - D.passo / 2
  for (const y of D.file) for (const [k, c] of D.colonne.entries()) for (const s of [-1, 1]) {
    const lato = (r: number): P2[] => taglia([[s * c - larga + r, y - alta + r], [s * c + larga - r, y - alta + r], [s * c + larga - r, y + alta - r], [s * c - larga + r, y + alta - r]], .1 + r), f = lato(0), g = lato(.018)
    if (f.length < 3 || g.length < 3) continue
    const area = f.reduce((t, q, i) => { const w = f[(i + 1) % f.length]; return t + q[0] * w[1] - w[0] * q[1] }, 0) / 2
    if (Math.abs(area) < .012) continue
    // The panel sinks behind a bevelled frame.
    const riga = D.file.indexOf(y) % 7
    b.poly('wood', [0, 0, 1], g.map(([a, h]): V3 => [x + a, h, d + .012]), NOCE, g.map(([a, h]) => [u(a, s), (riga + .5 + (h - y) / D.passo) / 7]))
    if (f.length === g.length) for (let i = 0; i < f.length; i++) { const j = (i + 1) % f.length, luce = (f[i][1] + f[j][1]) / 2 > y + alta * .8 ? 0x24171a : (f[i][1] + f[j][1]) / 2 < y - alta * .8 ? 0x7c5a55 : 0x4d3532; b.quad('dark', [0, 0, 1], [x + f[i][0], f[i][1], d + .045], [x + f[j][0], f[j][1], d + .045], [x + g[j][0], g[j][1], d + .012], [x + g[i][0], g[i][1], d + .012], luce) }
  }
  // Rails and stiles between the panels stand out of them.
  const legno = 0x664742, spessa = (a0: number, a1: number, y0: number, y1: number, k = .045) => { const q = taglia([[a0, y0], [a1, y0], [a1, y1], [a0, y1]], 0); if (q.length > 2) b.poly('dark', [0, 0, 1], q.map(([a, y]): V3 => [x + a, y, d + k]), legno) }
  const cima = vertice(p, m), ys = [D.soglia, ...D.file.flatMap(y => [y - alta, y + alta]), cima]
  for (let i = 0; i < ys.length; i += 2) spessa(-m, m, ys[i], ys[i + 1])
  const xs = [-m, ...[...D.colonne].reverse().flatMap(c => [-c - larga, -c + larga]), ...D.colonne.flatMap(c => [c - larga, c + larga]), m]
  for (const y of D.file) for (let i = 0; i < xs.length; i += 2) spessa(xs[i], xs[i + 1], y - alta, y + alta)
  // What the arch leaves of the panels at the sides.
  for (const y of D.file) if (y + alta > p.imposta) for (const s of [-1, 1]) {
    const fuoriA = (h: number) => mezzaA(p, m, h), denA = (h: number) => mezzaA(p, m - .1, h), passi = 5
    for (let i = 0; i < passi; i++) { const [h0, h1] = [y - alta + 2 * alta * i / passi, y - alta + 2 * alta * (i + 1) / passi]; if (h1 < cima) b.quad('dark', [0, 0, 1], [x + s * denA(h0), h0, d + .044], [x + s * fuoriA(h0), h0, d + .044], [x + s * fuoriA(h1), h1, d + .044], [x + s * denA(h1), h1, d + .044], legno) }
  }
  b.box('dark', [x - .008, x + .008], [D.soglia, cima - .03], [d + .04, d + .049], 0x120b0a, { back: false })
  b.box('dark', [x - m, x + m], [D.soglia + .36, D.soglia + .4], [d + .04, d + .07], 0x241917, { back: false })
  if (D.traversa) { b.box('dark', [x - .8, x + .8], [D.traversa - .01, D.traversa + .01], [d + .04, d + .052], 0x120b0a, { back: false }); for (const s of [-.8, .8]) b.box('dark', [x + s - .007, x + s + .007], [D.soglia, D.traversa], [d + .04, d + .05], 0x120b0a, { back: false }) }
  for (const s of [-.07, .07]) b.box('dark', [x + s - .012, x + s + .012], [1.5, 1.56], [d + .04, d + .075], 0x15110f, { back: false })
}

/** Front of a wall between two heights with the portals cut out of it. */
export function fronteForato(b: Builder, kind: Kind, H: number, y0: number, y1: number, tint: V3, fori: { x: number, p: Portale }[]) {
  const giro: THREE.Vector2[] = [[-H, y0], [H, y0], [H, y1], [-H, y1]].map(([a, y]) => new THREE.Vector2(a, y))
  const buchi = fori.map(({ x, p }) => contorno(p, p.piedritto[0][0] - .02, .02, 14).map(([a, y]) => new THREE.Vector2(x + a, y))), tutti = [giro, ...buchi].flat()
  for (const t of THREE.ShapeUtils.triangulateShape(giro, buchi)) b.poly(kind, [0, 0, 1], t.map((i): V3 => [tutti[i].x, tutti[i].y, 0]), tint)
}
