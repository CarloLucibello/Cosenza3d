import { citta, muroDi, quotaTetto, sagome } from '../facciate/citta.mjs'
import { ottica, parete, sulMuro } from '../facciate/geometria.mjs'

const coppia = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
const positivo = n => Number.isFinite(n) && n > 0
const stessaSagoma = (a, b) => a.split(':')[0] === b.split(':')[0]
const incerto = motivo => ({ stato: 'incerto', motivo })
const scarto = motivo => ({ stato: 'scarto', motivo })
const distanza = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const valido = ([x, y], [w, h]) => x >= 0 && x < w && y >= 0 && y < h
const correzione = ({ specchiata, size: [w] }, [x, y]) => [specchiata ? w - x : x, y]
const davanti = (view, muro) => parete(muro).coordinate(view.centro).out > 0
const coperto = ([x, y], aree) => aree.some(r => x >= r.xMin && x <= r.xMax && y >= r.yMin && y <= r.yMax)

function entroTolleranza(view, muro, p, tolleranzaPx) {
  const campioni = [-tolleranzaPx, tolleranzaPx].flatMap(dx =>
    [-tolleranzaPx, tolleranzaPx].map(dy => sulMuro(view, muro, [p[0] + dx, p[1] + dy])?.s))
  return campioni.every(Number.isFinite) ? [Math.min(...campioni), Math.max(...campioni)] : null
}

function larghezza(view, muro, sx, dx, tolleranzaPx) {
  const p = sulMuro(view, muro, sx), q = sulMuro(view, muro, dx)
  if (![p?.s, q?.s].every(Number.isFinite)) return null
  const estremiSx = entroTolleranza(view, muro, sx, tolleranzaPx), estremiDx = entroTolleranza(view, muro, dx, tolleranzaPx)
  return {
    metri: q.s - p.s,
    intervalloM: estremiSx && estremiDx ? [estremiDx[0] - estremiSx[1], estremiDx[1] - estremiSx[0]] : null,
  }
}

function edificioInPosa(view, foto, muro, guide, tolleranzaPx) {
  const { lunghezza: larghezzaSagomaM, punto } = parete(muro)
  const larghezze = guide.map(([, sx, dx]) => larghezza(view, muro, sx, dx, tolleranzaPx))
  const misure = {
    larghezzaSagomaM, larghezzeOsservateM: larghezze.map(l => l?.metri ?? null),
    intervalliM: larghezze.map(l => l?.intervalloM ?? null),
  }
  if (!davanti(view, muro)) return { ...misure, ...scarto('La posa vede il retro del muro') }
  const previsti = guide.map(([y]) => [0, larghezzaSagomaM].map(s => view.pixel(punto([s, y]))))
  if (previsti.some(estremi => estremi.some(p => !p))) return { ...misure, ...scarto('Un estremo è dietro la camera') }
  const scartoPx = Math.max(...previsti.flatMap((estremi, i) => estremi.map((p, j) => distanza(p, guide[i][j + 1]))))
  const dati = { ...misure, scartoPx }
  if (guide.some(([y]) => y < muro.basso || y > muro.alto)) return { ...dati, ...scarto('Una quota guida è fuori dal muro') }
  const visibili = previsti.every(estremi => estremi.every(p => valido(p, foto.size)))
  if (!visibili && scartoPx > tolleranzaPx) return { ...dati, ...scarto('Un estremo proiettato è fuori campo') }
  const fuoriLarghezza = misure.intervalliM.some(i => i && (larghezzaSagomaM < i[0] || larghezzaSagomaM > i[1]))
  if (fuoriLarghezza) return { ...dati, ...scarto('La larghezza osservata è incompatibile con la sagoma in questa posa') }
  if (scartoPx > tolleranzaPx) return { ...dati, ...scarto('Gli estremi proiettati superano la tolleranza') }
  if (misure.intervalliM.some(i => !i)) return { ...dati, ...incerto('I raggi sono troppo radenti per stimare la larghezza') }
  if (guide.length < 2 || Math.abs(guide[0][0] - guide[1][0]) < 1 ||
      [1, 2].some(i => Math.abs(guide[0][i][1] - guide[1][i][1]) < 2 * tolleranzaPx))
    return { ...dati, ...incerto('Servono estremi leggibili a due quote ben distinte') }
  return { ...dati, stato: 'compatibile' }
}

function distanzaLato(p, a, b) {
  const x = b[0] - a[0], z = b[1] - a[1]
  const da = (p[0] - a[0]) * x + (p[1] - a[1]) * z
  const t = Math.max(0, Math.min(1, da / (x * x + z * z || 1)))
  return distanza(p, [a[0] + t * x, a[1] + t * z])
}

function latoVicino(a, b, muro, raggio) {
  return [a, b].some(p => distanzaLato(p, muro.da, muro.a) <= raggio) ||
    [muro.da, muro.a].some(p => distanzaLato(p, a, b) <= raggio)
}

/** Nearby, exposed whole sides. Do not copy the subject's subspan onto the alternatives. */
export function alternativeVicine(fronte, muro, raggio = 40) {
  return citta().edifici.flatMap(b => b.ring.flatMap((p, lato) => {
    if (b.party?.includes(lato) || (b.id === fronte.sagoma && lato === fronte.lato)) return []
    if (!latoVicino(p, b.ring[(lato + 1) % b.ring.length], muro, raggio)) return []
    return [{ sagoma: b.id, lato, muro: muroDi(b, lato) }]
  }))
}

