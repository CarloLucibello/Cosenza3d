import { oval, ribbon, type Slab } from '../../corso/paving.ts'
import { random, type Point } from '../../geo.ts'

export function inside([x, z]: Point, ring: Point[]) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]]
    if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit
  }
  return hit
}

/** Irregular patches of another surface, wholly inside `ring`: worn ground is never one colour. */
export function chiazze(ring: Point[], seed: number, count: number, palette: string[], lift: number, size = [1.4, 5]): Slab[] {
  const rand = random(seed), slabs: Slab[] = []
  const xs = ring.map(p => p[0]), zs = ring.map(p => p[1])
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  for (let tries = 0; slabs.length < count && tries < count * 40; tries++) {
    const c: Point = [x0 + (x1 - x0) * rand(), z0 + (z1 - z0) * rand()]
    const rx = size[0] + (size[1] - size[0]) * rand() ** 1.6, rz = rx * (.35 + .55 * rand())
    const shape = oval(c, rx, rz, Math.PI * rand(), 18).map(([x, z], i): Point => {
      const wobble = 1 + .22 * Math.sin(i * 2.7 + seed) * Math.cos(i * 1.3)
      return [c[0] + (x - c[0]) * wobble, c[1] + (z - c[1]) * wobble]
    })
    if (!shape.every(p => inside(p, ring))) continue
    const i = slabs.length
    slabs.push({ ring: shape, color: palette[i % palette.length], kind: 'seamless', lift: lift + i * .00015 })
  }
  return slabs
}

/** A dark line that wanders from `from` towards `to`. */
export function crepa(from: Point, to: Point, seed: number, width = .045, color = '#403e3b', lift = .05): Slab {
  const rand = random(seed), n = 9
  const path: Point[] = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, s = i && i < n ? .5 : 0
    return [from[0] + (to[0] - from[0]) * t + s * (rand() - .5) * 1.1, from[1] + (to[1] - from[1]) * t + s * (rand() - .5) * 1.1]
  })
  return { ring: ribbon(path, width), color, kind: 'seamless', lift }
}
