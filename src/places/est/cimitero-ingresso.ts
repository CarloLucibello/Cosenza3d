import * as THREE from 'three'
import type { BuildingPart } from '../../buildings.ts'
import { accendi } from '../../lampade.ts'
import { lift, planeHeight, roofBreaks } from '../../roofs.ts'
import { frame, offset, type P2, type P3 } from '../kit.ts'
import { dir } from '../nord/chiese.ts'
import { hex, outward, shade, type Draw } from './cimitero-comune.ts'
import { shapeOf, type Context } from './cimitero-edifici.ts'

// The new entrance, photographed on 3 April 2026: a tall vault of pink concrete with black edges and a grey roof, black
// lattice gates between its piers, low cream wings with pink pilasters, planters and lamps with four lanterns.
// The LiDAR of 2014 shows a strip of volumes 14 m deep and 66 m long along azimuth 152, the tallest (7.8 m) in the middle.
// u runs out of the cemetery towards the forecourt (azimuth 66), v to its right (south-south-east).
const f = frame(1314.5, -530.5, 66)
const out = (du: number, dv: number, y = 0): P3 => { const [x, z] = dir(f, du, dv); return [x, y, z] }

/** The volumes of the strip: the porch in the middle, the wings on both sides. */
export const strip = ['4fc6da056cf14e6b-0', '4fc6da056cf14e6b-1', '24f5175800684387-0', '9381f1f6fcbd43d2-0']
const porch = '4fc6da056cf14e6b-0'

const pink = (k = 1) => 'plaster:' + hex(shade(0xfcccb4, k))
const black = 'smooth:242227', dark = 'smooth:2b2d33', slate = 'plaster:8d8c88', cream = 'plaster:fdf6e8', lattice = 'gate:1d1d1f'

export function drawStrip(ctx: Context, parts: BuildingPart[]) {
  for (const b of parts) if (b.id !== porch) wing(ctx, b)
  portico(ctx.draw)
}

/** Wing: cream walls between pink pilasters, pairs of narrow dark doors, a pink band under the black cornice, grey roof as measured. */
function wing(ctx: Context, b: BuildingPart) {
  const { kit, obstacles, ground, mobile } = ctx.draw, shape = shapeOf(b, ground), ring = b.ring as P2[], n = ring.length
  const { eave, planes, faces, bottom } = shape, top = (p: P2) => eave + lift(planes, p) + .35
  for (const { plane, triangle } of faces)
    kit.face(slate, [0, 1, 0], ...triangle.map((p): P3 => [p[0], eave + planeHeight(plane, p), p[1]]))
  const [ux, , uz] = out(1, 0)
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % n], o = outward(ring, i), cuts = roofBreaks(a, c, planes), length = Math.hypot(c[0] - a[0], c[1] - a[1])
    const at = (t: number): P2 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]
    for (let k = 1; k < cuts.length; k++) {
      const p = at(cuts[k - 1]), q = at(cuts[k])
      kit.face(cream, [o[0], 0, o[1]], [p[0], bottom, p[1]], [q[0], bottom, q[1]], [q[0], top(q), q[1]], [p[0], top(p), p[1]])
    }
    if (o[0] * ux + o[1] * uz < .85 || length < 3.4) return
    const count = Math.max(1, Math.round(length / 4.4))
    for (let k = 0; k <= count; k++) {
      const t = Math.min(1 - .3 / length, Math.max(.3 / length, k / count)), p = at(t), turn = Math.atan2(o[0], -o[1]) * 180 / Math.PI
      const post = frame(p[0], p[1], turn).rect(-.1, .32, -.3, .3)
      kit.walls(pink(), post, ground(...p) - .5, top(p) - .3); kit.cap(pink(), post, top(p) - .3)
      if (k === count) break
      const middle = (k + .5) / count, y = ground(...at(middle)) + .1
      for (const side of mobile ? [0] : [-.75, .75]) {
        const half = (mobile ? .9 : .42) / length, m = middle + side / length
        kit.panel(dark, at(m - half), at(m + half), y, y + 2.35, o, .05)
      }
    }
  })
  const lip = offset(ring, .12)
  kit.walls(pink(), lip, (x, z) => top([x, z]) - 1.15, (x, z) => top([x, z]) - .2)
  kit.walls(black, offset(ring, .2), (x, z) => top([x, z]) - .25, (x, z) => top([x, z]) + .05)
  obstacles.push({ ring, top: shape.top + .45 })
}

