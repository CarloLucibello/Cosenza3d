import * as THREE from 'three'
import type { BuildingPart } from '../../buildings.ts'
import { accendi } from '../../lampade.ts'
import type { Bush } from '../../cespugli.ts'
import { lift, planeHeight, roofBreaks } from '../../roofs.ts'
import { frame, offset, type P2, type P3 } from '../kit.ts'
import { dir } from '../nord/chiese.ts'
import { hex, outward, shade, type Draw } from './cimitero-comune.ts'
import { shapeOf, type Context } from './cimitero-edifici.ts'

// The new entrance, from the photograph of 3 April 2026 with a measured camera, the front view of 2025 and the LiDAR of 2014.
// u runs out of the cemetery towards the forecourt (azimuth 62.4, the front of the wings), v to its right (south-south-east).
const f = frame(1314.5, -530.5, 62.4), G = 352.4, FLOOR = .35, AXIS = -2.05
const out = (du: number, dv: number, y = 0): P3 => { const [x, z] = dir(f, du, dv); return [x, y, z] }
const pt = (u: number, v: number, y: number): P3 => f.p3(u, G + y, v)

/** The volumes of the strip: the porch in the middle, the wings on both sides. */
export const strip = ['4fc6da056cf14e6b-0', '4fc6da056cf14e6b-1', '24f5175800684387-0', '9381f1f6fcbd43d2-0']

const pink = (k = 1) => 'smooth:' + hex(shade(0xdba28b, k))
const black = 'smooth:26262b', dark = 'smooth:2b2d33', slate = 'plaster:a5a49e', cream = 'smooth:dcd7cc', lattice = 'gate:1d1d1f', iron = 'smooth:1f1f22'

export function drawStrip(ctx: Context, parts: BuildingPart[]) {
  // Only the block at the southern end is still the measured outline: the photographs do not show it.
  for (const b of parts) if (b.id === '24f5175800684387-0:3') wing(ctx, b)
  podium(ctx.draw)
  vault(ctx.draw)
  portal(ctx.draw, 1, 5.1); portal(ctx.draw, -1, 4.4)
  arcade(ctx.draw, 5.1, -7.7, 8.05, 32.2, [14.5, 22.7, 30.6], true)
  arcade(ctx.draw, 3.6, -8.7, -12.6, -28.3, [-18.5, -26.4], false)
  gates(ctx.draw)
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

/** Prism along u of an outline given as [v, y], with a material for each side: `outer` the i-th face, `ends` the two caps. */
function extrude({ kit }: Draw, u0: number, u1: number, profile: P2[], face: (i: number) => string | null, ends: string | null) {
  const turn = profile.reduce((s, [v, y], i) => { const [w, z] = profile[(i + 1) % profile.length]; return s + v * z - w * y }, 0) > 0 ? 1 : -1
  profile.forEach(([v, y], i) => {
    const [w, z] = profile[(i + 1) % profile.length], m = face(i)
    if (m) kit.face(m, out(0, (z - y) * turn, (v - w) * turn), pt(u0, v, y), pt(u1, v, y), pt(u1, w, z), pt(u0, w, z))
  })
  if (!ends) return
  const flat = profile.map(([v, y]) => new THREE.Vector2(v, y))
  for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) for (const [u, s] of [[u0, -1], [u1, 1]] as const) kit.face(ends, out(s, 0), ...t.map(i => pt(u, ...profile[i])))
}

