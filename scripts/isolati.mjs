import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadImage } from '@napi-rs/canvas'
import { elenco, leggi, percorsoFoto, proposte, radice, verifica } from './facciate/archivio.mjs'
import { muroDi, sagome } from './facciate/citta.mjs'
import { delimita, prepara, riscontro, ritaglia, verificaTratto } from './isolati/tratto.mjs'
import { fotoRiservate } from './materiali/isolati.mjs'
import { catalogo } from './riferimenti.mjs'

const slug = id => typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const salva = (file, dati) => writeFileSync(file, JSON.stringify(dati, null, 2) + '\n', { flag: 'wx' })

function unici(lista, nome) {
  if (!Array.isArray(lista) || !lista.length || lista.some(v => !slug(v.id)) || new Set(lista.map(v => v.id)).size !== lista.length)
    throw Error('ID mancanti, non validi o ripetuti in ' + nome)
}

export function pianifica({ id, foto, fronti, controllo = [] }, zone = catalogo(), misura = false) {
  if (!slug(id)) throw Error('ID di isolato non valido')
  unici(foto, 'foto')
  unici(fronti, 'fronti')
  const catalogate = zone.flatMap(z => z.foto)
  const riservate = fotoRiservate(radice, catalogate)
  const impronta = nome => {
    const sha = catalogate.find(p => p.id === nome)?.sha256
    if (!sha) throw Error('Foto fuori catalogo o senza impronta: ' + nome)
    return sha
  }
  if (!Array.isArray(controllo)) throw Error('Elenco dei controlli non valido')
  for (const nome of controllo) riservate.digests.add(impronta(nome))
  const usate = new Set()
  for (const f of foto) {
    if (impronta(f.id) !== f.sha256) throw Error('Impronta errata: ' + f.id)
    if (!misura && (riservate.ids.has(f.id) || riservate.digests.has(f.sha256))) throw Error('Foto riservata: ' + f.id)
    if (usate.has(f.sha256)) throw Error('Più pose per lo stesso scatto: ' + f.id)
    usate.add(f.sha256)
    if (!Array.isArray(f.size) || f.size.length !== 2 || !f.size.every(n => Number.isSafeInteger(n) && n > 0)) throw Error('Dimensione errata: ' + f.id)
    const c = f.camera
    if (c && (!Array.isArray(c.pose) || c.pose.length !== 5 || !c.pose.every(Number.isFinite) || !Number.isFinite(c.fov) || !(c.fov > 0 && c.fov < 180) || !Number.isFinite(c.roll ?? 0)))
      throw Error('Camera non valida: ' + f.id)
  }
  const esistenti = new Set(elenco()), tratti = new Map()
  return fronti.map(fronte => {
    const { id, sagoma, lato } = fronte
    const f = foto.find(p => p.id === fronte.foto)
    if (!f || id === 'rapporto') throw Error(id + ' senza foto o con nome riservato')
    const edificio = sagome([sagoma]).find(b => b.id === sagoma)
    if (!Number.isInteger(lato) || !edificio?.ring[lato]) throw Error(id + ' senza lato univoco. Indica anche il suffisso della sagoma')
    const muro = ritaglia(muroDi(edificio, lato), fronte)
    const chiave = [f.id, sagoma, lato].join('/')
    const occupati = tratti.get(chiave) ?? [], [da, a] = fronte.tratto ?? [0, Infinity]
    if (occupati.some(t => t.da < a && t.a > da)) throw Error('Tratti sovrapposti sullo stesso lato: ' + id)
    tratti.set(chiave, [...occupati, { da, a }])
    const esito = fronte.guide?.length ? delimita(muro, f, fronte) : { metodo: 'fermo', motivo: 'Indica gli estremi in foto' }
    const precedente = !misura && esistenti.has(id) ? leggi(id, zone) : undefined
    if (precedente?.foto.some(p => riservate.digests.has(p.sha256))) throw Error('La scheda usa una foto riservata: ' + id)
    if (precedente) verificaTratto(precedente, fronte, muro)
    return { fronte, muro, esito, precedente, misura }
  })
}

