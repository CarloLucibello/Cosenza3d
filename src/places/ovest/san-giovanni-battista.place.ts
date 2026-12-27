import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, offset, paint, type P2, type P3 } from '../kit.ts'
import { poster } from './insegne.ts'

// Church by eng. Domenico Gallo (1995, built 1997-2000). Roof vertices [x, y, z] fitted to the 2009 LiDAR
// (mean deviation 0.56 m); topology, holes, cross and fronts from a drone video.
const R = {
  H: [-1217.2, 281.7, -1644.1],
  mC: [-1218.1, 275.2, -1629.9], mA: [-1205.3, 275.1, -1636.5], mB: [-1208.3, 277.3, -1649.8], mQ: [-1223.3, 278.6, -1649.3],
  C: [-1218.3, 274.1, -1615.4], V: [-1207.9, 268.6, -1623.6], A: [-1193.9, 271.8, -1628.7], W: [-1195.8, 269.2, -1644.4],
  B: [-1202.7, 271.2, -1652.8], N: [-1217.0, 273.9, -1658.8], Q: [-1231.1, 273.3, -1652.3], F: [-1233.4, 271.1, -1637.8],
  D: [-1232.5, 266.1, -1625.0],
} satisfies Record<string, P3>
type V = keyof typeof R

const faces = (list: string) => list.split(',').map(t => t.split(' ').map(k => R[k as V] as P3))
const pink = faces('H mA mC,mC mA V,mC V C,mA A V,H mB mA,mA mB W,mA W A,mB B W,H mC F,F mC D,D mC C')
const dark = faces('H mQ mB,mB mQ N,mB N B,mQ Q N,H F mQ,mQ F Q')
const roof = [...pink, ...dark]
const eaves: V[] = ['C', 'V', 'A', 'W', 'B', 'N', 'Q', 'F', 'D']
const ridges = ['H mC C', 'H mA A', 'H mB B', 'H mQ Q', 'H F', 'H N', 'mC V', 'mA V']

const plane = ([a, b, c]: P3[], x: number, z: number) => {
  const det = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])
  const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / det
  const v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / det
  return { y: a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]), out: Math.max(-u, -v, u + v - 1) }
}
/** Roof height over a point; outside the roof, the plane of the closest face. */
const roofAt = (x: number, z: number) => roof.map(t => plane(t, x, z)).reduce((p, q) => q.out < p.out ? q : p).y

const lerp = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const xz = (p: P3): P2 => [p[0], p[2]]
const toward = (p: P2, q: P2, d: number): P2 => lerp(p, q, d / Math.hypot(q[0] - p[0], q[1] - p[1]))
const centre = xz(R.H)
const inset = (k: V, d: number) => toward(xz(R[k]), centre, d)

const tube = (kit: Kit, m: string, a: P3, b: P3, r: number, sides = 5) => {
  const from = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(from), length = d.length()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
  kit.add(m, new THREE.CylinderGeometry(r, r, length, sides),
    new THREE.Matrix4().compose(from.addScaledVector(d, length / 2), q, new THREE.Vector3(1, 1, 1)))
}
const disc = (p: P2, r: number, n = 8): P2[] => Array.from({ length: n }, (_, i) =>
  [p[0] + r * Math.cos(i * 2 * Math.PI / n), p[1] + r * Math.sin(i * 2 * Math.PI / n)])

/** Part of a convex polygon inside a roof face, seen from above. */
function clip(poly: P2[], t: P3[]) {
  const [a, b, c] = t.map(xz)
  const s = Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
  return [[a, b], [b, c], [c, a]].reduce((ring, [p, q]) => {
    const side = (r: P2) => s * ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
    return ring.flatMap((r, i) => {
      const n = ring[(i + 1) % ring.length], d = side(r), e = side(n)
      const cut: P2[] = (d < 0) !== (e < 0) ? [lerp(r, n, d / (d - e))] : []
      return d >= 0 ? [r, ...cut] : cut
    })
  }, poly)
}

