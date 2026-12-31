import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import { facciata } from '../facciata.ts'
import type { Frame, Kit, P2, P3 } from '../kit.ts'
import { arco, cornice, ionico, liscio, modanatura, type Face } from '../profili.ts'
import { centinato, muro, rettangolo } from '../san-gaetano/muro.ts'

// Absolute heights read on six photographs measured together. See docs/places/rendano.md.
export const PIANO = 266.5, PORTICO = 267.1, ALZATA = .15
export const GRONDA = 286.42, ATTICO = 288.05
const IMPOSTA = 272.66, CHIAVE = 274.4, FASCIA = 275.92, PRIMO = 276.72, TRABEAZIONE = 284.36
const LARGO = 10.6, ALA = 16.4, RIENTRO = -7, luce = 1.74, campate = [-6.1, 0, 6.1]
const LISTA = 268.3, FILARE = .4485

/** Courses of smooth ashlar with sunk joints: they bend towards the crown of each arch and become its voussoirs. */
function bugnato(k: Kit, f: Face, x0: number, x1: number, mobile: boolean, archi: number[] = [], vuoti: [number, number, number, number][] = [], d = 0) {
  const r = luce, yc = CHIAVE - r, h = .042, lift = d + .006
  const tratti = (y: number, bordo: (i: number) => number): [number, number][] => {
    const tagli = archi.map((c): [number, number] => [c - bordo(c), c + bordo(c)]).filter(([a, b]) => b > a)
    for (const [a, b, lo, hi] of vuoti) if (y > lo && y < hi) tagli.push([a, b])
    let da = x0
    const fuori: [number, number][] = []
    for (const [a, b] of tagli.sort((p, q) => p[0] - q[0])) { if (a > da) fuori.push([da, a]); da = Math.max(da, b) }
    if (x1 > da) fuori.push([da, x1])
    return fuori
  }
  const riga = (a: P2, b: P2, w: number) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P2 = [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2]
    f.relief('giunto', [[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]], lift)
  }
  for (let i = 0; i < 17; i++) {
    const y = LISTA + i * FILARE, mezzo = y + FILARE / 2, raggio = [1, 2, 3, 4, 5, 6].map(j => j * Math.PI / 15), j = i - 11
    if (Math.abs(y - IMPOSTA) < .28 && archi.length) continue
    const bordo = (q: number) => q < IMPOSTA ? r : j >= 0 && j < 6 ? (q - yc) / Math.tan(raggio[j]) : 0
    for (const [a, b] of tratti(y, () => bordo(y))) if (b - a > .05) f.panel('giunto', (a + b) / 2, y - h / 2, b - a, h, lift)
    if (mobile || i === 16) continue
    // Upright joints, staggered from one course to the next.
    for (const [a, b] of tratti(mezzo, () => mezzo < IMPOSTA ? r : j >= -1 && j < 5 ? (y + FILARE - yc) / Math.tan(raggio[j + 1]) + .12 : j >= 5 ? .5 : 0)) {
      const n = Math.max(1, Math.round((b - a) / 1.24)), passo = (b - a) / n
      for (let q = i % 2 ? 1 : .5; q < n; q++) f.panel('giunto', a + q * passo, y + h / 2, .028, FILARE - h, lift)
    }
  }
  for (const c of archi) {
    for (let i = 1; i < 15; i++) {
      const a = i * Math.PI / 15, m = Math.min(i, 15 - i), top = m === 7 ? FASCIA : LISTA + (10 + m) * FILARE, R = (top - yc) / Math.sin(a)
      riga([c + r * Math.cos(a), yc + r * Math.sin(a)], [c + R * Math.cos(a), top], h)
    }
  }
}

/** Two-leaf door with octagonal panels. */
function porta(k: Kit, f: Face, x: number, y: number, w: number, h: number, d: number, mobile: boolean) {
  f.panel('porta', x, y, w, h, d)
  f.panel('buio', x, y, .025, h, d + .012)
  if (mobile) return
  for (const s of [-1, 1]) for (const [a, b] of [[.05, .29], [.32, .76], [.79, .95]]) {
    const cx = x + s * w / 4, l = w / 4 - .09, y0 = y + a * h, y1 = y + b * h, c = Math.min(.1, l / 2)
    cornice(k, f, 'portaChiara', [[cx - l + c, y0], [cx - l, y0 + c], [cx - l, y1 - c], [cx - l + c, y1], [cx + l - c, y1], [cx + l, y1 - c], [cx + l, y0 + c], [cx + l - c, y0]], [[0, d], [.018, d + .02], [.036, d + .004]], true)
  }
}

/** Sash window with white bars. */
function infisso(k: Kit, f: Face, x: number, y: number, w: number, h: number, d: number, montanti: number, traverso: number) {
  f.panel('vetro', x, y, w, h, d)
  const b = .085
  for (const s of [-1, 1]) f.panel('infisso', x + s * (w - b) / 2, y, b, h, d + .03)
  for (const q of [y, y + h - b]) f.panel('infisso', x, q, w, b, d + .03)
  for (let i = 1; i < montanti; i++) f.panel('infisso', x - w / 2 + i * w / montanti, y, .11, h, d + .034)
  if (traverso) f.panel('infisso', x, y + traverso, w, .12, d + .038)
}

function balaustri(k: Kit, f: Face, m: string, x0: number, x1: number, y: number, h: number, d: number, passo: number, mobile: boolean) {
  const n = Math.max(1, Math.round((x1 - x0) / passo)), giri: P2[] = [[.055, 0], [.055, .06], [.035, .1], [.075, .32], [.06, .46], [.03, .72], [.045, .84], [.055, .9], [.055, 1]].map(([r, t]): P2 => [r, t * h])
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + .5) * (x1 - x0) / n
    if (mobile) f.panel(m, x, y, .11, h, d)
    else liscio(k, m, f.at(x, d), y, giri, 6)
  }
}

