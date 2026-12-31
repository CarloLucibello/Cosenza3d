import type { FacadeKit } from '../../facciata.ts'
import { facciata } from '../../facciata.ts'
import type { P2 } from '../../kit.ts'
import type { Foto, Veduta } from '../../portali.ts'
import { arco, liscio } from '../../profili.ts'
import { ellisse, muro, rettangolo } from '../../san-gaetano/muro.ts'

// Front of the church, measured on the photograph of 15 February 2023 between the two corners of the churchyard; the ridge is the LiDAR's.
/** Level of the churchyard, and axis of the front from the middle of the wall. */
const Q = 287.27, ASSE = .06
const PORTALE: Veduta = { nome: 'vergini-portale', x0: -3.25, x1: 3.3, y0: Q, y1: Q + 8.4, occhio: [.05, Q + 1.63, 10.4] }

const PORTA: Veduta = { nome: 'vergini-porta', x0: -1.42, x1: 1.48, y0: Q + .29, y1: Q + 5.06, occhio: PORTALE.occhio }

const specchio = (p: P2[]): P2[] => p.map(([x, y]) => [-x, y])
const cerchio = (x: number, y: number, r: number, ry = r): P2[] => ellisse(x, y, r, ry, 12)
/** A band that follows `via`, from the path to `largo` metres on its left. */
const nastro = (a: P2[], b: P2[]): P2[] => [...a, ...[...b].reverse()]

