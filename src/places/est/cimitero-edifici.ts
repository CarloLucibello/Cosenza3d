import type { BuildingPart } from '../../buildings.ts'
import type { Point } from '../../geo.ts'
import { lift, planeHeight, roofBreaks, roofTriangles, type Plane } from '../../roofs.ts'
import { offset, type P2, type P3 } from '../kit.ts'
import { base, choose, hex, inside, outward, rng, shade, type Draw } from './cimitero-comune.ts'
import { roofs } from './cimitero-dati.ts'

/** Height of the roof of a building above its lowest eave, measured by the LiDAR, and the faces of it. */
export type Shape = {
  eave: number, planes: Plane[], faces: ReturnType<typeof roofTriangles>, flat: boolean, bottom: number, top: number
}

export function shapeOf(b: BuildingPart, ground: Draw['ground']): Shape {
  const holes = b.holes ?? [], levels = b.ring.map(([x, z]) => ground(x, z)), bottom = Math.min(...levels) - 1.2
  if (b.roof) {
    const [[x0, z0]] = b.ring, eave = Math.min(...b.ring.map(([x, z]) => lift(b.roof!, [x - x0, z - z0])))
    const planes = b.roof.map(([a, c, d]): Plane => [a, c, d - a * x0 - c * z0 - eave])
    const faces = roofTriangles(b.ring, holes, planes)
    let top = eave
    for (const { plane, triangle } of faces) for (const p of triangle) top = Math.max(top, eave + planeHeight(plane, p))
    const flat = planes.length === 1 && Math.hypot(planes[0][0], planes[0][1]) < .06
    return { eave, planes, faces, flat, bottom, top }
  }
  const planes: Plane[] = [[0, 0, 0]], eave = Math.max(...levels) + Math.max(3, b.h)
  return { eave, planes, faces: roofTriangles(b.ring, holes, planes), flat: true, bottom, top: eave }
}

/** The walls of the largest buildings are plain: white, cream, ochre or light grey, like the loculi blocks in the photos. */
const plasters: [number, number][] = [
  [0xe9e5dc, 4], [0xe4dac4, 3], [0xd8d2c6, 2], [0xc4bdb0, 2], [0xdec99f, 2], [0xe3c1a4, 1.5], [0xcdb89c, 1], [0xb9aea0, 1], [0xb0745a, .6], [0xa9a8a3, 1]
]
const cornices = [0xe0b88f, 0x8ea08c, 0xc4a27e, 0xb3a99a, 0xe6e0d2]

export type Class = 'edicola' | 'colombario' | 'edificio'

export function classOf(b: BuildingPart): Class {
  const l = longest(b.ring)
  const area = Math.abs(b.ring.reduce((s, a, i) => { const c = b.ring[(i + 1) % b.ring.length]; return s + a[0] * c[1] - c[0] * a[1] }, 0)) / 2
  if (area < 75 && l.length < 12 && b.h <= 9) return 'edicola'
  if (l.length >= 12 && l.length / l.width >= 2.3 && b.h <= 9) return 'colombario'
  return 'edificio'
}

/** Length and width of the smallest rectangle around a ring that follows one of its sides. */
function longest(ring: Point[]) {
  let best = { length: 0, width: 0, area: Infinity }
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < .8) return
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], v = [-u[1], u[0]]
    const us = ring.map(p => p[0] * u[0] + p[1] * u[1]), vs = ring.map(p => p[0] * v[0] + p[1] * v[1])
    const du = Math.max(...us) - Math.min(...us), dv = Math.max(...vs) - Math.min(...vs)
    if (du * dv < best.area - .01) best = { length: Math.max(du, dv), width: Math.min(du, dv), area: du * dv }
  })
  return best
}

export function roofMaterial(id: string, rand: () => number) {
  const token = roofs[id] ?? 'G5', k = token[0], v = +token[1]
  if (k === 'T') return 'roof:' + hex(choose(rand, [[0xcbb7a3, 4], [0xbfa995, 3], [0xd3c3b0, 2], [0xc0a08a, 2], [0xcf9076, 1]]))
  if (k === 'V') return 'smooth:5f9677'
  const grey = k === 'W' ? 0xdcd9d2 : 0x9a9892
  return 'plaster:' + hex(shade(grey, k === 'W' ? .88 + v * .014 : .72 + v * .075))
}

const side = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

export type Context = { rings: P2[][], draw: Draw }

/**
 * One part of a house of the data, drawn as a cemetery building: plain walls, no windows of houses.
 * Small chapels get a dark door, long blocks a wall of niches, big ones a gallery of them on each floor.
 */
