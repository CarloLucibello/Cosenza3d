import { isDeepStrictEqual } from 'node:util'
import { applica, parete } from '../facciate/geometria.mjs'
import { allineamento, candidati, fondi, inquadratura, stimaPiani } from '../facciate/scheda.mjs'
import { confronta } from './verifica.mjs'

const centro = a => [a.s, (a.alto + a.basso) / 2]
const dentro = ([x, y], [w, h]) => x >= 0 && x <= w && y >= 0 && y <= h
const omessa = (zone, [x, y]) => zone.some(r => x >= r.xMin && x <= r.xMax && y >= r.yMin && y <= r.yMax)
const finiti = a => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite)
const intervallo = (a, min, max) => finiti(a) && a[0] >= min && a[1] <= max && a[1] - a[0] > 1

export function ritaglia(lato, { tratto, quote }) {
  const { lunghezza, punto } = parete(lato)
  const altezze = quote ?? [lato.basso, lato.alto]
  if (!intervallo(altezze, -Infinity, Infinity)) throw Error('Quote non valide')
  const [basso, alto] = altezze
  if (!tratto) {
    if (!(lunghezza > 1)) throw Error('Lato troppo corto')
    return { ...lato, basso, alto }
  }
  if (!intervallo(tratto, 0, lunghezza)) throw Error('Tratto fuori dal lato')
  const estremo = s => {
    const [x, , z] = punto([s, 0])
    return [x, z]
  }
  return { da: estremo(tratto[0]), a: estremo(tratto[1]), basso, alto }
}

function proiezione(muro, foto, punti) {
  const { lunghezza } = parete(muro)
  const angoli = [[0, muro.alto], [lunghezza, muro.alto], [lunghezza, muro.basso], [0, muro.basso]]
  const { H, specchiata } = allineamento({ muro }, foto)
  if (angoli.some(([s, y]) => !(H[6] * s + H[7] * y + H[8] > 0))) throw Error('Muro dietro la camera o tagliato dalla linea di fuga')
  if (specchiata !== !!foto.specchiata) throw Error('Parete vista dal retro o estremi invertiti')
  const poligono = angoli.map(p => applica(H, p))
  if (!poligono.every(finiti)) throw Error('Proiezione non finita')
  const scarto = Math.max(...punti.map(p => {
    const [x, y] = applica(H, p.muro)
    return Math.hypot(x - p.pixel[0], y - p.pixel[1])
  }))
  return { poligono, scarto }
}

// Each row marks the ends of the same stretch at one absolute height, in original pixels.
export function delimita(muro, foto, { guide, tolleranzaPx, coperture = [] }) {
  const { lunghezza } = parete(muro)
  if (!(Number.isFinite(tolleranzaPx) && tolleranzaPx > 0)) throw Error('Manca una tolleranza in pixel')
  const valido = p => finiti(p) && dentro(p, foto.size)
  if (!Array.isArray(guide) || !guide.length || guide.length > 2) throw Error('Servono una o due coppie di estremi')
  const punti = guide.flatMap(([quota, sx, dx]) => {
    if (!Number.isFinite(quota) || quota < muro.basso || quota > muro.alto || !valido(sx) || !valido(dx)) throw Error('Estremi fuori dalla foto o dal muro')
    if ((dx[0] - sx[0]) * (foto.specchiata ? -1 : 1) <= 2 * tolleranzaPx) throw Error('Estremi invertiti o troppo vicini per la tolleranza')
    return [{ muro: [0, quota], pixel: sx }, { muro: [lunghezza, quota], pixel: dx }]
  })
  for (const { xMin, yMin, xMax, yMax } of coperture)
    if (!valido([xMin, yMin]) || !valido([xMax, yMax]) || xMin >= xMax || yMin >= yMax) throw Error('Zona coperta non valida')
  const { id, sha256, size, camera, specchiata } = foto
  const base = { id, sha256, size, specchiata, punti }
  let posa
  if (camera) {
    try {
      const f = { ...base, camera }
      posa = proiezione(muro, f, punti)
      if (posa.scarto <= tolleranzaPx) return { metodo: 'posa', foto: f, posa, poligono: posa.poligono }
    } catch (e) { posa = { errore: e.message } }
  }
  if (guide.length === 1) return { metodo: 'fermo', posa, motivo: 'Aggiungi i due estremi a una seconda quota' }
  try {
    if (Math.abs(guide[0][0] - guide[1][0]) < 1 ||
        [1, 2].some(i => Math.abs(guide[0][i][1] - guide[1][i][1]) < 2 * tolleranzaPx))
      throw Error('Quote o pixel troppo vicini per rettificare')
    const { poligono, scarto } = proiezione(muro, base, punti)
    if (!(scarto <= tolleranzaPx)) throw Error('Rettifica instabile')
    return { metodo: 'rettifica', foto: base, posa, poligono }
  } catch (e) { return { metodo: 'fermo', posa, motivo: e.message } }
}