const box = (d: Draw, m: string, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => extrude(d, u0, u1, [[v0, y0], [v1, y0], [v1, y1], [v0, y1]], () => m, m)

/** Floor of the porch, a hand above the forecourt, with three worn steps across its front and one behind. */
function podium({ kit, obstacles }: Draw) {
  const slab = (u0: number, u1: number, v0: number, v1: number, y: number, m: string) => {
    const ring = f.rect(u0, u1, v0, v1)
    kit.prism(m, ring, G - .9, G + y)
    obstacles.push({ ring, top: G + y, tread: true })
  }
  slab(-9.2, 8.9, -12.6, 8.05, FLOOR, 'stone:a8a298')
  for (let k = 1; k < 4; k++) { slab(8.8, 8.9 + .36 * k, -7.9, 1.3, FLOOR - .15 * k, 'stone:8f8a80') }
  slab(-9.6, -9.1, -8, 4, FLOOR - .17, 'stone:8f8a80')
}

/**
 * The vault: six bands of pink concrete with open slots between them, each a little lower and narrower than the one before it, on two beams and six
 * round columns. Front 8.7 m wide and 8.2 m high, 4 m above the ground at its sides.
 */
function vault(d: Draw) {
  const { kit, obstacles, mobile } = d, HANG = 4, bands = 6, slot = .85, first = 1.45, pitch = 2.65
  const shell = (k: number, inset = 0): P2[] => {
    const w = 4.35 - .13 * k - inset, y = 8.2 - .24 * k - inset, flat = 3.385 - .13 * k - inset * .62, shoulder = 6.2 - .16 * k - inset * .35
    return [[w, HANG], [w, shoulder], [flat, y], [-flat, y], [-w, shoulder], [-w, HANG]].map(([v, h]): P2 => [AXIS + v, h])
  }
  const hollow = (k: number): P2[] => {
    const w = 3.3 - .1 * k + (k ? .25 : 0), y = 7.2 - .3 * k + (k ? .15 : 0), flat = 2.75 - .17 * k, shoulder = 6.08 - .27 * k
    return [[w, HANG], [w, shoulder], [flat, y], [-flat, y], [-w, shoulder], [-w, HANG]].map(([v, h]): P2 => [AXIS + v, h])
  }
  for (let k = 0; k < bands; k++) {
    const front = k ? 5.9 - first - slot - pitch * (k - 1) : 5.9, back = k ? front - pitch + slot : front - first, outer = shell(k), inner = hollow(k)
    for (let i = 0; i < 5; i++) {
      const [a, b, c, e] = [outer[i], outer[i + 1], inner[i + 1], inner[i]], away: P2 = [b[1] - a[1], a[0] - b[0]]
      for (const [u, side] of [[front, 1], [back, -1]] as const) kit.face(pink(side > 0 ? 1 : .97), out(side, 0), pt(u, ...a), pt(u, ...b), pt(u, ...c), pt(u, ...e))
      // Beside the lower porches the concrete is painted as well; the roof leans over half of the slot before it.
      const upright = i === 0 || i === 4, lean = k && !upright ? .4 : 0, [p, q] = upright && k ? [[a[0], Math.max(a[1], 5.3)], [b[0], Math.max(b[1], 5.3)]] as [P2, P2] : [a, b]
      kit.face(slate, out(0, away[0], away[1]), pt(front + lean, ...p), pt(front + lean, ...q), pt(back, ...q), pt(back, ...p))
      if (lean) kit.face(pink(.97), out(0, -away[0], -away[1]), pt(front + lean, a[0], a[1] - .06), pt(front + lean, b[0], b[1] - .06), pt(front, b[0], b[1] - .06), pt(front, a[0], a[1] - .06))
      if (upright && k) kit.face(pink(), out(0, away[0]), pt(front, a[0], Math.min(a[1], 5.3)), pt(front, b[0], Math.min(b[1], 5.3)), pt(back, b[0], Math.min(b[1], 5.3)), pt(back, a[0], Math.min(a[1], 5.3)))
      kit.face(pink(), out(0, -away[0], -away[1]), pt(front, ...e), pt(front, ...c), pt(back, ...c), pt(back, ...e))
    }
    for (const [i, j] of [[0, 0], [5, 5]]) kit.face(pink(.97), [0, -1, 0], pt(front, ...outer[i]), pt(front, ...inner[j]), pt(back, ...inner[j]), pt(back, ...outer[i]))
    // A dark flashing closes each slot.
    if (k && !mobile) for (let i = 1; i < 4; i++) { const a = outer[i], b = outer[i + 1], t = .05; kit.face(black, out(0, b[1] - a[1], a[0] - b[0]), pt(front + .42, a[0], a[1] + t), pt(front + .42, b[0], b[1] + t), pt(front + .34, b[0], b[1] + t), pt(front + .34, a[0], a[1] + t)) }
  }
  // The two beams under the slots.
  for (const s of [-1, 1]) box(d, pink(.99), -8.95, 4.4, AXIS + s * 3.1, AXIS + s * 4.2, HANG + .12, HANG + .95)
  // Black edging of the front: a band on the face that turns onto the roof.
  const line = shell(0, .17), edge = shell(0), rim = offset(edge, .05)
  for (let i = 0; i < 5; i++) {
    const a = edge[i], b = edge[i + 1], away: P2 = [b[1] - a[1], a[0] - b[0]], p = rim[i], q = rim[i + 1]
    kit.face(black, out(1, 0), pt(5.96, ...p), pt(5.96, ...q), pt(5.96, ...line[i + 1]), pt(5.96, ...line[i]))
    kit.face(black, out(0, ...away), pt(5.96, ...p), pt(5.96, ...q), pt(5.74, ...q), pt(5.74, ...p))
  }
  obstacles.push({ ring: f.rect(-8.95, 5.95, AXIS - 4.35, AXIS + 4.35), top: G + 8.2, overhead: true })
  for (const u of [3, -1.6, -6.2]) for (const s of [-1, 1]) {
    const [x, z] = f.p2(u, AXIS + s * 3.75), r = .38
    kit.add(pink(.99), new THREE.CylinderGeometry(r, r, HANG + .3 - FLOOR, mobile ? 9 : 18, 1, true), new THREE.Matrix4().makeTranslation(x, G + (HANG + .3 + FLOOR) / 2, z))
    kit.add('plaster:9a6f5e', new THREE.CylinderGeometry(r + .02, r + .02, .1, mobile ? 9 : 18, 1, true), new THREE.Matrix4().makeTranslation(x, G + FLOOR + .05, z))
    obstacles.push({ ring: Array.from({ length: 8 }, (_, i): P2 => [x + r * Math.cos(i * Math.PI / 4), z + r * Math.sin(i * Math.PI / 4)]), top: G + HANG })
    if (u === 3 && !mobile) kit.add(black, new THREE.CylinderGeometry(.05, .05, 3.55, 6), new THREE.Matrix4().makeTranslation(...pt(3.1, AXIS + s * 3.75 + s * -.2 - .24, FLOOR + 1.8)))
  }
}

/** A lower porch beside the vault: a frame with one bevelled shoulder around a skylight in the shape of a pyramid. `s` is the side, 1 to the south. */
function portal(d: Draw, s: 1 | -1, front: number) {
  const { kit, obstacles, mobile } = d, back = -4.4, at = (w: number, y: number): P2 => [AXIS + s * w, y], TOP = 5.4
  // Distances from the axis of the porch: 4.15 against the vault, 10.05 where the wing begins.
  const outline = [at(4.15, 4.15), at(4.15, 5.1), at(4.65, 5.1), at(4.65, TOP), at(9.17, TOP), at(9.45, 4.85), at(10.1, 4.85), at(10.1, 4.1), at(9.25, 4.1), at(9.25, 4.42), at(8.9, 4.9), at(5.05, 4.9), at(5.05, 4.15)]
  for (const [u, depth] of [[front, .85], [back + .85, .85]]) extrude(d, u - depth, u, outline, i => i > 0 && i < 6 ? slate : pink(.98), pink())
  // Side beam towards the wing, and the boarding between the two frames where the skylight does not reach.
  box(d, pink(.98), back + .85, front - .85, AXIS + s * 9.25, AXIS + s * 10.1, 4.1, 4.85)
  const [a, b, c, e] = [4.65, 5.35, 8.5, 9.3], [u0, u1] = [back + 1.5, front - 1.9]
  for (const [w0, w1, x0, x1] of [[a, b, back + .85, front - .85], [c, e, back + .85, front - .85], [b, c, back + .85, u0], [b, c, u1, front - .85]]) box(d, pink(.98), x0, x1, AXIS + s * w0, AXIS + s * w1, TOP - .4, TOP - .06)
  for (const [i, j] of [[3, 4], [4, 5], [5, 6], [2, 3], [1, 2]]) {
    const p = outline[i], q = outline[j], away = out(0, s * (q[1] - p[1]) * -1, 1), t = .13
    kit.face(black, out(1, 0), pt(front + .05, p[0], p[1] + .04), pt(front + .05, q[0], q[1] + .04), pt(front + .05, q[0] - (i === 4 ? s * t : 0), q[1] - t), pt(front + .05, p[0] - (i === 4 ? s * t * .5 : 0), p[1] - t))
    kit.face(black, away, pt(front + .05, p[0], p[1] + .04), pt(front + .05, q[0], q[1] + .04), pt(front - .16, q[0], q[1] + .04), pt(front - .16, p[0], p[1] + .04))
  }
  // Skylight: only its dark bars, low enough to stay behind the fascia in the photograph. Glass would stop the sun that falls through it.
  const foot = [[u0, b], [u1, b], [u1, c], [u0, c]].map(([u, w]) => pt(u, AXIS + s * w, TOP)), peak = [[u0 + 1.7, b + 1.25], [u1 - 1.7, b + 1.25], [u1 - 1.7, c - 1.25], [u0 + 1.7, c - 1.25]].map(([u, w]) => pt(u, AXIS + s * w, 6.15))
  const bar = (p: P3, q: P3, r = .045) => {
    const [m, n] = [new THREE.Vector3(...p), new THREE.Vector3(...q)], l = m.distanceTo(n)
    kit.add(black, new THREE.CylinderGeometry(r, r, l, 4, 1, true), new THREE.Matrix4().compose(m.clone().add(n).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().sub(m).normalize()), new THREE.Vector3(1, 1, 1)))
  }
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    bar(foot[i], foot[j], .07); bar(peak[i], peak[j]); bar(foot[i], peak[i])
    if (!mobile) for (const t of i % 2 ? [.33, .67] : [.25, .5, .75]) { const mix = (p: P3, q: P3): P3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; bar(mix(foot[i], foot[j]), mix(peak[i], peak[j]), .03) }
  }
  obstacles.push({ ring: f.rect(back, front, ...[AXIS + s * 4.15, AXIS + s * 10.1].sort((x, y) => x - y) as [number, number]), top: G + TOP, overhead: true })
}

