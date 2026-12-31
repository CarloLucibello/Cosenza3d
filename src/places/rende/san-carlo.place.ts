import * as THREE from 'three'
import { glazing, weather } from '../../materials.ts'
import type { Obstacle } from '../../geo.ts'
import { accendi } from '../../lampade.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { localPhoto } from '../foto.ts'
import { bar, column, dir, square } from '../nord/chiese.ts'

// San Carlo Borromeo: a slate dome on a travertine drum, open towards the north where a long roof slopes down,
// with the entrance porch to the south-south-east. Dome and tail are fitted on the 2009 LiDAR.
const C: P2 = [-1483.6, -6379.8]
const D = Math.PI / 180
/** Azimuths seen from the axis of the dome: the glazed slit, the porch and the long roof. */
const SLIT = 158, DOOR = 163, TAIL = 344
/** Outer drum and clerestory: radius, top of the lower wall, of the stone band, of the parapet and of the flat roof. */
const R = 22.6, BAND = 189.8, PARAPET = 190.9, RING = 192.5, ROOF = 192.3
/** Radius and height of the dome, from the foot to the tip. */
const PROFILE: [number, number][] = [[18.35, 194.6], [17.85, 197], [16.85, 200], [15.25, 203.4], [13.15, 206.5], [10.45, 209.3], [7.2, 211.4], [3.7, 212.7], [0, 213.3]]
const DRUM = PROFILE[0][0], APEX = 213.3

const polar = (az: number, r: number): P2 => [C[0] + r * Math.sin(az * D), C[1] - r * Math.cos(az * D)]
const at = (az: number, r: number, y: number): P3 => { const [x, z] = polar(az, r); return [x, y, z] }
const out = (az: number, up = 0): P3 => [Math.sin(az * D), up, -Math.cos(az * D)]
const radius = (y: number) => {
  const i = Math.max(1, PROFILE.findIndex(p => p[1] >= y))
  const [r0, y0] = PROFILE[i - 1], [r1, y1] = PROFILE[i]
  return r0 + (r1 - r0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)))
}
const north: P2 = [Math.sin(TAIL * D), -Math.cos(TAIL * D)], side: P2 = [-north[1], north[0]]
/** d metres from the axis towards the long roof, s metres to its right. */
const tail = (d: number, s: number, y: number): P3 => [C[0] + north[0] * d + side[0] * s, y, C[1] + north[1] * d + side[1] * s]
const facing: P3 = [north[0], 0, north[1]]
/** Colours of the stained glass, scattered. */
const tint = (i: number) => ['glass', 'glassLight', 'glass', 'glassGreen', 'glassLight'][i % 5]
/** Distance from the axis of the plane that cuts the dome. */
const cut = (y: number) => 2.4 + Math.max(0, 210 - y) * .2

