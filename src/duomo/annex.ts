import * as THREE from 'three'
import { random } from '../geo.ts'
import { lift, planeHeight, roofBreaks, roofPlanes, roofTriangles, type RoofKind } from '../roofs.ts'
import { offset } from '../places/kit.ts'
import { Builder, type V3 } from './build.ts'
import type { G, Solid } from './church.ts'
import { annexLocal, clip, type Ring } from './plan.ts'

const PLASTER = [0xf3e2c4, 0xe3cfb6, 0xe5c58e, 0xf0dfc9, 0xdba482, 0xe8d3bb, 0xdcc9ad, 0xe9d9c0]
const BAY = 3.4

interface House { ring: Ring, kind: RoofKind, seed: number, ridge: number, tint?: number }

/** Plaster block with a pitched roof over any ring, built like the ordinary houses around it. */
function house(b: Builder, g: G, base: number, { ring, kind, seed, ridge, tint: own }: House): Solid {
  const rand = random(seed)
  const ys = ring.map(p => g(...p)), low = Math.min(...ys)
  const { planes, rise } = roofPlanes(ring, kind, .3, rand), eave = ridge - base - rise
  const wall = new THREE.Color([own ?? PLASTER[Math.floor(rand() * PLASTER.length)]][0]).multiplyScalar(.94 + rand() * .12)
  const tint: [number, number, number] = [wall.r, wall.g, wall.b]
  const bottom = low - 1, row = 1 - Math.floor(rand() * 8) / 8, side = Math.floor(rand() * 8) / 8
  const s = THREE.ShapeUtils.isClockWise(ring.map(p => new THREE.Vector2(...p))) ? -1 : 1
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % ring.length], len = Math.hypot(c[0] - a[0], c[1] - a[1])
    if (len < .5) return
    const bays = Math.max(1, Math.round(len / BAY)), out: V3 = [(c[1] - a[1]) * -s, 0, (a[0] - c[0]) * -s]
    const cuts = roofBreaks(a, c, planes)
    for (let k = 0; k < cuts.length - 1; k++) {
      const t0 = cuts[k], t1 = cuts[k + 1]
      if (t1 - t0 < 1e-3) continue
      const p = (t: number): [number, number] => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]
      const [p0, p1] = [p(t0), p(t1)], y0 = eave + lift(planes, p(t0 + (t1 - t0) * .001)), y1 = eave + lift(planes, p(t1 - (t1 - t0) * .001))
      const vv = (y: number) => row - (eave - y) / (BAY * 1.03 * 8)
      b.poly('plaster', out, [[p0[0], bottom, p0[1]], [p1[0], bottom, p1[1]], [p1[0], y1, p1[1]], [p0[0], y0, p0[1]]], tint,
        [[side + bays * t0 / 8, vv(bottom)], [side + bays * t1 / 8, vv(bottom)], [side + bays * t1 / 8, vv(y1)], [side + bays * t0 / 8, vv(y0)]])
    }
  })
  const k = .85 + rand() * .2
  for (const { plane, triangle } of roofTriangles(ring, [], planes))
    b.poly('roof', [0, 1, 0], triangle.map(([u, v]): V3 => [u, eave + planeHeight(plane, [u, v]), v]), [k, k * .98, k * .96])
  const [cu, cv] = [ring.reduce((t, p) => t + p[0], 0) / ring.length, ring.reduce((t, p) => t + p[1], 0) / ring.length]
  const spot: [number, number] = [cu + (rand() - .5) * 2, cv + (rand() - .5) * 3]
  if (rand() < .75) {
    const y = eave + lift(planes, spot) - .25
    b.box('wall', [spot[0] - .3, spot[0] + .3], [y, y + 1.5], [spot[1] - .3, spot[1] + .3], 0xd9c6ab)
    b.box('dark', [spot[0] - .34, spot[0] + .34], [y + 1.5, y + 1.62], [spot[1] - .34, spot[1] + .34], 0x4a3b33)
  }
  return { ring, top: eave + rise + 1.7 }
}

