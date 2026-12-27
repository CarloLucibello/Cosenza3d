import * as THREE from 'three'
import { frame, type P2, type P3 } from '../kit.ts'
import { inside, rng, type Draw } from './cimitero-comune.ts'

// Fields of graves. The common field north-west of the church is bare earth with curved rows and a few pale markers, as
// in the aerial view of 2025; its rows are drawn as low ridges. The stepped niches of the south-west corner are not in the
// LiDAR of 2014: their rows of pale gables and the grey roofs behind them are read off the same aerial view.

/** Ridges of earth, one per row, with a white marker every few metres. */
export function campoComune({ kit, ground, mobile }: Draw) {
  const field: P2[] = [[1275, -589], [1291, -592], [1296, -575], [1291, -562], [1283, -557], [1268, -557], [1262, -563], [1259, -572], [1266, -583]]
  const azimuth = 80, f = frame(1277, -574, azimuth), rand = rng('campo-comune')
  const step = mobile ? 3.3 : 2.2
  for (let v = -20; v <= 20; v += step) {
    // Each row is cut where it leaves the field.
    let start: number | null = null
    const close = (end: number) => {
      if (start === null || end - start < 3) { start = null; return }
      const ring = f.rect(start, end, v - .42, v + .42)
      const y = (x: number, z: number) => ground(x, z)
      kit.walls('plaster:8f7a5e', ring, y, (x, z) => y(x, z) + .2); kit.cap('plaster:8f7a5e', ring, y(...f.p2((start + end) / 2, v)) + .2)
      if (!mobile) for (let u = start + 2 + rand() * 3; u < end - 1.5; u += 5.5 + rand() * 6) {
        if (rand() < .55) continue
        const [x, z] = f.p2(u, v)
        kit.add('smooth:e9e6df', new THREE.BoxGeometry(.5, .5, .06), f.matrix(u, y(x, z) + .45, v))
      }
      start = null
    }
    for (let u = -26; u <= 26; u += 1) {
      if (inside(f.p2(u, v), field)) { if (start === null) start = u } else close(u - 1)
    }
    close(26)
  }
}

/**
 * Terraced niches of the south-west corner, not in the LiDAR of 2014: blocks along the contour lines whose roof follows the
 * slope, with a pale front at the lower edge, and a curved block of slate-green roofs below them. Plan from the aerial view
 * of 2025; the heights (2.3 m above the slope for the blocks, 3.5 m for the curved one) are estimated.
 */
export function gradoni({ kit, obstacles, ground }: Draw) {
  const rows: [P2, P2][] = [[[860, -340.5], [885.5, -331.8]], [[861, -329], [875.5, -322.7]], [[882.7, -321], [912, -311]], [[893.6, -307.3], [911, -301]]]
  const depth = 8, over = 2
  for (const [a, b] of rows) {
    const az = Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180 / Math.PI, length = Math.hypot(b[0] - a[0], b[1] - a[1])
    // The block runs up the slope (to the right of the row) from the line of its pale front.
    const f = frame(a[0], a[1], az), ring = f.rect(-over, length + over, 0, depth), front = f.rect(-over, length + over, -.3, .45)
    const roof = (p: P2): P3 => [p[0], ground(...p) + 2.3, p[1]]
    kit.walls('plaster:73777a', ring, (x, z) => ground(x, z) - 1, (x, z) => ground(x, z) + 2.3)
    // The roof is cut in two slopes, to follow the ground along the row.
    const mid = (length + over) / 2
    for (const [u0, u1] of [[-over, mid], [mid, length + over]]) kit.face('plaster:73777a', [0, 1, 0], ...f.rect(u0, u1, 0, depth).map(roof))
    kit.walls('plaster:eeebe3', front, (x, z) => ground(x, z) - 1, (x, z) => ground(x, z) + 2.6)
    kit.face('plaster:eeebe3', [0, 1, 0], ...front.map((p): P3 => [p[0], ground(...p) + 2.6, p[1]]))
    obstacles.push({ ring: f.rect(-over - .2, length + over + .2, -.4, depth + .2), top: ground(...a) + 3 })
  }
  // The curved block: a strip along a bent line, with sections stepping down the slope.
  const line: P2[] = [[846, -326], [858, -316], [870, -305], [880, -296], [890, -290], [900, -287]], half = 3.2
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * half, nz = (b[0] - a[0]) / l * half
    const ring: P2[] = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]
    kit.walls('plaster:b8b3a6', ring, (x, z) => ground(x, z) - 1, (x, z) => ground(x, z) + 3.5)
    kit.face('plaster:55675f', [0, 1, 0], ...ring.map((p): P3 => [p[0], ground(...p) + 3.5, p[1]]))
    obstacles.push({ ring, top: Math.max(ground(...a), ground(...b)) + 3.6 })
  }
}

/** Round flowerbed in the court of the semicircle of chapels, centre and radius read off the aerial view. A kerb, not an obstacle. */
export function aiuola({ kit, ground, mobile }: Draw) {
  const c: P2 = [1217, -452], sides = mobile ? 14 : 24
  const ring = (r: number) => Array.from({ length: sides }, (_, i): P2 => [c[0] + r * Math.cos(i * 2 * Math.PI / sides), c[1] + r * Math.sin(i * 2 * Math.PI / sides)])
  const outer = ring(9.6), inner = ring(9.2), y = ground(...c)
  kit.walls('plaster:cfc8b8', outer, (x, z) => ground(x, z) - .3, (x, z) => ground(x, z) + .4)
  kit.cap('plaster:cfc8b8', outer, y + .4, [inner])
  kit.walls('plaster:8f7a5e', inner, (x, z) => ground(x, z) + .1, y + .3, true)
}
