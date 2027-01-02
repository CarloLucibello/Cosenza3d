import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Obstacle } from '../geo.ts'
import { joinModels } from '../join.ts'
import { surface, tileTint, weather } from '../materials.ts'

export type P2 = [number, number]
export type P3 = [number, number, number]
type Height = number | ((x: number, z: number) => number)

const area = (r: P2[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
const at = (h: Height, x: number, z: number) => typeof h === 'number' ? h : h(x, z)

/** Build the collision plane from the same three vertices as the visible tread. */
export function treadTriangle(a: P3, b: P3, c: P3): Obstacle {
  const [x0, y0, z0] = a
  const n = THREE.Triangle.getNormal(new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(...c), new THREE.Vector3())
  if (Math.abs(n.y) < 1e-6) throw new Error('Superficie pedonale verticale o degenere')
  const tread = (x: number, z: number) => y0 - ((x - x0) * n.x + (z - z0) * n.z) / n.y
  return { ring: [a, b, c].map(([x, , z]) => [x, z]), top: Math.max(y0, b[1], c[1]), tread }
}

/** Point `s` metres along a wall from a to b. */
export const along = (a: P2, b: P2, s: number): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l] }
/** Unit vector pointing away from the wall, on the left of a to b in the x, z plane, or on the right with `flip` -1. */
export const away = (a: P2, b: P2, flip = 1): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l * flip, (a[0] - b[0]) / l * flip] }
/** Azimuth of a direction, as `frame` wants it. */
export const azimuth = (out: P2) => Math.atan2(out[0], -out[1]) * 180 / Math.PI

/** Local frame: u along the azimuth direction (degrees clockwise from north), v to its right. */
export function frame(x: number, z: number, azimuth: number) {
  const a = azimuth * Math.PI / 180, s = Math.sin(a), c = Math.cos(a)
  const p2 = (u: number, v: number): P2 => [x + s * u + c * v, z - c * u + s * v]
  const p3 = (u: number, y: number, v: number): P3 => { const [px, pz] = p2(u, v); return [px, y, pz] }
  const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [p2(u0, v0), p2(u1, v0), p2(u1, v1), p2(u0, v1)]
  // Maps a geometry modelled with +X = v, +Y = up, +Z = -u.
  const matrix = (u: number, y: number, v: number) => new THREE.Matrix4().makeRotationY(-a).setPosition(...p3(u, y, v))
  return { p2, p3, rect, matrix }
}
export type Frame = ReturnType<typeof frame>

/** Materials matching the ordinary houses: aged tiles, stone or plaster, or a clean `smooth` one for metal, glass and openings.
 *  `tiles` takes the colour the roof has in photographs, `roof` a tint that the clay of the texture turns orange. */
export function paint(color: number, finish: 'plaster' | 'stone' | 'roof' | 'tiles' | 'smooth' = 'plaster') {
  if (finish === 'tiles') return weather(new THREE.MeshLambertMaterial({ color: tileTint(new THREE.Color(color)), map: surface('roof') }), 'tiles')
  const map = finish === 'stone' || finish === 'roof' ? surface(finish) : null
  const material = new THREE.MeshLambertMaterial({ color, map })
  return finish === 'smooth' ? material : weather(material, finish === 'roof' ? 'tiles' : 'plaster')
}

export class Kit {
  private parts = new Map<string, THREE.BufferGeometry[]>()
  private loose = new Map<string, number[]>()