/** Portico, first floor and wings of the theatre, with the terrace, the ramps and the steps in front. `u` runs towards the square, `v` to the right of it. */
export function fronte(k: Kit, f: Frame, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const p = (u: number, v: number) => f.p2(u, v), near = !mobile, archi = campate.map(v => -v)
  const face = (a: P2, b: P2) => facciata(k, p(...a), p(...b), 0)
  const base = (x: number, z: number) => ground(x, z) - 1.2
  const giro = (l: number, u: number, a: number): P2[] => [p(-20, a), p(RIENTRO + u, a), p(RIENTRO + u, l), p(u, l), p(u, -l), p(RIENTRO + u, -l), p(RIENTRO + u, -a), p(-20, -a)]
  const basso = giro(LARGO, 0, ALA), alto = giro(LARGO - .22, -.12, ALA - .22), attico = giro(LARGO - .3, -.22, ALA - .3)
  const vault = mobile ? 10 : 24

  // Portico: the front wall is pierced by the three arches, each flank by one.
  const davanti = face([0, LARGO], [0, -LARGO]), spessore = 1.2, vano = (x: number) => centinato(x, PIANO - .3, 2 * luce, CHIAVE - PIANO + .3, vault)
  muro(k, davanti, 'pietra', rettangolo(0, PIANO - .3, 2 * LARGO, PRIMO - PIANO + .3), archi.map(x => ({ profilo: vano(x), rientro: spessore })))
  bugnato(k, davanti, -LARGO, LARGO, mobile, archi)
  const fianchi = [face([RIENTRO, LARGO], [0, LARGO]), face([0, -LARGO], [RIENTRO, -LARGO])]
  for (const [i, f1] of fianchi.entries()) {
    const c = i ? -.5 : .5
    muro(k, f1, 'pietra', rettangolo(0, 264.5, -RIENTRO, PRIMO - 264.5), [{ profilo: centinato(c, PORTICO, 2 * luce, CHIAVE - PORTICO, vault), rientro: spessore }])
    bugnato(k, f1, RIENTRO / 2, -RIENTRO / 2, mobile, [c])
  }
  // Impost of the arches, which also turns into the reveals.
  const imposta: P2[] = [[0, 272.18], [.05, 272.2], [.07, 272.3], [.05, 272.33], [.05, 272.46], [.13, 272.54], [.17, 272.6], [.17, IMPOSTA], [0, IMPOSTA + .03]]
  const pilastri: [number, number][] = [[-LARGO, archi[2] - luce], [archi[2] + luce, -luce], [luce, archi[0] - luce], [archi[0] + luce, LARGO]].map(([a, b]) => a < b ? [a, b] : [b, a])
  for (const [a, b] of pilastri) {
    const via: P2[] = [davanti.at(a), davanti.at(b)]
    if (Math.abs(a) < LARGO - .1) via.unshift(davanti.at(a, -spessore))
    if (Math.abs(b) < LARGO - .1) via.push(davanti.at(b, -spessore))
    modanatura(k, 'cornice', via, mobile ? [[0, 272.2], [.12, 272.5], [.12, IMPOSTA], [0, IMPOSTA]] : imposta)
  }
  for (const [i, f1] of fianchi.entries()) {
    const c = i ? -.5 : .5
    for (const [a, b] of [[RIENTRO / 2, c - luce], [c + luce, -RIENTRO / 2]]) modanatura(k, 'cornice', [f1.at(a), f1.at(b)], mobile ? [[0, 272.2], [.12, 272.5], [.12, IMPOSTA], [0, IMPOSTA]] : imposta)
  }

  // Inside: floor, groined vaults, and a back wall with a blind arch around each door.
  const fondo = face([-4.8, 9.4], [-4.8, -9.4]), dentro = f.rect(RIENTRO, -.95, -LARGO, LARGO)
  k.cap('pavimento', dentro, PORTICO)
  k.walls('pietra', f.rect(RIENTRO, -spessore, -LARGO, LARGO), base, PORTICO)
  obstacles.push({ ring: dentro, top: PORTICO, tread: true })
  const soffitto = CHIAVE + .02, cieco = (x: number) => centinato(x, PORTICO, 2 * luce - .4, CHIAVE - .3 - PORTICO, vault)
  muro(k, fondo, 'pietra', rettangolo(0, PORTICO, 18.8, soffitto + .3 - PORTICO), archi.map(x => ({ profilo: cieco(x), rientro: .55, fondo: 'rosso' })))
  if (mobile) k.cap('intonaco', f.rect(-4.8, -spessore, -9.4, 9.4), soffitto, [], true)
  else {
    const yc = CHIAVE - luce, um = -3, meta = 1.8, volta = (t: number) => Math.sqrt(Math.max(0, 1 - t * t))
    const quota = (u: number, v: number) => {
      const c = campate.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a), a = (v - c) / luce
      return yc + luce * Math.max(volta((u - um) / meta), Math.abs(a) < 1 ? volta(a) : 0)
    }
    const vs = [...new Set([-9.4, ...campate.flatMap(c => Array.from({ length: 13 }, (_, i) => +(c - luce * Math.cos(Math.PI * i / 12)).toFixed(3))), 9.4])].sort((a, b) => a - b)
    const us = Array.from({ length: 13 }, (_, i) => um - meta * Math.cos(Math.PI * i / 12))
    for (let i = 1; i < vs.length; i++) for (let j = 1; j < us.length; j++) {
      const q = ([[us[j - 1], vs[i - 1]], [us[j], vs[i - 1]], [us[j], vs[i]], [us[j - 1], vs[i]]] as P2[]).map(([u, v]): P3 => f.p3(u, quota(u, v), v))
      k.face('intonaco', [0, -1, 0], q[0], q[1], q[2]); k.face('intonaco', [0, -1, 0], q[0], q[2], q[3])
    }
  }
  // The inner faces of the outer walls.
  muro(k, face([-spessore, -9.4], [-spessore, 9.4]), 'pietra', rettangolo(0, PORTICO, 18.8, soffitto + .3 - PORTICO), campate.map(x => ({ profilo: centinato(x, PORTICO, 2 * luce, CHIAVE - PORTICO, vault), rientro: 0 })))
  for (const s of [-1, 1]) {
    const f1 = s > 0 ? face([-spessore, 9.4], [-4.8, 9.4]) : face([-4.8, -9.4], [-spessore, -9.4])
    muro(k, f1, 'pietra', rettangolo(0, PORTICO, 3.6, soffitto + .3 - PORTICO), [{ profilo: centinato(0, PORTICO, 2 * luce, CHIAVE - PORTICO, vault), rientro: 0 }])
  }
  for (const [i, x] of archi.entries()) {
    const centro = i === 1, h = centro ? 3.86 : 2.88, w = centro ? 1.8 : 1.55, d = -.55
    if (near) for (let q = 1; q < 15; q++) {
      const a = q * Math.PI / 15, r = luce - .2, y = CHIAVE - .3 - r, c = Math.cos(a), t = Math.sin(a)
      fondo.relief('giunto', [[x + r * c - .016 * t, y + r * t + .016 * c], [x + (r + .5) * c - .016 * t, y + (r + .5) * t + .016 * c], [x + (r + .5) * c + .016 * t, y + (r + .5) * t - .016 * c], [x + r * c + .016 * t, y + r * t - .016 * c]], .006)
    }
    // Door case: a broad architrave under a small cornice.
    fondo.panel('cornice', x, PORTICO, w + .84, h + .42, d + .05)
    if (near) {
      cornice(k, fondo, 'cornice', [[x - w / 2, PORTICO], [x - w / 2, PORTICO + h], [x + w / 2, PORTICO + h], [x + w / 2, PORTICO]], [[0, d + .02], [0, d + .1], [.12, d + .1], [.14, d + .13], [.3, d + .13], [.36, d + .17], [.4, d + .17], [.42, d + .05]])
      modanatura(k, 'cornice', [fondo.at(x - w / 2 - .46, d), fondo.at(x + w / 2 + .46, d)], [[.05, PORTICO + h + .42], [.13, PORTICO + h + .5], [.22, PORTICO + h + .68], [.27, PORTICO + h + .78], [.27, PORTICO + h + .86], [.05, PORTICO + h + .9]])
    } else fondo.block('cornice', x, PORTICO + h + .5, w + 1.2, .34, d + .24, d)
    porta(k, fondo, x, PORTICO, w, h, d + .07, mobile)
    if (!centro) continue
    const y = PORTICO + 5.1
    fondo.relief('cornice', [...arco(x, y, .98, vault, 180, 0), [x + .98, y - .08], [x - .98, y - .08]].reverse() as P2[], d + .03)
    fondo.relief('vetro', arco(x, y, .8, vault), d + .05)
    for (let q = 1; q < 5; q++) { const a = q * Math.PI / 5; fondo.relief('porta', [[x - .02, y], [x + .02, y], [x + .8 * Math.cos(a) + .02, y + .8 * Math.sin(a)], [x + .8 * Math.cos(a) - .02, y + .8 * Math.sin(a)]], d + .06) }
  }

  // String course, first floor and entablature run around the wings at the same heights.
  const marcapiano: P2[] = [[0, FASCIA], [.07, FASCIA], [.08, FASCIA + .03], [.1, FASCIA + .15], [.2, FASCIA + .24], [.22, FASCIA + .46], [.4, FASCIA + .58], [.45, FASCIA + .7], [.45, FASCIA + .77], [-.24, PRIMO + .04]]
  modanatura(k, 'cornice', basso, mobile ? [[0, FASCIA], [.07, FASCIA], [.2, FASCIA + .25], [.45, FASCIA + .6], [.45, FASCIA + .77], [-.24, PRIMO + .04]] : marcapiano)
  for (let i = 1; i < alto.length; i++) {
    k.wall('pietra', alto[i - 1], alto[i], PRIMO, GRONDA, -1)
    if (i === 2 || i === 6 || i === 1 || i === 7) k.wall('pietra', basso[i - 1], basso[i], base, PRIMO, -1)
  }
  const zoccolo: P2[] = [[0, PRIMO + .74], [.1, PRIMO + .78], [.13, PRIMO + .86], [.13, PRIMO + .92], [0, PRIMO + .95]]
  const trabeazione: P2[] = [[0, TRABEAZIONE], [.2, TRABEAZIONE], [.2, TRABEAZIONE + .2], [.24, TRABEAZIONE + .21], [.24, TRABEAZIONE + .42], [.29, TRABEAZIONE + .47], [.32, TRABEAZIONE + .57], [.2, TRABEAZIONE + .61], [.2, 285.48], [.27, 285.53], [.34, 285.66], [.38, 285.84], [.4, 286.02], [.78, 286.04], [.8, 286.18], [.9, 286.26], [.94, 286.38], [-.1, GRONDA + .06]]
  modanatura(k, 'cornice', alto, mobile ? [[.2, TRABEAZIONE], [.2, TRABEAZIONE + .5], [.32, TRABEAZIONE + .57], [.2, TRABEAZIONE + .62], [.2, 285.48], [.4, 285.84], [.8, 286.04], [.94, 286.38], [-.1, GRONDA + .06]] : trabeazione)
  modanatura(k, 'cornice', alto, mobile ? [[.06, PRIMO + .74], [.13, PRIMO + .92], [0, PRIMO + .95]] : zoccolo)
  modanatura(k, 'pietra', attico, [[.1, GRONDA], [.1, GRONDA + .5], [0, GRONDA + .56]])

  const corpo = face([-.12, LARGO - .22], [-.12, -LARGO + .22]), ali = [face([RIENTRO - .12, ALA - .22], [RIENTRO - .12, LARGO - .22]), face([RIENTRO - .12, -LARGO + .22], [RIENTRO - .12, -ALA + .22])]
  const lati = [face([RIENTRO - .12, LARGO - .22], [-.12, LARGO - .22]), face([-.12, -LARGO + .22], [RIENTRO - .12, -LARGO + .22])], esterni = [face([-20, ALA - .22], [RIENTRO - .12, ALA - .22]), face([RIENTRO - .12, -ALA + .22], [-20, -ALA + .22])]
  const lesena = (f1: Face, x: number, w = .76) => {
    f1.block('lesena', x, PRIMO + .95, w, TRABEAZIONE - PRIMO - 1.27, .2)
    for (const [y, h, o, d] of [[PRIMO + .93, .1, .12, .28], [PRIMO + 1.03, .08, .08, .26], [PRIMO + 1.11, .09, .05, .23]]) if (near || y < PRIMO + 1) f1.block('cornice', x, y, w + 2 * o, h, d)
    ionico(k, f1, 'cornice', x, TRABEAZIONE - .36, w, .36, .2, near)
  }
  const piedistallo = (f1: Face, x: number, w: number, d = .16) => {
    f1.block('pietra', x, PRIMO, w, .76, d)
    modanatura(k, 'cornice', [f1.at(x - w / 2), f1.at(x - w / 2, d), f1.at(x + w / 2, d), f1.at(x + w / 2)], near ? zoccolo.map(([a, y]) => [a * .7, y] as P2) : [[.02, PRIMO + .76], [.09, PRIMO + .92], [0, PRIMO + .95]])
  }

  // Front of the first floor: four pairs of pilasters on tall pedestals, three arched windows between them.
  for (const x of [-9.08, -3.02, 3.02, 9.08]) {
    for (const s of [-1, 1]) lesena(corpo, x + s * .57)
    corpo.panel('rosso', x, PRIMO + .97, .4, TRABEAZIONE - PRIMO - .97, .012)
    piedistallo(corpo, x, 2.14)
  }
  for (const s of [-1, 1]) corpo.panel('rosso', s * (LARGO - .28), PRIMO + .97, .1, TRABEAZIONE - PRIMO - .97, .012)
  for (const x of archi) {
    const yc = 280.66, r = 1.02
    muroFinestra(k, corpo, x, yc, r, mobile)
    // Sunk field with the red spandrels and the round tablet between them.
    for (const s of [-1, 1]) {
      const curva: P2[] = Array.from({ length: 7 }, (_, i): P2 => { const a = (.28 + .52 * i / 6) * Math.PI / 2; return [s * 1.86 * Math.cos(a), yc + 1.86 * Math.sin(a)] }).filter(q => Math.abs(q[0]) < 1.37)
      const g: P2[] = [[s * 1.37, 283.58], [s * 1.37, yc + Math.sqrt(1.86 ** 2 - 1.37 ** 2)], ...curva, [s * .6, 282.75], [s * .68, 283.15], [s * .62, 283.4], [s * .55, 283.58]]
      corpo.relief('rosso', g.map(([a, y]): P2 => [x + a, y]), .012)
    }
    if (near) {
      cornice(k, corpo, 'cornice', [[x - 1.66, 280.95], [x - 1.66, 283.86], [x + 1.66, 283.86], [x + 1.66, 280.95]], [[0, 0], [.02, .035], [.05, .035], [.07, 0]])
      corpo.oval('pietra', x, 283.13, .64, .64, .03, 24)
    }
    for (const s of [-1, 1]) {
      // Small order that carries the archivolt.
      corpo.block('lesena', x + s * 1.42, PRIMO + .95, .36, 280.3 - PRIMO - .95, .07)
      piedistallo(corpo, x + s * 1.43, .62, .1)
      if (near) modanatura(k, 'cornice', [corpo.at(x + s * 1.42 - .2), corpo.at(x + s * 1.42 - .2, .08), corpo.at(x + s * 1.42 + .2, .08), corpo.at(x + s * 1.42 + .2)], [[0, 280.28], [.03, 280.32], [.03, 280.4], [.08, 280.5], [.1, 280.6], [.1, yc], [0, yc + .02]])
      else corpo.block('cornice', x + s * 1.42, 280.3, .5, .36, .14)
    }
    corpo.block('cornice', x, 277.42, 2.12, .1, .18)
    balaustri(k, corpo, 'cornice', x - 1, x + 1, PRIMO + .06, .64, .1, .29, mobile)
  }
  // Flanks of the portico and wings: one framed window for each red field.
  for (const f1 of lati) {
    f1.panel('rosso', 0, PRIMO + .97, 5, 283.95 - PRIMO - .97, .012)
    finestraNobile(k, f1, 0, mobile, .8)
  }
  for (const [i, f1] of ali.entries()) {
    const s = i ? 1 : -1, w = f1.width, x0 = s * (w / 2 - .56), campo = w - 1.6
    lesena(f1, x0)
    piedistallo(f1, x0, 1.06)
    f1.panel('rosso', -s * .42, PRIMO + .97, campo - .1, 284.1 - PRIMO - .97, .012)
    finestraNobile(k, f1, -s * .1, mobile, 1)
    const sotto = i ? face([RIENTRO, -LARGO], [RIENTRO, -ALA]) : face([RIENTRO, ALA], [RIENTRO, LARGO]), c = -s * .1, vuoti: [number, number, number, number][] = [[c - .82, c + .82, 272.3, 275.1], [c - 1.12, c + 1.12, 266, 271.1]]
    bugnato(k, sotto, -sotto.width / 2, sotto.width / 2, mobile, [], vuoti)
    infisso(k, sotto, c, 272.68, 1.1, 2, .03, 2, 0)
    if (near) cornice(k, sotto, 'cornice', [[c - .55, 272.68], [c - .55, 274.68], [c + .55, 274.68], [c + .55, 272.68]], [[0, 0], [0, .06], [.2, .06], [.22, 0]], true)
    for (const [y, t] of [[273.52, .035], [272.72, .035]]) sotto.block('metallo', c, y, 1.06, t, .16, .13)
    if (near) for (let q = 0; q < 9; q++) sotto.panel('metallo', c - .48 + q * .12, 272.74, .02, .8, .15)
    porta(k, sotto, c, 267.35, 1.4, 2.8, .04, mobile)
    if (near) {
      cornice(k, sotto, 'cornice', [[c - .7, 267.3], [c - .7, 270.15], [c + .7, 270.15], [c + .7, 267.3]], [[0, 0], [0, .08], [.36, .08], [.38, 0]])
      modanatura(k, 'cornice', [sotto.at(c - 1.15), sotto.at(c + 1.15)], [[.03, 270.62], [.1, 270.72], [.2, 270.86], [.24, 271], [0, 271.05]])
    } else sotto.block('cornice', c, 270.7, 2.3, .3, .2)
  }
  for (const f1 of esterni) {
    f1.panel('rosso', 0, PRIMO + .97, 11.2, 284.1 - PRIMO - .97, .012)
    for (const x of [-6, 6]) { lesena(f1, x); piedistallo(f1, x, 1.06) }
    for (const x of [-3.7, 0, 3.7]) finestraNobile(k, f1, x, mobile, 1)
  }
  for (const [a, b] of [[[-20, ALA], [RIENTRO, ALA]], [[RIENTRO, -ALA], [-20, -ALA]]] as [P2, P2][]) bugnato(k, face(a, b), -6.5, 6.5, mobile)
  if (near) for (let i = 1; i < alto.length; i++) {
    // Modillions under the cornice.
    const f1 = facciata(k, alto[i - 1], alto[i], 0), n = Math.round(f1.width / .54)
    for (let q = 0; q <= n; q++) f1.block('cornice', (q / n - .5) * f1.width, 285.86, .22, .17, .72, .3)
  }
  coronamento(k, f, attico, mobile)
  gradinata(k, f, ground, obstacles)
  terrazze(k, f, ground, obstacles, mobile)
}

