import { colonne, mediana, vicina } from './scheda.mjs'

const centro = a => (a.basso + a.alto) / 2
const arrotonda = v => Math.round(v * 100) / 100 + 0

export const campateRipetute = scheda => colonne((scheda.aperture ?? []).filter(a => a.piano > 0))

function modificabile(scheda, a) {
  return a.stato === 'proposta'
    && !(scheda.ignoti ?? []).some(v => a.piano === v.piano && a.s + a.larghezza / 2 > v.da && a.s - a.larghezza / 2 < v.a)
    && !(scheda.scartate ?? []).some(v => vicina(a, v))
}

function spostata(scheda, a, delta) {
  const { da, a: limite } = scheda.piani[a.piano]
  const basso = arrotonda(a.basso + delta), alto = arrotonda(a.alto + delta)
  if (basso < Math.max(da, scheda.muro.basso) || alto > Math.min(limite, scheda.muro.alto) || basso >= alto) return null
  return basso === a.basso && alto === a.alto ? a : { ...a, basso, alto }
}

const bordoOCoperta = a => a.dubbi?.some(d => d === 'al bordo del muro' || d === 'coperta da un ostacolo')
const soloBalcone = a => a.dubbi?.includes('balcone senza finestra')

function sequenza(file) {
  if (file.length < 3) return null
  const sostegno = new Map()
  for (const { campate } of file) for (const c of campate.keys()) sostegno.set(c, (sostegno.get(c) ?? 0) + 1)
  // A railing locates a bay, but its centre is below the window it hides.
  const ripetute = [...sostegno].filter(([c, n]) => n >= Math.ceil(file.length * .75)
    && file.filter(({ campate }) => campate.has(c) && !soloBalcone(campate.get(c))).length >= 2).map(([c]) => c)
  if (ripetute.length < 2) return null
  const quote = []
  for (const { campate } of file) {
    const centri = ripetute.map(c => campate.get(c)).filter(a => a && !soloBalcone(a)).map(centro)
    if (centri.length < 2) return null
    const quota = mediana(centri)
    if (mediana(centri.map(y => Math.abs(y - quota))) > .4) return null
    quote.push(quota)
  }
  const passi = quote.flatMap((y, i) => quote.slice(i + 1).map((z, j) => (z - y) / (j + 1)))
  const passo = mediana(passi)
  if (passo < 2.4 || passo > 4.5) return null
  const base = mediana(quote.map((y, i) => y - i * passo))
  if (quote.some((y, i) => Math.abs(y - (base + i * passo)) > .28)) return null
  return { base, passo, ripetute }
}

/** Proposta geometrica su almeno tre file consecutive. Le aperture isolate restano fuori. */
export function allineamentoRegolare(scheda) {
  const file = scheda.piani.map((_, piano) => ({ piano, campate: new Map() }))
  const campate = campateRipetute(scheda)
  for (const c of campate) for (const a of c.list) {
    if (!bordoOCoperta(a) && (a.stato === 'osservato' || modificabile(scheda, a))) file[a.piano].campate.set(c, a)
  }
  let migliore = null
  for (let inizio = 1; inizio < file.length - 2; inizio++) {
    for (let fine = inizio + 3; fine <= file.length; fine++) {
      const tratto = file.slice(inizio, fine)
      const stima = sequenza(tratto)
      if (!stima) continue
      const { base, passo, ripetute } = stima, modifiche = new Map()
      for (const c of ripetute) for (const a of c.list) {
        if (a.piano < inizio || a.piano >= fine || !modificabile(scheda, a) || bordoOCoperta(a)) continue
        const delta = base + (a.piano - inizio) * passo - centro(a)
        if (Math.abs(delta) > (soloBalcone(a) ? 1.5 : .65) || Math.abs(delta) < .02) continue
        const nuova = spostata(scheda, a, delta)
        if (nuova && nuova !== a) modifiche.set(a, nuova)
      }
      if (!modifiche.size) continue
      if (!migliore || tratto.length > migliore.piani.length
          || tratto.length === migliore.piani.length && modifiche.size > migliore.modifiche.size) {
        migliore = { passo, piani: tratto.map(f => f.piano), modifiche }
      }
    }
  }
  return migliore
}

export function spostaFila(scheda, piano, delta) {
  if (!scheda.piani[piano] || !Number.isFinite(delta)) throw new Error('Scegli un piano e indica lo spostamento in metri.')
  const modifiche = new Map()
  for (const a of scheda.aperture ?? []) {
    if (a.piano !== piano || !modificabile(scheda, a)) continue
    const nuova = spostata(scheda, a, delta)
    if (!nuova) throw new Error('Lo spostamento porterebbe un’apertura fuori dal piano.')
    if (nuova !== a) modifiche.set(a, nuova)
  }
  return modifiche
}

export function tipiPerCampata(scheda, piani, tipi) {
  const modifiche = new Map()
  campateRipetute(scheda).forEach(({ list }, i) => {
    const tipo = tipi.get(i)
    if (tipo !== 'W' && tipo !== 'L') return
    for (const a of list) {
      if (piani.has(a.piano) && modificabile(scheda, a) && a.tipo !== tipo) modifiche.set(a, { ...a, tipo })
    }
  })
  return modifiche
}

export function applicaModificheFile(scheda, modifiche) {
  return { ...scheda, aperture: (scheda.aperture ?? []).map(a => modifiche.get(a) ?? a) }
}
