import * as THREE from 'three'
import { Builder, type V3 } from './build.ts'
import { FACADE } from './facade.ts'
import { front, frontV, type Ring } from './plan.ts'

export type G = (u: number, v: number) => number
export interface Solid { ring: Ring, top: number, holes?: Ring[] }

const N = FACADE.nave
// The roof behind the facade rises 1.5 m above its gable (LiDAR).
const NAVE = { eave: 17.95, apex: 19.65 }
const backV = (u: number) => frontV(u) + FACADE.thick / Math.cos(front.turn)
const aisleY = (u: number) => FACADE.aisle - .42 * (Math.abs(u) - N)
const grey = (k: number): [number, number, number] => [k, k * .97, k * .94]

export const TIB = { half: 5.9, cu: -1.1, cv: 16.4 }
// East end of the tall part of the right transept.
const STUB = 9.8
export const COLORS = { nave: 0xe6d1b1, trim: 0xf0e1c8, tiburio: 0xdcc2a6, tiburioTrim: 0xefd8b5, cornice: 0xd3ad82, window: 0x3a3330 }

/** Flat panel on a vertical wall, optionally round-headed. `at` is the wall point where along = 0. */
export function panel(b: Builder, kind: 'dark' | 'wall' | 'stone', at: [number, number], tangent: [number, number], normal: [number, number],
  along: number, half: number, y0: number, y1: number, arch: number, lift: number, tint: number | [number, number, number]) {
  const p = (s: number, y: number): V3 => [at[0] + tangent[0] * (along + s) + normal[0] * lift, y, at[1] + tangent[1] * (along + s) + normal[1] * lift]
  const pts = [p(-half, y0), p(half, y0)]
  if (arch > 0) for (let i = 0; i <= 8; i++) { const w = Math.PI * i / 8; pts.push(p(half * Math.cos(w), y1 - arch + arch * Math.sin(w))) }
  else pts.push(p(half, y1), p(-half, y1))
  b.poly(kind, [normal[0], 0, normal[1]], pts, tint)
}

const windowOn = (b: Builder, at: [number, number], tangent: [number, number], normal: [number, number], along: number, half: number, y0: number, y1: number) => {
  panel(b, 'wall', at, tangent, normal, along, half + .14, y0 - .12, y1 + .14, half + .14, .02, COLORS.trim)
  panel(b, 'dark', at, tangent, normal, along, half, y0, y1, half, .05, COLORS.window)
}

/** Hipped roof on an axis-aligned rectangle; a square gives a pyramid. */
export function hipRoof(b: Builder, [u0, u1, v0, v1]: [number, number, number, number], eave: number, rise: number, over: number, tint: number | [number, number, number]) {
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, wu = (u1 - u0) / 2, wv = (v1 - v0) / 2, s = Math.min(wu, wv), k = rise / s
  const ye = eave - k * over, top = eave + rise, Wu = wu + over, Wv = wv + over
  const c: V3[] = [[cu - Wu, ye, cv - Wv], [cu + Wu, ye, cv - Wv], [cu + Wu, ye, cv + Wv], [cu - Wu, ye, cv + Wv]]
  const long = wu > wv
  const r0: V3 = long ? [cu - (wu - s), top, cv] : [cu, top, cv - (wv - s)], r1: V3 = long ? [cu + (wu - s), top, cv] : [cu, top, cv + (wv - s)]
  const up: V3 = [0, 1, 0], flat = Math.abs(wu - wv) < 1e-6, hip = (...p: V3[]) => b.poly('roof', up, p, tint)
  if (flat) { for (let i = 0; i < 4; i++) hip(c[i], c[(i + 1) % 4], r0); return }
  if (long) { hip(c[0], c[1], r1, r0); hip(c[3], c[2], r1, r0); hip(c[0], c[3], r0); hip(c[1], c[2], r1) }
  else { hip(c[0], c[3], r1, r0); hip(c[1], c[2], r1, r0); hip(c[0], c[1], r0); hip(c[3], c[2], r1) }
}