function build(ground: Ground, mobile: boolean, signs: THREE.Group) {
  const kit = new Kit(), obstacles: Obstacle[] = []
  const low = (x: number, z: number) => ground(x, z) - 1
  const lift = (p: P3, d: number): P3 => [p[0], p[1] + d, p[2]]

  // Folded roof, with a wooden soffit underneath.
  for (const [list, m] of [[pink, 'roof'], [dark, 'slate']] as const) for (const t of list) {
    kit.face(m, [0, 1, 0], ...t)
    kit.face('wood', [0, -1, 0], ...t.map(p => lift(p, -.35)))
    // Three by three pieces: collisions follow the slope.
    const at = (i: number, j: number): P3 => [0, 1, 2].map(k => t[0][k] + (t[1][k] - t[0][k]) * i / 3 + (t[2][k] - t[0][k]) * j / 3) as P3
    for (let i = 0; i < 3; i++) for (let j = 0; i + j < 3; j++) {
      for (const tri of [[at(i, j), at(i + 1, j), at(i, j + 1)], ...i + j < 2 ? [[at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]] : []])
        obstacles.push({ ring: tri.map(xz), top: Math.max(...tri.map(p => p[1])), overhead: true })
    }
  }
  // Timber fascia and pale metal edge all round.
  eaves.forEach((k, i) => {
    const a = R[k] as P3, b = R[eaves[(i + 1) % eaves.length]] as P3
    const mid = lerp(xz(a), xz(b), .5), n: P2 = [b[2] - a[2], a[0] - b[0]]
    const s = Math.sign(n[0] * (mid[0] - centre[0]) + n[1] * (mid[1] - centre[1])), l = Math.hypot(...n)
    const out: P3 = [n[0] * s / l, 0, n[1] * s / l]
    const move = (p: P3, d: number, y: number): P3 => [p[0] + out[0] * d, p[1] + y, p[2] + out[2] * d]
    kit.face('wood', out, move(a, 0, -.85), move(b, 0, -.85), move(b, 0, 0), move(a, 0, 0))
    kit.face('white', out, move(a, .1, -.1), move(b, .1, -.1), move(b, .1, .18), move(a, .1, .18))
    kit.face('white', [0, 1, 0], move(a, .1, .18), move(b, .1, .18), move(b, -.25, .18), move(a, -.25, .18))
  })
  for (const line of ridges) {
    const p = line.split(' ').map(k => R[k as V] as P3)
    p.slice(1).forEach((b, i) => tube(kit, 'concrete', lift(p[i], .04), lift(b, .04), .14, 4))
  }
  // The two openings in the roof, crossed by white steel.
  const holes: P2[][] = [[[-1226.2, -1636.8], [-1220.4, -1642.2], [-1220.2, -1632.6]], [[-1225.4, -1652.2], [-1222, -1655.6], [-1219.2, -1653.6], [-1221, -1650]]]
  const onRoof = (p: P2, d: number): P3 => [p[0], roofAt(...p) + d, p[1]]
  for (const hole of holes) {
    for (const t of roof) {
      const piece = clip(hole, t)
      if (piece.length > 2) kit.face('glass', [0, 1, 0], ...piece.map((p): P3 => [p[0], plane(t, ...p).y + .07, p[1]]))
    }
    hole.forEach((p, i) => tube(kit, 'white', onRoof(p, .2), onRoof(hole[(i + 1) % hole.length], .2), .12))
    tube(kit, 'white', onRoof(lerp(hole[0], hole[1], .5), .2), onRoof(lerp(hole[1], hole[2], .6), .2), .09)
  }

  // Brick walls under the overhang. The south-east front is recessed around the entrance.
  const front = (t: number, d: number) => toward(lerp(xz(R.V), xz(R.A), t), [lerp(xz(R.V), xz(R.A), t)[0] - 3.4, lerp(xz(R.V), xz(R.A), t)[1] - 9.4], d)
  const porch = (t: number, d: number): P2 => { const p = lerp(xz(R.C), xz(R.V), t); return [p[0] - .61 * d, p[1] - .79 * d] }
  const jamb = front(.3, 1.3), corner = front(.88, 1.3)
  const walls: P2[] = [porch(.1, 6), porch(.93, 5), jamb, corner, inset('A', 3.2), inset('W', 2), inset('B', 2),
    inset('N', 2), inset('Q', 2.2), inset('F', 2.2), inset('D', 2), inset('C', 6)]
  const dense: P2[] = walls.flatMap((a, i) => {
    const b = walls[(i + 1) % walls.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
    return Array.from({ length: n }, (_, k) => lerp(a, b, k / n))
  })
  kit.walls('brick', dense, low, (x, z) => roofAt(x, z) - .25)
  obstacles.push({ ring: walls, top: ground(...centre) + 6 })

  const outward = (a: P2, b: P2): P2 => {
    const n: P2 = [b[1] - a[1], a[0] - b[0]], mid = lerp(a, b, .5), l = Math.hypot(...n)
    const s = Math.sign(n[0] * (mid[0] - centre[0]) + n[1] * (mid[1] - centre[1])) / l
    return [n[0] * s, n[1] * s]
  }
  /** Panel on the wall a–b, `w` metres wide at fraction t, between two heights above the ground there. */
  const panel = (m: string, a: P2, b: P2, t: number, w: number, y0: number, y1: number, lift = .08) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), p = lerp(a, b, t - w / 2 / l), q = lerp(a, b, t + w / 2 / l)
    const g = ground(...lerp(a, b, t))
    kit.panel(m, p, q, g + y0, g + y1, outward(a, b), lift)
  }
  /** The T-shaped windows: a wide barred light over a narrow one, under a red lintel. */
  const tee = (a: P2, b: P2, t: number, sill: number) => {
    panel('glass', a, b, t, 2.6, sill + 1.6, sill + 2.7)
    panel('glass', a, b, t, .9, sill, sill + 1.6)
    panel('wood', a, b, t, 3, sill + 2.7, sill + 2.95, .14)
    if (mobile) return
    for (const y of [sill + 1.95, sill + 2.35]) panel('concrete', a, b, t, 2.6, y, y + .05, .11)
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    for (let u = -1.05; u <= 1.06; u += .35) panel('concrete', a, b, t + u / l, .05, sill + (Math.abs(u) < .45 ? 0 : 1.6), sill + 2.7, .12)
  }
  tee(jamb, corner, .74, .5)
  tee(jamb, corner, .74, 4.9)
  const out = outward(jamb, corner), sign = lerp(jamb, corner, .3)
  // Raised metal letters.
  poster(signs, [sign[0] + out[0] * .12, sign[1] + out[1] * .12], out, ground(...sign) + 2.9, 3.4, 2.1, 'san-giovanni-battista', null, (g, w, h) => {
    g.fillStyle = '#e4e2dc'
    g.font = 'bold ' + Math.floor(h * .286) + 'px sans-serif'
    g.textBaseline = 'middle'
    ;['SAN', 'GIOVANNI', 'BATTISTA'].forEach((line, i) => g.fillText(line, 0, h * (i + .5) / 3, w))
  }, 256)
  // Toothed brick corners.
  for (let y = 0; y < 30; y++) {
    const g = ground(...corner), h = g + y * .28
    if (h + .2 > roofAt(...corner) - .9) break
    kit.add('brick', new THREE.BoxGeometry(y % 2 ? .5 : .3, .14, y % 2 ? .5 : .3), new THREE.Matrix4().makeRotationY(Math.atan2(...out) + Math.PI / 4).setPosition(corner[0], h + .1, corner[1]))
  }
  // Glazed entrance with dark frames.
  for (const [a, b, bays] of [[porch(.1, 6), porch(.93, 5), 7], [porch(.93, 5), jamb, 2]] as const) {
    for (let i = 0; i < bays; i++) {
      const t = (i + .5) / bays, w = Math.hypot(b[0] - a[0], b[1] - a[1]) / bays
      panel('glass', a, b, t, w - .18, 0, 3.3)
      if (!mobile) panel('concrete', a, b, t, w - .18, 2.45, 2.55, .11)
    }
  }
  // Sides not seen in any photo: the same T windows.
  for (const [i, t] of [[3, .5], [4, .5], [5, .5], [6, .5], [8, .5], [9, .5]] as const) tee(walls[i], walls[(i + 1) % walls.length], t, 1)

  // Brick annex with the terrace, left of the entrance.
  const annex: P2[] = [porch(.08, 1.2), porch(.46, 1.2), porch(.46, 6.4), porch(.08, 6.4)]
  const terrace = ground(...porch(.25, 1.2)) + 3.6
  kit.walls('brick', annex, low, terrace)
  kit.band('concrete', annex, terrace, terrace + .35, .3); kit.cap('concrete', annex, terrace + .35)
  obstacles.push({ ring: annex, top: terrace + 1.4 })
  for (let i = 0; i < 2; i++) {
    const a = annex[i], b = annex[i + 1]
    tube(kit, 'slate', [a[0], terrace + 1.4, a[1]], [b[0], terrace + 1.4, b[1]], .05)
    for (let k = 0, n = mobile ? 3 : 14; k <= n; k++) {
      const p = lerp(a, b, k / n)
      tube(kit, 'slate', [p[0], terrace + .3, p[1]], [p[0], terrace + 1.4, p[1]], .03, 4)
    }
  }
  panel('glass', annex[0], annex[1], .72, 1.8, 0, 2.7)

  // The forked pillar under the valley, with the statue of Christ on its plinth.
  const v = R.V as P3, d: P2 = [.34, .94], along: P2 = [.94, -.34]
  const at = (u: number, w: number, y: number): P3 => [v[0] + along[0] * u + d[0] * w, y, v[2] + along[1] * u + d[1] * w]
  const g = ground(v[0], v[2])
  for (const s of [-1, 1]) tube(kit, 'concrete', at(s * .25, -.2, g - .5), at(s * .85, -.3, v[1] - .3), .24, 4)
  tube(kit, 'concrete', at(0, -.2, g - .5), at(0, -.2, v[1] - .7), .28, 4)
  const base = xz(at(-.6, .8, 0))
  kit.prism('concrete', disc(base, .85, 4), low, g + 2.1)
  obstacles.push({ ring: disc(base, 1.2), top: g + 4.3 })
  kit.add('white', new THREE.CylinderGeometry(.22, .48, 1.6, 8), new THREE.Matrix4().makeTranslation(base[0], g + 2.9, base[1]))
  kit.add('white', new THREE.SphereGeometry(.23, 8, 6), new THREE.Matrix4().makeTranslation(base[0], g + 3.92, base[1]))
  for (const s of [-1, 1]) tube(kit, 'white', [base[0], g + 3.4, base[1]], [base[0] + along[0] * s * .95 + d[0] * .2, g + 3.6, base[1] + along[1] * s * .95 + d[1] * .2], .11)

  // Fountain in the forecourt.
  const fountain: P2 = [-1199, -1617], f = ground(...fountain)
  const ring = (m: string, r: number, top: number) => kit.prism(m, disc(fountain, r, 16), low, f + top)
  ring('concrete', 2, .2); ring('concrete', 1.6, .4); ring('concrete', 1.3, .6)
  kit.add('white', new THREE.CylinderGeometry(1.25, .85, .45, 16), new THREE.Matrix4().makeTranslation(fountain[0], f + .82, fountain[1]))
  kit.cap('glass', disc(fountain, 1.05, 16), f + 1.07)
  kit.add('concrete', new THREE.CylinderGeometry(.18, .28, .8, 8), new THREE.Matrix4().makeTranslation(fountain[0], f + 1.4, fountain[1]))
  kit.add('white', new THREE.CylinderGeometry(.68, .3, .24, 14), new THREE.Matrix4().makeTranslation(fountain[0], f + 1.9, fountain[1]))
  obstacles.push({ ring: disc(fountain, 2), top: f + 2.1 })

  // Great tubular cross through the roof.
  const cross: P2 = [-1221, -1639], top = 295, arm = 289.6, axis: P2 = [-.19, .98]
  tube(kit, 'rust', [cross[0], low(...cross), cross[1]], [cross[0], top, cross[1]], .55, 12)
  const end = (s: number): P2 => [cross[0] + axis[0] * s, cross[1] + axis[1] * s]
  tube(kit, 'rust', [end(-4.8)[0], arm, end(-4.8)[1]], [end(4.8)[0], arm, end(4.8)[1]], .48, 12)
  obstacles.push({ ring: disc(cross, .6), top })
  obstacles.push({ ring: [[end(-4.8)[0] - .5, end(-4.8)[1]], [end(-4.8)[0] + .5, end(-4.8)[1]], [end(4.8)[0] + .5, end(4.8)[1]], [end(4.8)[0] - .5, end(4.8)[1]]], top: arm + .5, overhead: true })

  // White space frames running from the eaves down to concrete shoes at the points of the star.
  const shoe = (p: P2, to: P2, h: number) => {
    const a = toward(p, to, 1.8), n: P2 = [(a[1] - p[1]) * .35, (p[0] - a[0]) * .35]
    const q: P2[] = [[p[0] + n[0], p[1] + n[1]], [a[0] + n[0], a[1] + n[1]], [a[0] - n[0], a[1] - n[1]], [p[0] - n[0], p[1] - n[1]]]
    kit.prism('concrete', q, low, ground(...p) + h)
    obstacles.push({ ring: q, top: ground(...p) + h })
  }
  for (const [tip, k0, k1] of [[[-1241.56, -1644.63], 'F', 'Q'], [[-1228.68, -1664.71], 'Q', 'N'], [[-1204.79, -1663.84], 'N', 'B']] as const) {
    const p: P2 = [tip[0], tip[1]], a = R[k0] as P3, b = R[k1] as P3
    const t: P3 = [p[0], ground(...p) + 2, p[1]]
    shoe(p, centre, 2)
    const chord = (e: P3, u: number, y: number): P3 => [t[0] + (e[0] - t[0]) * u, t[1] + (e[1] + y - t[1]) * u, t[2] + (e[2] - t[2]) * u]
    const along = (e: P3, u: number) => chord(e, u, -.3)
    tube(kit, 'white', t, along(a, 1), .22); tube(kit, 'white', t, along(b, 1), .22)
    for (const u of [.36, .68, 1]) tube(kit, 'white', along(a, u), along(b, u), .15)
    tube(kit, 'white', along(a, .36), along(b, .68), .11); tube(kit, 'white', along(b, .68), along(a, 1), .11)
    for (const e of [a, b]) {
      tube(kit, 'white', t, chord(e, 1, -3), .16)
      tube(kit, 'white', chord(e, 1, -3), along(e, 1), .13); tube(kit, 'white', chord(e, .68, -3), along(e, .68), .11)
      tube(kit, 'white', chord(e, .68, -3), along(e, 1), .09)
    }
    obstacles.push({ ring: [p, xz(a), xz(b)], top: (t[1] + a[1] + b[1]) / 3, overhead: true })
  }
  // Sloping buttress under the eastern point.
  const a = R.A as P3, foot = toward(xz(a), centre, -2.6)
  shoe(foot, xz(a), 1)
  tube(kit, 'concrete', [foot[0], ground(...foot), foot[1]], [a[0], a[1] - .5, a[2]], .45, 4)
  obstacles.push({ ring: disc(lerp(foot, xz(a), .6), .6), top: a[1] - 2, overhead: true })

  return { kit, obstacles }
}

const place: Place = {
  name: 'Chiesa di San Giovanni Battista',
  replace: ['04ecac1a4ca140d4-0'],
  build(ground, _buildings, mobile) {
    const signs = new THREE.Group()
    const { kit, obstacles } = build(ground, mobile, signs)
    const object = kit.build({
      roof: paint(0xb4a0a8), slate: paint(0x66646c), wood: paint(0x74422f, 'smooth'), white: paint(0xe6e6e0, 'smooth'),
      concrete: paint(0xbab7ae), brick: paint(0xb87c64), glass: paint(0x27303a, 'smooth'), rust: paint(0x5f342c, 'smooth'),
    })
    if (signs.children.length) object.add(...signs.children)
    return { object, obstacles }
  },
}
export default place
