import * as THREE from 'three'
import { localPhoto } from '../places/foto.ts'
import { random } from '../geo.ts'
import { glazing, surface, tileTint, weather } from '../materials.ts'
import { freeAfterUpload, onPhone, side } from '../telefono.ts'
import type { Ring } from './plan.ts'
import { cobbles, drips, slabs } from './selciato.ts'

export type V3 = [number, number, number]
export type Kind = 'stone' | 'ashlar' | 'glass' | 'wood' | 'photostone' | 'roof' | 'plaster' | 'wall' | 'pietrame' | 'scolpito' | 'dark' | 'slabs' | 'cobbles'
type Tint = number | [number, number, number]

const repeat: Record<Kind, number> = { stone: 8, ashlar: 2.52, glass: 1, wood: 1, photostone: 1.6, roof: 4.8, plaster: 6, wall: 6, pietrame: 8.4, scolpito: 1, dark: 6, slabs: 6.4, cobbles: 6.4 }

/** Planar map between a frame (a across, y up, d outwards) and the local frame (u, y, v). */
export class Frame {
  o: [number, number]
  ea: [number, number]
  ed: [number, number]
  constructor(o: [number, number], ea: [number, number], ed: [number, number]) { this.o = o; this.ea = ea; this.ed = ed }
  p([a, y, d]: V3): V3 { return [this.o[0] + a * this.ea[0] + d * this.ed[0], y, this.o[1] + a * this.ea[1] + d * this.ed[1]] }
  d([a, y, d]: V3): V3 { return [a * this.ea[0] + d * this.ed[0], y, a * this.ea[1] + d * this.ed[1]] }
}

const tmp = new THREE.Color()
export const rgb = (c: Tint, k = 1): [number, number, number] => {
  if (typeof c !== 'number') return [c[0] * k, c[1] * k, c[2] * k]
  tmp.setHex(c)
  return [tmp.r * k, tmp.g * k, tmp.b * k]
}

export class Builder {
  frame: Frame | null = null
  private data = new Map<Kind, { p: number[], n: number[], c: number[], uv: number[] }>()

  private bucket(kind: Kind) {
    if (!this.data.has(kind)) this.data.set(kind, { p: [], n: [], c: [], uv: [] })
    return this.data.get(kind)!
  }

  get triangles() { let t = 0; for (const b of this.data.values()) t += b.p.length / 9; return t }

