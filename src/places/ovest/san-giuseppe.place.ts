import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, offset, paint, type P2, type P3 } from '../kit.ts'
import { cespugli, type Bush } from '../../cespugli.ts'
import { poster } from './insegne.ts'

// Parish church of San Giuseppe Sposo di Maria, Serra Spiga (opened 1987), in prefabricated ribbed panels.
// u runs along the nave towards the entrance (ESE), v to its right (SSW). Heights from the 2009 LiDAR.
const f = frame(-1573, -2100, 108.5)
// The notch behind the front holds the lobby and the stained glass.
const NAVE: P2[] = [[-12.5, -8.6], [16.2, -8.2], [21.2, -2.6], [20.1, -2.2], [20.1, 3], [21.2, 4], [15.5, 8.4], [-12.4, 8], [-16, 6.2], [-18, 3.2], [-18, -3.6], [-15.6, -6.8]]
const APSE: P2[] = [[-12, -9], [-17.8, -14.3], [-24.2, -9.1], [-24.5, 7.9], [-18.9, 13.3], [-12, 7.9]]
const NORTH: P2[] = [[-7, -8], [-0.4, -14.4], [5.2, -14.1], [10.5, -8]]
const SOUTH: P2[] = [[9.6, 8], [4, 14], [-1.5, 13.9], [-6.5, 7.7]]
const world = (r: P2[]) => r.map(p => f.p2(...p))

