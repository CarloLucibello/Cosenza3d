import type { Flight } from './flight.ts'
import { inApp } from './app.ts'
import { publicSite } from './site/indirizzo.ts'
import { gameHref, photoHref, poseView, readView } from './site/links.ts'
import { clockTime } from './sun.ts'

// iOS can reclaim the game's WebView while the browser is using the camera.
const savedGame = 'cosenza3d-ritorno-foto'

function appStart() {
  try {
    const saved = new URLSearchParams(localStorage.getItem(savedGame) ?? '')
    if (readView(saved)) return saved
  } catch {}
  return new URLSearchParams(location.search)
}

export const gameQuery = import.meta.env.MODE === 'ios' ? appStart() : new URLSearchParams(location.search)

export function forgetAppStart() {
  try { localStorage.removeItem(savedGame) } catch {}
}

export function currentGame(flight: Flight, hour: number, labels: boolean) {
  const settings = new URLSearchParams(gameQuery)
  settings.set('ora', clockTime(hour))
  if (labels) settings.delete('etichette')
  else settings.set('etichette', '0')
  if (flight.walker) settings.set('metri', String(flight.walker.distance))
  else settings.delete('metri')
  return new URL(gameHref(poseView(flight.pose), !!flight.walker, settings), location.href)
}

export function openPhotos(game: URL) {
  if (inApp) {
    // The map reads the point from the fragment, which stays out of the HTTP request.
    const site = new URL(photoHref(), publicSite)
    const point = new URLSearchParams({ view: game.searchParams.get('view')! })
    if (import.meta.env.MODE === 'ios') {
      try { localStorage.setItem(savedGame, game.search) } catch {}
      point.set('ios', '1')
    }
    site.hash = point.toString()
    window.open(site.href, '_blank', 'noopener')
  } else {
    // Back must also work if the browser has discarded the game.
    history.replaceState(history.state, '', game)
    location.assign(photoHref() + game.search)
  }
}
