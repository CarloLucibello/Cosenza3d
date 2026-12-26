import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import { Kit, frame, offset, paint, type Frame, type P2, type P3 } from '../kit.ts'

// Footprints of 73a4df1d34af4aa9-0 (parts 1 and 2) and 1a12edde3ea84c88-0, world coordinates (EUBUCCO).
// Part 2 is cut in three: the long curved block, the gabled head at its north-west end and the tip at the south-east end.
const MAIN: P2[] = [[-122.19, 3.27], [-121.13, 4.19], [-125.63, 11.15], [-116.82, 18.76], [-113.69, 14.43], [-104.15, 21.77], [-107.67, 26.66], [-87.65, 43.93], [-78.4, 38.79], [-86.81, 23.67], [-93.29, 15.3], [-113.78, -4.86], [-114.81, -4.11]]
const HEAD: P2[] = [[-114.81, -4.11], [-115.83, -3.36], [-126.28, -12.21], [-131.77, -5.02], [-122.19, 3.27]]
const TIP: P2[] = [[-87.65, 43.93], [-81, 49.67], [-77.31, 48.24], [-78.4, 38.79]]
const CHURCH: P2[] = [[-105.79, 30.42], [-113.1, 41.47], [-139.73, 25.22], [-133.8, 16.42], [-130.64, 18.9], [-125.63, 11.15], [-116.82, 18.76], [-119.24, 22.1], [-109.34, 28.98]]
const PASSAGE: P2[] = [[-81, 49.67], [-82.5, 50.25], [-105.79, 30.42], [-109.34, 28.98], [-107.67, 26.66]]
const WING: P2[] = [[-141, 20.15], [-177.38, 30.38], [-180.42, 20.45], [-143.97, 10.33]]
// Outer face of the curved block, from the north-west end to the south-east end.
const FRONT: P2[] = [[-114.81, -4.11], [-113.78, -4.86], [-93.29, 15.3], [-86.81, 23.67], [-78.4, 38.79]]

// Church frame: origin at the middle of the facade, u into the nave (towards the north-west), v to the north-east.
const fc = frame(-109.45, 35.95, 301.4)
// Wing frame: u along the long axis towards the west-south-west, v to the north-north-west.
const fw = frame(-141, 20.15, 254.4)

type Wall = { a: P2, b: P2, out: P2, len: number }
type Volume = { ring: P2[], top: number }

const inside = ([x, z]: P2, r: P2[]) => r.reduce((s, a, i) => {
  const b = r[(i + 1) % r.length]
  return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !s : s
}, false)

function wall(fr: Frame, a: P2, b: P2, out: P2): Wall {
  const p = fr.p2(...a), q = fr.p2(...b), o = fr.p2(...out), z = fr.p2(0, 0)
  return { a: p, b: q, out: [o[0] - z[0], o[1] - z[1]], len: Math.hypot(q[0] - p[0], q[1] - p[1]) }
}
const lerp = (w: Wall, t: number): P2 => [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t]

/** Window with frame and, if asked, two shutters; centred at distance s along the wall. */
function win(k: Kit, w: Wall, s: number, y: number, width: number, height: number, { arched = false, shutters = false } = {}) {
  const put = (m: string, from: number, to: number, y0: number, y1: number, lift: number, arch = 0) =>
    k.panel(m, lerp(w, from / w.len), lerp(w, to / w.len), y0, y1, w.out, lift, arch)
  put('trim', s - width / 2 - 0.2, s + width / 2 + 0.2, y - 0.2, y + height + 0.2, 0.06, arched ? width / 2 + 0.2 : 0)
  put('dark', s - width / 2, s + width / 2, y, y + height, 0.14, arched ? width / 2 : 0)
  if (shutters) for (const d of [-1, 1]) put('wood', s + d * (width / 2 + 0.2), s + d * (width / 2 + 0.2 + 0.5), y - 0.1, y + height + 0.1, 0.18)
}

