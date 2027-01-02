import { join } from 'node:path'
import { radice } from '../facciate/archivio.mjs'
import { muroDi, sagome } from '../facciate/citta.mjs'
import { parete } from '../facciate/geometria.mjs'
import { controlla } from '../serie/automatica.mjs'
import { ricerca, stimaCamera } from '../serie/camera.mjs'
import { otticaAffidabile } from '../serie/correzione.mjs'
import { concordanze, correggiLettura, leggiVista } from '../serie/fronti.mjs'
import { azimutVero } from '../serie/inquadrati.mjs'
import { leggiMaschere, segmenta } from '../serie/lettura.mjs'
import { verificaProspetto } from '../serie/prospetti.mjs'
import { scattoDi } from './decisioni.mjs'

export function maschere(foto) {
  segmenta(foto.map(f => f.file))
  leggiMaschere(foto)
}

/** The shots already have independent poses. No homography from one photo to the next. */
export function leggiAperture(muro, foto, sagoma, generico = false) {
  foto = foto.filter(otticaAffidabile)
  if (foto.length < 2) return { aperture: [], motivi: ['Servono due pose affidabili'] }
  const letture = []
  let piani
  for (const f of foto) {
    const vista = leggiVista({ sagoma }, muro, f, f.proposte, piani)
    piani ??= vista.piani
    letture.push({ id: f.id, aperture: vista.aperture })
  }
  const grezza = { muro, piani, aperture: concordanze(letture) }
  const { corrette, ...rapporto } = correggiLettura(grezza, foto.map(f => ({ ...f, oggetti: f.proposte.oggetti })))
  const candidato = generico && verificaProspetto({ muro, piani, aperture: corrette }, foto[0].id, rapporto.aperture)
  return { ...rapporto, piani, motivi: [], ...candidato }
}

export async function misuraFronte(fronte, scatti, { segmentazione = maschere, posa = stimaCamera, generico } = {}) {
  const perId = new Map(scatti.map(s => [s.foto, s]))
  const lavori = fronte.muri.map(m => {
    const viste = m.foto.map(v => fronte.foto.find(f => f.id === v.foto)).filter(f => f && !f.esclusaStime && !f.riservata)
    const uniche = [...new Map(viste.map(f => [f.sha256, f])).values()]
    return { ...m, foto: uniche }
  })
  const doppi = lavori.filter(m => m.foto.length >= 2)
  const richieste = Map.groupBy(doppi.flatMap(m => m.foto.map(f => ({ f, id: m.sagoma }))), v => v.f.id)
  const foto = [...richieste.values()].map(v => {
    const { f } = v[0], s = scattoDi(perId.get(f.id))
    return { ...f, file: join(radice, f.file), larghezza: f.size[0], altezza: f.size[1],
      posizione: s.posizione, direzione: Number.isFinite(s.direzione) ? { gradi: azimutVero(s) } : null,
      gpsPrecisioneM: s.precisione, inclinazione: s.inclinazione, candidati: v.map(({ id }) => ({ id })) }
  })
  const trovate = new Map()
  if (foto.length) {
    segmentazione(foto)
    for (const f of foto) {
      const dati = ricerca(f)
      if (dati) trovate.set(f.id, { f, dati, esito: await posa(f, dati) })
    }
  }
  return lavori.map(({ sagoma, lato, foto }) => {
    const edificio = sagome([sagoma]).find(b => b.id === sagoma)
    const muro = muroDi(edificio, lato), escluse = []
    const sicure = foto.flatMap(({ id }) => {
      const trovato = trovate.get(id)
      if (!trovato || foto.length < 2) return []
      const { f, dati, esito } = trovato, camera = esito.candidate[0]
      const motivi = !camera || camera.specchiata || parete(muro).coordinate(camera.pose).out <= 1
        ? ['Manca una posa davanti al muro'] : controlla(f, dati, esito, { sagoma, muro }).motivi
      if (motivi.length) { escluse.push({ id, motivi }); return [] }
      return [{ ...f, camera, livello: esito.livello }]
    })
    return { sagoma, lato, muro, escluse, ...leggiAperture(muro, sicure, sagoma, generico?.(sagoma, lato)) }
  })
}
