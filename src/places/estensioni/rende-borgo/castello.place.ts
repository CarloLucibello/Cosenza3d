import type { Obstacle } from '../../../geo.ts'
import type { Place } from '../../../places.ts'
import { facciata } from '../../facciata.ts'
import { frame, Kit, paint, type P2 } from '../../kit.ts'
import { arco, type Face } from '../../profili.ts'
import { battente, castello as c, finestra, materiali, tufo } from './borgo.ts'

function archetti(f: Face, quota: number, n: number, altezza: number, sbalzo: number, mobile: boolean) {
  const passo = f.width / n, r = passo * .37
  f.block('calce', 0, quota + r, f.width, altezza - r, sbalzo)
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * passo
    const curva = arco(x, quota, r, mobile ? 5 : 7)
    for (let j = 1; j < curva.length; j++) {
      const l = curva[j - 1], u = curva[j]
      f.relief('calce', [l,u,[u[0],quota + r],[l[0],quota + r]], sbalzo, 0)
    }
    for (const s of [-1, 1])
      f.block('calce', x + s * (passo / 2 + r) / 2, quota, passo / 2 - r, r, sbalzo)
    if (!mobile) {
      f.block('pietra', x - passo / 2, quota - .14, passo * .27, .14, sbalzo)
      f.block('ombra', x - passo / 2, quota - .32, passo * .18, .18, sbalzo * .75)
    }
  }
}

function torre(k: Kit, ostacoli: Obstacle[], mobile: boolean) {
  for (const [w, y, top, passo] of [[5.1, 509.9, 514.9, 11], [2.28, 514.9, 517.4, 5]]) {
    const ring = c.rect(-w / 2, w / 2, -3.55, -.76)
    k.prism('calce', ring, y, top)
    k.band('costa', ring, top - .095, top + .045, .315)
    ostacoli.push({ ring, top: top + .045 })
    for (let i = 0; i < 4; i++) {
      const f = facciata(k, ring[(i + 1) % 4], ring[i], 0)
      archetti(f, top - .63, i % 2 ? 6 : passo, .53, .24, mobile)
      if (y > 510) continue
      for (const x of i % 2 ? [0] : [-1.22, 0, 1.22]) {
        f.panel('ombra', x, 511.02, .87, 2.12, .04, .43)
        f.panel('fondo', x, 511.06, .74, 1.96, .06, .37)
        f.arch('pietra', x, 512.65, .38, .08, .14, .04, 8)
        f.block('bronzo', x, 511.63, .42, .61, .095, .06)
        f.relief('bronzo', [[x - .21, 511.92],[x + .21, 511.92],[x + .33, 511.5],[x - .33, 511.5]], .11)
        f.oval('ferro', x, 511.52, .33, .09, .125, 10)
      }
    }
  }
  const f = facciata(k, c.p2(-1, -.76), c.p2(1, -.76), 0)
  f.block('pietra', 0, 513.98, 2.26, 1.78, .35)
  f.oval('ferro', 0, 514.81, .76, .76, .37, 32)
  f.oval('quadrante', 0, 514.81, .69, .69, .39, 32)
  const lancetta = (a: number, r: number, s: number, w: number, d: number) => {
    const p = (t: number, l: number): P2 => [t * Math.sin(a) + l * Math.cos(a), 514.81 + t * Math.cos(a) - l * Math.sin(a)]
    f.relief('ferro', [p(r, -w),p(s, -w),p(s, w),p(r, w)], d)
  }
  for (let i = 0; i < 12; i++) lancetta(i * Math.PI / 6, .52, .64, .034, .409)
  lancetta(-1.39, -.13, .39, .037, .426)
  lancetta(-1.76, 0, .54, .024, .427)
  f.oval('ferro', 0, 514.81, .07, .07, .44, 8)
}

