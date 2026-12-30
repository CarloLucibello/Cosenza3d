import type { Ground } from '../geo.ts'
import * as THREE from 'three'
import { poster } from '../places/ovest/insegne.ts'
import { Kit, frame, paint, type P2, type P3 } from '../places/kit.ts'
import { lift, roofPlanes } from '../roofs.ts'
import block from './centro.ts'
import type { Palazzo } from './types.ts'

/** Pieces the façade generator does not know: open dormers, arched lights, curved concrete balconies. */
const named = (start: string) => block.palazzi.find(p => p.name.startsWith(start))!
const mean = (p: Palazzo, ground: Ground) => p.ring.reduce((s, q) => s + ground(...q), 0) / p.ring.length
const eaveOf = (p: Palazzo, ground: Ground) => mean(p, ground) + p.ground + (p.heights?.reduce((a, h) => a + h, 0) ?? p.floors * p.floor)
const point = (p: Palazzo, i: number, s: number, o = 0): P2 => {
  const a = p.ring[i], b = p.ring[(i + 1) % p.ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  return [a[0] - d[1] * o + d[0] * s, a[1] + d[0] * o + d[1] * s]
}

type F = ReturnType<typeof frame>
// World direction of a local (u, v) direction.
const dir = (f: F, u: number, v: number): P3 => { const a = f.p3(0, 0, 0), b = f.p3(u, 0, v); return [b[0] - a[0], 0, b[2] - a[2]] }

/** Open gabled dormers on the Corso slope of the red and white palazzo: cream cheeks, a dark void, a grey roof. */
function dormers(k: Kit, ground: Ground, mobile: boolean) {
  const p = named('Palazzo rosso e bianco'), eave = eaveOf(p, ground), pitch = p.roof.pitch ?? 0.3
  const { planes } = roofPlanes(p.ring, 'hip', pitch, () => 0.7)
  const a = p.ring[0], b = p.ring[1], len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const out = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len] // outward normal of side 0
  const face = Math.atan2(-out[0], out[1]) * 180 / Math.PI // azimuth looking into the building
  const roofAt = (x: number, z: number) => eave + lift(planes, [x, z])
  for (const s of [len * 0.2, len * 0.5, len * 0.8]) {
    const c = point(p, 0, s, 0), inset = 1.2
    const origin: P2 = [c[0] - out[0] * inset, c[1] - out[1] * inset]
    const f = frame(origin[0], origin[1], face), w = 1.05, depth = 2.6, hf = 1.7
    const y = (u: number, v: number) => roofAt(...f.p2(u, v))
    const y0 = (v: number) => y(0, v), yb = (v: number) => y(depth, v)
    const P = (u: number, v: number, h: number): P3 => { const [x, z] = f.p2(u, v); return [x, h, z] }
    const ridge = (u: number) => y(u, 0) + hf + 0.7
    // cheeks
    for (const v of [-w, w]) {
      k.face('stone', dir(f, 0, Math.sign(v)), P(0, v, y0(v) - 0.1), P(depth, v, yb(v) - 0.1), P(depth, v, yb(v) + hf), P(0, v, y0(v) + hf))
    }
    // back wall, front void and frame
    k.face('stone', dir(f, 1, 0), P(depth, -w, yb(-w) - 0.1), P(depth, w, yb(w) - 0.1), P(depth, w, yb(w) + hf), P(depth, 0, ridge(depth)), P(depth, -w, yb(-w) + hf))
    const inner = 0.28
    k.face('dark', dir(f, -1, 0), P(inner, -w, y0(-w) - 0.1), P(inner, w, y0(w) - 0.1), P(inner, w, y0(w) + hf), P(inner, -w, y0(-w) + hf))
    k.face('stone', [0, -1, 0], P(inner, -w, y0(-w) + hf), P(inner, w, y0(w) + hf), P(0, w, y0(w) + hf), P(0, -w, y0(-w) + hf))
    // gable roof: two planes parallel to the main slope
    const front = (v: number, h: number) => P(0, v, h)
    for (const sign of [-1, 1]) {
      k.face('grey', [0, 1, 0], front(sign * (w + 0.18), y0(sign * w) + hf - 0.05), P(0, 0, ridge(0)), P(depth + 0.25, 0, ridge(depth + 0.25)), P(depth + 0.25, sign * (w + 0.18), yb(sign * w) + hf - 0.05 + 0.25 * pitch))
    }
    k.face('stone', dir(f, -1, 0), front(-w - 0.18, y0(-w) + hf - 0.05), front(w + 0.18, y0(w) + hf - 0.05), P(0, 0, ridge(0)))
  }
}

