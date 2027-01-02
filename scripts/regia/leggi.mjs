// Reads photos in a process of its own and sends back the walls ready to be checked. Started by server.mjs.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadImage } from '@napi-rs/canvas'
import { percorsoFoto, radice } from '../facciate/archivio.mjs'
import { citta, muroDi, sagome } from '../facciate/citta.mjs'
import { omografiaDaPosa } from '../facciate/geometria.mjs'
import { fotoRiservate } from '../facciate/riservate.mjs'
import { catalogo, copertura, scarica } from '../riferimenti.mjs'
import { priorita } from '../serie/automatica.mjs'
import { ricerca, stimaCamera } from '../serie/camera.mjs'
import { muriGenerici } from '../serie/generici.mjs'
import { candidatiFoto, leggiMaschere, leggiSerie, preparaFoto, segmenta } from '../serie/lettura.mjs'
import { muriVisti } from '../serie/viste.mjs'
import { filtraInvio, notaDoppioni } from './doppioni.mjs'
import { angoliMuro, angoliValidi, impedimento, leggibile, rileggi, TIPI } from './muro.mjs'

const CELLE = 24, MURI_PER_FOTO = 2, FOTO_SINGOLE = 6, RAGGIO_SCATTO = 25
const invia = dati => process.send(dati)
const fase = testo => invia({ fase: testo })

/** Corners of a wall in the photo, or null when the camera has one of them behind. */
function angoliDa(camera, size, muro) {
  const H = omografiaDaPosa(camera, size, muro), angoli = angoliMuro(muro).map(([s, y]) => {
    const [u, v, w] = [0, 3, 6].map(i => H[i] * s + H[i + 1] * y + H[i + 2])
    return w > 0 ? [+(u / w).toFixed(1), +(v / w).toFixed(1)] : null
  })
  return angoli.every(Boolean) && angoliValidi(angoli) ? angoli : null
}

function carta(f, { sagoma, lato, muro }, camera, origine, extra) {
  const size = [f.larghezza, f.altezza], angoli = angoliDa(camera, size, muro)
  if (!angoli) return null
  const { pose, fov, roll, specchiata } = camera
  const base = { id: [sagoma, lato, f.sha256.slice(0, 8)].join('_').replace(/[^\w-]/g, '-'), origine, foto: f.id, file: f.file,
    sha256: f.sha256, size, sagoma, lato, muro, angoli, camera: { pose, fov, roll, specchiata },
    scatto: [pose[0], pose[2]].map(v => +v.toFixed(1)) }
  const { piani, aperture, ...stato } = extra
  const letta = piani ? { ...base, piani, aperture: aperture.filter(a => a.piano).map(({ piano, s, larghezza, basso, alto, tipo }) => ({ piano, s, larghezza, basso, alto, tipo: tipo in TIPI ? tipo : 'W' })) } : rileggi(base, f.proposte.oggetti)
  return { ...letta, ...stato, ...stato.fiducia === 'alta' && (impedimento(letta) || !letta.aperture.length) ? { fiducia: 'media' } : {} }
}

/** The ground row belongs to the two poses. Only upper floors can be retouched. */
export function cartaSerie(f, fronte, gruppo, origine) {
  const { camera, propostaBassa, motivi, prospetto, correzione } = gruppo
  const letturaBassa = gruppo.letturaBassa && { ...gruppo.letturaBassa, prospetto }
  const piani = propostaBassa ? fronte.piani.slice(0, propostaBassa.pianiAlti ? 2 : 1) : fronte.piani
  const aperture = propostaBassa ? propostaBassa.primoPiano?.aperture ?? [] : fronte.aperture
  // A floor count can be reliable even when the editor would also publish single-view openings.
  const alte = aperture.filter(a => a.piano)
  const confermate = !letturaBassa && !propostaBassa && prospetto?.rows && (!correzione || correzione.prospetto) &&
    alte.length === gruppo.centriConcordi && alte.every(a => a.tipo in TIPI && !a.dubbi.length)
  return carta(f, fronte, camera, origine, { piani, aperture, propostaBassa, letturaBassa, correzione,
    motivi: [...motivi, ...correzione?.motivi ?? []], serie: true, fiducia: confermate ? 'alta' : 'media' })
}

