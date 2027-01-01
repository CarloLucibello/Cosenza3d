import * as THREE from 'three'
import type { facciata } from '../facciata.ts'
import type { Kit, P2, P3 } from '../kit.ts'

export type Face = ReturnType<typeof facciata>
/** An opening: its outline, how deep it goes, and the materials of the reveal and of what closes it. */
export type Vano = { profilo: P2[], rientro?: number, spalla?: string, fondo?: string }

export const rettangolo = (x: number, y: number, w: number, h: number): P2[] => [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]]
/** A door or window with an arched head, `h` high at the crown. */
export const centinato = (x: number, y: number, w: number, h: number, n = 12, freccia = w / 2): P2[] =>
  [[x - w / 2, y], [x + w / 2, y], ...Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = Math.PI * i / n
    return [x + w / 2 * Math.cos(a), y + h - freccia + freccia * Math.sin(a)]
  })]
export const ellisse = (x: number, y: number, rx: number, ry: number, n = 24): P2[] =>
  Array.from({ length: n }, (_, i): P2 => [x + rx * Math.cos(2 * Math.PI * i / n), y + ry * Math.sin(2 * Math.PI * i / n)])

const punto = (f: Face, [x, y]: P2, d: number): P3 => { const [u, v] = f.at(x, d); return [u, y, v] }

/** A wall with real openings. The heights are absolute: `f` has its base at zero. */
export function muro(k: Kit, f: Face, m: string, contorno: P2[], vani: Vano[] = [], d = 0) {
  const v = (r: P2[]) => r.map(p => new THREE.Vector2(...p)), all = [...contorno, ...vani.flatMap(h => h.profilo)], out: P3 = [f.out[0], 0, f.out[1]]
  for (const t of THREE.ShapeUtils.triangulateShape(v(contorno), vani.map(h => v(h.profilo)))) k.face(m, out, ...t.map(i => punto(f, all[i], d)))
  for (const { profilo, rientro = .3, spalla = m, fondo } of vani) {
    const back = d - rientro
    if (fondo) for (const t of THREE.ShapeUtils.triangulateShape(v(profilo), [])) k.face(fondo, out, ...t.map(i => punto(f, profilo[i], back)))
    const c = profilo.reduce((s, p) => [s[0] + p[0] / profilo.length, s[1] + p[1] / profilo.length], [0, 0])
    profilo.forEach((p, i) => {
      const q = profilo[(i + 1) % profilo.length], a = punto(f, p, d), b = punto(f, [c[0] - (q[0] - p[0]) / 2, c[1] - (q[1] - p[1]) / 2], d)
      k.face(spalla, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], a, punto(f, q, d), punto(f, q, back), punto(f, p, back))
    })
  }
}

/** A ring in relief, or the part of it between two angles in degrees. */
export function corona(k: Kit, f: Face, m: string, x: number, y: number, r0: number, r1: number, d: number, back: number, n: number, da = 0, a = 360) {
  const at = (r: number, i: number, d: number) => { const w = (da + (a - da) * i / n) * Math.PI / 180; return punto(f, [x + r * Math.cos(w), y + r * Math.sin(w)], d) }
  const c = punto(f, [x, y], d)
  for (let i = 0; i < n; i++) {
    k.face(m, [f.out[0], 0, f.out[1]], at(r0, i, d), at(r1, i, d), at(r1, i + 1, d), at(r0, i + 1, d))
    for (const [r, s] of [[r0, -1], [r1, 1]]) {
      const p = at(r, i + .5, d)
      k.face(m, [s * (p[0] - c[0]), s * (p[1] - c[1]), s * (p[2] - c[2])], at(r, i, d), at(r, i + 1, d), at(r, i + 1, back), at(r, i, back))
    }
  }
}

/** A turned solid: radius and height of each ring, from the ground up. */
export function tornito(k: Kit, m: string, [x, z]: P2, base: number, giri: P2[], lati: number, inizio = 0) {
  const at = ([r, y]: P2, i: number): P3 => { const a = inizio + 2 * Math.PI * i / lati; return [x + r * Math.cos(a), base + y, z + r * Math.sin(a)] }
  for (let j = 1; j < giri.length; j++) for (let i = 0; i < lati; i++) {
    const [r0, y0] = giri[j - 1], [r1, y1] = giri[j], a = inizio + 2 * Math.PI * (i + .5) / lati, flat = r1 - r0, up = y1 - y0
    const ring = [at(giri[j - 1], i), ...r0 ? [at(giri[j - 1], i + 1)] : [], at(giri[j], i + 1), ...r1 ? [at(giri[j], i)] : []]
    k.face(m, [Math.cos(a) * up, -flat || .001, Math.sin(a) * up], ...ring)
  }
}