export function drawPart(ctx: Context, b: BuildingPart, shape = shapeOf(b, ctx.draw.ground), look = {} as { wall?: number, roof?: string }) {
  const { kit, ground, obstacles, mobile } = ctx.draw
  const cls = classOf(b), rand = rng(b.id), tint = rng(base(b.id))
  const wall = look.wall ?? choose(tint, plasters)
  const wallMaterial = 'plaster:' + hex(shade(wall, .95 + rand() * .1))
  const cover = look.roof ?? roofMaterial(b.id, rand)
  const { eave, planes, faces, flat, bottom } = shape
  const ring = b.ring as P2[], n = ring.length
  const parapet = flat ? .3 : 0
  const top = (p: Point) => eave + lift(planes, p) + parapet

  for (const { plane, triangle } of faces)
    kit.face(cover, [0, 1, 0], ...triangle.map((p): P3 => [p[0], eave + planeHeight(plane, p), p[1]]))

  ring.forEach((a, i) => {
    const c = ring[(i + 1) % n], o = outward(ring, i)
    const cuts = roofBreaks(a, c, planes), tops = cuts.map(t => top(side(a, c, t)))
    for (let k = 1; k < cuts.length; k++) {
      const p = side(a, c, cuts[k - 1]), q = side(a, c, cuts[k])
      kit.face(wallMaterial, [o[0], 0, o[1]], [p[0], bottom, p[1]], [q[0], bottom, q[1]], [q[0], tops[k], q[1]], [p[0], tops[k - 1], p[1]])
    }
  })

  // Coping of a flat roof, in the colour of the cornices of the photos.
  if (flat && n <= 12 && (cls !== 'edicola' || !ctx.draw.mobile)) {
    const m = 'plaster:' + hex(shade(choose(tint, cornices.map(c => [c, 1] as [number, number])), .95 + rand() * .1))
    const lip = offset(ring, .22), y1 = eave + parapet + .14
    kit.walls(m, lip, eave + parapet - .3, y1); kit.cap(m, lip, y1, [ring]); kit.cap(m, lip, eave + parapet - .3, [ring], true)
  }

  const probes = (i: number, d: number): P2 => {
    const a = ring[i], c = ring[(i + 1) % n], o = outward(ring, i), m = side(a, c, .5)
    return [m[0] + o[0] * d, m[1] + o[1] * d]
  }
  const free = (i: number, d: number) => !ctx.rings.some(r => r !== ring && inside(probes(i, d), r))
  const sideLength = (i: number) => Math.hypot(ring[(i + 1) % n][0] - ring[i][0], ring[(i + 1) % n][1] - ring[i][1])

  if (cls === 'edicola' || cls === 'edificio') {
    // The door is where the building opens on free ground: preferably on a gable end, on a short side.
    let best = -1, score = -Infinity
    ring.forEach((a, i) => {
      const l = sideLength(i)
      if (l < 1.6 || !free(i, 1.4)) return
      const gable = roofBreaks(a, ring[(i + 1) % n], planes).length > 2 ? 1.4 : 0
      const s = (free(i, 3.2) ? 1.6 : 0) + gable + (l <= 7 ? 1 : 0) + (l > 10 ? -1 : 0) + rand() * .7
      if (s > score) { score = s; best = i }
    })
    if (best >= 0) {
      door(ctx, b, best, shape, rand() < .45, cls === 'edificio')
      if (cls === 'edicola' && !mobile && rand() < .4) cross(ctx, b, best, shape)
    }
  }

  if (cls === 'colombario') {
    const m = 'loculi:' + hex(shade(0xe9e5dc, .95 + rand() * .06))
    ring.forEach((a, i) => {
      const l = sideLength(i), c = ring[(i + 1) % n]
      if (l < 6 || !free(i, 1.2)) return
      const o = outward(ring, i), t0 = .5 / l, t1 = 1 - t0
      const p = side(a, c, t0), q = side(a, c, t1)
      const y0 = Math.min(ground(...p), ground(...q), ground(...side(a, c, .5))) + .05
      const y1 = Math.min(top(p), top(q)) - (flat ? .55 : .35)
      if (y1 - y0 > 1.2) kit.panel(m, p, q, y0, y1, o, .05)
    })
  }

  if (cls === 'edificio') galleries(ctx, b, shape)

  obstacles.push({ ring: b.ring as P2[], holes: b.holes as P2[][] | undefined, top: shape.top + parapet + .3, edificio: b.edificio })
}