function circle(k: Kit, m: string, w: Wall, s: number, y: number, r: number, lift: number) {
  const n = Math.hypot(...w.out), [x, z] = lerp(w, s / w.len)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(w.out[0] / n, 0, w.out[1] / n))
  k.add(m, new THREE.CircleGeometry(r, 16), new THREE.Matrix4().compose(new THREE.Vector3(x + w.out[0] / n * lift, y, z + w.out[1] / n * lift), q, new THREE.Vector3(1, 1, 1)))
}

/** Inner points of a facade polyline: from each vertex along the inward normal up to the opposite side of the ring, at most `max` metres. */
function inner(front: P2[], ring: P2[], max: number): P2[] {
  const unit = (a: P2, b: P2): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
  const normals = front.map((p, i): P2 => {
    const last = i === front.length - 1, b = last ? unit(front[i - 1], p) : unit(p, front[i + 1]), a = i ? unit(front[i - 1], p) : b
    const n: P2 = [-(a[1] + b[1]), a[0] + b[0]], l = Math.hypot(...n)
    return [n[0] / l, n[1] / l]
  })
  const votes = front.reduce((t, p, i) => t + (inside([p[0] + normals[i][0] * 2, p[1] + normals[i][1] * 2], ring) ? 1 : -1), 0)
  return front.map((p, i) => {
    const n: P2 = votes >= 0 ? normals[i] : [-normals[i][0], -normals[i][1]]
    let best = max
    ring.forEach((c, j) => {
      const d = ring[(j + 1) % ring.length], e: P2 = [d[0] - c[0], d[1] - c[1]]
      const det = n[0] * e[1] - n[1] * e[0]
      if (Math.abs(det) < 1e-9) return
      const t = ((c[0] - p[0]) * e[1] - (c[1] - p[1]) * e[0]) / det, s = ((c[0] - p[0]) * n[1] - (c[1] - p[1]) * n[0]) / det
      if (t > 0.5 && s > 1e-6 && s < 1 - 1e-6) best = Math.min(best, t)
    })
    return [p[0] + n[0] * best, p[1] + n[1] * best]
  })
}

/** Gable roof along a bent spine, with hipped ends: eaves on both sides, ridge half way. */
function strip(k: Kit, m: string, outer: P2[], inside: P2[], eave: number, ridge: number, over = 0.3) {
  const up: P3 = [0, 1, 0], slope = (ridge - eave) / 6, drop = slope * over
  const push = (p: P2, q: P2): P3 => {
    const l = Math.hypot(p[0] - q[0], p[1] - q[1])
    return [p[0] + (p[0] - q[0]) / l * over, eave - drop, p[1] + (p[1] - q[1]) / l * over]
  }
  const O = outer.map((p, i) => push(p, inside[i])), I = inside.map((p, i) => push(p, outer[i]))
  const R = outer.map((p, i): P3 => [(p[0] + inside[i][0]) / 2, ridge, (p[1] + inside[i][1]) / 2])
  for (let i = 0; i < outer.length - 1; i++) {
    k.face(m, up, O[i], O[i + 1], R[i + 1], R[i])
    k.face(m, up, I[i], I[i + 1], R[i + 1], R[i])
  }
  const last = outer.length - 1
  k.face(m, up, O[0], I[0], R[0])
  k.face(m, up, O[last], I[last], R[last])
}