export function daRivedere(carte) {
  const grado = m => m.fiducia === 'alta' ? 0 : m.letturaBassa ? 1 : m.propostaBassa?.pianiAlti ? 2 : m.propostaBassa ? 3 : m.fiducia === 'media' ? 4 : 5
  const uniche = Map.groupBy(carte.filter(Boolean).sort((a, b) => grado(a) - grado(b)), m => m.sagoma + '/' + m.lato)
  const migliori = [...uniche.values()].map(([m]) => m)
  const buone = migliori.filter(m => m.fiducia === 'alta' || m.letturaBassa || m.propostaBassa || leggibile(m))
  // Even a poor reading can be corrected by hand on one photo of a contribution.
  return buone.length ? buone : migliori.slice(0, 1).map(m => ({ ...m, fiducia: 'bassa' }))
}

/** One photo on its own: the camera from its lines and skyline, then the walls it sees best. */
async function singola(f, dati, origine, generico) {
  const posa = await stimaCamera(f, dati), [camera] = posa.candidate
  if (!camera) return []
  const visti = muriVisti({ ...camera, size: [f.larghezza, f.altezza] }, { ...citta(), muroDi }).filter(m => m.celle.length >= CELLE).sort((a, b) => b.celle.length - a.celle.length)
  const utili = visti.filter(m => generico(m.id, m.lato)).slice(0, MURI_PER_FOTO)
  const carte = utili.map(m => carta(f, { sagoma: m.id, lato: m.lato, muro: muroDi(sagome([m.id]).find(b => b.id === m.id), m.lato) }, camera, origine,
    { fiducia: ['sicura', 'probabile'].includes(posa.livello) ? 'media' : 'bassa', motivi: ['Una sola vista'] }))
  return Object.assign(carte.filter(Boolean), { dedicati: visti.length - visti.filter(m => generico(m.id, m.lato)).length })
}

async function scatto(id, file, sha256) {
  const { width, height } = await loadImage(file)
  return { id, file, sha256, larghezza: width, altezza: height, esclusaStime: false }
}

/** Catalogue photos that show a generated wall and whose place is known: elsewhere the search finds a camera, but often of another building. */
async function leggiCatalogo({ letti, riservate: impronte = [] }) {
  const zone = catalogo(), generico = await muriGenerici(), riservate = fotoRiservate(radice, zone.flatMap(z => z.foto)), fatte = new Set(letti), lavori = new Map()
  for (const sha of impronte) riservate.digests.add(sha)
  for (const zona of zone.filter(z => z.id !== 'atlante')) for (const luogo of copertura(zona)) for (const p of [...luogo.views.frontale, ...luogo.views.scorcio]) {
    if (fatte.has(p.id) || lavori.has(p.id) || riservate.ids.has(p.id) || riservate.digests.has(p.sha256)) continue
    const parti = sagome(luogo.sagome).filter(b => b.ring.some((_, i) => generico(b.id, i)))
    if (p.scatto) lavori.set(p.id, { p, titolo: luogo.nome, dati: { sagome: luogo.sagome, centro: p.scatto.punto, centroGPS: true, raggio: RAGGIO_SCATTO, passo: 2, azimutBussola: p.scatto.azimut } })
    else if (parti.length) {
      const punti = parti.flatMap(b => b.ring)
      lavori.set(p.id, { p, titolo: luogo.nome, dati: { sagome: luogo.sagome, centro: [0, 1].map(i => punti.reduce((s, q) => s + q[i], 0) / punti.length) } })
    }
  }
  let fatti = 0
  const percorso = id => { try { return percorsoFoto(id, zone) } catch { return null } }
  // All together: the model is loaded once.
  if (lavori.size) { fase(`preparo ${lavori.size} foto`); segmenta([...lavori.keys()].map(percorso).filter(Boolean)) }
  for (const { p, titolo, dati } of lavori.values()) {
    fase(`${titolo} · ${++fatti} di ${lavori.size}`)
    try {
      if (!percorso(p.id)) await scarica(zone, p.id)
      const file = percorsoFoto(p.id, zone)
      const f = await scatto(p.id, file, p.sha256)
      segmenta([file])
      leggiMaschere([f])
      const origine = { tipo: 'catalogo', titolo, crediti: [p.autore, p.fonte, p.data, p.licenza].filter(Boolean).join(' · '), url: p.url }
      for (const m of await singola(f, { size: [f.larghezza, f.altezza], orizzonte: f.proposte.cielo, ...dati }, origine, generico)) if (m.fiducia !== 'bassa' && leggibile(m)) invia({ muro: m })
    } catch (e) { console.error(p.id, e.message) }
    invia({ letta: p.id })
  }
}

