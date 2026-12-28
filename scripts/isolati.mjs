import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadImage } from '@napi-rs/canvas'
import { elenco, leggi, percorsoFoto, proposte, radice, verifica } from './facciate/archivio.mjs'
import { muroDi, sagome } from './facciate/citta.mjs'
import { allineamentoRegolare, applicaModificheFile } from './facciate/file.mjs'
import { riscontri } from './isolati/riscontri.mjs'
import { delimita, prepara, riscontro, ritaglia, verificaTratto } from './isolati/tratto.mjs'
import { fotoRiservate } from './isolati/riservate.mjs'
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
    const precedente = esistenti.has(id) && (!misura || fronte.muroDaScheda) ? leggi(id, zone) : undefined
    let muro
    if (fronte.muroDaScheda === true) {
      if (!edificio || !precedente || lato !== undefined || fronte.tratto || fronte.quote)
        throw Error(id + ' richiede il muro intero di una scheda in archivio')
      muro = precedente.muro
    } else {
      if (!Number.isInteger(lato) || !edificio?.ring[lato]) throw Error(id + ' senza lato univoco. Indica anche il suffisso della sagoma')
      muro = ritaglia(muroDi(edificio, lato), fronte)
    }
    const chiave = [f.id, sagoma, lato].join('/')
    const occupati = tratti.get(chiave) ?? [], [da, a] = fronte.tratto ?? [0, Infinity]
    if (occupati.some(t => t.da < a && t.a > da)) throw Error('Tratti sovrapposti sullo stesso lato: ' + id)
    tratti.set(chiave, [...occupati, { da, a }])
    const allineamento = fronte.guide?.length ? delimita(muro, f, fronte) : { metodo: 'fermo', motivo: 'Indica gli estremi in foto' }
    const controlli = riscontri(fronte, f, muro)
    const esito = fronte.scala !== undefined && controlli.scala.stato !== 'compatibile'
      ? { metodo: 'fermo', posa: allineamento.posa, motivo: 'Verifica la scala prima di procedere', controlli }
      : { ...allineamento, controlli }
    if (precedente?.foto.some(p => riservate.digests.has(p.sha256))) throw Error('La scheda usa una foto riservata: ' + id)
    if (precedente) verificaTratto(precedente, fronte, muro)
    return { fronte, muro, esito, precedente: misura ? undefined : precedente, misura, riservate }
  })
}

export function elabora(piano, segmenta, carica) {
  const inferenze = new Map()
  return piano.map(({ fronte, muro, esito, precedente, misura, riservate }) => {
    const { foto, ...stato } = esito
    const riga = { id: fronte.id, foto: fronte.foto, muro, ...stato }
    if (!foto) return riga
    let risultato
    if (misura) {
      const scheda = carica(fronte.id)
      verificaTratto(scheda, fronte, muro)
      if (scheda.foto.some(p => p.sha256 === foto.sha256)) throw Error('Scatto già usato per la scheda: ' + foto.id)
      if (scheda.foto.some(p => riservate.digests.has(p.sha256))) throw Error('La scheda usa una foto riservata: ' + fronte.id)
      risultato = { scheda, ...riscontro(scheda, foto, fronte) }
    } else {
      if (!segmenta) return riga
      if (!inferenze.has(foto.id)) inferenze.set(foto.id, segmenta(foto))
      const dati = inferenze.get(foto.id)
      if (dati.sha256 !== foto.sha256 || dati.size[0] !== foto.size[0] || dati.size[1] !== foto.size[1]) throw Error('Segmentazione di un’altra foto o scala: ' + foto.id)
      risultato = prepara(fronte, muro, esito, dati, precedente)
    }
    const { scheda, ...lettura } = risultato
    // A held-out photo only evaluates the submitted version.
    const proposta = !riservate.digests.has(foto.sha256) && allineamentoRegolare(scheda)
    if (proposta) {
      const { passo, piani, modifiche } = proposta
      riga.anteprima = { passo, piani, spostate: modifiche.size, ...riscontro(applicaModificheFile(scheda, modifiche), foto, fronte) }
    }
    return { ...riga, ...lettura, ...(!misura && { scheda }) }
  })
}

function descrivi({ edificio, scala }) {
  if (edificio.larghezzaSagomaM == null) return ['Senza posa, la larghezza e la scala restano da verificare.']
  const m = v => v == null ? '—' : v.toFixed(2).replace('.', ',') + ' m'
  const lati = edificio.larghezzeOsservateM?.map(m).join(' e ')
  const tratto = 'Tratto di ' + m(edificio.larghezzaSagomaM)
  const larghezza = lati && 'In foto con questa posa ' + lati
  const gronda = scala.scartoM != null && 'Scarto sulla gronda ' + m(scala.scartoM) + ' su ' + m(scala.tolleranzaM) + ' ammessi'
  return [
    ['Edificio', edificio.stato, tratto, larghezza, edificio.motivo, edificio.avviso],
    ['Scala', scala.stato === 'incerto' ? 'incerta' : scala.stato, gronda, scala.motivo],
  ].map(parti => parti.filter(Boolean).join(' · '))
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
    for (const riga of descrivi(esito.controlli)) console.log('  ' + riga)
    for (const a of esito.controlli.edificio.alternative ?? [])
      console.log('  Altra ipotesi · ' + a.sagoma + ' lato ' + a.lato + ' · ' + a.scartoPx.toFixed(1) + ' px · ' + a.stato)
  }
  if (comando === 'controlla') return
  const cache = join(radice, '.cache/isolati')
  mkdirSync(cache, { recursive: true })
  const dest = mkdtempSync(join(cache, dati.id + '-')), percorsi = {}
  for (const f of dati.foto) {
    const path = percorsoFoto(f.id, zone, { misura: comando === 'misura' }), img = await loadImage(path)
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
    for (const esito of [riga, riga.anteprima]) {
      if (!esito) continue
      const { denominatori: d, apertureSpurie } = esito.verifica ?? {}
      const riepilogo = d?.abbinate != null && d.abbinate + ' su ' + d.osservate + ' centri, ' + apertureSpurie + (apertureSpurie === 1 ? ' spuria' : ' spurie')
      const ipotesi = esito === riga.anteprima && 'anteprima · passo ' + esito.passo.toFixed(2) + ' m · ' + esito.spostate + ' spostamenti'
      if (ipotesi || riepilogo) console.log([riga.id, ipotesi, riepilogo].filter(Boolean).join(' · '))
    }
    return riga
  })
  salva(join(dest, 'rapporto.json'), rapporto)
  scriviRevisione(join(dest, 'index.html'), { dati, percorsi, rapporto })
  console.log(relative(process.cwd(), join(dest, 'index.html')))
}

export function scriviRevisione(file, { dati, percorsi, rapporto, ...opzioni }) {
  const pagina = readFileSync(join(radice, 'scripts/isolati/revisione.html'), 'utf8')
  const controlli = rapporto.map(r => descrivi(r.controlli))
  const contenuto = JSON.stringify({ dati, percorsi, rapporto, controlli, ...opzioni }).replaceAll('<', '\\u003c')
  writeFileSync(file, pagina.replace('/* DATI */', () => contenuto))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(...process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1 })
