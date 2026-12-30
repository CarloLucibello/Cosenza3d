import { resolve, dirname } from 'node:path'
import { parete } from '../facciate/geometria.mjs'
import { mediana } from '../facciate/scheda.mjs'

const rad = Math.PI / 180

export function verificaManifesto(manifest) {
  const errori = []
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  if (!manifest || typeof manifest !== 'object' || !uuid.test(manifest.id ?? '')) {
    errori.push('id deve essere un UUID')
  }
  if (!['libera', 'strada', 'palazzo', 'galleria', 'rilievo'].includes(manifest?.modo)) {
    errori.push('modo non valido')
  }
  if (manifest?.edificio !== undefined && typeof manifest.edificio !== 'string') {
    errori.push('edificio deve essere una stringa')
  }
  if (manifest?.misure != null && typeof manifest.misure !== 'string') errori.push('misure deve essere un testo')
  if (!Array.isArray(manifest?.foto) || !manifest.foto.length || manifest.foto.length > 60) {
    throw new Error('foto deve contenere da 1 a 60 elementi')
  }

  const ids = new Set()
  for (const [i, foto] of (manifest?.foto ?? []).entries()) {
    const nome = `foto[${i}]`
    if (!foto || typeof foto.id !== 'string' || !foto.id.trim() || ids.has(foto.id)) {
      errori.push(`${nome}.id mancante o ripetuto`)
      continue
    }
    ids.add(foto.id)
    if (!['rilievo', 'verifica'].includes(foto.ruolo)) errori.push(`${nome}.ruolo non valido`)
    if (![foto.larghezza, foto.altezza].every(x => Number.isInteger(x) && x > 0)) {
      errori.push(`${nome}: dimensioni non valide`)
    }
    if (typeof foto.file !== 'string' || !foto.file) errori.push(`${nome}.file mancante`)
    for (const [key, min, max] of [
      ['latitudine', -90, 90], ['longitudine', -180, 180], ['gps_precisione', 0, Infinity],
      ['direzione', 0, 360], ['inclinazione', -90, 90],
    ]) {
      if (foto[key] != null && (!Number.isFinite(foto[key]) || foto[key] < min || foto[key] > max)) {
        errori.push(`${nome}.${key} fuori intervallo`)
      }
    }
    if (foto.nord != null && !['T', 'M'].includes(foto.nord)) {
      errori.push(`${nome}.nord deve essere T, M o null`)
    }
    if ((foto.latitudine == null) !== (foto.longitudine == null)) {
      errori.push(`${nome}: latitudine e longitudine vanno indicate insieme`)
    }
    if (foto.scattata_il != null && !/^\d{4}-\d{2}-\d{2}$/.test(foto.scattata_il)) {
      errori.push(`${nome}.scattata_il deve essere YYYY-MM-DD`)
    }
    if (foto.istante != null && !Number.isFinite(Date.parse(foto.istante))) {
      errori.push(`${nome}.istante non è ISO valido`)
    }
  }
  if (errori.length) throw new Error(errori.join('; '))
  return manifest
}

export function selezionaRuoli(foto) {
  return foto.map((item, index) => {
    const verifica = item.ruolo === 'verifica' || (index + 1) % 8 === 0
    return { ...item, ruoloSerie: verifica ? 'verifica' : 'rilievo', esclusaStime: verifica }
  })
}

export function stimaDirezione(foto) {
  if (!Number.isFinite(foto.direzione)) return null
  return {
    gradi: (foto.direzione % 360 + 360) % 360,
    fonte: 'bussola',
    fiducia: 'metadata',
  }
}

function descriviLato(building, lato, muroDi) {
  const { da, a, basso, alto } = muroDi(building, lato)
  if (!(alto - basso > 1)) return
  return {
    lato, da, a, quotaBassaM: basso, quotaGrondaM: alto,
    larghezzaM: +Math.hypot(a[0] - da[0], a[1] - da[1]).toFixed(2),
  }
}

function esterno({ ring, party }, lato) {
  const [x, z] = ring[lato], [u, v] = ring[(lato + 1) % ring.length]
  return !party?.includes(lato) && (u - x) ** 2 + (v - z) ** 2 > 1
}