/** Arched window of the first floor: glazing recessed in the wall, fanlight with six rays, two archivolts. */
function muroFinestra(k: Kit, f: Face, x: number, yc: number, r: number, mobile: boolean) {
  const n = mobile ? 10 : 24
  infisso(k, f, x, 277.52, 2 * r, 280.3 - 277.52, .012, 3, 1.95)
  f.block('infisso', x, 280.34, 2 * r + .1, .3, .1)
  f.relief('vetro', arco(x, yc, r, n), .012)
  for (let i = 1; i < 7; i++) {
    const a = i * Math.PI / 7, c = Math.cos(a), s = Math.sin(a), w = .03
    f.relief('infisso', [[x + .16 * c + w * s, yc + .16 * s - w * c], [x + r * c + w * s, yc + r * s - w * c], [x + r * c - w * s, yc + r * s + w * c], [x + .16 * c - w * s, yc + .16 * s + w * c]], .04)
  }
  f.relief('infisso', arco(x, yc, .18, 8), .045)
  cornice(k, f, 'cornice', arco(x, yc, r, n), mobile ? [[0, .01], [0, .1], [.7, .1], [.72, .01]] : [[0, .01], [0, .07], [.14, .07], [.16, .1], [.34, .1], [.37, .14], [.56, .14], [.6, .2], [.7, .2], [.72, .01]])
}

