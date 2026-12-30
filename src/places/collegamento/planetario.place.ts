import { buildingBase } from '../../buildings.ts'
import { mix, type Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'

const id = 'osm-1083555627'
const f = frame(308.06, -825.9, 111.7)
const front = -18.9, back = 18.9, width = 16.8, slot = 2.8, door = 5

export default {
  name: 'planetario-amico',
  replace: [id],
  build(ground, buildings) {
    const b = buildings.find(b => b.id === id)!
    const base = buildingBase(b, ground), floor = base + 3.9, top = base + b.h
    const kit = new Kit(), obstacles: Obstacle[] = []
    const bottom = (x: number, z: number) => ground(x, z) - .6
    const outline: P2[] = [[front, -width], [back, -width], [back, width], [front, width],
      [front, slot], [door, slot], [door, -slot], [front, -slot]]
    const ring = outline.map(([u, v]) => f.p2(u, v))
    kit.prism('stone', ring, bottom, floor)
    kit.walls('glass', ring, floor, top - .8)
    kit.prism('frame', ring, top - .8, top)
    obstacles.push({ ring, top })

    // Six tiers of steel bracing around the glass enclosure.
    outline.forEach(([u, v], i) => {
      const [x, z] = outline[(i + 1) % outline.length], length = Math.hypot(x - u, z - v)
      const n = Math.round(length / 2.55), w = length / n, h = (top - .8 - floor) / 6
      const p = (s: number, y: number, out = .12) => f.p3(u + ((x - u) * s + (z - v) * out) / length,
        floor + y, v + ((z - v) * s - (x - u) * out) / length)
      const a = p(0, 0), d = p(0, 0, 1)
      const normal: P3 = [d[0] - a[0], 0, d[2] - a[2]]
      for (let j = 0; j <= n; j++) {
        const s = j * w
        kit.face('frame', normal, p(s - .08, 0), p(s + .08, 0), p(s + .08, 6*h), p(s - .08, 6*h))
      }
      for (let j = 0; j < 6; j++) {
        const y = j * h
        kit.face('frame', normal, p(0, y), p(length, y), p(length, y + .17), p(0, y + .17))
        for (let k = 0; k < n; k++) {
          const s = k * w, left = k < n / 2 ? y : y + h, right = 2*y + h - left
          kit.face('brace', normal, p(s, left, .07), p(s + .14, left, .07),
            p(s + w, right, .07), p(s + w - .14, right, .07))
        }
      }
    })

    const start = -65, low = ground(...f.p2(start, 0)) + .08
    const ramp = (u: number) => mix(low, floor, (u - start) / (door - start))
    const pt = (u: number, v: number) => f.p3(u, ramp(u), v)
    const a = pt(start, -slot), end = pt(door, -slot), c = pt(door, slot)
    kit.walkable('stone', obstacles, a, end, c)
    kit.walkable('stone', obstacles, a, c, pt(start, slot))
    const level = (x: number, z: number) => mix(low, floor,
      ((x - a[0]) * (end[0] - a[0]) + (z - a[2]) * (end[2] - a[2])) / ((door - start) ** 2))
    kit.walls('stone', f.rect(start, door, -slot, slot), bottom, level)
    for (const sign of [-1, 1]) {
      for (let u = start; u < front; u += 4) {
        const end = Math.min(front, u + 4)
        const r = f.rect(u, end, sign * slot, sign * (slot - .22))
        kit.prism('stone', r, ramp(u) - .1, ramp(end) + .95)
        obstacles.push({ ring: r, top: ramp(end) + .95 })
      }
      for (let i = 0; i < 5; i++) {
        const v = sign * (slot + 1 + i * 2.6)
        kit.panel('glass', f.p2(front, v - .65), f.p2(front, v + .65), base + .6, floor - .45, [-1, -.4])
      }
    }
    const lintel = f.rect(door - .4, door, -slot, slot)
    kit.prism('stone', lintel, floor + 3, floor + 3.5)
    obstacles.push({ ring: lintel, top: floor + 3.5, overhead: true })
    kit.panel('entrance', f.p2(door, -1.3), f.p2(door, 1.3), floor, floor + 3, [-1, -.4])
    const link = f.rect(-14, -11, -slot, slot)
    kit.prism('frame', link, top - 3.5, top - 3.25)
    kit.cap('frame', link, top - 3.5, [], true)
    obstacles.push({ ring: link, top: top - 3.25, overhead: true })
    return { object: kit.build({
      stone: paint(0xd5cfbf, 'stone'), glass: paint(0x53616b, 'smooth'), entrance: paint(0x293336, 'smooth'),
      frame: paint(0xe5e4d9, 'smooth'), brace: paint(0xafb6b5, 'smooth'),
    }), obstacles }
  },
} satisfies Place
