import { citta, latoInquadrato, sagome } from '../facciate/citta.mjs'
import { applica, inversa, omografiaDaPosa, ottica, parete, risoluzione } from '../facciate/geometria.mjs'
import { divario } from '#city3d/foto/posa-spigoli'
import { edificiDavanti, spigoli } from '#city3d/foto/spigoli'
import { ricerca, stimaCamera } from './camera.mjs'
import { esclusioni, otticaAffidabile } from './correzione.mjs'
import { leggiFronti, nomeFoto, versoRiferimento } from './fronti.mjs'
import { multivista } from './multivista.mjs'
import { misuraFile } from './prospetti.mjs'
import { confermaBasso, misuraBasso, muroBasso, visteIntere } from './bassi.mjs'
import { attraversa, distinta } from './viste.mjs'

const minimoOrdinario = 4

function punteggio({ proposte: { oggetti, cielo }, larghezza: w, altezza: h }) {
  const vani = oggetti.filter(o => ['finestra', 'porta', 'vetrina', 'arco'].includes(o.classe) && o.punteggio >= .4)
  const leggibili = vani.length >= minimoOrdinario ? vani : [
    ...vani, ...oggetti.filter(o => o.classe === 'serranda' && o.punteggio >= .4),
  ]
  if (leggibili.length < 2 || !cielo?.y?.length) return { peso: 0, vani: vani.length }
  const profilo = cielo.y.filter(y => y > .015 * h).length / cielo.y.length
  const superficie = leggibili.reduce((sum, { riquadro: [a, b, c, d] }) => {
    const r2 = ((a + c) / w - 1) ** 2 + ((b + d) / h - 1) ** 2
    return sum + Math.min(.025, (c - a) * (d - b) / (w * h)) * Math.exp(-3 * r2)
  }, 0)
  return { peso: superficie * (.2 + profilo), vani: vani.length }
}

// A single shot keeps the same ranking as before. Only a pair can use the lower threshold.
export function priorita(foto) {
  const { peso, vani } = punteggio(foto)
  return vani >= minimoOrdinario ? peso : 0
}

const affidabile = c => c?.accettata && c.erroreMedianoPx <= 2 && c.spostamentoRelativo >= .01 &&
  new Set(c.punti.map(p => p.join(','))).size >= 8

// Each link must be supported by image features spread over this wall, even in the middle of a chain.
export function visteSulMuro(base, scatti, coppie, muro, H) {
  const { lunghezza } = parete(muro), I = inversa(H)
  const centro = scatti.indexOf(base), incluse = new Set([base]), riscontri = []
  for (const passo of [-1, 1]) {
    for (let i = centro; scatti[i + passo]; i += passo) {
      const j = Math.min(i, i + passo), f = scatti[j], c = coppie[j]
      if (!affidabile(c)) break
      const T = versoRiferimento(base, f)
      if (!T) break
      const celle = new Set(), punti = new Set()
      for (const p of c.punti) {
        const q = applica(T, p).map(n => n / base.allineamento.scala)
        const [s, y] = applica(I, q)
        if (!(s >= 0 && s < lunghezza && y >= muro.basso && y < muro.alto)) continue
        punti.add(p.join(','))
        celle.add(Math.floor(3 * s / lunghezza) + 3 * Math.floor(3 * (y - muro.basso) / (muro.alto - muro.basso)))
      }
      const accettata = punti.size >= 8 && celle.size >= 4
      riscontri.push({ da: f.id, a: scatti[j + 1].id, punti: punti.size, celle: celle.size, accettata })
      if (!accettata) break
      incluse.add(scatti[i + passo])
    }
  }
  return { viste: scatti.filter(f => incluse.has(f)), riscontri }
}

export function controlla(base, dati, posa, lato, parziale = false) {
  const { size, centro, raggio } = dati, { sagoma, muro } = lato
  const [camera] = posa.candidate, [x, , z, azimut] = camera.pose
  const { punto, lunghezza } = parete(muro), H = omografiaDaPosa(camera, size, muro)
  const { edifici, ground } = citta()
  const davanti = edificiDavanti(spigoli(edifici, ground, [x, z]), camera.pose)
  const { ring, source } = sagome([sagoma]).find(b => b.id === sagoma)
  const visibile = s => {
    const [u, , v] = punto([s, muro.basso])
    const i = Math.floor(Math.atan2(u - x, z - v) * davanti.length / (2 * Math.PI))
    const [px, , pz] = punto([s, 0], .001)
    return davanti[(i + davanti.length) % davanti.length] === sagoma && !attraversa([x, z], [px, pz], ring)
  }
  const pixel = ottica(camera, size).pixel
  const poligono = [[0, muro.alto], [lunghezza, muro.alto], [lunghezza, muro.basso], [0, muro.basso]].map(p => pixel(punto(p)))
  const motivi = []
  if (posa.spigoli?.stato === 'discordante') motivi.push('Spostamento sistematico sugli spigoli laterali esclusi dalla posa')
  if (posa.livello !== 'sicura') motivi.push('Posa ' + posa.livello)
  else if (posa.candidate.slice(1).some(c => camera.punteggio - c.punteggio <= 7 && divario(camera, c, muro, size) > 1.2))
    motivi.push('Pose concorrenti con scale diverse sul muro')
  if (base.posizione && Math.hypot(x - centro[0], z - centro[1]) > raggio) motivi.push('Posa lontana dal GPS')
  if (base.direzione && Math.cos((azimut - base.direzione.gradi) * Math.PI / 180) < Math.cos(Math.PI / 4))
    motivi.push('Direzione incompatibile con la bussola')
  if (source !== 'LiDAR') motivi.push('Quote senza LiDAR')
  if (parziale) return { motivi, H, poligono, visibile }
  if (!poligono.every(p => p && p.every((v, i) => v >= 0 && v < size[i]))) motivi.push('Muro tagliato dalla foto')
  if (Array.from({ length: 10 }, (_, i) => visibile((i + .5) * lunghezza / 10)).includes(false))
    motivi.push('Un altro edificio nasconde parte del muro')
  if (!(Math.max(...risoluzione(H, [lunghezza / 2, (muro.basso + muro.alto) / 2])) <= .06))
    motivi.push('Dettaglio insufficiente per misurare le aperture')
  return { motivi, H, poligono }
}

