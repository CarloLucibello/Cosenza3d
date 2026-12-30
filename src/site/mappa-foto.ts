import { cityPosition } from '../geo.ts'
import type { Coordinates } from './gps.ts'
import { photoCoverage, refersToOneBuilding, type PhotoCoverage, type Place, type Sector } from './luogo.ts'
import { photoCatalogue, type Outline } from './catalogo-foto.ts'
import { collectionEnabled, readPhotoCounts } from './raccolta.ts'

type Point = { x: number; z: number }
type Bounds = { left: number; top: number; right: number; bottom: number }
type Line = { path: string; width: number }
export type Street = { nome: string; path: string; bounds: [number, number, number, number] }
type MapData = {
  buildings: Outline[]
  labels: [string, number, number][]
  roads: Line[]
  rivers: Line[]
  places: Place[]
  sectors: Sector[]
  richieste: Street[]
  scatti?: Record<string, [number, number]>
}
const lines = (data: Line[]) => data.map(({ path, width }) => ({ path: new Path2D(path), width }))
const position = (p: Coordinates) => cityPosition(p.latitude, p.longitude)
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const extent = (shapes: Bounds[]): Bounds => ({
  left: Math.min(...shapes.map(b => b.left)), top: Math.min(...shapes.map(b => b.top)),
  right: Math.max(...shapes.map(b => b.right)), bottom: Math.max(...shapes.map(b => b.bottom)),
})

