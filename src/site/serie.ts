import { single, type PreparedPhoto } from './foto.ts'
import type { Coordinates } from './gps.ts'
import { photoDraftStore } from './bozza-foto.ts'

export const modes = { libera: 'Libera', palazzo: 'Palazzo', strada: 'Strada', rilievo: 'Rilievo', galleria: 'Galleria' }
export type Mode = keyof typeof modes
export type Shot = { id: string; fingerprint: string; accuracy?: number; pitch?: number; warning?: string }
export type Series = {
  id: string
  mode: Mode
  checkOnly?: true
  building?: string
  shots: Shot[]
  measures?: string
}
export type Collection = {
  id: string
  owner: string | null
  started: number | null
  consent?: '2026-12-30-serie' | '2026-12-30-verifica'
  groups: Series[]
  credit: string
  wifi: boolean
  // The place the person came for, from the address: it wins when a building belongs to several places.
  hint?: string
}

export function newConsent(draft: Collection) {
  return draft.groups.every(group => group.checkOnly) ? '2026-12-30-verifica' : '2026-12-30-serie'
}

// Drafts frozen before consent was versioned keep their original terms.
export const consentFor = (draft: Collection) => draft.started ? draft.consent ?? '2026-12-28-serie' : newConsent(draft)

export const drafts = photoDraftStore<Collection>()
export const maxShots = 60
export const maxBytes = 600_000_000
export const steps = ['Parti dall’angolo sinistro', 'Spostati di fronte', 'Vai all’angolo destro', 'Avvicinati al piano terra']
const role = (index: number, checkOnly?: true) => checkOnly || (index + 1) % 8 === 0 ? 'verifica' : 'rilievo'
export const bytes = (photo: PreparedPhoto) => photo.original.size + (single(photo) ? 0 : photo.review.size)
export const distance = (a: Coordinates, b: Coordinates) =>
  111_195 * Math.hypot(a.latitude - b.latitude, (a.longitude - b.longitude) * Math.cos((a.latitude + b.latitude) * Math.PI / 360))

export function groupGallery(shots: Shot[], photos: Map<string, PreparedPhoto>) {
  const groups: Series[] = []
  const photo = (shot: Shot) => photos.get(shot.id)!
  const time = (p: PreparedPhoto) => p.localTime ? Date.parse(p.localTime + 'Z') : Infinity
  let previous: PreparedPhoto | undefined
  let lastGps: Coordinates | null = null
  let volume = 0
  for (const shot of [...shots].sort((a, b) => time(photo(a)) - time(photo(b)))) {
    const current = photo(shot)
    const group = groups.at(-1)
    if (!group || !previous || group.shots.length >= maxShots || volume + bytes(current) > maxBytes
      || current.date !== previous.date || Boolean(current.localTime) !== Boolean(previous.localTime)
      || time(current) - time(previous) > 180_000
      || (lastGps && current.gps && distance(lastGps, current.gps) > 45)) {
      groups.push({ id: crypto.randomUUID(), mode: 'galleria', shots: [] })
      volume = 0
      lastGps = null
    }
    groups.at(-1)!.shots.push(shot)
    volume += bytes(current)
    previous = current
    if (current.gps) lastGps = current.gps
  }
  return groups
}

// A new photo can split a series in two: both keep the building, only the first keeps the id.
export function regroup(previous: Series[], shot: Shot, photos: Map<string, PreparedPhoto>) {
  const taken = new Set<string>()
  return groupGallery([...previous.flatMap(g => g.shots), shot], photos).map(series => {
    const old = previous.find(o => o.shots.some(s => series.shots.some(t => t.id === s.id)))
    if (!old) return series
    const id = taken.has(old.id) ? series.id : old.id
    taken.add(id)
    return { ...series, id, building: old.building, measures: old.measures }
  })
}

export function shotMetadata(series: Series, photos: Map<string, PreparedPhoto>) {
  return series.shots.map(({ id, accuracy, pitch }, index) => {
    const p = photos.get(id)
    if (!p) throw new Error('Foto mancante nella bozza. Aggiungila di nuovo.')
    return {
      id, ruolo: role(index, series.checkOnly), larghezza: p.width, altezza: p.height,
      scattata_il: p.date || undefined, istante: p.instant, direzione: p.direction ?? undefined,
      nord: p.direction === null ? undefined : p.north || undefined, inclinazione: pitch,
      latitudine: p.gps?.latitude, longitudine: p.gps?.longitude, gps_precisione: p.gps ? accuracy : undefined,
      gps_origine: p.gps ? series.mode === 'galleria' ? 'foto' : 'attuale' : undefined,
    }
  })
}

export function cameraAngles(alpha: number | null, beta: number | null, gamma: number | null, absolute: boolean, compass?: number) {
  if (beta === null || gamma === null) return { pitch: undefined, direction: null }
  const rad = Math.PI / 180, b = beta * rad, g = gamma * rad
  const pitch = Math.round(Math.asin(-Math.cos(b) * Math.cos(g)) / rad * 10) / 10
  // Project the rear camera axis onto the horizontal plane. Relative yaw has no north reference.
  const heading = compass ?? (absolute && alpha !== null ? -alpha : null)
  const angle = heading === null || Math.abs(pitch) > 85 ? null
    : heading + Math.atan2(-Math.sin(g), Math.sin(b) * Math.cos(g)) / rad
  return { pitch, direction: angle === null ? null : Math.round((angle + 720) * 10) % 3600 / 10 }
}

export function streetStep(wallDistance?: number) {
  return wallDistance === undefined ? 2.5 : Math.min(3, Math.max(2, wallDistance * .34))
}

export type Fix = Coordinates & { accuracy: number; speed: number | null; timestamp: number }
export function nextShot(mode: Mode, last: Fix | null, fix: Fix | undefined, elapsed: number, step: number) {
  if (mode !== 'strada' && mode !== 'palazzo') return 'manual'
  if (fix && fix.speed !== null && fix.speed > 2) return 'fast'
  if (!last || !fix || last.accuracy > 8 || fix.accuracy > 8) return 'manual'
  if (elapsed < 1500 || fix.timestamp <= last.timestamp) return 'wait'
  const metres = distance(last, fix)
  if (metres / ((fix.timestamp - last.timestamp) / 1000) > 2) return 'fast'
  if (mode === 'palazzo') {
    if (fix.speed === null) return 'manual'
    if (fix.speed > .4) return 'wait'
  } else if (fix.speed !== null && fix.speed < .35) return 'wait'
  return metres >= step ? 'capture' : 'wait'
}
