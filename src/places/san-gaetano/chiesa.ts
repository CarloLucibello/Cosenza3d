import type { Obstacle } from '../../geo.ts'
import { churchLocal } from '../../sagrato.ts'
import { facciata, type FacadeKit } from '../facciata.ts'
import type { P2, P3 } from '../kit.ts'
import { centinato, corona, ellisse, muro, rettangolo, tornito, type Face } from './muro.ts'

// Heights above the sea, from two photographs measured together and from the LiDAR. See docs/places/fronti-storici.md.
export const half = 5.76, colmo = 261.36, gronda = 258.84, soglia = 244.16
const ridge = 261.05, slope = .37, back = -22.3

/** Façade, nave, dome and bell gable. `f` is the frame of the façade, with its base at zero. */
export function chiesa(k: FacadeKit, f: Face, obstacles: Obstacle[], mobile: boolean) {
  const near = k.details, n = facciata(near, f.at(-half), f.at(half), 0), sides = mobile ? 20 : 36
  const p3 = (x: number, y: number, d: number): P3 => { const [u, v] = f.at(x, d); return [u, y, v] }
  const up: P3 = [0, 1, 0], right = (s: number): P3 => { const [a, b] = [f.at(0), f.at(s)]; return [b[0] - a[0], 0, b[1] - a[1]] }

  // Façade: the wall is pierced, so rose window, niche, bells and door sit in the thickness.
  const porta = centinato(-.1, soglia, 2.42, 4.76, 16), nicchia = centinato(-.085, 250.36, 1.9, 2.16, 14)
  muro(k, f, 'calce', [[-half, 242.4], [half, 242.4], [half, gronda], [0, colmo - .06], [-half, gronda]], [
    { profilo: porta, rientro: 0 },
    { profilo: nicchia, rientro: .32, spalla: 'cornici', fondo: 'mosaico' },
    { profilo: ellisse(-.04, 255.85, 1.3, 1.3, sides), rientro: .34, spalla: 'cornici', fondo: 'vetro' },
    ...[-.56, .49].map(x => ({ profilo: centinato(x, 258.94, .52, 1.3, 8), rientro: .55, spalla: 'cornici', fondo: 'ombra' })),
  ])
  k.face('calce', [-f.out[0], 0, -f.out[1]], p3(-half, gronda, -.36), p3(half, gronda, -.36), p3(0, colmo - .06, -.36))
  for (const s of [-1, 1]) {
    const w = s > 0 ? .5 : .27
    f.panel('cornici', s * (half - w / 2), 254.5, w, 4.1, .03)
    f.panel('cornici', s * (half - (w + .16) / 2), 245.1, w + .16, 8.76, .03)
    // Raking cornice, capped with lead.
    f.relief('modanatura', [[0, colmo - .22], [s * half, gronda - .12], [s * half, gronda + .02], [0, colmo - .05]], .2, -.38)
    f.relief('modanatura', [[0, colmo - .08], [s * (half + .06), gronda], [s * (half + .06), gronda + .1], [0, colmo]], .27, -.4)
  }
  f.panel('cornici', 0, 254.1, 2 * half, .4, .025)
  for (const [y, h, d] of [[253.84, .13, .1], [253.96, .12, .18], [258.58, .13, .08], [258.71, .13, .15]]) f.block('modanatura', 0, y, 2 * half, h, d)
  f.block('piombo', 0, 254.08, 2 * half, .025, .2)
  f.block('modanatura', -.2, 258.62, 2.4, .24, .24)
  corona(k, f, 'cornici', -.04, 255.85, 1.3, 1.73, .1, 0, sides)
  corona(near, f, 'cornici', -.04, 255.85, 1.56, 1.73, .15, .1, sides)
  // Bars of the rose window.
  n.panel('ferroChiaro', -.04, 255.84, 2.58, .05, -.32)
  for (const x of [-.62, .54]) n.panel('ferroChiaro', x, 254.68, .035, 2.34, -.32)
  corona(k, f, 'cornici', -.085, 251.57, .95, 1.12, .05, 0, 12, 0, 180)
  for (const s of [-1, 1]) f.panel('cornici', -.085 + s * 1.035, 250.36, .17, 1.21, .05)
  for (const x of [-.56, .49]) {
    corona(near, f, 'cornici', x, 259.98, .26, .46, .07, 0, 8, 0, 180)
    for (const s of [-1, 1]) {
      n.block('cornici', x + s * .36, 258.86, .2, 1.12, .07)
      n.block('cornici', x + s * .36, 259.9, .25, .1, .1)
    }
    tornito(near, 'bronzo', f.at(x, -.24), 259.12, [[.21, 0], [.17, .1], [.13, .32], [0, .42]], 8)
    n.block('ferro', x, 259.52, .52, .06, -.2, -.28)
  }
  // Cross on its plinth.
  f.block('modanatura', -.1, colmo - .08, .42, .16, .16, -.3)
  f.block('ferroChiaro', -.1, colmo + .06, .07, 1.25, -.03, -.09)
  f.block('ferroChiaro', -.1, colmo + .84, .86, .07, -.03, -.09)
  for (const s of [-1, 1]) f.panel('zoccolo', s * 4.12 - .1, 242.6, 3.3, 2.5, .03)
  n.block('calce', -half + .16, 244.2, .1, 9.6, .13, .03)

  // Portal: a stone order around the pierced arch. The reliefs carry the same photograph as the plane behind them.
  const fuori: P2[] = [[-2.44, 243.98], [2.02, 243.98], [2.02, 249.76], [-2.44, 249.76]]
  muro(k, f, 'portale', fuori, [{ profilo: porta, rientro: .52, spalla: 'pietra', fondo: 'porta' }], .17)
  for (const [x, s] of [[-2.44, -1], [2.02, 1]]) k.face('pietra', right(s), p3(x, 243.9, 0), p3(x, 243.9, .17), p3(x, 249.76, .17), p3(x, 249.76, 0))
  f.block('portale', -.21, 249.3, 4.4, .46, .25, .1)
  for (const x of [-2, 1.58]) f.block('portale', x, 244.02, .5, 5.28, .23, .1)
  corona(k, f, 'portale', -.1, 247.66, 1.21, 1.44, .21, .1, mobile ? 12 : 20, 0, 180)
  for (const [x, w] of [[-1.44, .46], [1.24, .46]]) {
    f.block('portale', x, 247.47, w, .19, .3, .1)
    n.block('portale', x + (x < 0 ? -.05 : .05), 244.2, .3, 3.27, .2, .1)
  }
  for (const x of [-2.35, 1.93]) {
    tornito(near, 'portale', f.at(x, .2), 244.5, [[.1, 0], [.085, .1], [.085, 4.2], [.12, 4.4]], 8)
    n.block('portale', x, 247.45, .22, .24, .34, .1)
    n.block('portale', x, 248.72, .24, .26, .34, .1)
    n.block('portale', x, 244.02, .24, .5, .32, .1)
  }
  f.block('cornice', -.08, 249.76, 4.3, .26, .3)
  f.block('cornice', -.08, 250, 4.42, .2, .42)
  f.block('cornice', -.08, 250.18, 4.56, .15, .5)
  f.block('piombo', -.08, 250.33, 4.62, .03, .54)
  for (let i = 0; i < 11; i++) n.block('cornice', -2.11 + i * .407, 249.82, .19, .19, .42, .3)
  f.block('granito', -.28, 243.7, 4.7, soglia - 243.7, .48)

  // Nave: a gable roof along the normal of the façade. Its left wall follows the house that leans on it.
  const la: P2 = f.at(-half), lb: P2 = f.at(-6.9, back), ra: P2 = f.at(half), rb: P2 = f.at(half, back)
  const fianco = facciata(k, ra, rb, 0), vicino = facciata(near, ra, rb, 0), s = (v: number) => v + back / 2
  const eave = (x: number) => ridge - slope * Math.abs(x)
  const nicchie: [number, number, number][] = [[5.3, 2.2, 257.85], [12.3, 2.2, 257.6], [17.35, 1.3, 257.3]]
  muro(k, fianco, 'rustico', [[back / 2, 249], [-back / 2, 249], [-back / 2, eave(half)], [back / 2, eave(half)]],
    nicchie.map(([v, w, top]) => ({ profilo: centinato(s(v), 253.6, w, top - 253.6, 12, w * .42), rientro: .5 })))
  for (const [v, w] of [[4.95, 1.15], [11.75, 1.3]]) {
    fianco.panel('legno', s(v), 254, w, 2.75, -.44)
    fianco.panel('vetro', s(v), 254, w - .22, 2.62, -.42)
    vicino.panel('legno', s(v), 254, .07, 2.62, -.4)
  }
  for (const v of [4.1, 10.3, 16.4]) vicino.block('rame', s(v), 253.8, .1, 4.95, .14, .03)
  for (const [v, y] of [[2.9, 255.9], [8.6, 256.2], [9.3, 255.2], [14.6, 256.4], [15.3, 255.4]]) vicino.panel('ombra', s(v), y, .16, .16, .01)
  k.wall('rustico', la, lb, 249, (x, z) => eave(churchLocal(x, z)[0]), 1)
  k.face('rustico', [-f.out[0], 0, -f.out[1]], [rb[0], 249, rb[1]], [lb[0], 249, lb[1]], p3(-6.9, eave(6.9), back), p3(0, ridge, back), p3(half, eave(half), back))
  const over = .45
  for (const [x0, x1] of [[half + over, half + over], [-half - .25, -6.9 - .25]]) {
    const strip = (m: string, normal: P3, drop: number) => k.face(m, normal, p3(0, ridge - drop, -.36), p3(0, ridge - drop, back - .2), p3(x1, eave(x1) - drop, back - .2), p3(x0, eave(x0) - drop, -.36))
    strip('tegole', up, 0)
    strip('trave', [0, -1, 0], .13)
    k.face('tegole', right(x0), p3(x0, eave(x0), -.36), p3(x1, eave(x1), back - .2), p3(x1, eave(x1) - .13, back - .2), p3(x0, eave(x0) - .13, -.36))
  }
  for (let v = .8; v < 22; v += 1.05) vicino.block('trave', s(v), eave(half) - .2, .12, .13, .4)

  // Lead dome over the chapel, on an octagonal drum.
  const cupola = f.at(8.05, -20.28), giro = Math.PI / 8
  tornito(k, 'pietra', cupola, 0, [[2.55, 250], [2.55, 254.5], [2.72, 254.62], [2.72, 254.75], [2.92, 254.95], [2.92, 255.1], [2.75, 255.12]], 8, giro)
  tornito(k, 'cupola', cupola, 255.1, [[2.75, 0], [2.68, .55], [2.4, 1.25], [1.85, 1.95], [1.05, 2.45], [0, 2.7]], 8, giro)

  // Bell gable on the wall of the convent: two arches under a small pediment.
  const w0 = f.at(11.75, -20.45), w1 = f.at(11.75, -22.95), vela = facciata(k, w0, w1, 0)
  const archi = [-.52, .52].map(x => centinato(x, 255.5, .62, 1.95, 8)), profilo: P2[] = [[-1.25, 250.6], [1.25, 250.6], [1.25, 258.35], [0, 259.2], [-1.25, 258.35]]
  muro(k, vela, 'pietra', profilo, archi.map(a => ({ profilo: a, rientro: .62 })))
  const dietro = facciata(k, vela.at(1.25, -.62), vela.at(-1.25, -.62), 0)
  muro(k, dietro, 'pietra', profilo, archi.map(a => ({ profilo: a.map(([x, y]): P2 => [-x, y]), rientro: 0 })))
  for (const s of [-1, 1]) k.wall('pietra', vela.at(s * 1.25), vela.at(s * 1.25, -.62), 250.6, 258.35, s)
  for (const [y, h, d] of [[254.75, .22, .16], [258.2, .16, .12]]) vela.block('pietra', 0, y, 2.5 + 2 * d, h, d, -.62 - d)
  for (const s of [-1, 1]) k.face('tegole', up, ...([[0, 259.28, .12], [s * 1.42, 258.36, .12], [s * 1.42, 258.36, -.74], [0, 259.28, -.74]] as P3[]).map(([x, y, d]): P3 => { const [u, v] = vela.at(x, d); return [u, y, v] }))
  for (const x of [-.52, .52]) tornito(near, 'bronzo', vela.at(x, -.3), 256.35, [[.24, 0], [.19, .12], [.14, .38], [0, .5]], 8)

  const nave = (l: number, r: number) => [f.at(l), f.at(r), f.at(r, back), f.at(l * 1.2, back)]
  for (const x of [half, 3.4, 1.4]) obstacles.push({ ring: nave(-x, x), top: eave(x) + .3 })
  for (const x of [half, 3.6, 1.5]) obstacles.push({ ring: f.footprint(0, 2 * x, .2, -.4), top: colmo - (x - 1.5) * .437 })
  obstacles.push({ ring: f.footprint(-.1, .86, 0, -.12), top: colmo + 1.31 }, { ring: vela.footprint(0, 2.8, .16, -.78), top: 259.3 },
    { ring: Array.from({ length: 8 }, (_, i): P2 => [cupola[0] + 2.8 * Math.cos(giro + i * Math.PI / 4), cupola[1] + 2.8 * Math.sin(giro + i * Math.PI / 4)]), top: 257.4 })
}