/** Window of a wing: moulded frame on two consoles, cornice and a broken scroll with a palmette. */
function finestraNobile(k: Kit, f: Face, x: number, mobile: boolean, q: number) {
  const w = 1.22 * q, y0 = 277.72, h = 2.78, y1 = y0 + h
  infisso(k, f, x, y0, w, h, .012, 2, 0)
  if (mobile) {
    f.block('cornice', x, y1 + .1, w + .9, .75, .1)
    for (const s of [-1, 1]) f.block('cornice', x + s * (w / 2 + .2), y0, .36, h + .1, .08)
    f.block('cornice', x, 281.35, w + 1.3, .22, .32)
    f.relief('cornice', [[x - .75 * q, 281.57], [x + .75 * q, 281.57], [x + .3, 281.95], [x, 282.4], [x - .3, 281.95]], .12, 0)
    return
  }
  cornice(k, f, 'cornice', [[x - w / 2, y0], [x - w / 2, y1], [x + w / 2, y1], [x + w / 2, y0]], [[0, .012], [0, .09], [.18, .09], [.2, .12], [.36, .12], [.38, .02]])
  f.panel('cornice', x, y1 + .36, w + .8, .5, .06)
  for (const s of [-1, 1]) {
    f.relief('cornice', [[x + s * (w / 2 + .38), 280.25], [x + s * (w / 2 + .56), 280.25], [x + s * (w / 2 + .6), 281.3], [x + s * (w / 2 + .38), 281.3]], .16, 0)
    f.block('cornice', x + s * (w / 2 + .47), 280.95, .2, .36, .26)
  }
  modanatura(k, 'cornice', [f.at(x - w / 2 - .6), f.at(x + w / 2 + .6)], [[.06, 281.3], [.12, 281.36], [.24, 281.42], [.3, 281.52], [.34, 281.58], [.06, 281.62]])
  for (const s of [-1, 1]) {
    // Scroll: rises from a small eye towards the palmette.
    const via: P2[] = [[.82, 281.66], [.9, 281.74], [.84, 281.84], [.72, 281.8], [.6, 281.72], [.42, 281.78], [.3, 281.95], [.2, 282.05], [.12, 281.95]].map(([a, y]) => [x + s * a * q, y])
    cornice(k, f, 'cornice', s > 0 ? [...via].reverse() : via, [[-.05, .03], [-.03, .13], [.03, .13], [.05, .03]])
  }
  for (const a of [-52, -26, 0, 26, 52]) {
    const t = a * Math.PI / 180, l = .46 - Math.abs(a) * .003, c = Math.cos(t), s = Math.sin(t), w1 = .05
    f.relief('cornice', [[x, 281.95], [x + s * l * .6 + c * w1, 281.95 + c * l * .6 - s * w1], [x + s * l, 281.95 + c * l], [x + s * l * .6 - c * w1, 281.95 + c * l * .6 + s * w1]], .12, .03)
  }
}