/**
 * The porch: a vault with a flat top and bevelled corners, cut in four bands of pink concrete with skylights between them.
 * Its sides hang 3.5 m above the ground, on square piers. Proportions from the front view of 2025, scaled on the 7.8 m of the LiDAR.
 */
function portico({ kit, obstacles, ground, mobile }: Draw) {
  const g = ground(1314.5, -530.5)
  const U0 = -7, U1 = 6.5, W = 4.4, HANG = 3.5, SHOULDER = 6, TOP = 7.9, BEVEL = 1.05
  const pt = (u: number, [v, y]: P2): P3 => f.p3(u, g + y, v)
  const profile = (inset: number): P2[] => {
    const w = W - inset, y = TOP - inset, shoulder = SHOULDER - inset * .55
    return [[w, HANG], [w, shoulder], [w - BEVEL, y], [BEVEL - w, y], [-w, shoulder], [-w, HANG]]
  }
  const bands = 4, pitch = (U1 - U0 + .5) / bands, depth = pitch - .5, outer = profile(0)
  for (let k = 0; k < bands; k++) {
    // Each band is a little thicker than the one in front of it: from outside the vault narrows in steps.
    const front = U1 - k * pitch, back = front - depth, inner = profile(1.05 + k * .22)
    for (let i = 0; i < 5; i++) {
      const [a, b, c, d] = [outer[i], outer[i + 1], inner[i + 1], inner[i]]
      const away: P2 = [b[1] - a[1], a[0] - b[0]], [x, z] = dir(f, 0, away[0])
      for (const [u, side] of [[front, 1], [back, -1]] as const) kit.face(pink(side > 0 ? 1 : .9), out(side, 0), pt(u, a), pt(u, b), pt(u, c), pt(u, d))
      kit.face(slate, [x, away[1], z], pt(front, a), pt(front, b), pt(back, b), pt(back, a))
      kit.face(pink(.92), [-x, -away[1], -z], pt(front, d), pt(front, c), pt(back, c), pt(back, d))
    }
    for (const s of [0, 5]) kit.face(pink(.85), [0, -1, 0], pt(front, outer[s]), pt(front, inner[s]), pt(back, inner[s]), pt(back, outer[s]))
  }
  // Black edging of the front, and the glass between the bands.
  const edge = profile(.17), glass = profile(.3)
  for (let i = 0; i < 5; i++) {
    kit.face(black, out(1, 0), pt(U1 + .04, outer[i]), pt(U1 + .04, outer[i + 1]), pt(U1 + .04, edge[i + 1]), pt(U1 + .04, edge[i]))
    if (i > 0 && i < 4 && !mobile) for (let k = 1; k < bands; k++) {
      const u = U1 - k * pitch
      for (const side of [1, -1]) kit.face('smooth:a9bcc6', [0, side, 0], pt(u, glass[i]), pt(u, glass[i + 1]), pt(u + .5, glass[i + 1]), pt(u + .5, glass[i]))
    }
  }
  obstacles.push({ ring: f.rect(U0, U1, -W, W), top: g + TOP, overhead: true })

  const PIER = .45, side = W - .75, line = U1 - 1.5
  for (const u of [line, (U0 + U1) / 2, U0 + 1.2]) for (const v of [-side, side]) {
    const ring = f.rect(u - PIER, u + PIER, v - PIER, v + PIER)
    kit.walls(pink(.97), ring, g - 1, g + HANG + .1)
    obstacles.push({ ring, top: g + HANG })
  }

  // Lattice gates between the front piers: two fixed leaves under a raised middle, whose leaves stand open.
  const post = side - PIER, leaf = 1.75, height = 3.1
  for (const s of [-1, 1]) {
    kit.panel(lattice, f.p2(line, s * leaf), f.p2(line, s * post), g, g + height, dir(f, 1, 0), 0, .4)
    kit.panel(lattice, f.p2(line, s * leaf), f.p2(line - 1.7, s * leaf), g, g + height - .3, dir(f, 0, -s), 0)
    obstacles.push({ ring: f.rect(line - .1, line + .1, Math.min(s * leaf, s * post), Math.max(s * leaf, s * post)), top: g + height })
  }
  kit.panel(lattice, f.p2(line, -leaf - .1), f.p2(line, leaf + .1), g + height - .3, g + HANG + .3, dir(f, 1, 0), 0, .5)

  // Two steps across the front of the gates.
  for (const [u0, h] of [[U1 + .2, .15], [U1 + 1, .08]] as [number, number][]) {
    const ring = f.rect(U1 - .5, u0 + 1.1, -W - .4, W + .4)
    kit.prism('stone:cfc9bd', ring, g - .3, g + h)
    obstacles.push({ ring, top: g + h, tread: true })
  }
}

