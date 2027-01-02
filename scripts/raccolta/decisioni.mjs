// Which buildings each received photo shows, decided without anybody: a calculation, corrected by whoever looked at the photo.
// Nothing here is final. A decision keeps the method it came from, and a better method makes it again.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { extensions } from '../../src/areas.ts'
import { cityPosition } from '../../src/geo.ts'
import { whereIs } from '../../src/site/luogo.ts'
import { radice } from '../facciate/archivio.mjs'
import { SOGLIE } from '../serie/inquadrati.mjs'

export const VISTE = ['incerta', 'frontale', 'scorcio', 'dettaglio', 'alto'], ASSENTE = 'assente'
/** Somebody looked and could not tell: the calculation decides, and nobody is asked again. */
export const IRRISOLTO = '?'
export const edificioDi = soggetto => soggetto?.startsWith('edificio-') ? soggetto.slice('edificio-'.length) : null

/** A photo as the service lists it, with its position in the metres of the game. */
export const scattoDi = s => ({
  posizione: s?.latitudine == null ? null : cityPosition(s.latitudine, s.longitudine), precisione: s?.gps_precisione ?? undefined,
  direzione: s?.direzione, nord: s?.nord, inclinazione: s?.inclinazione, size: [s?.larghezza, s?.altezza],
  ...s?.focale_35 && { focale35: s.focale_35 },
})

