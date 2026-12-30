import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, offset, paint, type P2, type P3 } from '../kit.ts'
import { poster } from '../ovest/insegne.ts'
import { glazing, weather } from '../../materials.ts'
import { fregi } from './fregi.ts'
import { monuments } from './monuments.ts'

// u: along the main axis towards the square (azimuth 52°), v: to the right (south-east), heights above the portico floor.
const f = frame(260.5, 341.4, 52)
const FLOOR = 267.3
// Raise the portico to the stair landing while keeping the LiDAR-calibrated cornice and roofs.
const STRETCH = 1.235
const PORTICO_STRETCH = (265.3 + 8 * STRETCH - FLOOR) / 8
const Y = (h: number) => FLOOR + (h < 0 ? h : Math.min(h, 8) * PORTICO_STRETCH + Math.max(0, h - 8) * STRETCH)

function theatre(k: Kit, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const base = (x: number, z: number) => ground(x, z) - 1.2
  const dense = (r: P2[]) => r.flatMap((a, i) => {
    const b = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)
    return Array.from({ length: n }, (_, j): P2 => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n])
  })
  const poly = (...p: [number, number][]) => p.map(([u, v]) => f.p2(u, v))
  const box = (m: string, u0: number, u1: number, v0: number, v1: number, h0: number, h1: number) => {
    const r = f.rect(u0, u1, v0, v1)
    k.walls(m, r, Y(h0), Y(h1)); k.cap(m, r, Y(h1)); k.cap(m, r, Y(h0), [], true)
  }
  const solid = (m: string, ring: P2[], h: number, cap = m) => { k.walls(m, dense(ring), base, Y(h)); k.cap(cap, ring, Y(h)) }
  const block = (ring: P2[], h: number, overhead = false) => obstacles.push({ ring, top: Y(h), overhead })

  // Flat decorations on a facade: `s` runs along the wall, `d` is the distance in front of it.
  type Wall = (s: number, d?: number) => P2
  const front = (u: number): Wall => (s, d = 0) => f.p2(u + d, s)
  const side = (v: number): Wall => (s, d = 0) => f.p2(s, v + Math.sign(v) * d)
  const normal = (w: Wall): P2 => { const a = w(0), b = w(0, 1); return [b[0] - a[0], b[1] - a[1]] }
  const panel = (m: string, w: Wall, s: number, width: number, h0: number, h1: number, lift = 0.06, arch = 0) =>
    k.panel(m, w(s - width / 2), w(s + width / 2), Y(h0), Y(h1), normal(w), lift, arch)
  const relief = (m: string, w: Wall, s: number, width: number, h0: number, h1: number, depth: number) => {
    const r = [w(s - width / 2, -0.05), w(s + width / 2, -0.05), w(s + width / 2, depth), w(s - width / 2, depth)]
    k.walls(m, r, Y(h0), Y(h1)); k.cap(m, r, Y(h1)); k.cap(m, r, Y(h0), [], true)
  }
  const window = (w: Wall, s: number, h0: number, width: number, height: number) => {
    panel('cream', w, s, width + 0.5, h0 - 0.25, h0 + height + 0.25, 0.08)
    panel('glass', w, s, width, h0, h0 + height, 0.14)
    panel('white', w, s, 0.14, h0, h0 + height, 0.2)
    relief('cream', w, s, width + 0.9, h0 + height + 0.35, h0 + height + 0.65, 0.3)
  }

  // Wall of thickness `t` with arched openings, extruded from a shape in (s, height).
  const arcade = (s0: number, s1: number, h: number, openings: { c: number, w: number, top: number }[], t: number) => {
    const shape = new THREE.Shape([[s0, -0.3], [s1, -0.3], [s1, h], [s0, h]].map(p => new THREE.Vector2(p[0], p[1])))
    for (const { c, w, top } of openings) {
      const r = w / 2, hole = new THREE.Path()
      hole.moveTo(c - r, -0.1); hole.lineTo(c - r, top - r); hole.absarc(c, top - r, r, Math.PI, 0, true); hole.lineTo(c + r, -0.1); hole.closePath()
      shape.holes.push(hole)
    }
    return new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 14 })
  }
  // Rusticated courses and voussoirs around the openings.
  const rustic = (w: Wall, s0: number, s1: number, h0: number, h1: number, openings: { c: number, w: number, top: number }[] = []) => {
    const pitch = mobile ? .75 : .425
    for (let row = 1; h0 + row * pitch < h1 - .2; row++) {
      const h = h0 + row * pitch
      const course = (left: number, right: number) => {
        if (right <= left) return
        panel('joint', w, (left + right) / 2, right - left, h, h + .036, .035)
        if (mobile || h < 1.4 || (h > 5.2 && openings.length)) return
        for (let s = left + (row % 2 ? .64 : 1.28); s < right - .18; s += 1.28)
          panel('joint', w, s, .027, h - pitch + .036, h, .035)
      }
      let a = s0
      for (const o of openings) {
        const r = o.w / 2 + 0.95, dy = h - (o.top - o.w / 2)
        const half = h < o.top - o.w / 2 ? o.w / 2 : dy < r ? Math.sqrt(r * r - dy * dy) : 0
        if (!half) continue
        course(a, o.c - half)
        a = o.c + half
      }
      course(a, s1)
    }
    for (const o of openings) {
      const r = o.w / 2, y = o.top - r
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * i / 8, p = (q: number, da: number): P3 => {
          const [x, z] = w(o.c + q * Math.cos(a + da), 0.06)
          return [x, Y(y + q * Math.sin(a + da)), z]
        }
        const out = normal(w)
        k.face('joint', [out[0], 0, out[1]], p(r, -.012), p(r + .95, -.008), p(r + .95, .008), p(r, .012))
        if (!mobile && i < 8) for (const da of [0, Math.PI / 16])
          k.face('joint', [out[0], 0, out[1]], p(r + .93, da), p(r + .96, da), p(r + .96, da + Math.PI / 16), p(r + .93, da + Math.PI / 16))
      }
    }
  }

  // Portico: three arches on the square, one on each flank.
  const arches = [-6.1, 0, 6.1].map(c => ({ c, w: 3.5, top: 6.9 }))
  const flank = [{ c: -3, w: 3, top: 6.6 }]
  const upright = f.matrix(0, Y(0), 0).scale(new THREE.Vector3(1, PORTICO_STRETCH, 1))
  k.add('cream', arcade(-10.6, 10.6, 8, arches, 1.1), upright)
  for (const v of [-10.6, 9.5]) {
    const m = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(v, 0, 0)
    k.add('cream', arcade(-7, -1.1, 8, flank, 1.1).applyMatrix4(m), upright)
  }
  rustic(front(0), -10.6, 10.6, 0, 8, arches)
  for (const v of [-10.6, 10.6]) rustic(side(v), -7, 0, 0, 8, flank)
  for (const s of [-9.15, -3.05, 3.05, 9.15]) relief('cream', front(0), s, 2.9, 4.95, 5.25, 0.15)
  const lower = f.rect(-7, 0, -10.6, 10.6)
  k.walls('cream', dense(lower), base, Y(-0.02))
  k.cap('stone', lower, Y(-0.02))
  obstacles.push({ ring: lower, top: Y(-0.02), tread: true })
  k.cap('tan', f.rect(-4.8, -1.1, -9.5, 9.5), Y(7.6), [], true)
  box('shade', -7, -4.8, -9.5, 9.5, -0.02, 7.6)
  for (const { c: s, w: width, top } of arches) {
    const w = front(-4.8), h = s === 0 ? 3.55 : 2.65
    if (!mobile) {
      // The vault continues behind the arch to the recessed doors.
      const r = width / 2, spring = top - r
      const point = (u: number, radius: number, a: number) => f.p3(u, Y(spring + radius * Math.sin(a)), s + radius * Math.cos(a))
      const [x, z] = normal(front(0))
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 16, b = (i + 1) * Math.PI / 16
        k.face('cream', [0, -1, 0], point(-1.1, r, a), point(-1.1, r, b), point(-4.8, r, b), point(-4.8, r, a))
        k.face('cream', [x, 0, z], point(-4.51, 1.43, a), point(-4.51, r, a), point(-4.51, r, b), point(-4.51, 1.43, b))
        if (i % 2 === 1) {
          for (const [u, end] of [[-.015, -1.14], [-3.88, -4.51]])
            k.face('joint', [0, -1, 0], point(u, r - .023, b - .018), point(u, r - .023, b), point(end, r - .023, b), point(end, r - .023, b - .018))
        }
      }
      for (const side of [-1, 1]) {
        const jamb: Wall = (u, d = 0) => f.p2(u, s + side * (r - d))
        for (let y = 1.7; y < spring; y += .425) panel('joint', jamb, -.55, 1.1, y, y + .032, .015)
      }
      panel('cream', w, s, 3.74, 0, 6.86, .02, 1.87)
      panel('shade', w, s, 2.86, 0, 6.4, .04, 1.43)
    }
    panel('cream', w, s, 2.35, 0, h + .54)
    relief('cream', w, s, 2.65, h + .54, h + .72, .19)
    panel(s === 0 ? 'glass' : 'door', w, s, 1.6, 0, h, .12)
    panel(s === 0 ? 'cream' : 'metal', w, s, .09, 0, h, .16)
    if (s === 0) {
      panel('door', w, s, 1.8, 4.77, 5.68, .12, .89)
      panel('tan', w, s, .065, 4.77, 5.66, .16)
      panel('cream', w, s, 2.24, 4.65, 4.77, .15)
      for (const y of [.35, 2.24, 2.94]) panel('cream', w, s, 1.6, y, y + .09, .16)
    }
  }

  // Upper floor of the front body and the lower, set back wings.
  const body = f.rect(-20, 0, -10.6, 10.6)
  k.walls('cream', body, Y(8), Y(17.4)); k.cap('cream', body, Y(8), [], true)
  k.walls('salmon', dense(f.rect(-20, -7, -10.6, 10.6)), base, Y(8))
  k.band('cream', body, Y(8), Y(8.55), 0.35)
  k.band('cream', body, Y(16.1), Y(16.4), 0.2)
  k.band('cream', body, Y(17.4), Y(17.75), 0.45)
  k.band('cream', body, Y(17.75), Y(18.1), 0.75)
  if (!mobile) for (let i = -18; i <= 18; i++)
    box('white', .42, .65, i * .57 - .14, i * .57 + .14, 17.54, 17.76)
  for (const s of [-9.15, -3.05, 3.05, 9.15]) {
    for (const d of [-0.62, 0.62]) {
      relief('white', front(0), s + d, 0.72, 8.55, 9.7, 0.45)
      relief('white', front(0), s + d, 0.55, 9.7, 15.75, 0.28)
      relief('white', front(0), s + d, 0.85, 15.75, 16.1, 0.42)
      if (!mobile) {
        relief('cream', front(0), s + d, .71, 15.59, 15.76, .35)
        relief('cream', front(0), s + d, .69, 9.69, 9.81, .39)
      }
    }
    panel('salmon', front(0), s, 0.5, 9.8, 15.7)
  }
  for (const s of [-6.1, 0, 6.1]) {
    panel('tan', front(0), s, 3.1, 9.6, 15, 0.05, 1.55)
    panel('cream', front(0), s, 2.55, 9.7, 14.6, 0.1, 1.27)
    panel('glass', front(0), s, 1.95, 9.9, 14.2, 0.15, 0.97)
    for (const d of [-0.33, 0.33]) panel('white', front(0), s + d, 0.1, 9.9, 13.1, 0.2)
    panel('white', front(0), s, 2, 12.06, 12.2, .21)
    panel('white', front(0), s, 2, 13.05, 13.25, 0.21)
    for (let i = -3; i <= 3; i++) {
      const t = s + i * .3
      relief('white', front(0), t, .14, 8.6, 9.5, .3)
      if (!mobile) relief('white', front(0), t, .23, 8.84, 9.11, .33)
    }
    relief('white', front(0), s, 2.3, 9.5, 9.75, 0.4)
    panel('salmon', front(0), s, 2.94, 13.6, 15.64, .03)
    if (mobile) panel('cream', front(0), s, 1.15, 14.65, 15.75, .12, .52)
  }
  for (const s of [-6.1, 0, 6.1]) {
    for (let i = 1; i < 6; i++) {
      const a = i * Math.PI / 6, r = .98
      k.add('white', new THREE.BoxGeometry(.061, r, .074), f.matrix(.204, Y(13.18) + .5 * r * Math.sin(a), s + .5 * r * Math.cos(a))
        .multiply(new THREE.Matrix4().makeRotationZ(a - Math.PI / 2)))
    }
  }

  for (const sign of [-1, 1]) {
    const w = sign < 0 ? f.rect(-20, -7, -16.4, -10.6) : f.rect(-20, -7, 10.6, 16.4)
    k.walls('cream', dense(w), base, Y(8))
    k.walls('salmon', w, Y(8), Y(16))
    k.band('cream', w, Y(8), Y(8.5), 0.3)
    k.band('cream', w, Y(15.2), Y(15.7), 0.25)
    k.band('cream', w, Y(15.9), Y(16.45), 0.65)
    const face = front(-7), flankWall = side(sign * 16.4), s = sign * 13.3
    rustic(face, sign < 0 ? -16.4 : 10.6, sign < 0 ? -10.6 : 16.4, 0, 8)
    rustic(flankWall, -20, -7, 0, 8)
    window(face, s, 9.6, 1.5, 2.9)
    window(face, s, 4.6, 1.2, 2.2)
    panel('glass', face, s, 1.5, -0.3, 2.9, 0.1)
    for (const t of [-18, -13.5, -9]) {
      window(flankWall, t, 9.6, 1.4, 2.9)
      window(flankWall, t, 4.4, 1.2, 2.2)
    }
    for (const t of [sign * 11.05, sign * 15.95]) relief('cream', face, t, 0.65, 8.5, 15.2, 0.2)
    for (const t of [-19.6, -7.4]) relief('cream', flankWall, t, 0.65, 8.5, 15.2, 0.2)
  }

  // Flanks of the portico block, above the side arches.
  for (const v of [-10.6, 10.6]) {
    panel('salmon', side(v), -3.5, 5.6, 9, 15.7, 0.05)
    window(side(v), -3.5, 9.6, 1.4, 2.9)
  }

  // Attic balustrades with rosettes.
  const balustrade = (w: Wall, s0: number, s1: number, h: number, rosettes = true) => {
    relief('cream', w, (s0 + s1) / 2, s1 - s0, h, h + 1.25, -0.4)
    relief('white', w, (s0 + s1) / 2, s1 - s0 + 0.1, h + 1.25, h + 1.45, 0.1)
    if (!rosettes) return
    const n = Math.floor((s1 - s0) / 1.1)
    for (let i = 0; i < n; i++) {
      const s = s0 + (i + 0.5) * (s1 - s0) / n, p = (a: number): P3 => {
        const [x, z] = w(s + 0.42 * Math.cos(a), 0.06)
        return [x, Y(h + 0.65 + 0.42 * Math.sin(a)), z]
      }
      const out = normal(w)
      k.face('salmon', [out[0], 0, out[1]], ...Array.from({ length: 8 }, (_, j) => p(j * Math.PI / 4)))
    }
  }
  balustrade(front(0), -10.6, 10.6, 18.1, mobile)
  for (const v of [-10.6, 10.6]) balustrade(side(v), -20, -0.4, 18.1)
  for (const sign of [-1, 1]) {
    balustrade(front(-7), sign < 0 ? -16.4 : 11, sign < 0 ? -11 : 16.4, 16.45)
    balustrade(side(sign * 16.4), -20, -7.4, 16.45)
  }
  // Attic ramps and crest with the city arms.
  const ramp = new THREE.Shape()
  ramp.moveTo(-7.8, 0); ramp.lineTo(7.8, 0); ramp.quadraticCurveTo(5, 0.1, 4.6, 1.3); ramp.lineTo(-4.6, 1.3); ramp.quadraticCurveTo(-5, 0.1, -7.8, 0)
  k.add('cream', new THREE.ExtrudeGeometry(ramp, { depth: 0.35, bevelEnabled: false, curveSegments: 6 }), f.matrix(0.02, Y(19.3), 0))
  for (const s of [-3.23, 3.23]) {
    panel('salmon', front(.02), s, .88, 19.5, 20.26, .06, .44)
    if (mobile) continue
    panel('cream', front(.02), s, .68, 19.5, 20.17, .1, .34)
    for (const sign of [-1, 1]) relief('cream', front(0), s + sign * .76, .16, 18.18, 19.52, .19)
    relief('cream', front(0), s, 1.83, 19.46, 19.63, .22)
  }
  const crest = new THREE.Shape()
  crest.moveTo(-5, 0); crest.lineTo(5, 0); crest.quadraticCurveTo(3, 0.15, 2.5, 1.1); crest.quadraticCurveTo(2.2, 2.15, 0, 2.2)
  crest.quadraticCurveTo(-2.2, 2.15, -2.5, 1.1); crest.quadraticCurveTo(-3, 0.15, -5, 0)
  k.add('salmon', new THREE.ExtrudeGeometry(crest, { depth: 0.55, bevelEnabled: false, curveSegments: 6 }), f.matrix(0.08, Y(19.3), 0))
  panel('cream', front(0.08), 0, 1.5, 19.6, 21.15, 0.07, 0.3)
  panel('metal', front(0.08), 0, 1.1, 19.75, 20.5, 0.12, 0.4)
  box('metal', -.45, .05, -.74, .74, 21.23, 21.58)
  for (let i = -2; i <= 2; i++) {
    const v = i * .38, h = 22.05 - .36 * v * v
    box('metal', -.35, .02, v - .11, v + .11, 21.44, mobile ? h : h - .11)
    if (!mobile) box('metal', -.36, .05, v - .065, v + .065, h - .11, h)
  }

  // Tiled roofs behind the attic.
  k.roof('coppi', 'tan', f, [-20, -0.6, -10.2, 10.2], Y(17.6), Y(19.9), { hip1: 7, over: 0 })
  for (const sign of [-1, 1]) {
    k.roof('coppi', 'tan', f, sign < 0 ? [-20, -7.4, -16, -10.6] : [-20, -7.4, 10.6, 16], Y(16.2), Y(17.8), { hip1: 3, over: 0 })
  }
  // Grey coping following the rear profile of the roofs.
  const coping: [number, number][] = [[-16.4, 16.45], [-13.3, 17.9], [-10.7, 16.5], [-10.6, 17.7], [0, 20], [10.6, 17.7], [10.7, 16.5], [13.3, 17.9], [16.4, 16.45]]
  for (let i = 1; i < coping.length; i++) {
    const [a, b] = [coping[i - 1], coping[i]], p = (q: [number, number], u: number, d: number) => f.p3(u, Y(q[1] + d), q[0])
    const back: P3 = [-normal(front(0))[0], 0, -normal(front(0))[1]]
    k.face('slate', back, p(a, -20.05, -0.4), p(b, -20.05, -0.4), p(b, -20.05, 0.35), p(a, -20.05, 0.35))
    k.face('slate', [0, 1, 0], p(a, -20.05, 0.35), p(b, -20.05, 0.35), p(b, -19.5, 0.35), p(a, -19.5, 0.35))
    k.face('slate', [-back[0], 0, -back[2]], p(a, -19.5, -0.4), p(b, -19.5, -0.4), p(b, -19.5, 0.35), p(a, -19.5, 0.35))
  }
  // Plain ochre render on the rear, above the auditorium roof.
  const rear: Wall = (s, d = 0) => f.p2(-20 - d, s)
  panel('tan', rear, 0, 21.2, 8, 17.35, 0.03)
  for (const s of [-13.5, 13.5]) panel('tan', rear, s, 5.8, 8, 15.95, 0.03)
  block(f.rect(-20.7, -4.8, -11.4, 11.4), 20.4)
  block(f.rect(-4.8, 0.8, -11.4, 11.4), 20.4, true)
  block(f.rect(-1, 0.8, -5.2, 5.2), 22.1, true)
  let pillar = -10.6
  for (const { c, w } of arches) {
    block(f.rect(-1.1, 0, pillar, c - w / 2), 8)
    pillar = c + w / 2
  }
  block(f.rect(-1.1, 0, pillar, 10.6), 8)
  for (const v of [-10.6, 9.5]) {
    const { c, w } = flank[0]
    block(f.rect(-7, c - w / 2, v, v + 1.1), 8)
    block(f.rect(c + w / 2, -1.1, v, v + 1.1), 8)
  }
  for (const sign of [-1, 1]) block(sign < 0 ? f.rect(-20.7, -6.3, -17.1, -11.4) : f.rect(-20.7, -6.3, 11.4, 17.1), 18)

  // Horseshoe auditorium with its dark, shallow roof.
  const drum: P2[] = [f.p2(-44, -12.6), f.p2(-32, -12.6),
    ...Array.from({ length: 15 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * (i + 1) / 16; return f.p2(-32 + 12.4 * Math.cos(a), 12.6 * Math.sin(a)) }),
    f.p2(-32, 12.6), f.p2(-44, 12.6)]
  solid('white', drum, 15.2)
  k.band('slate', drum, Y(15.05), Y(15.45), 0.3)
  const hub = f.p3(-32, Y(16.6), 0)
  drum.forEach((a, i) => { const b = drum[(i + 1) % drum.length]; k.face('slate', [0, 1, 0], [a[0], Y(15.45), a[1]], [b[0], Y(15.45), b[1]], hub) })
  block(offset(drum, 0.4), 16.6)

  // Low flanking corridors under lean-to roofs.
  for (const sign of [-1, 1]) {
    const inner = sign * 9, outer = sign * (sign < 0 ? 16.4 : 17)
    const ring = poly([-20, inner], [-20, outer], [-44, outer], [-44, inner])
    k.walls(sign < 0 ? 'white' : 'tan', dense(ring), base, (x, z) => {
      const v = (x - f.p2(0, 0)[0]) * Math.cos(52 * Math.PI / 180) + (z - f.p2(0, 0)[1]) * Math.sin(52 * Math.PI / 180)
      return Y(Math.abs(v - outer) < 0.1 ? 13.1 : Math.abs(v - inner) < 0.1 ? 14.8 : 13.1 + 1.7 * (outer - v) / (outer - inner))
    })
    k.face('slate', [0, 1, 0], f.p3(-20, Y(14.8), inner), f.p3(-44, Y(14.8), inner), f.p3(-44, Y(13.1), outer), f.p3(-20, Y(13.1), outer))
    for (const t of [-23, -27.5, -32, -36.5]) panel('glass', side(outer), t, 1.2, 6.2, 8.2, 0.07)
    block(poly([-20.7, sign * 8.9], [-20.7, outer + sign * 0.2], [-44, outer + sign * 0.2], [-44, sign * 8.9]), 14.8)
  }

  // Stage house and the lower annex beside it.
  const stage = f.rect(-60.5, -44, -13.7, 12)
  k.walls('tan', dense(stage), base, Y(21))
  k.band('white', stage, Y(20.7), Y(21.2), 0.3)
  k.roof('slate', 'tan', frame(...f.p2(-52.25, -0.85), 142), [-12.85, 12.85, -8.25, 8.25], Y(21.2), Y(22.7), { over: 0.3 })
  for (const v of [-7, 0, 6]) panel('glass', (s, d = 0) => f.p2(-60.5 - d, s), v, 1.6, 16.8, 18.8, 0.07)
  for (const t of [-57, -49]) panel('glass', side(-13.7), t, 1.4, 15.8, 18.3, 0.07)
  block(offset(stage, 0.4), 22.8)
  const annex = f.rect(-60.5, -44, 12, 20.5)
  solid('white', annex, 17.9, 'slate')
  k.band('slate', annex, Y(17.9), Y(18.25), 0.15)
  for (const t of [-56, -49]) panel('glass', side(20.5), t, 1.2, 15.5, 17.1, 0.07)
  block(offset(annex, 0.2), 18.3)

  // Front steps down to the square, between two low pink parapets.
  for (let i = 0; i < 9; i++) {
    const u = (i + 1) * .42, ring = f.rect(i * .42, u, -8.9, 8.9), h = -.02 - i * .225
    solid('steps', ring, h)
    panel('stone', front(u), 0, 17.8, h - .045, h, .006)
    obstacles.push({ ring, top: Y(h), tread: true })
  }
  for (const v of [-10.1, 10.1]) {
    const ring = f.rect(-.12, 3.78, v - 1.2, v + 1.2), coping = offset(ring, .06)
    solid('salmon', ring, -.4)
    k.prism('stone', coping, Y(-.4), Y(-.3))
    block(coping, -.3)
  }

  // Terrace walls with pink panels and balustrade on both sides of the front.
  for (const [u, v0, v1] of [[-9, -29, -16.4], [-7.9, 16.4, 27]]) {
    const wall = f.rect(u - 0.6, u, v0, v1)
    solid('cream', wall, 4.6)
    k.band('white', wall, Y(4.6), Y(4.9), 0.2)
    const w = front(u), n = 4, step = (v1 - v0) / n
    for (let i = 0; i < n; i++) {
      const s = v0 + (i + 0.5) * step
      if (i === (v0 < 0 ? n - 1 : 0)) panel('glass', w, s, 1.7, -0.6, 3, 0.07, 0.85)
      else panel('salmon', w, s, step - 0.8, 0.9, 3.9)
    }
    for (let s = v0 + 0.3; s < v1; s += 0.55) relief('white', w, s, 0.2, 4.9, 5.6, -0.3)
    relief('white', w, (v0 + v1) / 2, v1 - v0, 5.6, 5.85, -0.45)
    block(f.rect(u - 0.8, u + 0.2, v0 - 0.3, v1 + 0.3), 5.9)
  }
}