/** Planter walls with hedges in front of the wings, lamps with four lanterns, and a plain stone for the name. */
export function furniture({ kit, obstacles, ground, mobile }: Draw) {
  const wall = (v0: number, v1: number, u: number) => {
    const ring = f.rect(u, u + .45, v0, v1), y = ground(...f.p2(u, (v0 + v1) / 2))
    kit.walls(pink(.97), ring, y - .5, y + .75); kit.cap(pink(.97), ring, y + .75)
    kit.prism('hedge:2f4a2b', f.rect(u + .03, u + .42, v0 + .1, v1 - .1), y + .7, y + 1.35)
    obstacles.push({ ring, top: y + 1.35 })
  }
  for (const [a, b, u] of [[-24.5, -14.5, 5.2], [-11.8, -7.5, 5.8], [6, 10.8, 8.6], [14, 19.4, 8.6], [22.6, 29.4, 9.4], [33, 38.4, 9.4]] as const) wall(a, b, u)

  const lamp = (u: number, v: number) => {
    const [x, z] = f.p2(u, v), y = ground(x, z)
    kit.add('smooth:3b3d40', new THREE.CylinderGeometry(.06, .09, 4.2, mobile ? 5 : 7), new THREE.Matrix4().makeTranslation(x, y + 2.1, z))
    const lanterns = mobile ? 2 : 4
    accendi('globe', [x, y + 4.3, z], { radius: 15 })
    for (let i = 0; i < lanterns; i++) {
      const a = i * Math.PI * 2 / lanterns + .4
      kit.add('smooth:e8e4d6', new THREE.BoxGeometry(.26, .36, .26), new THREE.Matrix4().makeTranslation(x + Math.cos(a) * .42, y + 4.3, z + Math.sin(a) * .42))
    }
    obstacles.push({ ring: [[x - .1, z - .1], [x + .1, z - .1], [x + .1, z + .1], [x - .1, z + .1]], top: y + 4.2 })
  }
  for (const [u, v] of [[12, -3.5], [12, 7], [12, 17], [12, 28], [12, -16]]) lamp(u, v)

  // Concrete pots with young cypresses in front of the steps.
  if (!mobile) for (const v of [-5.6, -3.4, 3.4, 5.6]) {
    const [x, z] = f.p2(9.2, v), y = ground(x, z)
    kit.add('stone:b9b4a8', new THREE.CylinderGeometry(.42, .34, .62, 8), new THREE.Matrix4().makeTranslation(x, y + .31, z))
    kit.add('hedge:2c4a2f', new THREE.ConeGeometry(.28, 1.7, 7), new THREE.Matrix4().makeTranslation(x, y + 1.45, z))
    obstacles.push({ ring: [[x - .4, z - .4], [x + .4, z - .4], [x + .4, z + .4], [x - .4, z + .4]], top: y + 2.2 })
  }

  // Flower sellers along the west wall of the north-western wing: low tables with white, yellow and red buckets, as the
  // pale and coloured spots of the aerial view show. The number and the colours are estimated.
  const stands = frame(1296.2, -544.8, 150), tones = [0xf2efe8, 0xe6c449, 0xc9494f, 0xf2efe8, 0xd98a3a]
  for (let k = 0; k < (mobile ? 2 : 4); k++) {
    const u = -4.6 + k * 3.1, table = stands.rect(u - .9, u + .9, -.45, .45), y = ground(...stands.p2(u, 0))
    kit.walls('plaster:b9a98f', table, y, y + .85); kit.cap('plaster:b9a98f', table, y + .85)
    if (!mobile) for (let j = 0; j < 4; j++) {
      const bucket = stands.rect(u - .8 + j * .42, u - .5 + j * .42, -.18, .18)
      kit.cap('smooth:' + hex(tones[(k + j) % tones.length]), bucket, y + 1.02)
      kit.walls('smooth:ccd0d4', bucket, y + .85, y + 1.02)
    }
    obstacles.push({ ring: table, top: y + .9 })
  }

  const stone = f.rect(12.5, 13.1, -9.4, -6.8), y = ground(...f.p2(12.8, -8))
  kit.walls('stone:d6d2c7', stone, y - .3, y + 1.1); kit.cap('stone:d6d2c7', stone, y + 1.1)
  obstacles.push({ ring: stone, top: y + 1.1 })
}
