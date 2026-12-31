import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import { facciata } from '../facciata.ts'
import type { Kit, P2, P3 } from '../kit.ts'
import { Foto } from '../portali.ts'
import { arco, barra, cornice, ionico, liscio, modanatura, scosta, type Face } from '../profili.ts'
import { centinato, muro, rettangolo } from '../san-gaetano/muro.ts'

// Absolute heights read on four photographs measured together, eaves and ridges on the LiDAR. See docs/places/san-francesco-paola.md.
const FZ = -316.2, X0 = 85.4, X1 = 99.4, CX = 92.4
const TX0 = 80.2, TZ0 = -322.5, tx = (TX0 + X0) / 2, tz = (TZ0 + FZ) / 2
const CORDA = 252.1, CIMASA = 259.85, LOGGIA = 261.05, CELLA = 262.2, CAPO = 267.2, PARAPETTO = 268.9

/** Left to right seen from outside, starting from the south face. */
const quadro = (d: number): P2[] => [[TX0 + d, FZ - d], [X0 - d, FZ - d], [X0 - d, TZ0 + d], [TX0 + d, TZ0 + d]]

/** A square path that comes forward by `s` at the corners and in the middle of each side. */
function risalti(ring: P2[], angolo: number, mezzo: number, s: number): P2[] {
  return ring.flatMap((a, i) => {
    const b = ring[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: P2 = [-t[1], t[0]].map(v => -v) as P2
    const p = (q: number, d: number): P2 => [a[0] + t[0] * q - n[0] * d, a[1] + t[1] * q - n[1] * d]
    return [p(-s, s), p(angolo, s), p(angolo, 0), p(l / 2 - mezzo, 0), p(l / 2 - mezzo, s), p(l / 2 + mezzo, s), p(l / 2 + mezzo, 0), p(l - angolo, 0), p(l - angolo, s)]
  })
}

function campanile(k: Kit, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const near = !mobile, base = (x: number, z: number) => ground(x, z) - 1.3, n = mobile ? 8 : 16
  const facce = (d: number) => { const q = quadro(d); return [0, 1, 2, 3].map(i => facciata(k, q[i], q[(i + 1) % 4], 0)) }
  const giu = facce(0), su = facce(.3), corpo = quadro(0), alto = quadro(.3)
  modanatura(k, 'pietraScura', quadro(0), [[.3, 242.5], [.3, 244.85], [.22, 244.95], [.2, 245.2], [.08, 245.3], [0, 245.35]], true)
  // South and west faces are pierced; the others lean on the church.
  const vani = [
    [{ profilo: centinato(.05, 248.95, 1.1, 1.85, n), rientro: .55, spalla: 'pietraTorre', fondo: 'pietraTorre' }, { profilo: finestrone(.02, 254.55, 1.36, 2.5, n), rientro: .7, spalla: 'pietraTorre', fondo: 'buio' }],
    [],
    [{ profilo: finestrone(0, 254.7, 1.36, 2.5, n), rientro: .7, spalla: 'pietraTorre', fondo: 'buio' }],
    [{ profilo: centinato(-.1, 249, 1, 1.8, n), rientro: .4, spalla: 'pietraTorre', fondo: 'vetro' }, { profilo: finestrone(0, 254.7, 1.36, 2.5, n), rientro: .7, spalla: 'pietraTorre', fondo: 'buio' }],
  ]
  for (const [i, f] of giu.entries()) {
    const w = f.width
    muro(k, f, 'intonacoGrigio', rettangolo(0, 242, w, LOGGIA - 242), vani[i])
    if (i === 1) continue
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - .42)
      // Quoins of yellow stone with a small leafy capital.
      f.block('pietraTorre', x, 245.3, .84, CORDA - .1 - 245.3, .07); f.block('pietraTorre', x, CORDA + .5, .84, CIMASA - CORDA - .5, .07)
      for (const y of [CORDA - .62, CIMASA - .72]) capitelletto(k, f, x, y, near)
    }
    const c = vani[i].at(-1)!.profilo, x = c.reduce((q, p) => q + p[0], 0) / c.length, y0 = i ? 254.7 : 254.55
    // Frame with a bowed hood and a sill on two brackets.
    cornice(k, f, 'pietraTorre', [[x - .68, y0], [x - .68, y0 + 2.28], ...arcoRibassato(x, y0 + 2.28, .68, .22, n), [x + .68, y0]], near ? [[0, 0], [0, .1], [.2, .1], [.24, .14], [.32, .14], [.34, 0]] : [[0, 0], [0, .12], [.33, .12], [.34, 0]])
    cornice(k, f, 'pietraScura', [[x - 1.2, y0 + 2.42], ...arcoRibassato(x, y0 + 2.46, .98, .3, n), [x + 1.2, y0 + 2.42]], [[.05, 0], [.08, .16], [.16, .3], [.22, .3], [.26, .02]])
    f.block('pietraTorre', x, y0 - .16, 2, .16, .26)
    if (near) for (const s of [-1, 1]) f.block('pietraTorre', x + s * .72, y0 - .42, .2, .26, .16)
    ringhiera(f, x, y0, 1.34, .85, .02, near ? 11 : 5)
    if (i === 0) {
      f.panel('marmo', .1, 247.15, 1.35, 1.25, .04)
      if (near) {
        cornice(k, f, 'pietraTorre', [[-.58, 247.15], [-.58, 248.4], [.78, 248.4], [.78, 247.15]], [[0, 0], [0, .07], [.09, .07], [.1, 0]], true)
        for (let r = 0; r < 9; r++) f.panel('scritta', .1, 248.2 - r * .1, [.9, 1.05, 1, 1.08, .8, 1.04, .96, 1.06, .5][r], .025, .045)
        statuetta(k, f.at(.05, -.28), 248.98)
      }
    }
    if (i === 3) { f.panel('infisso', -.1, 249, .07, 1.75, -.38); f.panel('infisso', -.1, 249.9, 1, .07, -.38) }
  }
  modanatura(k, 'pietraScura', corpo, near ? [[0, CORDA], [.06, CORDA + .02], [.1, CORDA + .16], [.26, CORDA + .28], [.3, CORDA + .38], [.3, CORDA + .44], [0, CORDA + .52]] : [[0, CORDA], [.3, CORDA + .34], [.3, CORDA + .44], [0, CORDA + .52]], true)
  modanatura(k, 'pietraTorre', corpo, [[0, CIMASA], [.1, CIMASA + .02], [.12, CIMASA + .3], [0, CIMASA + .34]], true)
  modanatura(k, 'pietraScura', corpo, near ? [[0, CIMASA + .34], [.12, CIMASA + .4], [.2, CIMASA + .58], [.42, CIMASA + .72], [.5, CIMASA + .86], [.5, CIMASA + .98], [-.3, LOGGIA + .06]] : [[0, CIMASA + .34], [.2, CIMASA + .55], [.5, CIMASA + .86], [.5, CIMASA + .98], [-.3, LOGGIA + .06]], true)

  // Belfry: open on four sides, columns at the corners, scrolls beside each arch.
  modanatura(k, 'pietraGrigia', risalti(alto, .75, .01, .1), [[0, LOGGIA], [0, CELLA - .16], [.08, CELLA - .12], [.12, CELLA - .02], [.12, CELLA + .02], [-.1, CELLA + .05]], true)
  const luce = 1.5, alta = 3.75, spalla = .75
  for (const [i, f] of su.entries()) {
    const foro = centinato(0, CELLA, luce, alta, n), w = f.width, dietro = facciata(k, f.at(w / 2, -spalla), f.at(-w / 2, -spalla), 0)
    muro(k, f, 'intonacoGrigio', rettangolo(0, LOGGIA, w, CAPO + .05 - LOGGIA), [{ profilo: foro, rientro: spalla, spalla: 'pietraTorre' }])
    muro(k, dietro, 'intonacoGrigio', rettangolo(0, LOGGIA + .9, w - 2 * spalla, CAPO - LOGGIA - .9), [{ profilo: foro, rientro: 0 }])
    cornice(k, f, 'pietraTorre', [[-luce / 2, CELLA], ...arco(0, CELLA + alta - luce / 2, luce / 2, n), [luce / 2, CELLA]], near ? [[0, 0], [0, .1], [.14, .1], [.18, .15], [.3, .15], [.33, 0]] : [[0, 0], [0, .13], [.31, .13], [.33, 0]])
    ringhiera(f, 0, CELLA, luce, .9, -.1, near ? 12 : 5)
    for (const s of [-1, 1]) {
      f.block('pietraGrigia', s * (w / 2 - .42), CELLA, .62, CAPO - CELLA, .1)
      if (!near) continue
      const via: P2[] = [[1.12, 262.55], [1.3, 262.7], [1.34, 262.95], [1.2, 263.05], [1.14, 263.4], [1.24, 264], [1.32, 264.7], [1.2, 265.2], [1.3, 265.5], [1.44, 265.42], [1.4, 265.22]].map(([x, y]) => [s * x, y])
      cornice(k, f, 'pietraTorre', s < 0 ? via : [...via].reverse(), [[-.08, 0], [-.05, .13], [.05, .13], [.08, 0]])
      cornice(k, f, 'pietraTorre', (s < 0 ? [[.95, 265.85], [.62, 266.35], [.25, 266.5], [.12, 266.72]] : [[.12, 266.72], [.25, 266.5], [.62, 266.35], [.95, 265.85]]).map(([x, y]) => [s * x, y]) as P2[], [[-.09, 0], [-.05, .16], [.05, .16], [.09, 0]])
    }
    if (near) { f.oval('pietraTorre', 0, 266.55, .22, .3, .2, 12); f.oval('pietraScura', 0, 266.55, .1, .16, .22, 8) }
    if (i % 2 === 0 && near) {
      // Bell on its beam behind the south and north openings.
      const c = f.at(0, -1.15)
      liscio(k, 'bronzo', c, 263.05, [[.4, 0], [.38, .08], [.3, .3], [.25, .62], [.2, .78], [.06, .84], [.06, .95]], 14)
      f.block('legno', 0, 264, 1.7, .16, -1.07, -1.23)
    }
  }
  for (const [i, [x, z]] of quadro(.42).entries()) {
    const c: P2 = [x + (i === 0 || i === 3 ? -.12 : .12), z + (i < 2 ? .12 : -.12)]
    liscio(k, 'pietraTorre', c, CELLA, near ? [[.33, 0], [.33, .1], [.27, .16], [.31, .24], [.25, .32], [.255, 1.6], [.215, 4.1], [.25, 4.15], [.23, 4.22]] : [[.3, 0], [.25, .3], [.22, 4.2]], mobile ? 6 : 14)
    if (near) for (let j = 0; j < 8; j++) for (const [y, r, h] of [[4.2, .27, .3], [4.42, .3, .34]]) {
      const a = j * Math.PI / 4 + (y > 4.3 ? Math.PI / 8 : 0), t = .13, p = (q: number, d: number, e: number): P3 => [c[0] + d * Math.cos(a) - e * Math.sin(a), CELLA + y + q, c[1] + d * Math.sin(a) + e * Math.cos(a)]
      k.face('pietraTorre', [Math.cos(a), .2, Math.sin(a)], p(0, r - .03, -t), p(0, r - .03, t), p(h * .75, r + .02, t * .8), p(h * .75, r + .02, -t * .8))
      k.face('pietraTorre', [Math.cos(a), .6, Math.sin(a)], p(h * .75, r + .02, -t * .8), p(h * .75, r + .02, t * .8), p(h * .8, r + .12, 0))
    }
    liscio(k, 'pietraTorre', c, CELLA + 4.2, [[.22, 0], [.26, .45], [.36, .72], [.4, .78], [.4, .86], [0, .86]], mobile ? 6 : 10)
  }
  const capo = near ? risalti(alto, .82, .36, .2) : alto
  modanatura(k, 'pietraGrigia', capo, near ? [[0, CAPO], [.04, CAPO], [.04, CAPO + .2], [.08, CAPO + .24], [.08, CAPO + .5], [.18, CAPO + .6], [.24, CAPO + .74], [.36, CAPO + .82], [.38, CAPO + .94], [-.2, CAPO + 1]] : [[0, CAPO], [.2, CAPO + .02], [.25, CAPO + .5], [.5, CAPO + .84], [.5, CAPO + .94], [-.2, CAPO + 1]], true)
  modanatura(k, 'pietraGrigia', capo, [[-.05, CAPO + .95], [-.05, PARAPETTO - .14], [.05, PARAPETTO - .08], [.05, PARAPETTO], [-.6, PARAPETTO + .02]], true)
  k.cap('pietraScura', scosta(alto, .1, true), PARAPETTO)
  obstacles.push({ ring: scosta(corpo, .55, true), top: PARAPETTO + .3 })

  // Railing with small iron figures at the corners.
  const rail = scosta(alto, .16, true), Y = PARAPETTO
  rail.forEach((a, i) => {
    const f = facciata(k, a, rail[(i + 1) % 4], 0)
    ringhiera(f, 0, Y, f.width, 1, 0, near ? 26 : 9)
    liscio(k, 'ferro', a, Y, near ? [[.16, 0], [.16, .3], [.08, .36], [.13, .5], [.17, .7], [.1, .9], [.06, .98], [.11, 1.08], [.1, 1.2], [0, 1.26]] : [[.15, 0], [.13, .7], [.06, .98], [.1, 1.1], [0, 1.26]], mobile ? 5 : 10)
  })
  // Pavilion dome: four curved sides meeting in ribs, on the squarish plan of the tower.
  const RX = 2.15, RZ = 2.6, lati = mobile ? 16 : 40, giri = mobile ? 5 : 11, alto1 = 2.55
  const punto = (t: number, h: number): P3 => {
    const v = h / giri, r = Math.cos(v * Math.PI / 2 * .93) ** .8, c = Math.cos(t), s = Math.sin(t), q = r / (Math.abs(c) ** 3.4 + Math.abs(s) ** 3.4) ** (1 / 3.4)
    return [tx + RX * q * c, Y + alto1 * Math.sin(v * Math.PI / 2 * .93) / Math.sin(Math.PI / 2 * .93), tz + RZ * q * s]
  }
  for (let j = 0; j < giri; j++) for (let i = 0; i < lati; i++) {
    const a = 2 * Math.PI * i / lati, b = 2 * Math.PI * (i + 1) / lati, m = (a + b) / 2
    k.face('cupola', [Math.cos(m), .4, Math.sin(m)], punto(a, j), punto(b, j), punto(b, j + 1), punto(a, j + 1))
  }
  for (let i = 0; i < 4; i++) barra(k, 'pietraScura', Array.from({ length: giri + 1 }, (_, j) => punto(Math.PI / 4 + i * Math.PI / 2, j)), .085, near ? 6 : 4, near ? 16 : 5)
  liscio(k, 'pietraGrigia', [tx, tz], Y + alto1 - .12, near ? [[.75, 0], [.6, .16], [.48, .4], [.45, .52], [.86, .66], [.88, .74], [.5, .82], [.36, 1.05], [.27, 1.4], [.24, 1.52], [.3, 1.56], [.3, 1.62], [.14, 1.66], [.12, 1.9]] : [[.7, 0], [.45, .5], [.86, .7], [.4, .85], [.24, 1.5], [.12, 1.9]], mobile ? 7 : 16)
  k.add('rame', new THREE.SphereGeometry(.34, mobile ? 8 : 18, mobile ? 6 : 12), new THREE.Matrix4().makeTranslation(tx, Y + alto1 + 2.05, tz))
  const y = Y + alto1 + 2.35, f = facciata(k, [tx - 1, tz], [tx + 1, tz], 0)
  f.block('ferro', 0, y, .045, 1.95, .022, -.022); f.block('ferro', 0, y + 1.45, .5, .045, .022, -.022)
  for (const s of [1, -1]) k.face('ferro', [0, 0, s], [tx, y + .3, tz], [tx - .62, y + .36, tz], [tx - .5, y + .5, tz], [tx - .66, y + .66, tz], [tx, y + .58, tz])
  obstacles.push({ ring: scosta(quadro(1.2), 0, true), top: Y + alto1 + .4 }, { ring: scosta(quadro(2.2), 0, true), top: y + 1.95 })
}

