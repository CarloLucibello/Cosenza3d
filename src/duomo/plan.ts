import type { Point } from '../geo.ts'

export type Ring = Point[]

// Local frame: u to the left of the facade (north-east), v along the nave towards the apse; azimuth of the facade 303°.
export const origin: Point = [130.4, 70.7]
export const yaw = 57.1194 * Math.PI / 180
const cosYaw = Math.cos(yaw), sinYaw = Math.sin(yaw)

export const toWorld = (u: number, v: number): Point => [
  origin[0] + cosYaw * u + sinYaw * v,
  origin[1] - sinYaw * u + cosYaw * v,
]

export const mainLocal: Ring = [
  [24.66,-16.77],[24.97,-8.73],[28.59,-8.63],[27.78,14.02],[15.63,13.44],[15.44,21.93],
  [12.85,21.78],[11.77,33.95],[10.21,33.87],[9.05,44.13],[-9.32,43.33],[-8.71,37.26],
  [-0.07,37.92],[0.24,33.06],[-6.70,32.69],[-9.16,26.47],[-9.15,21.25],[-13.79,21.02],
  [-13.21,9.29],[-12.24,9.28],[-11.77,-31.16],[11.60,-29.49],[11.68,-24.48],
  [13.22,-24.21],[13.56,-17.67],
]

export const annexLocal: Ring = [
  [41.62,35.36],[40.49,44.74],[26.05,43.54],[25.45,47.84],[19.05,46.79],[14.17,75.75],
  [12.43,76.69],[5.42,75.70],[3.02,70.31],[1.91,65.11],[9.20,66.12],[9.34,66.78],
  [12.22,66.67],[15.32,48.39],[7.51,45.97],[7.94,44.25],[9.05,44.13],[10.21,33.87],
  [25.90,34.60],[26.98,22.32],[15.44,21.93],[15.63,13.44],[27.78,14.02],[27.84,3.58],
  [40.23,1.75],[41.74,14.85],
]

// The facade follows the front edge of the footprint, 4.1° off the axis of the nave.
export const front = { u: -0.085, v: -30.325, turn: Math.atan2(1.67, 23.37) }
export const frontV = (u: number) => front.v + (u - front.u) * Math.tan(front.turn)

export const portalY = 251.65
export const upperStairs = { start: 4.4, end: 7.8, count: 8, half: 11.7, y0: () => portalY, y1: (a: number) => 250.46 + .012 * a }
export const lowerStairs = {
  start: 9.4, end: 12.4, count: 6, half: 15.5,
  y0: (a: number) => upperStairs.y1(a) - .08,
  y1: (a: number) => 249.64 - .0077 * a - .0015 * a * a,
}

const c = Math.cos(front.turn), s = Math.sin(front.turn)
export const squareLocal = (x: number, z: number): Point => {
  const dx = x - origin[0], dz = z - origin[1]
  const u = cosYaw * dx - sinYaw * dz - front.u
  const v = sinYaw * dx + cosYaw * dz - front.v
  return [c * u + s * v, s * u - c * v]
}

const squareCorners = [-lowerStairs.half-1, lowerStairs.half+1].flatMap(a =>
  [-1, lowerStairs.end+2].map(d => toWorld(front.u+c*a+s*d, front.v+s*a-c*d)))
export const squareBounds = {
  left: Math.min(...squareCorners.map(p=>p[0])), right: Math.max(...squareCorners.map(p=>p[0])),
  north: Math.min(...squareCorners.map(p=>p[1])), south: Math.max(...squareCorners.map(p=>p[1])),
}

export const area = (r: Ring) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
export const centroid = (r: Ring): Point => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length]

function halfPlane(ring: Ring, axis: 0 | 1, at: number, keepAbove: boolean): Ring {
  const inside = (p: Point) => keepAbove ? p[axis] >= at : p[axis] <= at
  const out: Ring = []
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (inside(a)) out.push(a)
    if (inside(a) !== inside(b)) {
      const t = (at - a[axis]) / (b[axis] - a[axis])
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  })
  return out
}

/** Part of a ring inside a rectangle of the local frame. */
export function clip(ring: Ring, u0: number, u1: number, v0: number, v1: number): Ring {
  let r = ring
  r = halfPlane(r, 0, u0, true)
  r = halfPlane(r, 0, u1, false)
  r = halfPlane(r, 1, v0, true)
  r = halfPlane(r, 1, v1, false)
  return r
}
