import { parete, risolvi } from '../facciate/geometria.mjs'
import { colonne, mediana } from '../facciate/scheda.mjs'

const centro = a => (a.basso + a.alto) / 2
const ampiezza = v => Math.max(...v) - Math.min(...v)

// Minimize the displacement of the axes with both ends of the wall fixed.
function limitiDagliAssi(assi, lunghezza) {
  const n = assi.length - 1
  const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) =>
    i === j ? 2 : Math.abs(i - j) === 1 ? 1 : 0))
  const b = Array.from({ length: n }, (_, i) => 2 * (assi[i] + assi[i + 1]) - (i === n - 1 ? lunghezza : 0))
  return [0, ...risolvi(A, b), lunghezza]
}

// Two views may agree on where a window is while disagreeing on the railing in front of it.
export function misuraFile({ muro, piani, aperture }, riferimento, geometria = false) {
  const { lunghezza } = parete(muro)
  const confermate = aperture.filter(a => a.piano && (geometria || a.foto.includes(riferimento)) && a.foto.length >= 2 && a.punteggio >= .4 &&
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
  const limiti = geometria && assi.length >= 2 ? limitiDagliAssi(assi, lunghezza) :
    [0, ...assi.slice(1).map((s, i) => (s + assi[i]) / 2), lunghezza]
  const larghezze = limiti.slice(1).map((x, i) => +(x - limiti[i]).toFixed(3))
  const ritrovata = a => assi.some(s => Math.abs(a.s - s) < .6)
  if (cols.length >= 2 && larghezze.every(w => w >= 1.2 && w <= 7.9) &&
      assi.every((s, i) => Math.abs(s - (limiti[i] + limiti[i + 1]) / 2) <= (geometria ? .3 : .75)) &&
      aperture.every(a => !a.piano || a.dubbi.includes('al bordo del muro') || ritrovata(a))) {
    prospetto.bayWidths = larghezze
    const tipoSicuro = a => 'WDA'.includes(a.tipo) || (geometria &&
      (a.tipo === 'B' && a.sporgenza > 0 || a.tipo === 'L' && a.out < -.5 && a.parapetto))
    if (cols.every(c => c.list.length === file.length && c.list.every(a => !a.dubbi.length && tipoSicuro(a)))) {
      prospetto.rows = file.map((_, i) => cols.map(c => c.list.find(a => a.piano === i + 1).tipo).join(''))
      if (geometria) prospetto.aperture = cols.flatMap(({ list }, campata) => list.map(a => ({
        piano: a.piano, campata, ...a.rettangolo,
        ...a.parapetto && { parapetto: a.parapetto },
        ...a.out < 0 && { out: a.out }, ...a.sporgenza > 0 && { sporgenza: a.sporgenza },
      }))).sort((a, b) => a.piano - b.piano || a.campata - b.campata)
    }
  }
  return { ...misure, prospetto }
}

export function verificaProspetto(lettura, aperture) {
  const alte = aperture.filter(a => a.piano)
  if (alte.some(a => a.tipo === null)) return { motivi: ['Tipo di apertura discordante fra le viste'] }
  if (!alte.length || alte.some(a => !a.correzione || a.residui.filter(r => r.usata).length < 2))
    return { motivi: ['Geometria da confermare per una o più aperture dei piani alti'] }
  const misure = misuraFile(lettura, null, true), { prospetto } = misure
  if (!prospetto?.rows) return { motivi: [...misure.motivi, 'Campate o tipi delle aperture non rappresentabili con il prospetto generico'] }
  let bordo = 0
  const assi = prospetto.bayWidths.map(w => {
    bordo += w
    return bordo - w / 2
  })
  const dentro = (campata, { sinistra, destra }) => sinistra >= assi[campata] - prospetto.bayWidths[campata] / 2 &&
    destra <= assi[campata] + prospetto.bayWidths[campata] / 2
  if (prospetto.aperture.length !== alte.length || prospetto.aperture.some(a =>
    !dentro(a.campata, a) || a.parapetto && !dentro(a.campata, a.parapetto)))
    return { motivi: ['Aperture fuori dalle rispettive campate'] }
  const scarto = Math.max(...lettura.aperture.filter(a => a.piano).map(a => Math.min(...assi.map(s => Math.abs(a.s - s)))))
  if (scarto > .3) return { motivi: ['Campate del prospetto troppo lontane dagli assi misurati'] }
  return { ...misure, scartoCampateM: +scarto.toFixed(3) }
}