function inVista(da, a, camera, azimut, raggio, cono, precisioneM) {
  const { asse, lunghezza, coordinate } = parete({ da, a })
  const { s, out } = coordinate(camera)
  if (out <= 0 || out > raggio) return
  // Clip the wall to the search radius before measuring the angle to its nearest visible point.
  const limite = Math.sqrt(raggio ** 2 - out ** 2)
  const sx = Math.max(-s, -limite), dx = Math.min(lunghezza - s, limite)
  if (sx > dx) return
  if (azimut === null) {
    const distanza = Math.hypot(out, Math.max(0, sx, -dx))
    return { distanza, scarto: null, punteggio: Math.exp(-distanza / 35) / 2 }
  }
  const angolo = azimut - Math.atan2(asse[2], asse[0])
  const mira = Math.atan2(Math.sin(angolo), Math.cos(angolo))
  const vicino = Math.max(Math.atan2(sx, out), Math.min(mira, Math.atan2(dx, out)))
  const scarto = Math.abs(mira - vicino)
  if (scarto > cono) return
  const distanza = out / Math.cos(vicino)
  const laterale = distanza * Math.sin(scarto)
  const inAsse = precisioneM > 0 ? Math.exp(-.5 * (laterale / precisioneM) ** 2) : Number(scarto === 0)
  const punteggio = (inAsse + Math.exp(-distanza / 35) * Math.cos(scarto)) / 2
  return { distanza, scarto, punteggio }
}

export function candidatiEdificio(posizione, direzione, edifici, options = {}) {
  if (!posizione) return []
  const { raggio = 60, cono = 65, muroDi = null, limite = 5 } = options
  const { x, z } = posizione, camera = [x, 0, z], azimut = direzione ? direzione.gradi * rad : null
  const prima = (a, b) => b.punteggio - a.punteggio
  const candidati = []
  for (const building of edifici) {
    const { ring } = building
    let verso
    const lati = []
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length]
      if (Math.max(p[0], q[0]) < x - raggio || Math.min(p[0], q[0]) > x + raggio ||
          Math.max(p[1], q[1]) < z - raggio || Math.min(p[1], q[1]) > z + raggio || !esterno(building, i)) continue
      verso ??= ring.reduce((sum, a, k) => {
        const b = ring[(k + 1) % ring.length]
        return sum + a[0] * b[1] - a[1] * b[0]
      }, 0)
      const vista = inVista(verso < 0 ? p : q, verso < 0 ? q : p, camera, azimut, raggio, cono * rad, options.precisioneM)
      if (!vista) continue
      const muro = muroDi && descriviLato(building, i, muroDi)
      if (!muroDi || muro) lati.push({ muro, ...vista })
    }
    if (lati.length) {
      const { distanza, scarto, punteggio } = lati.sort(prima)[0]
      candidati.push({ building, distanza, scarto, punteggio, lati })
    }
  }
  return candidati.sort(prima).slice(0, limite).map(({ building, distanza, scarto, punteggio, lati }) => ({
    id: building.id,
    distanzaM: +distanza.toFixed(1),
    scartoDirezioneGradi: scarto === null ? null : +(scarto / rad).toFixed(1),
    punteggio: +punteggio.toFixed(3),
    lati: muroDi ? lati.map(v => v.muro) : [],
  }))
}

export function candidatiDaEdificio(id, edifici, raggio = 45, muroDi = null) {
  const parti = edifici.filter(b => b.id === id || b.id.startsWith(id + ':'))
  if (!parti.length) return []
  const centro = ({ ring }) => [
    ring.reduce((sum, p) => sum + p[0], 0) / ring.length,
    ring.reduce((sum, p) => sum + p[1], 0) / ring.length,
  ]
  const candidati = parti.map(building => ({ building, distance: 0 }))
  if (parti.length < 8) {
    const centri = parti.map(centro)
    const vicini = edifici.filter(b => !parti.includes(b)).map(building => {
      const [x, z] = centro(building)
      const distance = Math.min(...centri.map(([u, v]) => Math.hypot(x - u, z - v)))
      return { building, distance }
    }).filter(({ distance }) => distance <= raggio)
      .sort((a, b) => a.distance - b.distance)
    candidati.push(...vicini.slice(0, 8 - parti.length))
  }
  return candidati.map(({ building, distance }) => ({
    id: building.id,
    distanzaCentroM: +distance.toFixed(1),
    fiducia: 'bassa',
    lati: muroDi ? building.ring.map((_, i) => esterno(building, i) && descriviLato(building, i, muroDi)).filter(Boolean) : [],
  }))
}

