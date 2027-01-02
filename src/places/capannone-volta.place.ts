import type { Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { Kit, frame, paint, type P3 } from './kit.ts'

/**
 * The long shed with a barrel roof of dark red sheet at the south end of the yard of the workshops, about 40 × 7.7 m (C3D-3EE0F3FE, photos 17 and 18).
 * The LiDAR and the orthophoto of 2024 show a strip of that size, brown and ribbed, where EUBUCCO has two pitched roofs. The springing of the vault is at 3.8 m
 * and the crest at 6 m: the outline is that of the strip, the height is estimated from the angle at which the roof is seen.
 */
const replace = ['1a622713eed74043-1:7', '1a622713eed74043-1:8']
const { p2, p3 } = frame(-210.9, -1289.7, 31.8)
const LENGTH = 40, WIDTH = 7.7, SPRING = 3.8, RISE = 2.2, SEGMENTS = 10
// Unit vectors along the shed and across it, in the plane.
const along: P3 = (([x, , z], [ox, , oz]) => [x - ox, 0, z - oz] as P3)(p3(1, 0, 0), p3(0, 0, 0))
const across: P3 = (([x, , z], [ox, , oz]) => [x - ox, 0, z - oz] as P3)(p3(0, 0, 1), p3(0, 0, 0))

export default {
  name: 'capannone-volta',
  replace,
  build(ground) {
    const k = new Kit(), obstacles: Obstacle[] = []
    const ring = [p2(0, 0), p2(0, WIDTH), p2(LENGTH, WIDTH), p2(LENGTH, 0)]
    const low = Math.min(...ring.map(p => ground(...p))), wall = low + SPRING, crest = wall + RISE
    k.walls('plaster', ring, low - .4, wall)
    const arc = (j: number) => { const v = WIDTH * j / SEGMENTS, t = 2 * v / WIDTH - 1; return { v, y: wall + RISE * (1 - t * t) } }
    const at = (u: number, j: number): P3 => p3(u, arc(j).y, arc(j).v)
    for (let j = 0; j < SEGMENTS; j++) {
      const run = WIDTH / SEGMENTS, rise = arc(j + 1).y - arc(j).y, side = Math.hypot(run, rise)
      const out: P3 = [-rise / side * across[0], run / side, -rise / side * across[2]]
      k.face('sheet', out, at(0, j), at(LENGTH, j), at(LENGTH, j + 1), at(0, j + 1))
    }
    // The two gables close the vault.
    for (const [u, sign] of [[0, -1], [LENGTH, 1]] as [number, number][]) {
      const out: P3 = [along[0] * sign, 0, along[2] * sign], mid = p3(u, wall, WIDTH / 2)
      for (let j = 0; j < SEGMENTS; j++) k.face('plaster', out, ...(sign > 0 ? [mid, at(u, j + 1), at(u, j)] : [mid, at(u, j), at(u, j + 1)]))
    }
    // A shutter and a door in the side that looks at the yard.
    const out: P3 = [-across[0], 0, -across[2]]
    for (const [u0, u1, h] of [[3, 7.5, 3.1], [14, 15.3, 2.2]]) k.face('door', out, p3(u0, low, -.03), p3(u1, low, -.03), p3(u1, low + h, -.03), p3(u0, low + h, -.03))
    obstacles.push({ ring, top: crest })
    return { object: k.build({ plaster: paint(0xa9a59b), sheet: paint(0x6b4036, 'smooth'), door: paint(0x3a4a45, 'smooth') }), obstacles }
  },
} satisfies Place