function ingresso(k: Kit, mobile: boolean) {
  const f = facciata(k, c.p2(-7.8, 0), c.p2(7.8, 0), 0)
  archetti(f, 508.65, 15, 1.64, .39, mobile)
  f.block('marmo', 0, 510.27, 15.6, .12, .45)
  for (const x of [-5.45, 0, 5.45]) {
    finestra(f, x, 504.6, 1.19, 1.98, mobile, x < 0)
    if (x) finestra(f, x, 499.1, .95, 1.82, mobile)
    if (!mobile) for (const s of [-1, 1])
      f.relief('colatura', [[x + s * .42,504.44],[x + s * .72,504.44],[x + s * .69,503.47],[x + s * .52,503.84]], .024)
  }
  f.panel('fondo', 0, 497.2, 1.98, 4.04, .07, .99)
  f.arch('pietra', 0, 500.25, 1, .48, .29, 0, 15, .017)
  f.arch('marmo', 0, 500.25, 1.48, .105, .37, 0)
  for (const s of [-1, 1]) {
    f.block('pietra', 1.25 * s, 497.2, .5, 3.08, .31)
    f.block('marmo', 1.25 * s, 497.22, .61, .54, .39)
    f.block('marmo', 1.25 * s, 500.12, .65, .18, .39)
    for (const y of [497.34, 498.56, 499.78]) battente(f, .46 * s, y, .83, 1.1, .076, mobile)
  }
  f.panel('marmo', -3.12, 499.78, 1.43, .73, .08)
  f.block('pietra', 0, 502.36, .86, 1.42, .18)
  f.block('marmo', 0, 503.72, 1.08, .16, .27)
  f.relief('ombra', [[-.27,503.42],[.27,503.42],[.24,502.94],[0,502.72],[-.24,502.94]], .21, .18)
  for (const x of [-.14, 0, .14]) f.panel('pietra', x, 503.03, .088, x ? .22 : .32, .227)
}

// Le logge hanno il vano aperto, con il muro e la porta sul fondo, tre metri indietro.
function loggia(k: Kit, ostacoli: Obstacle[], a: number, b: number, z: number, x: number, mobile: boolean) {
  const ring = c.rect(a, b, 3, z), centro = (a + b) / 2, w = b - a, r = 1.82
  const f = facciata(k, c.p2(a, z), c.p2(b, z), 0)
  k.prism('calce', ring, 486, 499.34, 'costa')
  k.prism('calce', ring, 503.35, 504.23, 'costa')
  k.cap('ombra', ring, 503.35, [], true)
  k.band('ombra', ring, 503.28, 503.46, .22)
  k.band('pietra', ring, 504.18, 504.34, .25)
  for (const [l, u] of [[a, x - r], [x + r, b]]) k.prism('calce', c.rect(l, u, 3, z), 499.34, 503.35)
  const curva = arco(x - centro, 500.99, r, mobile ? 8 : 16)
  for (let i = 1; i < curva.length; i++) {
    const l = curva[i - 1], u = curva[i]
    f.relief('calce', [l,u,[u[0],503.35],[l[0],503.35]], 0, 3 - z)
  }
  f.block('pietra', x - centro, 499.26, 2 * r + .22, .14, .19)
  f.panel('ombra', x - centro, 498.98, 2 * r + .13, .26, .032)
  const fondo = facciata(k, c.p2(a, 3), c.p2(b, 3), 0)
  fondo.panel('legno', x - centro, 499.35, 1.14, 2.28, .03)
  fondo.panel('fondo', x - centro, 499.44, .96, 2.1, .05)
  finestra(fondo, x - centro, 504.42, 1.36, 3.08, mobile, true)
  ostacoli.push({ ring, top: 504.34 })
}