function prova(scatti, coppie, base, dati, posa, vani) {
  const { livello, margine, prove } = posa
  const tentativo = { riferimento: base.id, livello, margine, prove, spigoli: posa.spigoli }
  const [camera] = posa.candidate
  // A shot of a series may frame only the neighbours of its building: they are read all the same.
  const lato = camera && [dati.sagome, base.candidati.map(b => b.id)].reduce((trovato, ids) => trovato ?? latoInquadrato(ids, camera, dati.size), null)
  if (!lato) return { ...tentativo, motivi: ['Nessun lato riconosciuto'] }
  const { muro, sagoma } = lato
  if (vani < minimoOrdinario && !muroBasso(muro)) return { ...tentativo, motivi: ['Aperture leggibili insufficienti'] }
  if (!(muro.alto - muro.basso > 1)) return { ...tentativo, motivi: ['Quote del muro non valide'] }
  const { motivi, H, poligono } = controlla(base, dati, posa, lato)
  const esito = { ...tentativo, sagoma, lato: lato.lato, motivi }
  if (poligono.some(p => !p)) return esito
  const { viste, riscontri } = visteSulMuro(base, scatti, coppie, muro, H)
  if (viste.length < 2) motivi.push('Nessuna seconda vista allineata sul muro')
  const id = 'auto-' + (base.allineamento.gruppo + 1)
  const foto = { id: nomeFoto(base), size: dati.size, sha256: base.sha256,
    camera: { pose: camera.pose, fov: camera.fov, roll: camera.roll } }
  const fronte = { id, nome: sagoma + ' · lato ' + lato.lato, foto: foto.id, sagoma, lato: lato.lato,
    tolleranzaPx: Math.max(3, Math.round(Math.max(...dati.size) / 200)) }
  const controlli = {
    edificio: { stato: 'incerto', larghezzaSagomaM: parete(muro).lunghezza, motivo: 'Posa ' + livello },
    scala: { stato: 'incerto', motivo: 'Manca un controllo indipendente sulla gronda' },
  }
  const piano = [{ base, muro, fronte, esito: { metodo: 'posa automatica', foto, poligono, controlli } }]
  const [lettura] = leggiFronti(piano, viste)
  const { prospetto, motivi: dubbi, ...misure } = misuraFile(lettura, base.id)
  const ordinario = vani >= minimoOrdinario ? prospetto : undefined
  if (!motivi.length && !ordinario && muroBasso(muro)) {
    const intere = visteIntere(base, viste, poligono)
    if (!intere.includes(base) || intere.length < 2) motivi.push('Servono due viste intere del fronte basso')
    else {
      const letturaBassa = intere.length === viste.length ? lettura : leggiFronti(piano, intere)[0]
      const basso = misuraBasso(letturaBassa, base.id, intere)
      if (basso) return { ...esito, riscontri, centriConcordi: basso.centri,
        motivi: ['Controllare base, gronda e fasce di aperture del fronte basso'],
        propostaBassa: basso.proposta, foto, fronte, lettura: letturaBassa }
      motivi.push('Servono due aperture concordi sul piano terra, di cui una con soglia presso la base')
    }
  }
  motivi.push(...dubbi)
  return { ...esito, riscontri, ...misure, ...(!motivi.length && ordinario && { prospetto: ordinario }), foto, fronte, lettura }
}

const valore = r => r.prospetto ? 3 : r.propostaBassa?.pianiAlti ? 2 : r.propostaBassa ? 1 : 0

const consultaCache = (f, dati) => stimaCamera(f, dati, { soloCache: true })

