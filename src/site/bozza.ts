import { publicSite } from './indirizzo.ts'
import { gameHref, readView } from './links.ts'

export function readLegacyReport(): string | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem('cosenza3d-bozza') ?? 'null')
    if (typeof saved?.description !== 'string' || !saved.description.trim()) return null
    const place = typeof saved.place === 'string' ? saved.place.trim() : ''
    const source = typeof saved.source === 'string' ? saved.source.trim() : ''
    const query = new URLSearchParams(typeof saved.query === 'string' ? saved.query : '')
    const view = readView(query)
    return [place, saved.description.trim(), source, view && new URL(gameHref(view, query.has('piedi')), publicSite).href]
      .filter(Boolean).join('\n\n')
  } catch {
    return null
  }
}
