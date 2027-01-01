import * as THREE from 'three'
import { facciata, type FacadeKit } from '../facciata.ts'
import { arto, fuse, insieme, mossa, scolpisci, uovo, type Campo } from '../figura.ts'
import type { Frame, P2, P3 } from '../kit.ts'
import type { Foto, Veduta } from '../portali.ts'
import { arco, cornice, ionico, modanatura } from '../profili.ts'
import { muro, rettangolo, type Vano } from '../san-gaetano/muro.ts'

// Front measured on two photographs together (8 March 2026 and 15 February 2023); the apex, 294.45 m, is the LiDAR's.
// Heights are above Q, across is from the axis of the front, ASSE metres north-east of the middle of the footprint.
export const Q = 275, ASSE = 2.05, MEZZA = 5.95
const SINISTRA = -11.12, DESTRA = 10.4, SPALLA = 9.72
const FREGIO: Veduta = { nome: 'assisi-fregio', x0: -5.95, x1: 5.95, y0: Q + 6, y1: Q + 9.15, occhio: [-3.44, Q + 1.69, 12.73] }
const FINESTRA: Veduta = { ...FREGIO, nome: 'assisi-finestra', x0: -1.1, x1: 1.14, y0: Q + 9.44, y1: Q + 13.27 }
/** Height of the coping of the aisles. */
const spiovente = (x: number) => SPALLA - .33 * (Math.abs(x) - MEZZA)