const arcoRibassato = (x: number, y: number, w: number, h: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => { const t = -1 + 2 * i / n; return [x + w * t, y + h * (1 - t * t)] })
const finestrone = (x: number, y: number, w: number, h: number, n: number): P2[] => [[x - w / 2, y], [x + w / 2, y], ...arcoRibassato(x, y + h - .22, w / 2, .22, n).reverse()]

function ringhiera(f: Face, x: number, y: number, w: number, h: number, d: number, n: number) {
  for (const q of [h, h * .12]) f.block('ferro', x, y + q, w, .03, d + .015, d - .015)
  for (let i = 0; i <= n; i++) f.panel('ferro', x - w / 2 + i * w / n, y, .018, h, d)
}

/** Leaves and two scrolls at the head of a quoin. */
function capitelletto(k: Kit, f: Face, x: number, y: number, near: boolean) {
  if (!near) { f.block('pietraTorre', x, y + .3, .92, .22, .14); return }
  f.block('pietraTorre', x, y + .5, .98, .08, .2)
  for (const s of [-1, 1]) {
    const spira: P2[] = [[.05, .02], [.14, .12], [.12, .3], [.24, .44], [.42, .42], [.44, .28], [.33, .24], [.32, .33]].map(([a, b]) => [x + s * a, y + b])
    cornice(k, f, 'pietraTorre', s < 0 ? [...spira].reverse() : spira, [[-.055, .07], [-.03, .16], [.03, .16], [.055, .07]])
  }
  f.relief('pietraTorre', [[x - .07, y + .5], [x - .12, y + .3], [x, y], [x + .12, y + .3], [x + .07, y + .5]], .17, .07)
}