function build(ground: Ground, mobile: boolean, signs: THREE.Group, bushes: Bush[]) {
  const kit = new Kit(), obstacles: Obstacle[] = []
  const low = (x: number, z: number) => ground(x, z) - 1
  const g = ground(...f.p2(23, .7))
  const solid = (ring: P2[], top: number) => obstacles.push({ ring, top })

  /** Hexahedron from two quads (bottom, top), for the leaning and sloping pieces. */
  const hull = (m: string, b: P3[], t: P3[]) => {
    const mid = [...b, ...t].reduce((s, p) => s.map((v, i) => v + p[i] / 8) as P3, [0, 0, 0] as P3)
    const face = (q: P3[]) => kit.face(m, q.reduce((s, p) => s.map((v, i) => v + (p[i] - mid[i]) / 4) as P3, [0, 0, 0] as P3), ...q)
    face(b); face(t)
    for (let i = 0; i < 4; i++) face([b[i], b[(i + 1) % 4], t[(i + 1) % 4], t[i]])
  }
  const box = (m: string, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => {
    const q = (y: number) => [f.p3(u0, y, v0), f.p3(u1, y, v0), f.p3(u1, y, v1), f.p3(u0, y, v1)]
    hull(m, q(y0), q(y1))
  }

  /** White panel walls: broad ribs two metres apart, fine corrugation between them, a red plinth, a coping. */
  const panels = (ring: P2[], top: number) => {
    kit.walls('panel', ring, low, top)
    kit.band('white', ring, top - .1, top + .1, .16)
    kit.walls('plinth', offset(ring, .05), low, (x, z) => ground(x, z) + .26)
    if (mobile) return
    const out = offset(ring, .12)
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length, b = ring[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 2)
      const da = [out[i][0] - a[0], out[i][1] - a[1]], db = [out[j][0] - b[0], out[j][1] - b[1]]
      const at = (s: number, proud: number): P2 => [a[0] + (b[0] - a[0]) * s / l + (da[0] + (db[0] - da[0]) * s / l) * proud, a[1] + (b[1] - a[1]) * s / l + (da[1] + (db[1] - da[1]) * s / l) * proud]
      const strip = (m: string, p: P2, q: P2) => kit.face(m, [da[0], 0, da[1]], [p[0], low(...p), p[1]], [q[0], low(...q), q[1]], [q[0], top - .1, q[1]], [p[0], top - .1, p[1]])
      for (let k = 0; k < n; k++) {
        const c = l * (k + .5) / n, w = .27, side: P3 = [b[0] - a[0], 0, b[1] - a[1]]
        strip('white', at(c - w, 1), at(c + w, 1))
        for (const e of [-1, 1]) { const [p, q] = [at(c + e * w, 1), at(c + e * w, 0)]; kit.face('white', side.map(v => v * e) as P3, [p[0], low(...p), p[1]], [q[0], low(...q), q[1]], [q[0], top - .1, q[1]], [p[0], top - .1, p[1]]) }
        for (let x = c + w + .09; x < c + l / n - w - .05 && x < l - .05; x += .085) strip('groove', at(x, .03), at(x + .028, .03))
      }
    })
  }
  /** Opening on the wall from a to b (local points), `w` metres wide at fraction t. */
  const opening = (m: string, a: P2, b: P2, t: number, w: number, y0: number, y1: number, lift = .16) => {
    const [p, q] = [f.p2(...a), f.p2(...b)], l = Math.hypot(q[0] - p[0], q[1] - p[1])
    const at = (s: number): P2 => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]
    const mid = at(.5), c = f.p2(0, 0), n: P2 = [(q[1] - p[1]) / l, (p[0] - q[0]) / l]
    const s = Math.sign(n[0] * (mid[0] - c[0]) + n[1] * (mid[1] - c[1]))
    kit.panel(m, at(t - w / 2 / l), at(t + w / 2 / l), g + y0, g + y1, [n[0] * s, n[1] * s], lift)
  }

  // Nave: flat metal roof inside the parapet, crossed by white ribs.
  const nave = world(NAVE), deck = g + 8.5
  panels(nave, g + 9)
  kit.cap('metal', nave, deck)
  solid(nave, g + 9.1)
  const span = (u: number) => {
    const vs = NAVE.flatMap(([au, av], i) => {
      const [bu, bv] = NAVE[(i + 1) % NAVE.length]
      return (au > u) !== (bu > u) ? [av + (bv - av) * (u - au) / (bu - au)] : []
    })
    return [Math.min(...vs) + .15, Math.max(...vs) - .15]
  }
  for (let u = -12.6; u < 17; u += 2.65) {
    const [v0, v1] = span(u)
    box('white', u - .17, u + .17, v0, v1, deck - .05, deck + .22)
  }
  // Clerestory on both flanks, and the tall slit near the front.
  for (const s of [-1, 1]) {
    const a: P2 = [-12.4, s * 8.1], b: P2 = [15.6, s * 8.35]
    for (let i = 0; i < 7; i++) {
      const t = (7.2 + i * 2.35) / 28
      opening('white', a, b, t, 1.15, 5.95, 7.3, .14)
      opening('glass', a, b, t, .9, 6.05, 7.15, .18)
    }
  }
  opening('glass', [15.5, 8.4], [21.2, 4], .45, .7, 1.2, 7.6)

  // Five-sided wrap at the west end: two floors of rooms under a folded standing-seam roof.
  const apse = world(APSE)
  panels(apse, g + 6.6)
  const inner = world([[-13, -7.6], [-16.6, -9.6], [-19.6, -6], [-19.8, 5.4], [-17.2, 8.6], [-13, 7]])
  for (let i = 0; i < apse.length - 1; i++) {
    const [a, b, c, d] = [apse[i], apse[i + 1], inner[i + 1], inner[i]]
    const p = (q: P2, y: number): P3 => [q[0], y, q[1]]
    kit.face('metal', [0, 1, 0], p(a, g + 6.35), p(b, g + 6.35), p(c, g + 7.15), p(d, g + 7.15))
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.3)
    for (let k = 1; k <= n && !mobile; k++) {
      const t = (k - .5) / n
      const e: P2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], h: P2 = [d[0] + (c[0] - d[0]) * t, d[1] + (c[1] - d[1]) * t]
      const w: P2 = [(b[0] - a[0]) / n * .025, (b[1] - a[1]) / n * .025]
      kit.face('white', [0, 1, 0], p([e[0] - w[0], e[1] - w[1]], g + 6.41), p([e[0] + w[0], e[1] + w[1]], g + 6.41), p([h[0] + w[0], h[1] + w[1]], g + 7.21), p([h[0] - w[0], h[1] - w[1]], g + 7.21))
    }
    // Hip flashing where the roof folds.
    kit.face('white', [0, 1, 0], p(a, g + 6.42), p(d, g + 7.22), p([d[0] + .3, d[1] + .3], g + 7.22), p([a[0] + .35, a[1] + .35], g + 6.42))
  }
  kit.cap('metal', inner, g + 7.15)
  solid(apse, g + 7.3)
  for (let i = 0; i < APSE.length - 1; i++) {
    const a = APSE[i], b = APSE[i + 1], n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.8)
    for (let k = 0; k < n; k++) for (const y of [1.2, 4]) opening('glass', a, b, (k + .5) / n, .9, y, y + 1.1)
  }

  // Low side chapels with flat white roofs; the southern one has the side door under a small canopy.
  for (const side of [NORTH, SOUTH]) {
    const ring = world(side)
    panels(ring, g + 4.6)
    kit.cap('white', ring, g + 4.4)
    solid(ring, g + 4.7)
  }
  opening('door', SOUTH[0], SOUTH[1], .42, 1.3, 0, 2.5)
  opening('white', SOUTH[0], SOUTH[1], .42, 2, 2.6, 2.95, .55)
  opening('glass', SOUTH[2], SOUTH[3], .5, 1, 1.4, 2.6)

  // Front, measured on the photograph: two blades that open towards the square, brick piers a metre behind their edges, an open belfry with the cross.
  const C = .39, EDGE = 23.6, BRICK = 22.6, BACK = 21.1, FLOOR = g + .42, SOFFIT = g + 12.95
  for (const s of [-1, 1]) {
    const p = (u: number, w: number, y: number) => f.p3(u, y, C + s * w), out = (du: number, dv: number): P3 => { const [a, b] = [f.p3(du, 0, dv * s), f.p3(0, 0, 0)]; return [a[0] - b[0], 0, a[2] - b[2]] }
    const y0 = g - 1, y1 = g + 12.9
    // Inner face, front edge, outer face down to the nave, back of the blade above its roof.
    kit.face('white', out(.6, -1), p(EDGE, 3.51, y0), p(BRICK, 2.58, y0), p(BRICK, 2.58, y1), p(EDGE, 3.51, y1))
    kit.face('white', out(1, 0), p(EDGE, 3.51, y0), p(EDGE, 3.73, y0), p(EDGE, 3.73, y1), p(EDGE, 3.51, y1))
    kit.face('white', out(-.6, 1), p(EDGE, 3.73, y0), p(BACK - .3, 2.75, y0), p(BACK - .3, 2.75, y1), p(EDGE, 3.73, y1))
    kit.face('white', out(-1, 0), p(BACK - .3, 2.75, y0), p(BACK - .3, 1.12, y0), p(BACK - .3, 1.12, y1), p(BACK - .3, 2.75, y1))
    kit.face('white', out(0, -1), p(BACK - .3, 1.12, y0), p(BRICK - .6, 1.12, y0), p(BRICK - .6, 1.12, y1), p(BRICK - .6, 1.12, y1), p(BACK - .3, 1.12, y1))
    // Brick pier with its courses, the wider joint every ninth one and the toothing beside both edges.
    kit.face('brick', out(1, 0), p(BRICK, 1.11, y0), p(BRICK, 2.58, y0), p(BRICK, 2.58, SOFFIT), p(BRICK, 1.11, SOFFIT))
    kit.face('brick', out(0, -1), p(BRICK, 1.11, y0), p(BRICK - .62, 1.11, y0), p(BRICK - .62, 1.11, SOFFIT), p(BRICK, 1.11, SOFFIT))
    if (!mobile) for (let y = FLOOR + .066, k = 1; y < SOFFIT; y += .066, k++) {
      const h = k % 9 ? .011 : .022, m = k % 9 ? 'mortar' : 'joint', line = (u: number, a: number, b: number, y: number, h: number, m: string) => kit.face(m, out(1, 0), p(u, a, y), p(u, b, y), p(u, b, y + h), p(u, a, y + h))
      line(BRICK + .006, 1.11, 2.58, y, h, m)
      kit.face(m, out(0, -1), p(BRICK, 1.104, y), p(BRICK - .62, 1.104, y), p(BRICK - .62, 1.104, y + h), p(BRICK, 1.104, y + h))
      const w = k % 2 ? .17 : .29
      for (const c of [1.11 + w, 2.58 - w]) line(BRICK + .008, c - .006, c + .006, y, .066, 'joint')
    }
  }
  // Cap: a soffit between the blades, a fascia of sheet metal with a joint along it.
  const plate = (_: number, back: number) => [f.p2(EDGE + .06, C - 3.77), f.p2(EDGE + .06, C + 3.77), f.p2(back, C + 2.8), f.p2(back, C - 2.8)] as P2[]
  kit.walls('white', plate(0, BACK - .35), g + 12.76, g + 13.18); kit.cap('white', plate(0, BACK - .35), g + 13.18); kit.cap('white', plate(0, BACK - .35), g + 12.9, [], true)
  if (!mobile) kit.walls('metal', offset(plate(0, BACK - .35), .008), g + 12.955, g + 12.975)
  box('metal', 22.2, 22.5, C - .15, C + .15, g + 13.18, g + 13.4); kit.add('door', new THREE.CylinderGeometry(.26, .1, .3, mobile ? 6 : 12).rotateZ(Math.PI / 2), new THREE.Matrix4().makeTranslation(...f.p3(22.5, g + 13.55, C)))
  // Middle: door under its lintel, name, window, the band behind the foot of the cross, then the open slot.
  const HALF = 1.11, origin = f.p2(0, 0), ahead = f.p2(1, 0).map((x, i) => x - origin[i]) as P2
  const wall = (m: string, u: number, a: number, b: number, y0: number, y1: number) => kit.panel(m, f.p2(u, C + a), f.p2(u, C + b), g + y0, g + y1, ahead, .001)
  box('white', BACK - .3, BRICK - .12, C - HALF, C + HALF, g + 8, g + 9.11); box('white', BACK - .3, BRICK - .12, C - HALF, C + HALF, g + 4.12, g + 4.46)
  box('white', BACK - .3, BACK, C - HALF, C + HALF, g + 7.92, g + 8.02)
  wall('white', 21.3, -HALF, HALF, 3.33, 4.13); for (const e of [-1, 1]) wall('white', 21.3, ...[e * 1.02, e * HALF].sort((a, b) => a - b) as [number, number], .4, 3.34)
  // The leaves stand open: a dim lobby with a glazed inner door and notices.
  for (const e of [-1, 1]) kit.panel('door', f.p2(21.3, C + e * 1.02), f.p2(22.15, C + e * 1.02), FLOOR, g + 3.3, f.p2(0, -e).map((x, i) => x - origin[i]) as P2, .03)
  wall('lobby', 20.3, -HALF, HALF, .4, 3.4); for (const e of [-1, 1]) kit.panel('lobby', f.p2(20.3, C + e * 1.02), f.p2(21.3, C + e * 1.02), FLOOR, g + 3.34, f.p2(0, -e).map((x, i) => x - origin[i]) as P2, 0)
  box('lobby', 20.3, 21.3, C - 1.02, C + 1.02, g + 3.33, g + 3.38)
  for (const [a, b, y0, y1, m] of [[-.95, .3, .45, 2.35, 'metal'], [-.88, -.3, .55, 2.27, 'glass'], [-.24, .23, .55, 2.27, 'glass'], [.42, .85, 1.1, 2.3, 'metal'], [.47, .62, 1.5, 1.8, 'panel'], [.66, .8, 1.3, 1.7, 'panel'], [-.8, -.4, 1.6, 1.9, 'panel']] as [number, number, number, number, string][]) wall(m, 20.32 + (m === 'metal' ? 0 : .02), a, b, y0, y1)
  wall('glass', BACK, -HALF, HALF, 4.46, 7.95)
  if (!mobile) {
    // Stained glass in greens and blues: a figure with a halo, its robe, the ground; the leading over it.
    const tile = (m: string, pts: P2[], lift = .01) => kit.face(m, [ahead[0], 0, ahead[1]], ...pts.map(([v, y]) => f.p3(BACK + lift, g + y, C + v)))
    tile('dusk', [[-1.05, 5.3], [1.05, 5.2], [1.05, 7.3], [-1.05, 7.3]]); tile('leaf', [[-1.05, 4.5], [1.05, 4.5], [1.05, 5.3], [.2, 5.45], [-1.05, 5.25]], .013)
    for (const [v, y] of [[.55, 6.55], [-.42, 6.62]]) { tile('straw', Array.from({ length: 10 }, (_, i): P2 => [v + .24 * Math.cos(i * .628), y + .24 * Math.sin(i * .628)]), .016); tile('skin', Array.from({ length: 8 }, (_, i): P2 => [v + .13 * Math.cos(i * .785), y - .02 + .16 * Math.sin(i * .785)]), .019); tile(v > 0 ? 'robe' : 'straw', [[v - .42, 4.95], [v + .4, 4.95], [v + .2, 6.35], [v - .18, 6.35]], .016) }
    for (const y of [5.32, 6.42, 7.4]) wall('metal', BACK + .03, -HALF, HALF, y, y + .06)
    for (const v of [-HALF, -.72, HALF - .06]) wall('metal', BACK + .03, v, v + .06, 4.46, 7.95)
    for (const [v0, v1] of [[-.7, .1], [1.05, .2]]) tile('metal', [[v0, 7.42], [v0 + .05, 7.42], [v1 + .05, 7.92], [v1, 7.92]], .03)
    for (const e of [-1, 1]) kit.panel('white', f.p2(BACK, C + e * (HALF - .005)), f.p2(BRICK - .6, C + e * (HALF - .005)), g + 4.46, g + 8, f.p2(0, -e).map((x, i) => x - origin[i]) as P2, 0)
  }
  const lettering = f.p3(21.33, g + 3.72, C)
  poster(signs, [lettering[0], lettering[2]], ahead, lettering[1], 2.1, .6, 'san-giuseppe', '#eceae4', (g, w, h) => {
    g.fillStyle = '#2d2620'
    g.font = 'italic bold ' + Math.floor(h * .36) + 'px serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    ;['Comunità Parrocchiale', 'San Giuseppe Sposo di Maria'].forEach((line, i) => g.fillText(line, w / 2, h * (i + .5) / 2, w * .97))
  })
  box('cross', 22.8, 22.98, C - .1, C + .1, g + 7.45, g + 12.9); box('cross', 22.8, 22.98, C - 1.08, C + 1.05, g + 11.2, g + 11.42)
  solid(f.rect(BACK - .4, BRICK, C - 2.8, C + 2.8), g + 13.6)
  for (const s of [-1, 1]) obstacles.push({ ring: [f.p2(BRICK, C + s * 2.58), f.p2(EDGE, C + s * 3.51), f.p2(EDGE, C + s * 3.73), f.p2(BRICK, C + s * 3.2)], top: g + 13.2 })
  obstacles.push({ ring: plate(0, BACK - .35), top: g + 13.6, overhead: true })
  if (!mobile) { box('notice', EDGE - .55, EDGE - .5, C - 3.05, C - 2.72, g + 2, g + 2.75) }

  // Platform and four dark steps, planters with shrubs on it and jars at its foot.
  const tread = (u: number, w: number, y: number) => { const ring = f.rect(20.6, u, C - w, C + w); kit.prism('step', ring, g - 1, y); if (!mobile) kit.band('nosing', ring, y - .05, y + .004, .03); obstacles.push({ ring, top: y, tread: true }) }
  for (let i = 3; i >= 0; i--) tread(26.4 + i * .37, 4.4 + i * .3, FLOOR - i * .165)
  for (const s of [-1, 1]) {
    const c = f.p2(25, C + s * 3.35), at = (y: number) => new THREE.Matrix4().makeTranslation(c[0], y, c[1]), sides = mobile ? 6 : 16
    kit.add('clay', new THREE.LatheGeometry([[0, 0], [.36, 0], [.4, .05], [.42, .32], [.45, .36], [.42, .4], [.44, .55], [.4, .57], [.38, .5], [0, .5]].map(([r, y]) => new THREE.Vector2(r, y)), sides), at(FLOOR))
    const round = (x: number, z: number, r: number) => Array.from({ length: 8 }, (_, i): P2 => [x + r * Math.cos(i * Math.PI / 4), z + r * Math.sin(i * Math.PI / 4)])
    bushes.push({ ring: round(...c, .47), base: FLOOR + .5, height: .62, round: true, color: 0x6a7440 })
    obstacles.push({ ring: round(...c, .45), top: FLOOR + 1 })
    const d = f.p2(28.3, C + s * 2.95), y = ground(...d)
    kit.add('terracotta', new THREE.LatheGeometry([[0, 0], [.2, 0], [.22, .05], [.19, .1], [.27, .3], [.3, .5], [.27, .56], [.31, .6], [.3, .64], [.25, .62], [0, .58]].map(([r, h]) => new THREE.Vector2(r, h)), sides), new THREE.Matrix4().makeTranslation(d[0], y, d[1]))
    bushes.push({ ring: round(...d, .27), base: y + .58, height: .42, round: true, color: 0x7f9a3a })
    obstacles.push({ ring: round(...d, .3), top: y + .9 })
  }

  return { kit, obstacles }
}

const place: Place = {
  name: 'Chiesa di San Giuseppe',
  replace: ['c85888f7949d4eaa-0'],
  build(ground, _buildings, mobile) {
    const signs = new THREE.Group()
    const bushes: Bush[] = [], { kit, obstacles } = build(ground, mobile, signs, bushes)
    const object = kit.build({
      ...Object.fromEntries(Object.entries({
        panel: 0xdfe0dd, white: 0xecebe6, groove: 0xc3c6c6, plinth: 0x7d4a40, metal: 0x6f7272, brick: 0xae7b6e, mortar: 0x92665d, joint: 0x79534c, glass: 0x2b3a44, door: 0x5b3527, cross: 0xb5805f,
        lobby: 0x4a4742, step: 0x5d5e5f, nosing: 0x3d3f41, clay: 0xc79a80, terracotta: 0xb06a58, dusk: 0x3f5a66, leaf: 0x55705a, straw: 0x9a9a62, skin: 0xa58a6c, robe: 0x4f6f74, notice: 0xd6dc62,
      }).map(([k, c]) => [k, paint(c, 'smooth')])),
    })
    if (signs.children.length) object.add(...signs.children)
    object.add(cespugli(bushes, mobile))
    return { object, obstacles }
  },
}
export default place
