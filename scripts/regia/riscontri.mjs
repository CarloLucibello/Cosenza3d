import { muroDi, quotaTetto } from '../facciate/citta.mjs'
import { ottica, parete } from '../facciate/geometria.mjs'

const finiti = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite)
const positivo = (v, max) => Number.isFinite(v) && v > 0 && v <= max
const distanza = ([x, y], [u, v]) => Math.hypot(x - u, y - v)
const radiceSagoma = id => id.split(':')[0]
const stessaSagoma = (a, b) => radiceSagoma(a) === radiceSagoma(b)
const incerto = motivo => ({ stato: 'incerto', motivo })
const incompatibile = motivo => ({ stato: 'incompatibile', motivo })
const compatibile = { stato: 'compatibile' }
const inFoto = (p, size) => finiti(p, 2) && p.every((v, i) => v >= 0 && v < size[i])

export function cameraValida(c) {
  return finiti(c?.pose, 5) && positivo(c.fov, 179) && Number.isFinite(c.roll ?? 0)
}

export function osservazioniValide(misure, size) {
  if (!misure || !positivo(misure.tolleranzaPx, Math.min(...size) / 10) ||
    !Array.isArray(misure.guide) || misure.guide.length !== 2 ||
    !misure.guide.every(g => g === null || Array.isArray(g) && g.length === 2 && g.every(p => inFoto(p, size)))) return false
  const { gronda } = misure
  return gronda === null || !!gronda && typeof gronda.sagoma === 'string' && gronda.sagoma.length <= 80 &&
    Number.isInteger(gronda.lato) && gronda.lato >= 0 &&
    positivo(gronda.tolleranzaM, 5) && typeof gronda.fonte === 'string' && gronda.fonte.length <= 240 &&
    Array.isArray(gronda.pixel) && gronda.pixel.length <= 2 && gronda.pixel.every(p => inFoto(p, size))
}

function raggiSulMuro(view, muro) {
  const { coordinate } = parete(muro), centro = coordinate(view.centro)
  return p => {
    const d = view.raggio(p)
    const vicino = coordinate(view.centro.map((v, i) => v + d[i]))
    const passaggio = vicino.out - centro.out
    if (Math.abs(passaggio) < 1e-8) return null
    const t = -centro.out / passaggio
    return t > 0 ? { s: centro.s + t * (vicino.s - centro.s), y: centro.y + t * d[1] } : null
  }
}

function intervallo(raggio, [x, y], tolleranzaPx) {
  const campioni = [-tolleranzaPx, tolleranzaPx].flatMap(dx =>
    [-tolleranzaPx, tolleranzaPx].map(dy => raggio([x + dx, y + dy])?.s))
  return campioni.every(Number.isFinite) ? [Math.min(...campioni), Math.max(...campioni)] : null
}

function larghezza({ muro, camera }, misure, view, pixelOttici) {
  const { lunghezza, punto, coordinate } = parete(muro), dati = { attesaM: lunghezza, misure: [] }
  const guide = misure?.guide.filter(Boolean) ?? []
  const esito = o => ({ ...dati, ...o })
  if (!guide.length) return esito(incerto('Segna i due estremi del fronte sulla foto.'))
  const { tolleranzaPx } = misure
  const osservate = guide.map(g => (camera.specchiata ? [...g].reverse() : g).map(pixelOttici))
  if (osservate.some(([a, b]) => b[0] - a[0] <= 2 * tolleranzaPx))
    return esito(incerto('Estremi invertiti o troppo vicini per la tolleranza.'))
  if (coordinate(view.centro).out <= 0) return esito(incompatibile('La posa vede il retro del muro indicato.'))
  const raggio = raggiSulMuro(view, muro)
  dati.misure = osservate.map(([a, b]) => {
    const sx = raggio(a), dx = raggio(b), i = intervallo(raggio, a, tolleranzaPx), j = intervallo(raggio, b, tolleranzaPx)
    if (!sx || !dx) return null
    const quotaM = (sx.y + dx.y) / 2
    const attesi = [0, lunghezza].map(s => view.pixel(punto([s, quotaM])))
    return { quotaM, larghezzaM: dx.s - sx.s, intervalloM: i && j ? [j[0] - i[1], j[1] - i[0]] : null,
      scartoPx: attesi.every(Boolean) ? Math.max(...attesi.map((p, k) => distanza(p, [a, b][k]))) : null }
  })
  if (dati.misure.some(m => m?.intervalloM && (lunghezza < m.intervalloM[0] || lunghezza > m.intervalloM[1])))
    return esito(incompatibile('La larghezza osservata in questa posa è incompatibile con la sagoma.'))
  if (dati.misure.some(m => m?.scartoPx > tolleranzaPx))
    return esito(incompatibile('Gli estremi osservati si discostano dagli spigoli oltre la tolleranza.'))
  if (dati.misure.some(m => !m?.intervalloM || m.scartoPx === null))
    return esito(incerto('I raggi non permettono di misurare entrambi gli estremi.'))
  if (osservate.length < 2 || Math.abs(dati.misure[0].quotaM - dati.misure[1].quotaM) < 1 ||
      [0, 1].some(i => Math.abs(osservate[0][i][1] - osservate[1][i][1]) < 2 * tolleranzaPx))
    return esito(incerto('Servono estremi leggibili a due quote ben distinte.'))
  return esito(compatibile)
}

