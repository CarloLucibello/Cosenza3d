import { MeshoptSimplifier } from 'meshoptimizer'
import * as THREE from 'three'
import type { P3 } from './kit.ts'

// Figures modelled as fields: each piece says how far a point is from its surface, `fuse` melts them together, and the zero level becomes the mesh.
// It runs when the city is built, never in the game.
await MeshoptSimplifier.ready

/** Metres from the surface, negative inside. */
export type Campo = (x: number, y: number, z: number) => number

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const morbido = (a: number, b: number, k: number) => { const h = clamp(.5 + .5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h) }

/** Limb between two joints of different radius. `piatto` squeezes it along z. */
export function arto(a: P3, b: P3, r0: number, r1 = r0, piatto = 1): Campo {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], (b[2] - a[2]) / piatto], l = dx * dx + dy * dy + dz * dz || 1e-9
  return (x, y, z) => {
    const [px, py, pz] = [x - a[0], y - a[1], (z - a[2]) / piatto], t = clamp((px * dx + py * dy + pz * dz) / l)
    return (Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - r0 - (r1 - r0) * t) * Math.min(1, piatto)
  }
}
/** Ellipsoid turned about x, then y, then z (radians). */
export function uovo(c: P3, r: P3, gira: P3 = [0, 0, 0]): Campo {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...gira)).invert().elements, s = Math.min(...r)
  return (x, y, z) => {
    const [px, py, pz] = [x - c[0], y - c[1], z - c[2]]
    const u = (m[0] * px + m[4] * py + m[8] * pz) / r[0], v = (m[1] * px + m[5] * py + m[9] * pz) / r[1], w = (m[2] * px + m[6] * py + m[10] * pz) / r[2], q = Math.hypot(u, v, w)
    return (q - 1) * Math.max(s, q > 1e-6 ? q / Math.hypot(u / r[0], v / r[1], w / r[2]) * .9 : s)
  }
}
/** Box with rounded edges. */
export function blocco(c: P3, m: P3, tondo = .02, gira: P3 = [0, 0, 0]): Campo {
  const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...gira)).invert().elements
  return (x, y, z) => {
    const [px, py, pz] = [x - c[0], y - c[1], z - c[2]]
    const qx = Math.abs(e[0] * px + e[4] * py + e[8] * pz) - m[0] + tondo, qy = Math.abs(e[1] * px + e[5] * py + e[9] * pz) - m[1] + tondo, qz = Math.abs(e[2] * px + e[6] * py + e[10] * pz) - m[2] + tondo
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(0, Math.max(qx, qy, qz)) - tondo
  }
}
/** Melts the pieces together over `k` metres. */
export const fuse = (k: number, ...pezzi: Campo[]): Campo => (x, y, z) => { let d = pezzi[0](x, y, z); for (let i = 1; i < pezzi.length; i++) d = morbido(d, pezzi[i](x, y, z), k); return d }
export const insieme = (...pezzi: Campo[]): Campo => (x, y, z) => { let d = 1e9; for (const p of pezzi) d = Math.min(d, p(x, y, z)); return d }
/** Cuts `via` out of `da`, with an edge softened over `k` metres. */
export const togli = (da: Campo, via: Campo, k = .01): Campo => (x, y, z) => -morbido(-da(x, y, z), via(x, y, z), k)
/** Moves the surface in or out by `quanto(x,y,z)` metres: folds, hair, wear. */
export const mossa = (campo: Campo, quanto: Campo): Campo => (x, y, z) => { const d = campo(x, y, z); return Math.abs(d) > .12 ? d : d - quanto(x, y, z) }

export type Rilievo = { geometry: THREE.BufferGeometry, campo: Campo }

