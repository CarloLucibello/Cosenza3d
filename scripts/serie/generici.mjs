import { readdirSync } from 'node:fs'
import { buildingLooks, houseKey } from '../../src/palazzi.ts'
import { frontiCentro } from '../../src/places/fronti/centro.ts'
import { riformaSud } from '../../src/places/fronti/prospetti.ts'
import { frontages } from '../../src/walk/shops.ts'
import { citta } from '../facciate/citta.mjs'

// Exclude custom models before adding measurements to the input of apartmentBlock.
export async function muriGenerici() {
  const { edifici, ground } = citta()
  const cartella = new URL('../../src/places/', import.meta.url)
  const sostituite = new Set()
  for (const nome of readdirSync(cartella, { recursive: true })) {
    if (!nome.endsWith('.place.ts')) continue
    const luogo = (await import(new URL(nome, cartella))).default
    for (const id of [...luogo.replace, ...Object.keys(luogo.reshape ?? {})]) sostituite.add(id)
  }
  const rimaste = edifici.filter(b => !sostituite.has(b.id) && !sostituite.has(b.id.split(':')[0]))
  const { edges } = frontages(rimaste, ground)
  const modelli = { ...frontiCentro(ground, edifici, [], false), ...riformaSud(ground, false) }
  const aspetti = buildingLooks(rimaste)
  const generiche = new Set(rimaste.filter(b => b.profile && !b.ring.some(p => edges.has(p)) &&
    aspetti.get(houseKey(b)).family !== 'capannone').map(b => b.id))
  return (id, lato) => generiche.has(id) && !modelli[id]?.[lato]
}
