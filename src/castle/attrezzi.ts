import * as THREE from 'three'
import { random, type Ground, type Obstacle, type Point } from '../geo.ts'
import { onPhone } from '../telefono.ts'
import type { Batch, Key, Vec } from './batch.ts'
import { arch, area, at, frame, lerp, tools, type Frame, type UV } from './build.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'
import type { Riquadro } from './tavola.ts'

export const C = {
  wall: 0xf4f1ea, light: 0xfffaf2, sun: 0xfff0dc, plaster: 0xd8d1c2, ash: 0xefece3, tower: 0xf3e6c8, dark: 0x2d2924, glass: 0x4b5a66, vault: 0xa1978a, back: 0x635b50, soffit: 0xb9ad98,
  iron: 0x72756f, steel: 0xa8acaa, grey: 0x9fa09f, gravel: 0xd6ccb8, grass: 0x818f4f, path: 0xc3bcae, lift: 0xd6c9a8, curb: 0xd3cabb,
  tile: 0xd3c5b2, tileOld: 0xc9b8a2, moss: 0x728050, brick: 0xa87a62, gutter: 0x4a3830,
}

/** Opening of a photographed wall: `ring` is cut on the face, `fondo` closes it `depth` metres behind, smaller where the sides are splayed. */
export type Foro = { ring: UV[], depth: number, fondo?: UV[], reveal?: Riquadro | [Key, number], back?: Riquadro | number | null }