const area = ([x0, y0, x1, y1]) => Math.max(0, x1 - x0) * Math.max(0, y1 - y0)

export function proiettaRiquadro(box, H, scale) {
  if (!H) return null
  const corners = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]]
  const points = corners.map(([x, y]) => {
    const u = x * scale
    const v = y * scale
    const den = H[6] * u + H[7] * v + H[8]
    return den > 1e-8
      ? [(H[0] * u + H[1] * v + H[2]) / den, (H[3] * u + H[4] * v + H[5]) / den]
      : null
  })
  if (points.some(point => !point)) return null
  return [
    Math.min(...points.map(point => point[0])),
    Math.min(...points.map(point => point[1])),
    Math.max(...points.map(point => point[0])),
    Math.max(...points.map(point => point[1])),
  ].map(value => +value.toFixed(1))
}

function iou(a, b) {
  const intersection = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]))
    * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))
  const union = area(a) + area(b) - intersection
  return union ? intersection / union : 0
}

export function fondiMaschere(perFoto, soglia = .25) {
  const items = perFoto.flatMap(({ id, letture = [] }) => letture
    .filter(item => item.boxComune)
    .map(item => ({ foto: id, ...item })))
  const groups = []
  for (const item of items) {
    let best, overlap = 0
    for (const group of groups) {
      if (group.classe !== item.classe || group.viste.some(view => view.foto === item.foto)) continue
      const score = iou(group.boxComune, item.boxComune)
      if (score > overlap) {
        best = group
        overlap = score
      }
    }
    if (best && overlap >= soglia) {
      const group = best
      group.viste.push(item)
      group.confidenza = +((group.confidenza * (group.viste.length - 1) + item.confidenza)
        / group.viste.length).toFixed(2)
    } else {
      groups.push({
        classe: item.classe,
        boxComune: item.boxComune,
        confidenza: item.confidenza,
        viste: [item],
        dubbi: [],
      })
    }
  }
  for (const group of groups) {
    const colors = group.viste.map(view => view.colore).filter(color => color?.rgbMediano)
    group.colore = colors.length ? {
      rgbMediano: [0, 1, 2].map(channel => Math.round(
        mediana(colors.map(color => color.rgbMediano[channel])),
      )),
      viste: colors.length,
      descrizione: 'colore dell’oggetto mascherato, non attribuito all’intonaco',
    } : null
    if (group.viste.length === 1) group.dubbi.push('osservata in una sola vista')
  }
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i]
      const b = groups[j]
      if (a.classe === b.classe || iou(a.boxComune, b.boxComune) < soglia) continue
      a.dubbi.push(`possibile disaccordo con ${b.classe}`)
      b.dubbi.push(`possibile disaccordo con ${a.classe}`)
    }
  }
  return groups
}

export function righeFinestre(gruppi) {
  const windows = gruppi.filter(group => group.classe === 'finestra' && group.boxComune)
  const centers = windows.map(group => (group.boxComune[1] + group.boxComune[3]) / 2)
    .sort((a, b) => a - b)
  const rows = []
  for (const y of centers) {
    const last = rows.at(-1)
    if (last && Math.abs(last.y - y) <= 18) {
      last.y = (last.y * last.n + y) / (last.n + 1)
      last.n++
    } else {
      rows.push({ y, n: 1 })
    }
  }
  return rows.filter(row => row.n >= 2).map(row => ({
    centroPx: +row.y.toFixed(1),
    finestre: row.n,
    fiducia: 'indicativa',
  }))
}

export function pathFoto(manifestPath, file) {
  return resolve(dirname(manifestPath), file)
}
