import { cityPosition } from '../geo.ts'
import type { Coordinates } from './gps.ts'

type Point = { x: number; z: number }
type Line = { path: string; width: number }
type MapData = {
  buildings: [string, string, number, number, number, number][]
  labels: [string, number, number][]
  roads: Line[]
  rivers: Line[]
}
const lines = (data: Line[]) => data.map(({ path, width }) => ({ path: new Path2D(path), width }))
const position = (p: Coordinates) => cityPosition(p.latitude, p.longitude)

export async function photoMap(canvas: HTMLCanvasElement, onSelect: (id: string) => void) {
  const response = await fetch('./data/mappa-foto.json')
  if (!response.ok) throw new Error('Mappa non disponibile.')
  const data: MapData = await response.json()
  const buildings = data.buildings.map(([id, path, left, top, right, bottom]) =>
    ({ id, path: new Path2D(path), left, top, right, bottom }))
  const byId = new Map(buildings.map(b => [b.id, b]))
  const roads = lines(data.roads), rivers = lines(data.rivers)
  const context = canvas.getContext('2d')!
  const test = document.createElement('canvas').getContext('2d')!
  const scaleLabel = document.getElementById('photo-scale')!
  const center = { x: -726, z: -1732 }
  let scale = 2, width = 0, height = 0
  let selected: string | undefined
  let here: Point | null = null
  let progress = 0

  function paint() {
    const ratio = canvas.width / width
    if (!ratio || !height) return
    const left = center.x - width / (2 * scale), top = center.z - height / (2 * scale)
    const right = left + width / scale, bottom = top + height / scale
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
    context.lineWidth = .85 / scale
    context.strokeStyle = '#9bada8'
    context.fillStyle = '#c2ccc7'
    for (const b of buildings) {
      if (b.right < left || b.left > right || b.top > bottom || b.bottom < top) continue
      context.fill(b.path, 'evenodd')
      if (scale >= 1) context.stroke(b.path)
    }
    const target = selected && byId.get(selected)
    if (target) {
      context.lineWidth = 2.8 / scale
      context.strokeStyle = '#135b51'
      context.fillStyle = '#86c6a9'
      context.fill(target.path, 'evenodd')
      context.stroke(target.path)
      const x = (target.left + target.right) / 2, z = (target.top + target.bottom) / 2
      for (let i = 0; i < 4; i++) {
        context.beginPath()
        context.arc(x, z, 15 / scale, (i - 1) * Math.PI / 2 + .09, i * Math.PI / 2 - .09)
        context.strokeStyle = i < progress ? '#ffcb39' : '#fff'
        context.lineWidth = 4 / scale
        context.stroke()
      }
    }
    context.restore()
    context.textAlign = 'center'
    context.font = '750 13px Manrope, sans-serif'
    context.lineWidth = 4
    context.strokeStyle = '#fffdf8'
    context.fillStyle = '#294e49'
    const labels: number[][] = []
    for (const [name, x, z] of data.labels) {
      const px = (x - left) * scale, py = (z - top) * scale
      if (px < 0 || px > width || py < 5 || py > height) continue
      const w = context.measureText(name).width / 2 + 5
      if (px < w || px > width - w || labels.some(([a, b, d]) => Math.abs(py - b) < 24 && Math.abs(px - a) < w + d)) continue
      if (target && Math.abs(px - ((target.left + target.right) / 2 - left) * scale) < w + 20
        && Math.abs(py - ((target.top + target.bottom) / 2 - top) * scale) < 30) continue
      context.strokeText(name, px, py)
      context.fillText(name, px, py)
      labels.push([px, py, w])
    }
    if (here) {
      context.beginPath()
      context.arc((here.x - left) * scale, (here.z - top) * scale, 7, 0, 2 * Math.PI)
      context.fillStyle = '#177aba'
      context.fill()
      context.stroke()
    }
    const metres = [5, 10, 20, 50, 100, 200, 500].filter(n => n * scale <= 95).at(-1) ?? 5
    scaleLabel.style.width = metres * scale + 'px'
    scaleLabel.textContent = metres + ' m'
  }

  function move(x: number, z: number, zoom = scale) {
    center.x = Math.min(1400, Math.max(-3120, x))
    center.z = Math.min(500, Math.max(-4300, z))
    scale = Math.min(10, Math.max(.12, zoom))
    paint()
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
    const x = center.x + (px - width / 2) / scale
    const z = center.z + (py - height / 2) / scale
    const b = hit(x, z)
    if (b) onSelect(b.id)
    else move(x, z, Math.min(5, scale * 1.4))
  }
  let drag: { x: number; y: number; origin: Point; id: number; moved: boolean } | undefined
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, origin: { ...center }, id: e.pointerId, moved: false }
  }
  canvas.onpointermove = e => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) > 5) drag.moved = true
    if (drag.moved) move(drag.origin.x - dx / scale, drag.origin.z - dy / scale)
  }
  canvas.onpointerup = e => {
    if (drag?.id !== e.pointerId) return
    const rect = canvas.getBoundingClientRect()
    if (!drag.moved) pick(e.clientX - rect.left, e.clientY - rect.top)
    drag = undefined
  }
  canvas.onpointercancel = () => { drag = undefined }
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
  canvas.dataset.ready = 'true'
  return {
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
    select(id: string | undefined, count: number) {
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
