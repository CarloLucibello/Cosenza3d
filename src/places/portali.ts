import * as THREE from 'three'
import { localPhoto } from './foto.ts'
import type { P2, P3 } from './kit.ts'
import { scosta, type Face } from './profili.ts'

const LATO = 2048, ALTO = 2048
/** Pieces of scripts/materiali/portali.mjs, in pixels of the board: x, y, width, height. */
export const riquadri = {
  'paola-porta': [4, 4, 248, 504],
  'paola-lunetta': [4, 516, 248, 120],
  'duomo-capitelli': [260, 516, 448, 364],
  'duomo-acanto': [716, 516, 96, 152],
  'vergini-porta': [512, 4, 340, 500],
  'vergini-portale': [1028, 4, 780, 1000],
  'vergini-ovoli': [1816, 4, 44, 461],
  'vergini-foglie': [1868, 4, 44, 461],
  'vergini-catalano': [4, 1028, 650, 880],
  'assisi-fregio': [664, 1028, 1376, 364],
  'assisi-finestra': [664, 1400, 264, 450],
  'domenico-rosone': [936, 1400, 640, 640],
  'domenico-portale': [1584, 1400, 460, 636],
} as const
export type Riquadro = keyof typeof riquadri

/** A point of a piece, from its top left corner (0, 0) to the bottom right one (1, 1), on the board. */
export const sulla = (nome: Riquadro, u: number, v: number): [number, number] => { const [x, y, w, h] = riquadri[nome]; return [(x + u * w) / LATO, 1 - (y + v * h) / ALTO] }

const area = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
/** The triangles of a flat shape, counter-clockwise. */
const piano = (p: P2[]) => THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(...q)), []).map(t => { const [a, b, c] = t.map(i => p[i]); return area([a, b, c]) > 0 ? [a, b, c] : [a, c, b] })
/** A photograph straightened on the plane of a wall: what it covers, and where it was taken from (across, height, metres from the wall). */
export interface Veduta { nome: Riquadro, x0: number, x1: number, y0: number, y1: number, occhio: P3 }

/** Straightened photographs laid on a wall, for computers only. Every place has one mesh, whatever the number of pieces. */
export class Foto {
  private pos: number[] = []
  private nor: number[] = []
  private uv: number[] = []

  /** Triangles of a solid seen on the photograph, counter-clockwise from outside. */
  triangoli(p: P3[], n: P3[], uv: P2[]) { for (let i = 0; i < p.length; i++) { this.pos.push(...p[i]); this.nor.push(...n[i]); this.uv.push(...uv[i]) } }
  get vuota() { return !this.pos.length }

