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
    // The form prompts for a web address.
  }
  return null
}

export function poseView(pose: Pose): View {
  return [pose.x, pose.y, pose.z, pose.heading, pose.pitch]
}

export function readView(query: URLSearchParams): View | null {
  const raw = query.get('view')
  if (!raw) return null
  const values = raw.split(',')
  if (values.length !== 5 || values.some(value => !value.trim() || !Number.isFinite(Number(value)))) return null
  const view = values.map(Number) as View
  return contains(city, view[0], view[2], .01) && Math.abs(view[4]) <= 90 ? view : null
}

function viewParams(view?: View | null, walking = false) {
  const params = new URLSearchParams()
  if (view) params.set('view', view.join(','))
  if (walking) params.set('piedi', '1')
  return params
}

function href(page: string, query: URLSearchParams) {
  return './' + page + (query.size ? '?' + query.toString() : '')
}

export function gameHref(view?: View | null, walking = false) {
  return href('gioca.html', viewParams(view, walking))
}

export function reportHref({ name, reference, view, walking, kind = 'ricostruzione' }: {
  name?: string, reference?: string, view?: View | null, walking?: boolean, kind?: ReportKind
}) {
  const params = viewParams(view, walking)
  params.set('tipo', kind)
  if (name) params.set('luogo', name)
  if (reference) params.set('riferimento', reference)
  return href('segnala.html', params)
}

export function publicViewHref(view: View, walking = false) {
  return 'https://carlolucibello.github.io/cosenza3d-play/?' + viewParams(view, walking).toString()
}
