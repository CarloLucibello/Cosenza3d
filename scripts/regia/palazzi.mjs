// The buildings in the received photos, from the data of the phones alone. A few threads work them out behind the page, which never waits.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { availableParallelism, setPriority } from 'node:os'
import { join } from 'node:path'
import { parentPort, Worker, workerData } from 'node:worker_threads'
import { cityPosition } from '../../src/geo.ts'
import { radice } from '../facciate/archivio.mjs'
import { citta, muroDi } from '../facciate/citta.mjs'
import { contorni, inquadrati, SOGLIE } from '../serie/inquadrati.mjs'

const FILE = 'palazzi.json', ATTESA = 3000
/** As many as the service accepts for one photo. */
export const MASSIMO = 12

export const edificioDi = soggetto => soggetto?.startsWith('edificio-') ? soggetto.slice('edificio-'.length) : null
/** The photos that count in the catalogue: the ones kept for verification are never looked at. */
export const ordinarie = c => c.solo_verifica ? [] : c.foto.filter(id => !c.riservate?.includes(id))
/** A photo as the service lists it, with its position in the metres of the game. */
export const scattoDi = s => ({
  posizione: s?.latitudine == null ? null : cityPosition(s.latitudine, s.longitudine), precisione: s?.gps_precisione ?? undefined,
  direzione: s?.direzione, nord: s?.nord, inclinazione: s?.inclinazione, size: [s?.larghezza, s?.altezza],
})
const calcolabile = ({ posizione, direzione, size }) => posizione && Number.isFinite(direzione) && size.every(n => n > 0)

/** Changes with the city and with the code that reads it: an older answer is worth nothing. */
function versionePalazzi() {
  const hash = createHash('sha256')
  for (const file of [
    ...['geo', 'areas', 'riverbed', 'numeri', 'duomo/piazza', 'duomo/plan', 'duomo/rilievo'].map(x => 'src/' + x + '.ts'),
    ...['buildings.json', 'network.json', 'terrain.bin', 'valley.bin', ...['ovest', 'nord', 'est', 'rende', 'collegamento'].flatMap(x => [x + '.json', x + '.bin'])].map(x => 'public/data/' + x),
    ...['facciate/citta', 'facciate/geometria', 'facciate/spigoli', 'serie/inquadrati', 'serie/viste', 'serie/analisi', 'regia/palazzi'].map(x => 'scripts/' + x + '.mjs'),
  ]) hash.update(readFileSync(join(radice, file)))
  return hash.digest('hex')
}

/**
 * The buildings of a photo as the page shows them at first, the ticked ones on top. Ticked are those already saved and, until a person has
 * saved the series here, those the phone surely framed. `indicato` is the building of the series, `passo` the view its author was asked for.
 */
export function proponi({ esito, salvate, rivista = false, indicato = null, modo = null, passo = 'incerta' }) {
  const calcolati = new Map(esito?.palazzi?.map(p => [p.sagoma, p]))
  const scelte = new Map(salvate?.flatMap(({ soggetto, vista }) => edificioDi(soggetto) ? [[edificioDi(soggetto), vista]] : []))
  // The building of a free series is the one aimed at first: the other photos may show others.
  const suo = !salvate && (!esito || modo === 'palazzo' || calcolati.has(indicato))
  // The first approvals gave every photo the building of the series, without a view: there the phone knows better.
  const ereditato = id => !rivista && esito && modo !== 'palazzo' && scelte.get(id) === 'incerta' && !calcolati.has(id)
  const scelto = id => scelte.has(id) && !ereditato(id) || !rivista && (calcolati.get(id)?.p >= SOGLIE.sicuro || suo && id === indicato)
  function vista(id) {
    const data = scelte.get(id), stimata = calcolati.get(id)?.vista ?? 'incerta'
    if (data && (rivista || data !== 'incerta')) return data
    return stimata === 'incerta' && id === indicato ? passo : stimata
  }
  return [...new Set([...calcolati.keys(), ...scelte.keys(), ...indicato ? [indicato] : []])].map(sagoma => ({ sagoma, scelto: scelto(sagoma), vista: vista(sagoma) }))
    .sort((a, b) => b.scelto - a.scelto).map((p, i) => i < MASSIMO ? p : { ...p, scelto: false })
}

