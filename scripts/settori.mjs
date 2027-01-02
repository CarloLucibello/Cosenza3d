import { contains, east, north, rende, south } from '../src/areas.ts'
import origin from '../dati/coordinate.json' with { type: 'json' }

// One grid for each part of the city: a new part gets letters of its own, so that the old sectors never move.
export const griglie = [
  { area: south, columns: 'abcdefgh', rows: 7 },
  { area: north, columns: 'ijklmn', rows: 4 },
  { area: east, columns: 'op', rows: 4 },
  { area: rende, columns: 'qrstuv', rows: 6 },
].map(({ area, columns, rows }) => ({
  area, columns, rows, width: area.width / columns.length, depth: area.depth / rows,
  west: area.x - area.width / 2, north: area.z - area.depth / 2,
}))

export function settore(point) {
  const grid = point && griglie.find(({ area }) => contains(area, ...point))
  if (!grid) return null
  const i = Math.min(grid.columns.length - 1, Math.floor((point[0] - grid.west) / grid.width))
  const j = Math.min(grid.rows - 1, Math.floor((point[1] - grid.north) / grid.depth))
  return grid.columns[i] + (j + 1)
}

export function griglia(places) {
  const cells = new Map()
  for (const { columns, rows, west, north, width, depth } of griglie) {
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns.length; i++) {
        const key = columns[i] + (j + 1)
        const x = west + (i + 0.5) * width, z = north + (j + 0.5) * depth
        cells.set(key, { key, x, z, width, depth, places: [], ground: new Set() })
      }
    }
  }
  for (const l of places) {
    const cell = cells.get(settore(l.punto))
    if (!cell) continue
    cell.places.push(l)
    if (l.puntoIndicativo) continue
    for (const p of l.shots)
      if (!p.storica && (p.kind === 'frontale' || p.kind === 'scorcio')) cell.ground.add(p.id)
  }
  return [...cells.values()]
}

function imagery(x, z) {
  const base = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/'
  const { east, north, epsg } = origin, e = east + x, n = north - z
  const box = [e - 230, n - 237, e + 230, n + 237].map(v => v.toFixed(2)).join('%2C')
  return {
    immagine: base + 'export?bbox=' + box + `&bboxSR=${epsg}&imageSR=${epsg}&size=1380%2C1422&format=jpg&f=image&transparent=false`,
    url: base + 'identify?geometry=' + e.toFixed(2) + '%2C' + n.toFixed(2) + `&geometryType=esriGeometryPoint&sr=${epsg}&layers=all&tolerance=1&mapExtent=` + box + '&imageDisplay=1380%2C1422%2C96&returnGeometry=false&f=json',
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
