import { applica, inversa, omografiaDaPosa, parete, risoluzione } from '../facciate/geometria.mjs'
import { mediana, ostacoli, pianiComuni } from '../facciate/scheda.mjs'
import { esclusioni, otticaAffidabile } from './correzione.mjs'
import { concordanze, correggiLettura, leggiVista } from './fronti.mjs'
import { verificaProspetto } from './prospetti.mjs'

// Exclude a cropped or occluded detection, not the other openings of that view.
function prepara(muro, foto) {
  const { size, camera, proposte: { oggetti }, visibile } = foto
  const H = omografiaDaPosa(camera, size, muro), I = inversa(H), coperta = ostacoli(oggetti)
  const visibili = oggetti.filter(o => {
    const [a, b, c, d] = o.riquadro
    if (a <= 0 || b <= 0 || c >= size[0] - 1 || d >= size[1] - 1 || coperta(o.riquadro)) return false
    const centro = applica(I, [(a + c) / 2, (b + d) / 2])
    return Math.max(...risoluzione(H, centro)) <= .06 && (!visibile ||
      [a, (a + c) / 2, c].every(x => visibile(applica(I, [x, (b + d) / 2])[0])))
  })
  const pixel = otticaAffidabile(foto).pixel, { punto } = parete(muro)
  const inCampo = (s, y) => {
    const p = pixel(punto([s, y]))
    return p && p.every((v, k) => v > 0 && v < size[k] - 1) && (!visibile || visibile(s)) &&
      Math.max(...risoluzione(H, [s, y])) <= .06 && !coperta([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3])
  }
  return { foto, oggetti: visibili, inCampo }
}

function ricostruisci(muro, sagoma, viste) {
  const piani = pianiComuni(muro, viste)
  // Start matching near the median angle to keep parallax between each extreme and its neighbour small.
  const { coordinate, lunghezza } = parete(muro)
  const angolo = f => {
    const { s, out } = coordinate(f.camera.pose)
    return Math.atan2(s - lunghezza / 2, out)
  }
  const letture = viste.map(({ foto, oggetti }) => ({
    id: foto.id, angolo: angolo(foto), aperture: leggiVista({ sagoma }, muro, foto, { ...foto.proposte, oggetti }, piani).aperture,
  }))
  const centro = mediana(letture.map(l => l.angolo))
  letture.sort((a, b) => Math.abs(a.angolo - centro) - Math.abs(b.angolo - centro))
  const grezza = { muro, piani, aperture: concordanze(letture) }
  const scatti = viste.map(({ foto, oggetti }) => ({ ...foto, oggetti }))
  return { piani, ...correggiLettura(grezza, scatti) }
}

// Never turn a strip missing from all cameras into a blank part of the elevation.
function copertura(muro, piani, viste) {
  const { lunghezza } = parete(muro)
  const n = Math.ceil(lunghezza / .8)
  return piani.slice(1).every(({ da, a }) => {
    for (let i = 0; i < n; i++) {
      if (!viste.some(v => v.inCampo(lunghezza * (i + .5) / n, (da + a) / 2))) return false
    }
    return true
  })
}

// Leave out the whole walk, including its floor estimates and correspondences.
function confrontaSerie(muro, sagoma, viste) {
  const serie = Map.groupBy(viste.filter(v => v.foto.serie), v => v.foto.serie)
  if (serie.size < 2) return []
  return [...serie.values()].flatMap(escluse => {
    const altre = viste.filter(v => v.foto.serie && !escluse.includes(v))
    if (altre.length < 2) return []
    const { piani, aperture } = ricostruisci(muro, sagoma, altre)
    const stime = aperture.filter(a => a.correzione && !a.out && a.piano && a.tipo === 'W')
    return escluse.map(({ foto, oggetti }) => {
      const lette = leggiVista({ sagoma }, muro, foto, { ...foto.proposte, oggetti }, piani).aperture
      const scala = Math.max(...foto.size) / 1280, { pixel } = otticaAffidabile(foto), { punto } = parete(muro)
      const scarti = stime.flatMap(a => {
        const y = (a.correzione.alto + a.correzione.basso) / 2
        const [b, altra] = lette.filter(b => b.piano === a.piano && b.tipo === a.tipo && !b.dubbi?.length &&
          Math.abs(a.s - b.s) < .9 && Math.abs(y - (b.alto + b.basso) / 2) < .9 && Math.abs(a.larghezza - b.larghezza) < .3)
        if (!b || altra) return []
        const q = (b.alto + b.basso) / 2, p = pixel(punto([a.s, y])), u = pixel(punto([b.s, q]))
        if (!p || !u) return []
        return [{ s: b.s, ds: b.s - a.s, dy: q - y, px: Math.hypot(u[0] - p[0], u[1] - p[1]) / scala }]
      })
      const ds = mediana(scarti.map(v => v.ds)), dy = mediana(scarti.map(v => v.dy))
      const coerenti = scarti.filter(v => Math.hypot(v.ds - ds, v.dy - dy) < .12)
      const assi = coerenti.map(s => s.s)
      const abbastanza = coerenti.length >= 3 && coerenti.length >= .75 * scarti.length && Math.max(...assi) - Math.min(...assi) > 2
      const px = mediana(coerenti.map(v => v.px))
      const discordante = abbastanza && Math.hypot(ds, dy) > .2 && px > 8
      return { foto: foto.id, confronti: scarti.length, coerenti: coerenti.length,
        stato: !abbastanza ? 'insufficiente' : discordante ? 'discordante' : 'compatibile',
        ...abbastanza && { lungoM: +ds.toFixed(3), verticaleM: +dy.toFixed(3), scartoPx1280: +px.toFixed(2) } }
    })
  })
}

export function multivista(muro, foto, sagoma, generico = false) {
  const esclusa = esclusioni(foto), { coordinate } = parete(muro)
  const note = new Set()
  const utilizzabili = foto.filter(otticaAffidabile).sort((a, b) => a.id.localeCompare(b.id)).filter(f => {
    if (esclusa(f) || note.has(f.id) || note.has(f.sha256) || coordinate(f.camera.pose).out <= .3) return false
    note.add(f.id)
    if (f.sha256) note.add(f.sha256)
    return true
  })
  if (utilizzabili.length < 2) return { aperture: [], motivi: ['Servono due pose affidabili'] }
  const viste = utilizzabili.map(f => prepara(muro, f))
  const serie = confrontaSerie(muro, sagoma, viste)
  const { corrette, ...rapporto } = ricostruisci(muro, sagoma, viste)
  const lettura = { muro, piani: rapporto.piani, aperture: corrette }
  const motivi = []
  if (serie.some(s => s.stato === 'discordante')) motivi.push('Spostamento sistematico rispetto a una serie esclusa')
  if (motivi.length) {
    for (const a of rapporto.aperture) {
      delete a.correzione
      if (a.balcone) delete a.balcone.correzione
    }
    return { ...rapporto, serie, motivi }
  }
  if (generico && !copertura(muro, rapporto.piani, viste))
    motivi.push('Una parte dei piani alti resta nascosta in tutte le viste')
  const candidato = generico && !motivi.length && verificaProspetto(lettura, rapporto.aperture)
  return { ...rapporto, serie, motivi, ...candidato, lettura }
}
