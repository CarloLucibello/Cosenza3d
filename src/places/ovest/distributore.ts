import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import { Kit, frame, offset, paint, type P2, type P3 } from '../kit.ts'
import { sign } from './insegne.ts'

// Parts shared by the petrol stations. Heights of canopies and roofs are absolute.

export function station(ground: Ground, colors: { brand: number, trim: number, roof: number, wall: number }, mobile: boolean) {
  const kit = new Kit(), obstacles: Obstacle[] = [], signs = new THREE.Group()
  const materials = {
    white: paint(0xf1f0ea, 'smooth'), brand: paint(colors.brand, 'smooth'), trim: paint(colors.trim, 'smooth'),
    roof: paint(colors.roof), wall: paint(colors.wall), dark: paint(0x2b3338, 'smooth'), paving: paint(0xaaa79f),
    shed: paint(0x8197a8), tile: paint(0xc0807a),
  }
  const low = (ring: P2[]) => Math.min(...ring.map(p => ground(...p)))
  const high = (ring: P2[]) => Math.max(...ring.map(p => ground(...p)))

  /** Paved forecourt laid on the terrain, where the ground image shows grass. */
  function apron(ring: P2[]) {
    const cover = (a: P2, b: P2, c: P2) => {
      const sides = [[a, b, c], [b, c, a], [c, a, b]].map(([p, q, r]) => ({ p, q, r, l: Math.hypot(q[0] - p[0], q[1] - p[1]) }))
      const { p, q, r, l } = sides.reduce((best, side) => side.l > best.l ? side : best)
      if (l > 2.5) {
        const m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
        cover(p, m, r); cover(m, q, r)
      } else kit.face('paving', [0, 1, 0], ...[a, b, c].map(([x, z]): P3 => [x, ground(x, z) + .08, z]))
    }
    for (const t of THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(...p)), []))
      cover(ring[t[0]], ring[t[1]], ring[t[2]])
  }

  /** Flat canopy, open underneath. `stripe` is where the brand colour sits on the fascia, from its foot (0) to its top (1). */
  function canopy(ring: P2[], top: number, { depth = .85, stripe = [.55, 1] as [number, number], holes = [] as P2[][] } = {}) {
    const bottom = top - depth, y0 = bottom + depth * stripe[0], y1 = bottom + depth * stripe[1]
    kit.walls('white', ring, bottom, top)
    for (const hole of holes) kit.walls('white', hole, bottom, top, true)
    kit.cap('roof', ring, top, holes)
    kit.cap('white', ring, bottom, holes, true)
    kit.band('brand', ring, y0, y1 + .04, .06)
    kit.band('trim', ring, y0 - .12, y0, .05)
    obstacles.push({ ring, holes: holes.length ? holes : undefined, top: top + .05, overhead: true })
  }

  /** Text on the fascia or on a wall, in the middle of the edge from a to b, `out` being any point outside. */
  function lettering(a: P2, b: P2, out: P2, y: number, width: number, height: number, text: string, color: string, t = .5) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz)
    const s = (out[0] - a[0]) * dz - (out[1] - a[1]) * dx > 0 ? 1 : -1, n: P2 = [dz / l * s, -dx / l * s]
    sign(signs, [a[0] + dx * t + n[0] * .12, a[1] + dz * t + n[1] * .12], n, y, width, height, text, color)
  }

  function pillar(x: number, z: number, top: number, azimuth: number, size = .34) {
    const ring = frame(x, z, azimuth).rect(-size / 2, size / 2, -size / 2, size / 2)
    kit.prism('white', ring, low(ring) - .5, top)
    obstacles.push({ ring, top })
  }

  /** Kerbed island along `azimuth` with two pumps, and the canopy pillar between them if `under` (the soffit) is given. */
  function island(x: number, z: number, azimuth: number, under?: number, length = 4.6) {
    const f = frame(x, z, azimuth), ring = f.rect(-length / 2, length / 2, -.55, .55), base = high(ring) + .14
    kit.prism('paving', ring, low(ring) - .3, base)
    obstacles.push({ ring, top: base, tread: true })
    if (under) pillar(x, z, under, azimuth)
    for (const u of [-length * .28, length * .28]) {
      const pump = f.rect(u - .3, u + .3, -.38, .38)
      kit.prism('white', pump, base, base + 1.45)
      kit.prism('brand', pump, base + 1.45, base + 1.75)
      obstacles.push({ ring: pump, top: base + 1.75 })
      if (mobile) continue
      for (const s of [-1, 1]) {
        const out: P2 = [f.p2(0, s)[0] - x, f.p2(0, s)[1] - z]
        kit.panel('dark', f.p2(u - .2, s * .38), f.p2(u + .2, s * .38), base + .95, base + 1.32, out, .05)
        kit.panel('trim', f.p2(u - .3, s * .38), f.p2(u + .3, s * .38), base + .25, base + .55, out, .04)
      }
    }
  }

  /** Price sign by the road, its faces looking along `azimuth` and back. */
  function totem(x: number, z: number, azimuth: number, name: string, color: string, lines = ['Benzina', 'Diesel']) {
    const f = frame(x, z, azimuth), ring = f.rect(-.18, .18, -.9, .9), base = high(ring)
    const top = base + 3.2 + lines.length * .55
    for (const v of [-.6, .6]) kit.prism('dark', f.rect(-.08, .08, v - .1, v + .1), low(ring) - .4, base + 1.6)
    kit.prism('white', ring, base + 1.6, top)
    kit.cap('white', ring, base + 1.6, [], true)
    kit.band('brand', ring, top - .2, top + .1, .05)
    obstacles.push({ ring, top: top + .1 })
    for (const s of [1, -1]) {
      const [px, pz] = f.p2(s * .23, 0), out: P2 = [px - x, pz - z]
      sign(signs, [px, pz], out, top - .75, 1.6, .9, name, color)
      lines.forEach((line, i) => sign(signs, [px, pz], out, top - 1.55 - i * .55, 1.55, .46, line, '#1d252b'))
    }
  }

  /** Walled volume with a flat roof and a projecting edge. */
  function block(ring: P2[], top: number, wall = 'wall', roof = 'roof') {
    kit.walls(wall, ring, (x, z) => ground(x, z) - .8, top)
    kit.cap(roof, ring, top)
    kit.band('white', ring, top - .3, top + .05, .1)
    obstacles.push({ ring, top: top + .05 })
  }

  /** Glazing (or doors) on the wall from a to b, `out` being any point outside. */
  function windows(a: P2, b: P2, out: P2, count: number, { sill = .35, head = 2.6, fill = .78 } = {}) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz)
    const s = (out[0] - a[0]) * dz - (out[1] - a[1]) * dx > 0 ? 1 : -1, n: P2 = [dz / l * s, -dx / l * s]
    const at = (t: number): P2 => [a[0] + dx * t, a[1] + dz * t]
    for (let i = 0; i < count; i++) {
      const p = at((i + .5 - fill / 2) / count), q = at((i + .5 + fill / 2) / count)
      const y = Math.max(ground(...p), ground(...q))
      kit.panel('white', p, q, y + sill - .1, y + head + .1, n, .05)
      kit.panel('dark', at((i + .5 - fill / 2 + .03) / count), at((i + .5 + fill / 2 - .03) / count), y + sill, y + head, n, .1)
      if (!mobile) kit.panel('white', at((i + .49) / count), at((i + .51) / count), y + sill, y + head, n, .14)
    }
  }

  function finish() {
    const object = new THREE.Group()
    object.add(kit.build(materials), signs)
    return { object, obstacles }
  }

  return { kit, obstacles, apron, canopy, lettering, pillar, island, totem, block, windows, finish, low, high, offset }
}