/**
 * A wing: a low hall whose roof steps up over every other bay, with a dark grille in the step. Pink piers, pale walls, a pair of tall barred openings in the
 * low bays; under the steps of the southern wing two small windows.
 */
function arcade(d: Draw, front: number, back: number, v0: number, v1: number, centres: number[], small: boolean) {
  const { kit, obstacles, mobile } = d, LOW = 4.45, HIGH = 5.3, half = 1.6, ramp = .22, [lo, hi] = [Math.min(v0, v1), Math.max(v0, v1)]
  const steps = [...centres].sort((a, b) => a - b), roof: P2[] = [[lo, LOW]]
  for (const c of steps) for (const [w, y] of [[-half - ramp, LOW], [-half, HIGH], [half, HIGH], [half + ramp, LOW]]) if (c + w > lo && c + w < hi) roof.push([c + w, y])
  roof.push([hi, roof.at(-1)![1]])
  const wall = (m: string, u: number, a: number, b: number, y0: number, y1: number, side = 1) => { if (b - a > .01) kit.face(m, out(side, 0), pt(u, a, y0), pt(u, b, y0), pt(u, b, y1), pt(u, a, y1)) }
  for (let i = 1; i < roof.length; i++) {
    const [a, y] = roof[i - 1], [b, z] = roof[i]
    kit.face(slate, out(0, (y - z), Math.abs(b - a) + .01), pt(front - .1, a, y - .03), pt(front - .1, b, z - .03), pt(back, b, z - .03), pt(back, a, y - .03))
    // Black flashing, the pink band under it on the front and on the back.
    kit.face(black, out(1, 0), pt(front + .42, a, y + .05), pt(front + .42, b, z + .05), pt(front + .42, b, z - .12), pt(front + .42, a, y - .12))
    kit.face(black, out(0, (y - z), Math.abs(b - a) + .01), pt(front + .42, a, y + .05), pt(front + .42, b, z + .05), pt(front - .12, b, z + .05), pt(front - .12, a, y + .05))
    kit.face(pink(), out(1, 0), pt(front + .38, a, y - .1), pt(front + .38, b, z - .1), pt(front + .38, b, Math.min(4, z)), pt(front + .38, a, Math.min(4, y)))
    kit.face(pink(.97), out(-1, 0), pt(back, a, y), pt(back, b, z), pt(back, b, 3.9), pt(back, a, 3.9))
  }
  kit.face(pink(.94), [0, -1, 0], pt(front, lo, 4), pt(front, hi, 4), pt(front + .38, hi, 4), pt(front + .38, lo, 4))
  wall(cream, front, lo, hi, -1.2, 4); wall(cream, back, lo, hi, -3, 3.9, -1)
  for (const [v, sgn] of [[lo, -1], [hi, 1]]) {
    const y = v === lo ? roof[0][1] : roof.at(-1)![1]
    kit.face('smooth:d6caa4', out(0, sgn), pt(front, v, -3), pt(back, v, -3), pt(back, v, y), pt(front, v, y))
    kit.face(pink(), out(0, sgn), pt(front + .38, v, 4), pt(front, v, 4), pt(front, v, y - .05), pt(front + .38, v, y - .05))
  }
  const piers = [lo + .3, hi - .3, ...steps.flatMap(c => [c - half - .05, c + half + .05])].filter(v => v > lo + .2 && v < hi - .2).sort((a, b) => a - b)
  for (const v of piers) box(d, pink(), front - .1, front + .34, v - .3, v + .3, -1.2, 4.05)
  for (const c of steps) {
    if (c - 1 < lo || c + 1 > hi) continue
    wall(dark, front + .39, c - 1.05, c + 1.05, 4.24, 4.86)
    if (!mobile) for (let k = 0; k < 4; k++) wall('smooth:45474d', front + .4, c - 1.05, c + 1.05, 4.3 + k * .15, 4.34 + k * .15)
    if (small) for (const v of [c - .95, c + .95]) wall(dark, front + .03, v - .29, v + .29, 2.55, 3.4)
  }
  for (let i = 1; i < piers.length; i++) {
    const a = piers[i - 1] + .3, b = piers[i] - .3, m = (a + b) / 2
    if (steps.some(c => Math.abs(c - m) < 1) || b - a < 1.6) continue
    const w = Math.min(.48, (b - a) / 5)
    for (const v of [m - w * 1.45, m + w * 1.45]) { wall(dark, front + .03, v - w, v + w, .1, 3.36); if (!mobile) wall(lattice, front + .06, v - w, v + w, .1, 3.36) }
  }
  obstacles.push({ ring: f.rect(back, front + .1, lo, hi), top: G + HIGH + .1 })
  for (const v of piers) obstacles.push({ ring: f.rect(front, front + .36, v - .3, v + .3), top: G + 4 })
}