/**
 * First floor of Palazzo Rizzo: single, double and triple arched lights in pale stone surrounds, dark shutters, parapets with pierced panels.
 * Places along the front read on the photograph of October 2022, whose pose finds the end of the building within 20 cm.
 */
const LIGHTS: [side: number, centre: number, arches: number, width: number, door: boolean][] = [
  [0, 2.2, 1, 1.7, true], [0, 7.5, 1, 1.9, true], [2, 3.7, 1, 1.5, false], [2, 10.2, 3, 1.1, true], [2, 16.4, 2, .9, false], [2, 21.3, 2, .9, true], [2, 26, 1, 1.25, true]
]
const PARAPETS: [side: number, from: number, to: number][] = [[0, .18, 11.2], [2, 6.28, 14.42], [2, 19.28, 29.32]]
function arches(k: Kit, ground: Ground, mobile: boolean) {
  const p = named('Palazzo Rizzo'), floor = mean(p, ground) + p.ground
  const side = (i: number) => {
    const a = p.ring[i], b = p.ring[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    return { out: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as P2, at: (s: number, o = 0) => point(p, i, s, o) }
  }
  for (const [i, centre, n, w, door] of LIGHTS) {
    const { out, at } = side(i), y0 = floor + (door ? .05 : 1), y1 = floor + 3.9, half = n * w / 2
    k.panel('stone', at(centre - half - .42), at(centre + half + .42), y0 - (door ? 0 : .12), y1 + .42, out, .05)
    k.panel('stone', at(centre - half - .56), at(centre + half + .56), y1 + .42, y1 + .58, out, .16)
    for (let j = 0; j < n; j++) {
      const s0 = centre - half + j * w + .07, s1 = s0 + w - .14
      k.panel('frame', at(s0), at(s1), y0, y1, out, .07, (w - .14) / 2)
      k.panel('dark', at(s0 + .09), at(s1 - .09), y0 + .1, y1 - .09, out, .085, (w - .32) / 2)
      if (!mobile) k.panel('frame', at((s0 + s1) / 2 - .03), at((s0 + s1) / 2 + .03), y0 + .1, y1 - .1, out, .1)
    }
    const leaf = n > 1 ? w * .8 : w * .52
    for (const e of [-1, 1]) {
      const a = centre + e * (half + .04), b = a + e * leaf
      k.panel('shutter', at(Math.min(a, b)), at(Math.max(a, b)), y0 + .02, y1 - .12, out, .12, leaf * .45)
    }
  }
  for (const [i, from, to] of PARAPETS) {
    const { out, at } = side(i), n = Math.round((to - from) / 1.25), step = (to - from) / n
    if (!mobile) for (let j = 0; j < n; j++) for (const e of [.09, .54]) k.panel('dark', at(from + (j + e) * step, .99), at(from + (j + e + .37) * step, .99), floor + .36, floor + .84, out, .015)
  }
}

/** Curved concrete balconies wrapped around the south-east corner of the 1950s yellow palazzo (angolo Via Arabia). */
function corner(k: Kit, ground: Ground) {
  const p = named('Palazzo giallo anni 50'), level = mean(p, ground)
  // Walls: Via Arabia front (towards east) and Corso front (towards north), meeting at K.
  const a1: P2 = [-466.37, -1013.98], d1: P2 = [0.9969, -0.0784], a2: P2 = [-448, -1016.78], d2: P2 = [-0.2527, -0.9675]
  const det = d1[0] * -d2[1] - d1[1] * -d2[0], t = ((a2[0] - a1[0]) * -d2[1] - (a2[1] - a1[1]) * -d2[0]) / det
  const K: P2 = [a1[0] + d1[0] * t, a1[1] + d1[1] * t], n1: P2 = [-d1[1], d1[0]], n2: P2 = [-d2[1], d2[0]]
  const D = 1.4, P0: P2 = [K[0] - d1[0] * 6.5, K[1] - d1[1] * 6.5], P1: P2 = [K[0] + d2[0] * 5.5, K[1] + d2[1] * 5.5]
  const t0 = Math.atan2(n1[1], n1[0]), t1 = Math.atan2(n2[1], n2[0])
  const outer: P2[] = [[P0[0] + n1[0] * D, P0[1] + n1[1] * D]]
  for (let i = 0; i <= 10; i++) { const t = t0 + (t1 - t0) * i / 10; outer.push([K[0] + D * Math.cos(t), K[1] + D * Math.sin(t)]) }
  outer.push([P1[0] + n2[0] * D, P1[1] + n2[1] * D])
  const slab = [P0, ...outer, P1, K]
  for (const h of [p.ground + 0.05, p.ground + 2 * p.floor + 0.05]) {
    const y = level + h
    k.cap('stone', slab, y); k.cap('stone', slab, y - 0.25, [], true); k.walls('stone', outer, y - 0.25, y)
    // railing: bars every 0.4 m along the outer edge and a top rail
    for (let i = 0; i < outer.length - 1; i++) {
      const [q, r] = [outer[i], outer[i + 1]], l = Math.hypot(r[0] - q[0], r[1] - q[1]), n = Math.max(1, Math.round(l / 0.4))
      const out: P3 = [(q[1] - r[1]), 0, (r[0] - q[0])]
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) / n, x = q[0] + (r[0] - q[0]) * u, z = q[1] + (r[1] - q[1]) * u, w = 0.02 * (r[0] - q[0]) / l, v = 0.02 * (r[1] - q[1]) / l
        k.face('stone', [-out[0], 0, -out[2]], [x - w, y, z - v], [x + w, y, z + v], [x + w, y + 1, z + v], [x - w, y + 1, z - v])
        k.face('stone', out, [x - w, y, z - v], [x + w, y, z + v], [x + w, y + 1, z + v], [x - w, y + 1, z - v])
      }
    }
    k.walls('stone', outer, y + 0.92, y + 1.04)
  }
}