export function riscontro(scheda, foto, { lettura, coperture = [] }) {
  const { H } = allineamento(scheda, foto)
  const previste = scheda.aperture.map(a => {
    const [x, y] = applica(H, centro(a))
    return { x, y, tipo: a.tipo }
  })
  const verifica = lettura && confronta(lettura.centri, previste, {
    tolleranzaPx: lettura.tolleranzaPx, zoneVisibili: lettura.zoneVisibili, zoneInvisibili: coperture,
  })
  return { centri: previste.map(p => [p.x, p.y]), verifica }
}

function livelli(muro, solai) {
  const quote = [muro.basso, ...solai, muro.alto]
  return quote.slice(1).map((a, i) => {
    const da = quote[i]
    if (!intervallo([da, a], muro.basso, muro.alto)) throw Error('Solai disordinati o fuori dal muro')
    return { nome: i ? i + '°' : 'terra', da, a }
  })
}

export function verificaTratto(scheda, fronte, muro) {
  if (scheda.id !== fronte.id || !scheda.sagome.includes(fronte.sagoma) ||
      ['da', 'a', 'basso', 'alto'].some(k => !isDeepStrictEqual(muro[k], scheda.muro[k])))
    throw Error('Il tratto è cambiato rispetto alla scheda di ' + fronte.id)
}

export function prepara(fronte, muro, esito, { modello, oggetti }, precedente) {
  if (!esito.foto) throw Error('Manca un allineamento utilizzabile')
  const { id, nome = id, sagoma, coperture = [], solai } = fronte
  const foto = { ...esito.foto, proposte: modello.id + '@' + modello.revisione.slice(0, 8) }
  const { H, inversa } = allineamento({ muro }, foto)
  const { lunghezza } = parete(muro)
  const visibile = p => dentro(p, foto.size) && !omessa(coperture, p)
  const locali = oggetti.filter(({ riquadro: [a, b, c, d] }) => {
    const p = [(a + c) / 2, (b + d) / 2], [s, y] = applica(inversa, p)
    return visibile(p) && s >= 0 && s < lunghezza && y >= muro.basso && y <= muro.alto
  })
  const base = precedente ?? { id, nome, sagome: [sagoma], muro, foto: [],
    piani: solai ? livelli(muro, solai) : stimaPiani({ muro }, foto, locali) }
  verificaTratto(base, fronte, muro)
  const vecchia = base.foto.find(f => f.id === foto.id)
  if (vecchia && vecchia.sha256 !== foto.sha256) throw Error('Impronta della foto cambiata')
  foto.visibile = coperture.length ? [] : vecchia?.visibile ?? inquadratura(base, foto)
  const scheda = { ...base, foto: [...base.foto.filter(f => f !== vecchia), foto] }
  const nuove = candidati(scheda, foto, locali).filter(a => {
    const contiene = v => v.piano === a.piano && a.s >= v.da && a.s <= v.a
    return a.s >= 0 && a.s < lunghezza && visibile(applica(H, centro(a))) &&
      !base.ignoti?.some(contiene) && (!vecchia?.visibile?.length || vecchia.visibile.some(contiene))
  })
  const risultato = fondi(scheda, foto, nuove)
  return { ...risultato, ...riscontro(risultato.scheda, foto, fronte) }
}
