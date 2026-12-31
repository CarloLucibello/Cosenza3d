import type { Ground } from '../../geo.ts'
import { accendi } from '../../lampade.ts'
import { frame, offset, type P2, type P3 } from '../kit.ts'
import { lines } from './stazione-casali-binari.ts'
import { azimuth, door, half, hall, lerp, local, panel, post, rise, side, slab, smooth, up, window, type Site } from './stazione-casali-comune.ts'

// Roof from the 2011 LiDAR: eaves 8 m above the ground, ridge 10.7 m, hips at both ends. Plan from the EUBUCCO outline.
export const eave = 260.2, ridge = 262.9
/** Bays of the long facades: the four upper windows and the four doors below them line up on the track side (photos of 2013 and 2014). */
const bays = [5.9, 1.95, -1.95, -5.9]
const canopyDepth = 1.7
const unit = (dx: number, dz: number): P3 => [dx, 0, dz]
const origin = hall.p2(0, 0)
/** Directions of the station grid in the plan: towards north-west (u) and towards via Casali (v). */
const dirU = unit(hall.p2(1, 0)[0] - origin[0], hall.p2(1, 0)[1] - origin[1]), dirV = unit(hall.p2(0, 1)[0] - origin[0], hall.p2(0, 1)[1] - origin[1])
const flip = (d: P3): P3 => [-d[0], 0, -d[2]]

export const levels = (ground: Ground) => {
  const floor = ground(...hall.p2(0, -7)) + rise + .05
  return { floor, upper: floor + 3.9, soffit: floor + 3.75 }
}

/** Where a track lies across the station grid at a given u: the v of the line, null beyond its ends. */
export function lateral(line: P2[], u: number) {
  const q = line.map(local)
  for (let i = 1; i < q.length; i++) {
    const [ua, va] = q[i - 1], [ub, vb] = q[i]
    if ((ua - u) * (ub - u) <= 0 && ua !== ub) return va + (vb - va) * (u - ua) / (ub - ua)
  }
  return null
}
const across = (line: P2[], u: number) => lateral(line, u) ?? lateral(line, Math.sign(u) * 40)!