function statuetta(k: Kit, [x, z]: P2, y: number) {
  liscio(k, 'pietraTorre', [x, z], y, [[.2, 0], [.2, .06], [.17, .1], [.15, .4], [.17, .62], [.15, .78], [.06, .84], [.05, .87]], 12)
  k.add('pietraTorre', new THREE.SphereGeometry(.085, 10, 8), new THREE.Matrix4().makeTranslation(x, y + .95, z))
  for (const s of [-1, 1]) barra(k, 'pietraTorre', [[x + s * .15, y + .74, z], [x + s * .19, y + .56, z + .06], [x + s * .06, y + .5, z + .17]], .045, 6, 6)
}

/** Two orders of travertine under a straight parapet. */
function fronte(k: Kit, ground: Ground, obstacles: Obstacle[], foto: Foto | null, mobile: boolean) {
  const near = !mobile, n = mobile ? 10 : 24, f = facciata(k, [X0, FZ], [X1, FZ], 0), W = f.width, SOGLIA = ground(CX, FZ + .6) + .12, SPESSO = 1.3
  const base = (x: number, z: number) => ground(x, z) - 1.3, nicchia = (x: number, y: number, w: number, h: number) => ({ profilo: centinato(x, y, w, h, n), rientro: .5, spalla: 'pietra', fondo: undefined as string | undefined })
  const basse = [-4.35, 4.2].map(x => nicchia(x, 247.7, 1.36, 2.35)), alte = [-4.25, 4.25].map(x => nicchia(x, 257.05, 1.45, 2.72)), PORTA = 4.75, luce = 2.6, PX = .15, RL = 1.27
  const vetrata = rettangolo(0, 255.6, 1.8, 3.75), portone = rettangolo(PX, SOGLIA, luce, PORTA), lunetta = arco(PX, 250.25, RL, n, 0, 180, 1.2)
  muro(k, f, 'pietra', rettangolo(0, 242.5, W, 265.75 - 242.5), [...basse, ...alte, { profilo: vetrata, rientro: .55 }, { profilo: portone, rientro: .42, fondo: near ? undefined : 'legno' }, { profilo: lunetta, rientro: .16, fondo: near ? undefined : 'affresco' }])
  // Niches are half cylinders under a half dome.
  for (const [x, y, w, h] of [[-4.35, 247.7, 1.36, 2.35], [4.2, 247.7, 1.36, 2.35], [-4.25, 257.05, 1.45, 2.72], [4.25, 257.05, 1.45, 2.72]]) {
    const r = w / 2, m = mobile ? 5 : 10, p = (i: number, q: number, s: number): P3 => { const a = Math.PI * i / m, [u, v] = f.at(x - r * s * Math.cos(a), -Math.min(.5, r) * s * Math.sin(a)); return [u, q, v] }
    for (let i = 0; i < m; i++) {
      const out: P3 = [f.out[0], 0, f.out[1]], alto = y + h - r
      k.face('pietra', out, p(i, y, 1), p(i + 1, y, 1), p(i + 1, alto, 1), p(i, alto, 1))
      for (let j = 0; j < m / 2; j++) {
        const [b, c] = [j, j + 1].map(q => q * Math.PI / m)
        k.face('pietra', out, p(i, alto + r * Math.sin(b), Math.cos(b)), p(i + 1, alto + r * Math.sin(b), Math.cos(b)), p(i + 1, alto + r * Math.sin(c), Math.cos(c)), p(i, alto + r * Math.sin(c), Math.cos(c)))
      }
      k.face('pietra', [0, 1, 0], p(i, y, 1), p(i + 1, y, 1), [...f.at(x)].flatMap((v, q) => q ? [y, v] : [v]) as P3)
    }
  }
  k.wall('pietra', [X1, FZ], [X1, FZ - SPESSO], base, 265.75, -1)
  k.walls('pietra', [[X0, FZ], [X1, FZ], [X1, FZ - SPESSO], [X0, FZ - SPESSO]], 260, 265.75)
  k.cap('pietraScura', [[X0, FZ], [X1, FZ], [X1, FZ - SPESSO], [X0, FZ - SPESSO]], 265.75)
  const via: P2[] = [f.at(-W / 2), f.at(W / 2), [X1, FZ - SPESSO]]
  modanatura(k, 'pietra', via, [[.4, 243], [.4, 244.75], [.34, 244.85], [0, 244.95]])
  // Lower entablature: two fasciae, triglyphs, mutules and a deep cornice.
  modanatura(k, 'cornice', via, near ? [[.3, 252.02], [.3, 252.2], [.34, 252.21], [.34, 252.4], [.4, 252.43], [.4, 252.5], [.3, 252.52], [.3, 253.4], [.4, 253.44], [.42, 253.58], [.5, 253.62], [.5, 253.72], [.92, 253.76], [.94, 253.92], [1.06, 254.02], [1.1, 254.2], [0, 254.32]] : [[.3, 252.02], [.4, 252.5], [.3, 252.52], [.3, 253.4], [.5, 253.7], [.94, 253.78], [1.08, 254.2], [0, 254.32]])
  for (let i = 0; i < 13; i++) {
    const x = -6.55 + i * 13.1 / 12
    if (near) {
      for (const s of [-1, 0, 1]) f.relief('cornice', [[x + s * .15 - .06, 252.52], [x + s * .15 + .06, 252.52], [x + s * .15 + .06, 253.3], [x + s * .15 - .06, 253.3]], .37, .3)
      f.block('cornice', x, 253.3, .5, .1, .4, .3); f.block('cornice', x, 252.42, .5, .07, .43, .38)
      for (let q = 0; q < 6; q++) f.block('cornice', x - .2 + q * .08, 252.35, .05, .07, .42, .33)
      f.block('cornice', x, 253.6, .54, .16, .92, .5)
    } else f.block('cornice', x, 252.52, .46, .85, .36, .3)
  }
  for (const x of [-6.5, -2.25, 2.2, 6.4]) {
    // Tuscan pilasters below, Ionic above, the lower ones on a high base.
    const w = .88
    f.block('pietra', x, 243, w + .3, 245.35 - 243, .46); f.block('pietra', x, 245.35, w, 251.35 - 245.35, .24)
    const giro = (o: number, d: number): P2[] => [f.at(x - w / 2 - o), f.at(x - w / 2 - o, d), f.at(x + w / 2 + o, d), f.at(x + w / 2 + o)]
    modanatura(k, 'cornice', giro(0, .24), near ? [[.16, 244.95], [.18, 245.05], [.15, 245.16], [.06, 245.22], [.1, 245.3], [.02, 245.38], [0, 245.42]] : [[.16, 245], [.02, 245.4]])
    modanatura(k, 'cornice', giro(0, .24), near ? [[0, 251.3], [.05, 251.34], [.05, 251.42], [.01, 251.45], [.01, 251.62], [.08, 251.68], [.14, 251.8], [.18, 251.84], [.18, 252.02]] : [[0, 251.35], [.05, 251.6], [.18, 251.85], [.18, 252.02]])
    f.block('pietra', x, 254.3, w + .22, .45, .34)
    modanatura(k, 'cornice', giro(.02, .2), near ? [[.12, 254.74], [.14, 254.84], [.1, 254.92], [.04, 254.96], [.06, 255.04], [0, 255.1]] : [[.12, 254.75], [0, 255.1]])
    f.block('pietra', x, 255.08, w - .06, 262.25 - 255.08, .2)
    ionico(k, f, 'cornice', x, 262.18, w - .06, .46, .2, near)
  }
  modanatura(k, 'cornice', via, near ? [[.2, 262.64], [.2, 262.86], [.24, 262.87], [.24, 263.12], [.3, 263.18], [.32, 263.28], [.2, 263.32], [.2, 263.96], [.28, 264.02], [.3, 264.14], [.3, 264.36], [.36, 264.4], [.4, 264.48], [.86, 264.52], [.88, 264.68], [.98, 264.78], [1.02, 264.92], [.02, 265.02]] : [[.2, 262.64], [.32, 263.28], [.2, 263.32], [.2, 263.96], [.38, 264.46], [.88, 264.54], [1.02, 264.92], [.02, 265.02]])
  if (near) for (let x = -W / 2 + .1; x < W / 2; x += .19) f.block('cornice', x, 264.16, .11, .18, .4, .28)
  modanatura(k, 'pietraScura', via, [[.02, 265.55], [.1, 265.6], [.12, 265.74], [-.2, 265.8]])
  // Frames of niches, window and door.
  for (const v of alte) {
    const [a, b] = [v.profilo[0][0], v.profilo[1][0]], c = (a + b) / 2
    cornice(k, f, 'cornice', [[a, 257.05], ...arco(c, 257.05 + 2.72 - .725, .725, n), [b, 257.05]], near ? [[0, 0], [0, .1], [.12, .1], [.15, .16], [.28, .16], [.3, 0]] : [[0, 0], [0, .14], [.28, .14], [.3, 0]])
    f.block('cornice', c, 256.85, 2.1, .2, .18)
  }
  if (near) for (const v of basse) { const [a, b] = [v.profilo[0][0], v.profilo[1][0]]; f.block('cornice', (a + b) / 2, 247.58, 1.6, .12, .12) }
  cornice(k, f, 'cornice', [[-.9, 255.6], [-.9, 259.35], [.9, 259.35], [.9, 255.6]], near ? [[0, -.3], [0, .02], [.18, .02], [.2, .07], [.42, .07], [.45, .14], [.72, .14], [.78, .22], [.86, .22], [.88, 0]] : [[0, 0], [0, .06], [.45, .1], [.86, .2], [.88, 0]])
  f.block('cornice', 0, 255.38, 3.5, .22, .24)
  f.panel('piombo', 0, 255.6, 1.8, 3.75, -.5)
  if (near) for (let r = 0; r < 9; r++) for (let q = 0; q < 5; q++) f.panel(['vetroA', 'vetroB', 'vetroC', 'vetroB', 'vetroD'][(r * 7 + q * 3 + r * q) % 5], -.72 + q * .36, 255.63 + r * .415, .325, .375, -.48)
  sole(k, f, 0, 261.3, near)
  cornice(k, f, 'cornice', [[PX - luce / 2, SOGLIA], [PX - luce / 2, SOGLIA + PORTA], [PX + luce / 2, SOGLIA + PORTA], [PX + luce / 2, SOGLIA]], near ? [[0, 0], [0, .07], [.13, .07], [.15, .12], [.3, .12], [.33, .18], [.46, .2], [.5, .26], [.56, .26], [.58, 0]] : [[0, 0], [0, .1], [.33, .16], [.56, .24], [.58, 0]])
  cornice(k, f, 'cornice', arco(PX, 250.25, RL, n, 180, 0, 1.2), near ? [[0, -.1], [0, .1], [.12, .1], [.15, .17], [.26, .17], [.3, .24], [.4, .24], [.42, 0]] : [[0, 0], [0, .12], [.4, .2], [.42, 0]])
  f.block('cornice', PX, SOGLIA + PORTA + .5, 3.75, .1, .28)
  f.block('pavimento', PX, SOGLIA - .35, 3.3, .35, .62); f.block('pavimento', PX, SOGLIA - .5, 3.9, .34, 1)
  if (foto) {
    foto.stendi('paola-porta', f, PX - luce / 2, PX + luce / 2, SOGLIA, SOGLIA + PORTA, -.41)
    foto.stendi('paola-lunetta', f, PX - RL, PX + RL, 250.25, 251.45, -.155, [[PX - RL, 250.25], [PX + RL, 250.25], ...arco(PX, 250.25, RL, n, 0, 180, 1.2).slice(1, -1)])
  }
  obstacles.push({ ring: [[X0, FZ + .5], [X1 + .4, FZ + .5], [X1 + .4, FZ - SPESSO], [X0, FZ - SPESSO]], top: 265.8 })
}

