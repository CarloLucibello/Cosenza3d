// The photos of a series: roles, reserved shots, segmentation, alignment, and the walls they measure.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { cityPosition } from '../../src/coordinate.ts'
import { radice } from '../facciate/archivio.mjs'
import { citta, muroDi } from '../facciate/citta.mjs'
import { fotoRiservate } from '../facciate/riservate.mjs'
import { otticaScatto } from '../facciate/ottica.mjs'
import { fotoEsclusa } from '../riferimenti.mjs'
import { candidatiEdificio, pathFoto, selezionaRuoli, stimaDirezione, verificaManifesto } from './analisi.mjs'
import { automatizza } from './automatica.mjs'
import { nomeFoto } from './fronti.mjs'
import { azimutVero } from './inquadrati.mjs'

const impronta = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const LOTTO = 256

/** Runs the model on the files it has not seen yet, loading it once. */
export function segmenta(files) {
  for (let i = 0; i < files.length; i += LOTTO)
    execFileSync('uv', ['run', '--script', resolve(radice, 'scripts/facciate/proposte.py'), ...files.slice(i, i + LOTTO)], { cwd: radice, stdio: ['ignore', 'ignore', 'inherit'] })
}

export function leggiMaschere(foto) {
  for (const f of foto) {
    f.maschere = resolve(radice, '.cache/facciate/proposte', f.sha256.slice(0, 16) + '-cd353890.json')
    const data = JSON.parse(readFileSync(f.maschere, 'utf8'))
    if (data.sha256 !== f.sha256 || data.modello?.id !== 'unsloth/sam3.1' || !Array.isArray(data.oggetti)
      || data.size?.[0] !== f.larghezza || data.size[1] !== f.altezza) throw Error('Risultato SAM non valido per ' + basename(f.file))
    f.proposte = data
  }
}

function allinea(foto, cartella) {
  const script = resolve(radice, 'scripts/serie/allinea.py'), file = resolve(cartella, 'allineamento.json')
  const chiave = [impronta(script), ...foto.map(f => f.sha256), ...foto.map(f => impronta(f.maschere))].join('/')
  if (existsSync(file)) {
    const voce = JSON.parse(readFileSync(file, 'utf8'))
    if (voce.chiave === chiave) return voce.dati
  }
  const dati = JSON.parse(execFileSync('uv', ['run', '--script', script, '--foto', ...foto.map(f => f.file), '--maschere', ...foto.map(f => f.maschere)],
    { cwd: radice, encoding: 'utf8', maxBuffer: 16 << 20, stdio: ['ignore', 'pipe', 'inherit'] }))
  mkdirSync(cartella, { recursive: true })
  writeFileSync(file + '.parte', JSON.stringify({ chiave, dati }))
  renameSync(file + '.parte', file)
  return dati
}

/** `digests` lists the check photos of the other series: a copy of one of them must not measure anything. */
export function preparaFoto(manifest, manifestPath, zone, digests = []) {
  verificaManifesto(manifest)
  const foto = selezionaRuoli(manifest.foto).map(f => {
    const file = resolve(pathFoto(manifestPath, f.file))
    if (!existsSync(file)) throw new Error(`File immagine assente: ${file}`)
    const sha256 = impronta(file)
    if (fotoEsclusa(sha256)) throw Error('Schermata Street View esclusa dalla lettura')
    return {
      id: f.id, file, sha256, ruolo: f.ruoloSerie, esclusaStime: f.esclusaStime, larghezza: f.larghezza, altezza: f.altezza,
      posizione: f.latitudine == null ? null : cityPosition(f.latitudine, f.longitudine),
      gpsPrecisioneM: f.gps_precisione ?? null, inclinazione: f.inclinazione ?? null,
      ottica: otticaScatto(f, manifest.id),
      direzione: stimaDirezione({ direzione: f.direzione == null ? null : azimutVero(f) }),
    }
  })
  const catalogate = zone.flatMap(z => z.foto), riservate = fotoRiservate(radice, catalogate), viste = new Set()
  for (const sha of digests) riservate.digests.add(sha)
  for (const f of [...catalogate, ...foto])
    if (f.esclusaStime || riservate.ids.has(f.id) || riservate.ids.has(nomeFoto(f))) riservate.digests.add(f.sha256)
  for (const f of foto) {
    f.riservata = riservate.digests.has(f.sha256)
    if (f.riservata || viste.has(f.sha256)) f.esclusaStime = true
    viste.add(f.sha256)
  }
  return foto
}

export function candidatiFoto(f) {
  f.candidati = candidatiEdificio(f.posizione, f.direzione, citta().edifici, { muroDi, precisioneM: f.gpsPrecisioneM })
  return f
}

/** Walls measured by at least two shots that agree. */
export async function leggiSerie(manifest, foto, cartella, avviso) {
  const viste = foto.filter(f => !f.esclusaStime).map(candidatiFoto)
  if (viste.length < 2) return { gruppi: [], fronti: [], isolato: { foto: [], fronti: [] } }
  segmenta(viste.map(f => f.file))
  leggiMaschere(viste)
  const { foto: allineate, coppie } = allinea(viste, cartella)
  viste.forEach((f, i) => {
    f.allineamento = allineate[i]
    if (f.allineamento.size[0] !== f.larghezza || f.allineamento.size[1] !== f.altezza) throw Error('Dimensioni diverse dal manifesto per ' + f.id)
  })
  avviso?.('cerco il punto di scatto')
  return automatizza(viste, coppie, manifest)
}
