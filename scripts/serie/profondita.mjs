import { mediana } from '../facciate/scheda.mjs'

const campi = ['sinistra', 'destra', 'basso', 'alto']
const tondo = v => +v.toFixed(3) + 0
const media = valori => valori.reduce((a, b) => a + b, 0) / valori.length
const coppie = misure => misure.flatMap((a, i) => misure.slice(i + 1).map(b => [a, b]))
const rettangoloMediano = misure => Object.fromEntries(campi.map(k => [k, mediana(misure.map(m => m[k]))]))

// Moving the plane scales each camera's intersection rectangle about that camera.
function suPiano({ rettangolo, camera }, out) {
  return Object.fromEntries(campi.map((k, i) => {
    const origine = i < 2 ? camera.s : camera.y
    return [k, rettangolo[k] + out * (origine - rettangolo[k]) / camera.out]
  }))
}

function regressione(misure) {
  let ab = 0, bb = 0
  for (const [a, b] of coppie(misure)) {
    const qa = suPiano(a, 1), qb = suPiano(b, 1), scala = Math.hypot(a.metri, b.metri)
    for (const k of campi) {
      const origine = (a.rettangolo[k] - b.rettangolo[k]) / scala
      const pendenza = (qa[k] - qb[k]) / scala - origine
      ab += origine * pendenza
      bb += pendenza ** 2
    }
  }
  return { out: -ab / bb, sensibilita: Math.sqrt(bb / (4 * misure.length * (misure.length - 1) / 2)) }
}

function scarto(misura, rettangolo, out) {
  const misurato = suPiano(misura, out)
  return Math.sqrt(media(campi.map(k => ((misurato[k] - rettangolo[k]) / misura.metri) ** 2)))
}

function migliore(misure, limitePx, maxOut) {
  const candidati = []
  for (const coppia of coppie(misure)) {
    const { out, sensibilita } = regressione(coppia)
    if (!(Math.abs(out) < maxOut) || sensibilita < 5) continue
    const mediana = rettangoloMediano(coppia.map(m => suPiano(m, out)))
    const gruppo = misure.filter(m => scarto(m, mediana, out) <= limitePx)
    if (gruppo.length < 2 || gruppo.length <= misure.length / 2) continue
    const stima = regressione(gruppo)
    if (!(Math.abs(stima.out) < maxOut) || stima.sensibilita < 5) continue
    const rettangolo = rettangoloMediano(gruppo.map(m => suPiano(m, stima.out)))
    const errori = gruppo.map(m => scarto(m, rettangolo, stima.out))
    if (errori.every(e => e <= limitePx)) candidati.push({ ...stima, gruppo, rettangolo, errore: media(errori) })
  }
  candidati.sort((a, b) => b.gruppo.length - a.gruppo.length || a.errore - b.errore)
  const [prima] = candidati
  if (prima && !candidati.some(c => c.gruppo.length === prima.gruppo.length &&
      c.errore <= prima.errore + .5 && Math.abs(c.out - prima.out) > .25)) return prima
}

/** Estimate a parallel plane from matched contours in independent poses. No held-out contour enters its prediction. */
export function stimaProfondita(misure, tolleranzaPx, classe) {
  const incerta = (motivo, dettagli = {}) => ({ stato: 'incerta', motivo, ...dettagli })
  if (misure.length < 3) return incerta('Servono tre viste indipendenti con contorni o angoli')
  const limitePx = Math.min(4, tolleranzaPx)
  const maxOut = Math.min(2.5, ...misure.map(m => m.camera.out - .3))
  const verifica = misure.map(m => {
    const stima = migliore(misure.filter(n => n !== m), limitePx, maxOut)
    if (!stima) return { foto: m.foto, valida: false, motivo: 'Parallasse insufficiente o viste di stima discordi' }
    const piano = m.riproiezione(rettangoloMediano(stima.gruppo.map(n => n.rettangolo)), 0)
    const traslato = m.riproiezione(stima.rettangolo, stima.out)
    if (![piano, traslato].every(Number.isFinite)) return { foto: m.foto, valida: false, motivo: 'Predizione fuori dalla foto' }
    const valida = traslato <= limitePx && piano - traslato >= 1.5 && traslato <= .7 * piano
    return { foto: m.foto, valida, out: tondo(stima.out), fotoStima: stima.gruppo.map(n => n.foto),
      pianoPx1280: tondo(piano), traslatoPx1280: tondo(traslato) }
  })
  // Views that happen to sit at the centre of a training baseline may have little power in their own fold.
  // They may corroborate a prediction, but at least one held-out view must distinguish it from the wall.
  const compatibili = verifica.filter(v => v.traslatoPx1280 <= limitePx && v.traslatoPx1280 <= v.pianoPx1280 + .5)
  if (compatibili.length < 3 || compatibili.length <= misure.length / 2 || !compatibili.some(v => v.valida))
    return incerta('Sulle viste escluse la parallasse non distingue un piano fuori dal muro', { verifica })
  const gruppo = misure.filter(m => compatibili.some(v => m.foto === v.foto))
  const { out, sensibilita } = regressione(gruppo)
  const variazione = Math.max(...compatibili.map(v => Math.abs(v.out - out)))
  const rettangolo = rettangoloMediano(gruppo.map(m => suPiano(m, out)))
  const errore = Math.max(...gruppo.map(m => scarto(m, rettangolo, out)))
  const incertezzaM = Math.max(variazione, Math.max(1.5, errore) / sensibilita)
  if (!(Math.abs(out) >= .15 && Math.abs(out) < maxOut && incertezzaM <= .25 && incertezzaM < Math.abs(out) * .5) ||
      errore > limitePx || classe === 'balcone' && out < 0 || ['loggia', 'rientranza'].includes(classe) && out > 0)
    return incerta('Offset piccolo, discordante o incompatibile con il tipo di apertura', { verifica })
  return { stato: 'stimata', motivo: 'Parallasse verificata su viste escluse dalla stima', out: tondo(out),
    incertezzaM: tondo(incertezzaM), verifica, foto: gruppo.map(m => m.foto) }
}