/** The motto of the saint in a ring of flames. */
function sole(k: Kit, f: Face, x: number, y: number, near: boolean) {
  const raggi = near ? 24 : 12
  f.relief('cornice', Array.from({ length: 2 * raggi }, (_, i): P2 => { const a = i * Math.PI / raggi, r = i % 2 ? .82 : .62; return [x + r * Math.cos(a), y + r * Math.sin(a)] }), .09, 0)
  f.oval('pietra', x, y, .52, .52, .1, 20)
  cornice(k, f, 'cornice', arco(x, y, .48, near ? 24 : 10, 360, 0).slice(0, -1), [[-.05, .1], [-.02, .15], [.03, .15], [.06, .1]], true)
  if (!near) return
  const lettere: Record<string, [number, number, number, number][]> = { C: [[.9, .85, .4, 1], [.4, 1, .05, .5], [.05, .5, .4, 0], [.4, 0, .9, .15]], H: [[.1, 0, .1, 1], [.9, 0, .9, 1], [.1, .5, .9, .5]], A: [[0, 0, .5, 1], [.5, 1, 1, 0], [.2, .4, .8, .4]], R: [[.1, 0, .1, 1], [.1, 1, .8, .8], [.8, .8, .1, .5], [.3, .5, .9, 0]], I: [[.5, 0, .5, 1]], T: [[.5, 0, .5, 1], [0, 1, 1, 1]], S: [[.9, .9, .3, 1], [.3, 1, .1, .7], [.1, .7, .9, .3], [.9, .3, .7, 0], [.7, 0, .1, .1]] }
  for (const [r, t] of ['CHA', 'RI', 'TAS'].entries()) [...t].forEach((c, i) => {
    const h = .2, w = .16, x0 = x + (i - t.length / 2) * .21 + .02, y0 = y + .14 - r * .25
    for (const [a, b, u, v] of lettere[c]) {
      const p: P2 = [x0 + a * w, y0 + b * h], q: P2 = [x0 + u * w, y0 + v * h], l = Math.hypot(q[0] - p[0], q[1] - p[1]), m: P2 = [-(q[1] - p[1]) / l * .018, (q[0] - p[0]) / l * .018]
      f.relief('cornice', [[p[0] - m[0], p[1] - m[1]], [q[0] - m[0], q[1] - m[1]], [q[0] + m[0], q[1] + m[1]], [p[0] + m[0], p[1] + m[1]]], .15, .1)
    }
  })
}