  /** The piece fills the rectangle from x0 to x1 and from y0 to y1, `d` metres out of the wall. `profilo` cuts it to a shape. */
  stendi(nome: Riquadro, f: Face, x0: number, x1: number, y0: number, y1: number, d: number, profilo: P2[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
    const n: P3 = [f.out[0], 0, f.out[1]]
    for (const t of piano(profilo)) this.triangoli(t.map(([x, y]): P3 => { const [X, Z] = f.at(x, d); return [X, y, Z] }), [n, n, n], t.map(([x, y]) => sulla(nome, (x - x0) / (x1 - x0), 1 - (y - y0) / (y1 - y0))))
  }

  private colore(v: Veduta, [x, y]: P2, d: number): P2 {
    const k = v.occhio[2] / (v.occhio[2] - d), X = v.occhio[0] + (x - v.occhio[0]) * k, Y = v.occhio[1] + (y - v.occhio[1]) * k
    return sulla(v.nome, Math.min(1, Math.max(0, (X - v.x0) / (v.x1 - v.x0))), Math.min(1, Math.max(0, 1 - (Y - v.y0) / (v.y1 - v.y0))))
  }
  /** Smooth skin over a grid of points on the wall (across, height, out of it); `normali` in the same axes. */
  private pelle(v: Veduta, f: Face, punti: P3[][], normali: P3[][]) {
    const r: P2 = [f.at(1)[0] - f.at(0)[0], f.at(1)[1] - f.at(0)[1]], P = ([x, y, d]: P3): P3 => { const [X, Z] = f.at(x, d); return [X, y, Z] }, N = ([x, y, d]: P3): P3 => [r[0] * x + f.out[0] * d, y, r[1] * x + f.out[1] * d]
    for (let i = 1; i < punti.length; i++) for (let j = 1; j < punti[i].length; j++) for (const t of [[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]]) {
      const q = t.map(([a, b]) => [punti[i - 1 + a][j - 1 + b], normali[i - 1 + a][j - 1 + b]] as const), [A, B, C] = q.map(z => z[0]), e = B.map((c, k) => c - A[k]), g = C.map((c, k) => c - A[k]), n = q[0][1]
      const giro = (e[1] * g[2] - e[2] * g[1]) * n[0] + (e[2] * g[0] - e[0] * g[2]) * n[1] + (e[0] * g[1] - e[1] * g[0]) * n[2] < 0 ? [q[0], q[2], q[1]] : q
      this.triangoli(giro.map(z => P(z[0])), giro.map(z => N(z[1])), giro.map(z => this.colore(v, [z[0][0], z[0][1]], z[0][2])))
    }
  }
  /** Round frame: `profilo` lists radii and metres out of the wall, from the outside in. */
  tornio(v: Veduta, f: Face, [cx, cy]: P2, profilo: P2[], n: number) {
    const giri = Array.from({ length: n + 1 }, (_, i) => 2 * Math.PI * i / n)
    for (let j = 1; j < profilo.length; j++) {
      const [[a, d0], [b, d1]] = [profilo[j - 1], profilo[j]], l = Math.hypot(b - a, d1 - d0), [nr, nd] = [(d1 - d0) / l * Math.sign(a - b || 1), Math.abs(a - b) / l]
      const riga = (q: number, d: number) => giri.map((t): P3 => [cx + q * Math.cos(t), cy + q * Math.sin(t), d]), N = giri.map((t): P3 => [nr * Math.cos(t), nr * Math.sin(t), nd])
      this.pelle(v, f, [riga(a, d0), riga(b, d1)], [N, N])
    }
  }
  /** Twisted rope round a circle, with `trefoli` turns of its two strands. */
  fune(v: Veduta, f: Face, [cx, cy]: P2, R: number, r: number, trefoli: number, n: number, m: number) {
    const punti: P3[][] = [], normali: P3[][] = []
    for (let i = 0; i <= n; i++) {
      const t = 2 * Math.PI * i / n, p: P3[] = [], q: P3[] = []
      for (let j = 0; j <= m; j++) { const a = Math.PI * (j / m * 1.3 - .15), k = r * (.78 + .24 * Math.abs(Math.cos(a + trefoli * t))), o = R - k * Math.cos(a); p.push([cx + o * Math.cos(t), cy + o * Math.sin(t), .02 + k * Math.sin(a)]); q.push([-Math.cos(a) * Math.cos(t), -Math.cos(a) * Math.sin(t), Math.sin(a)]) }
      punti.push(p); normali.push(q)
    }
    this.pelle(v, f, punti, normali)
  }

  /** A carved piece: `profilo` from `d0` to `d1` metres out of the wall, its edge rounded over `smusso`. Every point takes its colour from where the photographer saw it. */
  rilievo(v: Veduta, f: Face, profilo: P2[], d0: number, d1: number, smusso = .02) {
    const giro = area(profilo) < 0 ? [...profilo].reverse() : profilo, r: P2 = [f.at(1)[0] - f.at(0)[0], f.at(1)[1] - f.at(0)[1]], n = giro.length, dentro = (k: number) => scosta(giro, k, true)
    const uv = (q: P2, d: number) => this.colore(v, q, d)
    const P = ([x, y]: P2, d: number): P3 => { const [X, Z] = f.at(x, d); return [X, y, Z] }, H = d1 - d0
    const giri: [P2[], number, number][] = smusso ? [[giro, d0, 0], [giro, d0 + H * .5, .1], [dentro(smusso * .3), d0 + H * .85, .6], [dentro(smusso), d1, 1]] : [[giro, d0, 0], [giro, d1, 0]]
    const verso = giro.map((p, i): P2 => { const a = giro[(i + n - 1) % n], b = giro[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] })
    const N = (i: number, o: number): P3 => { const [a, b] = verso[i], l = Math.hypot((1 - o), o) || 1, k = (1 - o) / l, q = o / l; return [r[0] * a * k + f.out[0] * q, b * k, r[1] * a * k + f.out[1] * q] }
    for (let j = 1; j < giri.length; j++) for (let i = 0; i < n; i++) {
      const q = (i + 1) % n, [A, da, oa] = giri[j - 1], [B, db, ob] = giri[j], quad: [P2, number, P3][] = [[A[i], da, N(i, oa)], [A[q], da, N(q, oa)], [B[q], db, N(q, ob)], [B[i], db, N(i, ob)]]
      for (const t of [[0, 1, 2], [0, 2, 3]]) this.triangoli(t.map(z => P(quad[z][0], quad[z][1])), t.map(z => quad[z][2]), t.map(z => uv(quad[z][0], quad[z][1])))
    }
    const o: P3 = [f.out[0], 0, f.out[1]]
    for (const t of piano(giri.at(-1)![0])) this.triangoli(t.map(p => P(p, d1)), [o, o, o], t.map(p => uv(p, d1)))
  }
  mesh() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: localPhoto('portali') }))
    mesh.receiveShadow = true
    return mesh
  }
}
