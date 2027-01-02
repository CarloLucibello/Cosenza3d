import { dist, rad } from '../../src/geo.ts'
import { omografiaDaPosa, ottica, parete, risoluzione } from '../facciate/geometria.mjs'
import { edificiDavanti, occupato, spigoli } from '../facciate/spigoli.mjs'
import { candidatiEdificio } from './analisi.mjs'

const cross = (a, b) => a[0] * b[1] - a[1] * b[0]

export function distinta(a, b, centro) {
  if (dist(a, b) < 3) return false
  const prodotto = (a[0] - centro[0]) * (b[0] - centro[0]) + (a[1] - centro[1]) * (b[1] - centro[1])
  return prodotto < Math.cos(8 * rad) * dist(a, centro) * dist(b, centro)
}

/** Il segmento passa dentro la sagoma, in pianta. */
export function attraversa(da, a, ring) {
  const d = [a[0] - da[0], a[1] - da[1]], ts = [0, 1], eps = 1e-10
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], e = [q[0] - p[0], q[1] - p[1]], denom = cross(d, e)
    if (Math.abs(denom) < eps) continue
    const r = [p[0] - da[0], p[1] - da[1]], t = cross(r, e) / denom, u = cross(r, d) / denom
    if (t > eps && t < 1 - eps && u >= -eps && u <= 1 + eps) ts.push(t)
  }
  ts.sort((x, y) => x - y)
  for (let i = 1; i < ts.length; i++) {
    if (ts[i] - ts[i - 1] < eps) continue
    const t = (ts[i] + ts[i - 1]) / 2
    if (occupato([{ ring }], [da[0] + d[0] * t, da[1] + d[1] * t])) return true
  }
  return false
}

/** Centri delle celle in campo, fino a 6 cm per pixel in entrambe le direzioni. */
export function grigliaMuro(camera, muro, libera, bordo = 0) {
  const { size } = camera, { punto, lunghezza } = parete(muro)
  const vista = ottica(camera, size), H = omografiaDaPosa(camera, size, muro), celle = []
  for (let i = 0; i < 10; i++) {
    const s = (i + .5) * lunghezza / 10
    if (!libera(i, s, punto)) continue
    for (let j = 0; j < 6; j++) {
      const uv = [s, muro.basso + (j + .5) * (muro.alto - muro.basso) / 6]
      const q = vista.pixel(punto(uv))
      if (q && q.every((n, k) => n >= bordo && n < size[k] - bordo) && Math.max(...risoluzione(H, uv)) <= .06) celle.push([i, j])
    }
  }
  return { lunghezza, H, celle }
}

/** Le parti di ogni muro che una camera vede da vicino, su una griglia di 10 colonne e 6 righe. `modello` evita di rifare gli spigoli per camere vicine. */
export function muriVisti(camera, { edifici, ground, muroDi, modello }) {
  const { pose } = camera, [x, , z, azimut] = pose
  const davanti = edificiDavanti(modello ?? spigoli(edifici, ground, [x, z]), pose)
  const contorni = new Map(edifici.map(b => [b.id, b.ring]))
  const candidati = candidatiEdificio({ x, z }, { gradi: azimut }, edifici, { muroDi, limite: Infinity })
  return candidati.flatMap(({ id, lati }, indice) => lati.flatMap(({ lato, da, a, quotaBassaM: basso, quotaGrondaM: alto, larghezzaM }) => {
    if (larghezzaM < 5 || alto - basso < 2) return []
    const griglia = grigliaMuro(camera, { da, a, basso, alto }, (_, s, punto) => {
      const [px, , pz] = punto([s, 0])
      const k = Math.floor(Math.atan2(px - x, z - pz) * davanti.length / (2 * Math.PI))
      if (davanti[(k + davanti.length) % davanti.length] !== id) return false
      // Un'altra ala dello stesso edificio può coprire il muro.
      const [u, , w] = punto([s, 0], .001)
      return !attraversa([x, z], [u, w], contorni.get(id))
    })
    return griglia.celle.length >= 12 ? [{ id, lato, ordine: indice + 1, basso, alto, ...griglia }] : []
  }))
}