/** Nave, side chapel with its own Corinthian front, and the houses that lean on them along the road. */
function fianco(k: Kit, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const near = !mobile, n = mobile ? 6 : 12, base = (x: number, z: number) => ground(x, z) - 1.3, up: P3 = [0, 1, 0]
  const tetto = (...p: P3[]) => { k.face('coppi', up, ...p); k.face('legno', [0, -1, 0], ...p.map(([x, y, z]): P3 => [x, y - .12, z])) }
  // Nave. The west wall is not quite parallel to the axis.
  const S = FZ - 1.3, N = -351.2, GO = 262.5, GE = 261.6, COLMO = 265, O: [P2, P2] = [[84.25, N], [85.55, S]], E: [P2, P2] = [[97.4, N], [99.2, S]], cs: P2 = [91.4, S], cn: P2 = [90.4, N + 6.5]
  const ovest = facciata(k, O[0], O[1], 0), W = ovest.width, da = (d: number) => d - W / 2
  const finestre = [3.85, 10.75, 19.1]
  muro(k, ovest, 'intonaco', rettangolo(0, 249, W, GO - 249), finestre.map(d => ({ profilo: finestrone(da(d), 256.25, 1.5, 1.95, n), rientro: .5, spalla: 'intonaco', fondo: 'buio' })))
  k.wall('intonaco', E[1], E[0], base, GE, -1); k.wall('intonaco', E[0], O[0], base, GE, -1); k.wall('intonaco', O[0], [84.25, N], base, GO, -1)
  k.face('intonaco', [0, 0, -1], [O[0][0], 249, N], [E[0][0], 249, N], [E[0][0], GE, N], [O[0][0], GO, N])
  k.face('intonaco', [0, 0, 1], [O[1][0], GO, S], [E[1][0], GE, S], [cs[0], COLMO, S])
  const g = .42, oN: P3 = [O[0][0] - g, GO - .16, N - g], oS: P3 = [O[1][0] - g, GO - .16, S], eN: P3 = [E[0][0] + g, GE - .16, N - g], eS: P3 = [E[1][0] + g, GE - .16, S], c0: P3 = [cs[0], COLMO, S], c1: P3 = [cn[0], COLMO, cn[1]]
  tetto(oN, oS, c0, c1); tetto(eS, eN, c1, c0); tetto(eN, oN, c1)
  obstacles.push({ ring: [[O[0][0] - .5, N - .5], [O[1][0] - .5, S], [E[1][0] + .5, S], [E[0][0] + .5, N - .5]], top: COLMO })
  for (const d of finestre) for (const y of [257.05, 257.8]) ovest.panel('ferro', da(d), y, 1.3, .035, -.48)
  for (const d of finestre) ovest.panel('ferro', da(d), 256.25, .05, 1.7, -.48)
  for (let i = 0; i < 14; i++) { const x = da(1.1 + i * (W - 2) / 13.4); ovest.panel('ferro', x, 261.25, .06, 1, .04); ovest.panel('ferro', x, 261.68, .85, .05, .045) }
  for (const d of [7.55, 17.05]) ovest.block('rame', da(d), 256, .1, GO - 256.1, .12, .02)
  if (near) for (const d of [7.3, 20.7]) cornice(k, ovest, 'pietra', [[da(d) - .75, 256.2], [da(d) - .75, 258], ...arco(da(d), 258, .75, n), [da(d) + .75, 256.2]], [[-.02, 0], [0, .015], [.24, .015], [.26, 0]])
  // East windows, seen only from the air.
  const est = facciata(k, E[1], E[0], 0)
  for (const q of [-12, -5, 3, 11]) est.relief('buio', finestrone(q, 257, 1.4, 2, n), .02)

  // Side chapel: three fluted Corinthian pilasters under a full entablature, the set-back wall with two round windows above.
  const A: P2 = [77.62, -343.8], B: P2 = [79.35, FZ - 6.3], verso: P2 = [(B[0] - A[0]) / Math.hypot(B[0] - A[0], B[1] - A[1]), (B[1] - A[1]) / Math.hypot(B[0] - A[0], B[1] - A[1])]
  const dentro = (d: number, i: number): P2 => [A[0] + verso[0] * d + Math.abs(verso[1]) * i, A[1] + verso[1] * d - verso[0] * i]
  const lungo = Math.hypot(B[0] - A[0], B[1] - A[1]), capp = 16.4, f = facciata(k, dentro(0, 0), dentro(capp, 0), 0), x = (d: number) => d - capp / 2
  k.wall('ruvido', dentro(0, 0), dentro(capp, 0), base, 251, -1); k.wall('intonacoGrigio', [84.4, A[1] - .05], dentro(0, 0), base, 252.6, -1)
  k.walls('pietraGrigia', [dentro(0, 0), dentro(capp, 0), dentro(capp, 1.5), dentro(0, 1.5)], 251, 252.6)
  const giro: P2[] = [dentro(0, 1.5), dentro(0, 0), dentro(capp, 0), dentro(capp, 1.5)]
  modanatura(k, 'pietraGrigia', giro, near ? [[.1, 250.95], [.1, 251.12], [.14, 251.14], [.14, 251.3], [.2, 251.38], [.1, 251.42], [.1, 251.84], [.18, 251.9], [.22, 252.08], [.5, 252.14], [.52, 252.28], [.62, 252.4], [.66, 252.54], [.1, 252.62]] : [[.1, 250.95], [.2, 251.38], [.1, 251.42], [.1, 251.84], [.5, 252.14], [.66, 252.54], [.1, 252.62]])
  if (near) for (let d = .1; d < capp; d += .26) f.block('pietraGrigia', x(d), 251.93, .15, .16, .34, .18)
  for (const d of [.95, 7.85, 15.2]) {
    const w = .78
    f.block('pietraTorre', x(d), 243, w + .2, 246 - 243, .3); f.block('pietraTorre', x(d), 246, w, 250.05 - 246, .2)
    modanatura(k, 'pietraTorre', [f.at(x(d) - w / 2), f.at(x(d) - w / 2, .2), f.at(x(d) + w / 2, .2), f.at(x(d) + w / 2)], [[.12, 245.95], [.12, 246.05], [.03, 246.2], [0, 246.24]])
    if (near) for (let i = 0; i < 6; i++) f.panel('scanalatura', x(d) - .28 + i * .112, 246.3, .05, 3.7, .204)
    corinzio(k, f, x(d), 250.05, w, near)
  }
  const sopra = facciata(k, dentro(.6, 1.5), dentro(capp - .3, 1.5), 0), so = sopra.width
  const occhi = [3.75, 11.75].map(d => { const c = d - so / 2; return Array.from({ length: mobile ? 8 : 20 }, (_, i): P2 => { const a = 2 * Math.PI * i / (mobile ? 8 : 20); return [c + .62 * Math.cos(a), 253.45 + .55 * Math.sin(a)] }) })
  muro(k, sopra, 'intonacoGrigio', rettangolo(0, 252.5, so, 254.6 - 252.5), occhi.map(profilo => ({ profilo, rientro: .4, spalla: 'intonacoGrigio', fondo: 'buio' })))
  const falda = (d0: number, i0: number, y0: number, d1: number, i1: number, y1: number) => tetto(...([[d0, i0, y0], [d1, i0, y0], [d1, i1, y1], [d0, i1, y1]] as P3[]).map(([d, i, y]): P3 => { const [a, b] = dentro(d, i); return [a, y, b] }))
  falda(-.2, -.5, 252.6, capp + .2, 1.5, 253)
  const dn = dentro(.2, 1), ds = dentro(lungo + .1, 1)
  tetto([dn[0], 254.55, dn[1]], [ds[0], 254.55, ds[1]], [85.4, 255.7, B[1]], [84.7, 255.7, A[1]])
  k.face('intonacoGrigio', [0, 0, -1], [dn[0] + .4, 252.5, A[1]], [84.6, 252.5, A[1]], [84.6, 255.65, A[1]], [dn[0] + .4, 254.6, A[1]])
  // House between the chapel and the tower, stepped back at each storey.
  const casa = lungo - capp, casa1 = facciata(k, dentro(capp, .25), dentro(lungo, .25), 0), casa2 = facciata(k, dentro(capp, 1.1), dentro(lungo, 1.1), 0), casa3 = facciata(k, dentro(capp, 1.5), dentro(lungo, 1.5), 0)
  k.wall('bianco', casa1.at(-casa / 2), casa1.at(casa / 2), base, 251, -1); k.wall('bianco', casa2.at(-casa / 2), casa2.at(casa / 2), 250.9, 253, -1); k.wall('bianco', casa3.at(-casa / 2), casa3.at(casa / 2), 252.9, 254.6, -1)
  falda(capp, 0, 250.98, lungo, 1.15, 251.25); falda(capp, .75, 253, lungo, 1.55, 253.2)
  finestra(k, casa1, .1, 246.35, 1.45, 3.35, near, true)
  casa1.block('pietraGrigia', .1, 246.2, 2.3, .15, .75); ringhieraPiena(casa1, .1, 246.35, 2.3, .95, .75, near)
  for (const s of [-1, 1]) { finestra(k, casa2, s * casa * .3, 251.3, .9, 1.25, near, true); casa3.panel('buio', s * casa * .3, 253.55, .9, .5, .01) }
  casa1.panel('pietraGrigia', 0, 243, casa, 2.5, .03)
  obstacles.push({ ring: [dentro(-.4, -.5), dentro(lungo, -.5), [85.4, B[1]], [84.5, A[1]]], top: 253.2 }, { ring: [dentro(.2, 1), dentro(lungo, 1), [85.4, B[1]], [84.5, A[1]]], top: 257 })

  // Low house beyond the chapel, its top floor behind a strip of roof.
  const h1 = facciata(k, [78.7, -357.2], [78.7, -344.2], 0), h2 = facciata(k, [79.7, -357.2], [79.7, -344.2], 0)
  k.walls('bianco', [[78.7, -357.2], [78.7, -344.2], [84, -344.2], [84, -357.2]], base, 250.2); k.walls('bianco', [[79.7, -357.2], [79.7, -344.2], [84, -344.2], [84, -357.2]], 250, 252.7)
  tetto([78.2, 250.15, -357.5], [78.2, 250.15, -344.2], [79.75, 250.5, -344.2], [79.75, 250.5, -357.5]); tetto([79.2, 252.65, -357.6], [79.2, 252.65, -344], [84, 253.3, -344], [84, 253.3, -357.6])
  for (const q of [-5, -2.4, 1.2, 4.2]) finestra(k, h2, q, 251, 1, 1.3, near, true)
  for (const q of [-4.5, 0, 4.5]) finestra(k, h1, q, 246.6, 1.05, 2.2, near, true)
  for (const q of [-4.5, 0, 4.5]) h1.panel('buio', q, Math.max(243, ground(78, -350.7)), 1.3, 2.3, .01)
  obstacles.push({ ring: [[78.2, -357.6], [78.2, -343.9], [84, -343.9], [84, -357.6]], top: 253.3 })

  // North block, bare brick-coloured render.
  const NB: P2[] = [[83.7, -351.2], [99.5, -351.2], [99.5, -366.4], [83.7, -366.4]], G = 260.2, C: P3[] = [[90.5, 262.8, -353.5], [90.5, 262.8, -359.5]]
  k.walls('mattone', NB, base, G)
  const q = (x: number, z: number): P3 => [x, G - .14, z], [a, b, c, d] = [q(83.2, -351.2), q(100, -351.2), q(100, -366.9), q(83.2, -366.9)]
  tetto(d, a, C[0], C[1]); tetto(b, c, C[1], C[0]); tetto(c, d, C[1]); tetto(a, b, C[0])
  modanatura(k, 'pietraGrigia', [...NB].reverse(), [[0, G - .3], [.16, G - .2], [.22, G - .1], [0, G - .05]], true)
  obstacles.push({ ring: scosta([...NB].reverse(), .5, true), top: 262.8 })
  const bo = facciata(k, [83.7, -366.4], [83.7, -351.2], 0), nord = facciata(k, [99.5, -366.4], [83.7, -366.4], 0)
  for (const [y, h] of [[257, 2.1], [252.6, 2.2]]) { finestra(k, bo, -3.1, y, 1.1, h, near, false); bo.block('pietraGrigia', -3.1, y - .14, 1.7, .14, .6); ringhieraPiena(bo, -3.1, y, 1.7, .95, .6, near) }
  for (const y of [246.4, 250, 253.6, 257]) for (const e of [-6, -2, 2, 6]) finestra(k, nord, e, y, 1.1, 1.8, near, false)
  for (const e of [-6.6, 1.2, 5.6]) bo.block('rame', e, 247, .1, G - 247.2, .12, .02)
  const T: P2[] = [[85.4, -366.4], [99.6, -366.4], [99.6, -370.8], [85.4, -370.8]]
  k.prism('mattone', T, base, 244.7, 'pietraGrigia')
  obstacles.push({ ring: scosta([...T].reverse(), .2, true), top: 244.9 })
}