/** Parapet of the roof: rosettes on the concave wings, two panels with volutes and the round crest with the arms. */
function coronamento(k: Kit, f: Frame, attico: P2[], mobile: boolean) {
  const y0 = GRONDA + .55, fr = facciata(k, attico[3], attico[4], 0), dietro = facciata(k, attico[4].map((v, i) => v - fr.out[i] * .38) as P2, attico[3].map((v, i) => v - fr.out[i] * .38) as P2, 0), n = mobile ? 14 : 32
  const lastra = (m: string, pts: P2[], d: number, back = -.38) => {
    fr.relief(m, pts, d, back)
    if (back < -.3) dietro.relief(m, pts.map(([x, y]): P2 => [-x, y]), 0)
  }
  for (const s of [-1, 1]) {
    const via: P2[] = [[8.05, ATTICO - .1], [7.2, ATTICO - .09], [6.4, ATTICO - .02], [5.6, ATTICO + .16], [4.8, ATTICO + .4], [4, ATTICO + .66]].map(([x, y]) => [s * x, y]), ord = s > 0 ? [...via].reverse() : via
    lastra('pietra', [[ord[0][0], y0], [ord.at(-1)![0], y0], ...[...ord].reverse()], 0)
    cornice(k, fr, 'cornice', ord, [[-.16, 0], [-.14, .05], [-.04, .05], [0, .09], [.07, .09], [.09, -.42]])
    fr.panel('pietra', s * 6, y0, 4.1, .1, .05)
    for (const [x, y, r] of [[7.64, 287.38, .33], [6.74, 287.38, .35], [5.72, 287.42, .42], [4.6, 287.5, .5]]) {
      if (mobile) { fr.oval('pietra', s * x, y, r, r, .03, 8); fr.oval('rosso', s * x, y, r * .4, r * .4, .04, 6) }
      else rosone(k, fr, s * x, y, r)
    }
    if (!mobile) for (const [x, y, h] of [[8, 287.38, .2], [7.18, 287.39, .24], [6.26, 287.41, .26], [5.17, 287.46, .3], [4.12, 287.5, .3]]) for (const q of [-1, 1]) {
      // Three-sided openings where two circles meet.
      const base = y + q * (h + .1)
      fr.relief('rosso', [[s * x - h * .62, base], [s * x + h * .62, base], [s * x, y + q * .06]], .012)
    }
    // End piers, each with its own cap, and the panel that carries the volute.
    for (const [x, w] of [[9.7, 1.12], [8.55, 1.02]]) {
      fr.block('pietra', s * x, y0 - .02, w, ATTICO - y0, .06, -.42)
      modanatura(k, 'cornice', [fr.at(s * x - w / 2, -.42), fr.at(s * x - w / 2, .06), fr.at(s * x + w / 2, .06), fr.at(s * x + w / 2, -.42)], [[0, ATTICO - .12], [.06, ATTICO - .06], [.06, ATTICO + .04], [-.1, ATTICO + .05]])
      k.cap('cornice', fr.footprint(s * x, w, .06, -.42), ATTICO + .05)
    }
    fr.block('pietra', s * 3.05, y0 - .02, 2, 288.8 - y0, .08, -.42)
    fr.panel('rosso', s * 3, 287.22, 1.42, 1.12, .09)
    if (mobile) { fr.oval('pietra', s * 3, 287.78, .68, .5, .1, 10); fr.oval('rosso', s * 3, 287.78, .3, .2, .11, 6) }
    else rosone(k, fr, s * 3, 287.78, .68, .5, .1, 8)
    modanatura(k, 'cornice', [fr.at(s * 3.05 - 1, -.42), fr.at(s * 3.05 - 1, .08), fr.at(s * 3.05 + 1, .08), fr.at(s * 3.05 + 1, -.42)], [[0, 288.66], [.05, 288.72], [.08, 288.8], [.08, 288.86], [-.1, 288.88]])
    k.cap('cornice', fr.footprint(s * 3.05, 2, .08, -.42), 288.88)
    const voluta: P2[] = [[3.75, 288.88], [3.4, 288.93], [3, 289.12], [2.68, 289.38], [2.36, 289.52], [2.08, 289.45], [1.95, 289.2], [2, 288.88]].map(([x, y]) => [s * x, y])
    lastra('cornice', s > 0 ? voluta : [...voluta].reverse(), .02, -.32)
    if (!mobile) {
      const spira: P2[] = Array.from({ length: 22 }, (_, i): P2 => { const a = (100 - i * 26) * Math.PI / 180, r = .3 - i * .0125; return [s * (2.27 - r * Math.cos(a)), 289.18 + r * Math.sin(a)] })
      cornice(k, fr, 'cornice', s > 0 ? spira : [...spira].reverse(), [[-.035, .02], [-.02, .07], [.02, .07], [.035, .02]])
      const [x, z] = fr.at(s * 3.9, -.15)
      liscio(k, 'cornice', [x, z], 288.88, [[0, 0], [.07, 0], [.06, .05], [.13, .11], [.15, .19], [.12, .27], [0, .32]], 10)
    }
  }
  const campo: P2[] = [[-1.92, y0], [1.92, y0], ...arco(0, 288.3, 1.92, n, 0, 180, 1.92)]
  lastra('pietra', campo, .1)
  fr.relief('rosso', [[-1.8, y0 + .03], [1.8, y0 + .03], ...arco(0, 288.3, 1.78, n, 0, 180)], .11)
  cornice(k, fr, 'cornice', [[-1.8, y0], ...arco(0, 288.3, 1.8, n), [1.8, y0]], [[-.06, .1], [-.02, .17], [.08, .17], [.14, .23], [.18, .23], [.2, -.4]])
  // Arms of the city: seven hills on a white field, under a mural crown.
  const scudo: P2[] = [[-.56, 289.62], [-.56, 288.25], [-.4, 287.95], [0, 287.78], [.4, 287.95], [.56, 288.25], [.56, 289.62]]
  if (mobile) {
    fr.relief('cornice', [...scudo].map(([x, y]): P2 => [x * 1.16, 288.7 + (y - 288.7) * 1.1]), .16, .1)
    fr.relief('infisso', scudo, .17)
    fr.relief('verde', [[-.54, 288.75], [-.54, 288.25], [-.4, 287.97], [0, 287.8], [.4, 287.97], [.54, 288.25], [.54, 288.75], [.3, 288.9], [0, 289.1], [-.3, 288.9]], .18)
  }
  const corona1 = fr.at(0, -.05), torri = mobile ? 6 : 18
  k.add('metallo', cilindro(.68, .6, .34, torri), traslata(corona1, 290.36)); k.add('metallo', cilindro(.72, .72, .06, torri), traslata(corona1, 290.54))
  for (let i = 0; i < 9; i++) {
    const a = i * 2 * Math.PI / 9, [x, z] = [corona1[0] + .66 * Math.sin(a), corona1[1] + .66 * Math.cos(a)]
    if (!mobile || i % 2) { k.add('metallo', cilindro(.035, .05, .26, 5), traslata([x, z], 290.68)); if (!mobile) k.add('metallo', cilindro(.075, .06, .09, 6), traslata([x, z], 290.84)) }
  }

  // Straight parapets of flanks and wings.
  for (let i = 1; i < attico.length; i++) {
    if (i === 4) continue
    const f1 = facciata(k, attico[i - 1], attico[i], 0), w = f1.width, retro = facciata(k, attico[i].map((v, q) => v - f1.out[q] * .36) as P2, attico[i - 1].map((v, q) => v - f1.out[q] * .36) as P2, 0)
    f1.panel('pietra', 0, y0, w, ATTICO - .1 - y0, 0); retro.panel('pietra', 0, y0, w, ATTICO - .1 - y0, 0)
    modanatura(k, 'cornice', [attico[i - 1], attico[i]], [[0, ATTICO - .2], [.05, ATTICO - .15], [.07, ATTICO - .06], [-.42, ATTICO - .05]])
    const ala = i === 2 || i === 6, capo = ala ? (i === 2 ? -1 : 1) : 0, da = -w / 2 + (capo < 0 ? 1.2 : .3), a = w / 2 - (capo > 0 ? 1.2 : .3), c = Math.max(1, Math.round((a - da) / .9)), passo = (a - da) / c
    if (ala) f1.block('pietra', capo * (w / 2 - .5), y0 - .02, 1, ATTICO + .08 - y0, .06, -.4)
    for (let q = 0; q < c; q++) {
      const x = da + (q + .5) * passo
      if (mobile) f1.oval('pietra', x, y0 + .47, .41, .41, .03, 8)
      else rosone(k, f1, x, y0 + .47, .38)
      if (!mobile && q) for (const t of [-1, 1]) f1.relief('rosso', [[x - passo / 2 - .15, y0 + .47 + t * .36], [x - passo / 2 + .15, y0 + .47 + t * .36], [x - passo / 2, y0 + .47 + t * .08]], .01)
    }
  }
}