/** The tools of the castle: everything is in local metres, x east, z south, y above the courtyard. */
export function attrezzi(b: Batch, ground: Ground, toWorld: (p: Point) => Point, base: number, solids: Obstacle[]) {
  const T = tools(b), { flat, fbox, prism } = T, phone = onPhone(), rng = random(1953)
  const gl = (x: number, z: number) => ground(...toWorld([x, z])) - base
  const solid = (ring: Point[], top: number, tread?: true) => { solids.push({ ring: ring.map(toWorld), top: base + top, ...(tread ? { tread } : {}) }) }
  /** Strips of ground side by side: x and height at each edge, from z0 to z1. */
  const strisce = (key: Key, color: number, edges: [number, number][], z0: number, z1: number) => edges.slice(1).forEach(([x, y], i) => {
    const [u, v] = edges[i]
    b.face(key, color, [0, 1, 0], [u, v, z0], [x, y, z0], [x, y, z1], [u, v, z1])
  })
  /** Shrubs on the ground: x, z and height in decimetres. */
  const plants = (list: [number, number, number][]) => addPlants(list.map(([x, z, h]) => { const [u, v] = toWorld([x, z]); return plant(u, base + gl(x, z) - .1, v, kinds.shrub, h, rng) }))
  const lowest = (a: Point, c: Point, n = 10) => Math.min(...Array.from({ length: n + 1 }, (_, i) => gl(...lerp(a, c, i / n))))
  const ring4 = (a: Point, c: Point, thick: number): Point[] => {
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]), n: Point = [-(c[1] - a[1]) / l * thick / 2, (c[0] - a[0]) / l * thick / 2]
    return [[a[0] + n[0], a[1] + n[1]], [c[0] + n[0], c[1] + n[1]], [c[0] - n[0], c[1] - n[1]], [a[0] - n[0], a[1] - n[1]]]
  }
  /** Frame on the outer face of the edge p-q, with u growing from p towards q. */
  const facing = (p: Point, q: Point, centre: Point) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1])
    let n: Point = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]
    if ((p[0] + q[0] - 2 * centre[0]) * n[0] + (p[1] + q[1] - 2 * centre[1]) * n[1] < 0) n = [-n[0], -n[1]]
    const F = frame(p, n)
    return F.d[0] * (q[0] - p[0]) + F.d[1] * (q[1] - p[1]) > 0 ? { F, len: l } : { F: frame(q, n), len: l }
  }

  function triangles(F: Frame, outline: UV[], holes: UV[][], o: number, put: (p: [Vec, Vec, Vec], st: [UV, UV, UV]) => void) {
    const v = (r: UV[]) => r.map(p => new THREE.Vector2(...p)), all = [...outline, ...holes.flat()]
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v(outline), holes.map(v)))
      put([at(F, ...all[i], o), at(F, ...all[j], o), at(F, ...all[k], o)], [all[i], all[j], all[k]])
  }
  /** Polygon on a wall seen in the sheet. Phones get the plain material instead. */
  function foto(F: Frame, nome: Riquadro, outline: UV[], holes: UV[][] = [], o = 0, plain: [Key, number] = ['rubble', C.wall], map = (st: UV) => st) {
    const out: Vec = [F.n[0], 0, F.n[1]]
    triangles(F, outline, holes, o, (p, st) => phone ? b.face(plain[0], plain[1], out, ...p) : b.foto(nome, out, p, st.map(map) as [UV, UV, UV]))
  }
  /** Wall with its openings: face, sides and back of each one. */
  function parete(F: Frame, nome: Riquadro, outline: UV[], fori: Foro[], plain: [Key, number] = ['rubble', C.wall]) {
    foto(F, nome, outline, fori.map(f => f.ring), 0, plain)
    for (const { ring, depth, fondo = ring, reveal = ['ashlar', C.ash] as [Key, number], back = C.dark } of fori) {
      const s = Math.sign(area(ring))
      ring.forEach((p, i) => {
        const j = (i + 1) % ring.length, q = ring[j], n: UV = [-(q[1] - p[1]) * s, (q[0] - p[0]) * s], a = at(F, ...p), c = at(F, ...q), d = at(F, ...fondo[j], -depth), e = at(F, ...fondo[i], -depth)
        const out: Vec = [F.d[0] * n[0] + F.n[0] * .2, n[1], F.d[1] * n[0] + F.n[1] * .2]
        if (typeof reveal !== 'string') b.face(reveal[0], reveal[1], out, a, c, d, e)
        else if (phone) b.face('plain', C.plaster, out, a, c, d, e)
        else { b.foto(reveal, out, [a, c, d], [p, q, fondo[j]]); b.foto(reveal, out, [a, d, e], [p, fondo[j], fondo[i]]) }
      })
      if (back === null) continue
      if (typeof back === 'number') flat(F, 'plain', back, fondo, -depth)
      else foto(F, back, fondo, [], -depth, ['plain', C.glass])
    }
  }

  // ---- openings painted on the plain walls --------------------------------------------------------
  function opening(F: Frame, u: number, y: number, w: number, h: number, o: { arch?: 0 | 1 | 2, glass?: number, frame?: number, rim?: number } = {}) {
    const kind = o.arch ?? 0, rim = o.rim ?? .2
    const shape = (w: number, h: number, y: number): UV[] => kind ? arch(u, y, w, h, kind === 2) : [[u - w / 2, y], [u + w / 2, y], [u + w / 2, y + h], [u - w / 2, y + h]]
    if (kind) flat(F, 'ashlar', o.frame ?? C.ash, shape(w + 2 * rim, h + rim, y - .1), .04)
    else fbox(F, 'ashlar', o.frame ?? C.ash, u - w / 2 - rim, u + w / 2 + rim, y - rim, y + h + rim, -.05, .05)
    flat(F, 'plain', o.glass ?? C.dark, shape(w, h, y), .06)
  }
  /** Walled-up arch: the stones of the arch and a panel of lighter masonry. */
  function niche(F: Frame, u: number, y: number, w: number, h: number) {
    flat(F, 'ashlar', C.ash, arch(u, y, w + .6, h + .3, false), .03)
    flat(F, 'rubble', 0xd6cfbf, arch(u, y + .05, w, h, false), .05)
  }
  /** Band of cut stone around an arch whose hole is already in the wall. */
  function archRing(F: Frame, u: number, y: number, w: number, h: number, thick: number, pointed = false) {
    const inner = arch(u, y, w, h, pointed), outer = arch(u, y, w + 2 * thick, h + thick, pointed)
    for (let i = 0; i < inner.length - 1; i++) flat(F, 'ashlar', C.ash, [inner[i], inner[i + 1], outer[i + 1], outer[i]], .05)
  }
  const quoin = (F: Frame, u: number, y0: number, y1: number, w = .8, o = .06) => fbox(F, 'ashlar', C.ash, u - w / 2, u + w / 2, y0, y1, 0, o)
  /** Merlons on the front half of a wall: `pitch` apart, `gap` between them, a few worn down. */
  const merli = (F: Frame, u0: number, u1: number, top: (u: number) => number, h: number, pitch: number, gap: number, o0 = -.5, o1 = 0, key: Key = 'rubble') => {
    for (let u = u0; u + pitch - gap <= u1 + .01; u += pitch) {
      const y = top(u + pitch / 2), worn = rng() < .16 ? .35 + rng() * .3 : rng() * .12
      fbox(F, key, C.wall, u + gap / 2, u + pitch - gap / 2, y - .1, y + h - worn, o0, o1)
      const P = (u: number, o: number) => at(F, u, 0, o), [p, q] = [P(u + gap / 2, o0), P(u + pitch - gap / 2, o0)]
      b.face(key, C.wall, [-F.n[0], 0, -F.n[1]], [p[0], y - .1, p[2]], [q[0], y - .1, q[2]], [q[0], y + h - worn, q[2]], [p[0], y + h - worn, p[2]])
    }
  }
  function bar(a: Vec, c: Vec, t = .035, color = C.iron) {
    const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize()
    const axis = Math.abs(d.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)
    const h = new THREE.Vector3().crossVectors(d, axis).normalize().multiplyScalar(t), v = new THREE.Vector3().crossVectors(h, d).normalize().multiplyScalar(t)
    const corner = (p: Vec, i: number): Vec => { const s = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i]; return [p[0] + h.x * s[0] + v.x * s[1], p[1] + h.y * s[0] + v.y * s[1], p[2] + h.z * s[0] + v.z * s[1]] }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, mid: Vec = [(corner(a, i)[0] + corner(a, j)[0]) / 2 - a[0], (corner(a, i)[1] + corner(a, j)[1]) / 2 - a[1], (corner(a, i)[2] + corner(a, j)[2]) / 2 - a[2]]
      b.face('plain', color, mid, corner(a, i), corner(a, j), corner(c, j), corner(c, i))
    }
  }
  /** Steel handrail on posts, level or following a slope from height ya to yc. */
  function railing(a: Point, c: Point, ya: number, h = 1, step = 3, yc = ya, bars: readonly (readonly [number, number])[] = [[.45, .035], [1, .035]], post = .04, color = C.iron) {
    const n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / step))
    for (let i = 0; i <= n; i++) { const p = lerp(a, c, i / n), y = ya + (yc - ya) * i / n; bar([p[0], y, p[1]], [p[0], y + h, p[1]], post, color) }
    for (const [k, r] of bars) bar([a[0], ya + h * k, a[1]], [c[0], yc + h * k, c[1]], r, color)
  }
  /** Rubble wall along a line, with an uneven top that follows `top`, and its collisions. */
  function muretto(line: Point[], thick: number, foot: (p: Point) => number, top: (p: Point) => number, step = 1.5, rough = .3, color = C.wall, key: Key = 'rubble') {
    line.slice(1).forEach((q, k) => {
      const p = line[k], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step))
      for (let i = 0; i < n; i++) {
        const a = lerp(p, q, i / n), c = lerp(p, q, (i + 1) / n), m = lerp(a, c, .5), y = top(m) + (rng() - .5) * rough
        prism(key, color, ring4(a, c, thick), Math.min(foot(a), foot(c)), y)
        solid(ring4(a, c, thick), y)
      }
    })
  }
  return { ...T, b, phone, rng, gl, solid, solids, toWorld, base, strisce, plants, lowest, ring4, facing, foto, parete, opening, niche, archRing, quoin, merli, bar, railing, muretto }
}
export type Attrezzi = ReturnType<typeof attrezzi>