export function elabora(piano, segmenta, carica) {
  const inferenze = new Map()
  return piano.map(({ fronte, muro, esito, precedente, misura }) => {
    const { foto, ...stato } = esito
    const riga = { id: fronte.id, foto: fronte.foto, muro, ...stato }
    if (!foto) return riga
    if (misura) {
      const scheda = carica(fronte.id)
      verificaTratto(scheda, fronte, muro)
      if (scheda.foto.some(p => p.sha256 === foto.sha256)) throw Error('Scatto già usato per la scheda: ' + foto.id)
      return { ...riga, ...riscontro(scheda, foto, fronte) }
    }
    if (!segmenta) return riga
    if (!inferenze.has(foto.id)) inferenze.set(foto.id, segmenta(foto))
    const dati = inferenze.get(foto.id)
    if (dati.sha256 !== foto.sha256 || dati.size[0] !== foto.size[0] || dati.size[1] !== foto.size[1]) throw Error('Segmentazione di un’altra foto o scala: ' + foto.id)
    return { ...riga, ...prepara(fronte, muro, esito, dati, precedente) }
  })
}

// One Python process loads SAM once, even when several photographs are missing from the cache.
function segmentazione(piano, zone) {
  const ids = new Set(piano.flatMap(p => p.esito.foto ? [p.esito.foto.id] : []))
  if (ids.size < 2) return f => proposte(f, zone)
  const percorsi = [...ids].map(id => percorsoFoto(id, zone))
  const log = execFileSync('uv', ['run', '--script', 'scripts/facciate/proposte.py', ...percorsi], {
    cwd: radice, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
  })
  process.stdout.write(log)
  const file = log.match(/[a-f0-9]{16}-[a-f0-9]{8}\.json/g) ?? []
  return f => {
    const nome = file.find(n => n.startsWith(f.sha256.slice(0, 16)))
    return nome ? json(join(radice, '.cache/facciate/proposte', nome)) : proposte(f, zone)
  }
}

async function main(comando, file, cartella) {
  if (!['controlla', 'rivedi', 'prepara', 'misura'].includes(comando) || !file || (comando === 'misura') !== !!cartella)
    throw Error('Uso: npm run isolati -- controlla|rivedi|prepara <manifesto.json> oppure misura <altra-vista.json> <cartella-schede>')
  const dati = json(file), zone = catalogo(), piano = pianifica(dati, zone, comando === 'misura')
  for (const { fronte, esito } of piano) {
    const errore = esito.posa?.scarto
    console.log([fronte.id, esito.metodo, errore === undefined ? esito.posa?.errore : 'scarto della posa ' + errore.toFixed(1) + ' px', esito.motivo].filter(Boolean).join(' · '))
  }
  if (comando === 'controlla') return
  const cache = join(radice, '.cache/isolati')
  mkdirSync(cache, { recursive: true })
  const dest = mkdtempSync(join(cache, dati.id + '-')), percorsi = {}
  for (const f of dati.foto) {
    const path = percorsoFoto(f.id, zone), img = await loadImage(path)
    if (img.width !== f.size[0] || img.height !== f.size[1]) throw Error('Dimensione diversa dal file: ' + f.id)
    percorsi[f.id] = relative(dest, path)
  }
  const segmenta = comando === 'prepara' ? segmentazione(piano, zone) : null
  const esiti = elabora(piano, segmenta, id => verifica(json(join(cartella, id + '.json')), zone))
  const rapporto = esiti.map(({ scheda, ...riga }) => {
    if (scheda) {
      salva(join(dest, scheda.id + '.json'), verifica(scheda, zone))
      console.log(scheda.id + ' · ' + riga.aggiunte + ' nuove, ' + riga.confermate + ' già presenti')
    }
    if (riga.verifica && riga.verifica.denominatori.abbinate !== null) {
      const { denominatori: d, apertureSpurie } = riga.verifica
      console.log(riga.id + ' · ' + d.abbinate + ' su ' + d.osservate + ' centri, ' + apertureSpurie + (apertureSpurie === 1 ? ' spuria' : ' spurie'))
    }
    return riga
  })
  salva(join(dest, 'rapporto.json'), rapporto)
  const pagina = readFileSync(join(radice, 'scripts/isolati/revisione.html'), 'utf8')
  const contenuto = JSON.stringify({ dati, percorsi, rapporto }).replaceAll('<', '\\u003c')
  writeFileSync(join(dest, 'index.html'), pagina.replace('/* DATI */', () => contenuto))
  console.log(relative(process.cwd(), join(dest, 'index.html')))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(...process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1 })
