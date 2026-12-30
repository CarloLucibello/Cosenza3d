import { readdirSync } from 'node:fs'
import { buildingLooks, houseKey } from '../../src/palazzi.ts'
import { modelliCentro } from '../../src/places/fronti/centro.ts'
import { riformaSud } from '../../src/places/fronti/prospetti.ts'
import { frontages } from '../../src/walk/shops.ts'
import { citta } from '../facciate/citta.mjs'

export async function destinazioniMuri() {
  const { edifici, ground } = citta()
  const cartella = new URL('../../src/places/', import.meta.url)
  const luoghi = new Map()
  for (const nome of readdirSync(cartella, { recursive: true })) {
    if (!nome.endsWith('.place.ts')) continue
    const luogo = (await import(new URL(nome, cartella))).default
    for (const id of [...luogo.replace, ...Object.keys(luogo.reshape ?? {})]) luoghi.set(id, 'src/places/' + nome)
  }
  const luogo = id => luoghi.get(id) ?? luoghi.get(id.split(':')[0])
  const rimaste = edifici.filter(b => !luogo(b.id))
  const { edges } = frontages(rimaste, ground)
  const aspetti = buildingLooks(rimaste)
  const destinazioni = new Map()
  for (const b of rimaste) {
    const tipo = !b.profile ? 'senza profilo' : b.ring.some(p => edges.has(p)) ? 'negozi' :
      aspetti.get(houseKey(b)).family === 'capannone' ? 'capannone' : 'generico'
    destinazioni.set(b.id, tipo)
  }
  const fronti = new Map()
  const modelli = Object.entries(modelliCentro(ground, edifici, [], false))
  modelli.push(['prospetti.ts', riformaSud(ground, false)])
  for (const [file, gruppo] of modelli) {
    for (const [id, lati] of Object.entries(gruppo)) {
      for (const lato of Object.keys(lati)) fronti.set(id + '/' + lato, 'src/places/fronti/' + file)
    }
  }
  return (id, lato) => {
    const file = luogo(id) ?? fronti.get(id + '/' + lato)
    if (file) return { tipo: 'dedicato', file }
    const tipo = destinazioni.get(id) ?? 'sconosciuto'
    if (tipo === 'generico') return { tipo, file: 'public/data/prospetti.json' }
    if (tipo === 'negozi') return { tipo, file: 'src/walk/shops.ts' }
    return { tipo }
  }
}

export async function muriGenerici() {
  const destinazione = await destinazioniMuri()
  return (id, lato) => destinazione(id, lato).tipo === 'generico'
}