export function building(s: Site) {
  const { kit, obstacles, ground, mobile } = s, f = hall, { floor, upper, soffit } = levels(ground)
  const ring = f.rect(-half.u, half.u, -half.v, half.v), base = (x: number, z: number) => ground(x, z) - .6
  kit.walls('plaster', ring, base, eave)
  kit.walls('grey', offset(ring, .02), base, floor + .45); kit.band('grey', ring, floor + .45, floor + .55, .03)
  kit.band('white', ring, eave - .55, eave - .15, .1)
  if (!mobile) kit.band('white', ring, upper - .12, upper + .12, .05)
  kit.roof('roof', 'plaster', f, [-half.u, half.u, -half.v, half.v], eave, ridge, { hip0: 5.3, hip1: 5.3, over: .5 })

  const track = side(f, 'u', -half.v, -1), road = side(f, 'u', half.v, 1), northwest = side(f, 'v', half.u, 1), southeast = side(f, 'v', -half.u, -1)
  const sill = upper + .9
  for (const t of bays) {
    window(kit, track, t, 1, sill, 1.65, mobile); window(kit, road, t, 1, sill, 1.65, mobile)
    door(kit, track, t, 1.25, floor, 2.5, mobile)
  }
  // The side towards via Casali is not in any photo: two doors and two windows in the same rhythm.
  for (const t of [1.95, -1.95]) door(kit, road, t, 1.25, floor, 2.5, mobile)
  for (const t of [5.9, -5.9]) window(kit, road, t, 1, floor + 1, 1.5, mobile)
  for (const e of [northwest, southeast]) { window(kit, e, 0, .9, sill, 1.6, mobile); window(kit, e, 0, .9, floor + 1, 1.4, mobile) }
  // Notice board and electric cabinet between the doors on the platform side.
  panel(kit, 'white', track, -.45, .45, floor + 1, floor + 2.2, .06); panel(kit, 'dark', track, -.4, .4, floor + 1.05, floor + 2.15, .08)
  panel(kit, 'grey', track, 3.6, 4.3, floor + 1.15, floor + 2.1, .07)
  // Drainpipes at the corners, and two benches against the facade under the canopy.
  for (const [u, v] of [[-half.u + .15, -half.v - .06], [half.u - .15, -half.v - .06]] as const) { const p = f.p2(u, v); post(s, 'dark', p, .1, ground(...p) + rise, eave - .2, false) }
  if (!mobile) for (const t of [3.95, 0]) {
    const seat = f.rect(t - .9, t + .9, -half.v - .65, -half.v - .15)
    slab(kit, 'dark', seat, floor + .38, floor + .5)
    slab(kit, 'dark', f.rect(t - .9, t + .9, -half.v - .2, -half.v - .15), floor + .5, floor + 1.05)
    obstacles.push({ ring: seat, top: floor + .5 })
  }
  obstacles.push({ ring, top: ridge })

  // Steel canopy along the whole platform side, on four slim columns.
  const u0 = -half.u - .35, u1 = half.u + .35, out = -half.v - canopyDepth, high = soffit + .55, low = soffit + .32
  kit.face('grey', up, f.p3(u0, high, -half.v), f.p3(u1, high, -half.v), f.p3(u1, low, out), f.p3(u0, low, out))
  kit.face('dark', [0, -1, 0], f.p3(u0, soffit, -half.v), f.p3(u1, soffit, -half.v), f.p3(u1, soffit, out), f.p3(u0, soffit, out))
  kit.face('white', flip(dirV), f.p3(u0, soffit - .05, out), f.p3(u1, soffit - .05, out), f.p3(u1, low, out), f.p3(u0, low, out))
  for (const [u, d] of [[u0, -1], [u1, 1]] as const)
    kit.face('white', d < 0 ? flip(dirU) : dirU, f.p3(u, soffit - .05, -half.v), f.p3(u, soffit - .05, out), f.p3(u, low, out), f.p3(u, high, -half.v))
  obstacles.push({ ring: f.rect(u0, u1, out, -half.v), top: high, overhead: true })
  for (const t of [8.4, 3.1, -2.2, -7.5]) {
    const p = f.p2(t, out + .12)
    post(s, 'dark', p, .16, ground(...p) + rise - .1, soffit)
  }
}

/** Walkable slab between two edges given as station-grid v of u. Both ends and the sides facing a track are closed. */
function platform(s: Site, u0: number, u1: number, ne: (u: number) => number, sw: (u: number) => number, sides: { ne: boolean }) {
  const { kit, obstacles, ground, mobile } = s, f = hall, n = Math.ceil((u1 - u0) / (mobile ? 14 : 6))
  const us = Array.from({ length: n + 1 }, (_, k) => u0 + (u1 - u0) * k / n)
  const A = us.map(u => f.p2(u, ne(u))), B = us.map(u => f.p2(u, sw(u)))
  // One height per cross-section, so that the strips lie on the surface.
  const y = us.map((u, k) => ground(...lerp(A[k], B[k], .5)) + rise)
  const top = (p: P2, k: number): P3 => [p[0], y[k], p[1]], foot = (p: P2, k: number): P3 => [p[0], y[k] - rise - .35, p[1]]
  for (let k = 0; k < n; k++) {
    kit.face('grey', up, top(A[k], k), top(A[k + 1], k + 1), top(B[k + 1], k + 1), top(B[k], k))
    kit.face('grey', flip(dirV), top(B[k], k), top(B[k + 1], k + 1), foot(B[k + 1], k + 1), foot(B[k], k))
    if (sides.ne) kit.face('grey', dirV, top(A[k], k), top(A[k + 1], k + 1), foot(A[k + 1], k + 1), foot(A[k], k))
  }
  // Faded yellow strip along the edges beside the tracks, 0.5 to 0.8 m from the edge.
  const strip = (from: P2[], to: P2[]) => {
    const at = (k: number, d: number): P3 => {
      const w = Math.hypot(to[k][0] - from[k][0], to[k][1] - from[k][1]), p = lerp(from[k], to[k], d / w)
      return [p[0], y[k] + .03, p[1]]
    }
    for (let k = 0; k < n; k++) kit.face('plaster', up, at(k, .5), at(k + 1, .5), at(k + 1, .8), at(k, .8))
  }
  strip(B, A); if (sides.ne) strip(A, B)
  kit.face('grey', flip(dirU), top(A[0], 0), top(B[0], 0), foot(B[0], 0), foot(A[0], 0))
  kit.face('grey', dirU, top(A[n], n), top(B[n], n), foot(B[n], n), foot(A[n], n))
  const ring = [...A, ...B.reverse()]
  obstacles.push({ ring, top: Math.max(...y), tread: (x: number, z: number) => ground(x, z) + rise })
}

