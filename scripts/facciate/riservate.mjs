import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export function fotoRiservate(radice, foto) {
  const dir = join(radice, 'docs/verifica-fronti')
  const json = file => JSON.parse(readFileSync(file, 'utf8'))
  const fronti = json(join(dir, 'fronti.json'))
  const isolati = join(dir, 'isolati')
  const manifesti = existsSync(isolati) ? readdirSync(isolati).filter(f => f.endsWith('.json')).map(f => json(join(isolati, f))) : []
  if (!Array.isArray(fronti)) throw Error('Manifesto delle foto di controllo non valido')
  const liste = [...fronti.map(f => f?.controllo), ...manifesti.map(m => m.controllo ?? [])]
  if (!liste.every(l => Array.isArray(l) && l.every(id => typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))))
    throw Error('Manifesto delle foto di controllo non valido')
  const ids = new Set(liste.flat())
  const digests = new Set(foto.filter(p => ids.has(p.id) && /^[a-f0-9]{64}$/.test(p.sha256)).map(p => p.sha256))
  return { ids, digests }
}