export default {
  name: 'Chiesa di San Carlo Borromeo',
  replace: ['45428579f0aa4a7e-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const low = (x: number, z: number) => ground(x, z) - 1
    const circle = (r: number, c = C, n = 24): P2[] => Array.from({ length: n }, (_, i) => [c[0] + r * Math.sin(i / n * 2 * Math.PI), c[1] - r * Math.cos(i / n * 2 * Math.PI)])
    const steps = (a0: number, a1: number) => Math.max(1, Math.ceil((a1 - a0) / (mobile ? 13 : 7)))
    /** Band of a cylinder or cone between two azimuths; a negative lift of the normal turns it downwards. */
    const arc = (m: string, a0: number, a1: number, r0: number, y0: number | 'ground', r1: number, y1: number, inward = false) => {
      const n = steps(a0, a1)
      for (let i = 0; i < n; i++) {
        const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, o = out((a + b) / 2)
        const foot = (az: number) => y0 === 'ground' ? low(...polar(az, r0)) : y0
        kit.face(m, inward ? [-o[0], 0, -o[2]] : o, at(a, r0, foot(a)), at(b, r0, foot(b)), at(b, r1, y1), at(a, r1, y1))
      }
    }
    const annulus = (m: string, a0: number, a1: number, r0: number, r1: number, y: number, up = 1) => {
      const n = steps(a0, a1)
      for (let i = 0; i < n; i++) {
        const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n
        kit.face(m, [0, up, 0], at(a, r0, y), at(b, r0, y), at(b, r1, y), at(a, r1, y))
      }
    }
    /** Flat wall across the drum at one azimuth. */
    const end = (m: string, az: number, r0: number, r1: number, top: number, way: number) =>
      kit.face(m, out(az + 90 * way), at(az, r0, low(...polar(az, r0))), at(az, r1, low(...polar(az, r1))), at(az, r1, top), at(az, r0, top))

    // Travertine drum with the grey-green stone band and the projecting parapet.
    arc('stone', 55, 272, R, 'ground', R, BAND)
    arc('slate', 55, 272, R + .05, BAND, R + .05, PARAPET)
    arc('stone', 55, 272, R + .35, PARAPET, R + .35, RING)
    annulus('stone', 55, 272, R, R + .35, PARAPET, -1)
    annulus('stone', 55, 272, R - .5, R + .35, RING)
    arc('stone', 55, 272, R - .5, ROOF, R - .5, RING, true)
    annulus('roof', 55, 272, DRUM, R - .5, ROOF)
    for (const [az, way] of [[55, -1], [272, 1]]) end('stone', az, DRUM, R, RING, way)
    // Small windows of the lower floor, where the ground drops on the east side.
    for (let az = 78; az <= 138; az += 12) {
      const y = ground(...polar(az, R + .5))
      if (y < 183) arc('window', az - 1.1, az + 1.1, R + .06, y + .8, R + .06, y + 1.7)
    }
    obstacles.push({ ring: circle(R + .3), top: RING })
    const floor = ground(...polar(DOOR, 28))
    arc('iron', 55, 272, R + .035, floor + .3, R + .035, floor + .65)

    // West side: grey stone wall with the slanting stained-glass window.
    arc('slate', 272, 320, 21, 'ground', 21, ROOF)
    annulus('roof', 272, 320, DRUM, 21, ROOF)
    end('slate', 320, DRUM, 21, ROOF, 1)
    const sill: [number, number][] = [[276, 190.1], [282, 188.6], [290, 187.5], [299, 187.2], [308, 187.6], [316, 188.4]]
    for (let i = 0; i + 1 < sill.length; i++) {
      const [a, y0] = sill[i], [b, y1] = sill[i + 1]
      const parts = mobile ? 2 : 4
      for (let k = 0; k < parts; k++) {
        const az = (t: number) => a + (b - a) * t / parts, foot = (t: number) => y0 + (y1 - y0) * t / parts
        const split = (t: number) => foot(t) + (190.9 - foot(t)) * (.3 + .45 * ((i * 3 + t * 5) % 4) / 4)
        const quad = (m: number, h0: number, h1: number, h2: number, h3: number) => kit.face(tint(m), out(az(k)),
          at(az(k), 21.08, h0), at(az(k + 1), 21.08, h1), at(az(k + 1), 21.08, h2), at(az(k), 21.08, h3))
        quad(i + k, foot(k), foot(k + 1), split(k + 1), split(k))
        quad(i * 2 + k + 1, split(k), split(k + 1), 190.9, 190.9)
        if (!mobile) {
          bar(kit, 'metal', at(az(k), 21.12, foot(k)), at(az(k), 21.12, 190.9), .07)
          bar(kit, 'metal', at(az(k), 21.12, split(k)), at(az(k + 1), 21.12, split(k + 1)), .05)
        }
      }
      bar(kit, 'metal', at(a, 21.12, y0), at(b, 21.12, y1), .14)
    }
    arc('metal', 276, 316, 21.12, 190.9, 21.12, 191.05)

    // North-east and north: plain walls up to the flat roof of the sacristy wing.
    arc('cream', 25, 55, 20.2, 'ground', 20.2, ROOF)
    annulus('roof', 25, 55, DRUM, 20.2, ROOF)
    const wing: P2[] = [polar(320, 21), [-1502.5, -6399], [-1501, -6409], [-1495.5, -6416], [-1488, -6414.5], [-1481, -6405], [-1476.5, -6398], polar(25, 20.2), polar(0, 17.5), polar(340, 17.5)]
    kit.walls('cream', wing, low, ROOF)
    kit.cap('roof', wing, ROOF)
    kit.band('slate', wing, BAND, PARAPET, .06)
    kit.band('stone', wing, PARAPET + .9, RING + .1, .2)
    obstacles.push({ ring: wing, top: RING })
    // Pale tower with a slanting top at the end of the long roof.
    {
      const f = frame(-1494, -6408.5, TAIL), foot = f.rect(-2.4, 2.4, -3, 2.4)
      const top = [197.4, 198.8, 198.8, 197.4]
      foot.forEach((a, i) => {
        const b = foot[(i + 1) % 4], n = i === 0 ? dir(f, -1, 0) : i === 1 ? dir(f, 0, 1) : i === 2 ? dir(f, 1, 0) : dir(f, 0, -1)
        kit.face('cream', [n[0], 0, n[1]], [a[0], ROOF, a[1]], [b[0], ROOF, b[1]], [b[0], top[(i + 1) % 4], b[1]], [a[0], top[i], a[1]])
      })
      kit.face('roof', [0, 1, 0], ...foot.map((p, i): P3 => [p[0], top[i], p[1]]))
      kit.panel('window', f.p2(.2, -3), f.p2(-.2, -3), 193.4, 196.6, dir(f, 0, -1), .06)
      obstacles.push({ ring: foot, top: 198.8 })
    }

    // Clerestory under the dome: cream plaster with strip windows and a thin copper eave.
    arc('cream', 0, 360, DRUM - .1, ROOF, DRUM - .1, 194.6)
    for (let az = 2; az < 360; az += 15) {
      arc('window', az + 1.2, az + 13.6, DRUM - .04, 192.9, DRUM - .04, 194.05)
      if (!mobile) bar(kit, 'metal', at(az, DRUM, ROOF), at(az, DRUM, 194.5), .14)
    }
    arc('wood', 0, 360, DRUM + .18, 194.52, DRUM + .18, 194.68)
    annulus('iron', 0, 360, DRUM - .1, DRUM + .18, 194.52, -1)

    // The dome, open beyond the cutting plane.
    const levels = PROFILE.map(p => p[1])
    let y0 = levels[0], y1 = APEX
    for (let i = 0; i < 20; i++) { const y = (y0 + y1) / 2; if (radius(y) > cut(y)) y0 = y; else y1 = y }
    const crown = y0
    levels.push(crown); levels.sort((a, b) => a - b)
    {
      const n = mobile ? 26 : 52, position: number[] = [], index: number[] = []
      for (const y of levels) {
        const r = radius(y), open = r > cut(y) ? Math.acos(cut(y) / r) : 0
        for (let i = 0; i <= n; i++) {
          const a = open + (2 * Math.PI - 2 * open) * i / n
          position.push(...tail(r * Math.cos(a), r * Math.sin(a), y))
        }
      }
      for (let k = 0; k + 1 < levels.length; k++) {
        for (let i = 0; i < n; i++) {
          const a = k * (n + 1) + i, b = a + n + 1
          index.push(a, b, a + 1, a + 1, b, b + 1)
        }
      }
      const geometry = new THREE.BufferGeometry().setIndex(index)
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
      geometry.computeVertexNormals()
      // The winding depends on the handedness of the local axes: check one face against the radius.
      const p = (i: number) => new THREE.Vector3().fromArray(position, index[i] * 3)
      const normal = p(1).sub(p(0)).cross(p(2).sub(p(0))), away = p(0).sub(new THREE.Vector3(C[0], p(0).y, C[1]))
      if (normal.dot(away) < 0) {
        index.reverse()
        geometry.setIndex(index)
        geometry.computeVertexNormals()
      }
      kit.add('dome', geometry)
    }
    /** Half chord of the dome in the cutting plane. */
    const chord = (y: number) => Math.sqrt(Math.max(0, radius(y) ** 2 - cut(y) ** 2))
    const rim = levels.filter(y => y <= crown)
    for (let k = 0; k + 1 < rim.length; k++) {
      const a = rim[k], b = rim[k + 1]
      kit.face('glass', facing, tail(cut(a) - .15, -chord(a), a), tail(cut(a) - .15, chord(a), a), tail(cut(b) - .15, chord(b), b), tail(cut(b) - .15, -chord(b), b))
      for (const s of [-1, 1]) bar(kit, 'wood', tail(cut(a), s * chord(a), a), tail(cut(b), s * chord(b), b), .7, .5)
      if (!mobile) bar(kit, 'metal', tail(cut(a) - .05, -chord(a), a), tail(cut(a) - .05, chord(a), a), .1)
    }
    if (!mobile) for (let s = -12; s <= 12; s += 3) {
      const top = rim.filter(y => chord(y) > Math.abs(s)).at(-1)
      if (top && top > 200) bar(kit, 'metal', tail(cut(194.6) - .05, s, 194.6), tail(cut(top) - .05, s, top), .12)
    }
    // Second, lower shell that steps out under the first.
    {
      const depth = 3.2, inner = [194.6, 197, 200, 203, 205.6, 207.6, 209]
      const half = (y: number) => Math.sqrt(Math.max(0, (radius(y + 3.6) * .98) ** 2 - cut(y) ** 2))
      const front = (y: number) => cut(y) + depth
      for (let k = 0; k < inner.length; k++) {
        const a = inner[k], b = inner[k + 1] ?? 209.8, ha = half(a), hb = inner[k + 1] ? half(b) : 0
        for (const s of [-1, 1]) {
          kit.face('dome', [side[0] * s, .5, side[1] * s], tail(cut(a) - .1, s * ha, a), tail(front(a), s * ha, a), tail(front(b), s * hb, b), tail(cut(b) - .1, s * hb, b))
          bar(kit, 'wood', tail(front(a), s * ha, a), tail(front(b), s * hb, b), .55, .45)
        }
        kit.face('glassLight', facing, tail(front(a) - .2, -ha, a), tail(front(a) - .2, ha, a), tail(front(b) - .2, hb, b), tail(front(b) - .2, -hb, b))
        if (!mobile) bar(kit, 'metal', tail(front(a) - .12, -ha, a), tail(front(a) - .12, ha, a), .1)
      }
    }

    // Long roof sloping down to the north: distance from the axis, half width and height of the ridge.
    const slope: [number, number, number][] = [[4, 12, 203.4], [9, 10.6, 201.3], [15, 8.8, 198.9], [21, 6.8, 197], [27, 4.2, 195.4]]
    const across = mobile ? 6 : 10
    const section = ([d, w, ridge]: [number, number, number]) => Array.from({ length: across + 1 }, (_, i) => {
      const s = 2 * i / across - 1
      return tail(d, s * w, 194.6 + (ridge - 194.6) * (1 - Math.abs(s) ** 1.6))
    })
    for (let k = 0; k + 1 < slope.length; k++) {
      const a = section(slope[k]), b = section(slope[k + 1])
      for (let i = 0; i < across; i++) kit.face('dome', [0, 1, 0], a[i], a[i + 1], b[i + 1], b[i])
      for (const s of [-1, 1]) {
        const [d0, w0] = slope[k], [d1, w1] = slope[k + 1], n: P3 = [side[0] * s, 0, side[1] * s]
        kit.face('cream', n, tail(d0, s * w0, ROOF), tail(d1, s * w1, ROOF), tail(d1, s * w1, 194.6), tail(d0, s * w0, 194.6))
        bar(kit, 'wood', tail(d0, s * w0, 194.6), tail(d1, s * w1, 194.6), .3)
      }
    }
    {
      const [d, w] = slope.at(-1)!, last = section(slope.at(-1)!)
      for (let i = 0; i < across; i++) kit.tri('cream', last[i], tail(d, 0, 194.6), last[i + 1])
      kit.face('cream', facing, tail(d, -w, ROOF), tail(d, w, ROOF), tail(d, w, 194.6), tail(d, -w, 194.6))
    }
    const strip = (d0: number, d1: number, w: number): P2[] => ([[d0, -w], [d1, -w], [d1, w], [d0, w]] as P2[])
      .map(([d, s]) => { const [x, , z] = tail(d, s, 0); return [x, z] })
    obstacles.push({ ring: strip(4, 13, 10), top: 202 }, { ring: strip(13, 21, 7), top: 199 }, { ring: strip(21, 27, 5), top: 196.5 })
    for (const [r, top] of [[DRUM, 199], [16, 204], [13, 208.5], [9, 211.5]]) obstacles.push({ ring: circle(r), top })

    // Glazed slit of the dome above the porch: height and half width.
    const slit: [number, number][] = [[194.7, 1.05], [197, 1.5], [199.5, 2], [201.5, 1.7], [204, 1.35], [206.5, 1.45], [209, 1], [211, .65], [212.4, .25]]
    const on = (y: number, v: number, lift: number): P3 => {
      const r = radius(y)
      return at(SLIT + Math.max(-40, Math.min(40, v / Math.max(r, .5) / D)), r + lift, y + lift * .3)
    }
    const mosaic = ['glass', 'glassLight', 'blue', 'glassGreen', 'glassLight', 'glass', 'blue']
    const rows = mobile ? 1 : 3, cols = mobile ? 2 : 4
    for (let k = 0; k + 1 < slit.length; k++) {
      const [a, wa] = slit[k], [b, wb] = slit[k + 1], n = out(SLIT, .5)
      const pane = (i: number, j: number, lift = .15) => {
        const t = i / rows, v = j / cols, w = wa + (wb - wa) * t
        return on(a + (b - a) * t - .17 * w * (1 - Math.abs(v)), v * w, lift)
      }
      for (let i = 0; i < rows; i++) {
        for (let j = -cols; j < cols; j++) {
          const m = mosaic[(k + 3 * i + (2 + i) * (j + cols)) % mosaic.length]
          kit.face(m, n, pane(i, j), pane(i, j + 1), pane(i + 1, j + 1), pane(i + 1, j))
        }
        if (!mobile) for (const s of [-1, 1]) bar(kit, 'metal', pane(i, 0, .2), pane(i, s * cols, .2), .055)
      }
      for (const s of [-1, 1]) bar(kit, 'iron', on(a, s * (wa + .12), .2), on(b, s * (wb + .12), .2), .27, .25)
      if (!mobile) {
        bar(kit, 'metal', pane(0, 0, .21), pane(rows, 0, .21), .12)
        bar(kit, 'iron', on(a, -wa, .34), on(a, wa, .34), .08)
      }
    }
    // Seams of the slate covering.
    for (let az = SLIT + 30; az < SLIT + 340; az += 33) {
      for (let k = 0; k + 1 < PROFILE.length - 1; k++) {
        const [r0, h0] = PROFILE[k], [r1, h1] = PROFILE[k + 1]
        if (r0 * Math.cos((az - TAIL) * D) > cut(h0) || r1 * Math.cos((az - TAIL) * D) > cut(h1)) continue
        bar(kit, 'seam', at(az, r0 + .03, h0), at(az, r1 + .03, h1), .14, .06)
      }
    }
    // Spire: neck, knob, pointed cap and cross.
    column(kit, 'iron', C, APEX - .5, APEX + 1.2, .32)
    kit.add('iron', new THREE.SphereGeometry(.62, 10, 6).scale(1, .75, 1).translate(C[0], APEX + 1.35, C[1]))
    column(kit, 'iron', C, APEX + 1.35, APEX + 2, .18)
    kit.add('iron', new THREE.ConeGeometry(.75, 3.1, 8).translate(C[0], APEX + 3.45, C[1]))
    bar(kit, 'metal', [C[0], APEX + 4.9, C[1]], [C[0], APEX + 6, C[1]], .09)
    bar(kit, 'metal', at(DOOR + 90, .32, APEX + 5.6), at(DOOR - 90, .32, APEX + 5.6), .09)
    obstacles.push({ ring: square(C, .8), top: APEX + 6 })

    // Entrance drum with its glass cone.
    const V = polar(DOOR, 22)
    const lobby = circle(4.6, V, mobile ? 12 : 18)
    kit.walls('stone', lobby, low, 189.1)
    kit.walls('slate', lobby, 189.1, 190.1)
    kit.walls('stone', lobby, 190.1, PARAPET)
    kit.cap('roof', lobby, PARAPET)
    obstacles.push({ ring: lobby, top: PARAPET })
    kit.add('glassLight', new THREE.ConeGeometry(2.3, 2.7, 12, 1, true).translate(V[0], PARAPET + 1.35, V[1]))
    if (!mobile) for (let i = 0; i < 12; i++) {
      const [x, z] = [V[0] + 2.33 * Math.sin(i * Math.PI / 6), V[1] + 2.33 * Math.cos(i * Math.PI / 6)]
      bar(kit, 'metal', [x, PARAPET, z], [V[0], PARAPET + 2.75, V[1]], .08)
    }
    // Glazed wooden doors on the front of the entrance drum.
    {
      const f = frame(...V, DOOR), o = dir(f, 1, 0)
      const door = (m: string, v0: number, v1: number, y0: number, y1: number, u: number) =>
        kit.panel(m, f.p2(u, v0), f.p2(u, v1), y0, y1, o, .01)
      door('wood', -2.1, 2.1, floor - .2, floor + 4, 4.63)
      door('entry', -1.9, 1.9, floor, floor + 3.8, 4.66)
      for (const v of [-1.9, -.95, 0, .95, 1.9]) door('wood', v - .06, v + .06, floor, floor + 3.8, 4.69)
      door('wood', -1.9, 1.9, floor + 2.5, floor + 2.65, 4.69)
    }

    // Porch: two striped pylons with round columns, a steel truss and the curved wooden canopy.
    const P = polar(DOOR, 31), porch = frame(...P, DOOR)
    const base = ground(...P), top = 195.4
    const block = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, m: string) => {
      const q = porch.rect(u0, u1, v0, v1)
      kit.walls(m, q, y0, y1); kit.cap(m, q, y1); kit.cap(m, q, y0, [], true)
    }
    for (const s of [-1, 1]) {
      const v = (a: number, b: number): [number, number] => s > 0 ? [a, b] : [-b, -a]
      for (let k = 0, y = base - .3; y < top - .9; k++) {
        const next = Math.min(top - .9, base + (k + 1) * 1.28), m = k % 2 ? 'slate' : 'stone'
        // The two lowest courses are the legs beside the opening.
        if (k < 2) for (const [a, b] of [[3.7, 4.25], [5.15, 5.75]]) block(-.65, .65, ...v(a, b), y, next, m)
        else block(-.65, .65, ...v(3.7, 5.75), y, next, m)
        y = next
      }
      block(-.65, .65, ...v(3.7, 4.2), top - .9, top - .25, 'stone')
      block(-.65, .65, ...v(5.2, 5.75), top - .9, top, 'slate')
      obstacles.push({ ring: porch.rect(-.65, .65, ...v(3.7, 5.75)), top })
      const post = porch.p2(1.05, s * 3.35)
      column(kit, 'cream', post, low(...post), 193.7, .26, mobile ? 6 : 10)
      obstacles.push({ ring: square(post, .28), top: 193.7 })
    }
    const hang = (u: number, v: number, y: number) => porch.p3(u, y, v)
    for (const u of [-.45, .45]) bar(kit, 'iron', hang(u, -4.9, 194.75), hang(u, 4.9, 194.75), .16)
    bar(kit, 'iron', hang(1.05, -3.35, 193.7), hang(1.05, 3.35, 193.7), .2)
    for (let i = 0; i < 8; i++) {
      const v = -4.6 + i * 1.15
      bar(kit, 'iron', hang(i % 2 ? .45 : -.45, v, 194.75), hang(i % 2 ? -.45 : .45, v + 1.15, 194.75), .08)
      if (i % 2) bar(kit, 'iron', hang(.45, v, 194.75), hang(1.05, v * .72, 193.7), .08)
    }
    const canopy: [number, number, number][] = [[.5, 194.5, 3], [-.9, 194.35, 2.95], [-2, 193.45, 2.85], [-3, 192.1, 2.7], [-3.8, 191.35, 2.6], [-4.8, 191.1, 2.55]]
    for (let k = 0; k + 1 < canopy.length; k++) {
      const [u0, h0, w0] = canopy[k], [u1, h1, w1] = canopy[k + 1]
      kit.face('dome', [0, 1, 0], hang(u0, -w0, h0), hang(u0, w0, h0), hang(u1, w1, h1), hang(u1, -w1, h1))
      kit.face('wood', [0, -1, 0], hang(u0, -w0, h0 - .18), hang(u0, w0, h0 - .18), hang(u1, w1, h1 - .18), hang(u1, -w1, h1 - .18))
      for (const s of [-1, 1]) bar(kit, 'wood', hang(u0, s * w0, h0 - .08), hang(u1, s * w1, h1 - .08), .14, .32)
      if (!mobile) bar(kit, 'iron', hang(u1, -w1, h1 - .22), hang(u1, w1, h1 - .22), .07)
    }
    obstacles.push({ ring: porch.rect(-4.8, .5, -3, 3), top: 194.5, overhead: true })

    // Lamp posts with three white globes around the paved square.
    for (const [az, r] of [[186, 36], [205, 33], [224, 34], [243, 33], [262, 35], [281, 33], [136, 33], [112, 30]] as P2[]) {
      const p = polar(az, r), g = ground(...p)
      const lamp = frame(...p, az), q = (v: number, y: number) => lamp.p3(0, y, v)
      accendi('globe', [p[0], g + 4.2, p[1]], { radius: 15 })
      column(kit, 'iron', p, g - .3, g + 5.4, .07, 5)
      bar(kit, 'iron', q(-.6, g + 4.55), q(.6, g + 4.55), .06)
      if (!mobile) for (const s of [-1, 1]) bar(kit, 'iron', q(0, g + 5.4), q(s * .6, g + 4.55), .03)
      for (const [v, y] of [[-.62, 4.32], [.62, 4.32], [-.3, 4.1]]) {
        kit.add('globe', new THREE.SphereGeometry(.24, mobile ? 6 : 8, mobile ? 4 : 6).translate(...q(v, g + y)))
      }
      obstacles.push({ ring: square(p, .12), top: g + 5.4 })
    }

    const object = kit.build({
      stone: mobile ? paint(0xcdc6be, 'smooth') : new THREE.MeshLambertMaterial({ map: localPhoto('rende-travertino') }),
      slate: mobile ? paint(0x646e6d, 'smooth') : new THREE.MeshLambertMaterial({ map: localPhoto('rende-fascia') }),
      cream: paint(0xe9dfc2, 'smooth'), roof: paint(0xbfb8a8, 'smooth'),
      dome: weather(paint(0x424858, 'smooth'), 'render'), seam: paint(0x606675, 'smooth'), wood: paint(0x5f3a2e, 'smooth'),
      entry: mobile ? paint(0x505a61, 'smooth') : glazing(paint(0x505a61, 'smooth')),
      glass: paint(0x4f7586, 'smooth'), glassLight: paint(0x8aa6a6, 'smooth'), glassGreen: paint(0x66866f, 'smooth'), blue: paint(0x4975aa, 'smooth'),
      window: paint(0x2e3942, 'smooth'), metal: paint(0x8c9093, 'smooth'), iron: paint(0x3d3636, 'smooth'),
      globe: paint(0xf1efe6, 'smooth'),
    })
    if (!mobile) {
      // Keep the joints across the full and narrow courses at the top of each pylon.
      const { position, normal, uv } = (object.getObjectByName('slate') as THREE.Mesh).geometry.attributes
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(normal.getY(i)) > .5) continue
        const x = position.getX(i) - P[0], z = position.getZ(i) - P[1]
        uv.setX(i, (x * normal.getZ(i) - z * normal.getX(i)) / 4.8)
      }
    }
    return { object, obstacles }
  },
} satisfies Place