const ahead = (u: number) => across(lines.binario1, u), second = (u: number) => across(lines.binario2, u)
/** Platform edge from the axis of the nearest track: 1.45 m from it. */
const clearance = 1.45
const platformAt = {
  /** Between the building and track 1, widening a little away from the facade. */
  building: { u: [-28, 34] as const, ne: (u: number) => -half.v + .05 + .8 * smooth((Math.abs(u) - 9.5) / 14), sw: (u: number) => ahead(u) + clearance },
  /** Island between tracks 1 and 2: OSM way 184299826. */
  island: { u: [-33, 33] as const, ne: (u: number) => ahead(u) - clearance, sw: (u: number) => second(u) + clearance },
}
export const islandLine = (u: number) => (platformAt.island.ne(u) + platformAt.island.sw(u)) / 2

export function platforms(s: Site) {
  const { kit, ground, mobile } = s, f = hall
  platform(s, ...platformAt.building.u, platformAt.building.ne, platformAt.building.sw, { ne: false })
  platform(s, ...platformAt.island.u, platformAt.island.ne, platformAt.island.sw, { ne: true })
  // Lamp posts down the island: white concrete poles with a long head, as in the photos.
  const head = ([x, z]: P2, y: number) => slab(kit, 'dark', frame(x, z, azimuth).rect(-.55, .55, -.14, .14), y, y + .16)
  for (const u of mobile ? [-20, 0, 20] : [-26, -13, 0, 13, 26]) {
    const p = f.p2(u, islandLine(u)), y = ground(...p) + rise
    post(s, 'white', p, .2, y - .1, y + 7.2)
    head(p, y + 7.2)
    accendi('street', [p[0], y + 7.1, p[1]])
  }
}

/** The signal gantry across tracks 1 and 2 at the north-west end of the platforms, with two red heads. */
export function gantry(s: Site) {
  const { kit, ground, mobile } = s, f = hall, u = 38, y = ground(...f.p2(u, -12)) + rise - .3
  const v1 = across(lines.binario1, u), v2 = across(lines.binario2, u), left = v1 + 2.6, right = v2 - 2.6, height = y + 5.6
  for (const v of [left, right]) post(s, 'grey', f.p2(u, v), .3, y - .4, height + .2)
  slab(kit, 'grey', f.rect(u - .16, u + .16, right, left), height, height + .32)
  for (const v of [v1, v2]) {
    slab(kit, 'dark', f.rect(u - .24, u + .24, v - .22, v + .22), height - .95, height)
    if (mobile) continue
    for (const dy of [.3, .65]) {
      const lamp = (a: number, b: number): P3 => f.p3(u - .245, height - .95 + dy + b, v + a)
      kit.face('red', flip(dirU), lamp(-.09, -.09), lamp(.09, -.09), lamp(.09, .09), lamp(-.09, .09))
    }
  }
}
