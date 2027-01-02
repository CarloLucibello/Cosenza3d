// A wall seen in a photo: its four corners in pixels and its openings in metres. Pure functions, also for the page.
import { applica, parete } from '../facciate/geometria.mjs'
import { allineamento, candidati, colonne, mediana, ordina, spazioPrimoPiano, stimaPiani } from '../facciate/scheda.mjs'

export const TIPI = { W: 'Finestra', D: 'Portafinestra', B: 'Balcone', L: 'Loggia', V: 'Veranda' }
const NOMI = ['terra', 'primo', 'secondo', 'terzo', 'quarto', 'quinto', 'sesto', 'settimo', 'ottavo', 'nono']
const CAMPATA_MASSIMA = 7.5, MARGINE = .8, OLTRE = .15
const round = (v, k = 2) => +v.toFixed(k)

/** Corners in metres on the wall, in the order of `angoli`: from the bottom left, seen from the street. */
export function angoliMuro(muro) {
  const { lunghezza } = parete(muro)
  return [[0, muro.basso], [lunghezza, muro.basso], [lunghezza, muro.alto], [0, muro.alto]]
}
export function fotoAllineata({ foto, size, angoli, muro }) {
  const vertici = angoliMuro(muro)
  return { id: foto, size, punti: angoli.map((pixel, i) => ({ pixel, muro: vertici[i] })) }
}
/** Wall → pixels, and back. */
export const proiezione = card => allineamento({ muro: card.muro }, fotoAllineata(card))

/** A quadrilateral that a camera could give: convex and in the order of the corners. */
export function angoliValidi(angoli) {
  if (!Array.isArray(angoli) || angoli.length !== 4 || !angoli.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return false
  return angoli.every((p, i) => {
    const q = angoli[(i + 1) % 4], r = angoli[(i + 2) % 4]
    return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) < -1
  })
}

/** Floors and openings read again inside the corners. The ground floor is left to the generator: cars and stalls hide it too often. */
export function rileggi(card, oggetti, piani) {
  const foto = fotoAllineata(card), scheda = { muro: card.muro, piani: piani ?? stimaPiani({ muro: card.muro }, foto, oggetti) }
  const { lunghezza } = parete(card.muro)
  // What crosses the end of the wall belongs to the next one.
  const aperture = candidati(scheda, foto, oggetti).filter(a => a.piano && !a.dubbi?.includes('punteggio basso') && a.s - a.larghezza / 2 > -OLTRE && a.s + a.larghezza / 2 < lunghezza + OLTRE)
    .map(({ piano, s, larghezza, basso, alto, tipo }) => ({ piano, s, larghezza, basso, alto, tipo: tipo in TIPI ? tipo : 'W' }))
  return { ...card, piani: scheda.piani, aperture }
}

/** `n` floors above the ground floor, all of the same height. */
export function pianiUguali(muro, n) {
  const h = muro.alto - muro.basso, terra = Math.min(4, h / (n + 1) * 1.15), passo = (h - terra) / n
  return Array.from({ length: n + 1 }, (_, i) => ({
    nome: NOMI[i] ?? i + '°', da: round(i ? muro.basso + terra + (i - 1) * passo : muro.basso), a: round(i < n ? muro.basso + terra + i * passo : muro.alto),
  }))
}
export const pianiMassimi = muro => spazioPrimoPiano(muro) ? Math.max(1, Math.floor((muro.alto - muro.basso - 2.6) / 2.4)) : 0

/** One more opening at a point of the wall, as large as the others of its floor. */
export function aggiungi(card, [s, y]) {
  const piano = card.piani.findIndex(p => y >= p.da && y < p.a), { lunghezza } = parete(card.muro)
  if (piano < 1) return card
  const simili = card.aperture.filter(a => a.piano === piano), altre = simili.length ? simili : card.aperture
  const tipica = (k, base) => altre.length ? mediana(altre.map(k)) : base, { da } = card.piani[piano]
  const larghezza = tipica(a => a.larghezza, 1.2), basso = da + tipica(a => a.basso - card.piani[a.piano].da, .9), alto = da + tipica(a => a.alto - card.piani[a.piano].da, 2.3)
  const centro = Math.min(lunghezza - larghezza / 2, Math.max(larghezza / 2, s))
  // Openings of one column stand on one line.
  const colonna = colonne(card.aperture).find(c => Math.abs(c.s - centro) < .5)
  const nuova = { piano, s: round(colonna?.s ?? centro), larghezza: round(larghezza), basso: round(basso), alto: round(alto), tipo: altre.length ? piuFrequente(altre.map(a => a.tipo)) : 'W' }
  return { ...card, aperture: ordina([...card.aperture, nuova]) }
}
const piuFrequente = list => [...Map.groupBy(list, v => v)].sort((a, b) => b[1].length - a[1].length)[0][0]

