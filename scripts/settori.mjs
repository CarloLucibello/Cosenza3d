import { city, contains } from '../src/areas.ts'

const columns = 'abcdefgh'
const rows = 7
const west = city.x - city.width / 2
const north = city.z - city.depth / 2
const width = city.width / columns.length
const depth = city.depth / rows

export function settore(point) {
  if (!point || !contains(city, ...point)) return null
  const i = Math.min(columns.length - 1, Math.floor((point[0] - west) / width))
  const j = Math.min(rows - 1, Math.floor((point[1] - north) / depth))
  return columns[i] + (j + 1)
}

export function griglia(places) {
  const cells = new Map()
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns.length; i++) {
      const key = columns[i] + (j + 1)
      const x = west + (i + 0.5) * width, z = north + (j + 0.5) * depth
      cells.set(key, { key, x, z, width, depth, places: [], ground: new Set() })
    }
  }
  for (const l of places) {
    const cell = cells.get(settore(l.punto))
    if (!cell) continue
    cell.places.push(l)
    for (const p of l.shots)
      if (!p.storica && (p.kind === 'frontale' || p.kind === 'scorcio')) cell.ground.add(p.id)
  }
  return [...cells.values()]
}

function imagery(x, z) {
  const base = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/'
  const e = 608550 + x, n = 4349660 - z
  const box = [e - 230, n - 237, e + 230, n + 237].map(v => v.toFixed(2)).join('%2C')
  return {
    immagine: base + 'export?bbox=' + box + '&bboxSR=32633&imageSR=32633&size=1380%2C1422&format=jpg&f=image&transparent=false',
    url: base + 'identify?geometry=' + e.toFixed(2) + '%2C' + n.toFixed(2) + '&geometryType=esriGeometryPoint&sr=32633&layers=all&tolerance=1&mapExtent=' + box + '&imageDisplay=1380%2C1422%2C96&returnGeometry=false&f=json',
  }
}

export function atlante({ verifica, settori }) {
  const luoghi = {}, foto = []
  const cells = griglia([])
  if (Object.keys(settori).length !== cells.length) throw new Error('Numero errato di settori')
  for (const { key, x, z } of cells) {
    const t = settori[key]
    if (!t || !(t.risoluzione > 0 && t.accuratezza > 0) || !t.nome || !t.nota) throw new Error('Verifica il settore ' + key)
    const punto = [Math.round(x), Math.round(z)]
    luoghi[key] = {
      nome: key.toUpperCase() + ' · ' + t.nome, tipo: 'luogo', sagome: [], punto,
      gioco: [punto[0], 550, punto[1], 0, -90],
      sopralluogo: 'Verificare da terra i fronti, gli accessi e i dislivelli nascosti dai tetti o dalla vegetazione.',
    }
    foto.push({
      id: 'settore-' + key, viste: { [key]: 'alto' }, ...imagery(x, z),
      data: t.data, tipoData: 'scatto', autore: t.autore, fonte: 'Esri World Imagery', licenza: null,
      direzione: 'Verticale, nord in alto. Metadati del centro del riquadro.',
      nota: t.nota + ' Risoluzione ' + t.risoluzione + ' m, accuratezza dichiarata ' + t.accuratezza + ' m.',
      sha256: t.sha256,
    })
  }
  return { id: 'atlante', zona: 'Cosenza dall’alto', scheda: 'quartieri', verifica, luoghi, foto }
}
