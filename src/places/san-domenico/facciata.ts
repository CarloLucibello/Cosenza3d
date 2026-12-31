import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import { facciata, type FacadeKit } from '../facciata.ts'
import type { Frame, P2, P3 } from '../kit.ts'
import type { Foto, Veduta } from '../portali.ts'
import { cornice, modanatura } from '../profili.ts'
import { corona, ellisse, muro, rettangolo } from '../san-gaetano/muro.ts'

// Tall front with the rose window, porch and side chapels before it. Plan and heights of the roofs from the 1 m LiDAR; widths from the photograph
// of 1 May 2022; rose window and inner portal from two photographs of 8 March 2026. Heights are above Q, across is from ASSE metres south of the axis of the nave.
export const Q = 230.15, MURO = 3.7
const PORTICO = -.9, ASSE = -.5, R = 3.1, ROSA: P2 = [-.1, 11.7]
const ROSONE: Veduta = { nome: 'domenico-rosone', x0: ROSA[0] - 3.21, x1: ROSA[0] + 3.21, y0: Q + ROSA[1] - 3.21, y1: Q + ROSA[1] + 3.21, occhio: [ROSA[0] - 3.8, Q + 1.6, 34.5] }
const INTERNO: Veduta = { nome: 'domenico-portale', x0: -2.8, x1: 2.8, y0: Q, y1: Q + 7.7, occhio: [0, Q + 1.6, 7.95] }
/** The notice boards hide the foot of the jambs: it takes its colour from the same stones two metres higher. */
const PIEDRITTI: Veduta = { ...INTERNO, y0: Q - 2.15, y1: Q + 5.55 }

const r = (x0: number, x1: number, y0: number, y1: number) => rettangolo((x0 + x1) / 2, y0, x1 - x0, y1 - y0)
/** Pointed arch of two arcs, from the right springing over to the left one. */
const acuto = (m: number, spalla: number, cima: number, n: number): P2[] => {
  const h = cima - spalla, q = (h * h + m * m) / (2 * m), t = Math.acos((q - m) / q), destra = Array.from({ length: n + 1 }, (_, i): P2 => [m - q + q * Math.cos(t * i / n), spalla + q * Math.sin(t * i / n)])
  return [...destra, ...destra.slice(0, -1).reverse().map(([x, y]): P2 => [-x, y])]
}

