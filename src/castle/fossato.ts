import { smooth } from '../numeri.ts'

const cos = Math.cos(11 * Math.PI / 180), sin = Math.sin(11 * Math.PI / 180), base = 384
const local = (x: number, z: number) => [(x + 78.62) * cos - (z - 346.31) * sin, (x + 78.62) * sin + (z - 346.31) * cos]
/** Ditch in front of the portico: z and height from the courtyard. The rocks at the foot of the wall are part of the model. */
const profile: [number, number][] = [[-48.6, -3.4], [-46.5, -3.9], [-41, -4.1], [-39, -4], [-35.4, -3.3]]
const west = -14.5, east = -1.5, fade = 2.5
const within = (x: number, z: number) => Math.min(1, (x - west) / fade, (east - x) / fade, (z + 49.8) / 1.5, (-34.6 - z) / .8)

/** The survey of 2008 still has the earth ramp that the footbridge replaced. The photographs show the ditch dug again, as deep as on either side. */
export function ditchGround(x: number, z: number, terrain: number): number {
  const [a, b] = local(x, z), t = within(a, b)
  if (t <= 0) return terrain
  const i = Math.min(profile.length - 2, Math.max(0, profile.findIndex(([q]) => q > b) - 1)), [p, y] = profile[i], [q, w] = profile[i + 1]
  const depth = base + y + (w - y) * Math.min(1, Math.max(0, (b - p) / (q - p)))
  return terrain + (Math.min(terrain, depth) - terrain) * smooth(t)
}
export const besideDitch = (x: number, z: number) => { const [a, b] = local(x, z); return within(a, b) > -.5 }
