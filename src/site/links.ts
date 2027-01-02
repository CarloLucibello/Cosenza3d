import type { Pose } from '../flight.ts'
import { city, contains } from '../areas.ts'

export type View = [number, number, number, number, number]
export type ReportKind = 'ricostruzione' | 'tecnico' | 'suggerimento' | 'foto'
export const reportLabels: Record<ReportKind, string> = {
  ricostruzione: 'Correzione della ricostruzione', tecnico: 'Problema tecnico',
  suggerimento: 'Suggerimento', foto: 'Riferimento fotografico',
}

export function webLink(value: string, limit: number) {
  try {
    const url = new URL(value)
    if (['https:', 'http:'].includes(url.protocol) && url.href.length <= limit) return url.href
  } catch {
    // The profile asks for a web address.
  }
  return null
}

export function poseView(pose: Pose): View {
  return [pose.x, pose.y, pose.z, pose.heading, pose.pitch]
}

export function readReference(query: URLSearchParams, key = 'riferimento') {
  const reference = query.get(key)
  return reference && /^[a-z0-9_-]{1,140}$/.test(reference) ? reference : null
}

function readNumbers(raw: string | null): View | null {
  const values = raw?.split(',') ?? []
  return values.length === 5 && values.every(value => value.trim() && Number.isFinite(Number(value))) ? values.map(Number) as View : null
}

export function readView(query: URLSearchParams): View | null {
  const view = readNumbers(query.get('view'))
  return view && contains(city, view[0], view[2], .01) && Math.abs(view[4]) <= 90 ? view : null
}

/** The camera of the 3D map, which from high up may be outside the city. */
export function readCamera(query: URLSearchParams): Pose | null {
  const view = readNumbers(query.get('mappa3d'))
  if (!view) return null
  const [x, y, z, heading, pitch] = view
  return { x, y, z, heading, pitch }
}

export function gameHref(view?: View | null, walking = false, settings?: URLSearchParams) {
  const params = new URLSearchParams()
  // The camera of the 3D map may be far from the place it looks at, which is the `view` of the page of the photos.
  const map = settings?.get('mappa3d')
  if (map) params.set('mappa3d', map)
  else if (view) params.set('view', view.join(','))
  if (walking) params.set('piedi', '1')
  if ((map || view) && settings) {
    for (const key of ['ora', 'giorno', 'inclina', 'etichette', 'metri', 'check', 'scala', 'dinamica']) {
      const value = settings.get(key)
      if (value !== null) params.set(key, value)
    }
  }
  return href('gioca.html', params)
}

function href(page: string, query: URLSearchParams) {
  return './' + page + (query.size ? '?' + query.toString() : '')
}

export function photoHref({ reference, view, shot }: { reference?: string | null, view?: View | null, shot?: string | null } = {}) {
  const params = new URLSearchParams()
  if (reference) params.set('riferimento', reference)
  if (view) params.set('view', view.join(','))
  if (shot) params.set('scatto', shot)
  return href('fotografa.html', params)
}

export function verificationHref(building: string) {
  return href('fotografa.html', new URLSearchParams({ verifica: building }))
}

// Keep the game out of the sign-in provider's redirect URL.
const photoLogin = 'cosenza3d-accesso-foto'

export function rememberPhotos() {
  try { sessionStorage.setItem(photoLogin, location.search + location.hash) } catch {}
}

export function afterPhotoLogin() {
  let suffix = ''
  try { suffix = sessionStorage.getItem(photoLogin) ?? '' } catch {}
  return photoHref() + (/^[?#]/.test(suffix) ? suffix : '')
}

export function legacyAtlasHref(search: string) {
  const query = new URLSearchParams(search)
  const sector = query.get('settore')
  const sectorReference = sector && /^[a-z]\d{1,2}$/.test(sector) ? 'settore-' + sector : null
  const reference = readReference(query) ?? readReference(query, 'luogo') ?? sectorReference
  return photoHref({ reference, view: readView(query), shot: readReference(query, 'scatto') })
}

// Photos used to be sent from segnala.html: old addresses keep only the place and the view.
export function legacyPhotoHref(search: string) {
  const query = new URLSearchParams(search)
  if (query.get('tipo') !== 'foto' && !query.has('rilievo')) return null
  return photoHref({ reference: readReference(query), view: readView(query) })
}