export function fronte(k: FacadeKit, f0: Frame, foto: Foto | null, foot: (x: number, z: number) => number, obstacles: Obstacle[], gronda: number, colmo: number) {
  const piano = (u: number) => facciata(k, f0.p2(u, ASSE - 6), f0.p2(u, ASSE + 6), 0), f = piano(MURO), p = piano(PORTICO), fp = facciata(k.details, f0.p2(PORTICO, ASSE - 6), f0.p2(PORTICO, ASSE + 6), 0), near = foto !== null
  const su = (v: P2[]): P2[] => v.map(([x, y]) => [x, Q + y]), piede = Math.min(foot(...f0.p2(PORTICO, -6)), foot(...f0.p2(PORTICO, 5)), foot(...f0.p2(MURO, 0)))
  const vero = (v: Veduta, q: P2[], d: number) => su(q).map(([x, y]): P2 => { const [ex, ey, D] = v.occhio; return [ex + (x - ex) * (D - d) / D, ey + (y - ey) * (D - d) / D] })
  const pezzo = (v: Veduta, m: string | null, q: P2[], d0: number, d1: number, smusso = .02) => foto ? foto.rilievo(v, f, vero(v, q, d1), d0, d1, smusso) : m && f.relief(m, vero(v, q, d1), d1, Math.max(d0, 0))
  const due = (v: Veduta, m: string | null, q: P2[], d0: number, d1: number, smusso = .02) => { pezzo(v, m, q, d0, d1, smusso); pezzo(v, m, q.map(([x, y]) => [-x, y]), d0, d1, smusso) }

  // Tall wall, open for the rose window and for the inner portal.
  const v0 = -7 - ASSE, v1 = 6.2 - ASSE, asse = -.4 - ASSE, n = near ? 16 : 7, luce = su([[1.5, .02], ...acuto(1.5, 4.4, 6.42, n), [-1.5, .02]].reverse() as P2[])
  muro(k, f, 'alta', [[v0, piede], [v1, piede], [v1, gronda + .25], [asse, colmo + .25], [v0, gronda + .25]], [{ profilo: luce, rientro: .8, spalla: 'pietra', fondo: 'shadow' }, { profilo: su(ellisse(...ROSA, 2.8, 2.8, near ? 48 : 24)), rientro: .66, spalla: 'pietra', fondo: 'vetro' }])
  const dietro = facciata(k, f0.p2(MURO, ASSE + 6), f0.p2(MURO, ASSE - 6), 0)
  dietro.relief('alta', [[-v1, gronda - 1], [-v0, gronda - 1], [-v0, gronda + .25], [-asse, colmo + .25], [-v1, gronda + .25]], -.7)
  for (const [a, b] of [[v0, asse], [asse, v1]]) {
    const y = (x: number) => gronda + .25 + (colmo - gronda) * (1 - Math.abs(x - asse) / (v1 - asse)), P = (x: number, d: number, h: number): P3 => { const [X, Z] = f.at(x, d); return [X, y(x) + h, Z] }, [x0, x1] = [a === v0 ? v0 - .1 : a, b === v1 ? v1 + .1 : b]
    k.face('coppi', [0, 1, 0], P(x0, .14, .06), P(x1, .14, .06), P(x1, -.75, .06), P(x0, -.75, .06)); k.face('scura', [f.out[0], 0, f.out[1]], P(x0, .14, -.06), P(x1, .14, -.06), P(x1, .14, .06), P(x0, .14, .06)); k.face('scura', [0, -1, 0], P(x0, .14, -.06), P(x1, .14, -.06), P(x1, 0, -.06), P(x0, 0, -.06))
  }
  // Bare grey render where the ochre has gone, along the gable.
  if (near) {
    const orlo = Array.from({ length: 90 }, (_, i): P2 => { const x = v0 + .04 + (v1 - v0 - .08) * i / 89, t = x * 1.3; return [x, gronda - 1.35 + .5 * Math.sin(t) + .3 * Math.sin(t * 2.3 + 1) + .16 * Math.sin(t * 5.1 + 2) + .1 * Math.sin(t * 11.3) + .06 * Math.sin(t * 23)] })
    muro(k, f, 'grigia', [...orlo, [v1 - .04, gronda + .2], [asse, colmo + .2], [v0 + .04, gronda + .2]], [], .012)
    // Patches where the render has been mended.
    for (const [x, y, a, b, q] of [[-4.9, 13.4, .5, .9, 1], [4.6, 14.6, .7, .5, 2], [-4.2, 9.6, .45, .7, 3], [5.2, 10.4, .3, 1.1, 4], [-5.8, 11, .25, 1.6, 5], [3.9, 9, .5, .4, 6]]) muro(k, f, 'grigia', su(Array.from({ length: 36 }, (_, i): P2 => { const t = i * Math.PI / 18, w = .8 + .2 * Math.sin(2 * t + q * 5) + .14 * Math.sin(3 * t + q) + .09 * Math.sin(7 * t + q * 2) + .05 * Math.sin(13 * t); return [x + a * w * Math.cos(t), y + b * w * Math.sin(t)] })), [], .012)
  }
  k.add('ferro', new THREE.BoxGeometry(.05, 1.1, .05), f0.matrix(MURO + .2, colmo + .75, -.4)); k.add('ferro', new THREE.BoxGeometry(.05, .05, .6), f0.matrix(MURO + .2, colmo + .95, -.4))

  rosone(k, f, foto)

  // Inner portal: two leaves of 1512 carved like a choir stall, plain ring, three rolls.
  if (foto) {
    pezzo(INTERNO, null, [...r(-1.62, 1.62, .02, 4.4).slice(0, 2), ...acuto(1.62, 4.4, 6.75, 12)], -.42, -.36, 0)
    const pannelli: [number, number, number, number][] = [[.3, 1.16, 4.95, 5.38], [.3, .71, 4.24, 4.9], [.76, 1.16, 4.24, 4.9], [.3, 1.16, 3.85, 4.18]]
    const righe: [number, number][] = [[658, 748], [768, 958], [972, 1060], [1078, 1262], [1278, 1364], [1384, 1556], [1572, 1656]]
    pannelli.length = 0
    for (const [i, [a, b]] of righe.entries()) for (const [x0, x1] of i % 2 ? [[.36, .76], [.84, 1.18]] : [[.36, 1.18]]) pannelli.push([x0, x1, (1772 - b) / 227, (1772 - a) / 227])
    for (const q of pannelli) due(INTERNO, null, r(...q), -.37, -.31, .045)
    due(INTERNO, null, r(.02, .09, .1, 5.2), -.37, -.31, .02); pezzo(INTERNO, null, r(-1.5, 1.5, 5.22, 5.34), -.37, -.31, .02)
  } else {
    f.relief('oak', su([...r(-1.6, 1.6, .02, 4.4).slice(0, 2), ...acuto(1.6, 4.4, 6.6, 6)]), -.36); f.block('shadow', 0, Q + 5.2, 3, .1, -.3, -.36); f.block('shadow', 0, Q, .04, 5.2, -.3, -.36)
    for (const s of [-1, 1]) for (const [y, h] of [[.55, .3], [1, .7], [1.85, .3], [2.3, .75], [3.2, .3], [3.65, .75], [4.55, .3]]) f.block('intagli', s * .77, Q + y, .85, h, -.32, -.36)
  }
  const mezzo = (m: number, spalla: number, cima: number) => acuto(m, spalla, cima, n).slice(0, n + 1), anello = (m: string | null, a: [number, number, number], b: [number, number, number], d0: number, d1: number, smusso = .02) => pezzo(INTERNO, m, [...acuto(...b, n), ...acuto(...a, n).reverse()], d0, d1, smusso)
  anello('pietra', [1.5, 4.4, 6.42], [2.05, 4.5, 7.02], -.45, .05, .015); anello('trim', [2.05, 4.5, 7.02], [2.2, 4.53, 7.17], 0, .12, .05); anello('trim', [2.2, 4.53, 7.17], [2.38, 4.55, 7.35], 0, .19, .06); anello('trim', [2.38, 4.55, 7.35], [2.67, 4.57, 7.65], 0, .25, .07)
  for (const [a, b, d, s] of [[1.5, 2.05, .05, .01], [2.05, 2.2, .12, .05], [2.2, 2.38, .19, .06], [2.38, 2.67, .25, .07]]) { due(INTERNO, 'pietra', r(a, b, 2.29, 4.45), a < 1.6 ? -.45 : 0, d, s); due(PIEDRITTI, 'pietra', r(a, b, .45, 2.3), a < 1.6 ? -.45 : 0, d, s) }
  due(INTERNO, 'trim', r(2.03, 2.7, 4.3, 4.57), 0, .3, .06); for (const s of [-1, 1]) { f.block('pietra', s * 2.09, piede, 1.28, Q + .3 - piede, .3, -.45); f.block('trim', s * 2.08, Q + .3, 1.22, .1, .24, -.45); f.block('trim', s * 2.07, Q + .4, 1.18, .12, .16, -.45) }

  // Porch: pointed front arch in blocks, plastered inside, wider than its mouth.
  const muroP = (x0: number, x1: number, y: number, buchi: P2[][]) => muro(k, p, 'ocra', [[x0, piede], [x1, piede], [x1, Q + y], [x0, Q + y]], buchi.map(profilo => ({ profilo, rientro: .5, spalla: 'pietra', fondo: 'shadow' })))
  const [S, D] = [-5.95, 5.85], bocca = su([[2.25, -.6], ...acuto(2.25, 4.6, 7.45, n), [-2.25, -.6]].reverse() as P2[])
  muro(k, p, 'pietra', su([[-2.8, -.6], [2.8, -.6], ...acuto(2.8, 4.7, 8.15, n)]), [{ profilo: bocca, rientro: .5, spalla: 'pietra' }])
  const conci = near ? 17 : 6, ghiera = su(acuto(2.52, 4.63, 7.8, n))
  cornice(k, p, 'pietra', ghiera, near ? [[0, 0], [0, .13], [-.03, .15], [-.08, .15], [-.1, .13], [-.11, .08], [-.18, .08]] : [[0, 0], [0, .14], [-.18, .14]])
  cornice(k, p, 'scura', ghiera, near ? [[-.18, .08], [-.19, .19], [-.22, .22], [-.29, .23], [-.33, .2], [-.34, .12], [-.34, -.05]] : [[-.18, .14], [-.2, .22], [-.34, .2], [-.34, 0]])
  for (const s of [-1, 1]) {
    for (let i = 0; i < conci; i++) { const t = (m: number, a: number, b: number, q: number) => acuto(m, a, b, conci)[q], A = [t(2.25, 4.6, 7.45, i), t(2.52, 4.63, 7.8, i), t(2.52, 4.63, 7.8, i + 1), t(2.25, 4.6, 7.45, i + 1)].map(([x, y]): P2 => [s * x, y]); (near ? fp : p).relief(i % 3 === 1 ? 'pietra' : 'trim', su(A), .06 + .015 * (i % 2), 0) }
    for (let i = 0; i < (near ? 14 : 4); i++) { const h = 3.6 / (near ? 14 : 4); (near ? fp : p).block(i % 3 ? 'pietra' : 'trim', s * (2.36 + .02 * (i % 2)), Q + 1.05 + h * i, .26 + .06 * (i % 2), h - .02, .06, -.2) }
    if (near) { const giro = mezzo(2.66, 4.67, 7.98); for (let i = 0; i < 52; i++) { const q = i / 52 * n, a = Math.floor(q), [A, B] = [giro[a], giro[Math.min(n, a + 1)]]; fp.oval('trim', s * (A[0] + (B[0] - A[0]) * (q - a)), Q + A[1] + (B[1] - A[1]) * (q - a), .028, .028, .12, 6) } }
    modanatura(k, 'pietra', (s > 0 ? [[2.2, -.3], [2.2, .06], [2.9, .06], [2.9, 0]] : [[-2.9, 0], [-2.9, .06], [-2.2, .06], [-2.2, -.3]]).map(([x, d]): P2 => p.at(x, d)), [[0, Q + 4.38], [.03, Q + 4.4], [.05, Q + 4.5], [.13, Q + 4.6], [.15, Q + 4.7], [0, Q + 4.72]])
    p.block('trim', s * 2.7, Q + 1.05, .18, 3.35, .1); p.block('pietra', s * 2.55, piede, .8, Q + 1.0 - piede, .16, -.3)
  }
  // Inside: side walls and pointed vault.
  const volta = su(acuto(2.95, 4.6, 7.9, near ? 14 : 6)), dentro = (d: number) => MURO - PORTICO - d, giro: P2[] = [[2.95, piede], ...volta, [-2.95, piede]]
  for (let i = 1; i < giro.length; i++) { const [a, b] = [giro[i - 1], giro[i]], P = ([x, y]: P2, d: number): P3 => { const [X, Z] = p.at(x, -d); return [X, y, Z] }, m: P2 = [-(a[0] + b[0]) / 2, Q + 4 - (a[1] + b[1]) / 2], o: P3 = [p.at(1)[0] - p.at(0)[0], 0, p.at(1)[1] - p.at(0)[1]]; k.face('calce', [o[0] * m[0], m[1], o[2] * m[0]], P(a, .5), P(b, .5), P(b, dentro(0)), P(a, dentro(0))) }
  const interno = facciata(k, f0.p2(PORTICO + .5, ASSE + 6), f0.p2(PORTICO + .5, ASSE - 6), 0)
  muro(k, interno, 'calce', [[-2.95, piede], [2.95, piede], ...volta], [{ profilo: su([[-2.25, -.62], [2.25, -.62], ...acuto(2.25, 4.6, 7.45, n)]), rientro: 0 }])
  const sfondo = su([[2.66, .02], ...acuto(2.66, 4.57, 7.64, n), [-2.66, .02]])
  muro(k, f, 'calce', [[-2.95, piede], [2.95, piede], ...volta], [{ profilo: sfondo, rientro: 0 }], .012)
  k.cap('pavimento', [p.at(-2.95, -dentro(0)), p.at(-2.95, .2), p.at(2.95, .2), p.at(2.95, -dentro(0))], Math.max(...[-2, 0, 2].flatMap(x => [0, 2, 4].map(d => foot(...p.at(x, -d)) + 1.5))) + .03)

  // Side chapels: ochre panels between stone bands, a low pediment, two round windows each; tiled roof up to the tall wall.
  for (const [x0, x1, s] of [[S, -2.8, -1], [2.8, D, 1]]) {
    const m = (x0 + x1) / 2, w = x1 - x0, occhi = [m - w * .24, m + w * .24]
    muroP(x0, x1, 5.45, occhi.map(x => su(ellisse(x, 3.05, .19, .19, near ? 14 : 8))))
    for (const x of occhi) corona(k, near ? fp : p, 'pietra', x, Q + 3.05, .19, .3, .05, 0, near ? 16 : 8)
    p.block('pietra', m, piede, w, Q + 1.05 - piede, .1); p.block('pietra', m, Q + 3.62, w, .13, .07); p.block('pietra', m, Q + 3.75, w, .12, .12)
    p.block('pietra', m, Q + 1.05, .17, 2.57, .05); p.block('pietra', m, Q + 3.4, .3, .22, .09)
    for (const q of [-1, 1]) { const A: P2[] = [[m + q * w * .46, 3.87], [m, 5.0], [m, 5.16], [m + q * w * .5, 3.93], [m + q * w * .5, 3.87]]; p.relief('pietra', su(A), .1, 0); p.block('pietra', m + q * (w / 2 - .14), Q + 1.05, .26, 2.57, .06) }
    p.block('calce', m, Q + 5.3, w, .15, .08)
    const P = (x: number, u: number, y: number): P3 => { const [X, Z] = f0.p2(u, ASSE + x); return [X, Q + y, Z] }, interna = s * 2.4
    k.face('coppi', [0, 1, 0], P(s < 0 ? x0 : interna, PORTICO - .3, 5.42), P(s < 0 ? interna : x1, PORTICO - .3, 5.42), P(s < 0 ? interna : x1, MURO, 7), P(s < 0 ? x0 : interna, MURO, 7)); k.face('ferro', [p.out[0], 0, p.out[1]], P(x0, PORTICO - .31, 5.28), P(x1, PORTICO - .31, 5.28), P(x1, PORTICO - .31, 5.44), P(x0, PORTICO - .31, 5.44)); k.face('pietra', [0, -1, 0], P(x0, PORTICO - .3, 5.36), P(x1, PORTICO - .3, 5.36), P(x1, PORTICO, 5.42), P(x0, PORTICO, 5.42))
    const est = s < 0 ? x0 : x1, out = f0.p2(0, s), z = f0.p2(0, 0); k.face('ocra', [out[0] - z[0], 0, out[1] - z[1]], P(est, PORTICO, piede - Q), P(est, MURO, piede - Q), P(est, MURO, 7), P(est, PORTICO, 5.45))
    // The tiles on the back of the porch follow its arch.
    const dorso = mezzo(2.86, 4.7, 8.24).filter(([, y]) => y > 5.7)
    for (let i = 1; i < dorso.length; i++) { const [[x0, y0], [x1, y1]] = [dorso[i - 1], dorso[i]]; k.face('coppi', [(out[0] - z[0]) * (y1 - y0), Math.abs(x1 - x0) + .01, (out[1] - z[1]) * (y1 - y0)], P(s * x0, PORTICO - .05, y0), P(s * x0, MURO, y0), P(s * x1, MURO, y1), P(s * x1, PORTICO - .05, y1)) }
    obstacles.push({ ring: f0.rect(PORTICO - .1, MURO, ASSE + Math.min(x0, x1) + (s > 0 ? .1 : 0), ASSE + Math.max(x0, x1) - (s < 0 ? -.4 : 0)), top: Q + 7 })
  }
  obstacles.push({ ring: f0.rect(MURO - .05, 26.5, -7.4, 6.6), top: colmo + .5 })
}