function misureGronda(view, edificio, lato, pixel) {
  const muro = muroDi(edificio, lato), { lunghezza, punto, coordinate } = parete(muro)
  if (coordinate(view.centro).out <= 0) return incerto('La posa vede il retro del lato della gronda.')
  const raggi = pixel.map(raggiSulMuro(view, muro))
  if (raggi.some(p => !p || p.s < 0 || p.s > lunghezza)) return incerto('I raggi della gronda non incontrano il lato indicato.')
  if (Math.abs(raggi[0].s - raggi[1].s) < 1) return incerto('I due punti coprono meno di un metro lungo la gronda.')
  const quoteLiDARM = raggi.map(({ s }) => {
    const [x, , z] = punto([s, 0])
    return quotaTetto(edificio, [x, z])
  })
  const quoteOsservateM = raggi.map(p => p.y)
  return { quoteLiDARM, quoteOsservateM, scartoM: Math.max(...quoteOsservateM.map((y, i) => Math.abs(y - quoteLiDARM[i]))) }
}

export function haGronda(b, lato) {
  return b?.ring[lato] && !b.party?.includes(lato) && b.source === 'LiDAR' &&
    b.roof?.length > 0 && b.roof.every(p => finiti(p, 3))
}

function scala(carta, gronda, view, pixelOttici, edificioPerId, posaIndipendente) {
  if (!gronda) return incerto('Scegli la gronda di un secondo edificio con rilievo LiDAR.')
  const { sagoma, lato, pixel, tolleranzaM, fonte } = gronda
  if (stessaSagoma(sagoma, carta.sagoma)) return incerto('Scegli la gronda di un secondo edificio.')
  if (pixel.length !== 2 || distanza(...pixel) < 10 || !fonte.trim())
    return incerto('Segna due punti distinti sulla gronda e indica come hai riconosciuto il lato.')
  const edificio = edificioPerId(sagoma)
  if (!haGronda(edificio, lato)) return incerto('Il lato indicato non ha un profilo LiDAR utilizzabile.')
  const misure = misureGronda(view, edificio, lato, pixel.map(pixelOttici))
  if (misure.stato) return misure
  const dati = { ...misure, tolleranzaM }
  if (misure.scartoM > tolleranzaM)
    return { ...dati, ...incompatibile('La quota osservata della gronda supera la tolleranza LiDAR.') }
  if (!posaIndipendente)
    return { ...dati, ...incerto('Le quote rientrano nella tolleranza. Per confermare la scala serve una posa che escluda questa gronda.') }
  const indipendente = misureGronda(ottica(posaIndipendente.camera, carta.size), edificio, lato, pixel)
  if (indipendente.stato) return { ...dati, ...indipendente }
  if (indipendente.scartoM > tolleranzaM)
    return { ...dati, indipendente, ...incompatibile('La posa documentata supera la tolleranza sulla gronda esclusa.') }
  return { ...dati, indipendente, fontePosa: posaIndipendente.fonte, ...compatibile }
}

export function riscontriDi(carta, edificioPerId, posaIndipendente) {
  const { camera, size, misure } = carta
  if (!cameraValida(camera)) {
    const mancante = incerto('La scheda non conserva la posa della lettura.')
    return { larghezza: { ...mancante, attesaM: parete(carta.muro).lunghezza, misure: [] }, scala: mancante }
  }
  const view = ottica(camera, size), pixelOttici = camera.specchiata ? ([x, y]) => [size[0] - x, y] : p => p
  return { larghezza: larghezza(carta, misure, view, pixelOttici), scala: scala(carta, misure?.gronda, view, pixelOttici, edificioPerId, posaIndipendente) }
}

export function impedimentoRiscontri(riscontri) {
  return Object.values(riscontri).find(r => r.stato === 'incompatibile')?.motivo ?? null
}
