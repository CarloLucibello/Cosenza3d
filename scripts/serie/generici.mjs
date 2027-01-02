import { readdirSync } from 'node:fs'
import { buildingLooks, houseKey } from '../../src/palazzi.ts'
import { modelliCentro } from '../../src/places/fronti/centro.ts'
import { riformaSud } from '../../src/places/fronti/prospetti.ts'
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
  const aspetti = buildingLooks(rimaste)
  const destinazioni = new Map()
  for (const b of rimaste) {
    const tipo = !b.profile ? 'senza profilo' :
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
    return { tipo }
  }
}

export async function muriGenerici() {
  const destinazione = await destinazioniMuri()
  return (id, lato) => destinazione(id, lato).tipo === 'generico'
}

/**
 * What a photo can do for a wall: `famiglia` is `generico` or `capannone` for those that take a reading, `fatto` ones have a model or a reading already.
 * `descrivi` says it in words.
 */
export async function statoMuri(prospetti) {
  const destinazione = await destinazioniMuri(), lettura = chiave => { const [id, lato] = chiave.split('/'); return (prospetti[id] ?? prospetti[id.split(':')[0]])?.[lato] }
  const tipo = (id, lato) => destinazione(id, lato).tipo
  return {
    famiglia: tipo,
    generico: (id, lato) => tipo(id, lato) === 'generico',
    fatto: (id, lato) => tipo(id, lato) === 'dedicato' || lettura(id + '/' + lato)?.floors != null || tipo(id, lato) === 'capannone' && !!lettura(id + '/' + lato),
    descrivi: chiave => {
      const [id, lato] = chiave.split('/'), { tipo, file } = destinazione(id, +lato), l = lettura(chiave)
      return tipo === 'dedicato' ? file.replace(/^src\/places\//, '') : l ? `letto: ${l.floors ?? '?'} piani, a terra ${l.ground ?? '?'}` : tipo
    },
  }
}
