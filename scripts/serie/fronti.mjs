import { applica, inversa, prodotto } from '../facciate/geometria.mjs'
import { allineamentoRegolare, applicaModificheFile } from '../facciate/file.mjs'
import { mediana, ordina, vicina } from '../facciate/scheda.mjs'
import { pianifica } from '../isolati.mjs'
import { prepara, riscontro } from '../isolati/tratto.mjs'

export function riferisci(oggetto, allineamento, scalaBase) {
  const { scala, trasformazione } = allineamento
  const [g, h, k] = trasformazione.slice(6)
  if (oggetto.contorno.some(([x, y]) => (g * x + h * y) * scala + k <= 1e-8)) return []
  const contorno = oggetto.contorno.map(([x, y]) =>
    applica(trasformazione, [x * scala, y * scala]).map(n => n / scalaBase))
  if (!contorno.length || contorno.some(p => !p.every(Number.isFinite))) return []
  const xs = contorno.map(p => p[0]), ys = contorno.map(p => p[1])
  return [{ ...oggetto, contorno, riquadro: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }]
}

export function concordanze(letture) {
  const gruppi = []
  const ringhiere = []
  const soloRinghiera = a => a.dubbi?.includes('balcone senza finestra')
  for (const { id, aperture } of letture) {
    for (const apertura of aperture) {
      if (soloRinghiera(apertura)) {
        ringhiere.push({ ...apertura, id })
        continue
      }
      const gruppo = gruppi.filter(g => !g.some(a => a.id === id) && vicina(g[0], apertura))
        .sort((a, b) => Math.abs(a[0].s - apertura.s) - Math.abs(b[0].s - apertura.s))[0]
      const voce = { ...apertura, id }
      if (gruppo) gruppo.push(voce)
      else gruppi.push([voce])
    }
  }
  // The railing identifies a balcony but cannot measure the window behind it.
  const soleRinghiere = []
  for (const r of ringhiere) {
    const compatibili = gruppi.filter(g => !g.some(a => a.id === r.id) && g.some(a =>
      a.tipo === 'B' && !soloRinghiera(a) && a.piano === r.piano && Math.abs(a.s - r.s) <= a.larghezza / 2))
    if (compatibili.length === 1) compatibili[0].push(r)
    else {
      const altra = soleRinghiere.find(g => !g.some(a => a.id === r.id) && vicina(g[0], r))
      if (altra) altra.push(r)
      else soleRinghiere.push([r])
    }
  }
  gruppi.push(...soleRinghiere)
  return ordina(gruppi.map(gruppo => {
    const { piano, tipo } = gruppo[0]
    const viste = gruppo.filter(a => !soloRinghiera(a))
    const misure = viste.length ? viste : gruppo
    const dubbi = new Set(misure.flatMap(a => a.dubbi ?? []))
    if (misure.length === 1) dubbi.add('una sola vista')
    if (misure.some(a => a.tipo !== tipo)) dubbi.add('tipi discordanti')
    const centro = k => +mediana(misure.map(a => a[k])).toFixed(2)
    const escursione = v => Math.max(...v) - Math.min(...v)
    const scarto = Math.hypot(escursione(misure.map(a => a.s)), escursione(misure.map(a => (a.basso + a.alto) / 2)))
    return {
      piano, s: centro('s'), larghezza: centro('larghezza'), basso: centro('basso'), alto: centro('alto'),
      tipo, stato: 'proposta', foto: misure.map(a => a.id), punteggio: centro('punteggio'), dubbi: [...dubbi],
      soloRinghiera: gruppo.filter(soloRinghiera).map(a => a.id),
      scartoCentriM: viste.length > 1 ? +scarto.toFixed(3) : null,
    }
  }))
}

export const nomeFoto = f => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.id) ? f.id : 'foto-' + f.sha256

export function pianoSerie(isolato, foto, zone) {
  const pubbliche = new Set(zone.flatMap(z => z.foto.map(f => f.id)))
  const locali = foto.map(f => ({ id: nomeFoto(f), sha256: f.sha256 })).filter(f => !pubbliche.has(f.id))
  const piano = pianifica(isolato, [...zone, { foto: locali }])
  const basi = new Map()
  for (const { id, sha256, size } of isolato.foto) {
    const base = foto.find(f => f.sha256 === sha256 && !f.esclusaStime)
    if (!base) continue
    if (size[0] !== base.larghezza || size[1] !== base.altezza) throw Error('Dimensione diversa dalla serie: ' + id)
    basi.set(id, base)
  }
  const tratti = piano.filter(p => basi.has(p.fronte.foto)).map(p => ({ ...p, base: basi.get(p.fronte.foto) }))
  if (!tratti.length) throw Error('Nessuna foto di lavoro della serie corrisponde ai fronti dell’isolato')
  return tratti
}

export function versoRiferimento(base, f) {
  const H = prodotto(inversa(base.allineamento.relativa), f.allineamento.relativa)
  if (Math.abs(H[8]) < 1e-10) return null
  return H.map(v => v / H[8])
}

function proiettaViste(base, viste) {
  const { gruppo, scala } = base.allineamento
  const altre = viste.filter(f => f !== base && f.allineamento.gruppo === gruppo)
  return [base, ...altre].map(f => {
    const { modello, oggetti } = f.proposte
    if (f === base) return { id: f.id, modello, oggetti }
    const trasformazione = versoRiferimento(base, f)
    if (!trasformazione) return { id: f.id, modello, oggetti: [] }
    const posa = { scala: f.allineamento.scala, trasformazione }
    return { id: f.id, modello, oggetti: oggetti.flatMap(o => riferisci(o, posa, scala)) }
  })
}

export function leggiFronti(piano, viste) {
  const perBase = new Map()
  return piano.map(({ fronte, muro, esito, base }) => {
    const { id, lato, sagoma } = fronte
    const { foto, ...stato } = esito
    const dati = { id, lato, sagoma, muro, riferimento: base.id, ...stato }
    if (!foto) return dati
    if (!perBase.has(base)) perBase.set(base, proiettaViste(base, viste))
    const proposte = perBase.get(base)
    const prima = prepara(fronte, muro, esito, proposte[0])
    // Use the same floors for every view. Each set of detections stays independent until matching.
    const comune = { ...prima.scheda, aperture: [] }
    const letture = proposte.map((p, i) => ({
      id: p.id, aperture: (i ? prepara(fronte, muro, esito, p, comune) : prima).scheda.aperture,
    }))
    const aperture = concordanze(letture)
    const scheda = { ...comune, aperture }
    const unione = riscontro(scheda, foto, fronte)
    const concordi = aperture.filter(a => a.foto.length > 1 && !a.dubbi.includes('balcone senza finestra'))
    const file = allineamentoRegolare(scheda)
    let anteprima
    if (file) {
      const { passo, piani, modifiche } = file
      const proposta = applicaModificheFile(scheda, modifiche)
      anteprima = { passo, piani, spostate: modifiche.size, aperture: proposta.aperture, ...riscontro(proposta, foto, fronte) }
    }
    return {
      ...dati, piani: comune.piani, aperture, centri: unione.centri,
      aperturePrima: prima.scheda.aperture, centriPrima: prima.centri, verificaPrima: prima.verifica,
      verificaUnione: unione.verifica, verificaConcordi: riscontro({ ...comune, aperture: concordi }, foto, fronte).verifica,
      anteprima,
    }
  })
}