export default {
  name: 'Castello Normanno di Rende',
  replace: ['e674836f5beb467f-1'],
  build(_ground, _buildings, mobile) {
    const k = new Kit(), obstacles: Obstacle[] = []
    const lungo = frame(...c.p2(0, 0), 148.62)
    const corpo = (a: number, b: number, d: number, e: number, trasversale = false, gronda = 510.3, colmo = 512.1) => {
      const ring = c.rect(a, b, d, e)
      k.walls('calce', ring, 484, gronda)
      k.band('pietra', ring, gronda - .21, gronda, .11)
      const hip = .36 * Math.min(e - d, b - a)
      k.roof('coppi', 'calce', trasversale ? c : lungo, trasversale ? [a, b, d, e] : [d, e, -b, -a], gronda, colmo,
        { hip0: hip, hip1: hip, over: .13 })
      obstacles.push({ ring, top: colmo })
    }
    // Le falde lunghe poggiano su due ali più strette delle torri. Ai lati rimangono terrazzi circa 6 m più bassi.
    corpo(-15.98, 16.09, -35.55, -27.37, true, 510.16, 512.16)
    corpo(-12.72, -4.13, -27.37, -5.38)
    corpo(3.76, 13.15, -27.37, -5.38)
    corpo(-4.13, 3.76, -27.37, -19.05, true, 510.25, 511.68)
    corpo(-4.13, 3.76, -10.52, -5.38, true, 509.31, 511.03)
    corpo(-7.8, 7.8, -5.38, 0, true, 510.3, 511.81)
    corpo(-16.3, -7.8, -5.38, 3)
    corpo(7.8, 16.28, -5.38, 3)
    const corte = c.rect(-4.13, 3.76, -19.05, -10.52)
    k.prism('calce', corte, 490, 498.25, 'costa')
    obstacles.push({ ring: corte, top: 498.25, tread: true })
    const terrazzo = (ring: P2[], top: number) => {
      k.prism('calce', ring, 484, top, 'costa')
      k.band('ombra', ring, top - .24, top + .02, .13)
      obstacles.push({ ring, top: top + .02 })
    }
    terrazzo([c.p2(-25.86,-29),c.p2(-15.98,-29),c.p2(-15.98,-27.37),c.p2(-12.72,-27.37),
      c.p2(-12.72,-5.38),c.p2(-16.3,-5.38),c.p2(-16.3,-2.36),c.p2(-25.86,-2.36)], 503.73)
    terrazzo(c.rect(13.15,15.9,-27.37,-5.38), 503.86)
    terrazzo(c.rect(16.28,17.95,-5.38,3), 504.19)
    terrazzo([c.p2(7.8,-38.24),c.p2(17.55,-38.24),c.p2(17.55,-27.37),
      c.p2(16.09,-27.37),c.p2(16.09,-35.55),c.p2(7.8,-35.55)], 503.53)
    corpo(-20.2, -16.3, -5.5, 1.44, false, 506.45, 507.31)
    loggia(k, obstacles, -16.3, -7.8, 6.63, -11.65, mobile)
    loggia(k, obstacles, 7.8, 17.95, 6, 11.6, mobile)
    ingresso(k, mobile)
    torre(k, obstacles, mobile)
    const finestre = (a: P2, b: P2, n: number, y: number) => {
      const f = facciata(k, a, b, 0)
      for (let i = 0; i < n; i++) finestra(f, (i - (n - 1) * .5) * f.width / n, y, .99, 1.9, mobile)
    }
    for (const y of [499.1, 504.6]) {
      const dx = y < 504 ? 17.95 : 16.28, lato = y < 504 ? 15.9 : 13.15
      finestre(c.p2(-15.98, -35.55), c.p2(-15.98, -29), 1, y)
      finestre(c.p2(dx, 3), c.p2(dx, -5.38), 2, y)
      finestre(c.p2(lato, -5.38), c.p2(lato, -27.37), 4, y)
      finestre(c.p2(y < 504 ? 17.55 : 16.09, -27.37), c.p2(y < 504 ? 17.55 : 16.09, -35.55), 2, y)
      finestre(c.p2(7.8, -35.55), c.p2(-15.98, -35.55), 5, y)
      finestre(c.p2(16.09, -35.55), c.p2(7.8, -35.55), 2, y)
      finestre(c.p2(-4.13, -19.05), c.p2(3.76, -19.05), 2, y)
    }
    finestre(c.p2(-12.72, -27.37), c.p2(-12.72, -5.38), 5, 504.6)
    finestre(c.p2(-25.86, -29), c.p2(-25.86, -2.36), 6, 498.34)
    return { object: k.build({ ...materiali(), calce: paint(0xc0b5ac), noce: paint(0x382a23,'smooth'), quadrante: paint(0xeff4fe, 'smooth'),
      colatura: tufo(0xada08e), bronzo: paint(0x7d6851, 'smooth') }), obstacles }
  },
} satisfies Place
