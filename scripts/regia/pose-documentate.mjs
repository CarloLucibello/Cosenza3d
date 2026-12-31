// Working photos whose pose was fitted without the reference eaves of their fronts.
import { readdirSync, readFileSync } from 'node:fs'

const cartella = new URL('../../docs/verifica-fronti/isolati/', import.meta.url)
// Fitted before `npm run posa` existed: their files do not hold the points.
const senzaPunti = ['santoro-riscontro', 'gaetano-valdesi']

/** Whether the eaves took part in the calculation: then they confirm nothing. */
const usata = (caso, { sagoma, lato }) => caso.punti.some(p => {
  const muro = caso.muri?.[p.muro]
  return p.uso !== 'verifica' && muro?.sagoma === sagoma && muro.lato === lato && p.y !== undefined && p.y !== null
})

const pose = readdirSync(cartella).filter(f => f.endsWith('.json')).flatMap(file => {
  const caso = JSON.parse(readFileSync(new URL(file, cartella), 'utf8'))
  if (!caso.punti && !senzaPunti.includes(caso.id)) return []
  return caso.fronti.flatMap(({ foto, scala }) => {
    const scatto = caso.foto.find(f => f.id === foto)
    if (!scala || !scatto?.camera || caso.punti && usata(caso, scala)) return []
    const { sha256, size, camera } = scatto
    return [{ sha256, size, camera, sagoma: scala.sagoma, lato: scala.lato, fonte: caso.id + ' · ' + foto }]
  })
})

export function posaDocumentata({ sha256, size, misure }) {
  const gronda = misure?.gronda
  if (!gronda) return null
  return pose.find(p => p.sha256 === sha256 && p.size.every((v, i) => size[i] === v) &&
    p.sagoma === gronda.sagoma && p.lato === gronda.lato) ?? null
}