  /** Convex planar polygon, wound to face `hint`. Without explicit `uv`, the texture follows the plane (u horizontal, v up the slope). */
  poly(kind: Kind, hint: V3, pts: V3[], tint: Tint, uv?: [number, number][]) {
    const f = this.frame
    let p = f ? pts.map(q => f.p(q)) : pts
    const h = f ? f.d(hint) : hint
    const n: V3 = [0, 0, 0]
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length]
      n[0] += (a[1] - b[1]) * (a[2] + b[2])
      n[1] += (a[2] - b[2]) * (a[0] + b[0])
      n[2] += (a[0] - b[0]) * (a[1] + b[1])
    }
    const len = Math.hypot(...n)
    if (len < 1e-9) return
    let order = p.map((_, i) => i)
    if (n[0] * h[0] + n[1] * h[1] + n[2] * h[2] < 0) { order = order.reverse(); n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2] }
    const nn: V3 = [n[0] / len, n[1] / len, n[2] / len]
    p = order.map(i => p[i])
    const maps = uv ? order.map(i => uv[i]) : this.drape(kind, nn, p)
    const b = this.bucket(kind), c = rgb(tint)
    for (let i = 1; i < p.length - 1; i++) for (const j of [0, i, i + 1]) {
      b.p.push(...p[j]); b.n.push(...nn); b.c.push(...c); b.uv.push(...maps[j])
    }
  }

  /** Curved skin over a grid of points, with smooth normals turned towards `hint` on the whole. */
  pelle(kind: Kind, hint: V3, grid: V3[][], tint: Tint, uv: (i: number, j: number) => [number, number]) {
    const f = this.frame, P = grid.map(r => r.map(q => f ? f.p(q) : q)), h = f ? f.d(hint) : hint, c = rgb(tint), b = this.bucket(kind), I = P.length - 1, J = P[0].length - 1
    const less = (a: V3, q: V3): V3 => [a[0] - q[0], a[1] - q[1], a[2] - q[2]], N = P.map((r, i) => r.map((_, j): V3 => {
      const s = less(P[Math.min(I, i + 1)][j], P[Math.max(0, i - 1)][j]), t = less(P[i][Math.min(J, j + 1)], P[i][Math.max(0, j - 1)])
      const n: V3 = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], l = Math.hypot(...n) || 1
      return [n[0] / l, n[1] / l, n[2] / l]
    }))
    const verso = N.flat().reduce((s, n) => s + n[0] * h[0] + n[1] * h[1] + n[2] * h[2], 0) < 0 ? -1 : 1
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) for (const t of [[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]]) for (const [a, e] of verso > 0 ? t : [t[0], t[2], t[1]]) {
      b.p.push(...P[i + a][j + e]); b.n.push(...N[i + a][j + e].map(v => v * verso)); b.c.push(...c); b.uv.push(...uv(i + a, j + e))
    }
  }

  private drape(kind: Kind, n: V3, p: V3[]): [number, number][] {
    const r = repeat[kind]
    let t: V3 = [n[2], 0, -n[0]]
    const l = Math.hypot(t[0], t[2])
    if (l < 1e-3) t = [1, 0, 0]; else t = [t[0] / l, 0, t[2] / l]
    const s: V3 = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]
    return p.map(q => [(q[0] * t[0] + q[1] * t[1] + q[2] * t[2]) / r, (q[0] * s[0] + q[1] * s[1] + q[2] * s[2]) / r])
  }

  quad(kind: Kind, hint: V3, a: V3, b: V3, c: V3, d: V3, tint: Tint, uv?: [number, number][]) { this.poly(kind, hint, [a, b, c, d], tint, uv) }

  box(kind: Kind, [a0, a1]: [number, number], [y0, y1]: [number, number], [d0, d1]: [number, number], tint: Tint, sides: { bottom?: boolean, back?: boolean } = {}) {
    const P = (a: number, y: number, d: number): V3 => [a, y, d]
    this.poly(kind, [1, 0, 0], [P(a1, y0, d0), P(a1, y0, d1), P(a1, y1, d1), P(a1, y1, d0)], tint)
    this.poly(kind, [-1, 0, 0], [P(a0, y0, d0), P(a0, y0, d1), P(a0, y1, d1), P(a0, y1, d0)], tint)
    this.poly(kind, [0, 1, 0], [P(a0, y1, d0), P(a1, y1, d0), P(a1, y1, d1), P(a0, y1, d1)], tint)
    this.poly(kind, [0, 0, 1], [P(a0, y0, d1), P(a1, y0, d1), P(a1, y1, d1), P(a0, y1, d1)], tint)
    if (sides.back !== false) this.poly(kind, [0, 0, -1], [P(a0, y0, d0), P(a1, y0, d0), P(a1, y1, d0), P(a0, y1, d0)], tint)
    if (sides.bottom) this.poly(kind, [0, -1, 0], [P(a0, y0, d0), P(a1, y0, d0), P(a1, y0, d1), P(a0, y0, d1)], tint)
  }

  /** Vertical walls along a ring (closed) or a polyline, facing outwards, i.e. to the right of the direction of travel for counter-clockwise rings. */
  walls(kind: Kind, ring: Ring, bottom: (u: number, v: number) => number, top: (u: number, v: number) => number, tint: Tint,
    o: { closed?: boolean, side?: 1 | -1, uvOf?: (i: number, len: number, y0: number, y1: number) => [number, number][] } = {}) {
    const closed = o.closed ?? true, s = closed ? (signedArea(ring) > 0 ? 1 : -1) : (o.side ?? 1)
    const count = closed ? ring.length : ring.length - 1
    for (let i = 0; i < count; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 1e-3) continue
      const out: V3 = [(b[1] - a[1]) * s, 0, (a[0] - b[0]) * s]
      const q: V3[] = [[a[0], bottom(...a), a[1]], [b[0], bottom(...b), b[1]], [b[0], top(...b), b[1]], [a[0], top(...a), a[1]]]
      this.poly(kind, out, q, tint, o.uvOf?.(i, len, Math.min(q[0][1], q[1][1]), Math.max(q[2][1], q[3][1])))
    }
  }

  /** Horizontal polygon at height y(u, v) given as a function over a convex or triangulated ring. */
  cap(kind: Kind, ring: Ring, y: number, tint: Tint, down = false) {
    const pts = ring.map(([u, v]) => new THREE.Vector2(u, v))
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, []))
      this.poly(kind, [0, down ? -1 : 1, 0], [[ring[a][0], y, ring[a][1]], [ring[b][0], y, ring[b][1]], [ring[c][0], y, ring[c][1]]], tint)
  }

  meshes(materials: Record<Kind, THREE.Material>) {
    const group = new THREE.Group()
    for (const [kind, b] of this.data) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3))
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2))
      const mesh = new THREE.Mesh(g, materials[kind])
      mesh.name = kind
      mesh.castShadow = kind !== 'photostone' && kind !== 'cobbles'
      mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
}