/** Wrought iron between the front columns: a band of diamonds along the top, upright bars below, large diamonds framed in the bars. */
function gates(d: Draw) {
  const { kit, obstacles, mobile } = d, u = 3, base = FLOOR + .04
  const strut = (p: P2, q: P2, w: number, at = u) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n: P2 = [-(q[1] - p[1]) / l * w / 2, (q[0] - p[0]) / l * w / 2]
    for (const side of [1, -1]) kit.face(iron, out(side, 0), pt(at + side * .012, p[0] + n[0], p[1] + n[1]), pt(at + side * .012, q[0] + n[0], q[1] + n[1]), pt(at + side * .012, q[0] - n[0], q[1] - n[1]), pt(at + side * .012, p[0] - n[0], p[1] - n[1]))
  }
  const leaf = (a: number, b: number, top: number, diamonds: number, at = u) => {
    const [lo, hi] = [Math.min(a, b), Math.max(a, b)], n = Math.round((hi - lo) / .115), low = base + .3
    if (mobile) { kit.face(lattice, out(1, 0), pt(at, lo, base), pt(at, hi, base), pt(at, hi, top), pt(at, lo, top)); return }
    for (const v of [lo, hi]) strut([v, base], [v, top], .06, at)
    for (const y of [base, low, top]) strut([lo, y], [hi, y], .035, at)
    kit.face(lattice, out(1, 0), pt(at, lo, base), pt(at, hi, base), pt(at, hi, low), pt(at, lo, low))
    const cells: { v: number, y: number, w: number, h: number }[] = []
    for (let i = 0; i < diamonds; i++) for (const y of hi - lo > 1.3 * diamonds ? [(low + top) / 2] : [low + (top - low) * .28, low + (top - low) * .72]) cells.push({ v: lo + (hi - lo) * (i + .5) / diamonds, y, w: (hi - lo) / diamonds * .46, h: hi - lo > 1.3 * diamonds ? (top - low) * .47 : (top - low) * .2 })
    for (let i = 1; i < n; i++) {
      const v = lo + (hi - lo) * i / n
      let y = low
      for (const c of cells.filter(c => Math.abs(v - c.v) < c.w).sort((p, q) => p.y - q.y)) { const reach = c.h * (1 - Math.abs(v - c.v) / c.w); strut([v, y], [v, c.y - reach], .022, at); y = c.y + reach }
      strut([v, y], [v, top], .022, at)
    }
    for (const { v, y, w, h } of cells) {
      const corners: P2[] = [[v - w, y], [v, y + h], [v + w, y], [v, y - h]]
      corners.forEach((p, i) => strut(p, corners[(i + 1) % 4], .035, at))
      kit.face(lattice, out(1, 0), ...corners.map(([a, b]) => pt(at, a, b)))
    }
  }
  /** Band of diamonds between two heights that follow [v, y] points. */
  const crest = (line: P2[], low: number) => {
    for (let i = 1; i < line.length; i++) {
      const [a, y] = line[i - 1], [b, z] = line[i]
      strut(line[i - 1], line[i], .05); strut([a, low], [b, low], .04)
      kit.face(lattice, out(1, 0), pt(u, a, low), pt(u, b, low), pt(u, b, z), pt(u, a, y))
    }
  }
  const at = (w: number) => AXIS + w
  // Middle: fixed leaves by the columns, the two in the centre open inwards.
  for (const s of [-1, 1]) {
    leaf(at(s * 1.72), at(s * 3.37), 2.88, 2)
    crest([[at(s * 3.37), 3.22], [at(s * 1.72), 3.22]], 2.88)
    if (!mobile) for (let k = 0; k < 12; k++) { const x = u - .1 - k * .135; const [p, q] = [pt(x, at(s * 1.72), base), pt(x, at(s * 1.72), 2.5 - .3 * Math.abs(k - 5.5) / 5.5)]; kit.face(iron, out(0, s), p, [p[0] + out(.025, 0)[0], p[1], p[2] + out(.025, 0)[2]], [q[0] + out(.025, 0)[0], q[1], q[2] + out(.025, 0)[2]], q) }
    kit.face(lattice, out(0, s), pt(u, at(s * 1.72), base), pt(u - 1.6, at(s * 1.72), base), pt(u - 1.6, at(s * 1.72), mobile ? 2.4 : 1.6), pt(u, at(s * 1.72), mobile ? 2.4 : 1.6))
    obstacles.push({ ring: f.rect(u - .08, u + .08, ...[at(s * 1.72), at(s * 3.4)].sort((x, y) => x - y) as [number, number]), top: G + 3.2 })
    // Side porches: closed.
    const inner = 4.13, end = 9.6
    leaf(at(s * (inner + .9)), at(s * (end - .9)), 2.42, 2); leaf(at(s * inner), at(s * (inner + .9)), 2.42, 1); leaf(at(s * (end - .9)), at(s * end), 2.42, 1)
    crest([[inner, 2.76], [inner + .9, 2.76], [inner + 1.2, 3.06], [end - 1.2, 3.06], [end - .9, 2.76], [end, 2.76]].map(([x, y]): P2 => [at(s * x), y]), 2.42)
    obstacles.push({ ring: f.rect(u - .08, u + .08, ...[at(s * inner), at(s * end)].sort((x, y) => x - y) as [number, number]), top: G + 3 })
  }
  crest([[at(-1.72), 3.22], [at(-1.4), 3.55], [at(1.4), 3.55], [at(1.72), 3.22]], 2.82)
}