/** Rose window: rope, sloping mouldings, sixteen small columns under a crown of roundels. The photograph is laid on its own relief. */
function rosone(k: FacadeKit, f: ReturnType<typeof facciata>, foto: Foto | null) {
  const [cx, cy] = [ROSA[0], Q + ROSA[1]], P = (q: number, t: number, d: number): P3 => { const [X, Z] = f.at(cx + q * Math.cos(t), d); return [X, cy + q * Math.sin(t), Z] }, polo = (q: number, t: number): P2 => [cx + q * Math.cos(t), cy + q * Math.sin(t)]
  if (!foto) {
    const lato = f.out, tondo = (q: number, s: number, m: number, d: number) => k.add('trim', new THREE.TorusGeometry(q, s, 5, m), new THREE.Matrix4().makeBasis(new THREE.Vector3(f.at(1)[0] - f.at(0)[0], 0, f.at(1)[1] - f.at(0)[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(lato[0], 0, lato[1])).setPosition(...P(0, 0, d)))
    tondo(2.96, .16, 28, .06); tondo(2.5, .24, 28, -.12); tondo(.53, .13, 10, -.35)
    for (let i = 0; i < 16; i++) { const t = (i + .5) * Math.PI / 8, w = .055, q = (a: number, o: number): P2 => [cx + a * Math.cos(t) - o * Math.sin(t), cy + a * Math.sin(t) + o * Math.cos(t)]; f.relief('trim', [q(.6, -w), q(1.45, -w), q(1.45, w), q(.6, w)], -.42); f.relief('trim', [polo(1.42, t), polo(1.62, t - .19), polo(2.4, t - .19), polo(2.4, t + .19), polo(1.62, t + .19)], -.45) }
    return
  }
  foto.tornio(ROSONE, f, [cx, cy], [[3.13, 0], [3.11, .03], [2.83, .03], [2.79, -.02], [2.78, -.09], [2.75, -.1], [2.73, -.04], [2.62, -.06], [2.6, -.14], [2.46, -.2], [2.44, -.26], [2.36, -.24], [2.27, -.3], [2.22, -.42], [2.19, -.5]], 72)
  foto.fune(ROSONE, f, [cx, cy], 2.975, .115, 46, 230, 7)
  const passo = Math.PI / 8
  for (let i = 0; i < 16; i++) {
    const t = (i + .5) * passo, h = passo / 2, asta = (a: number, b: number, w0: number, w1 = w0): P2[] => [[a, -w0], [b, -w1], [b, w1], [a, w0]].map(([q, o]): P2 => [cx + q * Math.cos(t) - o * Math.sin(t), cy + q * Math.sin(t) + o * Math.cos(t)])
    const v = (q: P2[], d: number) => q.map(([x, y]): P2 => { const [ex, ey, D] = ROSONE.occhio; return [ex + (x - ex) * (D - d) / D, ey + (y - ey) * (D - d) / D] }), metti = (q: P2[], d0: number, d1: number, s: number) => foto.rilievo(ROSONE, f, v(q, d1), d0, d1, s)
    metti([...Array.from({ length: 5 }, (_, j) => polo(2.36, t - h + 2 * h * j / 4)), polo(1.64, t + h), polo(1.54, t + h * .7), polo(1.45, t + h * .35), polo(1.38, t + h * .2), polo(1.38, t - h * .2), polo(1.45, t - h * .35), polo(1.54, t - h * .7), polo(1.64, t - h)], -.62, -.5, .02)
    metti(Array.from({ length: 12 }, (_, j): P2 => { const [x, y] = polo(1.9, t), a = j * Math.PI / 6; return [x + .215 * Math.cos(a), y + .215 * Math.sin(a)] }), -.52, -.44, .05)
    for (const s of [-1, 1]) metti([polo(1.44, t + s * .02), polo(1.6, t + s * h * .45), polo(1.74, t + s * h * .72), polo(2.2, t + s * h * .98), polo(2.2, t + s * h * .8), polo(1.78, t + s * h * .5), polo(1.62, t + s * h * .22)], -.52, -.42, .02)
    metti(asta(.6, 1.36, .07, .062), -.62, -.4, .035); metti(asta(1.32, 1.52, .06, .1), -.62, -.36, .035)
    metti([polo(.4, t - h), polo(.4, t + h), polo(.67, t + h), polo(.67, t), polo(.67, t - h)], -.62, -.34, .05)
    metti([polo(.4, t - h), polo(.4, t), polo(.4, t + h), polo(.27, t + h * .5), polo(.27, t - h * .5)], -.6, -.46, .015)
  }
}