function build(ground: Ground, _buildings?: unknown, mobile = false) {
  const kit = new Kit(), obstacles: Obstacle[] = []
  theatre(kit, ground, obstacles, mobile)
  monuments(kit, ground, obstacles)
  const glass = paint(mobile ? 0x526581 : 0x394251, 'smooth')
  const finish = (color: number) => weather(paint(color, 'smooth'), 'render')
  const object = kit.build({
    cream: finish(0xd7c3a6), salmon: finish(0xc86340), coppi: paint(0xa7876f, 'tiles'), slate: paint(0x716a62), shade: finish(0xbc5b37),
    tan: finish(0xcbb38f), white: finish(0xe1d1b9), stone: paint(0xaaa79f), steps: paint(0x77756f, 'stone'), glass: mobile ? glass : glazing(glass),
    joint: paint(0x887058, 'smooth'), door: paint(0x34443d, 'smooth'),
    metal: paint(0x655640, 'smooth'), bronze: paint(0x5d7a69, 'smooth'), marble: paint(0xefebe0),
  })
  if (!mobile) object.add(fregi(f, Y))
  poster(object, f.p2(.075, 0), [Math.sin(52 * Math.PI / 180), -Math.cos(52 * Math.PI / 180)], Y(16.85), 10.77, .685,
    'teatro-rendano', '#d7c3a6', (g, w, h) => {
      g.fillStyle = '#53473e'
      g.font = Math.floor(h * .93) + 'px serif'
      g.textBaseline = 'middle'
      g.textAlign = 'center'
      g.fillText('TEATRO COMUNALE A. RENDANO', w / 2, h / 2, w * .98)
    })
  return { object, obstacles }
}

export default { name: 'rendano', replace: ['ab7965ad4c674ad8-1', 'e4d789a1a0674007-0', '1e56d489a69349ab-0'], build } satisfies Place
