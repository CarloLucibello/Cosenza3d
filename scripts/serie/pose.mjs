import { readdirSync, readFileSync } from 'node:fs'
import { omografiaDaPosa, ottica, parete, risoluzione } from '../facciate/geometria.mjs'
import { spigoli, visibili } from '../facciate/spigoli.mjs'
import { pianifica } from '../isolati.mjs'
import { candidatiEdificio } from './analisi.mjs'
import { attraversa } from './tratto.mjs'

const isolati = new URL('../../docs/verifica-fronti/isolati/', import.meta.url)

/**
 * Le camere che le guide di almeno un muro confermano nei manifesti di `npm run isolati`.
 * `incerti` elenca i muri per cui la stessa camera non è confermata.
 */
export function poseMisurate(zone) {
  const manifesti = readdirSync(isolati).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(readFileSync(new URL(f, isolati), 'utf8')))
  const esiti = Map.groupBy(manifesti.flatMap(m => pianifica(m, zone)), ({ fronte }) => fronte.foto)
  return new Map([...esiti].flatMap(([id, tratti]) => {
    const foto = tratti.find(({ esito }) => esito.metodo === 'posa')?.esito.foto
    const incerti = tratti.filter(({ esito }) => esito.metodo !== 'posa').map(({ fronte }) => fronte.sagoma + '/' + fronte.lato)
    return foto ? [[id, { ...foto.camera, size: foto.size, incerti }]] : []
  }))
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
