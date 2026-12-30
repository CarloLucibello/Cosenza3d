import type { View } from './links.ts'
import type { IdEdificio } from '../edifici.ts'

export type Missing = 'entrambe' | 'frontale' | 'scorcio' | null
export type PhotoCoverage = 'ignota' | 'nessuna' | 'parziale' | 'base' | 'indicativa'
export type PhotoSource = {
  fonte: string; url: string; autore: string | null; licenza: string | null; data: string | null
  tipoData: string; storica: boolean; kind: 'frontale' | 'scorcio' | 'alto' | 'dettaglio'
}
export type Views = Partial<Record<PhotoSource['kind'] | 'incerta', number>>
export type Place = {
  id: string; nome: string; tipo: 'isolato' | 'luogo'; punto: [number, number] | null
  edificio?: IdEdificio; complesso?: IdEdificio; sagome: string[]
  manca: Missing; nota: string; puntoIndicativo?: boolean; fotoApprovate?: number
  gioco?: View | null; fonti?: PhotoSource[]; visteApprovate?: Views
}
export type Sector = {
  key: string; nome: string; x: number; z: number; width: number; depth: number
  visteDaTerra?: number; fotoApprovate?: number; visteApprovate?: Views
}
export type Atlas = { places: Place[]; sectors: Sector[] }
type Point = { x: number; z: number }

const nearby = 40
// A selector names one part (`id:2`) or the whole source footprint (`id`).
export const covers = (code: string, building: string) => code.includes(':') ? code === building : building.split(':')[0] === code

export function refersToOneBuilding({ edificio, puntoIndicativo }: Place) {
  return !puntoIndicativo && !!edificio
}

export function missingViews(type: Place['tipo'], front: boolean, corner: boolean): Missing {
  if (type === 'luogo') return front || corner ? null : 'entrambe'
  return front && corner ? null : front ? 'scorcio' : corner ? 'frontale' : 'entrambe'
}

export function photoCoverage(place?: Place): PhotoCoverage {
  if (!place) return 'ignota'
  if (place.puntoIndicativo) return 'indicativa'
  if (place.manca === 'entrambe') return 'nessuna'
  return place.manca ? 'parziale' : 'base'
}

export function approvedPhotos(count: number, views?: Views) {
  const total = count === 1 ? '1 foto approvata dalla raccolta' : count + ' foto approvate dalla raccolta'
  if (!views) return total
  return [total, views.frontale && views.frontale + (views.frontale === 1 ? ' frontale' : ' frontali'),
    views.scorcio && views.scorcio + (views.scorcio === 1 ? ' scorcio' : ' scorci'),
    views.dettaglio && views.dettaglio + (views.dettaglio === 1 ? ' dettaglio' : ' dettagli'),
    views.alto && views.alto + ' dall’alto', views.incerta && views.incerta + ' da classificare'].filter(Boolean).join(' · ')
}

export function placeFor(places: Place[], building: string | undefined, hint?: string) {
  const found = building ? places.filter(place => !place.id.startsWith('edificio-') && place.sagome.some(code => covers(code, building))) : []
  return found.find(place => place.id === hint)
    ?? found.sort((a, b) => a.sagome.length - b.sagome.length || a.id.localeCompare(b.id))[0]
}

export function sectorAt(sectors: Sector[], { x, z }: Point) {
  return sectors.find(s => x >= s.x - s.width / 2 && x < s.x + s.width / 2 && z >= s.z - s.depth / 2 && z < s.z + s.depth / 2)
}

export const sectorName = (sector: Sector) => sector.nome.replace(/^[A-Z]\d+ · /, '')

// The address place may have no outline: trust it for photos taken at its point.
function atAddress(places: Place[], hint: string | undefined, point?: Point | null) {
  const place = places.find(p => p.id === hint)
  return place && !place.sagome.length && place.punto && point
    && Math.hypot(point.x - place.punto[0], point.z - place.punto[1]) <= nearby ? place : undefined
}

export function whereIs({ places, sectors }: Atlas, { building, point, hint }: { building?: string; point?: Point | null; hint?: string }) {
  const place = placeFor(places, building, hint) ?? atAddress(places, hint, point)
  const sector = !place && point ? sectorAt(sectors, point) : undefined
  return {
    riferimento: place?.id ?? (sector && 'settore-' + sector.key),
    luogo: (place?.nome ?? (sector && sectorName(sector)) ?? 'Cosenza').slice(0, 160),
  }
}

export function missingText({ tipo, manca, puntoIndicativo }: Pick<Place, 'tipo' | 'manca' | 'puntoIndicativo'>) {
  if (puntoIndicativo) return 'Posizione indicativa. Serve una foto che confermi dove si trova il soggetto.'
  if (!manca) return tipo === 'isolato' ? 'Ha già una frontale e uno scorcio.' : 'Ha già foto da terra.'
  if (manca === 'entrambe') return tipo === 'isolato' ? 'Servono una frontale e uno scorcio.' : 'Serve una foto frontale o di scorcio.'
  return manca === 'frontale' ? 'Manca una vista frontale.' : 'Manca uno scorcio.'
}