/** Gabled roof with the ridge along v. Gable walls are drawn where `ends` says so. */
export function gableRoof(b: Builder, [u0, u1, v0, v1]: [number, number, number, number], eave: number, ridge: number, over: number, tint: number | [number, number, number], wall: number, ends: [boolean, boolean] = [true, true]) {
  const cu = (u0 + u1) / 2, k = (ridge - eave) / ((u1 - u0) / 2), ye = eave - k * over, Wu = (u1 - u0) / 2 + over
  const up: V3 = [0, 1, 0]
  for (const s of [-1, 1]) b.poly('roof', up, [[cu + s * Wu, ye, v0 - over], [cu, ridge, v0 - over], [cu, ridge, v1 + over], [cu + s * Wu, ye, v1 + over]], tint)
  ends.forEach((on, i) => { if (on) b.poly('wall', [0, 0, i ? 1 : -1], [[u0, eave, i ? v1 : v0], [u1, eave, i ? v1 : v0], [cu, ridge, i ? v1 : v0]], wall) })
}

/** Gabled roof with the ridge along u. */
function gableRoofU(b: Builder, [u0, u1, v0, v1]: [number, number, number, number], eave: number, ridge: number, over: number, tint: number | [number, number, number], wall: number) {
  const cv = (v0 + v1) / 2, k = (ridge - eave) / ((v1 - v0) / 2), ye = eave - k * over, Wv = (v1 - v0) / 2 + over
  const up: V3 = [0, 1, 0]
  for (const s of [-1, 1]) b.poly('roof', up, [[u0 - over, ye, cv + s * Wv], [u0 - over, ridge, cv], [u1 + over, ridge, cv], [u1 + over, ye, cv + s * Wv]], tint)
  for (const [u, s] of [[u0, -1], [u1, 1]] as const) b.poly('wall', [s, 0, 0], [[u, eave, v0], [u, eave, v1], [u, ridge, cv]], wall)
}

function nave(b: Builder, g: G) {
  const end = TIB.cv - TIB.half, roofK = (NAVE.apex - NAVE.eave) / N
  const ground = (u: number, v: number) => g(u, v) - .8

  b.walls('stone', [[11.6, -29.49], [11.68, -24.48], [13.22, -24.21], [13.56, -17.67], [13.5, 9.3]], ground, aisleY, grey(.74), { closed: false })
  b.walls('stone', [[-12.24, 9.3], [-11.77, -31.16]], ground, aisleY, grey(.78), { closed: false })
  for (const v of [-10, 2]) {
    const u = 13.56 - .06 * (v + 17.67) / 26.97
    panel(b, 'stone', [u, 0], [0, 1], [1, 0], v, .95, 4.4, 8.3, .95, .03, 0xa85f43)
    panel(b, 'dark', [u, 0], [0, 1], [1, 0], v, .55, 4.9, 8.0, .55, .06, COLORS.window)
  }

  const lean = (s: 1 | -1) => {
    const outer: [number, number][] = s > 0
      ? [[12.1, backV(12.1)], [12.18, -24.48], [13.72, -24.21], [14.06, -17.67], [14.0, 9.3]]
      : [[-12.74, 9.3], [-12.29, backV(-12.29)]]
    const ring: Ring = s > 0 ? [[N, backV(N)], ...outer, [N, 9.3]] : [[-N, backV(-N)], [-N, 9.3], ...outer]
    const pts = ring.map(([u, v]) => new THREE.Vector2(u, v))
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, []))
      b.poly('roof', [0, 1, 0], [i, j, k].map((n): V3 => [ring[n][0], aisleY(ring[n][0]), ring[n][1]]), grey(.86))
    b.walls('wall', outer, u => aisleY(u) - .24, aisleY, COLORS.trim, { closed: false })
  }
  lean(1); lean(-1)
  b.box('roof', [-.2, .2], [NAVE.apex - .12, NAVE.apex + .2], [backV(0), end], grey(.78))
  const xe = N + .6, ye = NAVE.eave - .6 * roofK
  b.poly('stone', [0, 0, -1], [[-xe, ye, backV(-xe)], [xe, ye, backV(xe)], [0, NAVE.apex, backV(0)]], [1.06, 1.05, 1.03])
  for (let v = -25; v <= 3; v += 5.6) {
    const u = -11.77 - .0116 * (v + 31.16)
    panel(b, 'wall', [u, 0], [0, 1], [-1, 0], v, .66, 3.9, 8.5, .66, .03, COLORS.trim)
    panel(b, 'dark', [u, 0], [0, 1], [-1, 0], v, .46, 4.3, 8.2, .46, .06, COLORS.window)
  }

  for (const s of [-1, 1] as const) {
    const u = s * N, a = backV(u), z = end
    b.poly('wall', [s, 0, 0], [[u, 12.3, a], [u, 12.3, z], [u, NAVE.eave, z], [u, NAVE.eave, a]], COLORS.nave)
    const bays = 11, from = a + .9, to = z - .9
    for (let k = 0; k <= bays; k++) {
      const v = from + (to - from) * k / bays
      b.box('wall', s > 0 ? [u, u + .16] : [u - .16, u], [12.6, NAVE.eave - .55], [v - .24, v + .24], COLORS.trim)
    }
    for (let k = 0; k < bays; k++) windowOn(b, [u, 0], [0, 1], [s, 0], from + (to - from) * (k + .5) / bays, .4, 14.4, 15.8)
    b.box('wall', s > 0 ? [u, u + .3] : [u - .3, u], [NAVE.eave - .65, NAVE.eave - .1], [a, z], COLORS.trim)
    for (let v = a + .5; v < z - .3; v += .72) b.box('dark', s > 0 ? [u + .3, u + .31] : [u - .31, u - .3], [NAVE.eave - .55, NAVE.eave - .25], [v, v + .34], COLORS.cornice)
    const x = s * (N + .6), y = NAVE.eave - .6 * roofK
    b.poly('wall', [s, 0, 0], [[x, y - .26, backV(x)], [x, y - .26, z], [x, y, z], [x, y, backV(x)]], COLORS.trim)
    b.poly('roof', [0, 1, 0], [[x, y, backV(x)], [0, NAVE.apex, backV(0)], [0, NAVE.apex, z], [x, y, z]], grey(1))
  }
}

