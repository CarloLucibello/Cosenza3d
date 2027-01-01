import * as THREE from 'three'
import type { Block, Palazzo, Side } from '../corso/types.ts'
import type { Ground } from '../geo.ts'
import { Kit, paint, type P2, type P3 } from '../places/kit.ts'
import { freeAfterUpload } from '../telefono.ts'

const travertino = '#cbc1ad', mattone = '#ad5243'
const pietra = (rustic = false) => ({ wall: travertino, brick: false, rustic })
const mattoni = { wall: mattone, brick: true }, sopra: Side['storeys'] = [undefined, mattoni, mattoni, mattoni]

// visto: foto di maggio 2026 e di ottobre 2023 del fronte nord: angoli e basamento in travertino, mattoni dal 2° piano, portico, balconi curvi d'angolo,
// angolo est con una campata in più (finestra grande a terra e al primo piano) e basamento in pietra davanti alla metà est.
// stimato: fianchi est e ovest (travertino), lato sud (come il fronte), cortili (mattoni), annesso grigio con serranda, campate delle logge d'angolo.
const ring: Palazzo['ring'] = [[-489.39, -647.69], [-480.23, -621.06], [-517.28, -607.43], [-525.82, -633.77], [-519.94, -636.02], [-493.13, -646.26]]
const holes: Palazzo['holes'] = [[[-499.31, -631.34], [-497.06, -625.29], [-491.32, -627.54], [-493.57, -633.58]], [[-505.4, -622.43], [-507.58, -628.45], [-513.62, -626.46], [-511.49, -620.47]]]
const middle: Side = {
  ...pietra(), storeys: [{ head: 2.91 }, mattoni, mattoni, mattoni], reveal: .31, frames: '#513c32', glass: '#5d7284', trim: undefined,
  shops: '........', rows: ['WWWWWWW', 'WBBBBBW', 'WWWWWWW', 'WWWWWWW'], bayWidths: [3.6, 3.9, 4, 4.3, 4.1, 4.5, 4.3],
  rollers: ['4911389', '3929883', '2060913', '5030409'],
}
const inps: Palazzo = {
  edificio: 'E000024',
  name: 'Ex INPS', ring, holes,
  ground: 4.6, floor: 4.1, floors: 4, heights: [3.75, 4, 3.5, 5.15],
  look: { wall: mattone, brick: true, trim: '#a59b88', base: travertino, shutters: null, blind: '#c87653', rail: 'bars', railColor: '#2e2d2c', railBase: { height: .7, color: '#b7ac97' } },
  sides: {
    0: { ...pietra(), trim: undefined, shops: '..W.W', rows: ['WWWWW'] },
    1: { ...pietra(), storeys: sopra, trim: undefined, shops: 'W.WW.W.', rows: ['WWWWWWW'] },
    2: { ...pietra(), trim: undefined, shops: '.W.W.', rows: ['WWWWW'] },
    3: { ...pietra(), shops: 'P', rows: ['W', 'D', 'D', 'D'], rollers: ['6', '9', '4', '9'] },
    4: middle,
    5: { ...pietra(), shops: '.', rows: ['W', 'D', 'D', 'D'], rollers: ['6', '9', '3', '8'] },
  },
  roof: { kind: 'flat', color: '#9d9a92', attic: .4 },
}

// telefono: niente cortili (diventano macchie scure sul tetto, e l'ostacolo è pieno) e fianchi con meno finestre
const lite: Palazzo = {
  ...inps, holes: [],
  sides: {
    ...inps.sides,
    0: { ...pietra(), shops: '.....', rows: ['.....', '.....', 'W.W.W', 'W.W.W'] },
    1: { ...pietra(), storeys: sopra, shops: '........', rows: ['W.W.W.W.', 'W.W.W.W.', 'W.W.W.W.', 'W.W.W.W.'] },
    2: { ...pietra(), shops: '.....', rows: ['.....', '.....', 'W.W.W', 'W.W.W'] },
  },
}