/** Pierced rosette: an outer ring and a clover of bent bars, in front of the red ground. */
function rosone(k: Kit, f: Face, x: number, y: number, rx: number, ry = rx, d = .02, petali = 4) {
  const giro = (q: number, n: number): P2[] => Array.from({ length: n }, (_, i): P2 => [x + rx * q * Math.cos(2 * Math.PI * i / n), y + ry * q * Math.sin(2 * Math.PI * i / n)])
  const w = .17 * Math.min(rx, ry)
  f.relief('rosso', giro(.88, 20), d - .006)
  cornice(k, f, 'cornice', giro(.92, 20).reverse(), [[-1.3 * w, d], [-1.1 * w, d + .05], [.5 * w, d + .05], [.7 * w, d]], true)
  const n = petali * 8, trifoglio: P2[] = Array.from({ length: n }, (_, i): P2 => {
    const a = 2 * Math.PI * (i + .5) / n, q = .5 + .2 * Math.cos(petali * a), t = a - .3 / petali * 4 * .5 * Math.sin(2 * petali * a) * .5
    return [x + rx * q * Math.cos(t), y + ry * q * Math.sin(t)]
  })
  cornice(k, f, 'cornice', trifoglio.reverse(), [[-.55 * w, d], [-.4 * w, d + .045], [.4 * w, d + .045], [.55 * w, d]], true)
}

