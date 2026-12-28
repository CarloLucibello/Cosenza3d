#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, mkdirSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { cityPosition } from '../src/geo.ts'
import { citta, muroDi } from './facciate/citta.mjs'
import { fotoRiservate } from './isolati/riservate.mjs'
import { catalogo, fotoEsclusa } from './riferimenti.mjs'
import { leggiFronti } from './serie/fronti.mjs'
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
const usage = 'Uso: npm run serie -- <serie.json | cartella> [--solo-posa | --isolato file.json]'

function impronta(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

function segmentaFoto(foto) {
  execFileSync('uv', [
    'run', '--script', resolve(root, 'scripts/facciate/proposte.py'), ...foto.map(f => f.file),
  ], { cwd: root, stdio: 'inherit' })
  for (const f of foto) {
    f.maschere = resolve(root, '.cache/facciate/proposte', f.sha256.slice(0, 16) + '-cd353890.json')
    const data = JSON.parse(readFileSync(f.maschere, 'utf8'))
    if (data.sha256 !== f.sha256 || data.modello?.id !== 'unsloth/sam3.1'
      || !data.modello.revisione.startsWith('cd353890') || data.soglia !== .3 || !Array.isArray(data.oggetti)) {
      throw Error('Risultato SAM non valido per ' + basename(f.file))
    }
    f.proposte = data
  }
}

function allinea(foto) {
  const args = [
    'run', '--script', resolve(root, 'scripts/serie/allinea.py'),
    '--foto', ...foto.map(f => f.file),
  ]
  const withMasks = foto.filter(f => f.maschere)
  if (withMasks.length === foto.length && withMasks.length) {
    args.push('--maschere', ...withMasks.map(f => f.maschere))
  }
  const raw = execFileSync('uv', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  return JSON.parse(raw)
}

export function analizza(manifest, manifestPath, { segmenta = true, isolato, cittaDati = citta() } = {}) {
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
    const candidati = posizione
      ? candidatiEdificio(posizione, direzione, cittaDati.edifici, { muroDi })
      : []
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
      candidati,
      avvisi,
      segmentazione: null,
    }
  })
  const riservate = fotoRiservate(root, catalogo().flatMap(z => z.foto))
  const protette = new Set(foto.filter(f => f.esclusaStime).map(f => f.sha256))
  const viste = new Set()
  for (const f of foto) {
    if (f.esclusaStime) continue
    if (protette.has(f.sha256) || riservate.digests.has(f.sha256) || riservate.ids.has(f.id)) {
      f.avvisi.push('Scatto riservato alla verifica')
      f.esclusaStime = true
    } else if (viste.has(f.sha256)) {
      f.avvisi.push('Doppione di uno scatto precedente')
      f.esclusaStime = true
    }
    viste.add(f.sha256)
  }
  const partecipanti = foto.filter(f => !f.esclusaStime)
  if (!partecipanti.length) throw Error('Nessuna immagine di lavoro utilizzabile')
  if (segmenta) segmentaFoto(partecipanti)
  const allineamento = allinea(partecipanti)
  partecipanti.forEach((f, i) => {
    f.allineamento = allineamento.foto[i]
    const [w, h] = f.allineamento.size
    if (w !== f.larghezza || h !== f.altezza) throw Error('Dimensioni diverse dal manifesto per ' + f.id)
    if (!f.allineamento.trasformazione) f.avvisi.push('Allineamento alla prima vista interrotto')
  })
  const perFoto = partecipanti.map((f, index) => {
    const data = f.proposte
    const fit = f.allineamento
    const letture = (data?.oggetti ?? []).map((object, i) => ({
      classe: object.classe,
      confidenza: object.punteggio,
      riquadro: object.riquadro,
      boxComune: fit?.trasformazione
        ? proiettaRiquadro(object.riquadro, fit.trasformazione, fit.scala)
        : null,
      colore: allineamento?.foto[index]?.coloreMaschere?.[i]?.colore ?? null,
    }))
    f.segmentazione = data ? { modello: data.modello, istanze: data.oggetti.length } : null
    return { id: f.id, letture }
  })
  const osservazioniCondivise = fondiMaschere(perFoto)
  const righe = righeFinestre(osservazioniCondivise)
  const focali = {
    stato: 'non stimata',
    motivazione: 'Le omografie allineano una superficie proiettata; non determinano una focale fisica comune né una posa 3D.',
  }
  let candidati = partecipanti.flatMap(f => f.candidati)
  if (manifest.edificio) {
    candidati.push(...candidatiDaEdificio(manifest.edificio, cittaDati.edifici, 45, muroDi))
  }
  candidati = [...new Map(candidati.map(candidate => [candidate.id, candidate])).values()]
  const candidatiReport = candidati.map(({ id, distanzaM, distanzaCentroM, scartoDirezioneGradi, punteggio, fiducia, lati = [] }) => ({
    id, distanzaM, distanzaCentroM, scartoDirezioneGradi, punteggio, fiducia, lati,
  }))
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
    segmentazione: f.segmentazione,
    allineamento: f.allineamento ? {
      size: f.allineamento.size,
      trasformazione: f.allineamento.trasformazione,
      scala: f.allineamento.scala,
    } : null,
  }))
  return {
    versione: 1,
    id: manifest.id,
    modo: manifest.modo,
    edificioDichiarato: manifest.edificio ?? null,
    focali,
    allineamento: {
      metodo: 'ORB/SIFT + omografie RANSAC tra viste adiacenti',
      ancora: partecipanti[0]?.id ?? null,
      coppie: allineamento?.coppie ?? [],
      tipo: 'riferimento 2D; le interruzioni non vengono colmate',
    },
    foto: fotoReport,
    candidatiSagome: candidatiReport,
    osservazioniCondivise,
    lettureSingole: perFoto,
    righeFinestre: righe,
    fronti: isolato ? leggiFronti(isolato, partecipanti) : [],
    avvisi: [
      'Verifica sagome, gronde e quote LiDAR prima di accettare una posa.',
      'Le viste di verifica e ogni ottavo scatto restano esclusi dalle stime.',
      'I colori descrivono gli oggetti nelle maschere SAM. Le righe di finestre possono includere più edifici.',
      'Usa copie private e controlla che volti e targhe siano coperti.',
    ],
  }
}