/** Bays from edge to edge of the wall, one per column of openings, with blank ones where the wall has none. */
export function campate(aperture, lunghezza) {
  const cols = colonne(aperture), bays = []
  let at = 0
  const muto = fino => {
    const n = Math.ceil((fino - at) / CAMPATA_MASSIMA)
    for (let i = 0, passo = (fino - at) / n; i < n; i++) bays.push({ larghezza: passo })
    at = fino
  }
  cols.forEach((c, i) => {
    const sx = i ? (cols[i - 1].s + c.s) / 2 : 0, dx = i < cols.length - 1 ? (c.s + cols[i + 1].s) / 2 : lunghezza
    const mezza = Math.min(c.s - sx, dx - c.s, CAMPATA_MASSIMA / 2 - MARGINE / 2)
    const da = c.s - mezza - sx > MARGINE ? c.s - mezza : sx, a = dx - c.s - mezza > MARGINE ? c.s + mezza : dx
    if (da - at > .01) muto(da)
    bays.push({ larghezza: a - at, colonna: c })
    at = a
  })
  if (lunghezza - at > .01) muto(lunghezza)
  return bays
}

export const trovaApertura = (card, [s, y]) => card.aperture.find(a => Math.abs(s - a.s) < a.larghezza / 2 + .2 && y > a.basso - .2 && y < a.alto + .2)

/** Never transplant a measured ground row to a different wall or a new set of bays. */
export function conservaLettura(card, out) {
  if ((card.letturaBassa || card.correzione) &&
      ['sagoma', 'lato', 'muro', 'angoli', 'piani', 'aperture'].some(k => JSON.stringify(card[k]) !== JSON.stringify(out[k]))) {
    delete out.letturaBassa
    delete out.correzione
  }
  return out
}

/**
 * The card after the choices of whoever checks it: `angoli`, `piani` as a number, `lato` as { sagoma, lato, muro } and `ritocchi`,
 * points of the photo with the type an opening has there, null to remove it. The reading is made again only when the wall changes.
 */
export function componi(card, { angoli = card.angoli, piani, lato, ritocchi = [] }, oggetti) {
  let out = { ...card, ...lato, angoli }
  if (!angoliValidi(angoli)) throw Error('Angoli non validi')
  if (lato || angoli !== card.angoli) delete out.propostaBassa
  const soloTerra = !lato && !piani && (card.propostaBassa || card.letturaBassa) && card.piani.length === 1
  if (!soloTerra && (piani || lato || angoli !== card.angoli)) out = rileggi(out, oggetti, piani ? pianiUguali(out.muro, piani) : undefined)
  for (const { pixel, tipo } of ritocchi) {
    const m = applica(proiezione(out).inversa, pixel), trovata = trovaApertura(out, m)
    if (tipo === null) out = { ...out, aperture: out.aperture.filter(a => a !== trovata) }
    else if (!trovata) out = aggiungi(out, m)
    if (tipo) { const quale = trovata ?? trovaApertura(out, m); out = { ...out, aperture: out.aperture.map(a => a === quale ? { ...a, tipo } : a) } }
  }
  return conservaLettura(card, out)
}

/** What the game needs, in the format of public/data/prospetti.json. */
export function prospettoDi({ muro, piani, aperture, letturaBassa, correzione }) {
  if (letturaBassa) return letturaBassa.prospetto
  if (correzione?.prospetto) return correzione.prospetto
  const floors = piani.length - 1, bays = campate(aperture, parete(muro).lunghezza)
  if (!aperture.length) return { floors }
  return {
    floors, bayWidths: bays.map(b => round(b.larghezza, 3)),
    rows: piani.slice(1).map((_, i) => bays.map(({ colonna }) => colonna?.list.find(a => a.piano === i + 1)?.tipo ?? '.').join('')),
  }
}

/** What keeps a wall from entering the game, or null. */
export function impedimento(card) {
  const { muro, angoli, piani, aperture } = card
  if (!angoliValidi(angoli)) return 'Gli angoli del muro si incrociano.'
  const n = piani?.length - 1
  if (n === 0) return card.letturaBassa?.prospetto.floors === 0 && !spazioPrimoPiano(muro) && aperture?.length === 0 ?
    null : 'Piani alti da determinare. Per il solo piano terra serve una lettura completa da due pose.'
  if (!(n >= 1 && n <= pianiMassimi(muro) && n <= 15)) return 'Numero di piani non plausibile per l’altezza del muro.'
  if (!Array.isArray(aperture) || aperture.some(a => !(a.piano >= 1 && a.piano <= n) || !(a.tipo in TIPI) || ![a.s, a.larghezza, a.basso, a.alto].every(Number.isFinite))) return 'Apertura non valida.'
  return campate(aperture, parete(muro).lunghezza).some(b => b.larghezza < .9) ? 'Due aperture sono troppo vicine.' : null
}

/**
 * Whether a reading made by one photo alone is worth somebody's time: three openings, on at least half of the floors.
 * In the trials on the catalogue the walls that failed it stood on trees, churches or the wrong building.
 */
export const leggibile = card => !impedimento(card) && card.aperture.length >= 3 && new Set(card.aperture.map(a => a.piano)).size >= (card.piani.length - 1) / 2
