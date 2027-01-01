import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import { accendi } from '../../lampade.ts'
import { facciata } from '../facciata.ts'
import { statua } from '../figura.ts'
import { frame, type Frame, type Kit, type P2, type P3 } from '../kit.ts'
import { barra, cornice, liscio, modanatura, scosta } from '../profili.ts'
import { PIANO } from './fronte.ts'
import { italia } from './italia.ts'
import { telesio } from './telesio.ts'

const giro = (f: Frame, r: number, n: number, da = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = da - 2 * Math.PI * i / n; return f.p2(r * Math.cos(a), r * Math.sin(a)) })
// Left to right seen from outside.
const quadro = (f: Frame, a: number, b = a): P2[] => [f.p2(a, b), f.p2(a, -b), f.p2(-a, -b), f.p2(-a, b)]

function colloca(parti: THREE.BufferGeometry[], name: string, f: Frame, y: number) {
  const group = statua(parti, name), z = f.p2(1, 0), o = f.p2(0, 0)
  // +Z of the figure looks along u.
  const m = new THREE.Matrix4().makeRotationY(Math.atan2(z[0] - o[0], z[1] - o[1])).setPosition(o[0], y, o[1])
  for (const mesh of group.children as THREE.Mesh[]) mesh.geometry.applyMatrix4(m)
  return group
}

