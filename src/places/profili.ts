import * as THREE from 'three'
import type { facciata } from './facciata.ts'
import type { Kit, P2, P3 } from './kit.ts'

export type Face = ReturnType<typeof facciata>

const norma = (a: P2, b: P2): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(a[1] - b[1]) / l, (b[0] - a[0]) / l] }

/** A path moved out of the wall, mitred at the corners. It runs from left to right as seen from outside. */
export function scosta(via: P2[], d: number, chiuso = false): P2[] {
  const n = via.length
  return via.map((p, i) => {
    const a = i || chiuso ? norma(via[(i + n - 1) % n], p) : norma(p, via[1]), b = i < n - 1 || chiuso ? norma(p, via[(i + 1) % n]) : a
    const k = d / Math.max(.35, 1 + a[0] * b[0] + a[1] * b[1])
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k]
  })
}

/** A moulding swept along a wall: `profilo` lists metres out of the wall and absolute heights, from the bottom up. The ends are closed. */
export function modanatura(k: Kit, m: string, via: P2[], profilo: P2[], chiuso = false) {
  const rette = profilo.map(([d]) => scosta(via, d, chiuso)), n = via.length
  for (let j = 1; j < profilo.length; j++) {
    const [d0, y0] = profilo[j - 1], [d1, y1] = profilo[j]
    for (let i = 0; i < (chiuso ? n : n - 1); i++) {
      const q = (i + 1) % n, [nx, nz] = norma(via[i], via[q])
      const p = (r: P2[], c: number, y: number): P3 => [r[c][0], y, r[c][1]]
      k.face(m, [nx * (y1 - y0), d0 - d1, nz * (y1 - y0)], p(rette[j - 1], i, y0), p(rette[j - 1], q, y0), p(rette[j], q, y1), p(rette[j], i, y1))
    }
  }
  if (chiuso) return
  const giro = profilo.map(([d, y]) => new THREE.Vector2(d, y)), base = Math.min(...profilo.map(p => p[0]))
  if (profilo.at(-1)![0] > base) giro.push(new THREE.Vector2(base, profilo.at(-1)![1]))
  if (profilo[0][0] > base) giro.push(new THREE.Vector2(base, profilo[0][1]))
  for (const [c, q] of [[0, 1], [n - 1, n - 2]]) {
    const [nx, nz] = c ? norma(via[q], via[c]) : norma(via[c], via[q]), out: P3 = [via[c][0] - via[q][0], 0, via[c][1] - via[q][1]]
    for (const t of THREE.ShapeUtils.triangulateShape(giro, [])) k.face(m, out, ...t.map((i): P3 => [via[c][0] + nx * giro[i].x, giro[i].y, via[c][1] + nz * giro[i].x]))
  }
}

/** The same, on the face of a wall: `via` is drawn on it, `profilo` lists metres to the left of the path and metres out of the wall. For frames and archivolts. */
export function cornice(k: Kit, f: Face, m: string, via: P2[], profilo: P2[], chiuso = false) {
  const n = via.length, su = profilo.map(([w]) => scosta(via, w, chiuso))
  const point = ([x, y]: P2, d: number): P3 => { const [u, v] = f.at(x, d); return [u, y, v] }
  const right: P2 = [f.at(1)[0] - f.at(0)[0], f.at(1)[1] - f.at(0)[1]]
  for (let j = 1; j < profilo.length; j++) for (let i = 0; i < (chiuso ? n : n - 1); i++) {
    const q = (i + 1) % n, [tx, ty] = [via[q][0] - via[i][0], via[q][1] - via[i][1]], l = Math.hypot(tx, ty) || 1
    const [dw, dd] = [profilo[j][0] - profilo[j - 1][0], profilo[j][1] - profilo[j - 1][1]], s = Math.sign(dw) || 1
    // Towards the viewer, tilted against the way the profile climbs.
    const [a, b] = [-ty / l * -dd * s, tx / l * -dd * s], o = Math.abs(dw)
    k.face(m, [right[0] * a + f.out[0] * o, b, right[1] * a + f.out[1] * o], point(su[j - 1][i], profilo[j - 1][1]), point(su[j - 1][q], profilo[j - 1][1]), point(su[j][q], profilo[j][1]), point(su[j][i], profilo[j][1]))
  }
}

export const arco = (x: number, y: number, r: number, n: number, da = 180, a = 0, ry = r): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => {
  const w = (da + (a - da) * i / n) * Math.PI / 180
  return [x + r * Math.cos(w), y + ry * Math.sin(w)]
})

/** A turned solid with smooth sides. */
export function liscio(k: Kit, m: string, [x, z]: P2, base: number, giri: P2[], lati: number) {
  k.add(m, new THREE.LatheGeometry(giri.map(([r, y]) => new THREE.Vector2(r, y)), lati), new THREE.Matrix4().makeTranslation(x, base, z))
}

/** A round bar along a curve through `punti`; the radius may change along it. */
export function barra(k: Kit, m: string, punti: P3[], r: number | ((t: number) => number), lati: number, passi: number) {
  const curve = new THREE.CatmullRomCurve3(punti.map(p => new THREE.Vector3(...p)), false, 'centripetal'), g = new THREE.TubeGeometry(curve, passi, 1, lati)
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = new THREE.Vector3()
  for (let i = 0; i <= passi; i++) {
    const t = i / passi, w = typeof r === 'number' ? r : r(t)
    curve.getPointAt(t, c)
    for (let j = 0; j <= lati; j++) { const q = i * (lati + 1) + j; p.setXYZ(q, c.x + n.getX(q) * w, c.y + n.getY(q) * w, c.z + n.getZ(q) * w) }
  }
  k.add(m, g)
}

/** Ionic capital of a pilaster `w` wide: two volutes joined by a cushion, under a thin abacus. `y` is its foot, `h` its height. */
export function ionico(k: Kit, f: Face, m: string, x: number, y: number, w: number, h: number, d: number, fine = true) {
  const r = h * .4, cy = y + h * .44
  if (!fine) { f.block(m, x, y + h * .1, w + 1.5 * r, h * .9, d); return }
  f.block(m, x, y + h * .84, w + 1.7 * r, h * .16, d + .05)
  f.block(m, x, y + h * .44, w + .3 * r, h * .4, d + .02)
  for (const s of [-1, 1]) {
    const cx = x + s * (w / 2 + r * .28), giro: P2[] = Array.from({ length: 12 }, (_, i): P2 => [cx + r * Math.cos(i * Math.PI / 6), cy + r * Math.sin(i * Math.PI / 6)])
    f.relief(m, giro, d + .035, 0)
    f.oval(m, cx, cy, r * .42, r * .42, d + .06, 8)
  }
}
