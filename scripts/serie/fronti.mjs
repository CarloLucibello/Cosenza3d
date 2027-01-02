import { applica, inversa, parete, prodotto } from '../facciate/geometria.mjs'
import { allineamento, candidati, mediana, ordina, ostacoli, stimaPiani, vicina } from '../facciate/scheda.mjs'
import { sulPiano } from '../posa/calcolo.mjs'
import { misuraAperture, otticaAffidabile } from './correzione.mjs'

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

/** Openings of one photo on a wall, with the floors read there or those of the first view. */
export function leggiVista({ sagoma }, muro, foto, { modello, oggetti }, piani) {
  const { inversa: back } = allineamento({ muro }, foto), { lunghezza } = parete(muro)
  const locali = oggetti.filter(({ riquadro: [a, b, c, d] }) => {
    const [x, y] = [(a + c) / 2, (b + d) / 2], [s, q] = applica(back, [x, y])
    return x >= 0 && y >= 0 && x <= foto.size[0] && y <= foto.size[1] && s >= 0 && s < lunghezza && q >= muro.basso && q <= muro.alto
  })
  const scheda = { sagome: [sagoma], muro, piani: piani ?? stimaPiani({ muro }, foto, locali) }
  return { piani: scheda.piani, aperture: candidati(scheda, { ...foto, proposte: modello }, locali).filter(a => a.s >= 0 && a.s < lunghezza) }
}

export function leggiFronti(piano, viste) {
  return piano.map(({ fronte, muro, esito: { foto }, base }) => {
    const [prima, ...altre] = proiettaViste(base, viste), { piani, aperture } = leggiVista(fronte, muro, foto, prima)
    // Use the same floors for every view. Each set of detections stays independent until matching.
    const letture = [{ id: prima.id, aperture }, ...altre.map(v => ({ id: v.id, aperture: leggiVista(fronte, muro, foto, v, piani).aperture }))]
    return { id: fronte.id, sagoma: fronte.sagoma, lato: fronte.lato, muro, riferimento: base.id, piani, aperture: concordanze(letture) }
  })
}

const classiGeometriche = { finestra: 'WDB', porta: 'PDB', vetrina: 'S', serranda: 'G' }

function osservazioniDirette(scatti, lettura) {
  const { muro, aperture } = lettura, piano = parete(muro)
  const osservazioni = aperture.map((a, id) => ({ id, osservazioni: [] }))
  for (const scatto of scatti) {
    const vista = otticaAffidabile(scatto)
    if (!vista) continue
    const { id, oggetti } = scatto, coperta = ostacoli(oggetti)
    const associazioni = oggetti.flatMap(o => {
      if (!(o.classe in classiGeometriche) || o.punteggio < .5 || coperta(o.riquadro)) return []
      const [x0, y0, x1, y1] = o.riquadro, x = (x0 + x1) / 2, y = (y0 + y1) / 2
      const dove = sulPiano(vista, piano, vista.originale([x, y]), muro.out ?? 0)
      if (!dove) return []
      const vicine = aperture.flatMap((a, i) => classiGeometriche[o.classe].includes(a.tipo ?? '?') &&
        !a.dubbi?.some(d => ['coperta da un ostacolo', 'al bordo del muro', 'balcone senza finestra'].includes(d)) &&
        (!a.dubbi?.includes('tipi discordanti') || o.classe === 'finestra') &&
        Math.abs(dove.s - a.s) < Math.max(.35, a.larghezza * .35) && Math.abs(dove.y - (a.basso + a.alto) / 2) < .45 ? [i] : [])
      return vicine.length === 1 ? [{ indice: vicine[0], o }] : []
    })
    for (const [indice, [prima, altra]] of Map.groupBy(associazioni, a => a.indice)) {
      if (altra) continue
      const { contorno, riquadro } = prima.o
      const soloRiquadro = contorno?.length === 4 && contorno.every(([x, y]) =>
        [riquadro[0], riquadro[2]].some(v => Math.abs(x - v) < 1) &&
        [riquadro[1], riquadro[3]].some(v => Math.abs(y - v) < 1))
      osservazioni[indice].osservazioni.push({ foto: id, contorno: soloRiquadro ? undefined : contorno, riquadro })
    }
  }
  return osservazioni
}

/** Re-measure native SAM contours using each camera's own pose. The aligned reading supplies opening identities and types. */
export function correggiLettura(lettura, scatti) {
  const aperture = osservazioniDirette(scatti, lettura)
  const relazione = misuraAperture({ muro: lettura.muro, foto: scatti, aperture, tolleranzaPx: 10, tolleranzaM: .3 })
  const misure = relazione.aperture.map(m => {
    const { piano, tipo, s, dubbi } = lettura.aperture[m.id]
    return { ...m, piano, tipo: dubbi?.includes('tipi discordanti') ? null : tipo, sRiferimento: s }
  })
  const corrette = lettura.aperture.map((a, i) => {
    const misura = misure[i], r = misura.correzione
    return r ? { ...a, s: misura.s, larghezza: misura.larghezza, basso: r.basso, alto: r.alto,
      foto: misura.residui.filter(r => r.usata).map(r => r.foto),
      scartoCentriM: misura.scartoM,
      dubbi: (a.dubbi ?? []).filter(d => d !== 'una sola vista') } : a
  })
  return { ...relazione, aperture: misure, corrette }
}