function elabora(path, opzioni) {
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  const report = analizza(manifest, path, opzioni)
  const out = resolve(root, '.cache/serie', report.id)
  mkdirSync(out, { recursive: true })
  const dest = resolve(out, opzioni.segmenta ? 'lettura.json' : 'posa.json')
  writeFileSync(dest, JSON.stringify(report, null, 2) + '\n')
  const buone = report.allineamento.coppie.filter(c => c.accettata).length
  console.log(`${dest} · coppie allineate ${buone}/${report.allineamento.coppie.length} · ${report.fronti.length} fronti`)
}

function main([input, mode, source, ...rest]) {
  if (!input || input.startsWith('-') || rest.length || (mode === '--isolato' ? !source : source || mode && mode !== '--solo-posa')) {
    throw Error(usage)
  }
  const opzioni = { segmenta: mode !== '--solo-posa', isolato: source ? JSON.parse(readFileSync(source, 'utf8')) : null }
  const base = resolve(input)
  if (!statSync(base).isDirectory()) return elabora(base, opzioni)
  const files = readdirSync(base, { recursive: true }).filter(f => basename(f) === 'serie.json').sort()
  if (!files.length) throw Error('Nessun file serie.json nella cartella')
  for (const file of files) {
    try { elabora(resolve(base, file), opzioni) }
    catch (error) {
      console.error(file, error.message)
      process.exitCode = 1
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)) }
  catch (error) { console.error(error.message); process.exitCode = 1 }
}