/** Draped floor over a quadrilateral, given in order around its contour. */
export function yard(b: Builder, g: G, [p0, p1, p2, p3]: [number, number][], tint: [number, number, number], step = 1.8) {
  const len = (a: [number, number], c: [number, number]) => Math.hypot(a[0] - c[0], a[1] - c[1])
  const nu = Math.max(1, Math.ceil(Math.max(len(p0, p1), len(p3, p2)) / step)), nv = Math.max(1, Math.ceil(Math.max(len(p1, p2), len(p0, p3)) / step))
  const at = (s: number, t: number): V3 => {
    const u = (1 - t) * ((1 - s) * p0[0] + s * p1[0]) + t * ((1 - s) * p3[0] + s * p2[0])
    const v = (1 - t) * ((1 - s) * p0[1] + s * p1[1]) + t * ((1 - s) * p3[1] + s * p2[1])
    return [u, g(u, v) + .05, v]
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const q = [at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv)]
    b.poly('slabs', [0, 1, 0], q, tint)
  }
}

/** Low rubble walls of the excavated courtyard, taller where they are still standing. */
function ruins(b: Builder, g: G, ring: Ring, edges: number[]): Solid {
  const inner = offset(ring, -.9)
  const top = (u: number, v: number) => g(u, v) + 3.2 + 2 * (.5 + .5 * Math.sin(u * .55 + v * .9))
  const tint: [number, number, number] = [.66, .6, .54]
  for (const i of edges) {
    const a = ring[i], c = ring[(i + 1) % ring.length], ia = inner[i], ic = inner[(i + 1) % ring.length]
    b.poly('stone', [(c[1] - a[1]), 0, -(c[0] - a[0])], [[a[0], g(...a) - .8, a[1]], [c[0], g(...c) - .8, c[1]], [c[0], top(...c), c[1]], [a[0], top(...a), a[1]]], tint)
    b.poly('stone', [-(c[1] - a[1]), 0, (c[0] - a[0])], [[ia[0], g(...ia) - .8, ia[1]], [ic[0], g(...ic) - .8, ic[1]], [ic[0], top(...ic), ic[1]], [ia[0], top(...ia), ia[1]]], [tint[0] * .9, tint[1] * .9, tint[2] * .9])
    b.poly('stone', [0, 1, 0], [[a[0], top(...a), a[1]], [c[0], top(...c), c[1]], [ic[0], top(...ic), ic[1]], [ia[0], top(...ia), ia[1]]], [tint[0] * 1.1, tint[1] * 1.08, tint[2] * 1.05])
  }
  return { ring, top: Math.max(...ring.map(p => top(...p))) + .6 }
}

// `ridge` is the absolute height of the roof ridge in the LiDAR.
export function addAnnex(b: Builder, g: G, base: number): Solid[] {
  const A = annexLocal
  const houses: House[] = [
    { ring: clip(A, 27.8, 45, 1, 24), kind: 'gable', seed: 11, ridge: 263.6 },
    { ring: clip(A, 27.8, 45, 24, 50), kind: 'gable', seed: 12, ridge: 264.0 },
    { ring: clip(A, 15.5, 27.9, 13, 22.3), kind: 'hip', seed: 13, ridge: 258.4 },
    { ring: clip(A, 12, 27, 34.2, 49), kind: 'gable', seed: 14, ridge: 262.3 },
    { ring: clip(A, 0, 20, 46.5, 62.8), kind: 'gable', seed: 15, ridge: 258.5, tint: 0xd29365 },
    { ring: clip(A, 0, 20, 62.8, 66.5), kind: 'gable', seed: 15, ridge: 259.8 },
    { ring: clip(A, 0, 20, 66.5, 80), kind: 'hip', seed: 16, ridge: 261.6 },
    { ring: [[13.6, -2.2], [28.3, -2.2], [27.78, 14.02], [15.63, 13.44], [15.63, 9.3], [13.5, 9.3]], kind: 'hip', seed: 17, ridge: 265.6 },
  ]
  const solids = houses.map(h => house(b, g, base, h))
  const court: Ring = [[13.56, -17.67], [24.66, -16.77], [24.97, -8.73], [28.59, -8.63], [28.3, -2.2], [13.6, -2.2]]
  const wall = ruins(b, g, court, [0, 1, 2, 3])
  solids.push({ ...wall, holes: [[[14.5, -16.6], [24, -15.8], [24.1, -9], [27.7, -9], [27.5, -2.2], [14.5, -2.2]]] })
  yard(b, g, [[14.4, -16.3], [24, -15.5], [24.1, -9.4], [14.4, -9.4]], [.24, .22, .19])
  yard(b, g, [[14.4, -9.4], [27.7, -9.4], [27.5, -3.1], [14.4, -3.1]], [.24, .22, .19])
  yard(b, g, [[12.7, 22.1], [26.8, 22.4], [25.8, 34.4], [11.9, 33.9]], [.34, .32, .29])
  return solids
}
