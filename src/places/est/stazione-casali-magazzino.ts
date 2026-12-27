import { frame, type P3 } from '../kit.ts'
import { type Site, panel, side, slab } from './stazione-casali-comune.ts'

// Goods shed beside the line, outline f4da89 and roof from the 2011 LiDAR, gable end and timber brackets from the photo of 8 May 2017.
export const shed = frame(727.37, 197.05, 295.6)
const length = 7.2, body = 4.7, ridgeAt = 260.8, wallTop = 258.83, slope = .42, swEdge = -7.6, neEdge = 7.0

export function magazzino(s: Site) {
  const { kit, obstacles, ground, mobile } = s, f = shed, g = ground(...f.p2(0, 0)), footing = (x: number, z: number) => ground(x, z) - .5
  const walls = f.rect(-length, length, -body, body)
  kit.walls('white', walls, footing, wallTop)
  const gable = (u: number, d: 1 | -1) => {
    const o = f.p2(0, 0), q = f.p2(d, 0)
    kit.face('white', [q[0] - o[0], 0, q[1] - o[1]], f.p3(u, wallTop, -body), f.p3(u, wallTop, body), f.p3(u, ridgeAt, 0))
  }
  gable(-length, -1); gable(length, 1)

  // One roof over the body and the open canopies on both long sides: tiles above, bare timber below.
  const u0 = -length - .3, u1 = length + .3, rise = (v: number) => ridgeAt - slope * Math.abs(v)
  for (const edge of [swEdge, neEdge]) {
    kit.face('roof', [0, 1, 0], f.p3(u0, ridgeAt + .04, 0), f.p3(u1, ridgeAt + .04, 0), f.p3(u1, rise(edge) + .04, edge), f.p3(u0, rise(edge) + .04, edge))
    kit.face('dark', [0, -1, 0], f.p3(u0, ridgeAt - .12, 0), f.p3(u1, ridgeAt - .12, 0), f.p3(u1, rise(edge) - .12, edge), f.p3(u0, rise(edge) - .12, edge))
    const o = f.p2(0, 0), q = f.p2(0, Math.sign(edge)), out: P3 = [q[0] - o[0], 0, q[1] - o[1]]
    kit.face('dark', out, f.p3(u0, rise(edge) - .12, edge), f.p3(u1, rise(edge) - .12, edge), f.p3(u1, rise(edge) + .04, edge), f.p3(u0, rise(edge) + .04, edge))
  }
  if (!mobile) {
    // Timber brackets carrying the canopies, on both long sides.
    for (const u of [-6.6, -2.2, 2.2, 6.6]) for (const sign of [-1, 1]) {
      const vo = (sign < 0 ? swEdge : neEdge) - sign * .3, pt = (d: number, v: number, y: number) => f.p3(u + d, y, v)
      const strut = [pt(-.06, sign * body, wallTop - 1.5), pt(.06, sign * body, wallTop - 1.5), pt(.06, vo, rise(vo) - .12), pt(-.06, vo, rise(vo) - .12)]
      kit.face('dark', [0, -1, 0], ...strut)
      kit.face('dark', [0, 1, 0], ...strut)
    }
    // Gable end towards the line: round window above a wide segmental arch, as in the photo.
    const se = side(f, 'v', -length, -1)
    panel(kit, 'white', se, -1.45, 1.45, g + 3, g + 4.55, .04)
    kit.panel('dark', se.at(-1.3), se.at(1.3), g + 3.1, g + 4.5, se.out, .07, .2)
    const sides = 14, cy = g + 6.7, r = .6
    const rim = (radius: number, lift: number): P3[] => Array.from({ length: sides }, (_, i) => {
      const a = i / sides * 2 * Math.PI, p = f.p2(-length - lift, radius * Math.cos(a))
      return [p[0], cy + radius * Math.sin(a), p[1]]
    })
    const out: P3 = [se.out[0], 0, se.out[1]], outer = rim(r + .13, .03), inner = rim(r, .06)
    for (let i = 1; i < sides - 1; i++) kit.face('white', out, outer[0], outer[i], outer[i + 1])
    for (let i = 1; i < sides - 1; i++) kit.face('dark', out, inner[0], inner[i], inner[i + 1])
    // Chimney on the ridge.
    slab(kit, 'white', f.rect(-2.3, -1.75, .1, .65), ridgeAt - .3, ridgeAt + .85)
  }
  obstacles.push({ ring: walls, top: ridgeAt })
  obstacles.push({ ring: f.rect(u0, u1, swEdge, -body), top: wallTop, overhead: true })
  obstacles.push({ ring: f.rect(u0, u1, body, neEdge), top: wallTop, overhead: true })
}