  /** Counter-clockwise seen from outside. */
  tri(m: string, a: P3, b: P3, c: P3) {
    if (!this.loose.has(m)) this.loose.set(m, [])
    this.loose.get(m)!.push(...a, ...b, ...c)
  }
  quad(m: string, a: P3, b: P3, c: P3, d: P3) { this.tri(m, a, b, c); this.tri(m, a, c, d) }
  /** Triangle or quad turned so that its normal has a positive component along `out`. */
  face(m: string, out: P3, ...p: P3[]) {
    const [a, b, c] = p.map(q => new THREE.Vector3(...q))
    const flip = b.sub(a).cross(c.sub(a)).dot(new THREE.Vector3(...out)) < 0
    const q = flip ? [...p].reverse() : p
    for (let i = 1; i < q.length - 1; i++) this.tri(m, q[0], q[i], q[i + 1])
  }
  walkable(m: string, obstacles: Obstacle[], a: P3, b: P3, c: P3) {
    obstacles.push(treadTriangle(a, b, c))
    this.face(m, [0, 1, 0], a, b, c)
  }
  /** Any Three.js geometry, optionally smooth shaded. */
  add(m: string, geometry: THREE.BufferGeometry, matrix?: THREE.Matrix4) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    if (matrix) g.applyMatrix4(matrix)
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    if (!this.parts.has(m)) this.parts.set(m, [])
    this.parts.get(m)!.push(g)
  }
  /** Vertical walls around a ring, facing outwards, or inwards for a courtyard. */
  walls(m: string, ring: P2[], bottom: Height, top: Height, courtyard = false) {
    const s = (area(ring) > 0 ? 1 : -1) * (courtyard ? -1 : 1)
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]
      this.wall(m, a, b, bottom, top, s)
    })
  }
  wall(m: string, a: P2, b: P2, bottom: Height, top: Height, s: number) {
    const out: P3 = [(b[1] - a[1]) * s, 0, (a[0] - b[0]) * s]
    this.face(m, out, [a[0], at(bottom, ...a), a[1]], [b[0], at(bottom, ...b), b[1]], [b[0], at(top, ...b), b[1]], [a[0], at(top, ...a), a[1]])
  }
  /** Horizontal polygon, facing up unless `down`. */
  cap(m: string, ring: P2[], y: number, holes: P2[][] = [], down = false) {
    const v = (r: P2[]) => r.map(p => new THREE.Vector2(...p)), all = [...ring, ...holes.flat()]
    for (const t of THREE.ShapeUtils.triangulateShape(v(ring), holes.map(v)))
      this.face(m, [0, down ? -1 : 1, 0], ...t.map((i): P3 => [all[i][0], y, all[i][1]]))
  }
  /** Closed solid: walls and top. Use a ground-based bottom for foundations. */
  prism(m: string, ring: P2[], bottom: Height, top: number, capMaterial = m) {
    this.walls(m, ring, bottom, top); this.cap(capMaterial, ring, top)
  }
  /** Projecting band, for cornices and string courses. The ring is expanded by `out` metres. */
  band(m: string, ring: P2[], y0: number, y1: number, out: number) {
    const r = offset(ring, out)
    this.walls(m, r, y0, y1); this.cap(m, r, y1, [ring]); this.cap(m, r, y0, [ring], true)
  }
  /** Pitched roof on a frame rectangle with the ridge along u. hip0/hip1 shorten the ridge at each end; zero gives a gable wall of `wall`. */
  roof(m: string, wall: string, f: Frame, [u0, u1, v0, v1]: [number, number, number, number], eave: number, ridge: number, { hip0 = 0, hip1 = 0, over = 0.35, ridgeV = (v0 + v1) / 2 } = {}) {
    const slope = (ridge - eave) / Math.max(ridgeV - v0, v1 - ridgeV), drop = slope * over
    const U0 = u0 - over, U1 = u1 + over, V0 = v0 - over, V1 = v1 + over, e = eave - drop
    const r0 = f.p3(hip0 ? u0 + hip0 : U0, ridge, ridgeV), r1 = f.p3(hip1 ? u1 - hip1 : U1, ridge, ridgeV)
    const c = [f.p3(U0, e, V0), f.p3(U1, e, V0), f.p3(U1, e, V1), f.p3(U0, e, V1)], up: P3 = [0, 1, 0]
    this.face(m, up, c[0], c[1], r1, r0); this.face(m, up, c[3], c[2], r1, r0)
    const end = (hip: number, u: number, a: P3, b: P3, r: P3, s: number) => {
      if (hip) return this.face(m, up, a, b, r)
      const o = f.p3(s, 0, 0), z = f.p3(0, 0, 0)
      this.face(wall, [o[0] - z[0], 0, o[2] - z[2]], f.p3(u, eave, v0), f.p3(u, eave, v1), f.p3(u, ridge, ridgeV))
    }
    end(hip0, u0, c[0], c[3], r0, -1); end(hip1, u1, c[1], c[2], r1, 1)
    const under: P3 = [0, -1, 0]
    this.face(m, under, c[0], c[1], r1, r0); this.face(m, under, c[3], c[2], r1, r0)
  }
  /** Flat panel on a wall, from a to b along the wall base line. Arched when `arch` > 0 (rise in metres). */
  panel(m: string, a: P2, b: P2, y0: number, y1: number, out: P2, lift = 0.06, arch = 0) {
    const l = Math.hypot(...out), n = [out[0] / l * lift, out[1] / l * lift]
    const p = (t: number, y: number): P3 => [a[0] + (b[0] - a[0]) * t + n[0], y, a[1] + (b[1] - a[1]) * t + n[1]]
    const top: P3[] = arch ? Array.from({ length: 9 }, (_, i) => { const w = Math.PI * i / 8; return p((1 + Math.cos(w)) / 2, y1 - arch + arch * Math.sin(w)) }) : [p(1, y1), p(0, y1)]
    this.face(m, [out[0], 0, out[1]], p(0, y0), p(1, y0), ...top)
  }
  build(materials: Record<string, THREE.Material>) {
    const group = new THREE.Group()
    for (const m of new Set([...this.parts.keys(), ...this.loose.keys()])) {
      const list = this.parts.get(m) ?? [], l = this.loose.get(m)
      if (l) {
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); g.computeVertexNormals(); list.push(g)
      }
      if (!materials[m]) throw new Error(`Materiale mancante: ${m}`)
      const mesh = new THREE.Mesh(drape(mergeGeometries(list)), materials[m])
      mesh.name = m; mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
}