export default {
  name: 'cappuccinelle',
  replace: ['73a4df1d34af4aa9-0', '1a12edde3ea84c88-0'],
  build(ground: Ground) {
    const k = new Kit()
    const foot = (x: number, z: number) => ground(x, z) - 1.5
    const obstacles: Obstacle[] = []
    const volumes: Volume[] = []
    const solid = (ring: P2[], top: number) => { obstacles.push({ ring, top }); volumes.push({ ring, top }) }
    const covered = (p: P2, y: number, self: P2[]) => volumes.some(v => v.ring !== self && v.top > y && inside(p, v.ring))

    /** Window rows below the eave, on every free stretch of a ring. */
    const windows = (ring: P2[], top: number, rows: number[], { pitch = 3.3, width = 1.15, height = 1.9, shutters = true, only = (_: number): boolean => true, courtyard = false } = {}) => {
      const sign = Math.sign(THREE.ShapeUtils.area(ring.map(p => new THREE.Vector2(...p)))) * (courtyard ? -1 : 1)
      ring.forEach((a, i) => {
        if (!only(i)) return
        const b = ring[(i + 1) % ring.length], len = Math.hypot(b[0] - a[0], b[1] - a[1])
        const out: P2 = [(b[1] - a[1]) / len * sign, (a[0] - b[0]) / len * sign]
        const n = Math.floor((len - 1.2) / pitch), w = { a, b, out, len }
        for (let j = 0; j < n; j++) {
          const s = len / 2 + (j - (n - 1) / 2) * pitch, [x, z] = lerp(w, s / len)
          const probe: P2 = [x + out[0] * 0.8, z + out[1] * 0.8]
          rows.forEach((d, r) => {
            const y = top - d
            if (y > ground(...probe) + 0.8 && !covered(probe, y, ring)) win(k, w, s, y, width, r === 0 ? height - 0.4 : height, { shutters })
          })
        }
      })
    }

    // --- Curved monastery block ---
    const mainEave = 320, mainRidge = mainEave + 2.9, lowEave = mainEave - 3.6
    k.walls('wall', MAIN, foot, mainEave)
    k.cap('tiles', MAIN, mainEave)
    k.band('trim', MAIN, mainEave - 0.7, mainEave - 0.2, 0.3)
    k.band('trim', MAIN, mainEave - 5.2, mainEave - 4.95, 0.1)
    strip(k, 'tiles', FRONT.slice(1), inner(FRONT.slice(1), MAIN, 13), mainEave, mainRidge)
    solid(MAIN, mainRidge + 0.2)
    // Stone base on the slope, stepping with the ground.
    const base = (a: P2, b: P2, ring: P2[], top: number, min = 1.6) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 3.3))
      const out: P2 = [(b[1] - a[1]) / len, (a[0] - b[0]) / len]
      const sign = inside([(a[0] + b[0]) / 2 + out[0] * 0.5, (a[1] + b[1]) / 2 + out[1] * 0.5], ring) ? -1 : 1
      for (let j = 0; j < n; j++) {
        const p: P2 = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n], q: P2 = [a[0] + (b[0] - a[0]) * (j + 1) / n, a[1] + (b[1] - a[1]) * (j + 1) / n]
        const g = ground((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        k.panel('stone', p, q, g - 1.2, Math.min(Math.max(g + min, top - 14.4), top), [out[0] * sign, out[1] * sign], 0.12)
      }
    }
    FRONT.slice(1).forEach((a, i) => i < 3 && base(a, FRONT.slice(1)[i + 1], MAIN, mainEave))
    windows(MAIN, mainEave, [2.5, 7.2, 10.8, 14.4], { only: i => i >= 8 && i <= 10 })
    windows(MAIN, mainEave, [3, 6.6], { only: i => i === 6, pitch: 3.4 })

    // Gabled head at the north-west end, over a high stone base with the gateway.
    const headEave = lowEave - 0.8, headRidge = headEave + 4.4
    const fh = frame(...HEAD[2], 220.3)
    k.walls('wall', HEAD, foot, headEave)
    k.roof('tiles', 'wall', fh, [0, 10.2, -13.7, 0], headEave, headRidge, { hip1: 3.5, over: 0.3 })
    k.band('trim', HEAD, headEave - 0.6, headEave - 0.2, 0.25)
    base(HEAD[2], HEAD[1], HEAD, headEave, 5)
    const headFront = wall(fh, [0, -13.7], [0, 0], [-1, 0])
    k.panel('dark', lerp(headFront, 0.32), lerp(headFront, 0.4), ground(...lerp(headFront, 0.36)) - 0.1, ground(...lerp(headFront, 0.36)) + 3.4, headFront.out, 0.16, 1.4)
    windows(HEAD, headEave, [2.6, 6.2], { only: i => i >= 1 && i <= 3 })
    circle(k, 'dark', headFront, headFront.len / 2, headRidge - 1.6, 0.6, 0.14)
    solid(HEAD, headRidge + 0.2)

    // Low tip at the south-east end.
    k.prism('wall', TIP, foot, lowEave, 'tiles')
    k.band('trim', TIP, lowEave - 0.6, lowEave - 0.2, 0.2)
    solid(TIP, lowEave + 0.2)
    windows(TIP, lowEave, [2.6, 6.2], { only: i => i === 2 || i === 3 })

    // --- Passage along the street, against the south-west wall ---
    const passage = Math.max(...PASSAGE.map(p => ground(...p))) + 4.4
    k.prism('wall', PASSAGE, foot, passage, 'tiles')
    solid(PASSAGE, passage + 0.1)

    // --- Church of Santa Croce ---
    const y0 = ground(...fc.p2(0, 0)), eave = y0 + 9.3, ridge = y0 + 13
    const nave = fc.rect(0, 27, -6.6, 6.6), choir = fc.rect(27, 31.4, -6.6, 3.8)
    const chapel: P2[] = [[15.4, 6.6], [15.2, 10.8], [26.7, 12.7], [26.9, 6.6]].map(([u, v]) => fc.p2(u, v))
    k.walls('wall', nave, foot, eave)
    k.roof('tiles', 'wall', fc, [0, 27, -6.6, 6.6], eave, ridge, { hip1: 5, over: 0.12 })
    k.band('trim', nave, eave - 0.6, eave - 0.25, 0.2)
    k.prism('wall', choir, foot, eave - 1.4, 'tiles')
    k.roof('tiles', 'wall', fc, [27, 31.4, -6.6, 3.8], eave - 1.4, eave + 0.4, { hip1: 1.8, ridgeV: -1.4, hip0: 0.1 })
    k.prism('wall', chapel, foot, eave - 2.6, 'tiles')
    const front = wall(fc, [0, -6.6], [0, 6.6], [-1, 0])
    const mid = front.len / 2
    for (const v of [-6.4, 6.4]) k.add('trim', new THREE.BoxGeometry(0.7, eave - y0 + 1, 0.5), fc.matrix(-0.05, y0 + (eave - y0 + 1) / 2 - 0.5, v))
    k.band('trim', fc.rect(-0.05, 0.05, -6.6, 6.6), eave - 0.5, eave - 0.2, 0.1)
    // Portal in tuff stone with the twisted-rope rose window above it.
    k.panel('stone', lerp(front, (mid - 1.9) / front.len), lerp(front, (mid + 1.9) / front.len), y0 - 0.2, y0 + 5.2, front.out, 0.04, 1.9)
    win(k, front, mid, y0, 2.2, 3.8, { arched: true })
    const rose = y0 + 7.2
    circle(k, 'stone', front, mid, rose, 1.55, 0.06)
    circle(k, 'dark', front, mid, rose, 1.05, 0.14)
    k.add('trim', new THREE.TorusGeometry(1.3, 0.16, 5, 24), fc.matrix(-0.1, rose, 0))
    for (const s of [-3.9, 3.9]) win(k, front, mid + s, y0 + 3.6, 0.8, 1.7, { arched: true })
    windows(nave, eave, [4.2], { pitch: 4.6, width: 1.3, height: 2.3, shutters: false, only: i => i === 0 || i === 2 })
    solid(CHURCH, ridge + 0.2)

    // --- Long wing with strip windows ---
    const wingEave = Math.round(ground(...fw.p2(19, 10)) + 10.8)
    k.walls('light', WING, foot, wingEave)
    k.cap('tiles', WING, wingEave)
    k.roof('tiles', 'light', fw, [0, 37.8, 0, 10.3], wingEave, wingEave + 2.1, { hip0: 3, hip1: 3, over: 0.25 })
    k.band('trim', WING, wingEave - 0.6, wingEave - 0.2, 0.2)
    solid(WING, wingEave + 2.3)
    windows(WING, wingEave, [2.4, 6, 9.6], { pitch: 3, width: 1.2, height: 1.7, shutters: false })

    const object = k.build({
      wall: paint(0xf0d48f), trim: paint(0xf5ead2), light: paint(0xf1e2b6),
      stone: paint(0xcdb995, 'stone'), tiles: paint(0xccab93, 'roof'),
      dark: paint(0x4a4039, 'smooth'), wood: paint(0xa86d40, 'smooth'),
    })
    return { object, obstacles }
  },
}
