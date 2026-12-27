import type { Ground, Obstacle } from '../../geo.ts'
import { frame, type Frame, type Kit, type P2, type P3 } from '../kit.ts'

export type Site = { kit: Kit, track: Kit, obstacles: Obstacle[], ground: Ground, mobile: boolean }

/** Passenger building: u along its long axis towards north-west, v towards via Casali. Plan of the EUBUCCO outline 20988f. */
export const azimuth = 306.1
export const centre: P2 = [648.47, 153]
export const hall = frame(...centre, azimuth)
export const half = { u: 9.05, v: 6.4 }
/** Station grid coordinates of a point in the plan. */
export function local([x, z]: P2): P2 {
  const a = azimuth * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), dx = x - centre[0], dz = z - centre[1]
  return [dx * s - dz * c, dx * c + dz * s]
}

/** How much the platforms stand above the ground: about 25 cm over the rail heads. */
export const rise = .5
export const lerp = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
export const up: P3 = [0, 1, 0]
export const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c) }

/** One face of a rectangle in a frame: `at(t)` runs along the base line, `out` points away from the building. */
export type Side = { at: (t: number) => P2, out: P2 }
export function side(f: Frame, axis: 'u' | 'v', fixed: number, sign: 1 | -1): Side {
  const o = f.p2(0, 0), q = axis === 'u' ? f.p2(0, sign) : f.p2(sign, 0)
  return { at: t => axis === 'u' ? f.p2(t, fixed) : f.p2(fixed, t), out: [q[0] - o[0], q[1] - o[1]] }
}

export function panel(kit: Kit, m: string, s: Side, t0: number, t1: number, y0: number, y1: number, lift = .05) {
  kit.panel(m, s.at(t0), s.at(t1), y0, y1, s.out, lift)
}

/** Window with a white frame and sill, and a dark leaf: roller shutter or glass. */
export function window(kit: Kit, s: Side, t: number, w: number, y0: number, h: number, mobile = false) {
  panel(kit, 'white', s, t - w / 2 - .1, t + w / 2 + .1, y0 - .1, y0 + h + .09, .04)
  panel(kit, 'dark', s, t - w / 2, t + w / 2, y0, y0 + h, .07)
  if (!mobile) panel(kit, 'white', s, t - w / 2 - .17, t + w / 2 + .17, y0 - .2, y0 - .1, .13)
}

/** Double door with a grilled transom, in a pale surround. */
export function door(kit: Kit, s: Side, t: number, w: number, y0: number, h: number, mobile = false) {
  panel(kit, 'white', s, t - w / 2 - .12, t + w / 2 + .12, y0, y0 + h + .12, .04)
  panel(kit, 'dark', s, t - w / 2, t + w / 2, y0, y0 + h, .07)
  if (!mobile) panel(kit, 'white', s, t - w / 2, t + w / 2, y0 + h - .62, y0 + h - .56, .1)
}

/** Square post between two heights. */
export function post(s: Site, m: string, [x, z]: P2, size: number, y0: number, y1: number, solid = true, top = m) {
  const h = size / 2, r: P2[] = [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]]
  s.kit.walls(m, r, y0, y1); s.kit.cap(top, r, y1)
  if (solid) s.obstacles.push({ ring: r, top: y1 })
}

/** Prism with a flat top between two heights over a ring. */
export function slab(kit: Kit, m: string, r: P2[], y0: number, y1: number, roof = m) {
  kit.walls(m, r, y0, y1); kit.cap(roof, r, y1)
}