/** `contorno` closes the wall under the roof of the city. The door stands .35 m inside the wall. */
export function chiesa(k: FacadeKit, foto: Foto | null, a: P2, b: P2, contorno: P2[]) {
  const f = facciata(k, a, b, 0), fine = facciata(k.details, a, b, 0), W = f.width, su = (p: P2[]): P2[] => p.map(([x, y]) => [ASSE + x, Q + y])
  // On phones only the masses are left, in plain stone.
  // The outlines are read on the plane of the wall: what stands out of it is nearer to the photographer, hence smaller.
  const [ex, ey, D] = PORTALE.occhio, vero = (p: P2[], d: number) => su(p).map(([x, y]): P2 => [ex + (x - ex) * (D - d) / D, ey + (y - ey) * (D - d) / D])
  const pezzo = (m: string | null, p: P2[], d0: number, d1: number, smusso = .02, veduta = PORTALE) => foto ? foto.rilievo(veduta, f, vero(p, d1), d0, d1, smusso) : m && f.relief(m, vero(p, d1), d1, Math.max(0, d0))
  const due = (m: string | null, p: P2[], d0: number, d1: number, smusso = .02) => { pezzo(m, p, d0, d1, smusso); pezzo(m, specchio(p), d0, d1, smusso) }
  const r = (x0: number, x1: number, y0: number, y1: number) => rettangolo((x0 + x1) / 2, y0, x1 - x0, y1 - y0)
  const dentro: P2[] = [[1.44, .17], [1.44, 4.36], [1.4, 4.56], [1.29, 4.76], [1.1, 4.9], [.9, 4.96], [.72, 4.98], [.72, 5.07]], luce = [...dentro, ...specchio(dentro).reverse()]
  const finestra = su(r(-.93, .93, 8.12, 11.3)), occhio = su(ellisse(0, 12.6, .28, .23, 18))
  muro(k, f, 'lime', contorno, [{ profilo: su(luce), rientro: .5, spalla: 'cream', fondo: 'shadow' }, { profilo: finestra, rientro: .28, spalla: 'lime', fondo: 'glass' }, { profilo: occhio, rientro: .5, spalla: 'lime', fondo: 'shadow' }])

  // Upper order: ledge, pilasters, window frame, entablature and gable.
  const g = (m: string, x: number, y: number, w: number, h: number, d: number) => f.block(m, x, Q + y, w, h, d)
  g('lime', 0, 6.2, W, 1.86, .06); g('dirt', 0, 8.06, W, .06, .085); g('mould', 0, 6.14, W, .06, .09)
  for (const s of [-1, 1]) {
    g('lime', ASSE + s * 1.74, 8.12, .46, 3.43, .1); g('lime', s * (W / 2 - .33), 8.12, .66, 3.43, .1)
    g('lime', ASSE + s * 1.09, 8.12, .24, 3.3, .07); fine.block('lime', ASSE + s * 1.02, Q + 8.12, .1, 3.24, .1)
    const gx = W / 2 + .05
    f.relief('lime', [[ASSE, Q + 12.1], [s * gx, Q + 12.1], [ASSE, Q + 13.6]].map(p => p as P2), .1, 0)
    f.relief('dirt', [[ASSE, Q + 13.52], [s * gx, Q + 12.06], [s * gx, Q + 12.24], [ASSE, Q + 13.76]].map(p => p as P2), .34, 0)
    fine.relief('cream', [[ASSE, Q + 13.18], [s * 3.1, Q + 12.17], [s * 3.4, Q + 12.17], [ASSE, Q + 13.3]].map(p => p as P2), .17, .1)
  }
  g('lime', ASSE, 11.3, 2.42, .12, .07); g('lime', 0, 11.55, W, .1, .14); g('cream', 0, 11.65, W, .1, .18); g('lime', 0, 11.75, W, .27, .15); g('dirt', 0, 12.02, W, .1, .32)
  fine.relief('cream', ellisse(ASSE, Q + 12.6, .33, .28, 18), .13, .1); fine.relief('shadow', ellisse(ASSE, Q + 12.6, .28, .23, 18), .14, .1)
  for (const [x, y, w, h] of [[0, 8.12, .09, 3.18], [0, 10.02, 1.86, .1], [0, 8.12, 1.86, .07], [0, 11.02, 1.86, .28], [-.89, 8.12, .07, 3.18], [.89, 8.12, .07, 3.18]]) f.block('oak', ASSE + x, Q + y, w, h, -.2, -.27)

  // Door: two leaves of carved walnut.
  if (foto) {
    pezzo(null, r(-1.46, 1.46, .17, 5.06), -.42, -.36, 0, PORTA)
    for (const s of [-1, 1]) for (const [x0, x1, y0, y1] of [[.36, 1.1, 4.12, 4.62], [.36, .68, 3.02, 4], [.8, 1.12, 3.02, 4], [.36, 1.12, 2.42, 2.92], [.36, .7, 1.24, 2.3], [.8, 1.14, 1.24, 2.3], [.38, 1.16, .64, 1.14]]) {
      const p = r(x0, x1, y0, y1), q = s < 0 ? specchio(p) : p
      pezzo(null, q, -.37, -.31, .06, PORTA)
    }
    for (const p of [r(.02, .07, .5, 4.95), r(1.28, 1.36, .62, 4.7)]) for (const q of [p, specchio(p)]) pezzo(null, q, -.37, -.31, .015, PORTA)
  } else for (const s of [-1, 1]) {
    f.block('walnut', ASSE + s * .72, Q + .17, 1.42, 4.8, -.36, -.42)
    for (const [y, h] of [[.6, .55], [1.24, 1.06], [2.42, .5], [3.02, .98], [4.12, .5]]) f.block('wood', ASSE + s * .74, Q + y, .78, h, -.32, -.37)
  }
  f.block('cream', ASSE, Q - .3, 3.7, .47, .34, -.5)

  // Portal, bottom to top.
  due('base', r(1.87, 2.68, -.1, .12), 0, .44); due('carved', r(1.87, 2.65, .12, .55), 0, .4, .035)
  due('carved', r(1.89, 2.58, .55, .72), 0, .35, .03); due('carved', r(1.86, 2.62, .72, .87), 0, .4, .04)
  due('carved', r(1.9, 2.4, .87, 4.82), 0, .28, .03); due('carved', r(2.4, 2.6, .87, 5.42), 0, .14, .02)
  due(null, [[2.01, .95], [2.39, .95], [2.42, 1.2], [2.34, 1.42], [2.3, 1.58], [2.21, 1.66], [2.12, 1.58], [2.08, 1.42], [2, 1.2]], .27, .33, .03)
  due(null, [[2.07, 3.42], [2.2, 3.6], [2.33, 3.75], [2.3, 4], [2.18, 4.05], [2.3, 4.25], [2.32, 4.72], [1.95, 4.72], [1.96, 4.25], [2.08, 4.05], [1.97, 3.9], [2, 3.72]], .27, .32, .03)
  due('carved', r(1.84, 2.46, 4.8, 4.88), 0, .35, .02)
  due('carved', [[1.94, 4.88], [2.36, 4.88], [2.42, 5.2], [2.52, 5.42], [1.7, 5.42], [1.8, 5.2]], 0, .36, .05)
  due(null, cerchio(1.86, 5.27, .13), .3, .45, .05); due(null, cerchio(2.33, 5.27, .13), .3, .45, .05); due(null, cerchio(2.1, 5.4, .09), .3, .44, .04)
  for (const x of [1.98, 2.22]) due(null, [[x - .09, 4.98], [x + .09, 4.98], [x + .07, 5.2], [x - .07, 5.2]], .3, .42, .04)
  due('carved', r(1.76, 2.3, 5.42, 5.6), 0, .36); due('carved', r(2.3, 2.66, 5.42, 5.6), 0, .27); due('cream', r(1.72, 2.72, 5.6, 5.68), 0, .43); due('carved', r(1.78, 2.26, 5.68, 6.03), 0, .34); due('carved', r(2.26, 2.62, 5.68, 6.03), 0, .22)
  // Jambs and the arch with its broken curve.
  due('carved', r(1.42, 1.88, .17, .87), -.5, .27, .04); due('carved', r(1.44, 1.86, .87, 4.05), -.5, .18); due('carved', r(1.68, 1.8, .87, 4.05), .17, .22, .02)
  due('cream', r(1.36, 1.88, 4.05, 4.15), -.5, .26); due('carved', r(1.4, 1.86, 4.15, 4.23), -.5, .22); due('cream', r(1.33, 1.9, 4.23, 4.36), -.5, .31, .03)
  const fuori: P2[] = [[1.86, 4.36], [1.82, 4.66], [1.7, 4.94], [1.5, 5.18], [1.26, 5.33], [1.02, 5.4], [1.02, 5.44]], in1: P2[] = [[1.44, 4.36], [1.4, 4.56], [1.29, 4.76], [1.1, 4.9], [.9, 4.96], [.72, 4.98], [.72, 5.44]], medio: P2[] = [[1.74, 4.36], [1.7, 4.62], [1.59, 4.86], [1.42, 5.06], [1.2, 5.2], [1.0, 5.26], [1.0, 5.3]]
  due('carved', nastro(in1, fuori), -.5, .18, .015); due(null, nastro(medio, fuori), .17, .25, .025)
  pezzo('carved', r(-.74, .74, 5.07, 5.44), -.5, .18, .015); pezzo('cream', r(-1.02, 1.02, 5.3, 5.44), 0, .27, .025)
  pezzo('carved', r(-1.76, 1.76, 5.44, 5.68), 0, .17); pezzo('carved', r(-1.78, 1.78, 5.68, 6.05), 0, .14)
  // Acanthus garland of the frieze.
  due(null, [[1.62, 5.02], [1.5, 5.22], [1.3, 5.2], [1.1, 5.26], [1.08, 5.38], [1.22, 5.42], [1.36, 5.5], [1.38, 5.7], [1.2, 5.82], [1, 5.72], [.95, 5.86], [1.12, 6], [1.36, 6.01], [1.56, 5.96], [1.68, 5.72], [1.72, 5.42], [1.66, 5.25]], .13, .33, .05)
  due(null, [[1.02, 5.68], [.9, 5.52], [.6, 5.43], [.34, 5.47], [.2, 5.4], [.04, 5.48], [.05, 5.68], [.07, 5.94], [.18, 6.03], [.32, 5.94], [.3, 5.74], [.5, 5.64], [.76, 5.63], [.92, 5.8], [1.02, 5.8]], .13, .3, .045)
  // Cornice, breaking forward over the pilasters, and the two halves of the pediment.
  for (const [y0, y1, d, e] of [[6.03, 6.12, .26, 0], [6.12, 6.21, .4, .05], [6.21, 6.33, .5, .1], [6.33, 6.42, .56, .13]]) { pezzo(e > .05 ? 'cream' : 'carved', r(-1.54, 1.54, y0, y1), 0, d, .012); due(e > .05 ? 'cream' : 'carved', r(1.54, 2.66 + e, y0, y1), 0, d + .12, .012) }
  due('dirt', r(2.62, 3.05, 6.26, 6.5), 0, .3, .03)
  const cresta: P2[] = [[3.06, 6.58], [2.74, 6.6], [2.56, 6.8], [2.36, 7.02], [2.1, 7.18], [1.76, 7.26], [1.42, 7.25], [1.3, 7.12]], ventre: P2[] = [[3.06, 6.48], [2.7, 6.43], [2.36, 6.45], [2.18, 6.72], [1.97, 6.88], [1.76, 6.94], [1.5, 6.97], [1.36, 6.88]], mezza: P2[] = cresta.map(([x, y], i) => [x + (ventre[i][0] - x) * .42, y + (ventre[i][1] - y) * .42])
  due('carved', nastro(cresta, ventre), 0, .42, .03); due('dirt', nastro(cresta, mezza), .3, .58, .035)
  due('carved', [[1.58, 6.42], [2.36, 6.44], [2.18, 6.72], [1.97, 6.88], [1.76, 6.94], [1.58, 6.95]], 0, .14)
  const vaso: P2[] = [[0, 0], [.08, 0], [.08, .06], [.15, .12], [.19, .22], [.19, .29], [.1, .35], [.1, .4], [.15, .43], [.15, .46], [.08, .5], [.04, .54], [.06, .58], [0, .62]]
  for (const s of [-1, 1]) liscio(k.details, 'mould', f.at(ASSE + s * 2.27, .28), Q + 6.76, vaso, foto ? 14 : 7)

  // Framed picture of the bishop over the door.
  const cornice: P2[] = [[0, 6.5], [.36, 6.5], [.7, 6.5], [.88, 6.66], [.92, 6.82], [.78, 6.84], [.64, 6.84], [.58, 7.1], [.58, 7.55], [.7, 7.6], [.75, 7.78], [.66, 7.92], [.76, 8.02], [.76, 8.12], [.5, 8.1], [.22, 8.2], [.12, 8.33], [0, 8.36]]
  pezzo('carved', [...cornice, ...specchio(cornice).slice(1, -1).reverse()], .04, .16, .035)
  if (foto) {
    due(null, [[.36, 6.82], [.52, 6.86], [.52, 7.7], [.36, 7.66]], .15, .24, .04)
    due(null, [[0, 6.52], [.7, 6.52], [.86, 6.68], [.8, 6.82], [.4, 6.8], [0, 6.78]], .15, .25, .05)
    due(null, [[0, 7.82], [.2, 7.78], [.4, 7.66], [.62, 7.72], [.74, 8.04], [.46, 8.06], [.2, 8.14], [0, 8.2]], .15, .27, .05)
    for (const [x, y, q] of [[.68, 6.66, .15], [.64, 7.74, .11]]) due(null, cerchio(x, y, q), .15, .28, .05)
    pezzo(null, [...arco(0, 8.2, .16, 8, 180, 0, .15)], .15, .3, .05)
    // Scrolls, garlands and shields beside the pilasters.
    due(null, [[2.46, 5.38], [2.62, 5.42], [2.84, 5.33], [2.88, 5.05], [2.78, 4.94], [2.68, 4.62], [2.52, 4.44], [2.38, 4.55], [2.36, 4.66], [2.46, 4.9]], .04, .22, .05)
    due(null, [[2.36, 4.56], [2.42, 4.34], [2.6, 4.2], [2.78, 4.2], [2.86, 4.3], [2.78, 4.36], [2.64, 4.34], [2.48, 4.5]], .1, .3, .035)
    due(null, [[2.34, 4.42], [2.4, 4.2], [2.58, 4.06], [2.78, 4], [2.9, 4.02], [2.92, 4.1], [2.8, 4.12], [2.6, 4.17], [2.44, 4.3], [2.4, 4.44]], .1, .27, .035)
    for (const [y, q] of [[3.78, .09], [3.6, .1], [3.4, .085], [3.24, .1], [3.04, .085], [2.86, .09], [2.7, .06], [2.6, .045]]) due(null, cerchio(2.69, y, q * .85, q), 0, .1, .04)
    due(null, [[2.56, 4], [2.62, 4], [2.62, 2.75], [2.68, 2.5], [2.84, 2.42], [2.84, 2.36], [2.56, 2.36]], 0, .12, .015)
    due(null, r(2.58, 3.06, 1.3, 1.95), 0, .05, .01); due(null, r(2.62, 3.24, .12, .55), 0, .05, .02)
    due(null, [[2.7, 1.62], [2.76, 1.82], [2.66, 1.94], [2.76, 2.06], [2.96, 2.13], [3.1, 2.03], [3.08, 1.84], [3.2, 1.62], [3.2, 1.42], [3, 1.56], [2.84, 1.52]], .04, .17, .05)
    due(null, [[3.24, 1.3], [3.22, 1.06], [3.08, .92], [2.9, .86], [2.72, .93], [2.6, 1.1], [2.58, 1.3], [2.62, 1.46], [3.1, 1.46]], .02, .15, .05)
    due(null, ellisse(2.88, 1.26, .2, .27, 16), .14, .22, .05); due(null, ellisse(2.88, 1.28, .1, .16, 12), .21, .26, .04)
  }
}