/** Bernardino Telesio on his stepped granite base, and Italy for the men of the 1844 rising. Heights and widths from the photographs, see docs/places/rendano.md. */
export function monuments(k: Kit, theatre: Frame, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const object = new THREE.Group(), base = (x: number, z: number) => ground(x, z) - 1
  const lastra = (m: string, ring: P2[], y0: number | typeof base, y1: number) => { k.walls(m, ring, y0, y1); k.cap(m, ring, y1) }
  {
    const f = frame(...theatre.p2(25.3, .1), 52), suolo = Math.max(...quadro(f, 2.45).map(p => ground(...p)))
    const y = (h: number) => suolo + h
    // Each side of the lowest step has a lower tread cut into its middle.
    const croce: P2[] = [], a = 2.45, b = .96, c = 1.85
    for (const [s, t] of [[1, 0], [0, -1], [-1, 0], [0, 1]]) for (const [d, q] of [[a, a], [a, b], [c, b], [c, -b], [a, -b]]) croce.push(f.p2(s * d - t * q, t * d + s * q))
    lastra('granito', croce, base, y(.55))
    for (const [s, t] of [[1, 0], [0, -1], [-1, 0], [0, 1]]) {
      const p = (d: number, q: number) => f.p2(s * d - t * q, t * d + s * q), ring = [p(a, b), p(a, -b), p(c, -b), p(c, b)]
      lastra('granito', ring, base, y(.33))
    }
    for (const [r, h0, h1] of [[1.83, .3, .9], [1.41, .8, 1.21]]) lastra('granito', quadro(f, r), y(h0), y(h1))
    lastra('granito', quadro(f, 1), y(1.2), y(1.48)); lastra('granito', quadro(f, .98), y(1.48), y(1.8))
    modanatura(k, 'granito', quadro(f, .82), [[.16, y(1.8)], [.12, y(1.85)], [.02, y(1.88)], [0, y(1.9)]], true)
    lastra('granito', quadro(f, .82), y(1.86), y(3.15)); lastra('granito', quadro(f, .865), y(3.15), y(3.46))
    k.cap('granito', quadro(f, .865), y(3.15), [], true)
    lastra('bronzoScuro', quadro(f, .83), y(3.46), y(3.6))
    // Joints of the granite blocks and the reliefs in bronze on the two sides.
    for (let i = 0; i < 4; i++) {
      const q = quadro(f, .82), f1 = facciata(k, q[i], q[(i + 1) % 4], 0), q2 = quadro(f, .865), f2 = facciata(k, q2[i], q2[(i + 1) % 4], 0)
      f2.panel('giunto', 0, y(3.15), .012, .31, .004)
      if (i % 2 === 0) { if (!i && !mobile) scritta(f1, y(2.52)); continue }
      f1.panel('bronzoScuro', 0, y(2.12), 1.12, .92, .02)
      if (mobile) continue
      // Standing figures in low relief: their legends are not readable in the photographs.
      for (let j = 0; j < 7; j++) {
        const x = -.45 + j * .15, h = .62 + .07 * Math.sin(j * 2.4), d = .035 + .012 * (j % 2)
        f1.relief('bronzo', [[x - .055, y(2.14)], [x + .055, y(2.14)], [x + .065, y(2.14) + h * .72], [x + .03, y(2.14) + h * .84], [x - .03, y(2.14) + h * .84], [x - .065, y(2.14) + h * .7]], d, .02)
        f1.oval('bronzo', x + .01 * (j % 3 - 1), y(2.14) + h * .93, .035, .045, d + .006, 8)
      }
      cornice(k, f1, 'bronzo', [[-.56, y(2.12)], [-.56, y(3.04)], [.56, y(3.04)], [.56, y(2.12)]], [[-.03, .02], [-.02, .045], [.01, .045], [.02, .0]], true)
    }
    object.add(colloca(telesio(mobile), 'Bernardino Telesio', f, y(3.63)))
    // The quill, too thin for the sampled bronze.
    if (!mobile) {
      const at = (x: number, h: number, z: number) => f.p3(z, y(3.63) + h, -x), n = f.p3(1, 0, 0).map((v, i) => v - f.p3(0, 0, 0)[i]) as P3
      for (const s of [1, -1]) k.face('bronzo', n.map(v => v * s) as P3, at(-.585, 1.5, .33), at(-.575, 1.5, .33), at(-.6, 1.72, .36), at(-.655, 1.86, .37), at(-.64, 1.7, .355))
    }
    obstacles.push({ ring: quadro(f, 2.45), top: y(1.2) }, { ring: quadro(f, 1), top: y(5.6) })
  }
  {
    const f = frame(296.2, 348.2, 52), y0 = Math.max(...giro(f, 3.5, 8).map(p => ground(...p))) + .12, y = (h: number) => y0 + h, ottagono = (r: number) => giro(f, r / Math.cos(Math.PI / 8), 8, Math.PI / 8)
    k.prism('pietraChiara', ottagono(3.5), base, y0)
    for (const [r, h] of [[2.45, .28], [2.05, .56], [1.65, .84]]) lastra('marmo', ottagono(r), y(h - .29), y(h))
    lastra('marmo', quadro(f, 1), y(.84), y(1.12)); lastra('marmo', quadro(f, .95), y(1.12), y(1.74))
    modanatura(k, 'marmo', quadro(f, .84), [[.11, y(1.74)], [.13, y(1.8)], [.1, y(1.86)], [.02, y(1.9)], [0, y(1.95)]], true)
    lastra('marmo', quadro(f, .84), y(1.7), y(3.72))
    k.walls('marmoVecchio', quadro(f, .66), y(3.7), y(4.12)); k.cap('marmoVecchio', quadro(f, .66), y(4.12))
    modanatura(k, 'marmoVecchio', quadro(f, .63), [[0, y(4.12)], [0, y(4.38)], [-.08, y(4.5)]], true); k.cap('marmoVecchio', quadro(f, .55), y(4.5))
    lastra('marmo', quadro(f, .53), y(4.5), y(4.68))
    const lati = quadro(f, .84)
    for (let i = 0; i < 4; i++) {
      // A tablet with a pointed head stands out from each face.
      const f1 = facciata(k, lati[i], lati[(i + 1) % 4], 0), f2 = facciata(k, scosta(lati, .11, true)[i], scosta(lati, .11, true)[(i + 1) % 4], 0)
      f1.relief('marmo', [[-.52, y(1.95)], [.52, y(1.95)], [.52, y(3.76)], [0, y(3.9)], [-.52, y(3.76)]], .07, 0)
      f2.panel('marmo', 0, y(1.14), 1.24, .56, .05)
      f2.block('marmo', 0, y(1.7), 1.26, .13, .09)
      if (!mobile && !i) for (let r = 0; r < 12; r++) f1.panel('scritta', 0, y(3.42) - r * .075, [.36, .26, .72, .32, .56, .34, .86, .48, .62, .7, .92, .2][r], .02, .074)
    }
    object.add(colloca(italia(mobile), 'Italia', f, y(4.7)))
    cancello(k, f, y0, mobile)
    obstacles.push({ ring: ottagono(3.5), top: y(1.05) }, { ring: ottagono(1), top: y(8.2) })
  }
  arredo(k, theatre, mobile)
  return object
}