/** Texture coordinates for surface(): u along the eaves, v up the slope, so that tiles and courses follow any orientation. */
function drape(g: THREE.BufferGeometry, repeat = 4.8) {
  const p = g.getAttribute('position'), uv = new Float32Array(p.count * 2)
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < p.count; i += 3) {
    const q = [a, b, c].map((v, j) => v.fromBufferAttribute(p, i + j))
    n.subVectors(b, a).cross(t.subVectors(c, a)).normalize()
    t.crossVectors(up, n)
    if (t.lengthSq() < 1e-6) t.set(1, 0, 0)
    t.normalize(); n.cross(t)
    q.forEach((v, j) => { uv[2 * (i + j)] = v.dot(t) / repeat; uv[2 * (i + j) + 1] = v.dot(n) / repeat })
  }
  return g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

/** Shows a model only within `range` metres. Its meshes that look alike are joined first: a mesh with a range of its own is a draw call of its own. */
export function nearby(object: THREE.Object3D, range: number) {
  const { parent } = object, scene = new THREE.Group().add(object)
  joinModels(scene, Infinity)
  for (const mesh of scene.children.filter(o => o !== object)) object.add(mesh)
  object.traverse(o => { if (o instanceof THREE.Mesh) o.userData.range = range })
  if (parent) parent.add(object)
  else object.removeFromParent()
}

/** Offsets a simple ring outwards (positive) or inwards (negative), mitred corners. */
export function offset(ring: P2[], d: number): P2[] {
  const s = area(ring) > 0 ? 1 : -1, n = ring.length
  const normal = (a: P2, b: P2): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l * s, (a[0] - b[0]) / l * s] }
  return ring.map((p, i) => {
    const a = normal(ring[(i + n - 1) % n], p), b = normal(p, ring[(i + 1) % n])
    const k = d / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1])
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k]
  })
}