/** Eight dark steps up to the landing of the vases, then four of travertine between the piers. The two pink blocks at the ends carry the lamps. */
function gradinata(k: Kit, f: Frame, ground: Ground, obstacles: Obstacle[]) {
  const base = (x: number, z: number) => ground(x, z) - 1.2, PIANEROTTOLO = 1.15, PEDATA = .29
  const gradino = (m: string, u0: number, u1: number, v0: number, v1: number, y: number) => {
    const ring = f.rect(u0, u1, v0, v1)
    k.walls(m, ring, base, y - .05); k.cap(m, ring, y)
    k.band('alzata', ring, y - .05, y, .018)
    obstacles.push({ ring, top: y, tread: true })
  }
  gradino('gradini', -.12, PIANEROTTOLO, -7.92, 7.92, PIANO)
  for (let i = 1; i < 8; i++) gradino('gradini', PIANEROTTOLO + (i - 1) * PEDATA, PIANEROTTOLO + i * PEDATA, -7.92, 7.92, PIANO - i * ALZATA)
  for (const v of campate) for (let i = 1; i < 4; i++) gradino('pavimento', -.12 - i * .28, -.12 - (i - 1) * .28, v - luce, v + luce, PIANO + i * ALZATA)
  for (const s of [-1, 1]) {
    const ring = f.rect(-.02, 3.05, ...(s > 0 ? [7.92, 10.75] : [-10.75, -7.92]) as [number, number])
    k.walls('muretto', ring, base, PIANO - .06)
    k.band('alzata', ring, PIANO - .06, PIANO, .03); k.cap('pavimento', ring, PIANO)
    obstacles.push({ ring, top: PIANO })
  }
}