async function calibra(scelta, scatti, legami, pose, manifest, consulta) {
  const { riferimento, sagoma, lato, lettura, foto } = scelta, { muro } = lettura
  const base = scatti.find(f => f.id === riferimento), H = omografiaDaPosa(foto.camera, foto.size, muro)
  const { viste } = visteSulMuro(base, scatti, legami, muro, H)
  const esclusa = esclusioni(scatti), { coordinate } = parete(muro)
  const centro = muro.da.map((v, i) => (v + muro.a[i]) / 2)
  const pianta = ({ camera: { pose: [x, , z] } }) => [x, z]
  const disponibili = []
  let coppia = []
  for (const f of [base, ...viste.filter(f => f !== base)]) {
    if (esclusa(f) || f.esclusaStime || f.sha256 && disponibili.some(v => v.sha256 === f.sha256)) continue
    const dati = ricerca(f, manifest.edificio)
    if (!dati) continue
    const posa = pose.has(f.id) ? pose.get(f.id) : await consulta(f, dati)
    const camera = posa?.candidate?.[0]
    if (!camera || posa.livello !== 'sicura' || camera.specchiata) continue
    const scatto = { ...f, size: dati.size, camera, livello: posa.livello }
    if (!otticaAffidabile(scatto) || coordinate(camera.pose).out <= 1) continue
    const { motivi, visibile } = controlla(f, dati, posa, { sagoma, muro }, true)
    if (motivi.length) continue
    scatto.visibile = visibile
    if (!coppia.length) {
      const altra = disponibili.find(v => distinta(pianta(v), pianta(scatto), centro))
      if (altra) coppia = [altra, scatto]
    }
    disponibili.push(scatto)
    if (coppia.length && disponibili.length >= 5) break
  }
  if (!coppia.length) return scelta
  const selezione = new Set(coppia)
  for (const v of disponibili) if (selezione.size < 5) selezione.add(v)
  const utilizzate = disponibili.filter(v => selezione.has(v))
  const { lettura: nuova, ...rapporto } = multivista(muro, utilizzate, sagoma, true)
  const correzione = { ...rapporto, foto: utilizzate.map(f => f.id) }
  if (!rapporto.prospetto) return { ...scelta, prospetto: undefined, correzione }
  const { prospetto, centriConcordi, perPiano } = rapporto
  return { ...scelta, motivi: [], centriConcordi, perPiano, prospetto, correzione, lettura: { ...lettura, ...nuova } }
}

export async function automatizza(partecipanti, coppie, manifest, cerca = stimaCamera, consulta = cerca === stimaCamera ? consultaCache : () => null) {
  const gruppi = [], fronti = [], isolato = { id: 'serie-' + manifest.id.toLowerCase(), foto: [], fronti: [] }
  for (const [indice, scatti] of Map.groupBy(partecipanti, f => f.allineamento.gruppo)) {
    const gruppo = scatti[0].id
    const legami = coppie.slice(indice, indice + scatti.length - 1)
    if (!legami.some(affidabile)) {
      gruppi.push({ gruppo, insufficiente: true, motivi: ['Manca una seconda vista con un allineamento affidabile'] })
      continue
    }
    const basi = scatti.map((f, i) => ({ f, ...(affidabile(legami[i - 1]) || affidabile(legami[i]) ? punteggio(f) : { peso: 0 }) }))
      .filter(b => b.peso > 0 && (manifest.edificio || b.f.candidati.length))
      .sort((a, b) => Number(b.vani >= minimoOrdinario) - Number(a.vani >= minimoOrdinario) || b.peso - a.peso).slice(0, 2)
    const tentativi = [], pose = new Map()
    let scelta
    for (const { f, vani } of basi) {
      const dati = ricerca(f, manifest.edificio)
      if (!dati) continue
      const posa = await cerca(f, dati)
      pose.set(f.id, posa)
      const r = prova(scatti, legami, f, dati, posa, vani)
      tentativi.push({ foto: f.id, livello: r.livello, motivi: r.motivi })
      if (scelta?.propostaBassa && r.propostaBassa) {
        const completa = confermaBasso(scelta, r, scatti)
        if (completa) { scelta = completa; break }
      }
      if (!scelta || valore(r) > valore(scelta) ||
          (valore(r) === valore(scelta) && (r.centriConcordi ?? -1) > (scelta.centriConcordi ?? -1))) scelta = r
      if (r.prospetto) break
    }
    if (!scelta) {
      gruppi.push({ gruppo, insufficiente: true, motivi: ['Mancano posizione o edificio, oppure aperture leggibili'] })
      continue
    }
    if (scelta.lettura && !scelta.letturaBassa && !scelta.propostaBassa && scelta.livello === 'sicura')
      scelta = await calibra(scelta, scatti, legami, pose, manifest, consulta)
    const { foto, fronte, lettura, ...dati } = scelta
    gruppi.push({ gruppo, tentativi, ...dati, camera: foto?.camera, insufficiente: !dati.prospetto && !dati.centriConcordi })
    if (lettura) {
      isolato.foto.push(foto)
      isolato.fronti.push(fronte)
      fronti.push(lettura)
    }
  }
  return { gruppi, fronti, isolato }
}
