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
function copertura(muro, viste) {
  const { lunghezza } = parete(muro)
  const da = muro.basso + 2.6, altezza = muro.alto - da
  const nx = Math.ceil(lunghezza / .8), ny = Math.ceil(altezza / .8)
  for (let i = 0; i < nx; i++) for (let j = 1; j <= ny; j++) {
    const s = lunghezza * (i + .5) / nx, y = da + altezza * j / ny
    if (!viste.some(v => v.inCampo(s, y))) return false
  }
  return true
}

// Vote for a common translation before assigning a storey or limiting the distance.
// Overlapping bins keep a tight cluster together across a rounding boundary.
function traslazione(stime, lette) {
  const gruppi = new Map(), passo = .12
  for (const a of stime) for (const b of lette) {
    if (Math.abs(a.larghezza - b.larghezza) >= .3) continue
    const ds = b.s - a.s, dy = b.y - a.y
    const i = Math.floor(ds / passo), j = Math.floor(dy / passo), coppia = { a, b, ds, dy }
    for (const x of [i, i + 1]) for (const y of [j, j + 1]) {
      const k = x + ',' + y
      if (!gruppi.has(k)) gruppi.set(k, { d: Math.hypot(x, y), coppie: [] })
      gruppi.get(k).coppie.push(coppia)
    }
  }
  let migliore = { coppie: [] }
  for (const g of gruppi.values()) {
    if (g.coppie.length > migliore.coppie.length ||
        g.coppie.length === migliore.coppie.length && g.d < migliore.d) migliore = g
  }
  const ds = mediana(migliore.coppie.map(v => v.ds)), dy = mediana(migliore.coppie.map(v => v.dy))
  const vicine = migliore.coppie.filter(v => Math.hypot(v.ds - ds, v.dy - dy) < passo)
  const da = Map.groupBy(vicine, v => v.a), a = Map.groupBy(vicine, v => v.b)
  const coerenti = vicine.filter(v => da.get(v.a).length === 1 && a.get(v.b).length === 1)
  return { ds, dy, coerenti }
}

// Leave out the whole walk, including its floor estimates and correspondences.
function confrontaSerie(muro, sagoma, viste) {
  const serie = Map.groupBy(viste.filter(v => v.foto.serie), v => v.foto.serie)
  if (serie.size < 2) return []
  return [...serie.values()].flatMap(escluse => {
    const altre = viste.filter(v => v.foto.serie && !escluse.includes(v))
    if (altre.length < 2) return []
    const { aperture } = ricostruisci(muro, sagoma, altre)
    const stime = aperture.filter(a => a.correzione && !a.out && a.piano && a.tipo === 'W')
      .map(a => ({ ...a, y: (a.correzione.alto + a.correzione.basso) / 2 }))
    return escluse.map(({ foto, oggetti, inCampo }) => {
      const attese = stime.filter(a => inCampo(a.s, a.y))
      const lette = leggiVista({ sagoma }, muro, foto, { ...foto.proposte, oggetti }).aperture
        .filter(b => b.tipo === 'W' && !b.dubbi?.length).map(b => ({ ...b, y: (b.alto + b.basso) / 2 }))
        .filter(b => inCampo(b.s, b.y) && altre.some(v => v.inCampo(b.s, b.y)))
      const confronti = Math.min(attese.length, lette.length)
      const distribuite = lista => Math.max(...lista.map(a => a.s)) - Math.min(...lista.map(a => a.s)) > 2
      if (confronti < 3 || !distribuite(attese) || !distribuite(lette))
        return { foto: foto.id, confronti, coerenti: 0, stato: 'insufficiente' }
      const { ds, dy, coerenti } = traslazione(attese, lette)
      const esito = { foto: foto.id, confronti, coerenti: coerenti.length }
      if (coerenti.length < 3 || coerenti.length < .75 * confronti || !distribuite(coerenti.map(v => v.b)))
        return { ...esito, stato: 'incoerente' }
      const scala = Math.max(...foto.size) / 1280, { pixel } = otticaAffidabile(foto), { punto } = parete(muro)
      const px = mediana(coerenti.map(({ a, b }) => {
        const p = pixel(punto([a.s, a.y])), u = pixel(punto([b.s, b.y]))
        return Math.hypot(u[0] - p[0], u[1] - p[1]) / scala
      }))
      return { ...esito, stato: Math.hypot(ds, dy) > .2 && px > 8 ? 'discordante' : 'compatibile',
        lungoM: +ds.toFixed(3), verticaleM: +dy.toFixed(3), scartoPx1280: +px.toFixed(2) }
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
  if (serie.some(s => s.stato === 'incoerente')) motivi.push('Finestre incompatibili nella parte comune a due serie')
  if (motivi.length) {
    for (const a of rapporto.aperture) {
      delete a.correzione
      if (a.balcone) delete a.balcone.correzione
    }
    return { ...rapporto, serie, motivi }
  }
  if (generico && !copertura(muro, viste))
    motivi.push('Una parte dei piani alti resta nascosta in tutte le viste')
  const candidato = generico && !motivi.length && verificaProspetto(lettura, rapporto.aperture)
  return { ...rapporto, serie, motivi, ...candidato, lettura }
}