/** Planters with hedges on both sides of the steps, lamps with three lanterns, and a plain stone for the name. */
export function furniture({ kit, obstacles, ground, mobile }: Draw, bushes: Bush[]) {
  const coping = 'stone:b9b4aa'
  const planter = (u0: number, u1: number, v0: number, v1: number, top: number, hedge: number, shrub = false) => {
    const ring = f.rect(u0, u1, v0, v1), rim = offset(ring, .05), inner = offset(ring, -.16), below = (x: number, z: number) => ground(x, z) - .6
    kit.walls(pink(1.02), ring, below, G + top); kit.walls(coping, rim, G + top, G + top + .06); kit.cap(coping, rim, G + top + .06, [inner]); kit.cap('plaster:5b4a38', inner, G + top + .01)
    bushes.push({ ring: offset(ring, shrub ? -.22 : -.1), base: G + top - .02, height: hedge, round: shrub, color: shrub ? 0x7d8a3c : 0x566b33 })
    obstacles.push({ ring, top: G + top + (shrub ? .1 : hedge) })
  }
  planter(6.5, 8.5, 2.7, 7.1, .95, 1.15); planter(8.7, 9.7, 1.5, 3.9, .5, .55, true); planter(6.9, 9.2, 7.6, 10.6, 1, .8); planter(9.25, 10, 7.6, 9, .5, .5, true)
  planter(5.3, 6.9, -16.6, -8.4, .95, .95); planter(7.1, 8, -12.2, -9.9, .45, .6, true); planter(5.4, 6.8, -21.5, -17.6, .95, .95)
  // Handrails beside the steps.
  for (const v of [-7.4, -4.6]) for (const [u0, y0, u1, y1] of [[8.4, FLOOR + .85, 9.9, FLOOR + .35]] as const) {
    const p = new THREE.Vector3(...pt(u0, v, y0)), q = new THREE.Vector3(...pt(u1, v, y1)), brown = 'smooth:6a4b3e'
    const rod = (m: THREE.Vector3, n: THREE.Vector3) => kit.add(brown, new THREE.CylinderGeometry(.03, .03, m.distanceTo(n), mobile ? 4 : 6), new THREE.Matrix4().compose(m.clone().add(n).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().sub(m).normalize()), new THREE.Vector3(1, 1, 1)))
    rod(p, q); rod(p, p.clone().setY(G + FLOOR)); rod(q, q.clone().setY(G - .15))
  }
  // Shallow terracotta bowls beside the way in.
  if (!mobile) for (const v of [.2, -6.2]) kit.add('plaster:a3543c', new THREE.LatheGeometry([[0, 0], [.22, 0], [.34, .06], [.52, .2], [.6, .33], [.55, .33], [.5, .24], [0, .22]].map(([r, y]) => new THREE.Vector2(r, y)), 16), new THREE.Matrix4().makeTranslation(...pt(7.2, v, FLOOR)))

  const lamp = (u: number, v: number, turn: number) => {
    const [x, z] = f.p2(u, v), y = ground(x, z), grey = 'smooth:54575a', put = (m: string, g: THREE.BufferGeometry, px: number, py: number, pz: number) => kit.add(m, g, new THREE.Matrix4().makeTranslation(px, py, pz)), sides = mobile ? 5 : 10
    put(grey, new THREE.LatheGeometry([[.16, 0], [.16, .1], [.11, .18], [.1, .75], [.075, .85], [.058, 1.1], [.05, 4.3], [.075, 4.35], [.075, 4.47], [.03, 4.6], [0, 4.67]].map(([r, h]) => new THREE.Vector2(r, h)), sides), x, y, z)
    accendi('globe', [x, y + 4.8, z], { radius: 15 })
    for (let i = 0; i < 3; i++) {
      const a = turn + i * Math.PI * 2 / 3, c = Math.cos(a), s = Math.sin(a), R = .52, h = y + 4.53
      const curve = new THREE.CatmullRomCurve3([[.05, -.1], [.12, -.26], [.3, -.36], [.47, -.27], [R, -.08], [R, .02]].map(([r, dy]) => new THREE.Vector3(x + c * r, h + dy, z + s * r)))
      kit.add(grey, new THREE.TubeGeometry(curve, mobile ? 5 : 12, .022, mobile ? 3 : 6))
      // A lantern widening upwards: glass panes, their frame, a stepped cap with a chimney.
      const [px, pz] = [x + c * R, z + s * R], four = Math.PI / 4
      const body = new THREE.CylinderGeometry(.215, .13, .36, 4, 1).rotateY(four - a)
      put('smooth:d8dcd8', body, px, h + .22, pz)
      if (!mobile) for (let k = 0; k < 4; k++) { const b = k * Math.PI / 2 - a, [ex, ez] = [Math.cos(b), Math.sin(b)]; const g = new THREE.CylinderGeometry(.012, .012, .37, 4).rotateZ(-.232).rotateY(-b); put(grey, g, px + ex * .176, h + .22, pz + ez * .176) }
      put(grey, new THREE.CylinderGeometry(.14, .11, .05, 4).rotateY(four - a), px, h + .03, pz)
      put(grey, new THREE.CylinderGeometry(.25, .25, .025, 4).rotateY(four - a), px, h + .41, pz)
      put(grey, new THREE.CylinderGeometry(.1, .22, .12, 4).rotateY(four - a), px, h + .48, pz)
      put(grey, new THREE.LatheGeometry([[.1, 0], [.07, .05], [.085, .07], [.03, .12], [.035, .15], [0, .18]].map(([r, dy]) => new THREE.Vector2(r, dy)), mobile ? 4 : 8), px, h + .53, pz)
    }
    obstacles.push({ ring: [[x - .1, z - .1], [x + .1, z - .1], [x + .1, z + .1], [x - .1, z + .1]], top: y + 5.2 })
  }
  for (const [u, v, turn] of [[16.8, 8.6, 2.0], [16.5, -13, .6], [12, 17, 1.3], [12, 28, .2]]) lamp(u, v, turn)

  // Fluted concrete pots with young cypresses in front of the planters.
  for (const [u, v] of [[10.1, 6.9], [11.2, 6.1], [12.2, 3.9]]) {
    const [x, z] = f.p2(u, v), y = ground(x, z)
    const pot = new THREE.CylinderGeometry(.52, .37, .66, 4, 1, true).rotateY(Math.PI / 4 - 1.1), at = new THREE.Matrix4().makeTranslation(x, y + .33, z)
    kit.add('stone:a8a69d', pot, at)
    kit.add('stone:b4b2a9', new THREE.CylinderGeometry(.56, .56, .09, 4).rotateY(Math.PI / 4 - 1.1), new THREE.Matrix4().makeTranslation(x, y + .66, z))
    if (!mobile) for (let i = 0; i < 4; i++) { const b = i * Math.PI / 2 + 1.1; for (let k = -2; k <= 2; k++) { const t = k * .115, [px, pz] = [Math.cos(b) * .325 - Math.sin(b) * t, Math.sin(b) * .325 + Math.cos(b) * t]; kit.add('stone:8f8d85', new THREE.BoxGeometry(.035, .56, .035).rotateY(-b), new THREE.Matrix4().makeTranslation(x + px, y + .33, z + pz)) } }
    const round = (r: number) => Array.from({ length: 8 }, (_, i): P2 => [x + r * Math.cos(i * Math.PI / 4), z + r * Math.sin(i * Math.PI / 4)])
    bushes.push({ ring: round(.36), base: y + .62, height: .22, round: true, color: 0x6f7f3c }, { ring: round(.13), base: y + .75, height: 1.75, round: true, color: 0x4c6137 })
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

  const stone = f.rect(13.2, 13.8, -12.4, -9.8), y = ground(...f.p2(13.5, -11))
  kit.walls('stone:d6d2c7', stone, y - .3, y + 1.1); kit.cap('stone:d6d2c7', stone, y + 1.1)
  obstacles.push({ ring: stone, top: y + 1.1 })
}
