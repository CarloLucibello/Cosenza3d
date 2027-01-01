import { missingViews, refersToOneBuilding, sectorAt, type Atlas, type Place, type Sector, type Views } from './luogo.ts'

export type Outline = [string, string, number, number, number, number]
const kinds = ['frontale', 'scorcio', 'dettaglio', 'alto', 'incerta'] as const
type Counts = Record<string, Views>
/** `soggetti` counts a photo for every subject it shows, `principali` only for its main one. */
export type CollectionCounts = { soggetti: Counts; principali: Counts }

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const isCounts = (value: unknown): value is Counts => isRecord(value) && Object.values(value).every(views =>
  isRecord(views) && Object.keys(views).length > 0 && Object.entries(views).every(([key, count]) =>
    kinds.some(k => k === key) && typeof count === 'number' && Number.isSafeInteger(count) && count >= 1))

// A failed read leaves the static atlas intact. A successful empty read removes old counts.
export function collectionCounts(value: unknown): CollectionCounts | null {
  if (!isRecord(value)) return null
  const { soggetti, principali } = value
  return isCounts(soggetti) && isCounts(principali) ? { soggetti, principali } : null
}

export async function fetchPhotoCounts(api: string, key: string) {
  try {
    const response = await fetch(api + '/rest/v1/rpc/viste_raccolta', {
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
  for (const p of places) if (refersToOneBuilding(p)) for (const code of p.sagome) single.set(code, p)
  const byBuilding = new Map<string, Place>()
  for (const id of shapes.keys()) {
    const place = single.get(id) ?? single.get(id.split(':')[0])
    if (place) byBuilding.set(id, place)
  }
  function locate(key: string) {
    if (!key.startsWith('edificio-')) {
      const place = subjects.get(key)
      return place && { place, point: place.punto }
    }
    const id = key.slice('edificio-'.length), shape = shapes.get(id)
    if (!shape) return
    const point: [number, number] = [(shape[2] + shape[4]) / 2, (shape[3] + shape[5]) / 2]
    let place = byBuilding.get(id)
    if (!place) {
      // A shot of one building never documents the rest of its block.
      place = { id: key, nome: 'Edificio selezionato', tipo: 'isolato', sagome: [id], punto: point, manca: 'entrambe', nota: '' }
      byBuilding.set(id, place)
      places.push(place)
    }
    return { place, point }
  }
  // One photo often shows several parts of the same building: the part seen most stands for all, so that no photo counts twice.
  const parts = new Map<Place, Views>()
  for (const [key, views] of Object.entries(counts?.soggetti ?? {})) {
    const place = locate(key)?.place
    if (!place) continue
    if (!key.startsWith('edificio-')) { addViews(place, views); continue }
    const most = parts.get(place) ?? {}
    for (const kind of kinds) if ((views[kind] ?? 0) > (most[kind] ?? 0)) most[kind] = views[kind]
    parts.set(place, most)
  }
  for (const [place, views] of parts) addViews(place, views)
  // A photo of several buildings counts once in its sector.
  for (const [key, views] of Object.entries(counts?.principali ?? {})) {
    const { place, point } = locate(key) ?? {}
    const sector = areas.get(key) ?? (point && !place?.puntoIndicativo ? sectorAt(sectors, { x: point[0], z: point[1] }) : undefined)
    if (sector) addViews(sector, views)
  }
  return { places, sectors, byBuilding }
}
