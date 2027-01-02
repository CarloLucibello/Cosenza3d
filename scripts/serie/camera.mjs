import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { coordinate, sorgente } from '../strumenti.mjs'
import { trovaCamera } from '../facciate/automatica.mjs'
import { radice } from '../facciate/archivio.mjs'
import { citta, sagome } from '../facciate/citta.mjs'
import { riservaSpigoli, verificaSpigoli } from './spigoli-controllo.mjs'
import { lente } from './inquadrati.mjs'

const cache = join(radice, '.cache/serie/camere')
let versione

function versionePosa() {
  const hash = createHash('sha256')
  const dati = ['buildings.json', 'network.json', 'terrain.bin', 'valley.bin',
    ...['ovest', 'nord', 'est', 'rende', 'collegamento'].flatMap(x => [x + '.json', x + '.bin'])]
  const terreno = ['geo', 'areas', 'riverbed', 'numeri', 'duomo/piazza', 'duomo/plan', 'duomo/rilievo']
  for (const file of ['scripts/serie/camera.mjs', 'scripts/serie/spigoli-controllo.mjs', ...coordinate,
    ...terreno.map(x => 'src/' + x + '.ts'), ...dati.map(x => 'public/data/' + x),
    ...['segmenti.py', 'automatica.mjs', 'citta.mjs', 'geometria.mjs'].map(x => 'scripts/facciate/' + x),
    ...['foto/geometria', 'foto/spigoli', 'foto/posa-spigoli', 'foto/posa-punti'].map(sorgente)])
    hash.update(readFileSync(join(radice, file)))
  return hash.digest('hex')
}

export function ricerca(f, edificio) {
  const ids = edificio ? [edificio] : f.candidati.map(b => b.id)
  const parti = sagome(ids)
  if (!parti.length) return null
  const size = [f.larghezza, f.altezza], orizzonte = f.proposte.cielo
  const ottica = f.ottica?.fov >= 14 && f.ottica.fov <= 92 ? { fov: f.ottica.fov, scarto: f.ottica.scarto } : undefined
  if (f.posizione) {
    const precisione = f.gpsPrecisioneM ?? 10, raggio = Math.max(10, Math.min(40, 2 * precisione))
    const noti = f.direzione && Number.isFinite(f.inclinazione)
      ? { ...(ottica ?? lente(size)), inclinazione: f.inclinazione, precisione } : null
    return { size, orizzonte, sagome: ids, centro: [f.posizione.x, f.posizione.z], centroGPS: true,
      raggio, passo: Math.max(1.5, raggio / 12), azimutBussola: f.direzione?.gradi,
      ...(noti ? { noti } : ottica && { lenteExif: ottica }) }
  }
  const punti = parti.flatMap(b => b.ring)
  const centro = [0, 1].map(i => punti.reduce((s, p) => s + p[i], 0) / punti.length)
  return { size, orizzonte, sagome: ids, centro, ...ottica && { lenteExif: ottica } }
}

export async function stimaCamera(f, dati, { soloCache = false } = {}) {
  versione ??= versionePosa()
  const id = createHash('sha256').update(versione).update(f.sha256).update(JSON.stringify(dati)).digest('hex')
  const file = join(cache, id + '.json')
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  if (soloCache) return null
  execFileSync('uv', ['run', '--script', 'scripts/facciate/segmenti.py', f.file], { cwd: radice, stdio: ['ignore', 'ignore', 'inherit'] })
  const segmenti = JSON.parse(readFileSync(join(radice, '.cache/facciate/segmenti', f.sha256.slice(0, 16) + '.json')))
  if (segmenti.size[0] !== f.larghezza || segmenti.size[1] !== f.altezza) throw Error('Scala errata dei segmenti di ' + f.id)
  const { calcolo, controllo } = riservaSpigoli(segmenti.segmenti, dati.size)
  const risultato = await trovaCamera({ ...dati, segmenti: calcolo }, { prove: ['strada'] })
  risultato.spigoli = verificaSpigoli(risultato.candidate[0], dati.size, controllo, citta())
  if (risultato.spigoli.stato === 'discordante') risultato.livello = 'incerta'
  mkdirSync(cache, { recursive: true })
  const temp = file + '.' + process.pid
  writeFileSync(temp, JSON.stringify(risultato))
  renameSync(temp, file)
  return risultato
}
