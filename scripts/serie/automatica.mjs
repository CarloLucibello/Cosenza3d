import { citta, latoInquadrato, sagome } from '../facciate/citta.mjs'
import { applica, inversa, omografiaDaPosa, ottica, parete, risoluzione } from '../facciate/geometria.mjs'
import { divario } from '../facciate/posa.mjs'
import { spigoli, visibili } from '../facciate/spigoli.mjs'
import { ricerca, stimaCamera } from './camera.mjs'
import { leggiFronti, nomeFoto, versoRiferimento } from './fronti.mjs'
import { misuraFile } from './prospetti.mjs'

export function priorita({ proposte: { oggetti, cielo }, larghezza: w, altezza: h }) {
  const vani = oggetti.filter(o => ['finestra', 'porta', 'vetrina', 'arco'].includes(o.classe) && o.punteggio >= .4)
  if (vani.length < 4 || !cielo?.y?.length) return 0
  const profilo = cielo.y.filter(y => y > .015 * h).length / cielo.y.length
  const superficie = vani.reduce((sum, { riquadro: [a, b, c, d] }) => {
    const r2 = ((a + c) / w - 1) ** 2 + ((b + d) / h - 1) ** 2
    return sum + Math.min(.025, (c - a) * (d - b) / (w * h)) * Math.exp(-3 * r2)
  }, 0)
  return superficie * (.2 + profilo)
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

function controlla(base, dati, posa, lato) {
  const { size, centro, raggio } = dati, { sagoma, muro } = lato
  const [camera] = posa.candidate, [x, , z, azimut] = camera.pose
  const { punto, lunghezza } = parete(muro), H = omografiaDaPosa(camera, size, muro)
  const { edifici, ground } = citta()
  const { davanti } = visibili(spigoli(edifici, ground, [x, z]), camera.pose)
  const visibile = s => {
    const [u, , v] = punto([s, muro.basso])
    const i = Math.floor(Math.atan2(u - x, z - v) * davanti.length / (2 * Math.PI))
    return davanti[(i + davanti.length) % davanti.length] === sagoma
  }
  const pixel = ottica(camera, size).pixel
  const poligono = [[0, muro.alto], [lunghezza, muro.alto], [lunghezza, muro.basso], [0, muro.basso]].map(p => pixel(punto(p)))
  const motivi = []
  if (posa.livello !== 'sicura') motivi.push('Posa ' + posa.livello)
  else if (posa.candidate.slice(1).some(c => camera.punteggio - c.punteggio <= 7 && divario(camera, c, muro, size) > 1.2))
    motivi.push('Pose concorrenti con scale diverse sul muro')
  if (base.posizione && Math.hypot(x - centro[0], z - centro[1]) > raggio) motivi.push('Posa lontana dal GPS')
  if (base.direzione && Math.cos((azimut - base.direzione.gradi) * Math.PI / 180) < Math.cos(Math.PI / 4))
    motivi.push('Direzione incompatibile con la bussola')
  if (sagome([sagoma]).find(b => b.id === sagoma)?.source !== 'LiDAR') motivi.push('Quote senza LiDAR')
  if (!poligono.every(p => p && p.every((v, i) => v >= 0 && v < size[i]))) motivi.push('Muro tagliato dalla foto')
  if (Array.from({ length: 10 }, (_, i) => visibile((i + .5) * lunghezza / 10)).includes(false))
    motivi.push('Un altro edificio nasconde parte del muro')
  if (!(Math.max(...risoluzione(H, [lunghezza / 2, (muro.basso + muro.alto) / 2])) <= .06))
    motivi.push('Dettaglio insufficiente per misurare le aperture')
  return { motivi, H, poligono }
}

function prova(scatti, coppie, base, dati, posa) {
  const { livello, margine, prove } = posa
  const tentativo = { riferimento: base.id, livello, margine, prove }
  const [camera] = posa.candidate
  const lato = camera && latoInquadrato(dati.sagome, camera, dati.size)
  if (!lato) return { ...tentativo, motivi: ['Nessun lato riconosciuto'] }
  const { muro, sagoma } = lato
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
  motivi.push(...dubbi)
  return { ...esito, riscontri, ...misure, ...(!motivi.length && { prospetto }), foto, fronte, lettura }
}

export async function automatizza(partecipanti, coppie, manifest, cerca = stimaCamera) {
  const gruppi = [], fronti = [], isolato = { id: 'serie-' + manifest.id.toLowerCase(), foto: [], fronti: [] }
  for (const [indice, scatti] of Map.groupBy(partecipanti, f => f.allineamento.gruppo)) {
    const gruppo = scatti[0].id
    const legami = coppie.slice(indice, indice + scatti.length - 1)
    if (!legami.some(affidabile)) {
      gruppi.push({ gruppo, insufficiente: true, motivi: ['Manca una seconda vista con un allineamento affidabile'] })
      continue
    }
    const basi = scatti.map((f, i) => ({ f, peso: affidabile(legami[i - 1]) || affidabile(legami[i]) ? priorita(f) : 0 }))
      .filter(b => b.peso > 0 && (manifest.edificio || b.f.candidati.length))
      .sort((a, b) => b.peso - a.peso).slice(0, 2)
    const tentativi = []
    let scelta
    for (const { f } of basi) {
      const dati = ricerca(f, manifest.edificio)
      if (!dati) continue
      const posa = await cerca(f, dati)
      const r = prova(scatti, legami, f, dati, posa)
      tentativi.push({ foto: f.id, livello: r.livello, motivi: r.motivi })
      if (!scelta || r.prospetto || (r.centriConcordi ?? -1) > (scelta.centriConcordi ?? -1)) scelta = r
      if (r.prospetto) break
    }
    if (!scelta) {
      gruppi.push({ gruppo, insufficiente: true, motivi: ['Mancano posizione o edificio, oppure aperture leggibili'] })
      continue
    }
    const { foto, fronte, lettura, ...dati } = scelta
    gruppi.push({ gruppo, tentativi, ...dati, camera: foto?.camera, insufficiente: !dati.prospetto && !dati.centriConcordi })
    if (lettura) {
      isolato.foto.push(foto)
      isolato.fronti.push(fronte)
      const p = dati.prospetto
      const esito = p ? ['Piani sopra il piano terra ' + p.floors, p.bayWidths && 'campate ' + p.bayWidths.length,
        'centri confermati ' + dati.centriConcordi].filter(Boolean).join(' · ') : dati.motivi.join(' · ')
      fronti.push({ ...lettura, motivo: esito })
    }
  }
  return { gruppi, fronti, isolato }
}
