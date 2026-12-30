#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, mkdirSync, renameSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { cityPosition } from '../src/geo.ts'
import { citta, muroDi } from './facciate/citta.mjs'
import { fotoRiservate } from './isolati/riservate.mjs'
import { scriviRevisione } from './isolati.mjs'
import { revisioneSerie } from './serie/revisione.mjs'
import { automatizza } from './serie/automatica.mjs'
import { aggiungiProspetti, raggruppaProspetti } from './serie/prospetti.mjs'
import { catalogo, fotoEsclusa } from './riferimenti.mjs'
import { leggiFronti, nomeFoto, pianoSerie } from './serie/fronti.mjs'
import {
  candidatiDaEdificio,
  candidatiEdificio,
  fondiMaschere,
  pathFoto,
  proiettaRiquadro,
  righeFinestre,
  selezionaRuoli,
  stimaDirezione,
  verificaManifesto,
} from './serie/analisi.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const usage = 'Uso: npm run serie -- <serie.json | cartella> [--applica | --solo-posa | --isolato file.json]'

function impronta(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

function segmentaFoto(foto) {
  execFileSync('uv', [
    'run', '--script', resolve(root, 'scripts/facciate/proposte.py'), ...foto.map(f => f.file),
  ], { cwd: root, stdio: 'inherit' })
}

function leggiMaschere(foto) {
  for (const f of foto) {
    f.maschere = resolve(root, '.cache/facciate/proposte', f.sha256.slice(0, 16) + '-cd353890.json')
    const data = JSON.parse(readFileSync(f.maschere, 'utf8'))
    if (data.sha256 !== f.sha256 || data.modello?.id !== 'unsloth/sam3.1'
      || !data.modello.revisione.startsWith('cd353890') || data.soglia !== .3 || !Array.isArray(data.oggetti)
      || data.size?.[0] !== f.larghezza || data.size[1] !== f.altezza) {
      throw Error('Risultato SAM non valido per ' + basename(f.file))
    }
    f.proposte = data
  }
}

function allinea(foto, cartella) {
  const script = resolve(root, 'scripts/serie/allinea.py')
  const args = ['run', '--script', script, '--foto', ...foto.map(f => f.file)]
  const withMasks = foto.filter(f => f.maschere)
  if (withMasks.length === foto.length && withMasks.length) {
    args.push('--maschere', ...withMasks.map(f => f.maschere))
  }
  const file = cartella && resolve(cartella, withMasks.length ? 'allineamento.json' : 'allineamento-posa.json')
  const chiave = file && [impronta(script), ...foto.map(f => f.sha256), ...withMasks.map(f => impronta(f.maschere))].join('/')
  if (file && existsSync(file)) {
    try {
      const voce = JSON.parse(readFileSync(file, 'utf8'))
      if (voce.chiave === chiave && voce.dati?.foto?.length === foto.length) return voce.dati
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e
    }
  }
  const raw = execFileSync('uv', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const dati = JSON.parse(raw)
  if (file) {
    mkdirSync(cartella, { recursive: true })
    const temporaneo = file + '.' + process.pid
    writeFileSync(temporaneo, JSON.stringify({ chiave, dati }))
    renameSync(temporaneo, file)
  }
  return dati
}

export function preparaFoto(manifest, manifestPath, zone, controllo = []) {
  verificaManifesto(manifest)
  const foto = selezionaRuoli(manifest.foto).map(f => {
    const file = pathFoto(manifestPath, f.file)
    if (!existsSync(file)) throw new Error(`File immagine assente: ${file}`)
    const sha256 = impronta(file)
    if (fotoEsclusa(sha256)) throw Error('Schermata Street View esclusa dalla lettura')
    const posizione = f.latitudine == null
      ? null
      : cityPosition(f.latitudine, f.longitudine)
    const direzione = stimaDirezione(f)
    const avvisi = []
    if (f.latitudine != null && !posizione) avvisi.push('GPS fuori dall’area della città')
    if (!direzione) avvisi.push('bussola assente: nessun orientamento dedotto dal percorso')
    return {
      id: f.id,
      ruolo: f.ruoloSerie,
      esclusaStime: f.esclusaStime,
      larghezza: f.larghezza,
      altezza: f.altezza,
      file: resolve(file),
      sha256,
      posizione,
      gpsPrecisioneM: f.gps_precisione ?? null,
      direzione,
      nord: f.nord ?? null,
      inclinazione: f.inclinazione ?? null,
      scattataIl: f.scattata_il ?? null,
      istante: f.istante ?? null,
      avvisi,
      segmentazione: null,
    }
  })
  const catalogate = zone.flatMap(z => z.foto)
  const riservate = fotoRiservate(root, catalogate)
  if (!Array.isArray(controllo)) throw Error('Elenco dei controlli non valido')
  for (const id of controllo) riservate.ids.add(id)
  for (const f of [...catalogate, ...foto]) {
    if (f.esclusaStime || riservate.ids.has(f.id) || riservate.ids.has(nomeFoto(f))) riservate.digests.add(f.sha256)
  }
  const viste = new Set()
  for (const f of foto) {
    if (f.esclusaStime) continue
    if (riservate.digests.has(f.sha256)) {
      f.avvisi.push('Scatto riservato alla verifica')
      f.esclusaStime = true
    } else if (viste.has(f.sha256)) {
      f.avvisi.push('Doppione di uno scatto precedente')
      f.esclusaStime = true
    }
    viste.add(f.sha256)
  }
  return foto
}

export function raccogliSagome(partecipanti, vicine) {
  const perId = new Map()
  function aggiungi({ id, lati, ...stima }, foto) {
    if (!perId.has(id)) perId.set(id, { id, lati: [], riscontri: [] })
    const b = perId.get(id)
    if (foto) {
      b.riscontri.push({ foto, ...stima, lati: lati.map(l => l.lato) })
      if (b.punteggio == null || stima.punteggio > b.punteggio) Object.assign(b, stima)
    } else {
      b.distanzaCentroM = stima.distanzaCentroM
      if (!b.riscontri.length) b.fiducia = stima.fiducia
    }
    for (const l of lati) if (!b.lati.some(p => p.lato === l.lato)) b.lati.push(l)
  }
  for (const f of partecipanti) for (const c of f.candidati) aggiungi(c, f.id)
  for (const c of vicine) aggiungi(c)
  return [...perId.values()].sort((a, b) => b.riscontri.length - a.riscontri.length || (b.punteggio ?? 0) - (a.punteggio ?? 0))
}

export function leggiSerie(manifest, foto, zone, { segmenta = true, isolato, cittaDati = citta(), cache = false, pronte = false, automatico = false }) {
  const partecipanti = foto.filter(f => !f.esclusaStime)
  if (!partecipanti.length && !automatico) throw Error('Nessuna immagine di lavoro utilizzabile')
  const piano = isolato ? pianoSerie(isolato, foto, zone) : []
  for (const f of partecipanti) {
    f.candidati = candidatiEdificio(f.posizione, f.direzione, cittaDati.edifici, { muroDi, precisioneM: f.gpsPrecisioneM })
  }
  if (segmenta && (!automatico || partecipanti.length >= 2)) {
    if (!pronte) segmentaFoto(partecipanti)
    leggiMaschere(partecipanti)
  }
  const allineamento = partecipanti.length ? allinea(partecipanti, cache && resolve(root, '.cache/serie', manifest.id)) : { foto: [], coppie: [] }
  partecipanti.forEach((f, i) => {
    f.allineamento = allineamento.foto[i]
    const [w, h] = f.allineamento.size
    if (w !== f.larghezza || h !== f.altezza) throw Error('Dimensioni diverse dal manifesto per ' + f.id)
    if (!f.allineamento.trasformazione) f.avvisi.push('Allineamento alla prima vista interrotto')
  })
  const perFoto = partecipanti.map(f => {
    const data = f.proposte
    const fit = f.allineamento
    const letture = (data?.oggetti ?? []).map((object, i) => ({
      classe: object.classe,
      confidenza: object.punteggio,
      riquadro: object.riquadro,
      boxComune: proiettaRiquadro(object.riquadro, fit.relativa, fit.scala),
      colore: fit.coloreMaschere[i]?.colore ?? null,
    }))
    f.segmentazione = data ? { modello: data.modello, istanze: data.oggetti.length } : null
    return { id: f.id, gruppo: partecipanti[fit.gruppo].id, letture }
  })
  const osservazioniCondivise = [], righe = []
  for (const [gruppo, scatti] of Map.groupBy(perFoto, f => f.gruppo)) {
    const oggetti = fondiMaschere(scatti)
    for (const oggetto of oggetti) osservazioniCondivise.push({ gruppo, ...oggetto })
    for (const riga of righeFinestre(oggetti)) righe.push({ gruppo, ...riga })
  }
  const focali = {
    stato: 'non stimata',
    motivazione: 'Le omografie allineano una superficie proiettata; non determinano una focale fisica comune né una posa 3D.',
  }
  const vicine = manifest.edificio ? candidatiDaEdificio(manifest.edificio, cittaDati.edifici, 45, muroDi) : []
  const fotoReport = foto.map(f => ({
    id: f.id,
    ruolo: f.ruolo,
    esclusaStime: f.esclusaStime,
    dimensioni: [f.larghezza, f.altezza],
    sha256: f.sha256,
    gps: f.posizione ? { x: f.posizione.x, z: f.posizione.z, precisioneM: f.gpsPrecisioneM } : null,
    direzione: f.direzione,
    nord: f.nord,
    inclinazione: f.inclinazione,
    scattataIl: f.scattataIl,
    istante: f.istante,
    avvisi: f.avvisi,
    candidati: f.candidati?.map(c => ({ id: c.id, lati: c.lati.map(l => l.lato) })),
    segmentazione: f.segmentazione,
    allineamento: f.allineamento ? {
      size: f.allineamento.size,
      gruppo: partecipanti[f.allineamento.gruppo].id,
      relativa: f.allineamento.relativa,
      trasformazione: f.allineamento.trasformazione,
      scala: f.allineamento.scala,
    } : null,
  }))
  const report = {
    versione: 2,
    id: manifest.id,
    modo: manifest.modo,
    edificioDichiarato: manifest.edificio ?? null,
    misureDichiarate: manifest.misure ?? null,
    focali,
    allineamento: {
      metodo: 'ORB/SIFT + omografie RANSAC tra viste adiacenti',
      ancora: partecipanti[0]?.id ?? null,
      coppie: allineamento.coppie.map(({ punti, ...c }, i) => ({ da: partecipanti[i].id, a: partecipanti[i + 1].id, ...c })),
      tipo: 'riferimenti 2D separati dopo ogni interruzione',
    },
    foto: fotoReport,
    candidatiSagome: raccogliSagome(partecipanti, vicine),
    osservazioniCondivise,
    lettureSingole: perFoto,
    righeFinestre: righe,
    fronti: leggiFronti(piano, partecipanti),
    avvisi: [
      'Verifica sagome, gronde e quote LiDAR prima di accettare una posa.',
      'Le viste di verifica e ogni ottavo scatto restano esclusi dalle stime.',
      'I colori descrivono gli oggetti nelle maschere SAM. Le righe di finestre possono includere più edifici.',
      'Usa copie private e controlla che volti e targhe siano coperti.',
    ],
  }
  return { report, partecipanti, coppie: allineamento.coppie }
}

export function analizza(manifest, manifestPath, opzioni = {}) {
  const zone = catalogo()
  const foto = preparaFoto(manifest, manifestPath, zone, opzioni.isolato?.controllo)
  return leggiSerie(manifest, foto, zone, opzioni).report
}

function salva(file, dati) {
  const temp = file + '.' + process.pid
  writeFileSync(temp, JSON.stringify(dati, null, 2) + '\n')
  renameSync(temp, file)
}

async function elabora({ manifest, foto, path }, zone, opzioni) {
  const { report, partecipanti, coppie } = leggiSerie(manifest, foto, zone, { ...opzioni, cache: true })
  const out = resolve(root, '.cache/serie', report.id)
  mkdirSync(out, { recursive: true })
  let isolato = opzioni.isolato
  if (opzioni.automatico) {
    const r = await automatizza(partecipanti, coppie, manifest)
    report.gruppi = r.gruppi
    if (!partecipanti.length) report.gruppi.push({ insufficiente: true, motivi: ['Tutte le foto sono riservate alla verifica'] })
    report.fronti = r.fronti
    if (r.fronti.length) isolato = r.isolato
  }
  const dest = resolve(out, opzioni.segmenta ? 'lettura.json' : 'posa.json')
  salva(dest, report)
  const buone = report.allineamento.coppie.filter(c => c.accettata).length
  console.log(`${dest} · coppie allineate ${buone}/${report.allineamento.coppie.length} · ${report.fronti.length} fronti`)
  if (isolato) scriviRevisione(resolve(out, 'fronti.html'), revisioneSerie(report, manifest, path, isolato))
  if (opzioni.automatico ? report.gruppi.some(g => g.motivi.length && !g.insufficiente) : !isolato) {
    const scelta = revisioneSerie(report, manifest, path)
    if (scelta) {
      const pagina = resolve(out, 'scegli.html')
      scriviRevisione(pagina, scelta)
      console.log(pagina)
    }
  }
  return { id: report.id, gruppi: report.gruppi }
}

export function separaControlli(serie) {
  const riservate = new Set(serie.flatMap(s => s.foto.filter(f => f.ruolo === 'verifica').map(f => f.sha256)))
  const uniche = new Map()
  for (const { foto } of serie) for (const f of foto) {
    if (f.esclusaStime) continue
    if (riservate.has(f.sha256)) {
      f.esclusaStime = true
      f.avvisi.push('Scatto di verifica in un’altra serie')
    }
  }
  for (const { foto } of serie) {
    const lavoro = foto.filter(f => !f.esclusaStime)
    if (lavoro.length >= 2) for (const f of lavoro) uniche.set(f.sha256, f)
  }
  return [...uniche.values()]
}

async function main([input, mode, source, ...rest]) {
  if (!input || input.startsWith('-') || rest.length || (mode === '--isolato' ? !source : source || mode && !['--solo-posa', '--applica'].includes(mode))) {
    throw Error(usage)
  }
  const opzioni = { automatico: !mode || mode === '--applica', segmenta: mode !== '--solo-posa',
    isolato: source ? JSON.parse(readFileSync(source, 'utf8')) : null }
  const base = resolve(input), lotto = statSync(base).isDirectory()
  const files = lotto ? readdirSync(base, { recursive: true }).filter(f => basename(f) === 'serie.json').sort() : [base]
  if (!files.length) throw Error('Nessun file serie.json nella cartella')
  const zone = catalogo(), serie = [], risultati = [], errori = [], ids = new Set()
  const errore = (file, e) => {
    console.error(file, e.message)
    errori.push({ file, motivo: e.message })
    process.exitCode = 1
  }
  for (const file of files) {
    try {
      const path = resolve(base, file), manifest = JSON.parse(readFileSync(path, 'utf8'))
      const foto = preparaFoto(manifest, path, zone, opzioni.isolato?.controllo)
      if (ids.has(manifest.id)) throw Error('Serie ripetuta nel lotto')
      ids.add(manifest.id)
      serie.push({ path, manifest, foto })
    } catch (e) { errore(file, e) }
  }
  const scatti = separaControlli(serie)
  if (opzioni.automatico && serie.length > 1 && scatti.length) {
    try {
      for (let i = 0; i < scatti.length; i += 256) segmentaFoto(scatti.slice(i, i + 256))
      opzioni.pronte = true
    } catch { console.warn('Ripeto la segmentazione per singola serie') }
  }
  scatti.length = 0
  for (const s of serie) {
    try { risultati.push(await elabora(s, zone, opzioni)) }
    catch (e) { errore(s.path, e) }
    s.foto = []
  }
  if (!opzioni.automatico || !lotto && !risultati.length) return
  const nome = lotto ? 'lotto-' + createHash('sha256').update(base).digest('hex').slice(0, 16) : risultati[0].id
  const out = resolve(root, '.cache/serie', nome)
  mkdirSync(out, { recursive: true })
  const { prospetti, eccezioni, insufficienti } = raggruppaProspetti(risultati)
  salva(resolve(out, 'prospetti.json'), prospetti)
  salva(resolve(out, 'eccezioni.json'), { eccezioni, insufficienti, errori })
  const quanti = Object.values(prospetti).reduce((n, lati) => n + Object.keys(lati).length, 0)
  console.log(out + ' · prospetti ' + quanti + ' · da verificare ' + eccezioni.length + ' · dati insufficienti ' + insufficienti.length + ' · errori ' + errori.length)
  if (mode === '--applica' && !errori.length && quanti) {
    const { muriGenerici } = await import('./serie/generici.mjs')
    const generico = await muriGenerici()
    const file = resolve(root, 'public/data/prospetti.json')
    const attuali = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
    const aggiunti = aggiungiProspetti(attuali, prospetti, generico)
    if (aggiunti) salva(file, attuali)
    console.log('Aggiunti ' + aggiunti + ' · già presenti o con modello dedicato ' + (quanti - aggiunti))
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(process.argv.slice(2)) }
  catch (error) { console.error(error.message); process.exitCode = 1 }
}