function tiburio(b: Builder, g: G) {
  const { half, cu, cv } = TIB, base = 9, eave = 25.0, v0 = cv - half, v1 = cv + half
  const faces: { at: [number, number], t: [number, number], n: [number, number] }[] = [
    { at: [cu - half, 0], t: [0, 1], n: [-1, 0] }, { at: [cu + half, 0], t: [0, 1], n: [1, 0] },
    { at: [cu, v0], t: [1, 0], n: [0, -1] }, { at: [cu, v1], t: [1, 0], n: [0, 1] },
  ]
  b.walls('wall', [[cu - half, v0], [cu + half, v0], [cu + half, v1], [cu - half, v1]], (u, v) => Math.min(base, g(u, v) - .5), () => eave, COLORS.tiburio)
  for (const { at, t, n } of faces) {
    const c = n[0] ? cv : 0
    panel(b, 'wall', at, t, n, c, half - 1.2, 20.1, 23.4, 0, .04, COLORS.tiburioTrim)
    for (let k = 0; k < 4; k++) panel(b, 'dark', at, t, n, c + (k - 1.5) * 2.15, .68, 20.5, 23.1, .68, .09, COLORS.window)
    for (let k = 0; k < 5; k++) {
      const x = at[0] + t[0] * (c + (k - 2) * 2.15) + n[0] * .1, z = at[1] + t[1] * (c + (k - 2) * 2.15) + n[1] * .1
      const w = n[0] ? [.09, .11] : [.11, .09]
      b.box('wall', [x - w[0], x + w[0]], [20.2, 23.3], [z - w[1], z + w[1]], COLORS.tiburioTrim)
    }
    for (let k = 0; k < 22; k++) panel(b, 'dark', at, t, n, c + (k - 10.5) * .52, .13, 23.95, 24.35, 0, .51, COLORS.window)
  }
  for (const [y0, y1, o, col] of [[19.85, 20.1, .16, COLORS.tiburioTrim], [23.85, 24.45, .5, COLORS.cornice]] as const) {
    for (const s of [-1, 1]) {
      b.box('wall', s > 0 ? [cu + half, cu + half + o] : [cu - half - o, cu - half], [y0, y1], [v0 - o, v1 + o], col)
      b.box('wall', [cu - half, cu + half], [y0, y1], s > 0 ? [v1, v1 + o] : [v0 - o, v0], col)
    }
  }
  hipRoof(b, [cu - half - .1, cu + half + .1, v0 - .1, v1 + .1], eave, 3.4, .9, [1, 1, 1])
}

