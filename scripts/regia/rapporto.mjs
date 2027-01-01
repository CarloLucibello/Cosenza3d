import { isDeepStrictEqual } from 'node:util'
import ricognizioni from '../../docs/foto-citta/loreto-misasi.json' with { type: 'json' }

const lati = Object.entries(ricognizioni).flatMap(([via, { pianta, lati }]) =>
  Object.entries(lati).map(([numero, chiave]) => ({ via, pianta, numero, chiave })))
const riferimento = m => m.sagoma + '/' + m.lato
const esiti = ['attesa', 'primo', 'intervento', 'errato', 'insufficiente']

// The first attempt belongs to the original side even when the editor moves the wall.
export function primaLettura(stato, m) {
  const chiave = riferimento(m)
  if (m.origine.tipo !== 'contributo' || !lati.some(l => l.chiave === chiave)) return
  const prova = stato.prova ??= {}
  if (prova[chiave]) {
    // A rerun may replace an undecided wall under the same id.
    if (prova[chiave].prima?.id === m.id) prova[chiave].ritoccata = true
    return
  }
  const lavoro = [...new Set([m.foto, ...m.fotoLavoro ?? []])]
  prova[chiave] = { lavoro, prima: {
    id: m.id, foto: m.foto, contributo: m.origine.contributo,
    piani: m.piani.length - 1, aperture: m.aperture.length, terra: m.letturaBassa?.pianoTerra.aperture.length ?? 0,
    completa: !!(m.serie && !m.propostaBassa && (m.fiducia === 'alta' || m.letturaBassa) && lavoro.length >= 2),
  } }
}

export function registraDecisione(stato, m, prossima, tempoMs) {
  for (const r of Object.values(stato.prova ?? {})) {
    if (r.prima?.id !== m.id) continue
    if (Number.isFinite(tempoMs) && tempoMs > 0) r.tempoMs = (r.tempoMs ?? 0) + tempoMs
    if (!prossima || ['sagoma', 'lato', 'muro', 'angoli', 'piani', 'aperture', 'letturaBassa'].some(k => !isDeepStrictEqual(m[k], prossima[k])))
      r.ritoccata = true
    if (r.ritoccata) delete r.giudizio
  }
}

function fonti(stato, elenco) {
  const lavoro = [], verifica = [], riservate = new Set(stato.riservate)
  for (const c of elenco) {
    const scheda = stato.contributi[c.id]
    if (c.stato !== 'approvato' || !scheda?.letto) continue
    for (const [i, id] of c.foto.entries()) {
      const foto = { id, codice: c.codice, numero: i + 1 }
      if (c.solo_verifica) {
        if (scheda.verifiche?.includes(id)) verifica.push(foto)
      } else if (!c.riservate?.includes(id) && scheda.utili?.[id] && !riservate.has(scheda.utili[id])) lavoro.push(foto)
    }
  }
  return { lavoro, verifica }
}

function riepilogo(righe) {
  const ripresi = righe.filter(r => r.lavoro.length)
  const conti = Object.fromEntries(esiti.map(esito => [esito, ripresi.filter(r => r.esito === esito).length]))
  const tempi = ripresi.flatMap(r => r.minuti === null ? [] : [r.minuti])
  return {
    lati: righe.length, ripresi: ripresi.length, letti: ripresi.filter(r => r.prima).length,
    ...conti, percentuale: ripresi.length ? 100 * conti.primo / ripresi.length : null,
    minuti: tempi.length ? tempi.reduce((a, b) => a + b) : null, cronometrati: tempi.length,
  }
}

export function rapporto(stato, elenco) {
  const foto = fonti(stato, elenco)
  const disponibili = new Set(foto.lavoro.map(f => f.id))
  const righe = lati.map(l => {
    const r = stato.prova?.[l.chiave] ?? {}, { prima, lavoro = [], giudizio } = r
    const m = prima && stato.muri[prima.id]
    const confermata = m && ['approvato', 'pubblicato'].includes(m.stato) && riferimento(m) === l.chiave &&
      m.foto === prima.foto && m.origine.contributo === prima.contributo
    const mancano = lavoro.some(id => !disponibili.has(id))
    const integra = !!(confermata && prima.completa && !r.ritoccata && !mancano)
    const riscontro = giudizio?.verifica && foto.verifica.some(f => f.id === giudizio.verifica)
    const sospeso = mancano || (giudizio?.verifica && !riscontro) || (giudizio?.esito === 'primo' && !integra)
    const minuti = r.minuti ?? (r.tempoMs ? +(r.tempoMs / 60_000).toFixed(2) : null)
    return {
      ...l, prima, lavoro, integra, minuti, mancano, ritoccata: r.ritoccata, stato: m?.stato,
      esito: 'attesa', ...sospeso ? { sospeso: true } : giudizio,
    }
  })
  const tratti = Object.keys(ricognizioni).map(via => ({ via, ...riepilogo(righe.filter(r => r.via === via)) }))
  return { foto, righe, tratti, totale: riepilogo(righe) }
}

const numero = v => v === null || Number.isFinite(v) && v >= 0
const conteggio = v => v === null || Number.isSafeInteger(v) && v >= 0

export function registraEsito(stato, elenco, dati) {
  const { righe, foto } = rapporto(stato, elenco)
  const { chiave, lavoro, esito, verifica = null, minuti = null, spigoliPx = null, grondaM = null,
    corrette = null, leggibili = null, edificio = null } = dati
  const r = righe.find(l => l.chiave === chiave)
  if (!r || !esiti.includes(esito)) return 'Lato o esito sconosciuto.'
  if (!Array.isArray(lavoro) || !lavoro.length || new Set(lavoro).size !== lavoro.length ||
      lavoro.some(id => !foto.lavoro.some(f => f.id === id)) || r.lavoro.some(id => !lavoro.includes(id)))
    return 'Conserva tutte le foto di lavoro del lato e scegli solo scatti ammessi alla lettura.'
  if (!numero(minuti) || minuti > 1440 || !numero(spigoliPx) || !numero(grondaM) ||
      ![null, true, false].includes(edificio) || !conteggio(corrette) || !conteggio(leggibili) ||
      (corrette === null) !== (leggibili === null) || corrette > leggibili)
    return 'Controlla tempo, scarti e numero di aperture.'
  if (esito === 'primo' && (!r.integra || edificio !== true))
    return 'Serve una prima lettura completa sul palazzo giusto, approvata senza ritocchi.'
  if (esito === 'primo' && (!leggibili || corrette !== leggibili || corrette > r.prima.aperture + r.prima.terra))
    return 'Indica almeno un’apertura leggibile e conferma tutte quelle visibili nella prima lettura.'
  if ((spigoliPx !== null || grondaM !== null || leggibili !== null) && !verifica)
    return 'Indica lo scatto riservato su cui hai fatto le misure.'
  if (verifica !== null || ['primo', 'intervento'].includes(esito)) {
    if (!foto.verifica.some(f => f.id === verifica) || lavoro.includes(verifica))
      return 'Scegli una foto approvata della seconda passeggiata.'
  }
  const prova = stato.prova ??= {}
  prova[chiave] = { ...prova[chiave], lavoro, minuti, giudizio: { esito, verifica, spigoliPx, grondaM, corrette, leggibili, edificio } }
}