function finestra(k: Kit, f: Face, x: number, y: number, w: number, h: number, near: boolean, persiane: boolean) {
  if (near) cornice(k, f, 'pietraGrigia', [[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]], [[0, 0], [0, .05], [.13, .05], [.14, 0]], true)
  f.panel(persiane ? 'persiana' : 'vetro', x, y, w, h, .015)
  f.panel(persiane ? 'buio' : 'infisso', x, y, .05, h, .02)
  if (!near) return
  if (persiane) for (const s of [-1, 1]) for (let q = y + .1; q < y + h - .08; q += .13) f.panel('buio', x + s * w / 4, q, w / 2 - .14, .035, .02)
  else for (const q of [h * .35, h * .68]) f.panel('infisso', x, y + q, w, .05, .02)
}

function ringhieraPiena(f: Face, x: number, y: number, w: number, h: number, d: number, near: boolean) {
  f.block('ferro', x, y + h - .04, w, .04, d, d - .04)
  const n = near ? Math.round(w / .12) : 5
  for (let i = 0; i <= n; i++) f.panel('ferro', x - w / 2 + i * w / n, y, .02, h, d - .01)
  for (const s of [-1, 1]) f.block('ferro', x + s * w / 2, y + h - .04, .03, .04, d, 0)
}

/** Corinthian capital of a pilaster: two rows of leaves, corner scrolls, a hollow-sided abacus. */
export function corinzio(k: Kit, f: Face, x: number, y: number, w: number, near: boolean, m = 'pietraTorre', h = .9, d = .2) {
  f.block(m, x, y, w, h * .8, d)
  f.block(m, x, y + h * .86, w + .3, h * .14, d + .14)
  if (!near) { f.relief(m, [[x - w / 2, y], [x + w / 2, y], [x + w / 2 + .12, y + h * .86], [x - w / 2 - .12, y + h * .86]], d + .08, d); return }
  for (const [q, n, r] of [[0, 4, .48], [.3, 3, .5]]) for (let i = 0; i < n; i++) {
    const c = x + (i - (n - 1) / 2) * w / n, l = w / n * .5, b = y + q * h, t = r * h
    f.relief(m, [[c - l * .8, b], [c + l * .8, b], [c + l, b + t * .5], [c + l * .7, b + t * .85], [c, b + t], [c - l * .7, b + t * .85], [c - l, b + t * .5]], d + .05 + q * .1, d)
    f.relief(m, [[c - l * .55, b + t * .7], [c + l * .55, b + t * .7], [c + l * .3, b + t], [c - l * .3, b + t]], d + .12 + q * .1, d + .05)
  }
  for (const s of [-1, 1]) {
    const via: P2[] = [[.12, .52], [.3, .66], [.46, .84], [.6, .82], [.6, .68], [.5, .66], [.5, .74]].map(([a, b]) => [x + s * a * w, y + b * h])
    cornice(k, f, m, s < 0 ? [...via].reverse() : via, [[-.05, d], [-.03, d + .14], [.03, d + .14], [.05, d]])
  }
}

