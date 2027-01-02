// The search of the camera shared among threads, with the attempts a person would make: from the street, from higher up, with the photo mirrored.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { citta } from './citta.mjs'
import { fiducia, giri, prepara } from '#city3d/foto/posa-spigoli'

const STRADA = [1.6, 2.6], A_PIEDI = [1.6], ALTO = [4.5, 7, 10, 14]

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
    const found = await tentativo({ ...specchiata ? specchio(posa, posa.size) : posa, altezze: alto ? ALTO : posa.noti ? A_PIEDI : STRADA }, processi)
    // Heights and mirrors are the exception: they must explain the photo clearly better.
    tutte = [...tutte, ...found.map(c => ({ ...c, specchiata, punteggio: c.punteggio - (alto ? 2 : specchiata ? 4 : 0) }))].sort((a, b) => b.punteggio - a.punteggio)
    if (fiducia(tutte, posa.muro, posa.size).livello === 'sicura') break
  }
  return { candidate: tutte.slice(0, 8), ...fiducia(tutte, posa.muro, posa.size) }
}

export const tonda = ({ pose, fov, roll }) => ({ pose: pose.map(v => +v.toFixed(2)), fov: +fov.toFixed(2), roll: +roll.toFixed(2) })