export function fronte(k: FacadeKit, f0: Frame, foto: Foto | null, terra: number) {
  const f = facciata(k, f0.p2(0, ASSE - 7), f0.p2(0, ASSE + 7), 0), fine = facciata(k.details, f0.p2(0, ASSE - 7), f0.p2(0, ASSE + 7), 0), near = foto !== null, piede = terra - 1.5
  const su = (p: P2[]): P2[] => p.map(([x, y]) => [x, Q + y]), via = (p: P2[]) => p.map(([x, d]): P2 => f.at(x, d)), alza = (p: P2[]) => p.map(([d, y]): P2 => [d, Q + y])
  const blocco = (m: string, x: number, y: number, w: number, h: number, d: number, back = 0) => f.block(m, x, Q + y, w, h, d, back), minuto = (m: string, x: number, y: number, w: number, h: number, d: number, back = 0) => fine.block(m, x, Q + y, w, h, d, back)
  const [ex, ey, D] = FREGIO.occhio, vero = (p: P2[], d: number) => su(p).map(([x, y]): P2 => [ex + (x - ex) * (D - d) / D, ey + (y - ey) * (D - d) / D])
  const pezzo = (v: Veduta, m: string, p: P2[], d0: number, d1: number, smusso = .02) => foto ? foto.rilievo(v, f, vero(p, d1), d0, d1, smusso) : f.relief(m, vero(p, d1), d1, Math.max(0, d0))
  const r = (x0: number, x1: number, y0: number, y1: number) => rettangolo((x0 + x1) / 2, y0, x1 - x0, y1 - y0)

  // Wall with door, window and niches, between the two sloping aisles.
  const porta = su([[-1.2, -.35], [1.1, -.35], ...arco(-.05, 3.2, 1.15, near ? 18 : 8, 0, 180, 1.2)]), centri = [-3.86, 3.92]
  const vani: Vano[] = [{ profilo: porta, rientro: .55, spalla: 'cream', fondo: 'wood' }, { profilo: su(r(-.73, .73, 9.86, 12.82)), rientro: .5, spalla: 'facade', fondo: 'glass' }]
  for (const x of centri) vani.push({ profilo: su([[x - .52, 10.02], [x + .52, 10.02], ...arco(x, 12, .52, near ? 12 : 6, 0, 180, .53)]), rientro: .04, spalla: 'facade' })
  const tetto = 18.95, colmo = 16.5
  muro(k, f, 'facade', [[SINISTRA, piede], [DESTRA, piede], [DESTRA, Q + spiovente(DESTRA)], [MEZZA, Q + SPALLA], [MEZZA, Q + colmo], [0, Q + tetto], [-MEZZA, Q + colmo], [-MEZZA, Q + SPALLA], [SINISTRA, Q + spiovente(SINISTRA)]], vani)
  // Thickness of the front where it stands clear of the roofs behind it.
  const indietro = facciata(k, f0.p2(0, ASSE + 7), f0.p2(0, ASSE - 7), 0)
  indietro.relief('facade', su([[-DESTRA, 0], [-DESTRA, spiovente(DESTRA)], [-MEZZA, SPALLA], [MEZZA, SPALLA], [-SINISTRA, spiovente(SINISTRA)], [-SINISTRA, 0]]), -.6); indietro.relief('facade', su([[-MEZZA, 9], [MEZZA, 9], [MEZZA, colmo], [0, tetto], [-MEZZA, colmo]]), -.6)
  for (const [x, y0, y1] of [[SINISTRA, piede - Q, spiovente(SINISTRA)], [DESTRA, piede - Q, spiovente(DESTRA)], [-MEZZA, 9, colmo], [MEZZA, 9, colmo]]) { const [a, c] = [f.at(x, 0), f.at(x, -.6)], s = Math.sign(x), o = [f.at(s)[0] - f.at(0)[0], 0, f.at(s)[1] - f.at(0)[1]] as P3; k.face('facade', o, [a[0], Q + y0, a[1]], [c[0], Q + y0, c[1]], [c[0], Q + y1, c[1]], [a[0], Q + y1, a[1]]) }

  // Coping of the aisles, and their corner pilasters.
  for (const [x0, x1] of [[SINISTRA, -MEZZA], [MEZZA, DESTRA]]) {
    const s = x0 < 0 ? 1 : -1, linea = su([[x0, spiovente(x0)], [x1, spiovente(x1)]]), giu = (v: number) => linea.map(([x, y]): P2 => [x, y - v])
    for (const [alto, basso, d] of near ? [[-.06, .1, .34], [.1, .24, .22], [.24, .5, .1]] : [[-.06, .2, .32], [.2, .5, .1]]) f.relief('cream', [...giu(alto), ...giu(basso).reverse()], d, -.66)
    const x = s > 0 ? x0 + .5 : x1 - .5
    f.block('trim', x, piede, .94, Q + 6.5 - piede, .1); modanatura(k, 'cream', via([[x - .5, 0], [x - .5, .1], [x + .5, .1], [x + .5, 0]]), alza([[0, 6.48], [.03, 6.5], [.05, 6.6], [.12, 6.72], [.14, 6.84], [0, 6.86]]))
  }

  // Giant order: four pilasters below, four above on pedestals.
  const lesene = [-5.46, -2.28, 2.36, 5.5]
  for (const x of lesene) {
    f.block('trim', x, piede, .76, Q + 6.08 - piede, .12); blocco('trim', x, 8.8, .74, 5.57, .12)
    const base = (y: number, m: string, h: number) => modanatura(k, m, via([[x - .42, 0], [x - .42, .14], [x + .42, .14], [x + .42, 0]]), alza(near ? [[.1, y], [.1, y + h * .3], [.12, y + h * .4], [.12, y + h * .5], [.05, y + h * .58], [.03, y + h * .7], [.07, y + h * .78], [.07, y + h * .9], [-.02, y + h]] : [[.1, y], [.1, y + h * .5], [-.02, y + h]]))
    base(.08, 'rosa', .48); f.block('rosa', x, piede, 1.06, Q + .1 - piede, .26)
    pezzo(FREGIO, 'rosa', r(x - .5, x + .5, 6.08, 6.14), 0, .17, .015); pezzo(FREGIO, 'rosa', r(x - .46, x + .46, 6.14, 6.2), 0, .15, .01); pezzo(FREGIO, 'rosa', r(x - .5, x + .5, 6.2, 6.3), 0, .2, .04); pezzo(FREGIO, 'rosa', r(x - .54, x + .54, 6.3, 6.42), 0, .25, .02)
    pezzo(FREGIO, 'rosa', r(x - .56, x + .56, 8.12, 8.8), 0, .3, .02); pezzo(FREGIO, 'scura', r(x - .52, x + .52, 8.8, 8.9), 0, .25, .03); pezzo(FREGIO, 'scura', r(x - .46, x + .46, 8.9, 8.98), 0, .19, .03); pezzo(FREGIO, 'rosa', r(x - .44, x + .44, 8.98, 9.08), 0, .2, .03)
    ionico(k, f, 'capitello', x, Q + 14.36, .76, .52, .16, near)
    if (near) { blocco('capitello', x, 14.3, .78, .07, .15); for (const s of [-1, 1]) fine.oval('capitello', x + s * .43, Q + 14.59, .045, .045, .25, 8); for (let i = -2; i <= 2; i++) fine.oval('cream', x + i * .115, Q + 14.65, .034, .05, .2, 8) }
  }
  // Lower entablature in pink sandstone under a cornice black with weather.
  pezzo(FREGIO, 'rosa', r(-5.86, 5.9, 6.42, 6.75), 0, .16); pezzo(FREGIO, 'rosa', r(-5.92, 5.95, 6.75, 6.81), 0, .21, .015); pezzo(FREGIO, 'rosa', r(-5.86, 5.9, 6.81, 7.42), 0, .15); pezzo(FREGIO, 'rosa', r(-5.92, 5.95, 7.42, 7.52), 0, .22, .03)
  pezzo(FREGIO, 'rosa', r(-5.92, 5.95, 7.52, 7.64), 0, .2, .005)
  if (near) for (let i = 0; i < 90; i++) minuto('rosa', -5.86 + 11.76 * (i + .5) / 90, 7.35, .075, .1, .27, .19)
  if (near) for (let i = 0; i < 15; i++) for (let j = -2; j <= 2; j++) minuto('rosa', -5.45 + 10.95 * i / 14 + j * .066, 6.49, .042, .06, .19, .15)
  const giro = (d: number): P2[] => [[-5.9, -.5], [-5.9, d], [5.95, d], [5.95, -.5]]
  modanatura(k, 'scura', via(giro(0)), alza(near ? [[.2, 7.44], [.26, 7.46], [.3, 7.52], [.3, 7.56], [.44, 7.58], [.46, 7.6], [.46, 7.74], [.5, 7.77], [.54, 7.84], [.56, 7.9], [.1, 7.99]] : [[.2, 7.44], [.46, 7.6], [.56, 7.9], [.1, 7.99]]))
  pezzo(FREGIO, 'rosa', r(-5.9, 5.95, 8.12, 8.62), 0, .19)

  // Upper entablature, dentils and gable.
  const alto: P2[] = near ? [[0, 14.86], [.12, 14.86], [.12, 14.97], [.15, 14.98], [.15, 15.11], [.18, 15.13], [.18, 15.26], [.24, 15.3], [.28, 15.4], [.1, 15.44], [.1, 15.84], [.13, 15.86], [.18, 15.93], [.18, 16.18], [.3, 16.2], [.34, 16.22], [.5, 16.24], [.5, 16.4], [.55, 16.44], [.6, 16.53], [0, 16.6]] : [[0, 14.86], [.15, 14.98], [.28, 15.4], [.1, 15.44], [.12, 15.9], [.3, 16.2], [.5, 16.24], [.6, 16.53], [0, 16.6]]
  modanatura(k, 'cream', via(giro(0)), alza(alto))
  const denti = near ? 74 : 0
  for (let i = 0; i < denti; i++) minuto('cream', -5.98 + 11.96 * (i + .5) / denti, 15.96, .1, .2, .27, .16)
  // Raking cornices, drawn from the eaves to the apex on each side.
  const sale = .392, piano = 16.33
  for (const s of [-1, 1]) {
    const p = (x: number, y: number): P2 => [s * x, Q + y], strato = (y0: number, y1: number, d: number, m = 'cream') => f.relief(m, [p(6.5, piano + y0), p(0, piano + 6.5 * sale + y0), p(0, piano + 6.5 * sale + y1), p(6.5, piano + y1)], d, -.6)
    strato(.02, .34, .5); strato(.34, .46, .56); strato(.46, .54, .6, 'piombo')
    if (near) { strato(-.12, .02, .32); strato(-.42, -.36, .12)
      for (let i = 0; i < 36; i++) { const x = 5 * (i + .5) / 36, y = piano + (6.5 - x) * sale - .33; if (y > 16.66) fine.relief('cream', [p(x - .05, y - .05 + .05 * sale), p(x + .05, y - .05 - .05 * sale), p(x + .05, y + .16 - .05 * sale), p(x - .05, y + .16 + .05 * sale)], .24, .02) } }
  }
  blocco('trim', .02, 19.3, .34, .32, .1, -.25); blocco('croce', .02, 19.6, .11, 1.45, -.02, -.13); blocco('croce', .02, 20.45, .86, .11, -.02, -.13)
  for (const [x, y] of [[-.4, 20.505], [.44, 20.505], [.02, 21.05]]) f.oval('croce', x, Q + y, .1, .1, 0, 8)

  // Window in a frame of the same stone, with its leaded squares.
  for (const [p, d] of [[r(-1.05, -.73, 9.5, 13.24), .1], [r(.73, 1.1, 9.5, 13.24), .1], [r(-.73, .73, 12.82, 13.24), .1], [r(-.73, .73, 9.5, 9.86), .1]] as [P2[], number][]) pezzo(FINESTRA, 'rosa', p, 0, d, .03)
  pezzo(FINESTRA, 'rosa', r(-1.1, 1.14, 13.13, 13.26), .05, .16, .02); pezzo(FINESTRA, 'rosa', r(-1.1, 1.14, 9.45, 9.56), .05, .16, .02)
  for (const x of [-.365, 0, .365]) minuto('piombo', x, 9.86, .035, 2.96, -.43, -.49); for (let i = 1; i < 5; i++) minuto('piombo', 0, 9.86 + i * .592, 1.46, .035, -.43, -.49)

  // Niches with a half-domed back, moulded frame, and the two saints on their sloping plinths.
  for (const [i, x] of centri.entries()) {
    const fondo = (y0: number, n: number, m: number) => { for (let a = 0; a < n; a++) { const [t0, t1] = [a, a + 1].map(v => Math.PI * v / n), q = (t: number, y: number, r = .52): P3 => { const [X, Z] = f.at(x - r * Math.cos(t), -.04 - r * .86 * Math.sin(t)); return [X, Q + y, Z] }, o: P3 = [f.out[0], .001, f.out[1]]
      k.face('niche', o, q(t0, y0), q(t1, y0), q(t1, 12), q(t0, 12)); for (let b = 0; b < m; b++) { const [r0, r1] = [b, b + 1].map(v => .52 * Math.cos(Math.PI / 2 * v / m)), [h0, h1] = [b, b + 1].map(v => 12 + .53 * Math.sin(Math.PI / 2 * v / m)); k.face('niche', o, q(t0, h0, r0), q(t1, h0, r0), q(t1, h1, r1), q(t0, h1, r1)) } } }
    fondo(10.02, near ? 12 : 5, near ? 6 : 3)
    k.cap('cream', Array.from({ length: 9 }, (_, a): P2 => f.at(x - .52 * Math.cos(Math.PI * a / 8), -.04 - .45 * Math.sin(Math.PI * a / 8))), Q + 10.03)
    cornice(k, f, 'cream', su([[x + .52, 10], [x + .52, 12], ...arco(x, 12, .52, near ? 14 : 6, 0, 180, .53).slice(1, -1), [x - .52, 12], [x - .52, 10]]), near ? [[0, 0], [0, .09], [-.05, .1], [-.06, .06], [-.11, .06], [-.12, .1], [-.2, .11], [-.2, 0]] : [[0, 0], [0, .1], [-.2, .1], [-.2, 0]])
    blocco('cream', x, 9.86, 1.46, .16, .12); minuto('cream', x, 9.8, 1.5, .07, .16)
    const zoccolo = (w: number, y: number): P3[] => ([[-w, .02], [w, .02], [w, -.3], [-w, -.3]] as P2[]).map(([u, d]) => { const [X, Z] = f.at(x + u, d); return [X, Q + y, Z] }), [z0, z1] = [zoccolo(.44, 10.03), zoccolo(.2, 10.26)]
    for (let a = 0; a < 4; a++) { const b = (a + 1) % 4; k.face('cream', a === 0 ? [f.out[0], .3, f.out[1]] : a === 2 ? [-f.out[0], .3, -f.out[1]] : [(z0[a][0] + z0[b][0]) / 2 - f.at(x)[0], .3, (z0[a][2] + z0[b][2]) / 2 - f.at(x)[1]], z0[a], z0[b], z1[b], z1[a]) }
    k.face('cream', [0, 1, 0], ...z1)
    const [X, Z] = f.at(x, -.16), g = scolpisci(i ? francesco() : maria(), [-.36, -.03, -.3], [.36, 1.72, .36], near ? .017 : .05, near ? 4200 : 260, near ? .003 : .02)
    k.add('statue', g, new THREE.Matrix4().makeTranslation(X, Q + 10.25, Z).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(f.out[0], f.out[1]))))
  }

  // Portal: plain piers, imposts and a moulded archivolt; plank door with its wicket.
  for (const s of [-1, 1]) { f.block('cream', -.05 + s * 1.34, piede, .38, Q + 2.92 - piede, .1); modanatura(k, 'capitello', via(s < 0 ? [[-1.66, 0], [-1.66, .1], [-1.12, .1], [-1.12, -.5]] : [[1.02, -.5], [1.02, .1], [1.56, .1], [1.56, 0]]), alza(near ? [[0, 2.9], [.02, 2.91], [.03, 2.98], [.08, 3.04], [.1, 3.1], [.1, 3.2], [0, 3.21]] : [[0, 2.9], [.1, 3.1], [.1, 3.2], [0, 3.21]])) }
  cornice(k, f, 'cream', su(arco(-.05, 3.2, 1.15, near ? 22 : 8, 0, 180, 1.2)), near ? [[0, -.4], [0, .1], [-.1, .1], [-.11, .13], [-.22, .13], [-.23, .17], [-.36, .19], [-.4, .15], [-.4, 0]] : [[0, -.4], [0, .12], [-.38, .16], [-.38, 0]])
  f.block('piombo', -.05, piede, .02, Q + 4.35 - piede, -.52, -.56)
  if (near) for (let i = -4; i <= 4; i++) if (i) minuto('fuga', -.05 + i * .25, -.3, .012, 3.5 + 1.12 * Math.sqrt(1 - (i * .25 / 1.15) ** 2), -.535, -.56)
  minuto('fuga', .42, -.2, .72, 1.42, -.53, -.56); f.block('gradini', -.05, piede, 2.9, Q - .3 - piede, .5, -.5)
}