/** Edge of the street above the river: the 5 m grid of the terrain rounds it off, the LiDAR and the photographs show a level street behind a stone wall with a railing. */
function lungofiume(k: Kit, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const punti: P3[] = [[67.2, 242.55, -331], [70.2, 242.95, -326], [71.3, 243.2, -320], [73, 243.4, -316], [73.3, 243.6, -311], [73.4, 243.75, -306], [74.6, 243.95, -302.5], [76.9, 244.05, -299], [77.3, 244.1, -294.5], [78, 244.05, -290], [79.3, 244, -285]]
  const base = (x: number, z: number) => ground(x, z) - 1.2
  const ciglio = punti.flatMap((p, i): P3[] => { const q = punti[i + 1]; return q ? Array.from({ length: mobile ? 2 : 4 }, (_, j) => p.map((v, c) => v + (q[c] - v) * j / (mobile ? 2 : 4)) as P3) : [p] })
  // The level strip ends where the terrain catches up with it.
  const fine = ciglio.map(([x, y, z]): P3 => { let u = x + .6; while (u < 85 && ground(u, z) < y - .12) u += .4; return [u, ground(u, z) + .015, z] })
  for (let i = 1; i < ciglio.length; i++) {
    const [a, b, c, d] = [ciglio[i - 1], ciglio[i], fine[i], fine[i - 1]], m = (p: P3, q: P3): P3 => { const x = (p[0] + q[0]) / 2; return [x, Math.max((p[1] + q[1]) / 2, ground(x, p[2]) + .02), p[2]] }, e = m(a, d), f = m(b, c)
    for (const t of [[a, b, f], [a, f, e], [e, f, c], [e, c, d]]) k.walkable('asfalto', obstacles, t[0], t[1], t[2])
  }
  const via = [...ciglio].reverse().map(([x, , z]): P2 => [x, z]), quote = [...ciglio].reverse().map(p => p[1]), interno = scosta(via, -.45)
  for (let i = 1; i < via.length; i++) {
    // Seen from the river the wall runs from south to north, right to left.
    const [a, b] = [via[i], via[i - 1]], [ya, yb] = [quote[i] + .3, quote[i - 1] + .3], f = facciata(k, a, b, 0), l = f.width, q = (x: number, d: number, y: number): P3 => { const [u, v] = f.at(x, d); return [u, y, v] }
    const out: P3 = [f.out[0], 0, f.out[1]], dietro: P3 = [-f.out[0], 0, -f.out[1]]
    k.face('sasso', out, q(-l / 2, 0, base(...a)), q(l / 2, 0, base(...b)), q(l / 2, 0, yb), q(-l / 2, 0, ya))
    k.face('sasso', dietro, q(-l / 2, -.45, ya - .5), q(l / 2, -.45, yb - .5), q(l / 2, -.45, yb), q(-l / 2, -.45, ya))
    k.face('pietraGrigia', [0, 1, 0], q(-l / 2, .06, ya), q(l / 2, .06, yb), q(l / 2, -.5, yb), q(-l / 2, -.5, ya))
    k.face('pietraGrigia', out, q(-l / 2, .06, ya - .14), q(l / 2, .06, yb - .14), q(l / 2, .06, yb), q(-l / 2, .06, ya))
    const y = (x: number) => ya + (yb - ya) * (x / l + .5), n = mobile ? 1 : Math.max(1, Math.round(l / 1.5))
    for (const h of mobile ? [.9] : [.1, .9]) k.face('ferro', out, q(-l / 2, -.2, ya + h), q(l / 2, -.2, yb + h), q(l / 2, -.2, yb + h + .045), q(-l / 2, -.2, ya + h + .045))
    for (const h of mobile ? [.9] : [.1, .9]) k.face('ferro', dietro, q(-l / 2, -.22, ya + h), q(l / 2, -.22, yb + h), q(l / 2, -.22, yb + h + .045), q(-l / 2, -.22, ya + h + .045))
    for (let j = 0; j < n; j++) {
      const x = -l / 2 + (j + .5) * l / n, c = y(x), w = l / n
      f.block('ferro', -l / 2 + j * l / n, y(-l / 2 + j * l / n), .05, .95, -.185, -.235)
      if (mobile) continue
      cornice(k, f, 'ferro', arco(x, c + .52, .33, 12, 360, 0).slice(0, -1), [[-.012, -.2], [.012, -.2]], true)
      cornice(k, f, 'ferro', [[x - w / 2 + .03, c + .52], [x, c + .9], [x + w / 2 - .03, c + .52], [x, c + .14]], [[-.012, -.2], [.012, -.2]], true)
    }
    obstacles.push({ ring: [a, b, interno[i - 1], interno[i]], top: Math.max(ya, yb) + .9 })
  }
}