/** «A TELESIO», cut in the granite in two lines, as straight strokes. */
function scritta(f: ReturnType<typeof facciata>, y: number) {
  const segni: Record<string, [number, number, number, number][]> = {
    A: [[0, 0, .5, 1], [.5, 1, 1, 0], [.22, .4, .78, .4]], T: [[.5, 0, .5, 1], [0, 1, 1, 1]], E: [[0, 0, 0, 1], [0, 1, .8, 1], [0, .5, .65, .5], [0, 0, .8, 0]], L: [[0, 0, 0, 1], [0, 0, .8, 0]],
    S: [[.9, .85, .5, 1], [.5, 1, .1, .78], [.1, .78, .85, .3], [.85, .3, .5, 0], [.5, 0, .05, .15]], I: [[.5, 0, .5, 1]], O: [[.5, 1, .95, .5], [.95, .5, .5, 0], [.5, 0, .05, .5], [.05, .5, .5, 1]],
  }
  const riga = (testo: string, y0: number, h: number, passo: number) => [...testo].forEach((c, i) => {
    const x0 = (i - testo.length / 2 + .15) * passo, w = h * .72
    for (const [a, b, u, v] of segni[c]) {
      const p: P2 = [x0 + a * w, y0 + b * h], q: P2 = [x0 + u * w, y0 + v * h], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n: P2 = [-(q[1] - p[1]) / l * .008, (q[0] - p[0]) / l * .008]
      f.relief('scritta', [[p[0] - n[0], p[1] - n[1]], [q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]], .004)
    }
  })
  riga('A', y + .26, .14, .16); riga('TELESIO', y, .14, .165)
}

/** Iron railing with scrolls and lozenges between octagonal posts. */
function cancello(k: Kit, f: Frame, y0: number, mobile: boolean) {
  const ring = giro(f, 3.35 / Math.cos(Math.PI / 8), 8, Math.PI / 8)
  ring.forEach((a, i) => {
    const f1 = facciata(k, a, ring[(i + 1) % 8], 0), w = f1.width - .16
    liscio(k, 'ferro', a, y0, [[.09, 0], [.09, .16], [.065, .2], [.065, .9], [.09, .95], [.09, 1.02], [.03, 1.08], [0, 1.09]], mobile ? 5 : 8)
    for (const h of [.1, .32, .78, .98]) f1.block('ferro', 0, y0 + h, w, .022, .015, -.015)
    const n = mobile ? 7 : 15
    for (let j = 1; j < n; j++) f1.panel('ferro', -w / 2 + j * w / n, y0 + .32, .016, .46, 0)
    if (mobile) return
    for (const h of [.11, .8]) for (let j = 0; j < 4; j++) {
      const c = -w / 2 + (j + .5) * w / 4, l = w / 8
      cornice(k, f1, 'ferro', [[c - .05, h + y0 + .09], [c, h + y0 + .17], [c + .05, h + y0 + .09], [c, h + y0 + .01]], [[-.007, 0], [.007, 0]], true)
      for (const s of [-1, 1]) {
        const via: P2[] = [[.05, .09], [.11, .15], [.19, .16], [.25, .12], [.24, .06], [.18, .05], [.17, .1]].map(([x, h1]) => [c + s * x * l / .27, y0 + h + h1])
        cornice(k, f1, 'ferro', s > 0 ? via : [...via].reverse(), [[-.007, 0], [.007, 0]])
      }
    }
  })
}