/** A dark door in a pale frame, 1 m wide, standing on the ground at the foot of the side. */
function door(ctx: Context, b: BuildingPart, i: number, shape: Shape, arched: boolean, large: boolean) {
  const { kit, ground } = ctx.draw, ring = b.ring as P2[], n = ring.length
  const a = ring[i], c = ring[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]), o = outward(ring, i)
  const m = side(a, c, .5), y0 = ground(m[0] + o[0] * .3, m[1] + o[1] * .3) + .02
  const room = shape.eave + lift(shape.planes, m) - y0
  if (room < 2.1) return
  const w = large ? Math.min(1.6, l * .3) : Math.min(1, l * .36), h = Math.min(large ? 2.6 : 2.15, room - .5)
  const frameColor = 'plaster:d9d4c8', door = 'smooth:2a2724'
  const edge = (e: number) => [side(a, c, .5 - (w / 2 + e) / l), side(a, c, .5 + (w / 2 + e) / l)] as const
  const [fa, fb] = edge(.13), [da, db] = edge(0)
  const mobile = ctx.draw.mobile
  if (!mobile) kit.panel(frameColor, fa, fb, y0, y0 + h + .14, o, .03, arched ? .45 : 0)
  kit.panel(door, da, db, y0, y0 + h, o, .07, arched && !mobile ? .45 : 0)
  if (!ctx.draw.mobile) {
    // One step across the door: its top and its three free sides.
    const sa = side(a, c, .5 - (w / 2 + .35) / l), sb = side(a, c, .5 + (w / 2 + .35) / l), d: P2 = [o[0] * .45, o[1] * .45]
    const near = (p: P2, y: number): P3 => [p[0], y, p[1]], far = (p: P2, y: number): P3 => [p[0] + d[0], y, p[1] + d[1]]
    const m = 'stone:cfc9bd', yt = y0 + .12, yb = y0 - .5
    kit.face(m, [0, 1, 0], near(sa, yt), near(sb, yt), far(sb, yt), far(sa, yt))
    kit.face(m, [o[0], 0, o[1]], far(sa, yb), far(sb, yb), far(sb, yt), far(sa, yt))
    kit.face(m, [-d[1], 0, d[0]], near(sa, yb), far(sa, yb), far(sa, yt), near(sa, yt))
    kit.face(m, [d[1], 0, -d[0]], near(sb, yb), far(sb, yb), far(sb, yt), near(sb, yt))
  }
}

/** A small iron cross on the apex of a gable end. */
function cross(ctx: Context, b: BuildingPart, i: number, shape: Shape) {
  const ring = b.ring as P2[], n = ring.length, a = ring[i], c = ring[(i + 1) % n], o = outward(ring, i)
  const cuts = roofBreaks(a, c, shape.planes), l = Math.hypot(c[0] - a[0], c[1] - a[1])
  if (cuts.length < 3) return
  const tops = cuts.map(t => shape.eave + lift(shape.planes, side(a, c, t)))
  const k = tops.indexOf(Math.max(...tops)), y = tops[k], t = cuts[k]
  const m = 'smooth:2c2a28', h = .05 / l
  ctx.draw.kit.panel(m, side(a, c, t - h), side(a, c, t + h), y, y + .95, o, .04)
  ctx.draw.kit.panel(m, side(a, c, t - .26 / l), side(a, c, t + .26 / l), y + .55, y + .65, o, .04)
}

/** Galleries of niches, one for each floor, on the free long sides of a large building. */
function galleries(ctx: Context, b: BuildingPart, shape: Shape) {
  const { kit, ground } = ctx.draw, ring = b.ring as P2[], n = ring.length
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]), o = outward(ring, i)
    const probe: P2 = [(a[0] + c[0]) / 2 + o[0] * 1.2, (a[1] + c[1]) / 2 + o[1] * 1.2]
    if (l < 7 || ctx.rings.some(r => r !== ring && inside(probe, r))) return
    const top = Math.min(...[a, c].map(p => shape.eave + lift(shape.planes, p))) - .5, y0 = Math.max(ground(...a), ground(...c)) + .25
    const floors = Math.max(1, Math.round((top - y0) / 3.3)), storey = (top - y0) / floors
    if (storey < 1.6) return
    const bays = Math.max(1, Math.round(l / 9)), width = l / bays
    for (let f = 0; f < floors; f++) for (let k = 0; k < bays; k++)
      kit.panel('loculi:dcd7cc', side(a, c, (k * width + .5) / l), side(a, c, ((k + 1) * width - .5) / l), y0 + f * storey, y0 + (f + 1) * storey - .7, o, .05)
  })
}