/** The white block with sawtooth balconies: on every floor a wedge-shaped slab, thin at the north end and deep at the south end. */
function wedges(k: Kit, ground: Ground) {
  const p = named('Blocco bianco'), level = mean(p, ground), a = p.ring[0], b = p.ring[1], len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const out: P2 = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]
  // The ring runs south along the front, so s grows towards the south.
  const edge = (s: number, o: number): P2 => [a[0] + (b[0] - a[0]) * s / len + out[0] * o, a[1] + (b[1] - a[1]) * s / len + out[1] * o]
  for (let i = 0; i < p.floors; i++) {
    const y = level + p.ground + i * p.floor + 0.05, s0 = 0.5, s1 = len - 0.5, depth = 1.7
    const slab = [edge(s0, 0), edge(s1, 0), edge(s1, depth), edge(s0, 0.2)]
    k.cap('stone', slab, y); k.cap('dark', slab, y - 0.25, [], true)
    k.walls('dark', slab, y - 0.25, y)
    const lip = [edge(s0, 0.2), edge(s1, depth)]
    k.face('stone', [out[0], 0, out[1]], [lip[0][0], y, lip[0][1]], [lip[1][0], y, lip[1][1]], [lip[1][0], y + 1, lip[1][1]], [lip[0][0], y + 1, lip[0][1]])
    k.face('stone', [-out[0], 0, -out[1]], [lip[0][0], y, lip[0][1]], [lip[1][0], y, lip[1][1]], [lip[1][0], y + 1, lip[1][1]], [lip[0][0], y + 1, lip[0][1]])
    const end = [edge(s1, 0), edge(s1, depth)]
    k.face('stone', [1, 0, 0], [end[0][0], y, end[0][1]], [end[1][0], y, end[1][1]], [end[1][0], y + 1, end[1][1]], [end[0][0], y + 1, end[0][1]])
    k.face('stone', [-1, 0, 0], [end[0][0], y, end[0][1]], [end[1][0], y, end[1][1]], [end[1][0], y + 1, end[1][1]], [end[0][0], y + 1, end[0][1]])
  }
}

