// The search of the camera shared among threads, with the attempts a person would make: from the street, from higher up, with the photo mirrored.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { proposte, segmenti } from './archivio.mjs'
import { citta, latoInquadrato, sagome } from './citta.mjs'
import { omografiaDaPosa, ottica, parete, risoluzione } from './geometria.mjs'
import { fiducia, giri, prepara } from './posa.mjs'
import { visibili } from './spigoli.mjs'

const STRADA = [1.6, 2.6], ALTO = [4.5, 7, 10, 14]

if (!isMainThread && workerData?.posa) {
  const p = prepara({ ...workerData.posa, ...citta() }), passi = giri(p)
  parentPort.on('message', ({ giro, i, item }) => parentPort.postMessage({ i, out: passi[giro].passo(item) }))
}

/** Maps every round of the search over a pool of threads. */
async function tentativo(posa, processi) {
  const p = prepara({ ...posa, ...citta() }), workers = Array.from({ length: processi }, () => new Worker(new URL(import.meta.url), { workerData: { posa } }))
  try {
    let list
    for (const [giro, { lista, scegli }] of giri(p).entries()) {
      const todo = lista ?? list, out = []
      let next = 0, left = todo.length
      if (left) await new Promise((done, fail) => {
        for (const w of workers) {
          const give = () => { if (next < todo.length) w.postMessage({ giro, i: next, item: todo[next++] }) }
          w.removeAllListeners()
          w.on('error', fail)
          w.on('message', ({ i, out: found }) => { out[i] = found; if (--left) give(); else done() })
          give()
          give()
        }
      })
      // In the order of the list, whichever thread was faster: two runs give the same camera.
      list = scegli(out.flatMap(v => v ?? []))
    }
    return list
  } finally { for (const w of workers) w.terminate() }
}

const specchio = (posa, [w]) => ({ ...posa, segmenti: posa.segmenti.map(([a, b, c, d]) => [w - a, b, w - c, d]), orizzonte: { y: [...posa.orizzonte.y].reverse(), albero: [...posa.orizzonte.albero].reverse() }, vani: posa.vani?.map(([u, v]) => [w - u, v]) })

/**
 * The camera of a photo. `posa` holds segmenti, size, orizzonte, sagome and either the wall (`muro`) or a point near the subject (`centro`);
 * when another photo of the wall is already solved, also note (its openings) and vani (the windows seen in this one).
 */
export async function trovaCamera(posa, { processi = Math.min(16, Math.max(1, availableParallelism() - 2)), avviso = () => {}, prove = ['strada', 'alto', 'specchiata'] } = {}) {
  let tutte = []
  for (const prova of prove) {
    avviso({ strada: 'dalla strada', alto: 'dall’alto', specchiata: 'foto specchiata' }[prova])
    const alto = prova === 'alto', specchiata = prova === 'specchiata'
    const found = await tentativo({ ...specchiata ? specchio(posa, posa.size) : posa, altezze: alto ? ALTO : STRADA }, processi)
    // Heights and mirrors are the exception: they must explain the photo clearly better.
    tutte = [...tutte, ...found.map(c => ({ ...c, specchiata, punteggio: c.punteggio - (alto ? 2 : specchiata ? 4 : 0) }))].sort((a, b) => b.punteggio - a.punteggio)
    if (fiducia(tutte, posa.muro, posa.size).livello === 'sicura') break
  }
  return { candidate: tutte.slice(0, 8), ...fiducia(tutte, posa.muro, posa.size) }
}

const tonda = ({ pose, fov, roll }) => ({ pose: pose.map(v => +v.toFixed(2)), fov: +fov.toFixed(2), roll: +roll.toFixed(2) })
const VANI = ['finestra', 'porta', 'vetrina']

/** What the search needs to know about a photo. */
export function indizi(foto, zone) {
  const { cielo, oggetti } = proposte(foto, zone)
  return { segmenti: segmenti(foto, zone), size: foto.size, orizzonte: cielo, vani: oggetti.filter(o => VANI.includes(o.classe) && o.punteggio > .35).map(({ riquadro: [a, b, c, d] }) => [(a + c) / 2, (b + d) / 2]) }
}
const lette = (scheda, foto) => (scheda.aperture ?? []).filter(a => a.foto?.some(id => id !== foto.id)).map(a => ({ s: a.s, y: (a.basso + a.alto) / 2, larghezza: a.larghezza }))

/** Finds the camera of a photo of the record and writes it there with what was tried. Points set by hand are left alone. */
export async function posaFoto(scheda, foto, { zone, avviso } = {}) {
  const r = await trovaCamera({ ...indizi(foto, zone), muro: scheda.muro, sagome: scheda.sagome, note: lette(scheda, foto) }, { avviso }), [prima] = r.candidate
  if (!prima) return r
  foto.camera = tonda(prima)
  if (prima.specchiata) foto.specchiata = true; else delete foto.specchiata
  foto.posa = { metodo: 'automatica', fiducia: r.livello, margine: r.margine }
  return r
}

