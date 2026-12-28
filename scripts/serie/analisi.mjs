import { resolve, dirname } from 'node:path'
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

const distanzaSegmento = (p, a, b) => {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const dot = (p.x - a[0]) * dx + (p.z - a[1]) * dz
  const t = Math.max(0, Math.min(1, dot / (dx * dx + dz * dz || 1)))
  return Math.hypot(p.x - a[0] - t * dx, p.z - a[1] - t * dz)
}

function scartoAngolare(a, b) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
}

function latiInVista(building, posizione, azimut, cono, muroDi, raggio) {
  if (!muroDi) return []
  return building.ring.map((_, index) => muroDi(building, index)).filter(wall => {
    const midpoint = {
      x: (wall.da[0] + wall.a[0]) / 2,
      z: (wall.da[1] + wall.a[1]) / 2,
    }
    const bearing = Math.atan2(midpoint.x - posizione.x, -(midpoint.z - posizione.z))
    return distanzaSegmento(posizione, wall.da, wall.a) <= raggio
      && scartoAngolare(bearing, azimut) <= cono * rad
  }).map(wall => ({
    da: wall.da,
    a: wall.a,
    quotaBassaM: wall.basso,
    quotaGrondaM: wall.alto,
    larghezzaM: +Math.hypot(wall.a[0] - wall.da[0], wall.a[1] - wall.da[1]).toFixed(2),
  }))
}

export function candidatiEdificio(posizione, direzione, edifici, options = {}) {
  if (!posizione || !direzione) return []
  const { raggio = 60, cono = 65, muroDi = null } = options
  const azimut = direzione.gradi * rad
  return edifici.flatMap(building => {
    let best = Infinity
    let midpoint = null
    for (let i = 0; i < building.ring.length; i++) {
      const a = building.ring[i]
      const b = building.ring[(i + 1) % building.ring.length]
      const distance = distanzaSegmento(posizione, a, b)
      if (distance < best) {
        best = distance
        midpoint = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      }
    }
    if (best > raggio) return []
    const bearing = Math.atan2(midpoint[0] - posizione.x, -(midpoint[1] - posizione.z))
    const delta = scartoAngolare(bearing, azimut)
    if (delta > cono * rad) return []
    return [{
      id: building.id,
      distanzaM: +best.toFixed(1),
      scartoDirezioneGradi: +(delta / rad).toFixed(1),
      lati: latiInVista(building, posizione, azimut, cono, muroDi, raggio),
      punteggio: +(Math.exp(-best / 35) * Math.cos(delta)).toFixed(3),
    }]
  }).sort((a, b) => b.punteggio - a.punteggio).slice(0, 5)
}

export function candidatiDaEdificio(id, edifici, raggio = 45, muroDi = null) {
  const subject = edifici.find(building => building.id === id || building.id.split(':')[0] === id)
  if (!subject) return []
  const centro = building => [
    building.ring.reduce((sum, p) => sum + p[0], 0) / building.ring.length,
    building.ring.reduce((sum, p) => sum + p[1], 0) / building.ring.length,
  ]
  const origin = centro(subject)
  return edifici.map(building => {
    const point = centro(building)
    const distance = Math.hypot(point[0] - origin[0], point[1] - origin[1])
    return { building, distance }
  }).filter(({ distance }) => distance <= raggio)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 8)
    .map(({ building, distance }) => ({
      id: building.id,
      distanzaCentroM: +distance.toFixed(1),
      fiducia: 'bassa',
      lati: muroDi ? building.ring.map((_, index) => muroDi(building, index)).map(wall => ({
        da: wall.da,
        a: wall.a,
        quotaBassaM: wall.basso,
        quotaGrondaM: wall.alto,
        larghezzaM: +Math.hypot(wall.a[0] - wall.da[0], wall.a[1] - wall.da[1]).toFixed(2),
      })) : [],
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