// stimato: volume basso fra il fianco est e la casa salmone, con serranda; larghezza dal vuoto fra le sagome, profondità a occhio
const annesso: Palazzo = {
  edificio: 'E000024',
  name: 'Annesso ex INPS',
  ring: [[-489.39, -647.69], [-484.1, -649.4], [-482.11, -643.74], [-487.44, -642.02]],
  ground: 3.4, floor: 3, floors: 0,
  look: { wall: '#7e7d78', trim: '#8f8d88', base: '#7e7d78' },
  sides: { 0: { shops: 'G' }, 1: { blank: true }, 2: { blank: true }, 3: { blank: true } },
  roof: { kind: 'flat', color: '#8f8d88', attic: .25, equipment: false },
}

const replace = ['7daecc8e2add4f3b-0']

/** Ex sede INPS, isolato fra via Isonzo e via Monte San Michele. */
export default { replace, palazzi: [inps, annesso] } satisfies Block as Block
export const light: Block = { replace, palazzi: [lite, annesso] }

// i colori del generatore passano da qui: un po' meno saturi e più chiari
const tone = (value: string) => { const c = new THREE.Color(value), g = c.r * .3 + c.g * .59 + c.b * .11; return c.lerp(new THREE.Color(g, g, g), .24).multiplyScalar(1.12) }
const stone = (value: string) => paint(tone(value).getHex())
const smooth = (value: string) => paint(tone(value).getHex(), 'smooth')

const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]]
const unit = (a: P2): P2 => { const l = Math.hypot(a[0], a[1]); return [a[0] / l, a[1] / l] }
const scale = (a: P2, k: number): P2 => [a[0] * k, a[1] * k]
const plus = (a: P2, b: P2): P2 => [a[0] + b[0], a[1] + b[1]]

// Sporco che sfuma: scuro sotto il bordo da cui cola l'acqua, trasparente più in basso. Il lato è sfumato per le colature strette.
function streakMap() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 64
  const g = canvas.getContext('2d')!, image = g.createImageData(16, 64)
  for (let y = 0; y < 64; y++) for (let x = 0; x < 16; x++) {
    const side = 1 - Math.abs(x / 7.5 - 1) ** 3, fall = y < 28 ? 1 : (1 - (y - 28) / 35) ** 1.1, i = 4 * (y * 16 + x)
    image.data.set([24, 21, 17, Math.round(255 * .74 * side * fall)], i)
  }
  g.putImageData(image, 0, 0)
  const map = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

// Corsi del travertino: 4 m per 2,08 m, quattro filari da 52 cm con giunti orizzontali, qualche venatura e giunti verticali sfalsati.
function courseMap() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const g = canvas.getContext('2d')!, image = g.createImageData(512, 256)
  let state = 7
  const random = () => (state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296
  const mark = (x: number, y: number, alpha: number) => {
    const i = 4 * ((y & 255) * 512 + (x & 511))
    image.data.set([84, 74, 60, Math.max(image.data[i + 3], alpha)], i)
  }
  for (let course = 0; course < 4; course++) {
    for (let x = 0; x < 512; x++) mark(x, course * 64, 56 + 34 * random())
    for (let vein = 0; vein < 110; vein++) {
      const y = course * 64 + 2 + Math.floor(random() * 59), from = Math.floor(random() * 512)
      const length = 2 + Math.floor(random() ** 3 * 64), opacity = 12 + random() * 67
      for (let x = from; x < from + length; x++) mark(x, y, opacity * random())
    }
    const x = (course % 2) * 115
    for (let y = course * 64 + 1; y < course * 64 + 64; y++) mark(x, y, 42)
  }
  g.putImageData(image, 0, 0)
  const map = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

// Giunti chiari e variazioni del cotto su sedici filari sfalsati.
function brickMap() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const g = canvas.getContext('2d')!
  g.fillStyle = 'rgba(242,211,182,.42)'
  g.fillRect(0, 0, canvas.width, canvas.height)
  for (let row = 0; row < 16; row++) for (let col = -1; col < 16; col++) {
    const x = col * 32 + row % 2 * 16 + 1, y = row * 16 + 1
    g.clearRect(x, y, 31, 14)
    g.fillStyle = ['#76332632', '#c8735422', '#e5997338', '#5a312014', '#c54d3e2d'][(row * 17 + (col + 16) % 16 * (row + 3)) % 5]
    g.fillRect(x, y, 31, 14)
  }
  const map = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

/** Quadrilateri trasparenti appoggiati sulle facciate, con coordinate di trama scelte caso per caso. */
class Decals {
  positions: number[] = []
  uv: number[] = []
  /** Corners in order around the quad; `uv` has one pair for each. */
  quad(corners: [P3, P3, P3, P3], out: P3, uv: [number, number][]) {
    const [p, q, r] = corners.slice(0, 3).map(v => new THREE.Vector3(...v))
    const order = q.sub(p).cross(r.sub(p)).dot(new THREE.Vector3(...out)) < 0 ? [3, 2, 1, 0] : [0, 1, 2, 3]
    for (const i of [0, 1, 2, 0, 2, 3]) { this.positions.push(...corners[order[i]]); this.uv.push(...uv[order[i]]) }
  }
  /** `a`, `b` are the top corners, `c`, `d` the bottom ones below `b` and `a`; `u0`, `u1` pick the horizontal profile of the texture and `top` where along it the quad starts. */
  streak(a: P3, b: P3, c: P3, d: P3, out: P3, u0 = .5, u1 = .5, top = 1) { this.quad([a, b, c, d], out, [[u0, top], [u1, top], [u1, 0], [u0, 0]]) }
  mesh(name: string, map: THREE.Texture | null, fallback: number, opacity: number) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    geometry.computeVertexNormals()
    const material = new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : fallback, opacity: map ? 1 : opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name
    mesh.renderOrder = 1
    return mesh
  }
}