/** The wall of a building that a photo shows, with its camera: first the whole view, then the sides it suggests, each on its own. */
export async function trovaMuro(ids, foto, { zone, avviso = () => {} } = {}) {
  const parti = sagome(ids)
  if (!parti.length) throw new Error('Sagome sconosciute: ' + ids.join(', '))
  const all = parti.flatMap(b => b.ring), centro = [0, 1].map(i => all.reduce((s, p) => s + p[i], 0) / all.length), dati = indizi(foto, zone)
  avviso('cerco il palazzo nella foto')
  const vista = await trovaCamera({ ...dati, centro, sagome: ids }, { prove: ['strada'] }), lati = new Map()
  for (const c of vista.candidate) { const l = latoInquadrato(ids, c, foto.size); if (l && lati.size < 3) lati.set(l.sagoma + ' ' + l.lato, l) }
  const found = []
  for (const l of lati.values()) {
    avviso(`provo il lato ${l.lato} di ${l.sagoma}`)
    const r = await trovaCamera({ ...dati, muro: l.muro, sagome: [l.sagoma] }, { prove: ['strada'] })
    if (r.candidate.length) found.push({ ...l, ...r })
  }
  found.sort((a, b) => b.candidate[0].punteggio - a.candidate[0].punteggio)
  if (!found.length) throw new Error('Nessun lato di ' + ids.join(', ') + ' riconosciuto in ' + foto.id)
  // A second side that scores the same leaves the choice open.
  const [primo, secondo] = found
  if (secondo && primo.candidate[0].punteggio - secondo.candidate[0].punteggio < 4 && primo.livello === 'sicura') primo.livello = 'probabile'
  return primo
}
const pronte = new Map()
/** The search of one photo, kept ready while somebody works on it. */
function vicino(scheda, foto, zone) {
  const key = JSON.stringify([foto.id, scheda.muro, scheda.sagome, !!foto.specchiata])
  if (!pronte.has(key)) {
    if (pronte.size > 3) pronte.delete(pronte.keys().next().value)
    const dati = indizi(foto, zone), posa = { ...dati, muro: scheda.muro, sagome: scheda.sagome }
    pronte.set(key, { ...foto.specchiata ? specchio(posa, foto.size) : posa, ...citta() })
  }
  return pronte.get(key)
}

/** The best camera around the one given, without leaving the place where somebody put it. */
export function rifinisciFoto(scheda, foto, camera, zone) {
  const posa = vicino(scheda, foto, zone), alt = camera.pose[1] - posa.ground(camera.pose[0], camera.pose[2]), p = prepara({ ...posa, note: lette(scheda, foto), altezze: [alt] })
  return tonda(p.rifinisci(camera, 400))
}

/** What the model shows from a camera, in pixels of the original photo: corners, eaves, skyline, and the edge of the sky found in the photo. */
export function sovrapposizione(scheda, foto, camera, zone) {
  const posa = vicino(scheda, foto, zone), p = (posa.preparata ??= prepara({ ...posa, altezze: [1.6] })), { pezzi, profilo } = visibili(p.modello, camera.pose, p.monti), [w] = foto.size
  const view = ottica({ ...camera, pose: [0, 0, 0, ...camera.pose.slice(3)] }, foto.size), dritto = q => q && [foto.specchiata ? w - q[0] : q[0], q[1]], vicini = ([x, y]) => x > -w && x < 2 * w && Math.abs(y) < 4 * w
  const spigoli = [], linea = []
  for (let i = 0; i < pezzi.length; i += 8) {
    const a = dritto(view.pixel([...pezzi.slice(i, i + 3)])), b = dritto(view.pixel([...pezzi.slice(i + 3, i + 6)]))
    if (a && b && vicini(a) && vicini(b)) spigoli.push([...a, ...b].map(v => +v.toFixed(1)))
  }
  for (let i = 0; i < profilo.length; i++) { const t = (i + .5) * 2 * Math.PI / profilo.length, q = dritto(view.pixel([Math.sin(t), profilo[i], -Math.cos(t)])); if (q && vicini(q)) linea.push(q.map(v => +v.toFixed(1))) }
  const { y } = posa.orizzonte, n = y.length
  return { spigoli, profilo: linea, cielo: y.map((v, i) => [+(((foto.specchiata ? n - 1 - i : i) + .5) * w / n).toFixed(1), v]) }
}
/** The wall of a building seen by several photos, starting from the one that is both trusted and close enough to read it. */
export async function trovaMuroFra(ids, foto, opzioni) {
  const peso = { sicura: 1, probabile: .8, incerta: .25, nessuna: 0 }
  let best = null
  for (const f of foto) {
    const r = await trovaMuro(ids, f, opzioni), dettaglio = 1 / Math.max(.01, ...risoluzione(omografiaDaPosa(r.candidate[0], f.size, r.muro), [parete(r.muro).lunghezza / 2, (r.muro.basso + r.muro.alto) / 2]))
    const valore = peso[r.livello] * Math.min(1, dettaglio / 15)
    if (!best || valore > best.valore) best = { ...r, foto: f, valore }
    if (valore === 1) break
  }
  return best
}
export { tonda }