/** Two cast-iron lamps with a tall lantern and three on scrolled arms, and four bowls with agaves, on the landing of the steps. */
function arredo(k: Kit, f: Frame, mobile: boolean) {
  const lanterna = ([x, z]: P2, y: number) => {
    const q = (r: number, h: number, i: number): P3 => [x + r * Math.cos(i * Math.PI / 3), y + h, z + r * Math.sin(i * Math.PI / 3)]
    for (let i = 0; i < 6; i++) {
      const a = (i + .5) * Math.PI / 3, out = (r: number, h: number): P3 => [r * Math.cos(a), h, r * Math.sin(a)]
      k.face('lume', out(1, -.3), q(.1, .06, i), q(.1, .06, i + 1), q(.165, .42, i + 1), q(.165, .42, i))
      k.face('ghisa', out(1, 2), q(.2, .42, i), q(.2, .42, i + 1), q(.09, .54, i + 1), q(.09, .54, i))
      k.face('ghisa', [0, -1, 0], q(.2, .42, i), q(.2, .42, i + 1), q(.1, .42, i + 1), q(.1, .42, i))
      if (!mobile) barra(k, 'ghisa', [q(.103, .05, i), q(.17, .43, i)], .009, 4, 1)
    }
    liscio(k, 'ghisa', [x, z], y, [[.02, -.06], [.06, -.02], [.11, .03], [.11, .06], [0, .06]], mobile ? 5 : 8)
    liscio(k, 'ghisa', [x, z], y + .52, [[.09, 0], [.07, .06], [.08, .09], [.03, .14], [0, .16]], mobile ? 5 : 8)
  }
  for (const s of [-1, 1]) {
    const c = f.p2(1.5, s * 9.35), y = PIANO
    liscio(k, 'ghisa', c, y, mobile ? [[.26, 0], [.24, .2], [.17, .95], [.1, 1], [.15, 1.4], [.06, 1.75], [.05, 3], [.07, 3.05], [.05, 3.45]]
      : [[.28, 0], [.28, .1], [.25, .14], [.24, .3], [.2, .34], [.18, .8], [.23, .86], [.23, .94], [.12, 1], [.09, 1.08], [.13, 1.2], [.16, 1.36], [.13, 1.52], [.08, 1.6], [.11, 1.65], [.07, 1.72], [.058, 1.9], [.05, 2.6], [.08, 2.66], [.055, 2.74], [.06, 2.9], [.11, 3], [.1, 3.1], [.05, 3.16], [.07, 3.3], [.05, 3.4]], mobile ? 6 : 12)
    lanterna(c, y + 3.45)
    for (let i = 0; i < 3; i++) {
      const a = (52 + 60 + 120 * i) * Math.PI / 180, p = (r: number, h: number): P3 => [c[0] + r * Math.sin(a), y + h, c[1] - r * Math.cos(a)]
      barra(k, 'ghisa', [p(.04, 3.02), p(.2, 3.12), p(.36, 3.02), p(.44, 2.8), p(.58, 2.66), p(.72, 2.7), p(.74, 2.82)], t => .034 - .012 * t, mobile ? 4 : 7, mobile ? 6 : 18)
      if (!mobile) barra(k, 'ghisa', [p(.2, 3.1), p(.3, 2.98), p(.24, 2.86), p(.15, 2.92), p(.2, 3)], .014, 5, 12)
      lanterna([p(.74, 0)[0], p(.74, 0)[2]], y + 2.86)
    }
    accendi('globe', [c[0], y + 3.6, c[1]], { radius: 16 })
  }
  for (const v of [-9.75, -3.3, 3.2, 9.75]) {
    const at = f.p2(Math.abs(v) > 5 ? .62 : .58, v)
    liscio(k, 'ciotola', at, PIANO, [[0, 0], [.24, 0], [.22, .07], [.3, .12], [.43, .3], [.46, .42], [.5, .44], [.5, .48], [.43, .48], [0, .4]], mobile ? 8 : 20)
    const n = mobile ? 7 : 16
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, l = .3 + .2 * ((i * 7) % 5) / 4, alto = .72 + .14 * ((i * 3) % 4) / 3 - .25 * i / n, c = Math.cos(a), s = Math.sin(a), w = .035
      const radice = (e: number): P3 => [at[0] + c * .05 - s * e, PIANO + .42, at[1] + s * .05 + c * e], mezzo = (e: number): P3 => [at[0] + c * l * .55 - s * e, PIANO + .42 + alto * .42, at[1] + s * l * .55 + c * e], punta: P3 = [at[0] + c * l * (i % 3 ? .9 : 1.2), PIANO + .42 + alto * .72, at[1] + s * l * (i % 3 ? .9 : 1.2)]
      for (const q of [1, -1]) {
        k.face('agave', [-c * .6 * q, q, -s * .6 * q], radice(-w), radice(w), mezzo(w * 1.2), mezzo(-w * 1.2))
        k.face('agave', [-c * .6 * q, q, -s * .6 * q], mezzo(-w * 1.2), mezzo(w * 1.2), punta)
      }
    }
  }
}
