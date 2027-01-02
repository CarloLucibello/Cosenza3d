// The buildings predicted for each photo and the method that produced the prediction.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { coordinate, sorgente } from '../strumenti.mjs'
import { extensions } from '../../src/areas.ts'
import { cityPosition } from '../../src/coordinate.ts'
import { whereIs } from '../../src/site/luogo.ts'
import { radice } from '../facciate/archivio.mjs'
import { SOGLIE } from '../serie/inquadrati.mjs'

export const VISTE = ['incerta', 'frontale', 'scorcio', 'dettaglio', 'alto'], ASSENTE = 'assente'
export const edificioDi = soggetto => soggetto?.startsWith('edificio-') ? soggetto.slice('edificio-'.length) : null

/** A photo as the service lists it, with its position in the metres of the game. */
export const scattoDi = s => ({
  posizione: s?.latitudine == null ? null : cityPosition(s.latitudine, s.longitudine), precisione: s?.gps_precisione ?? undefined,
  direzione: s?.direzione, nord: s?.nord, inclinazione: s?.inclinazione, size: [s?.larghezza, s?.altezza],
  ...s?.focale_35 && { focale35: s.focale_35 },
})

/** What a calculation depends on: the city and the code that reads it. */
export const fileMetodo = () => [
  ...coordinate,
  'src/estensioni.json', ...['geo', 'areas', 'riverbed', 'numeri', 'duomo/piazza', 'duomo/plan', 'duomo/rilievo', 'site/ottica', 'impalcati', 'lungofiume', 'walk/deck'].map(x => 'src/' + x + '.ts'),
  ...['buildings.json', 'network.json', 'terrain.bin', 'valley.bin', ...['ovest', 'nord', 'est', 'rende', 'collegamento', ...extensions.map(e => e.id)].flatMap(x => [x + '.json', x + '.bin'])].map(x => 'public/data/' + x),
  ...['facciate/citta', 'facciate/geometria', 'serie/inquadrati', 'serie/viste', 'serie/analisi', 'raccolta/decisioni', 'raccolta/posizioni'].map(x => 'scripts/' + x + '.mjs'),
  ...['foto/geometria', 'foto/spigoli'].map(sorgente),
]
/** When it changes, an older answer is to be given again. */
export function improntaMetodo() {
  const hash = createHash('sha256')
  for (const file of fileMetodo()) hash.update(readFileSync(join(radice, file)))
  return hash.digest('hex')
}

// The views that the page asked for, in order, to whoever photographed one building.
const PASSI = ['scorcio', 'frontale', 'scorcio', 'dettaglio']
/**
 * Where a photo counts when it shows no known building: the place or the sector it was taken in. Without a position only its series is left,
 * with the building or the place its author named. `noti` are the subjects of the atlas.
 */
export function ripiegoDi({ posizione, riferimento, edificio, modo, ordine }, atlante, noti) {
  const suo = 'edificio-' + edificio
  if (!posizione && noti.has(suo)) return { soggetto: suo, vista: modo === 'palazzo' && PASSI[ordine - 1] || 'incerta' }
  const soggetto = posizione ? whereIs(atlante, { point: posizione, hint: riferimento }).riferimento : riferimento
  return noti.has(soggetto) ? { soggetto, vista: 'incerta' } : null
}

/** The calculated subjects of a photo, the most evident first. The fallback covers photos with no recognized building. */
export function decidi({ esito, ripiego = null, soglia = SOGLIE.sicuro }) {
  const palazzi = esito?.palazzi ?? [], calcolati = new Map(palazzi.map(b => ['edificio-' + b.sagoma, b]))
  const p = s => calcolati.get(s)?.p ?? (esito && edificioDi(s) ? 0 : null)
  const soggetti = palazzi.filter(b => b.p >= soglia).sort((a, b) => b.quadro - a.quadro)
    .map(b => ({ soggetto: 'edificio-' + b.sagoma, vista: b.vista, origine: 'calcolo', p: b.p }))
  if (ripiego && !soggetti.length) soggetti.push({ ...ripiego, origine: 'calcolo', p: null })
  return { soggetti, p }
}

/** An explicit exclusion in Regia applies to the choice of fronts. Scores still come from the calculation. */
export function vedute(palazzi, viste) {
  const esclusi = new Set(viste.filter(v => v.origine === 'persona' && v.vista === ASSENTE).map(v => edificioDi(v.soggetto)))
  return palazzi?.filter(b => !esclusi.has(b.sagoma))
}

/** Recalculate new photos and photos decided by an older method, including the former revision-based fingerprints. */
export async function rivedi(scatti, { metodo, calcola, ripiego, soglia = SOGLIE.sicuro }) {
  const daFare = scatti.filter(s => s.decisa_con !== metodo), esiti = daFare.length ? await calcola(daFare) : new Map()
  const decisioni = daFare.map(s => {
    const { soggetti, p } = decidi({ esito: esiti.get(s.foto), ripiego: ripiego(s), soglia })
    const scelte = s.viste.filter(v => v.origine === 'persona')
    return {
      foto: s.foto, metodo, soggetti,
      p: Object.fromEntries([...soggetti, ...scelte].map(v => [v.soggetto, p(v.soggetto)]).filter(([, n]) => n != null)),
    }
  })
  const nuove = new Map(decisioni.map(d => [d.foto, d.soggetti]))
  const accolte = new Set()
  for (const s of scatti.filter(s => s.stato === 'ricevuto')) {
    const scelte = new Map(s.viste.filter(v => v.origine === 'persona').map(v => [v.soggetto, v.vista]))
    const calcolate = nuove.get(s.foto) ?? s.viste
    const riconosciute = calcolate.some(v => v.origine === 'calcolo' && v.p >= soglia && edificioDi(v.soggetto) &&
      v.vista !== ASSENTE && scelte.get(v.soggetto) !== ASSENTE)
    const confermate = [...scelte].some(([soggetto, vista]) => edificioDi(soggetto) && vista !== ASSENTE)
    if (riconosciute || confermate) accolte.add(s.contributo)
  }
  return { decisioni, accolte: [...accolte] }
}
