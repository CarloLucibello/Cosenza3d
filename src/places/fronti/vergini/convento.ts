import type { FacadeKit } from '../../facciata.ts'
import { facciata } from '../../facciata.ts'
import type { P2 } from '../../kit.ts'
import type { Foto, Veduta } from '../../portali.ts'
import { arco, liscio, modanatura } from '../../profili.ts'
import { ellisse, muro, rettangolo } from '../../san-gaetano/muro.ts'

// Convent on via Gaetano Argento, measured on two photographs of 15 February 2023 taken together: 5 px of 1280, ±0.2 m.
// Heights are above Q, across is from the middle of the wall.
const Q = 285.3, C = -1.08, M = 1.3
const CATALANO: Veduta = { nome: 'vergini-catalano', x0: -3.75, x1: 1.65, y0: Q + .9, y1: Q + 8.2, occhio: [-.87, Q + 2.2, 9.7] }

export function convento(k: FacadeKit, foto: Foto | null, a: P2, b: P2, contorno: P2[]) {
  const f = facciata(k, a, b, 0), fine = facciata(k.details, a, b, 0), W = f.width, near = foto !== null, foot = contorno[0][1]
  const blocco = (m: string, x: number, y: number, w: number, h: number, d: number, back = 0) => f.block(m, x, Q + y, w, h, d, back)
  const minuto = (m: string, x: number, y: number, w: number, h: number, d: number, back = 0) => fine.block(m, x, Q + y, w, h, d, back)
  const [ex, ey, D] = CATALANO.occhio, vero = (p: P2[], d: number) => p.map(([x, y]): P2 => { const [X, Y] = [C + x, Q + y]; return [ex + (X - ex) * (D - d) / D, ey + (Y - ey) * (D - d) / D] })
  const pezzo = (m: string | null, p: P2[], d0: number, d1: number, smusso = .02) => foto ? foto.rilievo(CATALANO, f, vero(p, d1), d0, d1, smusso) : m && f.relief(m, vero(p, d1), d1, Math.max(0, d0))
  const due = (m: string | null, p: P2[], d0: number, d1: number, smusso = .02) => { pezzo(m, p, d0, d1, smusso); pezzo(m, p.map(([x, y]) => [-x, y]), d0, d1, smusso) }
  const r = (x0: number, x1: number, y0: number, y1: number) => rettangolo((x0 + x1) / 2, y0, x1 - x0, y1 - y0)

  // Upper windows on the string course, smaller ones on the first floor, one with a stone frame at the foot, two walled up.
  const alte = [-8.3, -1.17, 3.8, 8.5], medie = [-8.1, 3.85, 8.48], basse = [4.3, 8.33]
  const quote = { alta: [8.66, 2.15, 1.62], media: [5.2, 1.82, 1.24], terra: [1.5, 1.9, 1.25] }
  const vano = (x: number, [y, h, w]: number[], fondo: string) => ({ profilo: rettangolo(x, Q + y, w, h), rientro: .24, spalla: 'conci', fondo })
  const porta = arco(C, Q + 4.6, M, near ? 16 : 8, 0, 180, .86)
  muro(k, f, 'filari', contorno, [
    ...alte.map(x => vano(x, quote.alta, 'vetro')), ...medie.map(x => vano(x, x < 0 ? [4.98, 1.82, 1.24] : quote.media, 'vetro')), vano(-8, quote.terra, 'wood'),
    ...basse.map(x => ({ profilo: [[x - .48, Q + 1.9], [x + .48, Q + 1.9], ...arco(x, Q + 3.3, .48, 6, 0, 180, .42)] as P2[], rientro: .12, spalla: 'pietra', fondo: 'base' })),
    { profilo: [[C - M, Q + .8], [C + M, Q + .8], ...porta], rientro: .32, spalla: 'pietra', fondo: 'base' },
  ])
  // Rough plaster above the upper course.
  const cima = contorno.slice(2)
  if (near) muro(k, f, 'grezzo', [[-W / 2, Q + 8.6], [W / 2, Q + 8.6], ...cima], alte.map(x => ({ profilo: rettangolo(x, Q + 8.62, 2.5, 2.8), rientro: .03 })), .03)

  const infisso = (x: number, [y, h, w]: number[], m: string, traverse: number[]) => {
    for (const s of [-1, 1]) blocco(m, x + s * (w / 2 - .04), y, .08, h, -.17, -.24)
    minuto(m, x, y, .1, h, -.15, -.24); for (const t of [0, ...traverse, h - .08]) minuto(m, x, y + t, w, .08, -.16, -.24)
  }
  const cornice = (x: number, [y, h, w]: number[], sporto: number) => {
    // Three fillets stepping back towards the opening, with little corbels under the head.
    const passi: [number, number][] = near ? [[.42, .05], [.3, .09], [.15, .13]] : [[.42, .1]]
    for (const [largo, d] of passi) { for (const s of [-1, 1]) blocco('conci', x + s * (w / 2 + largo - .075), y, .15, h + largo * .8, d); blocco('conci', x, y + h + largo * .8 - .15, w + 2 * largo, .15, d) }
    blocco('conci', x, y + h + .34, w + .98, .09, sporto)
    if (near) for (const s of [-1, 1]) fine.relief('conci', [[x + s * w / 2, Q + y + h + .02], [x + s * (w / 2 - .13), Q + y + h + .02], [x + s * (w / 2 - .1), Q + y + h - .1], [x + s * w / 2, Q + y + h - .16]], .02, -.2)
  }
  for (const x of alte) { infisso(x, quote.alta, 'cream', [.75, 1.42]); cornice(x, quote.alta, .19) }
  for (const x of medie) { const q = x < 0 ? [4.98, 1.82, 1.24] : quote.media; infisso(x, q, 'cream', [1.3]); cornice(x, q, .17) }
  infisso(-8, quote.terra, 'walnut', [1.25]); cornice(-8, quote.terra, .17); blocco('conci', -8, 1.12, 2.1, .14, .2); blocco('conci', -8, 1.26, 1.95, .24, .1)
  for (const x of basse) {
    f.relief('conci', [...arco(x, Q + 3.3, .95, near ? 12 : 6, 0, 180, .8), ...arco(x, Q + 3.3, .5, near ? 12 : 6, 180, 0, .44)], .03, 0)
    for (const s of [-1, 1]) blocco('conci', x + s * .72, 1.95, .46, 1.35, .03)
    minuto('shadow', x, 3.36, .8, .22, -.1, -.13)
  }
  // Courses, broken by the two slender shafts beside the portal.
  const corso = (x0: number, x1: number, y: number, m = 'mould') => modanatura(k, m, [f.at(x0), f.at(x1)], near ? [[0, Q + y - .1], [.05, Q + y - .09], [.06, Q + y - .04], [.12, Q + y], [.14, Q + y + .05], [.12, Q + y + .09], [0, Q + y + .11]] : [[0, Q + y - .1], [.13, Q + y], [.13, Q + y + .09], [0, Q + y + .1]])
  corso(-W / 2, W / 2, 8.5); corso(-W / 2, -3.95, 4.88); corso(1.75, W / 2, 5.17)
  const fusto = (x: number, y0: number, y1: number, q: number, d: number, m = 'conci') => {
    liscio(k, m, f.at(x, d), Q + y0, [[q, .3], [q, y1 - y0]], near ? 10 : 5)
    liscio(k, m, f.at(x, d), Q + y0, near ? [[q * 2, 0], [q * 2, .08], [q * 1.6, .12], [q * 1.75, .17], [q * 1.3, .22], [q * 1.4, .26], [q, .3]] : [[q * 1.9, 0], [q, .3]], near ? 10 : 5)
  }
  for (const x of [-3.93, 1.73]) { fusto(x, 1.05, 8.44, .085, .05); f.block('conci', x, foot, .42, Q + 1.05 - foot, .22) }
  // Stone bench stepping up with the street.
  for (const [x0, x1, y] of [[-W / 2, -9.6, -.25], [-9.6, -7.2, .02], [-7.2, -5.6, .28], [-5.6, -4.15, .62], [1.95, 5.2, 1.5], [5.2, 8.4, 1.62], [8.4, W / 2, 1.78]]) { f.block('gradini', (x0 + x1) / 2, foot, x1 - x0 - .02, Q + y - .22 - foot, .34); f.block('gradini', (x0 + x1) / 2, Q + y - .22, x1 - x0 - .02, .22, .22) }

  // Catalan portal: plain ring, two rolls, square label with carved corners, shafts with leaf capitals.
  const giro = (rx: number, ry: number, y = 4.6, n = near ? 18 : 9): P2[] => arco(0, y, rx, n, 180, 0, ry), anello = (m: string, r0: [number, number], r1: [number, number], d0: number, d1: number, smusso = .02) => {
    // Halves, so that each polygon stays simple.
    const su = giro(...r1), giu = giro(...r0), h = su.length >> 1
    for (const p of [[...su.slice(0, h + 1), ...giu.slice(0, h + 1).reverse()], [...su.slice(h), ...giu.slice(h).reverse()]]) pezzo(m, p, d0, d1, smusso)
  }
  anello('pietra', [1.3, .86], [1.88, 1.34], -.3, .1); anello('conci', [1.88, 1.34], [2.02, 1.5], 0, .17, .04); anello('conci', [2.02, 1.5], [2.14, 1.62], 0, .11, .03); anello('conci', [2.14, 1.62], [2.32, 1.82], 0, .22, .05)
  due('pietra', r(1.3, 1.88, 3.8, 4.6), -.3, .1); due('conci', r(1.88, 2.02, 3.75, 4.6), 0, .17, .04); due('conci', r(2.02, 2.14, 3.55, 4.6), 0, .11, .03); due('conci', r(2.14, 2.32, 3.5, 4.6), 0, .22, .05)
  due('conci', r(1.3, 1.98, 3.62, 3.8), -.3, .2, .04); due('conci', r(1.3, 2.06, 3.3, 3.54), -.3, .2, .04)
  due('rosa', r(1.3, 1.78, 1.35, 3.3), -.3, .08); due('conci', r(1.78, 1.9, 1.35, 3.3), 0, .16, .04); due('conci', r(1.9, 2.12, 1.35, 3.3), 0, .1, .03)
  due('pietra', r(1.14, 1.9, .75, 1.35), -.3, .16, .05); due('conci', r(1.9, 2.62, .8, 1.08), 0, .3, .04)
  due(null, [[1.55, 6.36], [2.2, 6.36], [2.2, 5.45], [2.05, 5.7], [1.85, 5.95], [1.6, 6.16]], 0, .05, .02)
  pezzo('conci', r(-2.42, 2.42, 6.36, 6.58), 0, .19, .04); due('conci', r(2.22, 2.42, 3.55, 6.36), 0, .19, .04)
  for (const s of [-1, 1]) {
    fusto(C + s * 2.29, 1.05, 3.28, .085, .12)
    liscio(k, 'conci', f.at(C + s * 2.29, .12), Q + 3.26, near ? [[.1, 0], [.12, .02], [.1, .04], [.12, .12], [.19, .2], [.2, .21], [.2, .27], [0, .27]] : [[.1, 0], [.19, .2], [.19, .27]], near ? 10 : 4)
  }
  // Grating over the blocked passage.
  f.relief('shadow', [[C - M, Q + 3.7], [C + M, Q + 3.7], ...porta], -.25)
  for (let i = -4; i <= 4; i++) { const x = i * .29; minuto('iron', C + x, 3.7, .025, .9 + .84 * Math.sqrt(1 - (x / M) ** 2), -.18, -.21) }
  for (const y of [3.75, 4.1, 4.45, 4.8]) minuto('iron', C, y, 2 * M - (y > 4.6 ? .1 : .02), .025, -.17, -.2)
  // Coat of arms in its hollow frame, without the inscription.
  const stemma = r(-.55, .4, 6.76, 8.12)
  pezzo('conci', stemma, 0, .03, .01)
  if (near) { for (const p of [r(-.55, .4, 8, 8.12), r(-.55, .4, 6.76, 6.86), r(-.55, -.45, 6.86, 8), r(.3, .4, 6.86, 8)]) pezzo(null, p, 0, .1, .03); pezzo(null, r(-.36, .22, 7.02, 7.92), .02, .06, .015); pezzo(null, ellisse(-.07, 7.45, .2, .33, 14), .05, .1, .04) }
  // Beam holes.
  if (near) for (const [x, y] of [[-4.12, 8.28], [-4.2, 7.58], [-4.28, 7.1], [-4.28, 6.15], [-4.48, 4.25], [-3.67, 5.18], [-2.46, 7.6], [-.2, 7.58], [2.13, 7.6], [2.76, 6.5], [1.45, 5.1], [-10.35, 2.6], [6.4, 7.7], [6.6, 6.6], [10.4, 7.8], [10.45, 6.9]]) fine.panel('shadow', x, Q + y - .055, .1, .11, .008)
}
