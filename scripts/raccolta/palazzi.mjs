// The buildings in the received photos, from the data of the phones alone. A few threads work them out behind the page, which never waits.
import { availableParallelism, setPriority } from 'node:os'
import { parentPort, Worker, workerData } from 'node:worker_threads'
import { citta, muroDi } from '../facciate/citta.mjs'
import { contorni, inquadrati } from '../serie/inquadrati.mjs'
import { improntaMetodo, scattoDi } from './decisioni.mjs'

const FILE = 'palazzi.json', ATTESA = 3000

/** The photos that count in the catalogue: the ones kept for verification are never looked at. */
export const ordinarie = c => c.solo_verifica ? [] : c.foto.filter(id => !c.riservate?.includes(id))
export const calcolabile = ({ posizione, direzione, size }) => posizione && Number.isFinite(direzione) && size.every(n => n > 0)

/** Results are kept in the store by id of the photo, without its position. Without a store they live as long as the process. */
export function apriPalazzi(deposito = { leggiFile: () => null, scriviFile() {} }, { processi = Math.max(1, Math.min(4, availableParallelism() >> 1)) } = {}) {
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
        const versione = improntaMetodo(), prima = deposito.leggiFile(FILE)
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
