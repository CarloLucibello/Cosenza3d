import { omografiaDaPosa, ottica, parete, risoluzione } from '../facciate/geometria.mjs'
import { occupato, spigoli, visibili } from '../facciate/spigoli.mjs'
import { candidatiEdificio } from './analisi.mjs'

const cross = (a, b) => a[0] * b[1] - a[1] * b[0]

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

/** Le parti di ogni muro che una camera vede da vicino, su una griglia di 10 colonne e 6 righe. */
export function muriVisti(camera, { edifici, ground, muroDi }) {
  const { pose, size } = camera, [x, , z, azimut] = pose
  const { davanti } = visibili(spigoli(edifici, ground, [x, z]), pose)
  const vista = ottica(camera, size)
  const contorni = new Map(edifici.map(b => [b.id, b.ring]))
  const candidati = candidatiEdificio({ x, z }, { gradi: azimut }, edifici, { muroDi, limite: Infinity })
  return candidati.flatMap(({ id, lati }, indice) => lati.flatMap(({ lato, da, a, quotaBassaM: basso, quotaGrondaM: alto, larghezzaM }) => {
    if (larghezzaM < 5 || alto - basso < 2) return []
    const { punto, lunghezza } = parete({ da, a })
    const H = omografiaDaPosa(camera, size, { da, a })
    const celle = []
    for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) {
      const uv = [(i + .5) * lunghezza / 10, basso + (j + .5) * (alto - basso) / 6]
      const p = punto(uv), q = vista.pixel(p)
      if (!q || !q.every((n, k) => n >= 0 && n < size[k])) continue
      const k = Math.floor(Math.atan2(p[0] - x, z - p[2]) * davanti.length / (2 * Math.PI))
      if (davanti[(k + davanti.length) % davanti.length] !== id || Math.max(...risoluzione(H, uv)) > .06) continue
      // Un'altra ala dello stesso edificio può coprire il muro.
      const [u, , w] = punto(uv, .001)
      if (attraversa([x, z], [u, w], contorni.get(id))) continue
      celle.push([i, j])
    }
    return celle.length >= 12 ? [{ id, lato, ordine: indice + 1, basso, alto, lunghezza, H, celle }] : []
  }))
}
