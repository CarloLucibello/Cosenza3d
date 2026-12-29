import * as THREE from 'three'
import { dist, random } from '../geo.ts'
import { joinModels } from '../join.ts'
import { weather } from '../materials.ts'
import { freeAfterUpload, side } from '../telefono.ts'
import { frame, Kit, type P2, type P3 } from './kit.ts'

// Fine lime render without the exposed courses of the ordinary houses.
let grain: THREE.Texture | undefined
export function intonaco(color: number, aged = true) {
  if (!grain && typeof document !== 'undefined') {
    const canvas = document.createElement('canvas'), size = side(512), rand = random(616)
    canvas.width = canvas.height = size
    const g = canvas.getContext('2d')!, pixels = g.createImageData(size, size)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const tone = 255 - 29 * rand() - (rand() < .08 ? 62 * rand() : 0)
      pixels.data.set([tone, tone, tone, 255], i)
    }
    g.putImageData(pixels, 0, 0)
    grain = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
    grain.colorSpace = THREE.SRGBColorSpace
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping
    grain.userData.local = true
  }
  const material = new THREE.MeshLambertMaterial({ color, map: grain ?? null })
  return aged ? weather(material, 'plaster') : material
}

// On phones keep the small reliefs out of the distant model and the shadow map.
// At 210 m their projection of up to 40 cm is about one pixel.
export class FacadeKit extends Kit {
  readonly details: Kit

  constructor(mobile: boolean) {
    super()
    this.details = mobile ? new Kit() : this
  }

  override build(materials: Record<string, THREE.Material>) {
    const body = super.build(materials)
    if (this.details === this) return body
    const near = new THREE.Group().add(this.details.build(materials))
    joinModels(near)
    const zone = new THREE.Box3().setFromObject(near)
    near.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return
      o.castShadow = false
      o.userData = { zone, range: 210, reach: { ask: 45, drop: 110 } }
    })
    return body.add(near)
  }
}

// Left to right seen from the street. x is measured from the middle, depth towards the viewer.
export function facciata(k: Kit, a: P2, b: P2, base: number) {
  const width = dist(a, b)
  const out: P2 = [(a[1] - b[1]) / width, (b[0] - a[0]) / width]
  const f = frame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-out[0], out[1]) * 180 / Math.PI)
  const at = (x: number, d = 0) => f.p2(-d, x)
  const point = (x: number, y: number, d: number) => f.p3(-d, base + y, x)
  const panel = (m: string, x: number, y: number, w: number, h: number, d: number, rise = 0) =>
    k.panel(m, at(x - w / 2), at(x + w / 2), base + y, base + y + h, out, d, rise)
  const footprint = (x: number, w: number, d: number, back = 0) => f.rect(-d, -back, x - w / 2, x + w / 2)
  const block = (m: string, x: number, y: number, w: number, h: number, d: number, back = 0) => {
    const ring = footprint(x, w, d, back)
    k.prism(m, ring, base + y, base + y + h)
    k.cap(m, ring, base + y, [], true)
  }
  // Convex relief with returns along the contour, including the soffit of each arch.
  const relief = (m: string, points: P2[], d: number, back = d) => {
    const p = points.map(([x, y]) => point(x, y, d))
    k.face(m, [out[0], 0, out[1]], ...p)
    if (back === d) return
    const q = points.map(([x, y]) => point(x, y, back))
    const turn = Math.sign(points.reduce((sum, [x, y], i) => {
      const [u, v] = points[(i + 1) % points.length]
      return sum + x * v - y * u
    }, 0))
    points.forEach(([x, y], i) => {
      const j = (i + 1) % points.length, [u, v] = points[j]
      const normal: P3 = [out[1] * (v - y), x - u, -out[0] * (v - y)]
      k.face(m, [normal[0] * turn, normal[1] * turn, normal[2] * turn], p[i], p[j], q[j], q[i])
    })
  }
  const arch = (m: string, x: number, spring: number, radius: number, thickness: number, d: number, back: number, count = 16, gap = 0) => {
    const p = (r: number, i: number): P2 => [x + r * Math.cos(i * Math.PI / count), spring + r * Math.sin(i * Math.PI / count)]
    for (let i = 0; i < count; i++) {
      const l = i + gap, r = i + 1 - gap
      relief(m, [p(radius, l), p(radius + thickness, l), p(radius + thickness, r), p(radius, r)], d, back)
    }
  }
  const oval = (m: string, x: number, y: number, rx: number, ry: number, d: number, count = 20) =>
    relief(m, Array.from({ length: count }, (_, i) => {
      const angle = 2 * Math.PI * i / count
      return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)]
    }), d)
  return { width, out, at, panel, footprint, block, relief, arch, oval }
}

// A recessed panel with repeated pairs of leaves, in the coordinates of the door.
export function intaglio(face: ReturnType<typeof facciata>, x: number, y: number, w: number, h: number, d: number,
  [rim, dark, wood]: [string, string, string]) {
  const { panel, relief, oval } = face
  panel(rim, x, y, w, h, d)
  panel(dark, x, y + .035, w - .07, h - .07, d + .013)
  panel(wood, x, y + .063, w - .126, h - .126, d + .021)
  const n = Math.max(1, Math.round((h - .14) / .31)), step = (h - .14) / n
  for (let i = 0; i < n; i++) {
    const mid = y + .07 + (i + .5) * step
    for (const s of [-1, 1]) {
      const r = s * (w - .15) * .46
      relief(rim, [[x,mid - .24 * step],[x + r * .18,mid + .14 * step],
        [x + r,mid + .36 * step],[x + r * .66,mid - .08 * step]], d + .039)
    }
    oval(dark, x, mid, .072, .077, d + .041, 8)
    oval(rim, x, mid, .047, .052, d + .052, 8)
  }
}