/** Coloured signs seen in the photos: H&M blades, the blue CEPU board. */
function signs(k: Kit, ground: Ground) {
  const red = named('Palazzo rosso e bianco')
  const level = mean(red, ground), len = (p: Palazzo) => Math.hypot(p.ring[1][0] - p.ring[0][0], p.ring[1][1] - p.ring[0][1])
  const side = (p: Palazzo): P2 => [-(p.ring[1][1] - p.ring[0][1]) / len(p), (p.ring[1][0] - p.ring[0][0]) / len(p)]
  const board = (p: Palazzo, m: string, s0: number, s1: number, y0: number, y1: number, lift: number) =>
    k.panel(m, point(p, 0, s0), point(p, 0, s1), y0, y1, side(p), lift)
  const bay = len(red) / 4
  // H&M: square blade over the door and one on the south pier, a flat red board above the doorway.
  const door = bay * 1.5
  board(red, 'red', door - 0.8, door + 0.8, level + 3.7, level + 4.35, 0.12)
  board(red, 'red', len(red) - 0.5, len(red) - 0.1, level + 3.2, level + 4.0, 0.2)
  // CEPU on the second floor, above the second window.
  board(red, 'blue', door - 0.75, door + 0.75, level + red.ground + red.floor + 2.65, level + red.ground + red.floor + 3.5, 0.1)
}

/** Blue band of an insurance office across two balconies of the first floor of the orange palazzo, with an invented name. */
function band(group: THREE.Group, ground: Ground, mobile: boolean) {
  const p = named('Palazzo arancio (AXA)'), a = p.ring[0], b = p.ring[1], l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const out: P2 = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], floor = mean(p, ground) + p.ground, middle = 8.3, long = 6.3, high = .72
  const write = (g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, width: number) => {
    g.font = `bold ${Math.floor(size)}px sans-serif`
    g.fillText(text, x, y, width)
  }
  const board = (s: number, y: number, w: number, h: number, lift: number, key: string, pixels: number, draw: Parameters<typeof poster>[8]) =>
    poster(group, point(p, 0, s, lift), out, y, w, h, key, '#1f438c', (g, W, H) => {
      g.fillStyle = '#eef1f6'; g.textAlign = 'center'; g.textBaseline = 'middle'
      draw(g, W, H)
    }, pixels)
  board(middle, floor + .72, long, high, 1.16, 'fascia-assicurazioni', mobile ? 512 : 1000, (g, W, H) => {
    for (const x of [.23, .77]) write(g, 'ASSICURAZIONI & RISPARMIO', W * x, H * .66, H * .4, W * .38)
  })
  board(middle, floor + .8, .95, 1, 1.2, 'fascia-marchio', mobile ? 96 : 192, (g, W, H) => {
    write(g, 'GELSO', W / 2, H * .7, H * .32, W * .88)
    g.beginPath(); g.arc(W / 2, H * .32, H * .15, 0, 7); g.fill()
  })
}

export function details(ground: Ground, mobile = false) {
  const k = new Kit()
  dormers(k, ground, mobile)
  arches(k, ground, mobile)
  corner(k, ground)
  wedges(k, ground)
  signs(k, ground)
  const group = k.build({
    stone: paint(0xe3dcc8), dark: paint(0x2c3136, 'smooth'), frame: paint(0x3a2c25, 'smooth'), shutter: paint(0x2a2522, 'smooth'), grey: paint(0x5d646a, 'roof'), red: paint(0xc7242b, 'smooth'), blue: paint(0x234f9b, 'smooth'),
  })
  band(group, ground, mobile)
  return group
}
