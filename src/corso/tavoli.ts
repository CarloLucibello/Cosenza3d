import * as THREE from 'three'
import { random, type Ground, type Obstacle, type Point } from '../geo.ts'
import type { P3 } from '../places/kit.ts'
import { freeAfterUpload, side } from '../telefono.ts'
import { SOUTH } from './pavimento.ts'

// Beer tables of the pub and the high table by its door, measured on the photographs of 28 December 2026.
// Wood, painted steel and plastic share one painted sheet, so that everything is a single draw call.
type Rect = [x: number, y: number, w: number, h: number]
const SHEET = 1024, SCALE = 800
const table: Rect = [4, 4, 800, 400], benches: Rect[] = [[4, 412, 800, 200], [4, 620, 800, 200]]
const edge: Rect = [4, 828, 800, 22], end: Rect = [4, 858, 400, 22], apron: Rect = [412, 858, 392, 48]
const dark: Rect = [812, 4, 208, 250], plastic: Rect = [812, 262, 208, 208], green: Rect = [812, 478, 40, 340], steel: Rect = [860, 478, 40, 340], slate: Rect = [812, 828, 132, 192]

type RGB = [number, number, number]
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const noise = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j)
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
}

/** Flat-sawn board, `x` along and `y` across it in metres: 0 between the growth rings, 1 on the pale line of each. */
function grain(x: number, y: number, seed: number, spacing = .007) {
  const axis = (hash(seed, 1) - .5) * .05 + .012 * (noise(x * 2.2, seed) - .5)
  const depth = .006 + .03 * hash(seed, 2) + (hash(seed, 3) - .5) * .05 * x + .012 * noise(x * 3, seed + 9)
  const f = Math.hypot(y - axis, depth) / spacing + .5 * noise(x * 7, y * 60 + seed)
  return smooth(.5, .86, f - Math.floor(f)) * (1 - smooth(.92, 1, f - Math.floor(f)))
}

/** Stained planks glued side by side: the stain is worn off the ridges of the grain and along the rim. */
function planks(x: number, y: number, length: number, width: number, count: number, seed: number): RGB {
  const plank = Math.min(count - 1, Math.floor(y / width * count)), step = width / count, own = seed * 17 + plank
  const across = y - (plank + .5) * step, ring = grain(x, across, own)
  const wear = smooth(.25, .8, noise(x * 3.1 + own, y * 9)), stain = smooth(.45, .85, noise(x * 2.3 + 40, y * 5 + seed))
  const fibre = noise(x * 26, y * 900 + own) - .5
  let c = mix([84, 63, 56], [70, 50, 46], stain)
  c = mix(c, [134, 113, 101], ring * (.14 + .42 * wear) + .14 * wear)
  const tone = (.93 + .14 * hash(own, 5)) * (1 + .22 * fibre)
  c = [c[0] * tone, c[1] * tone, c[2] * tone]
  c = mix(c, [40, 28, 24], .55 * (1 - smooth(.0004, .0018, Math.min(Math.abs(across + step / 2), Math.abs(across - step / 2)))) * (.4 + .6 * noise(x * 11, own)))
  const rim = Math.min(x, length - x, y, width - y)
  return mix(c, [138, 101, 77], .6 * (1 - smooth(.002, .011, rim + .006 * noise(x * 40, y * 40))))
}