async function leggiContributo({ contributo, cartella, riservate, impronte }) {
  const zone = catalogo(), path = resolve(cartella, 'serie.json'), manifest = JSON.parse(readFileSync(path, 'utf8'))
  if (contributo.edificio) manifest.edificio = contributo.edificio
  const foto = preparaFoto(manifest, path, zone, riservate)
  fase(`${contributo.luogo ?? contributo.codice} · cerco copie e raffiche`)
  const doppioni = notaDoppioni(await filtraInvio(foto, manifest, impronte)), viste = foto.filter(f => !f.esclusaStime)
  const origine = { tipo: 'contributo', contributo: contributo.id, codice: contributo.codice, titolo: contributo.luogo ?? contributo.codice }
  const nota = (messaggio, senzaPosto = false) => invia({ nota: [messaggio, doppioni].filter(Boolean).join(' '), senzaPosto })
  const verifiche = manifest.solo_verifica ? foto.filter(f => f.giaLetta === false).map(f => f.id) : undefined
  invia({ riservate: foto.filter(f => f.riservata).map(f => f.sha256), utili: Object.fromEntries(viste.map(f => [f.id, f.sha256])), verifiche })
  if (!viste.length) return nota('Tutte le foto sono riservate alla verifica.')
  const generico = await muriGenerici()
  fase(`${origine.titolo} · confronto ${viste.length} foto`)
  const carte = [], coperti = new Set()
  let dedicati = 0, senzaPosto = false
  if (viste.length > 1) {
    const { gruppi, fronti } = await leggiSerie(manifest, foto, cartella, testo => fase(`${origine.titolo} · ${testo}`))
    for (const r of fronti) {
      const f = viste.find(f => f.id === r.riferimento)
      coperti.add(f.allineamento.gruppo)
      if (!generico(r.sagoma, r.lato)) { dedicati++; continue }
      const carta = cartaSerie(f, r, gruppi.find(g => g.riferimento === r.riferimento), origine)
      if (carta) carte.push({ ...carta, fotoLavoro: [...new Set(r.aperture.flatMap(a => a.foto))] })
    }
  } else {
    segmenta([viste[0].file])
    leggiMaschere(viste)
    candidatiFoto(viste[0])
  }
  const luogo = zone.flatMap(z => copertura(z)).find(l => l.id === contributo.riferimento)
  const resto = [...Map.groupBy(viste, f => f.allineamento?.gruppo ?? 0)].filter(([g]) => !coperti.has(g)).map(([, list]) => list.toSorted((a, b) => priorita(b) - priorita(a))[0]).slice(0, FOTO_SINGOLE)
  for (const f of resto) {
    fase(`${origine.titolo} · leggo una foto singola`)
    const dati = ricerca(f, manifest.edificio) ?? (luogo && !luogo.puntoIndicativo && (luogo.sagome.length || luogo.punto) ? { size: [f.larghezza, f.altezza], orizzonte: f.proposte.cielo, sagome: luogo.sagome, centro: luogo.punto ?? sagome(luogo.sagome)[0].ring[0] } : null)
    if (!dati) { senzaPosto = true; continue }
    const muri = await singola(f, dati, origine, generico)
    dedicati += muri.dedicati ?? 0
    carte.push(...muri)
  }
  const proposte = daRivedere(carte)
  for (const muro of proposte) invia({ muro })
  if (!proposte.length && senzaPosto) nota('Le foto non dicono dove sono state scattate. Indica il palazzo sulla mappa.', true)
  else if (!proposte.length) nota(dedicati ? 'Il palazzo ha già un modello dedicato: le foto restano in archivio per migliorarlo.' : 'Nessun muro leggibile in queste foto.')
  else if (doppioni) nota()
}

if (process.send) process.once('message', async lavoro => {
  try {
    if (lavoro.tipo === 'catalogo') await leggiCatalogo(lavoro)
    else if (existsSync(resolve(lavoro.cartella, 'serie.json'))) await leggiContributo(lavoro)
    else throw Error('Foto del contributo non trovate')
    process.send({ fine: true }, () => process.exit(0))
  } catch (e) {
    console.error(e)
    process.send({ errore: e.message }, () => process.exit(1))
  }
})