const { sin, cos, atan2, hypot, max, abs } = Math
/** Our Lady with her hands joined, 1.55 m high: veil, mantle over the shoulders, straight folds. */
function maria(): Campo {
  const pieghe: Campo = (x, y, z) => { const a = atan2(x, z), giu = max(0, 1 - y / 1.05); return (.013 * sin(11 * a + 2.2 * sin(3 * y)) + .007 * sin(23 * a - 3 * y)) * (.35 + giu) }
  const veste = mossa(fuse(.07, arto([0, .1, 0], [0, .75, 0], .19, .15), arto([0, .75, 0], [0, 1.08, -.01], .15, .135), arto([-.11, 1.13, -.02], [.11, 1.13, -.02], .07), uovo([.06, .55, .06], [.13, .4, .13])), pieghe)
  const manto = mossa(fuse(.05, arto([-.16, 1.06, -.03], [-.15, .35, -.05], .06, .09), arto([.16, 1.06, -.03], [.17, .5, -.02], .06, .085), arto([0, 1.1, -.1], [0, .3, -.12], .12, .15)), (x, y, z) => .01 * sin(40 * x + 9 * y + 12 * z))
  const braccia = fuse(.03, arto([-.16, 1.1, .01], [-.19, .92, .09], .055, .05), arto([-.19, .92, .09], [-.02, 1.06, .2], .05, .03), arto([.16, 1.1, .01], [.19, .92, .09], .055, .05), arto([.19, .92, .09], [.02, 1.06, .2], .05, .03), arto([0, 1.04, .2], [0, 1.17, .19], .026, .014))
  const viso = fuse(.02, uovo([0, 1.4, .02], [.062, .085, .072]), arto([0, 1.3, 0], [0, 1.2, -.01], .042, .055), arto([0, 1.41, .085], [0, 1.385, .098], .008, .011)), velo: Campo = (x, y, z) => { const d = uovo([0, 1.41, -.02], [.098, .125, .1])(x, y, z), taglio = uovo([0, 1.385, .11], [.066, .1, .1])(x, y, z); return max(d, -taglio) }
  const falda = fuse(.05, arto([-.085, 1.38, -.02], [-.13, 1.12, -.02], .035, .055), arto([.085, 1.38, -.02], [.13, 1.12, -.02], .035, .055))
  return insieme(fuse(.025, veste, manto, falda), braccia, viso, velo, uovo([0, .03, 0], [.24, .07, .2]))
}
/** Saint Francis in his habit, hood on his head, hands crossed on his breast. */
function francesco(): Campo {
  const pieghe: Campo = (x, y, z) => { const a = atan2(x, z); return .011 * sin(9 * a + 1.1) * (y < .85 ? 1.1 : .35) + .004 * sin(21 * a + 2 * y) }
  const saio = mossa(fuse(.05, arto([0, .12, 0], [0, .8, 0], .185, .145), arto([0, .82, 0], [0, 1.1, -.01], .15, .15), arto([-.12, 1.14, -.02], [.12, 1.14, -.02], .072)), pieghe)
  const corda = fuse(.01, ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4, b = a + Math.PI / 4; return arto([.155 * sin(a), .84, .155 * cos(a)], [.155 * sin(b), .84, .155 * cos(b)], .014) }), arto([.05, .84, .155], [.06, .4, .19], .012))
  const maniche = fuse(.03, arto([-.17, 1.1, 0], [-.2, .9, .07], .065, .068), arto([-.2, .9, .07], [.02, .99, .18], .062, .05), arto([.17, 1.1, 0], [.2, .92, .07], .065, .068), arto([.2, .92, .07], [-.02, 1.04, .185], .062, .05)), mani = insieme(uovo([.06, 1.03, .2], [.05, .026, .022], [0, 0, .5]), uovo([-.05, 1.07, .205], [.05, .026, .022], [0, 0, -.4]))
  const viso = fuse(.02, uovo([0, 1.4, .03], [.06, .085, .07]), uovo([0, 1.325, .055], [.045, .05, .04]), arto([0, 1.41, .095], [0, 1.38, .108], .008, .012))
  const cappuccio: Campo = (x, y, z) => { const d = fuse(.04, uovo([0, 1.42, -.02], [.1, .125, .11]), arto([0, 1.3, -.05], [0, 1.18, -.03], .1, .13))(x, y, z), taglio = uovo([0, 1.38, .13], [.068, .11, .12])(x, y, z); return max(d, -taglio) }
  const piedi = insieme(uovo([-.07, .03, .16], [.04, .03, .07]), uovo([.07, .03, .16], [.04, .03, .07])), base: Campo = (x, y, z) => max(hypot(x, z) - .22, abs(y - .0) - .02)
  return insieme(fuse(.03, saio, maniche), corda, mani, viso, cappuccio, piedi, base)
}