let sheet: THREE.CanvasTexture | null | undefined
function paintSheet() {
  if (sheet !== undefined) return sheet
  if (typeof document === 'undefined') return sheet = null
  const canvas = document.createElement('canvas'), pixels = side(SHEET), k = pixels / SHEET
  canvas.width = canvas.height = pixels
  const g = canvas.getContext('2d')!
  /** Paints a rectangle texel by texel, with two texels of margin; `colour` gets metres at SCALE. */
  const fill = ([x, y, w, h]: Rect, colour: (x: number, y: number, w: number, h: number) => RGB) => {
    const x0 = Math.floor(x * k) - 2, y0 = Math.floor(y * k) - 2, W = Math.ceil(w * k) + 4, H = Math.ceil(h * k) + 4, image = g.createImageData(W, H)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const px = Math.min(w - .5, Math.max(.5, (x0 + i + .5) / k - x)), py = Math.min(h - .5, Math.max(.5, (y0 + j + .5) / k - y))
      image.data.set([...colour(px / SCALE, py / SCALE, w / SCALE, h / SCALE).map(v => Math.min(255, Math.max(0, v))), 255], (j * W + i) * 4)
    }
    g.putImageData(image, x0, y0)
  }
  fill([0, 0, SHEET, SHEET], () => [80, 58, 48])
  fill(table, (x, y, w, h) => planks(x, y, w, h, 5, 3))
  benches.forEach((r, i) => fill(r, (x, y, w, h) => planks(x, y, w, h, 3, 5 + i)))
  const bare = (x: number, y: number, seed: number, from: RGB, to: RGB): RGB => mix(from, to, .6 * grain(x, y - .02, seed, .005) + .4 * noise(x * 30, y * 500))
  fill(edge, (x, y) => bare(x, y, 21, [100, 68, 52], [142, 104, 76]))
  // The growth rings cut across at the short ends.
  fill(end, (x, y) => mix([112, 78, 58], [142, 104, 78], .5 + .3 * Math.sin((x + .25 * y) * 900 + 5 * noise(x * 40, y * 30)) + .5 * (noise(x * 60, y * 40) - .5)))
  fill(apron, (x, y) => bare(x, y, 23, [98, 58, 42], [128, 80, 58]))
  fill(dark, (x, y) => { const c = mix([66, 55, 50], [120, 105, 94], .55 * grain(x * .7, y - .15, 31, .01) * (.4 + .8 * noise(x * 14, y * 14))); return mix(c, [46, 38, 34], .5 * noise(x * 30, y * 300)) })
  // Seats are paler where they are worn, in the middle.
  fill(plastic, (x, y, w, h) => { const r = Math.hypot(x / w - .5, y / h - .5), v = 4 * (noise(x * 700, y * 700) - .5) + 4 * noise(x * 20, y * 20); const c = mix([92, 86, 85], [74, 70, 70], smooth(0, .55, r)); return [c[0] + v, c[1] + v, c[2] + v] })
  // Steel: chipped along the height, dusty at the foot.
  const painted = (base: RGB, chip: RGB, seed: number) => (x: number, y: number, _: number, h: number): RGB => {
    const foot = smooth(.72, 1, y / h), chips = smooth(.9 - .12 * foot, .95, noise(x * 330 + seed, y * 210))
    return mix(mix(base, [104, 98, 86], .28 * foot + .1 * noise(x * 60, y * 40)), chip, .7 * chips)
  }
  fill(green, painted([33, 88, 62], [92, 74, 56], 3))
  fill(steel, painted([70, 62, 59], [112, 78, 58], 7))
  fill(slate, (x, y) => { const v = 14 * noise(x * 20, y * 14); return [34 + v, 38 + v, 40 + v] })

  g.scale(k, k)
  const screw = (x: number, y: number) => {
    g.fillStyle = 'rgba(38,26,22,.55)'; g.beginPath(); g.arc(x + .6, y + .8, 6.4, 0, 7); g.fill()
    g.fillStyle = '#a29a92'; g.beginPath(); g.arc(x, y, 5.2, 0, 7); g.fill()
    g.fillStyle = 'rgba(70,60,54,.6)'; g.fillRect(x - 3, y - .7, 6, 1.4)
  }
  for (const [[x, y, w, h], wide, near] of [[table, .34, .07], [benches[0], .28, .12], [benches[1], .28, .12]] as const)
    for (const e of [0, 1]) for (const f of [-1, 1]) {
      screw(x + (e ? w - 46 : 46), y + h / 2 + f * h * wide)
      screw(x + (e ? w - 150 : 150), y + h / 2 + f * h * near)
    }
  const rng = random(77)
  g.lineCap = 'round'
  for (const [x, y, w, h] of [table, ...benches]) for (let i = 0; i < 16; i++) {
    const a = x + 20 + (w - 80) * rng(), b = y + 12 + (h - 24) * rng(), l = 8 + 34 * rng(), t = (rng() - .5) * 1.2
    g.strokeStyle = `rgba(196,178,160,${.06 + .16 * rng()})`; g.lineWidth = .8 + rng()
    g.beginPath(); g.moveTo(a, b); g.lineTo(a + l * Math.cos(t), Math.min(y + h - 4, Math.max(y + 4, b + l * Math.sin(t)))); g.stroke()
  }
  const [sx, sy, sw] = slate
  g.fillStyle = 'rgba(232,230,220,.86)'; g.textAlign = 'center'
  for (const [text, y, size] of [['PROMO', 40, 25], ['BIRRE', 68, 25], ['chiara  5 €', 100, 17], ['rossa  5 €', 126, 17], ['doppio malto', 152, 15]] as const) {
    g.font = `italic bold ${size}px sans-serif`; g.fillText(text, sx + sw / 2, sy + y, sw * .88)
  }
  sheet = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
  sheet.userData.local = true
  sheet.colorSpace = THREE.SRGBColorSpace
  sheet.anisotropy = 8
  return sheet
}

