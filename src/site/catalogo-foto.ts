import { missingViews, refersToOneBuilding, sectorAt, type Atlas, type Place, type Sector, type Views } from './luogo.ts'

export type Outline = [string, string, number, number, number, number]
const kinds = ['frontale', 'scorcio', 'dettaglio', 'alto', 'incerta'] as const
export type CollectionCounts = Record<string, Views>

// A failed read leaves the static atlas intact. A successful empty read removes old counts.
export function collectionCounts(value: unknown): CollectionCounts | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  for (const views of Object.values(value)) {
    if (!views || typeof views !== 'object' || Array.isArray(views) || !Object.keys(views).length) return null
    for (const [key, count] of Object.entries(views)) {
      if (!kinds.some(k => k === key) || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1) return null
    }
  }
  return value as CollectionCounts
}

export async function fetchPhotoCounts(api: string, key: string) {
  try {
    const response = await fetch(api + '/rest/v1/rpc/catalogo_raccolta', {
      method: 'POST', headers: { apikey: key, 'content-type': 'application/json' },
      body: '{}', signal: AbortSignal.timeout(2500), redirect: 'error',
    })
    return response.ok ? collectionCounts(await response.json()) : null
  } catch { return null }
}

function addViews(item: Place | Sector, views: Views) {
  item.fotoApprovate = (item.fotoApprovate ?? 0) + Object.values(views).reduce((a, b) => a + b, 0)
  const totals: Views = item.visteApprovate ??= {}
  for (const kind of kinds) {
    const count = views[kind]
    if (count) totals[kind] = (totals[kind] ?? 0) + count
  }
  if (!('manca' in item)) {
    item.visteDaTerra = (item.visteDaTerra ?? 0) + (views.frontale ?? 0) + (views.scorcio ?? 0)
  } else if (item.manca && !item.puntoIndicativo && (views.frontale || views.scorcio)) {
    item.manca = missingViews(item.tipo, item.manca === 'scorcio' || !!views.frontale, item.manca === 'frontale' || !!views.scorcio)
  }
}

export function photoCatalogue(atlas: Atlas & { buildings: Outline[] }, counts: CollectionCounts | null) {
  const places = atlas.places.map(p => counts ? { ...p, fotoApprovate: 0 } : p)
  const sectors = atlas.sectors.map(s => counts ? { ...s, fotoApprovate: 0 } : s)
  const subjects = new Map(places.map(p => [p.id, p]))
  const areas = new Map(sectors.map(s => ['settore-' + s.key, s]))
  const shapes = new Map(atlas.buildings.map(b => [b[0], b]))
  const single = new Map<string, Place>()
  for (const p of places) if (refersToOneBuilding(p)) for (const code of p.edifici) single.set(code, p)
  const byBuilding = new Map<string, Place>()
  for (const id of shapes.keys()) {
    const place = single.get(id) ?? single.get(id.split(':')[0])
    if (place) byBuilding.set(id, place)
  }
  for (const [key, views] of Object.entries(counts ?? {})) {
    const area = areas.get(key)
    if (area) { addViews(area, views); continue }
    let place = subjects.get(key)
    let point = place?.punto
    if (key.startsWith('edificio-')) {
      const id = key.slice('edificio-'.length), shape = shapes.get(id)
      if (!shape) continue
      point = [(shape[2] + shape[4]) / 2, (shape[3] + shape[5]) / 2]
      place = byBuilding.get(id)
      if (!place) {
        // A shot of one building never documents the rest of its block.
        place = { id: key, nome: 'Edificio selezionato', tipo: 'isolato', edifici: [id], punto: point, manca: 'entrambe', nota: '' }
        byBuilding.set(id, place)
        places.push(place)
      }
    }
    if (!place) continue
    addViews(place, views)
    const sector = point && !place.puntoIndicativo && sectorAt(sectors, { x: point[0], z: point[1] })
    if (sector) addViews(sector, views)
  }
  return { places, sectors, byBuilding }
}