/** Does an approved series have buildings that the phone surely framed and nobody has saved? */
export const nuovi = (c, di) => c.stato === 'approvato' && ordinarie(c).some(foto => di(foto)?.palazzi.some(p => p.p >= SOGLIE.sicuro && !c.viste?.[foto]?.some(v => v.soggetto === 'edificio-' + p.sagoma)))

/** Results are kept in the private store by id of the photo, without its position. */
export function apriPalazzi(deposito, { processi = Math.max(1, Math.min(4, availableParallelism() >> 1)) } = {}) {
  const operai = new Map(), rotte = new Set()
  let archivio, scatti = new Map(), coda = [], attese = [], timer = null, guasto = false, chiuso = false

  function conserva() {
    clearTimeout(timer)
    timer = null
    deposito.scriviFile(FILE, archivio)
  }
  const segna = () => { if (!chiuso) timer ??= setTimeout(conserva, ATTESA).unref() }
  /** What a photo shows, null when it cannot be known, undefined while it is still to be worked out. */
  const di = id => archivio?.foto[id] ?? (scatti.has(id) && !rotte.has(id) && !guasto ? undefined : null)
  const avvisa = () => { attese = attese.filter(({ ids, fatto }) => ids.some(id => di(id) === undefined) || fatto()) }

  function assumi() {
    const operaio = new Worker(new URL(import.meta.url), { workerData: 'palazzi', execArgv: ['--experimental-strip-types', '--no-warnings'] })
    const prossima = () => {
      const id = coda.shift()
      operai.set(operaio, id)
      if (id) return operaio.postMessage({ id, scatto: scatti.get(id) })
      operai.delete(operaio)
      void operaio.terminate()
      if (!operai.size && timer) conserva()
    }
    operaio.on('message', ({ id, esito, errore }) => {
      if (errore) { rotte.add(id); console.error('Palazzi non calcolati per la foto ' + id + ': ' + errore) }
      else if (scatti.has(id)) { archivio.foto[id] = esito; segna() }
      avvisa()
      prossima()
    })
    // A thread that cannot even start would fail again for every photo.
    operaio.on('error', e => { console.error('Calcolo dei palazzi interrotto:', e); operai.delete(operaio); guasto = true; coda = []; avvisa() })
    prossima()
  }
  const avanti = () => { while (coda.length && operai.size < processi) assumi() }

  return {
    di,
    /** The list of the service: what is new goes in the queue, waiting contributions first, and what is gone is forgotten. */
    aggiorna(contributi) {
      const inOrdine = contributi.toSorted((a, b) => (a.stato === 'approvato') - (b.stato === 'approvato'))
      scatti = new Map(inOrdine.flatMap(c => ordinarie(c).map(id => [id, scattoDi(c.scatti?.[id])])).filter(([, s]) => calcolabile(s)))
      if (!archivio && (scatti.size || deposito.leggiFile(FILE))) {
        const versione = versionePalazzi(), prima = deposito.leggiFile(FILE)
        archivio = prima?.versione === versione ? prima : { versione, foto: {} }
      }
      for (const id of Object.keys(archivio?.foto ?? {})) if (!scatti.has(id)) { delete archivio.foto[id]; segna() }
      const inCorso = new Set(operai.values())
      coda = [...scatti.keys()].filter(id => di(id) === undefined && !inCorso.has(id))
      avvisa()
      avanti()
    },
    /** Resolves when all these photos are known. They go before the others: somebody is looking at them. */
    serie(ids) {
      const mancano = ids.filter(id => di(id) === undefined), prima = new Set(mancano)
      if (!mancano.length) return
      coda = [...coda.filter(id => prima.has(id)), ...coda.filter(id => !prima.has(id))]
      return new Promise(fatto => { attese.push({ ids: mancano, fatto }) })
    },
    async chiudi() {
      chiuso = guasto = true
      coda = []
      avvisa()
      if (timer) conserva()
      await Promise.all([...operai.keys()].map(o => o.terminate()))
    },
  }
}

if (workerData === 'palazzi') {
  // On Linux the priority belongs to the thread, elsewhere it would slow down the page too.
  if (process.platform === 'linux') setPriority(10)
  const tutta = { ...citta(), muroDi }, ids = tutta.edifici.map(b => b.id)
  parentPort.on('message', ({ id, scatto }) => {
    try { parentPort.postMessage({ id, esito: { palazzi: inquadrati(scatto, tutta), contorni: contorni(scatto, ids, tutta) } }) } catch (e) { parentPort.postMessage({ id, errore: e.message }) }
  })
}
