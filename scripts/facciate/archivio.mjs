// Files of the walls: records in docs/riferimenti/facciate/, photographs and proposals in .cache/.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { catalogo } from '../riferimenti.mjs'
import { fotoRiservate } from './riservate.mjs'
import { parete } from './geometria.mjs'
import { STATI, modulo } from './scheda.mjs'

export const radice = fileURLToPath(new URL('../../', import.meta.url))
const cartella = resolve(radice, 'docs/riferimenti/facciate')
const slug = v => typeof v === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)
const punto = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite)

export const elenco = () => existsSync(cartella) ? readdirSync(cartella).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort() : []

function verificaFotoDiLavoro(foto, zone) {
  const { ids, digests } = fotoRiservate(radice, zone.flatMap(z => z.foto))
  for (const f of foto)
    if (ids.has(f.id) || digests.has(f.sha256)) throw Error('Foto riservata al controllo: ' + f.id)
}

/** Stops on a malformed record. What is only unfinished is up to `mancanze`. */
export function verifica(scheda, zone = catalogo()) {
  const check = (ok, field) => { if (!ok) throw new Error(`Scheda ${scheda?.id}: ${field} non valido`) }
  const { id, nome, sagome, muro, piani, foto, aperture = [], scartate = [], ignoti = [], misure = {}, tempi = [], uscita } = scheda
  check(slug(id), 'id')
  check(typeof nome === 'string' && nome, 'nome')
  check(Array.isArray(sagome) && sagome.length, 'sagome')
  check(muro && punto(muro.da, 2) && punto(muro.a, 2) && parete(muro).lunghezza > 1 && muro.alto > muro.basso, 'muro')
  check(uscita === undefined || /^src\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\.ts$/.test(uscita), 'uscita')
  check(Array.isArray(piani) && piani.length && piani.every(p => p.nome && p.a > p.da), 'piani')
  const catalogate = new Map(zone.flatMap(z => z.foto.map(p => [p.id, p])))
  check(Array.isArray(foto) && foto.length && new Set(foto.map(f => f.id)).size === foto.length, 'foto')
  verificaFotoDiLavoro(foto, zone)
  for (const f of foto) {
    check(catalogate.get(f.id)?.sha256 === f.sha256, `foto ${f.id}, impronta`)
    check(punto(f.size, 2), `foto ${f.id}, size`)
    check(f.camera ? punto(f.camera.pose, 5) && f.camera.fov > 0 && f.camera.fov < 180 : (f.punti ?? []).filter(p => p.uso !== 'verifica' && p.muro).length >= 4, `foto ${f.id}, camera o punti`)
    if (f.posa) check(['automatica', 'a mano'].includes(f.posa.metodo), `foto ${f.id}, posa`)
    for (const p of f.punti ?? []) check(punto(p.pixel, 2) && (p.muro ? punto(p.muro, 2) : punto(p.mondo, 3)) && [undefined, 'calcolo', 'verifica'].includes(p.uso), `foto ${f.id}, punto ${p.nota ?? ''}`)
    for (const r of f.rette ?? []) check(r.pixel?.length === 2 && r.pixel.every(p => punto(p, 2)) && ['s', 'y'].includes(r.verso) && (r.valore === undefined || Number.isFinite(r.valore)), `foto ${f.id}, retta ${r.nota ?? ''}`)
    for (const v of f.visibile ?? []) check(piani[v.piano] && v.a > v.da, `foto ${f.id}, visibile`)
  }
  const ids = new Set(foto.map(f => f.id))
  for (const a of aperture) check(piani[a.piano] && [a.s, a.larghezza, a.basso, a.alto].every(Number.isFinite) && STATI.includes(a.stato) && Array.isArray(a.foto) && a.foto.every(f => ids.has(f)), `apertura a ${a.s} m`)
  for (const v of scartate) check(piani[v.piano] && Number.isFinite(v.s), 'apertura scartata')
  for (const v of ignoti) check(piani[v.piano] && v.a > v.da, 'tratto ignoto')
  for (const t of tempi) check(ids.has(t.foto) && Number.isFinite(t.minuti) && t.minuti >= 0 && Number.isFinite(Date.parse(t.inizio)), 'tempo di revisione')
  for (const [k, m] of Object.entries(misure)) check(Number.isFinite(m.valore) && ['osservato', 'stimato'].includes(m.stato), 'misura ' + k)
  return scheda
}

export const leggi = (id, zone) => {
  if (!slug(id) || !elenco().includes(id)) throw new Error(`Muro sconosciuto: ${id}. Disponibili: ${elenco().join(', ') || 'nessuno'}`)
  return verifica(JSON.parse(readFileSync(resolve(cartella, id + '.json'), 'utf8')), zone)
}
const scrivi = (path, text) => { writeFileSync(path + '.parte', text); renameSync(path + '.parte', path) }

/** The local copy of a photograph, only if it is the one the catalogue describes. */
export function percorsoFoto(id, zone = catalogo(), { misura = false, facoltativa = false } = {}) {
  const zona = zone.find(z => z.foto.some(p => p.id === id)), { sha256 } = zona?.foto.find(p => p.id === id) ?? {}
  if (!sha256) throw new Error('Foto fuori catalogo: ' + id)
  if (!misura) verificaFotoDiLavoro([{ id, sha256 }], zone)
  const dir = resolve(radice, '.cache/riferimenti', zona.id), file = existsSync(dir) && readdirSync(dir).find(f => f.replace(/\.[^.]+$/, '') === id)
  if (!file) {
    if (facoltativa) return null
    throw new Error(`Scarica prima la foto con npm run riferimenti -- --scarica ${id}`)
  }
  const path = resolve(dir, file)
  if (createHash('sha256').update(readFileSync(path)).digest('hex') !== sha256) {
    if (facoltativa) return null
    throw new Error('La copia locale non corrisponde al catalogo: ' + id)
  }
  return path
}

export function esportaFile(scheda, controlla = false) {
  if (!scheda.uscita) throw new Error(`La scheda ${scheda.id} non indica il file di uscita`)
  const path = resolve(radice, scheda.uscita), text = modulo(scheda), uguale = existsSync(path) && readFileSync(path, 'utf8') === text
  if (!controlla && !uguale) scrivi(path, text)
  return uguale
}