function transept(b: Builder, g: G) {
  const ground = (u: number, v: number) => g(u, v) - .8
  const hl = TIB.cu - TIB.half, hr = TIB.cu + TIB.half, high = 16.8, low = 10.4
  const left: Ring = [[-13.21, 9.29], [hl, 9.3], [hl, 21.6], [-9.15, 21.25], [-13.79, 21.02]]
  const stub: Ring = [[hr, 9.3], [STUB, 9.3], [STUB, 21.6], [hr, 21.6]]
  const right: Ring = [[STUB, 9.3], [15.63, 9.3], [15.63, 13.44], [15.44, 21.93], [STUB, 21.6]]
  b.walls('stone', left, ground, () => high, grey(.8))
  b.walls('stone', stub, ground, () => high, grey(.8))
  b.walls('stone', right, ground, () => low, grey(.8))
  gableRoofU(b, [-13.6, hl, 9.3, 21.5], high, 20.3, .45, grey(.92), COLORS.nave)
  gableRoofU(b, [hr, STUB, 9.3, 21.5], high, 20.3, .45, grey(.92), COLORS.nave)
  hipRoof(b, [STUB, 15.6, 9.3, 21.6], low, 2.6, .45, grey(.92))
  windowOn(b, [-13.5, 0], [0, 1], [-1, 0], 15.3, .75, 9.4, 13.5)
}

function rear(b: Builder, g: G) {
  const ground = (u: number, v: number) => g(u, v) - .8
  const ring: Ring = [[12.85, 21.78], [11.77, 33.95], [10.21, 33.87], [9.05, 44.13], [-9.32, 43.33], [-8.71, 37.26], [-.07, 37.92], [.24, 33.06], [-6.7, 32.69], [-9.16, 26.47], [-9.15, 21.25]]
  b.walls('stone', ring, ground, (_, v) => v > 36 ? 11.7 : 10.4, grey(.8))
  const [c0, c1] = [-8.8, 4.5]
  b.poly('wall', [-1, 0, 0], [[c0, 10.2, 21.6], [c0, 10.2, 33.4], [c0, 17.9, 33.4], [c0, 17.9, 21.6]], COLORS.nave)
  b.poly('wall', [1, 0, 0], [[c1, 12.2, 21.6], [c1, 12.2, 33.4], [c1, 17.9, 33.4], [c1, 17.9, 21.6]], COLORS.nave)
  b.poly('roof', [0, 1, 0], [[c1, 12.4, 21.6], [12.9, 10.4, 21.7], [12.1, 10.4, 33.5], [c1, 12.4, 33.4]], grey(.86))
  gableRoof(b, [c0, c1, 21.6, 33.4], 17.9, 20, .45, grey(.9), COLORS.nave, [false, true])
  hipRoof(b, [.2, 10.4, 33.4, 37.6], 11.2, 1.5, .4, grey(.88))
  hipRoof(b, [-9.3, 9.6, 37.5, 44.1], 11.7, 2.8, .45, grey(.9))
}

export function addChurch(b: Builder, g: G): Solid[] {
  nave(b, g)
  transept(b, g)
  tiburio(b, g)
  rear(b, g)
  const t = TIB.half + 1, aisleTop = FACADE.aisle + .2, hl = TIB.cu - TIB.half, hr = TIB.cu + TIB.half
  return [
    { ring: [[-6, frontV(-6)], [6, frontV(6)], [6, 9.3], [-6, 9.3]], top: NAVE.apex + .3 },
    { ring: [[-11.77, -31.16], [-6, frontV(-6)], [-6, 9.3], [-12.24, 9.3]], top: aisleTop },
    { ring: [[6, frontV(6)], [11.6, -29.49], [11.68, -24.48], [13.22, -24.21], [13.56, -17.67], [13.5, 9.3], [6, 9.3]], top: aisleTop },
    { ring: [[-13.21, 9.29], [hl, 9.3], [hl, 21.6], [-9.15, 21.25], [-13.79, 21.02]], top: 20.5 },
    { ring: [[hr, 9.3], [STUB, 9.3], [STUB, 21.6], [hr, 21.6]], top: 20.5 },
    { ring: [[STUB, 9.3], [15.63, 9.3], [15.63, 13.44], [15.44, 21.93], [STUB, 21.6]], top: 13.2 },
    { ring: [[TIB.cu - t, TIB.cv - t], [TIB.cu + t, TIB.cv - t], [TIB.cu + t, TIB.cv + t], [TIB.cu - t, TIB.cv + t]], top: 28.5 },
    { ring: [[-9.15, 21.25], [-9.16, 26.47], [-6.7, 32.69], [.2, 33.4], [4.5, 33.4], [4.5, 21.6]], top: 20.2 },
    { ring: [[4.5, 21.7], [12.85, 21.78], [12.2, 33.4], [4.5, 33.4]], top: 12.6 },
    { ring: [[.24, 33.06], [11.77, 33.95], [10.21, 33.87], [9.05, 44.13], [-9.32, 43.33], [-8.71, 37.26], [-.07, 37.92]], top: 14.7 },
  ]
}