type Hole = [number, number, number, number]
/** The rectangle `s0..s1` by `y0..y1` of a front without the `holes` (s0, s1, y0, y1), as the pieces between them. */
function pieces(s0: number, s1: number, y0: number, y1: number, holes: Hole[]) {
  const levels = [...new Set([y0, y1, ...holes.flatMap(h => [h[2], h[3]]).filter(y => y > y0 && y < y1)])].sort((p, q) => p - q), result: Hole[] = []
  for (let i = 1; i < levels.length; i++) {
    let s = s0
    for (const h of holes.filter(h => h[2] < levels[i] - 1e-6 && h[3] > levels[i - 1] + 1e-6).sort((p, q) => p[0] - q[0])) {
      if (h[0] > s + .01) result.push([s, h[0], levels[i - 1], levels[i]])
      s = Math.max(s, h[1])
    }
    if (s1 > s + .01) result.push([s, s1, levels[i - 1], levels[i]])
  }
  return result
}

/** Portico, balconi curvi e cornici che il generatore non disegna. */
export function dettagli(ground: Ground, mobile = false): THREE.Object3D {
  const k = new Kit(), dirt = new Decals(), courses = new Decals()
  const level = ring.reduce((t, q) => t + ground(q[0], q[1]), 0) / ring.length
  const first = level + inps.ground, slab = (i: number) => inps.heights!.slice(0, i).reduce((sum, h) => sum + h, first), eave = slab(inps.floors)
  const attic = inps.roof.attic ?? .95

  // fronte nord: s dall'estremo est (a sinistra guardandolo dalla strada), out davanti al muro
  const [v0, v3] = [ring[0], ring[3]], length = Math.hypot(v3[0] - v0[0], v3[1] - v0[1])
  const d = scale(sub(v3, v0), 1 / length), n: P2 = [-d[1], d[0]]
  const at = (s: number, out: number, y: number): P3 => [v0[0] + d[0] * s + n[0] * out, y, v0[1] + d[1] * s + n[1] * out]
  const low = (s: number, out: number) => { const [x, , z] = at(s, out, 0); return ground(x, z) }

  const quad = (m: string, out: P3, s0: number, s1: number, o0: number, o1: number, y0: number, y1: number) =>
    k.face(m, out, at(s0, o0, y0), at(s1, o1, y0), at(s1, o1, y1), at(s0, o0, y1))
  const front = [n[0], 0, n[1]] as P3, east = [-d[0], 0, -d[1]] as P3, west = [d[0], 0, d[1]] as P3
  const flat = (m: string, s0: number, s1: number, y0: number, y1: number, o = .03) => quad(m, front, s0, s1, o, o, y0, y1)
  /** Sporco sul muro davanti: fascia sotto il bordo `y` e colature di lunghezze date, ogni `step` metri. */
  const stain = (s0: number, s1: number, o: number, y: number, band: number, drips: number[], step: number) => {
    dirt.streak(at(s0, o, y), at(s1, o, y), at(s1, o, y - band), at(s0, o, y - band), front)
    if (mobile) return
    const gaps = [.9, 1.3, .7, 1.15, 1, 1.4, .8]
    for (let s = s0 + step * .6, i = 0; s < s1 - step * .3; s += step * gaps[i++ % gaps.length]) {
      const w = .035 + .02 * (i % 3), h = drips[i % drips.length]
      dirt.streak(at(s - w, o, y - band * .6), at(s + w, o, y - band * .6), at(s + w, o, y - band * .6 - h), at(s - w, o, y - band * .6 - h), front, 0, 1, .5)
    }
  }

  // portico: fascia a 238,8-240,2, sei pilastri, porte di legno e serrande dietro
  const underside = 238.8, top = 240.2, depth = 1.2, a = 7.1, b = 27.8
  quad('portico', front, a, b, depth, depth, underside, top)
  quad('portico', [0, 1, 0], a, b, 0, depth, top, top)
  quad('portico', front, a - .05, b + .05, depth + .08, depth + .08, top, top + .16)
  quad('portico', [0, 1, 0], a - .05, b + .05, depth, depth + .08, top + .16, top + .16)
  quad('portico', east, a - .05, a - .05, depth, depth + .08, top, top + .16)
  quad('portico', west, b + .05, b + .05, depth, depth + .08, top, top + .16)
  quad('portico', [0, -1, 0], a, b, 0, depth, underside, underside)
  quad('portico', east, a, a, 0, depth, underside, top)
  quad('portico', west, b, b, 0, depth, underside, top)
  const piers: [number, number][] = [[a, 8.1], [10.85, 11.55], [14.85, 15.55], [18.75, 19.45], [22.85, 23.55], [27, b]]
  for (const [s0, s1] of piers) {
    const g = (s: number) => low(s, depth) - .3
    k.face('portico', front, at(s0, depth, g(s0)), at(s1, depth, g(s1)), at(s1, depth, underside), at(s0, depth, underside))
    k.face('portico', east, at(s0, 0, low(s0, 0) - .3), at(s0, depth, g(s0)), at(s0, depth, underside), at(s0, 0, underside))
    k.face('portico', west, at(s1, 0, low(s1, 0) - .3), at(s1, depth, g(s1)), at(s1, depth, underside), at(s1, 0, underside))
  }
  // il travertino dentro il portico è dello stesso colore, non del muro in luce
  for (let i = 0; i < piers.length - 1; i++) {
    const [s0, s1] = [piers[i][1], piers[i + 1][0]]
    k.face('portico', front, at(s0, .012, low(s0, 0)), at(s1, .012, low(s1, 0)), at(s1, .012, underside), at(s0, .012, underside))
  }
  // sporco dove si forma: sotto il bordo alto della fascia, con colature più lunghe di giunto in giunto
  flat('ferro', a - .05, b + .05, top, top + .16, depth + .085)
  stain(a, b, depth + .01, top, .34, [.35, .7, .25, .95, .5, .3, .65, .2, .8], .5)
  stain(a, b, depth + .01, top - .63, .28, [.16, .37, .1, .32, .24], .31)
  if (!mobile) {
    for (let x = a + .04, i = 0; x < b; x += 1.37, i++) {
      const end = underside + [.04, .47, .28, .74, .16][i % 5]
      const width = [.12, .05, .07, .03][i % 4]
      flat('giunto', x, x + .024, underside, top, depth + .006)
      dirt.streak(at(x - width, depth + .015, top), at(x + width, depth + .015, top),
        at(x + width * .4, depth + .015, end), at(x - width * .4, depth + .015, end), front, 0, 1)
    }
    for (const [s0, s1] of piers) {
      for (let y = underside - .52; y > low(s0, depth); y -= .52) {
        flat('giunto', s0, s1, y, y + .016, depth + .006)
        quad('giunto', east, s0 - .006, s0 - .006, 0, depth, y, y + .016)
        quad('giunto', west, s1 + .006, s1 + .006, 0, depth, y, y + .016)
      }
    }
  }

  // porte e serrande fra i pilastri, poi le finestre grandi del piano terra
  const shutter = (s: number, w: number, y0: number, y1: number) => {
    flat('rullo', s - w / 2, s + w / 2, y0, y1, .05)
    if (!mobile) for (let y = y0 + .06; y < y1; y += .075) flat('stecca', s - w / 2, s + w / 2, y, y + .02, .06)
  }
  const door = (m: string, s: number, w: number, y1: number) => {
    const g = low(s, 0)
    flat('vano', s - w / 2 - .12, s + w / 2 + .12, g, y1 + .1, .02)
    flat(m, s - w / 2, s + w / 2, g + .05, y1, .04)
    if (mobile) return
    for (let i = 0; i < 10; i += 2) {
      const x = s + w * (i / 10 - .5)
      flat('doga', x, x + w / 10, g + .05, y1, .06)
    }
    flat('ferro', s - w / 2, s + w / 2, g, g + .13, .055)
    flat('maniglia', s + w / 2 - .18, s + w / 2 - .12, g + .45, g + 1.67, .11)
  }
  flat('vano', 8.53, 10.27, 235.7, 238.15)
  shutter(9.4, 1.6, 235.75, 238.05)
  flat('pietra', 8.4, 10.4, 235.65, 235.78, .12)
  for (const s of [13.2, 17.15, 21.15]) door('legno', s, 2.1, 238.15)
  door('legnoscuro', 25.3, 2.1, 238.15)
  for (const s of [1.9, 5.8, 30.7]) {
    const w = 1.6
    flat('pietra', s - w / 2 - .12, s + w / 2 + .12, 236.3, 236.42, .14)
    flat('vano', s - w / 2 - .06, s + w / 2 + .06, 236.4, 238.56, .02)
    shutter(s, w, 237.35, 238.5)
    flat('legnoscuro', s - w / 2, s + w / 2, 236.45, 237.35, .05)
    flat('vetro', s - w / 2 + .1, s + w / 2 - .1, 236.55, 237.25, .06)
    if (!mobile) for (const x of [s - .25, s + .25]) flat('legnoscuro', x - .03, x + .03, 236.55, 237.25, .075)
  }

  // basamento in pietra davanti alla metà est, in leggera salita verso il portico
  {
    const w = .75, h = (s: number) => low(s, w) + .55
    k.face('pietra', [0, 1, 0], at(0, 0, h(0)), at(0, w, h(0)), at(a, w, h(a)), at(a, 0, h(a)))
    k.face('pietra', front, at(0, w, low(0, w) - .2), at(a, w, low(a, w) - .2), at(a, w, h(a)), at(0, w, h(0)))
    k.face('pietra', west, at(a, 0, low(a, 0) - .2), at(a, w, low(a, w) - .2), at(a, w, h(a)), at(a, 0, h(a)))
    k.face('pietra', east, at(0, 0, low(0, 0) - .2), at(0, w, low(0, w) - .2), at(0, w, h(0)), at(0, 0, h(0)))
  }

  // cornici spesse e chiare alle portefinestre del secondo piano
  const bays = [5.8, 9.55, 13.5, 17.65, 21.85, 26.15, 30.55]
  if (!mobile) for (let floor = 0; floor < inps.floors; floor++) {
    const y = slab(floor)
    for (const [i, s] of bays.entries()) {
      const window = middle.rows![floor][i] === 'W'
      const top = y + (floor === 0 ? 2.91 : 2.5), sill = y + (window ? .95 : .04)
      if (window && floor > 0) {
        for (const sign of [-1, 1]) {
          const x = s + .61 * sign
          quad('bianco', sign < 0 ? west : east, x, x, -.28, .034, sill, top)
          flat('bianco', x - .05, x + .05, sill, top + .07, .034)
        }
        flat('bianco', s - .56, s + .56, top, top + .07, .034)
      }
      const blind = Number(middle.rollers![floor][i]) / 9
      for (let h = top - .075; h > top - blind * (top - sill); h -= .075)
        flat('fuga', s - .59, s + .59, h, h + .018, -.26)
      for (let h = sill + .36; h < top - blind * (top - sill) - .04; h += .36)
        flat('legnoscuro', s - .57, s + .57, h, h + .038, -.281)
    }
  }
  const french = bays.slice(1, 6), low2 = slab(1) + .04, high2 = low2 + 2.5, jamb = .28, out = .13
  const flank = (s: number, sign: number, y0: number, y1: number) =>
    k.face('bianco', sign < 0 ? east : west, at(s, 0, y0), at(s, out, y0), at(s, out, y1), at(s, 0, y1))
  for (const s of french) {
    const w = 1.25 / 2
    flat('bianco', s - w - jamb, s - w, low2, high2 + jamb, out)
    flat('bianco', s + w, s + w + jamb, low2, high2 + jamb, out)
    flat('bianco', s - w, s + w, high2, high2 + jamb, out)
    if (mobile) continue
    flank(s - w - jamb, -1, low2, high2 + jamb)
    flank(s + w + jamb, 1, low2, high2 + jamb)
    k.face('bianco', [0, 1, 0], at(s - w - jamb, 0, high2 + jamb), at(s - w - jamb, out, high2 + jamb), at(s + w + jamb, out, high2 + jamb), at(s + w + jamb, 0, high2 + jamb))
    k.face('bianco', [0, -1, 0], at(s - w, out, high2), at(s - w, 0, high2), at(s + w, 0, high2), at(s + w, out, high2))
  }

  // balconi del secondo piano (soletta a 1,05 m, parapetto a 0,99): bordo alto sporco e colature
  for (const s of french) stain(s - 1.25, s + 1.25, 1.003, slab(1) + .72, .27, [.48, .32, .62, .2, .55, .28], .32)
  // sotto i davanzali del primo piano
  if (!mobile) for (const s of bays) for (const [c, h] of [[-.4, .55], [.35, .4]]) dirt.streak(at(s + c - .035, .01, first + .85), at(s + c + .035, .01, first + .85), at(s + c + .035, .01, first + .85 - h), at(s + c - .035, .01, first + .85 - h), front, 0, 1, .3)

  // balconi curvi che girano l'angolo, dal secondo al quarto piano: soletta, parapetto pieno, ringhiera scura
  const corner = (c: P2, along: P2, side: P2, outFront: P2, outSide: P2, reach: number, run: number, dep: number) => {
    const segments = mobile ? 2 : 3
    const a0 = Math.atan2(outFront[1], outFront[0])
    let a1 = Math.atan2(outSide[1], outSide[0]) - a0
    if (a1 > Math.PI) a1 -= 2 * Math.PI
    if (a1 < -Math.PI) a1 += 2 * Math.PI
    const q = (p: P2, y: number): P3 => [p[0], y, p[1]]
    const polyline: P2[] = [plus(c, scale(along, reach)), plus(plus(c, scale(along, reach)), scale(outFront, dep)), plus(c, scale(outFront, dep))]
    for (let i = 1; i <= segments; i++) { const t = a0 + a1 * i / segments; polyline.push([c[0] + Math.cos(t) * dep, c[1] + Math.sin(t) * dep]) }
    polyline.push(plus(plus(c, scale(side, run)), scale(outSide, dep)), plus(c, scale(side, run)))
    const around = (k0: number, y0: number, y1: number, m: string, sign = 1) => {
      const pts = polyline.map(p => plus(c, scale(sub(p, c), k0)))
      for (let i = 0; i < pts.length - 1; i++) {
        const mid = sub(plus(pts[i], pts[i + 1]), scale(c, 2))
        k.face(m, [mid[0] * sign, 0, mid[1] * sign], q(pts[i], y0), q(pts[i + 1], y0), q(pts[i + 1], y1), q(pts[i], y1))
      }
      return pts
    }
    for (let f = 1; f < inps.floors; f++) {
      const y = slab(f)
      const edge = around(1, y - .3, y + .02, 'balcone')
      for (let i = 0; i < edge.length - 1; i++) {
        k.face('balcone', [0, 1, 0], q(c, y + .02), q(edge[i], y + .02), q(edge[i + 1], y + .02))
        k.face('balcone', [0, -1, 0], q(c, y - .3), q(edge[i], y - .3), q(edge[i + 1], y - .3))
      }
      const outer = around(1 - .08 / dep, y + .02, y + .66, 'balcone')
      const inner = around(1 - .2 / dep, y + .02, y + .66, 'balcone', -1)
      for (let i = 0; i < outer.length - 1; i++) {
        const mid = sub(plus(outer[i], outer[i + 1]), scale(c, 2)), o: P3 = [mid[0], 0, mid[1]]
        k.face('balcone', [0, 1, 0], q(outer[i], y + .66), q(outer[i + 1], y + .66), q(inner[i + 1], y + .66), q(inner[i], y + .66))
        if (i > 0 && i < outer.length - 2) dirt.streak(q(outer[i], y + .64), q(outer[i + 1], y + .64), q(outer[i + 1], y + .3), q(outer[i], y + .3), o)
      }
      const rail = polyline.map(p => plus(c, scale(sub(p, c), 1 - .1 / dep)))
      for (let i = 0; i < rail.length - 1; i++) {
        const mid = sub(plus(rail[i], rail[i + 1]), scale(c, 2))
        k.face('ferro', [mid[0], 0, mid[1]], q(rail[i], y + .96), q(rail[i + 1], y + .96), q(rail[i + 1], y + 1), q(rail[i], y + 1))
      }
      if (!mobile) for (let i = 0; i < rail.length - 1; i++) {
        const [p, r] = [rail[i], rail[i + 1]], mid = sub(plus(p, r), scale(c, 2)), len = Math.hypot(r[0] - p[0], r[1] - p[1]), count = Math.max(1, Math.round(len / 1.1))
        for (let j = 0; j < count; j++) {
          const t = (j + .5) / count, h = .015 / len
          const [p0, p1] = [t - h, t + h].map(u => [p[0] + (r[0] - p[0]) * u, p[1] + (r[1] - p[1]) * u] as P2)
          k.face('ferro', [mid[0], 0, mid[1]], q(p0, y + .66), q(p1, y + .66), q(p1, y + .97), q(p0, y + .97))
        }
      }
    }
  }
  {
    const [e, w] = [ring[0], ring[3]]
    const alongE = unit(sub(ring[5], e)), alongW = unit(sub(ring[4], w))
    const sideE = unit(sub(ring[1], e)), sideW = unit(sub(ring[2], w))
    corner(e, alongE, sideE, n, [sideE[1], -sideE[0]], 3.4, 2.5, 1.45)
    corner(w, alongW, sideW, n, [-sideW[1], sideW[0]], 3.4, 2.5, 1.4)
  }

  if (mobile) for (const h of holes!) k.cap('cortile', h as P2[], eave + .07)

  // il generatore stende un cornicione chiaro al primo piano: in foto il travertino è liscio, lo copro del colore del muro
  {
    const turn = ring.reduce((t, q, i) => { const o = ring[(i + 1) % ring.length]; return t + q[0] * o[1] - o[0] * q[1] }, 0) > 0 ? 1 : -1
    ring.forEach((p, i) => {
      const o = ring[(i + 1) % ring.length], e = unit(sub(o, p)), out: P2 = [e[1] * turn, -e[0] * turn]
      const edge = (t: number, h: number): P3 => [p[0] + out[0] * h + (o[0] - p[0]) * t, 0, p[1] + out[1] * h + (o[1] - p[1]) * t]
      const [a0, a1, b0, b1] = [edge(0, .11), edge(1, .11), edge(0, 0), edge(1, 0)]
      k.face('muro', [out[0], 0, out[1]], [a0[0], first - .2, a0[2]], [a1[0], first - .2, a1[2]], [a1[0], first + .005, a1[2]], [a0[0], first + .005, a0[2]])
      k.face('muro', [0, 1, 0], [b0[0], first + .005, b0[2]], [b1[0], first + .005, b1[2]], [a1[0], first + .005, a1[2]], [a0[0], first + .005, a0[2]])
    })
  }

  // cornice scura sottile in cima, a 255,9
  k.band('ferro', ring, eave + attic - .28, eave + attic + .03, .1)

  const group = k.build({
    portico: stone('#a99d88'),
    giunto: smooth('#786d58'),
    fuga: smooth('#874632'),
    stecca: smooth('#666462'),
    maniglia: smooth('#b8b2a5'),
    balcone: smooth('#a89e8b'),
    muro: smooth('#b8ae97'),
    bianco: stone('#d9d0bc'),
    cortile: new THREE.MeshLambertMaterial({ color: 0x4b463f }),
    pietra: stone('#8e8570'),
    vano: new THREE.MeshLambertMaterial({ color: 0x4a443b }),
    ferro: new THREE.MeshLambertMaterial({ color: 0x2a2a2b, side: THREE.DoubleSide }),
    doga: paint(0x7d422b, 'smooth'),
    legno: paint(0x955134, 'smooth'),
    legnoscuro: paint(0x623625, 'smooth'),
    rullo: paint(0x373837, 'smooth'),
    vetro: paint(0x2b3840, 'smooth'),
  })
  if (!mobile) {
    // travertino a corsi: dove il muro è in vista, a pezzi fra le aperture
    const bottom = low(3, 0) - .3, ledge = slab(1) + .05, openings: Hole[] = []
    const pane = (s: number, width: number, y0: number, y1: number): Hole => [s - width, s + width, y0, y1]
    const windows = (list: number[]) => list.map(s => pane(s, .85, first + .83, first + (s === 2 || s === 35.85 ? 2.65 : 2.97)))
    const piece = ([s0, s1, y0, y1]: Hole) => courses.quad([at(s0, .012, y0), at(s1, .012, y0), at(s1, .012, y1), at(s0, .012, y1)], front, [[s0 / 4, y0 / 2.08], [s1 / 4, y0 / 2.08], [s1 / 4, y1 / 2.08], [s0 / 4, y1 / 2.08]])
    for (const hole of [...windows([2, 5.8]), pane(1.9, 1, 236.3, 238.7), pane(5.8, 1, 236.3, 238.7)]) openings.push(hole)
    pieces(0, a, bottom, ledge, openings).forEach(piece)
    pieces(a, b, 240.4, ledge, windows([9.55, 13.5, 17.65, 21.85, 26.15])).forEach(piece)
    pieces(b, 39, bottom, ledge, [...windows([30.55, 35.85]), pane(30.7, 1, 236.3, 238.7), pane(35.85, 1.1, bottom, 238.4)]).forEach(piece)
    // fronte del cornicione coperto
    for (const [s0, s1] of [[0, a], [a, b], [b, 39]]) courses.quad([at(s0, .115, first - .2), at(s1, .115, first - .2), at(s1, .115, first), at(s0, .115, first)], front, [[s0 / 4, (first - .2) / 2.08], [s1 / 4, (first - .2) / 2.08], [s1 / 4, first / 2.08], [s0 / 4, first / 2.08]])
    group.add(courses.mesh('corsi', courseMap(), 0x544a3c, .15))
    const bricks = new Decals()
    for (let floor = 1; floor < inps.floors; floor++) {
      const base = slab(floor), row = middle.rows![floor]
      const cuts = bays.map((s, i) => pane(s, .64, base + (row[i] === 'B' ? .04 : .95), base + 2.5))
      for (const [l, r, y, h] of pieces(4, 32.7, base, slab(floor + 1), cuts)) {
        const uv = (s: number, y: number): P2 => [s / (16 * .245), y / (16 * .075)]
        bricks.quad([at(l, .009, y), at(r, .009, y), at(r, .009, h), at(l, .009, h)], front, [uv(l, y), uv(r, y), uv(r, h), uv(l, h)])
      }
    }
    group.add(bricks.mesh('cotto', brickMap(), 0xad5243, .05))
  }
  group.add(dirt.mesh('sporco', streakMap(), 0x4a443c, .4))
  const zone = new THREE.Box3().setFromPoints(ring.flatMap(p => [new THREE.Vector3(p[0], level - 2, p[1]), new THREE.Vector3(p[0], eave + 4, p[1])]))
  // Without a range of their own the opaque meshes join those of the nearby places, which spares phones a dozen calls.
  for (const mesh of group.children) if (!mobile || mesh.name === 'sporco') Object.assign(mesh.userData, { zone, range: mobile ? 120 : 700 })
  return group
}