function cercaAlternative(view, foto, guide, tolleranzaPx, carica) {
  return carica().flatMap(({ sagoma, lato, muro }) => {
    if (!davanti(view, muro)) return []
    const { lunghezza, punto } = parete(muro)
    const proietta = (s, y) => view.pixel(punto([s, y]))
    if (!guide.every(([y]) => y >= muro.basso && y <= muro.alto && [0, lunghezza].every(s => {
      const p = proietta(s, y)
      return p && valido(correzione(foto, p), foto.size)
    }))) return []
    const dati = edificioInPosa(view, foto, muro, guide, tolleranzaPx)
    const angoli = [[0, muro.alto], [lunghezza, muro.alto], [lunghezza, muro.basso], [0, muro.basso]]
    const poligono = angoli.map(([s, y]) => proietta(s, y))
    return [{ sagoma, lato, ...dati, poligono: poligono.every(Boolean) ? poligono.map(p => correzione(foto, p)) : null }]
  }).sort((a, b) => a.scartoPx - b.scartoPx).slice(0, 5)
}

function controllaEdificio(fronte, foto, muro, view, alternative) {
  const { tolleranzaPx, coperture = [] } = fronte
  const guide = fronte.guide ?? []
  const larghezzaSagomaM = parete(muro).lunghezza
  const guidaValida = v => Array.isArray(v) && v.length === 3 && Number.isFinite(v[0]) &&
    v.slice(1).every(p => coppia(p) && valido(p, foto.size))
  if (!positivo(tolleranzaPx) || !guide.length || guide.length > 2 || !guide.every(guidaValida))
    return { larghezzaSagomaM, ...incerto('Indica gli estremi in foto e una tolleranza in pixel') }
  const corrette = guide.map(([y, a, b]) => [y, correzione(foto, a), correzione(foto, b)])
  if (corrette.some(([, a, b]) => b[0] - a[0] <= 2 * tolleranzaPx))
    return { larghezzaSagomaM, ...incerto('Estremi invertiti o troppo vicini per misurare la larghezza') }
  const esito = edificioInPosa(view, foto, muro, corrette, tolleranzaPx)
  const guideLibere = corrette.filter((_, i) => guide[i].slice(1).every(p => !coperto(p, coperture)))
  if (guideLibere.length < corrette.length) {
    const avviso = 'Una guida tocca un’area coperta. Verifica gli estremi in foto'
    const libere = guideLibere.length ? edificioInPosa(view, foto, muro, guideLibere, tolleranzaPx) : null
    if (libere?.stato !== 'scarto') return { ...esito, ...incerto(avviso) }
    return { ...esito, motivo: libere.motivo, avviso, alternative: cercaAlternative(view, foto, guideLibere, tolleranzaPx, alternative) }
  }
  return esito.stato === 'scarto'
    ? { ...esito, alternative: cercaAlternative(view, foto, corrette, tolleranzaPx, alternative) }
    : esito
}

function controllaScala(fronte, foto, view) {
  const riferimento = fronte.scala
  if (!riferimento) return incerto('Manca una gronda di un secondo edificio esclusa dalla stima della posa')
  const { sagoma, lato, pixel, tolleranzaM, fonte } = riferimento
  if (typeof sagoma !== 'string' || stessaSagoma(sagoma, fronte.sagoma))
    return incerto('Scegli una gronda di un secondo edificio')
  if (!positivo(tolleranzaM) || typeof fonte !== 'string' || !fonte.trim() ||
      !Array.isArray(pixel) || pixel.length !== 2 ||
      !pixel.every(p => coppia(p) && valido(p, foto.size)) || distanza(...pixel) < 10)
    return incerto('Indica due pixel distinti sulla gronda, la fonte e la tolleranza in metri')
  if (pixel.some(p => coperto(p, fronte.coperture ?? []))) return incerto('Un punto della gronda è coperto')
  const edificio = sagome([sagoma]).find(b => b.id === sagoma)
  if (!Number.isInteger(lato) || !edificio?.ring[lato] || edificio.party?.includes(lato) ||
      edificio.source !== 'LiDAR' || !edificio.roof?.length)
    return incerto('Il lato della gronda deve avere un profilo LiDAR univoco nella sagoma')
  const muro = muroDi(edificio, lato)
  if (!davanti(view, muro)) return incerto('La posa vede il retro della parete di riscontro')
  const { lunghezza, punto } = parete(muro)
  const raggi = pixel.map(p => sulMuro(view, muro, correzione(foto, p)))
  if (raggi.some(p => !Number.isFinite(p?.s) || !Number.isFinite(p?.y) || p.s < 0 || p.s > lunghezza))
    return incerto('I raggi della gronda non incontrano il lato indicato')
  if (Math.abs(raggi[0].s - raggi[1].s) < 1)
    return incerto('I due pixel della gronda coprono meno di un metro lungo il lato')
  const quoteLiDARM = raggi.map(({ s }) => {
    const [x, , z] = punto([s, 0])
    return quotaTetto(edificio, [x, z])
  })
  const quoteOsservateM = raggi.map(p => p.y)
  const differenzeM = quoteOsservateM.map((y, i) => y - quoteLiDARM[i])
  const scartoM = Math.max(...differenzeM.map(Math.abs))
  const esito = scartoM <= tolleranzaM ? { stato: 'compatibile' } : scarto('La quota della gronda supera la tolleranza LiDAR')
  return { ...esito, sagoma, lato, quoteLiDARM, quoteOsservateM, differenzeM, scartoM, tolleranzaM }
}

export function riscontri(fronte, foto, muro, alternative = () => alternativeVicine(fronte, muro)) {
  if (!foto.camera) return { edificio: incerto('Manca la posa'), scala: incerto('Manca la posa') }
  const view = ottica(foto.camera, foto.size)
  return { edificio: controllaEdificio(fronte, foto, muro, view, alternative), scala: controllaScala(fronte, foto, view) }
}
