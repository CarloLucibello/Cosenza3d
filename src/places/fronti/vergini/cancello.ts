import type { Obstacle } from '../../../geo.ts'
import type { FacadeKit } from '../../facciata.ts'
import { facciata } from '../../facciata.ts'
import type { P2, P3 } from '../../kit.ts'
import { sulla, type Foto, type Riquadro } from '../../portali.ts'
import { barra, modanatura } from '../../profili.ts'
import { muro } from '../../san-gaetano/muro.ts'

// Wall on the street with the Romanesque portal. Widths and proportions from the photograph of 15 February 2023; the scale is a compromise
// between the traffic sign beside it and the roof behind it, 295.4 m in the LiDAR. Heights are above Q, across is from the axis of the portal.
const Q = 286.9, ASSE = -1.7, CIMA = 8.6, IMPOSTA = 5.51, LUCE = 1.35, PASSO = .265

export function cancello(k: FacadeKit, foto: Foto | null, a: P2, b: P2, foot: (x: number, z: number) => number, obstacles: Obstacle[], mobile: boolean) {
  const f = facciata(k, a, b, 0), fine = facciata(k.details, a, b, 0), W = f.width, near = foto !== null
  const P = (x: number, y: number, d: number): P3 => { const [X, Z] = f.at(ASSE + x, d); return [X, Q + y, Z] }, O: P3 = [f.out[0], 0, f.out[1]], lato: P3 = [f.at(1)[0] - f.at(0)[0], 0, f.at(1)[1] - f.at(0)[1]]
  const blocco = (m: string, x: number, y: number, w: number, h: number, d: number, back = 0) => f.block(m, ASSE + x, Q + y, w, h, d, back)
  const verso = (x: number, y: number, o: number): P3 => { const l = Math.hypot(x, y, o) || 1; return [(lato[0] * x + O[0] * o) / l, y / l, (lato[2] * x + O[2] * o) / l] }

  // Wall with the passage, whose lintel rests on two moulded corbels.
  const mensola: P2[] = [[LUCE, 4.4], [LUCE - .02, 4.42], [LUCE - .1, 4.46], [LUCE - .13, 4.55], [LUCE - .24, 4.6], [LUCE - .33, 4.7], [LUCE - .35, 4.81]]
  const vano: P2[] = [[LUCE, .64], ...mensola, ...mensola.map(([x, y]): P2 => [-x, y]).reverse(), [-LUCE, .64]].map(([x, y]) => [ASSE + x, Q + y])
  const piedi = Math.min(foot(...a), foot(...b)) - .8, giro: P2[] = [[-W / 2, piedi], [W / 2, piedi], [W / 2, Q + CIMA], [-W / 2, Q + CIMA]]
  muro(k, f, 'lime', giro, [{ profilo: vano, rientro: .7, spalla: 'stone' }], .03)
  muro(k, facciata(k, b, a, 0), 'lime', giro, [{ profilo: vano.map(([x, y]): P2 => [-x, y]).reverse(), rientro: 0 }], .7)
  f.block('mould', 0, Q + CIMA, W, .1, .14, -.8)
  // Covered passage behind it.
  f.block('lime', 0, Q + 7.6, W, .8, -.7, -3.5); f.block('mould', 0, Q + 8.4, W + .1, .1, -.7, -3.7)

  // Two shallow orders of rough blocks beside the opening, and the voussoirs around the blind lunette.
  const fascia = (m: string, r0: number, r1: number, y0: number, y1: number, d: number) => { for (const s of [-1, 1]) blocco(m, s * (r0 + r1) / 2, y0, r1 - r0, y1 - y0, d) }
  const conci: [number, number, string][] = [[.75, 1.6, 'stone'], [1.6, 2.35, 'pietra'], [2.35, 3.05, 'rosa'], [3.05, 3.75, 'pietra'], [3.75, 4.4, 'stone'], [4.4, 4.81, 'pietra']]
  for (const [y0, y1, m] of conci) fascia(m, LUCE, 1.8, y0 + .008, y1 - .008, .07)
  blocco('pietra', 0, 4.81, 3.6, .46, .07)
  for (const s of [-1, 1]) for (let i = 1; i < mensola.length; i++) f.relief('pietra', [[LUCE, mensola[i - 1][1]], [mensola[i - 1][0], mensola[i - 1][1]], [mensola[i][0], mensola[i][1]], [LUCE, mensola[i][1]]].map(([x, y]): P2 => [ASSE + s * x, Q + y]), .07, 0)
  const n = mobile ? 12 : 26, arcata = (m: string, r0: number, r1: number, d: number, parti: number, gioco = .02) => {
    for (let i = 0; i < parti; i++) {
      const passi = Math.max(1, Math.round(n / parti)), p = (r: number, t: number): P2 => [ASSE + r * Math.cos(t), Q + IMPOSTA + r * Math.sin(t)], w = (q: number) => Math.PI * (i + gioco + (1 - 2 * gioco) * q / passi) / parti
      f.relief(m, [...Array.from({ length: passi + 1 }, (_, q) => p(r1, w(q))), ...Array.from({ length: passi + 1 }, (_, q) => p(r0, w(passi - q)))], d, 0)
    }
  }
  arcata('pietra', LUCE, 1.8, .07, mobile ? 6 : 9)
  f.relief('rosato', Array.from({ length: 17 }, (_, i): P2 => [ASSE + LUCE * Math.cos(Math.PI * i / 16), Q + IMPOSTA + LUCE * Math.sin(Math.PI * i / 16)]), .034)

  // Carved bands: egg-and-dart on the inner roll, leaves on the outer one, bent round the arch.
  const correre = (nome: Riquadro, m: string, sezione: P2[]) => {
    const passo = .16, L = 2.73, [r0, r1] = [sezione[0][0], sezione.at(-1)![0]], v = (l: number) => { const q = (l / L) % 2; return 1 - (q > 1 ? 2 - q : q) }, u = (r: number) => .03 + .94 * (r - r0) / (r1 - r0)
    const tratto = (punto: (r: number, l: number) => [number, number, number, number], lungo: number) => {
      const parti = Math.max(1, Math.round(lungo / (mobile ? .45 : passo)))
      for (let i = 0; i < parti; i++) for (let j = 1; j < sezione.length; j++) {
        const [l0, l1] = [lungo * i / parti, lungo * (i + 1) / parti], q = [[j - 1, l0], [j, l0], [j, l1], [j - 1, l1]].map(([s, l]) => {
          const [r, d] = sezione[s], [x, y, nx, ny] = punto(r, l), A = sezione[Math.max(0, s - 1)], B = sezione[Math.min(sezione.length - 1, s + 1)], t = Math.hypot(B[0] - A[0], B[1] - A[1])
          return { p: P(x, y, d), n: verso(-nx * (B[1] - A[1]) / t, -ny * (B[1] - A[1]) / t, (B[0] - A[0]) / t), uv: sulla(nome, u(r), v(l)) }
        })
        if (foto) for (const t of [[0, 1, 2], [0, 2, 3]]) {
          const [A, B, C] = t.map(z => q[z]), [e, g] = [B, C].map(z => z.p.map((c, w) => c - A.p[w])), c = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], z = c[0] * A.n[0] + c[1] * A.n[1] + c[2] * A.n[2] > 0 ? [A, B, C] : [A, C, B]
          foto.triangoli(z.map(w => w.p), z.map(w => w.n), z.map(w => w.uv))
        } else k.face(m, q[0].n, ...q.map(w => w.p))
      }
    }
    for (const s of [-1, 1]) tratto((r, l) => [s * r, .76 + l, s, 0], 5.27 - .76)
    const media = (r0 + r1) / 2
    tratto((r, l) => { const t = l / media; return [r * Math.cos(t), IMPOSTA + r * Math.sin(t), Math.cos(t), Math.sin(t)] }, Math.PI * media)
  }
  correre('vergini-ovoli', 'stone', mobile ? [[1.8, 0], [1.83, .17], [2.05, .17], [2.08, 0]] : [[1.8, .03], [1.815, .12], [1.86, .19], [1.93, .215], [2, .19], [2.05, .13], [2.08, .05]])
  correre('vergini-foglie', 'stone', mobile ? [[2.37, 0], [2.4, .2], [2.6, .2], [2.63, 0]] : [[2.37, .05], [2.385, .13], [2.42, .2], [2.49, .235], [2.55, .2], [2.565, .17], [2.62, .16], [2.63, 0]])

  // Pointed studs between the two bands.
  const punta = (a: P2, c: P2, e: P2, g: P2) => {
    const m: P2 = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2], q = [a, c, e, g]
    q.forEach((p, i) => { const o = q[(i + 1) % 4], w: P2 = [(p[0] + o[0]) / 2 - m[0], (p[1] + o[1]) / 2 - m[1]]; k.face('punte', verso(w[0], w[1], .12), P(...p, .035), P(...o, .035), P(...m, .175)) })
  }
  const file = mobile ? 9 : Math.round((5.27 - .78) / PASSO), alto = (5.27 - .78) / file
  for (const s of [-1, 1]) for (let i = 0; i < file; i++) { const y = .78 + alto * i, [r0, r1] = [2.1, 2.35]; punta([s * r0, y + .01], [s * r1, y + .01], [s * r1, y + alto - .01], [s * r0, y + alto - .01]) }
  const giri = mobile ? 13 : 26
  for (let i = 0; i < giri; i++) { const t0 = Math.PI * (i + .03) / giri, t1 = Math.PI * (i + .97) / giri, p = (r: number, t: number): P2 => [r * Math.cos(t), IMPOSTA + r * Math.sin(t)]; punta(p(2.1, t0), p(2.35, t0), p(2.35, t1), p(2.1, t1)) }

  // Impost breaking forward over the orders, plinths, steps.
  const via = (p: P2[]) => p.map(([x, d]): P2 => f.at(ASSE + x, d)), su = (p: P2[]) => p.map(([d, y]): P2 => [d, Q + y])
  modanatura(k, 'mould', via([[-2.7, 0], [-2.7, .22], [-1.72, .22], [-1.72, .1], [1.72, .1], [1.72, .22], [2.7, .22], [2.7, 0]]), su(mobile ? [[0, 5.26], [.12, 5.38], [.2, 5.5], [0, 5.53]] : [[0, 5.26], [.03, 5.27], [.03, 5.31], [.06, 5.32], [.1, 5.36], [.11, 5.4], [.17, 5.43], [.2, 5.47], [.2, 5.51], [0, 5.535]]))
  for (const s of [-1, 1]) {
    const giro: P2[] = [[LUCE - .1, 0], [LUCE - .1, .3], [1.78, .3], [1.78, .36], [2.82, .36], [2.82, 0]], q = s > 0 ? giro : giro.map(([x, d]): P2 => [-x, d]).reverse()
    modanatura(k, 'pietra', via(q), su([[.12, -.6], [.12, .42], [.1, .5], [.02, .56], [.03, .66], [-.04, .72], [-.1, .76]]))
    k.cap('pietra', via(s > 0 ? [...giro] : [...giro].map(([x, d]): P2 => [-x, d])), Q + .757)
  }
  for (const [w, y0, y1, d] of [[3.5, -.6, .3, 1], [2.7, .3, .64, .5]]) { blocco('gradini', 0, y0, w, y1 - y0, d, -.7); obstacles.push({ ring: f.footprint(ASSE, w, d, -.02), top: Q + y1, tread: true }) }

  // Iron gate with a wicket.
  const ferro = (x: number, y: number, w: number, h: number, d = -.3, s = .02) => fine.block('iron', ASSE + x, Q + y, w, h, d, d - s * 2)
  const m = 17
  for (let i = 0; i <= m; i++) ferro(-1.3 + 2.6 * i / m, .7, .024, 3.02)
  for (const [y, h] of [[.68, .05], [2.46, .05], [3.64, .06]]) ferro(0, y, 2.66, h, -.29)
  f.block('iron', ASSE, Q + 3.7, 2.7, .13, -.26, -.36); for (const x of [-1.32, 0, 1.32]) f.block('iron', ASSE + x, Q + .66, .07, 3.1, -.26, -.36)
  if (near) {
    for (const y of [1.35, 2.2, 2.75, 3.4]) for (let i = 0; i < m; i++) { const x = -1.3 + 2.6 * (i + .5) / m, r = 1.3 / m; barra(k.details, 'iron', [P(x - r, y, -.31), P(x - r * .6, y + (i % 2 ? .05 : -.05), -.31), P(x + r * .6, y + (i % 2 ? .05 : -.05), -.31), P(x + r, y, -.31)], .006, 3, 5) }
    for (const s of [-1, 1]) for (const [x, r] of [[.2, .16], [.55, .13], [.88, .13], [1.18, .1]]) barra(k.details, 'iron', Array.from({ length: 13 }, (_, i): P3 => { const t = Math.PI * (i / 12 * 2.6 - .5), q = r * (1 - i / 17); return P(s * (x + q * Math.cos(t)), 3.86 + r + q * Math.sin(t), -.31) }), .008, 4, 22)
    barra(k.details, 'iron', [P(0, 3.83, -.31), P(0, 4.2, -.31), P(0, 4.45, -.31)], t => .012 * (1 - t * .6), 4, 4)
  }
  const [c0, c1] = [ASSE - LUCE, ASSE + LUCE]
  obstacles.push({ ring: f.footprint((c0 + c1) / 2, c1 - c0, -.24, -.4), top: Q + 4.4 })
  for (const [x0, x1] of [[-W / 2, c0], [c1, W / 2]]) obstacles.push({ ring: f.footprint((x0 + x1) / 2, x1 - x0, .06, -.72), top: Q + CIMA })
}