export const signedArea = (r: Ring) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2

/** Stacked courses of blocks or slabs with joints, tiling seamlessly. */
function masonry(size: number, seed: number, o: { mortar: string, courses: number[], blocks: [number, number], palette: [number, number[]][], grain: number, stains: number }) {
  if (typeof document === 'undefined') return null
  const rand = random(seed), canvas = document.createElement('canvas'), pixelSide = side(size)
  canvas.width = canvas.height = pixelSide
  const g = canvas.getContext('2d')!
  g.scale(pixelSide / size, pixelSide / size)
  g.fillStyle = o.mortar
  g.fillRect(0, 0, size, size)
  const total = o.palette.reduce((s, [w]) => s + w, 0)
  const pick = () => {
    let t = rand() * total
    for (const [w, c] of o.palette) { t -= w; if (t <= 0) return c }
    return o.palette[0][1]
  }
  const heights: number[] = []
  for (let s = 0; s < size;) {
    const h = o.courses[Math.floor(rand() * o.courses.length)]
    heights.push(size - s - h < o.courses[0] * .6 ? size - s : h)
    s += heights[heights.length - 1]
  }
  let y = 0
  for (const h of heights) {
    const widths: number[] = []
    for (let s = 0; s < size;) {
      const w = o.blocks[0] + rand() * (o.blocks[1] - o.blocks[0])
      widths.push(size - s - w < o.blocks[0] * .6 ? size - s : w)
      s += widths[widths.length - 1]
    }
    let x = 0
    for (const w of widths) {
      const [r, gr, b] = pick(), j = (rand() - .5) * 11
      const lit = g.createLinearGradient(0, y, 0, y + h)
      lit.addColorStop(0, `rgb(${r + j + 10},${gr + j + 9},${b + j + 8})`)
      lit.addColorStop(1, `rgb(${r + j - 8},${gr + j - 8},${b + j - 8})`)
      g.fillStyle = lit
      g.fillRect(x + 1.5, y + 1.5, w - 3, h - 3)
      x += w
    }
    y += h
  }
  for (let i = 0; i < o.stains; i++) {
    const x = rand() * size, w = 6 + rand() * 26, h = 60 + rand() * 260, top = rand() * size
    const grad = g.createLinearGradient(0, top, 0, top + h)
    grad.addColorStop(0, 'rgba(70,60,50,0)')
    grad.addColorStop(.3, `rgba(70,60,50,${.05 + rand() * .1})`)
    grad.addColorStop(1, 'rgba(70,60,50,0)')
    g.fillStyle = grad
    g.fillRect(x, top, w, h)
    if (top + h > size) g.fillRect(x, top - size, w, h)
  }
  const pixels = g.getImageData(0, 0, pixelSide, pixelSide), d = pixels.data, grain = o.grain * pixelSide / size
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - .5) * grain
    d[i] += n; d[i + 1] += n; d[i + 2] += n
  }
  g.putImageData(pixels, 0, 0)
  const texture = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
  texture.userData.local = true
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Calcarenite from white to reddish, warmer than its mortar.
const limestone = () => masonry(1024, 4417, {
  mortar: '#b9a98c', courses: [20, 26, 32, 42], blocks: [38, 124], grain: 17, stains: 60,
  palette: [[44, [206, 194, 166]], [24, [198, 187, 162]], [14, [213, 195, 163]], [6, [186, 175, 152]], [4, [210, 176, 143]], [8, [219, 210, 187]]],
})

export function materials(): Record<Kind, THREE.MeshLambertMaterial> {
  const make = (map: THREE.Texture | null, color = 0xffffff) => new THREE.MeshLambertMaterial({ color, map, vertexColors: true })
  const photo = surface('duomo-stone')
  if (photo) photo.userData.local = true
  const stone = drips(weather(make(limestone(), 0xfffaf2), 'plaster'))
  return {
    stone,
    ashlar: onPhone() ? stone : drips(weather(make(localPhoto('duomo-conci')), 'plaster')),
    glass: glazing(make(null)),
    wood: onPhone() ? make(null) : make(localPhoto('duomo-legno')),
    photostone: Object.assign(make(photo), { transparent: true, depthWrite: false }),
    roof: weather(make(surface('roof'), tileTint(new THREE.Color(0x937f6e)).getHex()), 'tiles'),
    plaster: weather(make(surface('plaster')), 'plaster'),
    wall: weather(make(null), 'plaster'),
    pietrame: onPhone() ? stone : weather(make(localPhoto('duomo-pietrame')), 'plaster'),
    scolpito: onPhone() ? stone : make(localPhoto('portali')),
    dark: make(null),
    slabs: slabs(),
    cobbles: cobbles(),
  }
}