/** The zero level of a field inside a box, by surface nets with `passo` metres between the samples, then thinned to at most `triangoli`. */
export function scolpisci(campo: Campo, [x0, y0, z0]: P3, [x1, y1, z1]: P3, passo: number, triangoli: number, errore = .004): THREE.BufferGeometry {
  const nx = Math.ceil((x1 - x0) / passo) + 1, ny = Math.ceil((y1 - y0) / passo) + 1, nz = Math.ceil((z1 - z0) / passo) + 1, f = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  // Coarse blocks far from the surface are skipped: the fields never change faster than the distance does.
  const B = 4, lontano = passo * B * 1.8
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = campo(x0 + (i + B / 2) * passo, y0 + (j + B / 2) * passo, z0 + (k + B / 2) * passo), salta = Math.abs(c) > lontano
    for (let r = k; r < Math.min(nz, k + B); r++) for (let q = j; q < Math.min(ny, j + B); q++) for (let p = i; p < Math.min(nx, i + B); p++) f[at(p, q, r)] = salta ? c : campo(x0 + p * passo, y0 + q * passo, z0 + r * passo)
  }
  const cella = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], index: number[] = []
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0
    const v = (a: number) => f[at(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))]
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) {
      const p = v(a), q = v(a | b)
      if (p < 0 === q < 0) continue
      const t = p / (p - q)
      sx += (a & 1) + (b === 1 ? t : 0); sy += (a >> 1 & 1) + (b === 2 ? t : 0); sz += (a >> 2) + (b === 4 ? t : 0); n++
    }
    if (!n) continue
    cella[at(i, j, k)] = pos.length / 3
    pos.push(x0 + (i + sx / n) * passo, y0 + (j + sy / n) * passo, z0 + (k + sz / n) * passo)
  }
  const quad = (a: number, b: number, c: number, d: number, dentro: boolean) => { if (Math.min(a, b, c, d) < 0) return; index.push(...dentro ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const p = f[at(i, j, k)] < 0, c = (a: number, b: number, d: number) => cella[at(i - a, j - b, k - d)]
    if (p !== f[at(i + 1, j, k)] < 0) quad(c(0, 1, 1), c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), p)
    if (p !== f[at(i, j + 1, k)] < 0) quad(c(1, 0, 1), c(1, 0, 0), c(0, 0, 0), c(0, 0, 1), p)
    if (p !== f[at(i, j, k + 1)] < 0) quad(c(1, 1, 0), c(0, 1, 0), c(0, 0, 0), c(1, 0, 0), p)
  }
  const position = Float32Array.from(pos), normal = new Float32Array(pos.length), e = passo * .6, g3 = new THREE.Vector3()
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]]
    g3.set(campo(x + e, y, z) - campo(x - e, y, z), campo(x, y + e, z) - campo(x, y - e, z), campo(x, y, z + e) - campo(x, y, z - e)).normalize().toArray(normal, i)
  }
  let usati = Uint32Array.from(index)
  if (usati.length / 3 > triangoli) [usati] = MeshoptSimplifier.simplifyWithAttributes(usati, position, 3, normal, 3, [.03, .03, .03], null, Math.floor(triangoli) * 3, errore * 40, ['ErrorAbsolute']) as [Uint32Array<ArrayBuffer>, number]
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setIndex(new THREE.BufferAttribute(usati, 1))
  return g.toNonIndexed()
}

/** Weathering of a sculpture, baked in the vertices: the hollows are dark, what faces the sky takes the colour of the rain. */
export function patina(g: THREE.BufferGeometry, campo: Campo, base: number, cavo: number, pioggia: number, forza = 1) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), rgb = new Float32Array(3 * p.count), [b, c, r] = [base, cavo, pioggia].map(v => new THREE.Color(v)), t = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const [x, y, z, u, v, w] = [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)]
    let chiuso = 0
    for (const [q, peso] of [[.05, .5], [.12, .3], [.25, .2]]) chiuso += peso * clamp(1 - campo(x + u * q, y + v * q, z + w * q) / q)
    const riga = .5 + .5 * Math.sin(31 * x + 3 * Math.sin(4 * y)) * Math.sin(27 * z + 2.3 * y), cola = clamp(.15 + .75 * v + .35 * (riga - .5)) * forza
    t.copy(b).lerp(r, clamp(cola)).lerp(c, clamp(chiuso * 1.25)).toArray(rgb, 3 * i)
  }
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
  return g
}

/** Meshes that carry their own colours: they share the draw call of the other plain surfaces. */
export function statua(parti: THREE.BufferGeometry[], name: string) {
  const group = new THREE.Group(), material = new THREE.MeshLambertMaterial({ vertexColors: true })
  for (const g of parti) group.add(Object.assign(new THREE.Mesh(g, material), { name, castShadow: true, receiveShadow: true }))
  return group
}