/** What a calculation depends on: the city and the code that reads it. */
export const fileMetodo = () => [
  'src/estensioni.json', ...['geo', 'areas', 'riverbed', 'numeri', 'duomo/piazza', 'duomo/plan', 'duomo/rilievo', 'site/ottica'].map(x => 'src/' + x + '.ts'),
  ...['buildings.json', 'network.json', 'terrain.bin', 'valley.bin', ...['ovest', 'nord', 'est', 'rende', 'collegamento', ...extensions.map(e => e.id)].flatMap(x => [x + '.json', x + '.bin'])].map(x => 'public/data/' + x),
  ...['facciate/citta', 'facciate/geometria', 'facciate/spigoli', 'serie/inquadrati', 'serie/viste', 'serie/analisi', 'raccolta/decisioni'].map(x => 'scripts/' + x + '.mjs'),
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

/**
 * The subjects of a photo, the most evident first. `esito` is what the phone framed, null when it cannot be known, `revisione` the answers of
 * whoever looked at it, `{ soggetto: vista }`, `ripiego` the subject and view it gets when it shows no building. `p` has the confidence in every building.
 */
export function decidi({ esito, revisione = {}, ripiego = null, soglia = SOGLIE.sicuro }) {
  const calcolati = new Map(esito?.palazzi?.map(b => ['edificio-' + b.sagoma, b])), quadro = s => calcolati.get(s)?.quadro ?? 0
  const p = s => calcolati.get(s)?.p ?? (esito && edificioDi(s) ? 0 : null)
  const soggetti = [
    ...[...calcolati].filter(([s, b]) => b.p >= soglia && !Object.hasOwn(revisione, s)).map(([soggetto, { vista }]) => ({ soggetto, vista, origine: 'calcolo', p: p(soggetto) })),
    ...Object.entries(revisione).map(([soggetto, vista]) => ({ soggetto, vista, origine: 'revisione', p: p(soggetto) })),
  ].sort((a, b) => (a.vista === ASSENTE) - (b.vista === ASSENTE) || quadro(b.soggetto) - quadro(a.soggetto))
  if (ripiego && soggetti.every(s => s.vista === ASSENTE && s.soggetto !== ripiego.soggetto)) soggetti.unshift({ ...ripiego, origine: 'calcolo', p: null })
  return { soggetti, p }
}

/** The buildings of a photo for the fronts to work on: who looked at it says what it shows, the calculation how well. `viste` are its decisions. */
export function vedute(palazzi, viste) {
  const detto = new Map(viste.filter(v => v.origine !== 'calcolo').map(v => [edificioDi(v.soggetto), v.vista]))
  return palazzi?.filter(b => detto.get(b.sagoma) !== ASSENTE)
    .map(b => detto.has(b.sagoma) ? { ...b, p: 1, lati: b.lati.map(l => ({ ...l, p: Math.min(1, l.p / b.p) })) } : b)
}

/** How often a confidence agrees with who looked at the photo. `coppie` are `{ presente, p }`. */
export function accordo(coppie, soglia = SOGLIE.sicuro) {
  const conta = prova => coppie.filter(prova).length
  return { giuste: conta(c => c.presente && c.p >= soglia), sbagliate: conta(c => !c.presente && c.p >= soglia), perse: conta(c => c.presente && c.p < soglia), coppie: coppie.length }
}
const errori = a => a.sbagliate + a.perse

/**
 * Decides every photo that is new, was looked at since, or was decided with another method. `scatti` is the list of the service, `calcola(scatti)`
 * gives what each shot framed by id, `revisioni` the answers by code and number of the shot, `ripiego(scatto)` its subject without a building.
 * A method that disagrees more than the one in force with the photos somebody looked at does not touch what is already decided.
 */
export async function rivedi(scatti, { metodo, calcola, revisioni, ripiego, soglia = SOGLIE.sicuro }) {
  const revisione = s => Object.fromEntries(Object.entries(revisioni[s.codice]?.[s.ordine] ?? {}).filter(([, vista]) => vista !== IRRISOLTO))
  const breve = metodo.slice(0, 32), impronta = s => breve + '.' + createHash('sha256').update(JSON.stringify(revisione(s))).digest('hex').slice(0, 16)
  const daFare = scatti.filter(s => s.decisa_con !== impronta(s)), esiti = daFare.length ? await calcola(daFare) : new Map()
  const decise = daFare.map(s => ({ s, ...decidi({ esito: esiti.get(s.foto), revisione: revisione(s), ripiego: ripiego(s), soglia }) }))

  const prima = [], dopo = []
  for (const { s, p } of decise) for (const { soggetto, vista, origine, p: vecchia } of s.viste) {
    if (origine === 'calcolo' || !edificioDi(soggetto) || vecchia == null || p(soggetto) == null) continue
    const presente = (revisione(s)[soggetto] ?? vista) !== ASSENTE
    prima.push({ presente, p: vecchia })
    dopo.push({ presente, p: p(soggetto) })
  }
  const vecchio = accordo(prima, soglia), nuovo = accordo(dopo, soglia), peggiora = errori(nuovo) > errori(vecchio) + Math.max(1, .05 * prima.length)
  const altroMetodo = s => s.decisa_con?.split('.')[0] !== breve, riviste = s => s.decisa_con?.split('.')[1] !== impronta(s).split('.')[1]
  const valide = decise.filter(({ s }) => !peggiora || !s.decisa_con || riviste(s) || !altroMetodo(s))

  const riconosciute = new Set(valide.filter(d => d.soggetti.some(v => edificioDi(v.soggetto) && v.vista !== ASSENTE)).map(d => d.s.contributo))
  return {
    decisioni: valide.map(({ s, soggetti, p }) => ({
      foto: s.foto, metodo: impronta(s), soggetti,
      p: Object.fromEntries([...soggetti, ...s.viste].map(v => [v.soggetto, p(v.soggetto)]).filter(([, n]) => n != null)),
    })),
    // A series that shows known buildings of the city is welcomed without waiting. Who refuses one in the Regia has the last word.
    accolte: [...new Set(scatti.filter(s => s.stato === 'ricevuto' && riconosciute.has(s.contributo)).map(s => s.contributo))],
    peggiora, prima: vecchio, dopo: nuovo,
  }
}

/** The answers of whoever looked at the photos, checked: a typing error must not reach the map. `noti` are the subjects of the atlas. */
export function controllaRevisioni(revisioni, noti) {
  for (const [codice, scatti] of Object.entries(revisioni)) {
    if (!/^C3D-[0-9A-F]{8}$/.test(codice)) throw Error('Codice non valido: ' + codice)
    for (const [ordine, soggetti] of Object.entries(scatti)) for (const [soggetto, vista] of Object.entries(soggetti)) {
      if (!/^[1-9]\d?$/.test(ordine) || ![...VISTE, ASSENTE, IRRISOLTO].includes(vista) || !noti.has(soggetto)) throw Error(`Risposta non valida: ${codice} ${ordine} ${soggetto} ${vista}`)
    }
  }
  return revisioni
}
