import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import { frame, type Frame, type Kit, type P2, type P3 } from '../kit.ts'

/** Station grid: u runs along the tracks towards north-north-west, v towards the Crati. Fits the canopies surveyed in OSM. */
export const azimuth = 347
export const station = frame(0, -3250, azimuth)
export const uv = (u: number, v: number): P2 => station.p2(u, v)
export const ring = (points: [number, number][]) => points.map(p => uv(...p))
export const point = (u: number, y: number, v: number): P3 => station.p3(u, y, v)
export const local = (x: number, z: number): [number, number] => {
  const a = azimuth * Math.PI / 180, s = Math.sin(a), c = Math.cos(a)
  return [s * x - c * (z + 3250), c * x + s * (z + 3250)]
}

export const deck = 201.5 // upper forecourt and hall floor
export const quay = 201.3 // platform surface

export type Site = { kit: Kit, near: Kit, obstacles: Obstacle[], mobile: boolean }

export const area = (r: P2[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
/** Unit normal of edge a-b pointing out of a ring with the given signed area. */
export const outward = (a: P2, b: P2, sign: number): P2 => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = sign > 0 ? 1 : -1
  return [(b[1] - a[1]) / l * s, (a[0] - b[0]) / l * s]
}
export const lerp = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

export function solid(kit: Kit, m: string, r: P2[], y0: number, y1: number, roof = m, under?: string) {
  kit.walls(m, r, y0, y1); kit.cap(roof, r, y1)
  if (under) kit.cap(under, r, y0, [], true)
}

/** Box in the station grid. */
export function box(kit: Kit, m: string, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, roof = m, under?: string) {
  solid(kit, m, station.rect(u0, u1, v0, v1), y0, y1, roof, under)
}

export function cylinder(kit: Kit, m: string, at: P2, radius: number, y0: number, y1: number, sides = 14, roof = m) {
  const g = new THREE.CylinderGeometry(radius, radius, y1 - y0, sides, 1, true)
  kit.add(m, g, new THREE.Matrix4().makeTranslation(at[0], (y0 + y1) / 2, at[1]))
  // CylinderGeometry starts at +z and turns towards +x.
  const top = Array.from({ length: sides }, (_, i): P2 => [at[0] + radius * Math.sin(i / sides * 2 * Math.PI), at[1] + radius * Math.cos(i / sides * 2 * Math.PI)])
  kit.cap(roof, top, y1)
  return top
}

/** A rectangular volume of the complex, with its own slight turn from the station grid. */
export type Block = { f: Frame, du: number, dv: number }
export function block(u: number, v: number, du: number, dv: number, turn = 0): Block {
  const [x, z] = uv(u, v)
  return { f: frame(x, z, azimuth + turn), du, dv }
}
export const corners = (b: Block, grow = 0) => b.f.rect(-b.du / 2 - grow, b.du / 2 + grow, -b.dv / 2 - grow, b.dv / 2 + grow)

/** Face 0 looks along +u, 1 along +v, 2 along -u, 3 along -v. t runs along the face, d outwards from it. */
export function side(b: Block, i: number) {
  const at = (t: number, d: number): P2 => i === 0 ? b.f.p2(b.du / 2 + d, t) : i === 1 ? b.f.p2(-t, b.dv / 2 + d)
    : i === 2 ? b.f.p2(-b.du / 2 - d, -t) : b.f.p2(t, -b.dv / 2 - d)
  const o = at(0, 0), n = at(0, 1), out: P2 = [n[0] - o[0], n[1] - o[1]]
  return { at, out, width: i % 2 ? b.du : b.dv }
}
export type Side = ReturnType<typeof side>

/** Flat panel on a face, d metres proud of it. */
export function skin(kit: Kit, m: string, s: Side, t0: number, t1: number, y0: number, y1: number, d = .06) {
  kit.face(m, [s.out[0], 0, s.out[1]], pt(s.at(t0, d), y0), pt(s.at(t1, d), y0), pt(s.at(t1, d), y1), pt(s.at(t0, d), y1))
}
/** Box standing out of a face from d0 to d1, without its back. */
export function bay(kit: Kit, m: string, s: Side, t0: number, t1: number, y0: number, y1: number, d0: number, d1: number) {
  const a = s.at(t0, d0), b = s.at(t1, d0), c = s.at(t1, d1), d = s.at(t0, d1)
  skin(kit, m, s, t0, t1, y0, y1, d1)
  const along: P2 = [b[0] - a[0], b[1] - a[1]]
  kit.face(m, [-along[0], 0, -along[1]], pt(a, y0), pt(d, y0), pt(d, y1), pt(a, y1))
  kit.face(m, [along[0], 0, along[1]], pt(b, y0), pt(c, y0), pt(c, y1), pt(b, y1))
  kit.face(m, [0, 1, 0], pt(a, y1), pt(b, y1), pt(c, y1), pt(d, y1))
  kit.face(m, [0, -1, 0], pt(a, y0), pt(b, y0), pt(c, y0), pt(d, y0))
}
export const pt = (p: P2, y: number): P3 => [p[0], y, p[1]]

/** Thin bar between two points, seen from both sides and from above. */
export function bar(kit: Kit, m: string, a: P3, b: P3, thick: number) {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz)
  const h = thick / 2, n: P3 = l > .01 ? [-dz / l * h, 0, dx / l * h] : [h, 0, 0]
  const A: P3 = [a[0], a[1] - h, a[2]], B: P3 = [b[0], b[1] - h, b[2]], C: P3 = [b[0], b[1] + h, b[2]], D: P3 = [a[0], a[1] + h, a[2]]
  if (l > .01) {
    kit.face(m, n, A, B, C, D); kit.face(m, [-n[0], 0, -n[2]], A, B, C, D)
    kit.face(m, [0, 1, 0], [D[0] + n[0], D[1], D[2] + n[2]], [C[0] + n[0], C[1], C[2] + n[2]], [C[0] - n[0], C[1], C[2] - n[2]], [D[0] - n[0], D[1], D[2] - n[2]])
  } else {
    // Upright bar: a square section.
    const q = [[h, h], [-h, h], [-h, -h], [h, -h]].map(([x, z]) => [x + a[0], z + a[2]] as P2)
    kit.walls(m, q, a[1], b[1])
  }
}