type UV = [number, number]
/** A point in the sheet: `s` and `t` go from 0 to 1 across and down the rectangle. */
const at = ([x, y, w, h]: Rect, s: number, t: number): UV => [(x + s * w) / SHEET, 1 - (y + t * h) / SHEET]
/** Local frame of a piece: `a` along `towards`, `b` to its side, `y` over the ground. */
type Spot = { level: number, at: (a: number, b: number, y: number) => P3 }

class Furniture {
  position: number[] = []; normal: number[] = []; uv: number[] = []
  private readonly va = new THREE.Vector3(); private readonly vb = new THREE.Vector3()

  /** Quad turned to face away from `inside`. */
  quad(p: P3[], uv: UV[], inside: P3) {
    const n = new THREE.Vector3().crossVectors(this.va.set(...p[1]).sub(this.vb.set(...p[0])), this.vb.set(...p[2]).sub(new THREE.Vector3(...p[0]))).normalize()
    const out = n.dot(this.va.set(...p[0]).sub(this.vb.set(...inside))) > 0
    if (!out) n.negate()
    for (const i of out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { this.position.push(...p[i]); this.normal.push(n.x, n.y, n.z); this.uv.push(...uv[i]) }
  }
  /** Solid with four corners below and four above, in the same order. Sides run along the rectangle, or down it for posts. */
  solid(below: P3[], above: P3[], r: Rect, caps: 'both' | 'none' | 'bottom' = 'both') {
    const all = [...below, ...above], inside = [0, 1, 2].map(i => all.reduce((s, p) => s + p[i], 0) / 8) as P3
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad([below[i], below[j], above[j], above[i]], [at(r, 0, 1), at(r, 1, 1), at(r, 1, 0), at(r, 0, 0)], inside) }
    const flat = [at(r, 0, 0), at(r, 1, 0), at(r, 1, 1), at(r, 0, 1)]
    if (caps !== 'none') this.quad(below, flat, inside)
    if (caps === 'both') this.quad(above, flat, inside)
  }
  box(f: Spot, a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, r: Rect, caps: 'both' | 'none' | 'bottom' = 'both') {
    const ring = (y: number) => [f.at(a0, b0, y), f.at(a1, b0, y), f.at(a1, b1, y), f.at(a0, b1, y)]
    this.solid(ring(y0), ring(y1), r, caps)
  }
  rod(p: P3, q: P3, radius: number, r: Rect) {
    const along = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize()
    const e = new THREE.Vector3().crossVectors(along, Math.abs(along.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).setLength(radius), f = new THREE.Vector3().crossVectors(along, e)
    const ring = (c: P3): P3[] => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([i, j]) => [c[0] + e.x * i + f.x * j, c[1] + e.y * i + f.y * j, c[2] + e.z * i + f.z * j])
    this.solid(ring(p), ring(q), r, 'none')
  }
  /** Moulded surface through rings of points, smooth shaded; `uv` is given per point. */
  moulded(rings: P3[][], uv: UV[][]) {
    const n = rings[0].length, index: number[] = [], g = new THREE.BufferGeometry()
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; index.push(a, b, b + n, a, b + n, a + n) }
    const flat = rings.flat(), centre = [0, 1, 2].map(i => flat.reduce((s, p) => s + p[i], 0) / flat.length)
    let volume = 0
    for (let i = 0; i < index.length; i += 3) {
      const [p, q, r] = [0, 1, 2].map(j => new THREE.Vector3(...flat[index[i + j]].map((v, l) => v - centre[l]) as P3))
      volume += p.dot(q.cross(r))
    }
    if (volume < 0) index.reverse()
    g.setAttribute('position', new THREE.Float32BufferAttribute(flat.flat(), 3)); g.setIndex(index); g.computeVertexNormals()
    const normals = g.getAttribute('normal'), coordinates = uv.flat()
    for (const i of index) { this.position.push(...flat[i]); this.normal.push(normals.getX(i), normals.getY(i), normals.getZ(i)); this.uv.push(...coordinates[i]) }
  }
  mesh() {
    const g = new THREE.BufferGeometry()
    for (const [name, list, size] of [['position', this.position, 3], ['normal', this.normal, 3], ['uv', this.uv, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
    const mesh = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ map: paintSheet(), specular: 0x24221f, shininess: 24 }))
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

export function tavoli(ground: Ground, mobile = false) {
  const k = new Furniture(), obstacles: Obstacle[] = [], { from, u } = SOUTH, rng = random(5)
  /** `t` and `s` are metres along and across the Corso, `towards` the direction of the local `a` in the same axes. */
  const spot = (t: number, s: number, [dt, ds]: [number, number] = [0, 1]): Spot => {
    const x = from[0] + u[0] * t + u[1] * s, z = from[1] + u[1] * t - u[0] * s, level = ground(x, z), l = Math.hypot(dt, ds)
    const ax = (u[0] * dt + u[1] * ds) / l, az = (u[1] * dt - u[0] * ds) / l
    return { level, at: (a, b, y) => [x + ax * a - az * b, level + y, z + az * a + ax * b] }
  }
  const block = (f: Spot, a: number, b: number, top: number) =>
    obstacles.push({ ring: ([[-a, -b], [a, -b], [a, b], [-a, b]] as const).map(([p, q]): Point => { const [x, , z] = f.at(p, q, 0); return [x, z] }), top: f.level + top })

  /** Table or bench 1 m long: planks with a worn edge, a rail under each end and folding frames of green steel. */
  const trestle = (f: Spot, middle: number, half: number, top: number, picture: Rect) => {
    const long = .5, thick = .026, bevel = mobile ? 0 : .005, bench = top < .6, g: Spot = { level: f.level, at: (a, b, y) => f.at(a, middle + b, y) }
    const [fs, ft] = [rng() < .5, rng() < .5], ring = (y: number, inset: number) => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => g.at(i * (long - inset), j * (half - inset), y))
    const inside = g.at(0, 0, top - thick / 2), high = ring(top, bevel), low = ring(top - bevel, 0), under = ring(top - thick, 0)
    k.quad(high, ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([s, t]) => at(picture, fs ? 1 - s : s, ft ? 1 - t : t)), inside)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, r = i % 2 ? end : edge
      if (bevel) k.quad([high[i], high[j], low[j], low[i]], [at(r, 0, 0), at(r, 1, 0), at(r, 1, .3), at(r, 0, .3)], inside)
      k.quad([low[i], low[j], under[j], under[i]], [at(r, 0, .3), at(r, 1, .3), at(r, 1, 1), at(r, 0, 1)], inside)
    }
    k.quad(under, [at(apron, 0, 0), at(apron, 1, 0), at(apron, 1, 1), at(apron, 0, 1)], inside)
    const rail = top - thick - (bench ? .05 : .065), wide = half - .018, foot = half - (bench ? .05 : .042), bar = top * .6
    for (const e of [-1, 1]) {
      const q = e * (long - .045), strip = (b: number, y: number) => [g.at(q - .011, -b, y), g.at(q + .011, -b, y), g.at(q + .011, b, y), g.at(q - .011, b, y)]
      k.solid(strip(wide - (bench ? .035 : 0), rail), strip(wide, top - thick), apron, 'bottom')
      for (const s of [-1, 1]) k.box(g, q - .011, q + .011, s * foot - .017, s * foot + .017, 0, rail, green, 'none')
      k.box(g, q - .004, q + .004, -foot, foot, bar - .02, bar + .02, green)
      if (mobile) continue
      k.box(g, q - .014, q + .014, -foot, foot, -.01, .009, green)
      k.rod(g.at(q, -foot, bar - .055), g.at(q, foot, bar - .055), .005, green)
      for (const s of [-1, 1]) k.rod(g.at(q, s * (foot - .02), bar), g.at(q - e * .27, s * (foot - .05), top - thick), .005, green)
    }
  }
  for (const [i, [t, s]] of [[7.6, -.1], [8.95, -.05], [7.5, -1.85], [8.8, -1.85], [10.15, -1.85], [11.7, -1.55], [11.75, .45], [13.3, .45], [13.3, -1.1]].entries()) {
    const f = spot(t, s)
    trestle(f, 0, .25, .77, table)
    for (const e of [-1, 1]) trestle(f, e * .4, .125, .47, benches[(i + (e > 0 ? 1 : 0)) % 2])
    block(f, .5, .53, .77)
  }

  // High table: a steel frame around a dark wooden top.
  const high = spot(3.98, -4.4), [A, B, rim] = [.38, .33, .035], corners = (i: number, y: number) => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([p, q]) => high.at(p * (A - i), q * (B - i), y))
  k.solid(corners(0, 1.012), corners(0, 1.052), steel, 'bottom')
  const outer = corners(0, 1.052), inner = corners(rim, 1.052), core = high.at(0, 0, 1)
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; k.quad([outer[i], outer[j], inner[j], inner[i]], [at(steel, 0, 0), at(steel, 1, 0), at(steel, 1, .1), at(steel, 0, .1)], core) }
  k.quad(inner, [at(dark, 0, 0), at(dark, 0, 1), at(dark, 1, 1), at(dark, 1, 0)], core)
  for (const p of [-1, 1]) {
    for (const q of [-1, 1]) k.box(high, p * (A - .02) - .02, p * (A - .02) + .02, q * (B - .02) - .02, q * (B - .02) + .02, 0, 1.012, steel, 'none')
    k.box(high, p * (A - .02) - .015, p * (A - .02) + .015, .04 - B, B - .04, .17, .2, steel)
    k.box(high, .04 - A, A - .04, p * (B - .02) - .015, p * (B - .02) + .015, .17, .2, steel)
  }
  block(high, A, B, 1.05)

  /** Stool moulded in one piece: rounded seat, splayed legs, a footrest and a band that curls up around the back, on the side of `a`. */
  const stool = (f: Spot) => {
    const n = mobile ? 10 : 20, round = (scale: number, y: number, dish = 0): P3[] => Array.from({ length: n }, (_, i) => {
      const w = 2 * Math.PI * i / n, c = Math.cos(w), s = Math.sin(w), r = scale * .2 / (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (1 / 3)
      return [r * c, y - dish, r * s]
    })
    const place = (rings: P3[][]) => k.moulded(rings.map(r => r.map(([a, y, b]) => f.at(a, b, y))), rings.map(r => r.map(([a, , b]) => at(plastic, .5 + b * 2.2, .5 + a * 2.2))))
    place([round(.001, .755, .012), round(.6, .755, .009), round(.93, .755, .001), round(.975, .754), round(1, .748), round(1, .74), round(.985, .718), round(.965, .712), round(.9, .711), round(.001, .711)])
    const sides = mobile ? 4 : 6
    const limb = (points: THREE.Vector3[], across: (i: number) => [flat: number, thick: number]) => {
      const rings = points.map((p, i) => {
        const along = new THREE.Vector3().subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize()
        const out = new THREE.Vector3(p.x + .02, 0, p.z); out.addScaledVector(along, -out.dot(along)).normalize()
        const wide = new THREE.Vector3().crossVectors(along, out), [w, h] = across(i)
        return Array.from({ length: sides }, (_, j): P3 => { const q = 2 * Math.PI * j / sides, c = Math.cos(q) * w, s = Math.sin(q) * h; return [p.x + wide.x * c + out.x * s, p.y + wide.y * c + out.y * s, p.z + wide.z * c + out.z * s] })
      })
      k.moulded(rings.map(r => r.map(([a, y, b]) => f.at(a, b, y))), rings.map(r => r.map(() => at(plastic, .06, .06))))
    }
    const leg = (p: number, q: number, y: number) => new THREE.Vector3(p * (.2 - .055 * y / .71), y, q * (.2 - .045 * y / .71))
    for (const p of [-1, 1]) for (const q of [-1, 1]) limb([leg(p, q, 0), leg(p, q, .715)], i => i ? [.024, .02] : [.015, .014])
    for (const [p, q] of [[[-1, -1], [-1, 1]], [[-1, -1], [1, -1]], [[-1, 1], [1, 1]]] as const) k.rod(f.at(...local(leg(p[0], p[1], .27))), f.at(...local(leg(q[0], q[1], .27))), .015, [plastic[0] + 8, plastic[1] + 8, 8, 8])
    const half = [[.13, .735, .16], [.152, .8, .188], [.166, .865, .2], [.182, .92, .185], [.204, .952, .13], [.218, .964, .065]], path = [...half, [.223, .967, 0], ...half.map(([a, y, b]) => [a, y, -b]).reverse()].map(p => new THREE.Vector3(...p as P3))
    const m = mobile ? 10 : 24
    limb(new THREE.CatmullRomCurve3(path).getPoints(m), i => { const v = Math.abs(2 * i / m - 1); return [.052 - .031 * smooth(.12, .62, v), .011 + .005 * smooth(.4, 1, v)] })
    block(f, .2, .2, .77)
  }
  stool(spot(3.84, -3.74, [-.66, .75]))
  stool(spot(4.62, -3.72, [.55, .83]))
  stool(spot(3.45, -4.32, [-1, 0]))
  stool(spot(4.95, -4.42, [1, .15]))

  // Menu board leaning on its easel.
  const menu = spot(5.8, -.5, [.9, -.4]), lean = (a: number, b: number, y: number) => menu.at(a - .14 * y, b, y)
  const panel = (a: number, b: number, y0: number, y1: number, r: Rect, thick: number) => k.solid(
    [lean(a, -b, y0), lean(a, b, y0), lean(a - thick, b, y0), lean(a - thick, -b, y0)], [lean(a, -b, y1), lean(a, b, y1), lean(a - thick, b, y1), lean(a - thick, -b, y1)], r)
  panel(.1, .33, .06, 1.16, edge, .028)
  panel(.1, .22, 1.16, 1.23, edge, .028)
  k.quad([lean(.104, -.27, .2), lean(.104, .27, .2), lean(.104, .27, 1.08), lean(.104, -.27, 1.08)], [at(slate, 1, 1), at(slate, 0, 1), at(slate, 0, 0), at(slate, 1, 0)], lean(0, 0, .6))
  for (const q of [-.28, .28]) k.rod(menu.at(-.3, q, 0), lean(.07, q, 1.05), .014, edge)
  block(menu, .3, .33, 1.2)

  const object = k.mesh()
  object.name = 'Tavoli del Corso'
  return { object, obstacles }
}
const local = (p: THREE.Vector3): P3 => [p.x, p.z, p.y]