/** Terrace walls with pink panels under a balustrade, and the ramps that climb to them behind a low wall. */
function terrazze(k: Kit, f: Frame, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const base = (x: number, z: number) => ground(x, z) - 1.2, p = (u: number, v: number) => f.p2(u, v)
  for (const s of [-1, 1]) {
    // Low wall and ramp. The heights follow the photographs, the far end is the ground of the survey.
    const profilo: [number, number][] = s > 0 ? [[10.75, 267.2], [16.4, 267.1], [22.5, 266.92], [26, 266.6], [28.8, 266.2]] : [[10.75, 267.05], [15.5, 266.88], [19.1, 266.33], [22.75, 265.77]]
    for (let i = 1; i < profilo.length; i++) {
      const [v0, y0] = profilo[i - 1], [v1, y1] = profilo[i], a = p(-.3, s * v0), b = p(-.3, s * v1), c = p(-.62, s * v1), d = p(-.62, s * v0), top = (q: P2, y: number): P3 => [q[0], y, q[1]]
      const lato = (m: string, q: P2, r: P2, yq: number, yr: number, out: P2) => k.face(m, [out[0], 0, out[1]], [q[0], base(...q), q[1]], [r[0], base(...r), r[1]], top(r, yr), top(q, yq))
      const avanti: P2 = [p(1, 0)[0] - p(0, 0)[0], p(1, 0)[1] - p(0, 0)[1]]
      lato('muretto', a, b, y0, y1, avanti); lato('muretto', d, c, y0, y1, [-avanti[0], -avanti[1]])
      if (i === profilo.length - 1) lato('muretto', b, c, y1, y1, [s * (p(0, 1)[0] - p(0, 0)[0]), s * (p(0, 1)[1] - p(0, 0)[1])])
      k.face('pavimento', [0, 1, 0], top(a, y0 + .002), top(b, y1 + .002), top(c, y1 + .002), top(d, y0 + .002))
      obstacles.push({ ring: [a, b, c, d], top: Math.max(y0, y1) })
    }
    const fine = s > 0 ? 29.5 : 27.5, alto = (v: number) => { let i = 1; while (i < profilo.length - 1 && profilo[i][0] < v) i++; const [a, b] = [profilo[i - 1], profilo[i]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]) }
    const stazioni = s > 0 ? [10.6, 13.5, 16.4, 20, 23.5, 26.5, fine] : [10.6, 13.5, 16.4, 19, 21.5, 24.5, fine]
    const quota = (u: number, v: number): P3 => {
      const [x, z] = p(u, s * v), suolo = ground(x, z), cala = Math.min(1, Math.max(0, (v - (s > 0 ? 23 : 16)) / (fine - (s > 0 ? 23 : 16)))), davanti = alto(Math.min(v, profilo.at(-1)![0])) - .04
      const piena = davanti + (Math.max(267.35, suolo) - davanti) * Math.min(1, (-.62 - u) / 5)
      return [x, (suolo + .03) * cala + Math.max(suolo + .03, piena) * (1 - cala), z]
    }
    for (let i = 1; i < stazioni.length; i++) {
      const us = [-.62, -3.5, -7, ...(stazioni[i] > 16.5 ? [-9] : [])]
      for (let j = 1; j < us.length; j++) {
        const [a, b, c, d] = [quota(us[j - 1], stazioni[i - 1]), quota(us[j - 1], stazioni[i]), quota(us[j], stazioni[i]), quota(us[j], stazioni[i - 1])]
        k.walkable('selciato', obstacles, a, b, c); k.walkable('selciato', obstacles, a, c, d)
      }
    }
  }
  // Left: 10 m of terrace beside the theatre. Right: the same, then a lower stretch as far as the library.
  const tratti: { u: number, v: [number, number], porta?: number, pannelli: [number, number][], piede: number, fascia: number, vasi: number[] }[] = [
    { u: -7.9, v: [16.4, 27.2], porta: 17.85, pannelli: [[19.7, 21.35], [22.15, 23.8], [24.6, 26.25]], piede: 269.05, fascia: 272.75, vasi: [18.9, 21.75, 24.2, 26.8] },
    { u: -9, v: [-29.1, -16.4], porta: -17.7, pannelli: [[-21.25, -19.6], [-23.7, -22.05], [-26.05, -24.45], [-28.5, -26.9]], piede: 268.9, fascia: 273.55, vasi: [-19.1, -21.6, -24.1, -26.5, -28.8] },
    { u: -9.05, v: [-35.3, -29.1], pannelli: [[-30.05, -29.3], [-32.4, -30.75], [-34.75, -33.1]], piede: 268.7, fascia: 273.1, vasi: [-30.4, -32.8, -35] },
  ]
  for (const { u, v, porta: arcoV, pannelli, piede, fascia, vasi } of tratti) {
    const f1 = facciata(k, p(u, v[1]), p(u, v[0]), 0), m = (v[0] + v[1]) / 2, x = (q: number) => m - q, w = v[1] - v[0], ring = f.rect(u - .6, u, ...v)
    k.walls('terrazza', ring, base, fascia); k.cap('terrazza', ring, fascia)
    modanatura(k, 'terrazza', [p(u - .6, v[1]), p(u, v[1]), p(u, v[0]), p(u - .6, v[0])], [[0, fascia - .3], [.05, fascia - .26], [.05, fascia - .14], [.16, fascia - .05], [.18, fascia + .05], [-.1, fascia + .08]])
    for (const [a, b] of pannelli) {
      f1.panel('rosaTerrazza', x((a + b) / 2), piede, b - a, fascia - .75 - piede, .012)
      if (!mobile) cornice(k, f1, 'terrazza', [[x(b), piede], [x(b), fascia - .75], [x(a), fascia - .75], [x(a), piede]], [[-.01, 0], [0, .035], [.14, .035], [.15, 0]], true)
    }
    if (arcoV !== undefined) {
      const c = x(arcoV), y = 267.45
      f1.panel('rosaTerrazza', c, y, 2.1, fascia - .75 - y, .012)
      f1.relief('buio', centinato(c, y, 1.66, 3.5, mobile ? 8 : 16), .02)
      if (!mobile) {
        for (let i = 0; i < 12; i++) f1.panel('metallo', c - .76 + i * .138, y, .022, 2.72, .05)
        for (const q of [y + .1, y + 2.68]) f1.panel('metallo', c, q, 1.64, .05, .055)
        for (let i = 1; i < 12; i++) { const a = i * Math.PI / 12; f1.relief('metallo', [[c + .1 * Math.cos(a), y + 2.7 + .1 * Math.sin(a)], [c + .82 * Math.cos(a) + .012, y + 2.7 + .78 * Math.sin(a)], [c + .82 * Math.cos(a) - .012, y + 2.7 + .78 * Math.sin(a)]], .05) }
      }
    }
    // Balustrade between short piers.
    const alzo = fascia + .07, h = .66, n = Math.max(1, Math.round(w / 2.5)), passo = w / n
    for (let i = 0; i <= n; i++) f1.block('terrazza', Math.min(w / 2 - .17, Math.max(-w / 2 + .17, -w / 2 + i * passo)), alzo, .34, h, -.02, -.34)
    f1.block('terrazza', 0, alzo + h, w, .13, .04, -.4)
    for (let i = 0; i < n; i++) balaustri(k, f1, 'terrazza', -w / 2 + i * passo + .2, -w / 2 + (i + 1) * passo - .2, alzo, h, -.18, .22, mobile)
    if (!mobile) for (const q of vasi) {
      const at = f1.at(x(q), -.18)
      liscio(k, 'coccio', at, alzo + h + .13, [[0, 0], [.13, 0], [.19, .26], [.21, .27], [.21, .33], [.17, .33], [.16, .28], [0, .28]], 10)
    }
    obstacles.push({ ring: f.rect(u - .8, u + .2, v[0] - .2, v[1] + .2), top: alzo + h + .13 })
  }
}

const cilindro = (alto: number, basso: number, h: number, n: number) => new THREE.CylinderGeometry(alto, basso, h, n)
const traslata = ([x, z]: P2, y: number) => new THREE.Matrix4().makeTranslation(x, y, z)