export async function photoMap(canvas: HTMLCanvasElement, onSelect: (id: string) => void, onInspect: (places: Place[]) => void) {
  const [data, counts] = await Promise.all([
    fetch('./data/mappa-foto.json').then(response => {
      if (!response.ok) throw new Error('Mappa non disponibile.')
      return response.json() as Promise<MapData>
    }),
    readPhotoCounts(),
  ])
  const { byBuilding: buildingPlaces, ...atlas } = photoCatalogue(data, counts)
  const buildings = data.buildings.map(([id, path, left, top, right, bottom]) =>
    ({ id, path: new Path2D(path), left, top, right, bottom }))
  const byId = new Map(buildings.map(b => [b.id, b]))
  const places = new Map(atlas.places.map(place => [place.id, place]))
  const shots = new Map(Object.entries(data.scatti ?? {}))
  const parts = new Map<string, typeof buildings>()
  for (const b of buildings) {
    const root = b.id.split(':')[0]
    if (!parts.has(root)) parts.set(root, [])
    parts.get(root)!.push(b)
  }
  const outlines = new Map(atlas.places.map(place => [place.id, place.sagome.flatMap(code =>
    code.includes(':') ? byId.get(code) ?? [] : parts.get(code) ?? [])]))
  const markers = new Map<string, { point: [number, number]; places: Place[] }>()
  for (const place of atlas.places) {
    const shapes = outlines.get(place.id)!
    if (!shapes.length || (!refersToOneBuilding(place) && !place.id.startsWith('edificio-'))) {
      let point = place.punto
      if (!point && shapes.length) {
        const { left, top, right, bottom } = extent(shapes)
        point = [(left + right) / 2, (top + bottom) / 2]
      }
      if (!point) continue
      const key = point.join(',')
      const marker = markers.get(key)
      if (marker) marker.places.push(place)
      else markers.set(key, { point, places: [place] })
    }
  }
  const styles = getComputedStyle(canvas)
  const color = (key: string) => styles.getPropertyValue('--foto-' + key).trim()
  const strokes: Record<PhotoCoverage, string> = {
    ignota: '#9bada8', base: '#2d7068', parziale: '#9d7414', nessuna: '#a8432d', indicativa: '#626660',
  }
  const groups = (Object.keys(strokes) as PhotoCoverage[]).map(level => ({
    level, fill: color(level), stroke: strokes[level], shapes: buildings.filter(b => photoCoverage(buildingPlaces.get(b.id)) === level),
  }))
  const fills = new Map(groups.map(({ level, fill }) => [level, fill]))
  const roadColor = color('via')
  const roads = lines(data.roads), rivers = lines(data.rivers)
  const streets = data.richieste.map(street => ({ ...street, path: new Path2D(street.path) }))
  const context = canvas.getContext('2d')!
  const test = document.createElement('canvas').getContext('2d')!
  const scaleLabel = document.getElementById('photo-scale')!
  const center = { x: -726, z: -1732 }
  let scale = 2, width = 0, height = 0
  let selected: string | undefined
  let here: Point | null = null
  let progress: number | undefined
  let shown: { place?: Place; sector?: Sector; point?: Point } = {}
  const markerRadius = (count: number) => (scale < .5 ? 4 : 7) + (count > 1 ? 2 : 0)

  function paint() {
    const ratio = canvas.width / width
    if (!ratio || !height) return
    const left = center.x - width / (2 * scale), top = center.z - height / (2 * scale)
    const right = left + width / scale, bottom = top + height / scale
    const visible = (b: Bounds) =>
      !(b.right < left || b.left > right || b.top > bottom || b.bottom < top)
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, width, height)
    context.save()
    context.scale(scale, scale)
    context.translate(-left, -top)
    context.lineJoin = context.lineCap = 'round'
    for (const lines of [rivers, roads]) {
      context.strokeStyle = lines === rivers ? '#8ec4d3' : '#fffdf8'
      for (const line of lines) {
        context.lineWidth = line.width
        context.stroke(line.path)
      }
    }
    context.strokeStyle = roadColor
    context.lineWidth = Math.max(6, 4 / scale)
    context.setLineDash([12 / scale, 6 / scale])
    for (const { path } of streets) context.stroke(path)
    context.setLineDash([])
    context.lineWidth = .85 / scale
    for (const { level, fill, stroke, shapes } of groups) {
      context.fillStyle = fill
      context.strokeStyle = stroke
      for (const b of shapes) {
        if (!visible(b)) continue
        context.fill(b.path, 'evenodd')
        if (scale >= 1 || level !== 'ignota') context.stroke(b.path)
      }
    }
    const place = shown.place
    for (const b of place ? outlines.get(place.id)! : []) {
      context.lineWidth = 3 / scale
      context.strokeStyle = '#8a4b0f'
      context.stroke(b.path)
    }
    const sector = shown.sector
    if (sector) {
      context.setLineDash([9 / scale, 6 / scale])
      context.lineWidth = 3 / scale
      context.strokeStyle = '#8a4b0f'
      context.strokeRect(sector.x - sector.width / 2, sector.z - sector.depth / 2, sector.width, sector.depth)
      context.setLineDash([])
    }
    const target = selected && byId.get(selected)
    if (target) {
      context.lineWidth = 2.8 / scale
      context.strokeStyle = '#135b51'
      context.stroke(target.path)
      if (progress !== undefined) {
        const x = (target.left + target.right) / 2, z = (target.top + target.bottom) / 2
        for (let i = 0; i < 4; i++) {
          context.beginPath()
          context.arc(x, z, 15 / scale, (i - 1) * Math.PI / 2 + .09, i * Math.PI / 2 - .09)
          context.strokeStyle = i < progress ? '#ffcb39' : '#fff'
          context.lineWidth = 4 / scale
          context.stroke()
        }
      }
    }
    context.restore()
    const screen = ([x, z]: [number, number]) => [(x - left) * scale, (z - top) * scale]
    const pins = [...markers.values()].map(({ point, places }) => {
      const [px, py] = screen(point)
      return { px, py, radius: markerRadius(places.length), places }
    }).filter(({ px, py, radius }) => px >= -radius && px <= width + radius && py >= -radius && py <= height + radius)
    context.textAlign = 'center'
    context.font = '750 13px Manrope, sans-serif'
    context.lineWidth = 4
    context.strokeStyle = '#fffdf8'
    context.fillStyle = '#294e49'
    const labels: number[][] = []
    for (const [name, x, z] of data.labels) {
      const px = (x - left) * scale, at = (z - top) * scale
      if (px < 0 || px > width || at < 5 || at > height) continue
      const w = context.measureText(name).width / 2 + 5
      const pin = pins.find(p => Math.abs(p.px - px) < w + p.radius && at - 12 < p.py + p.radius && at > p.py - p.radius)
      const py = pin ? pin.py - pin.radius - 3 : at
      if (py < 12 || px < w || px > width - w || labels.some(([a, b, d]) => Math.abs(py - b) < 24 && Math.abs(px - a) < w + d)) continue
      if (target && Math.abs(px - ((target.left + target.right) / 2 - left) * scale) < w + 20
        && Math.abs(py - ((target.top + target.bottom) / 2 - top) * scale) < 30) continue
      context.strokeText(name, px, py)
      context.fillText(name, px, py)
      labels.push([px, py, w])
    }
    for (const { px, py, radius, places } of pins) {
      const count = places.length
      const level = photoCoverage(places[0])
      context.beginPath()
      context.arc(px, py, radius, 0, 2 * Math.PI)
      context.fillStyle = count > 1 ? '#fff' : fills.get(level)!
      context.strokeStyle = count > 1 ? '#40545c' : strokes[level]
      context.lineWidth = 1.6
      context.setLineDash(count === 1 && level === 'indicativa' ? [2, 2] : [])
      context.fill()
      context.stroke()
      context.setLineDash([])
      if (count > 1) {
        context.fillStyle = '#172731'
        context.font = '750 10px Manrope, sans-serif'
        context.fillText(String(count), px, py + 3.4)
      }
      if (place && places.includes(place)) {
        context.beginPath()
        context.arc(px, py, radius + 5, 0, 2 * Math.PI)
        context.strokeStyle = '#8a4b0f'
        context.lineWidth = 2
        context.stroke()
      }
    }
    context.strokeStyle = '#fff'
    context.lineWidth = 2
    for (const [point, color] of [[here, '#177aba'], [shown.point, '#135b51']] as const) {
      if (!point) continue
      context.beginPath()
      context.arc((point.x - left) * scale, (point.z - top) * scale, 7, 0, 2 * Math.PI)
      context.fillStyle = color
      context.fill()
      context.stroke()
    }
    const metres = [5, 10, 20, 50, 100, 200, 500].filter(n => n * scale <= 95).at(-1) ?? 5
    scaleLabel.style.width = metres * scale + 'px'
    scaleLabel.textContent = metres + ' m'
  }

  function move(x: number, z: number, zoom = scale) {
    center.x = clamp(x, -3120, 1400)
    center.z = clamp(z, -6700, 500)
    scale = clamp(zoom, .12, 10)
    paint()
  }
  function showPoint(x: number, z: number) {
    shown = { point: { x, z } }
    move(x, z, Math.max(scale, 3))
  }
  const world = (px: number, py: number) => ({ x: center.x + (px - width / 2) / scale, z: center.z + (py - height / 2) / scale })
  // Zoom so that `at`, a point of the map, stays under the canvas pixel (px, py).
  function zoomAround(px: number, py: number, zoom: number, at = world(px, py)) {
    const next = clamp(zoom, .12, 10)
    move(at.x - (px - width / 2) / next, at.z - (py - height / 2) / next, next)
  }
  function fit(box: Bounds, share: number, least: number) {
    const zoom = Math.min(width * share / Math.max(box.right - box.left, 1), height * share / Math.max(box.bottom - box.top, 1))
    move((box.left + box.right) / 2, (box.top + box.bottom) / 2, clamp(zoom, least, 6))
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    paint()
  }
  function hit(x: number, z: number) {
    return buildings.find(b => b.left <= x && b.right >= x && b.top <= z && b.bottom >= z
      && test.isPointInPath(b.path, x, z, 'evenodd'))
  }
  function pick(px: number, py: number) {
    const { x, z } = world(px, py)
    const near = [...markers.values()].filter(({ point, places }) =>
      Math.hypot(point[0] - x, point[1] - z) * scale <= markerRadius(places.length) + 3)
    if (near.length) {
      onInspect(near.flatMap(m => m.places))
      return
    }
    const b = hit(x, z)
    if (b) onSelect(b.id)
    else move(x, z, Math.min(5, scale * 1.4))
  }

  // One finger drags or taps, two fingers drag and zoom. A touch that ever had a second finger never taps.
  const fingers = new Map<number, { x: number; y: number }>()
  let drag: { x: number; y: number; origin: Point; id: number; moved: boolean } | undefined
  let pinch: { distance: number; scale: number; at: { x: number; z: number } } | undefined
  const local = (x: number, y: number) => {
    const rect = canvas.getBoundingClientRect()
    return { x: x - rect.left, y: y - rect.top }
  }
  function grip() {
    const [a, b] = [...fingers.values()]
    const mid = local((a.x + b.x) / 2, (a.y + b.y) / 2)
    return { ...mid, distance: Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1) }
  }
  function begin() {
    drag = undefined
    if (fingers.size < 2) return pinch = undefined
    const { x, y, distance } = grip()
    pinch = { distance, scale, at: world(x, y) }
  }
  function lift(id: number) {
    fingers.delete(id)
    if (fingers.size > 1) return begin()
    const [last] = fingers
    drag = pinch && last ? { x: last[1].x, y: last[1].y, origin: { ...center }, id: last[0], moved: true } : undefined
    pinch = undefined
  }
  canvas.onpointerdown = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.size === 1) drag = { x: e.clientX, y: e.clientY, origin: { ...center }, id: e.pointerId, moved: false }
    else begin()
  }
  canvas.onpointermove = e => {
    const finger = fingers.get(e.pointerId)
    if (!finger) return
    finger.x = e.clientX
    finger.y = e.clientY
    if (pinch) {
      const { x, y, distance } = grip()
      zoomAround(x, y, pinch.scale * distance / pinch.distance, pinch.at)
    } else if (drag?.id === e.pointerId) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      if (Math.hypot(dx, dy) > 5) drag.moved = true
      if (drag.moved) move(drag.origin.x - dx / scale, drag.origin.z - dy / scale)
    }
  }
  canvas.onpointerup = e => {
    if (!fingers.has(e.pointerId)) return
    const tap = drag?.id === e.pointerId && !drag.moved
    lift(e.pointerId)
    if (tap) {
      const { x, y } = local(e.clientX, e.clientY)
      pick(x, y)
    }
  }
  canvas.onpointercancel = e => lift(e.pointerId)
  canvas.addEventListener('wheel', e => {
    e.preventDefault()
    const { x, y } = local(e.clientX, e.clientY)
    const lines = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
    zoomAround(x, y, scale * Math.exp(-e.deltaY * lines * (e.ctrlKey ? .01 : .002)))
  }, { passive: false })
  const zoom = (factor: number) => move(center.x, center.z, scale * factor)
  canvas.onkeydown = event => {
    switch (event.key) {
      case 'ArrowUp': move(center.x, center.z - 25 / scale); break
      case 'ArrowDown': move(center.x, center.z + 25 / scale); break
      case 'ArrowLeft': move(center.x - 25 / scale, center.z); break
      case 'ArrowRight': move(center.x + 25 / scale, center.z); break
      case '+': zoom(1.6); break
      case '-': zoom(1 / 1.6); break
      case 'Enter': pick(width / 2, height / 2); break
      default: return
    }
    event.preventDefault()
  }
  document.getElementById('zoom-in')!.onclick = () => zoom(1.6)
  document.getElementById('zoom-out')!.onclick = () => zoom(1 / 1.6)
  new ResizeObserver(resize).observe(canvas)
  resize()
  void document.fonts.ready.then(paint)
  const legend = document.getElementById('photo-legend')!
  const guide = document.querySelector<HTMLDialogElement>('#legend-guide')!
  document.getElementById('photo-counts-offline')!.hidden = !collectionEnabled || counts !== null
  legend.prepend(...Array.from(guide.querySelectorAll('dt span'), key => key.cloneNode(true)))
  legend.querySelector<HTMLElement>('[data-coverage=via]')!.hidden = !streets.length
  legend.onclick = () => {
    guide.showModal()
    guide.scrollTop = 0
  }
  legend.hidden = false
  canvas.dataset.ready = 'true'
  return {
    atlas,
    buildingPlace: (id: string) => buildingPlaces.get(id),
    /** The streets that need photos, from the closest one when the position is known. */
    streets() {
      const far = ({ bounds: [x0, z0, x1, z1] }: Street) => here ? Math.hypot(clamp(here.x, x0, x1) - here.x, clamp(here.z, z0, z1) - here.z) : 0
      return [...data.richieste].sort((a, b) => far(a) - far(b)).map(street => street.nome)
    },
    showStreet(nome: string) {
      const street = data.richieste.find(s => s.nome === nome)
      if (!street) return
      const [left, top, right, bottom] = street.bounds
      fit({ left, top, right, bottom }, .85, .2)
    },
    centerOf(id: string): Point | undefined {
      const b = byId.get(id)
      return b && { x: (b.left + b.right) / 2, z: (b.top + b.bottom) / 2 }
    },
    buildingsOf: (id: string) => outlines.get(id)?.map(b => b.id) ?? [],
    locate(p: Coordinates, follow: boolean) {
      here = position(p)
      if (here && follow) move(here.x, here.z, Math.max(scale, 3))
      else paint()
      return !!here
    },
    focus(gps?: Coordinates | null) {
      const b = selected && byId.get(selected)
      const pt = gps && position(gps)
      if (b) move((b.left + b.right) / 2, (b.top + b.bottom) / 2, Math.max(scale, 3))
      else if (pt) move(pt.x, pt.z, Math.max(scale, 3))
    },
    showPlace(id: string) {
      const place = places.get(id)
      if (!place) return
      shown = { place }
      const group = outlines.get(id)!
      if (group.length) fit(extent(group), .6, 1)
      else if (place.punto) move(place.punto[0], place.punto[1], Math.max(scale, 3))
      else paint()
      return place
    },
    showSector(key: string) {
      const sector = atlas.sectors.find(s => s.key === key)
      if (!sector) return
      shown = { sector }
      fit({ left: sector.x - sector.width / 2, right: sector.x + sector.width / 2, top: sector.z - sector.depth / 2, bottom: sector.z + sector.depth / 2 }, .9, .2)
      return sector
    },
    showPoint,
    showShot(id: string) {
      const point = shots.get(id)
      if (point) showPoint(...point)
      return !!point
    },
    clearReference() {
      shown = {}
      paint()
    },
    select(id: string | undefined, count?: number) {
      selected = id
      progress = count
      paint()
    },
    aim(gps: Coordinates | null, bearing: number | null) {
      const point = gps && position(gps)
      if (!point || bearing === null) return
      const angle = bearing * Math.PI / 180
      for (let d = 2; d <= 55; d++) {
        const b = hit(point.x + d * Math.sin(angle), point.z - d * Math.cos(angle))
        if (b) return { id: b.id, distance: d }
      }
    },
  }
}
