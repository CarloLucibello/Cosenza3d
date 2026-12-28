import { parete } from '../facciate/geometria.mjs'
import { colonne, mediana } from '../facciate/scheda.mjs'

const centro = a => (a.basso + a.alto) / 2
const ampiezza = v => Math.max(...v) - Math.min(...v)

// Two views may agree on where a window is while disagreeing on the railing in front of it.
export function misuraFile({ muro, piani, aperture }, riferimento) {
  const { lunghezza } = parete(muro)
  const confermate = aperture.filter(a => a.piano && a.foto.includes(riferimento) && a.foto.length >= 2 && a.punteggio >= .4 &&
    a.scartoCentriM != null && a.scartoCentriM <= .6 &&
    !a.dubbi.some(d => ['al bordo del muro', 'coperta da un ostacolo', 'balcone senza finestra'].includes(d)))
  const file = piani.slice(1).map((_, i) => confermate.filter(a => a.piano === i + 1))
  const motivi = []
  if (mediana(confermate.map(a => a.punteggio)) < .5) motivi.push('Punteggio basso sulle aperture confermate')
  if (file.length < 2 || file.length > 15 || file.some(r => r.length < 2 || ampiezza(r.map(a => a.s)) < 2 || ampiezza(r.map(centro)) > 1))
    motivi.push('File incomplete o senza conferma da un altro scatto')
  const quote = file.map(r => mediana(r.map(centro)))
  const passi = quote.slice(1).map((q, i) => q - quote[i])
  const h = muro.alto - muro.basso
  if (h < 2.65 * file.length + 2.6 || h > 3.8 * file.length + 7.9 ||
      passi.some(p => !(p >= 2.4 && p <= 5)) || ampiezza(passi) > 1 ||
      quote[0] - muro.basso > 8 || muro.alto - quote.at(-1) > 4)
    motivi.push('Interpiani o distanza dalla gronda poco plausibili')
  const misure = { centriConcordi: confermate.length, perPiano: file.map(r => r.length), motivi }
  if (motivi.length) return misure

  const prospetto = { floors: file.length }
  const cols = colonne(confermate).filter(c => c.list.length >= Math.max(2, Math.ceil(file.length / 2)))
  const assi = cols.map(c => c.s)
  const limiti = [0, ...assi.slice(1).map((s, i) => (s + assi[i]) / 2), lunghezza]
  const larghezze = limiti.slice(1).map((x, i) => +(x - limiti[i]).toFixed(3))
  const ritrovata = a => assi.some(s => Math.abs(a.s - s) < .6)
  if (cols.length >= 2 && larghezze.every(w => w >= 1.2 && w <= 7.9) &&
      assi.every((s, i) => Math.abs(s - (limiti[i] + limiti[i + 1]) / 2) <= .75) &&
      aperture.every(a => !a.piano || a.dubbi.includes('al bordo del muro') || ritrovata(a))) {
    prospetto.bayWidths = larghezze
    // SAM cannot distinguish balconies from recessed loggias. Leave those letters unset.
    if (cols.every(c => c.list.length === file.length && c.list.every(a => !a.dubbi.length && 'WDA'.includes(a.tipo))))
      prospetto.rows = file.map((_, i) => cols.map(c => c.list.find(a => a.piano === i + 1).tipo).join(''))
  }
  return { ...misure, prospetto }
}

export function raggruppaProspetti(serie) {
  const prospetti = {}, eccezioni = [], insufficienti = [], letture = []
  for (const { id, gruppi } of serie) for (const { gruppo, sagoma, lato, prospetto, motivi, insufficiente } of gruppi) {
    if (insufficiente) insufficienti.push({ id, gruppo, motivi })
    else if (prospetto && !motivi?.length) letture.push({ id, gruppo, sagoma, lato, prospetto })
    else eccezioni.push({ id, gruppo, motivi })
  }
  for (const stessi of Map.groupBy(letture, r => r.sagoma + '/' + r.lato).values()) {
    const { sagoma, lato } = stessi[0]
    const misure = stessi.map(r => r.prospetto)
    const campate = misure.map(p => p.bayWidths).filter(Boolean)
    const righe = misure.map(p => p.rows).filter(Boolean)
    const valori = campate[0]?.map((_, i) => campate.map(v => v[i]))
    if (misure.some(p => p.floors !== misure[0].floors) ||
        campate.some(v => v.length !== valori.length) || valori?.some(v => Math.round(1000 * ampiezza(v)) >= 400) ||
        righe.some(v => v.join('/') !== righe[0].join('/'))) {
      eccezioni.push({ sagoma, lato, serie: stessi.map(r => r.id), motivi: ['Letture discordanti dello stesso muro'] })
      continue
    }
    const dati = { floors: misure[0].floors }
    if (valori) dati.bayWidths = valori.map(v => +mediana(v).toFixed(3))
    if (righe.length) dati.rows = righe[0]
    const lati = prospetti[sagoma] ??= {}
    lati[lato] = dati
  }
  return { prospetti, eccezioni, insufficienti }
}

export function aggiungiProspetti(attuali, proposte, generico = () => true) {
  let aggiunti = 0
  for (const [sagoma, lati] of Object.entries(proposte)) {
    // A record for a part would hide all inherited sides in osservato().
    const base = sagoma.split(':')[0]
    if (base !== sagoma && Object.hasOwn(attuali, base)) continue
    for (const [lato, dati] of Object.entries(lati)) {
      if (!generico(sagoma, lato)) continue
      const presenti = attuali[sagoma] ??= {}
      if (Object.hasOwn(presenti, lato)) continue
      presenti[lato] = dati
      aggiunti++
    }
  }
  return aggiunti
}