/** Landing and steps where the ground drops below the tower, and the stone cubes along the pavement. */
function sagrato(k: Kit, ground: Ground, obstacles: Obstacle[]) {
  const base = (x: number, z: number) => ground(x, z) - 1, SOPRA = 244.62
  for (let i = 0; i < 6; i++) {
    const ring: P2[] = [[79.3 - i * .34, FZ - .1], [79.3 - i * .34, FZ + 2 + i * .2], [87.5 + i * .5, FZ + 1.6 + i * .1], [87.5 + i * .5, FZ - .1]], y = SOPRA - i * .16
    if (i && y < ground(78.6, FZ + .6) - .05) break
    k.walls('pietraScura', ring, base, y); k.cap('pavimento', ring, y)
    obstacles.push({ ring, top: y, tread: true })
  }
  for (const [x, z] of [[84.6, -313.2], [86.7, -312.2], [88.7, -311.4], [90.7, -310.4], [93.2, -308.9], [95, -308.2]]) {
    const y = ground(x, z), r = .26, ring: P2[] = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]
    k.walls('pietraScura', ring, () => y - .3, y + .5); k.cap('pietraScura', ring, y + .5)
    obstacles.push({ ring, top: y + .5 })
  }
}

export function chiesa(k: Kit, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const foto = mobile ? null : new Foto()
  campanile(k, ground, obstacles, mobile)
  fronte(k, ground, obstacles, foto, mobile)
  fianco(k, ground, obstacles, mobile)
  lungofiume(k, ground, obstacles, mobile)
  sagrato(k, ground, obstacles)
  return foto
}
