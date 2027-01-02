import * as THREE from 'three'
import type { Ground, Obstacle } from '../geo.ts'
import { random } from '../geo.ts'
import type { Place } from '../places.ts'
import { elevation, type Elevation } from '../places/alzato.ts'
import { Kit, frame, paint, type P2, type P3 } from '../places/kit.ts'
import { freeAfterUpload } from '../telefono.ts'
import { accendi } from '../lampade.ts'

/**
 * Palazzo dei Bruzi, the town hall (1950-56, Giuliani, Granata, Mari, Molezzi).
 * Plan from EUBUCCO: a west wing 86 m long that comes 34 m forward, and a main body with the portico front facing the square.
 * Frame f: u points out of the north front (azimuth 341°), v runs along it to the east, origin at the west end of the front.
 */
const ring: P2[] = [[-247.3, -436.0], [-233.6, -401.9], [-227.6, -403.9], [-228.8, -407.1], [-201.0, -416.7], [-185.2, -370.8], [-219.7, -359.1], [-218.3, -355.4], [-237.2, -349.1], [-265.1, -430.7]]
const court: P2[] = [[-228.1, -386.4], [-222.8, -371.4], [-201.4, -378.5], [-203.6, -384.5], [-199.2, -386.0], [-201.7, -393.4], [-205.7, -392.0], [-207.6, -397.0], [-219.0, -393.1], [-217.8, -389.8]]
const shaft: P2[] = [[-254.2, -416.4], [-251.0, -407.4], [-247.9, -408.7], [-251.0, -417.7]]
const AZ = Math.atan2(ring[4][1] - ring[3][1], ring[4][0] - ring[3][0]) / Math.PI * 180 + 360
const f = frame(ring[3][0], ring[3][1], AZ)
const FRONT = 29.41, H = 20.4
/** Lower roofs inside the prism, roof levels of the LiDAR of 2009-2014. */
const lows: { ring: P2[], roof: number }[] = [
  { roof: 242.5, ring: [[-255.5, -415.9], [-254, -419.2], [-255, -420.5], [-259, -420.5], [-260.5, -419], [-254.9, -402.8], [-251.8, -403.6], [-249.9, -406.1], [-250.2, -406.7], [-251.7, -407], [-253.9, -413.1]] },
  { roof: 238.8, ring: [[-233.5, -376], [-233.5, -365.9], [-232.1, -364.6], [-227.8, -365.5], [-222.7, -369.6], [-222.6, -370.4], [-223.5, -371.1], [-226.6, -379.6], [-229.5, -385.9], [-230.5, -393.2], [-232.8, -395.5], [-236, -395.5], [-238.9, -390.5], [-236.5, -385.1], [-235.5, -378.9]] },
]

/** Rhomboid slabs of pale travertine, 0.684 by 0.90 m, counted on the photographs: seven by five to a texture. The grain runs upright. */
const RHOMB: P2 = [FRONT / 43, .9]
let slabs: THREE.CanvasTexture | null | undefined
function diamonds() {
  if (slabs !== undefined) return slabs
  if (typeof document === 'undefined') return slabs = null
  const cols = 7, rows = 5, w = 92, h = 120, W = cols * w, H = rows * h
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const g = canvas.getContext('2d')!
  g.fillStyle = '#efeae2'; g.fillRect(0, 0, W, H)
  const slab = (x: number, y: number, seed: number) => {
    const rand = random(seed), l = 224 + Math.floor(rand() * 24), warm = rand() * 7
    g.save(); g.translate(x, y)
    g.beginPath(); g.moveTo(0, -h / 2); g.lineTo(w / 2, 0); g.lineTo(0, h / 2); g.lineTo(-w / 2, 0); g.closePath(); g.clip()
    g.fillStyle = `rgb(${l},${l - 2 - warm * .3},${l - 6 - warm * .8})`; g.fillRect(-w / 2, -h / 2, w, h)
    for (let i = 0; i < 26; i++) {
      const u = -w / 2 + rand() * w, t = 1 + rand() * 4, tone = rand() < .62 ? '126,114,98' : '255,253,248'
      g.fillStyle = `rgba(${tone},${.05 + rand() * .13})`
      g.fillRect(u, -h / 2 + rand() * h * .4, t, h * (.4 + rand() * .6))
    }
    g.restore()
  }
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
    slab((i + .5) * w, j * h, 1 + i % cols + 20 * (j % rows))
    slab(i * w, (j + .5) * h, 501 + i % cols + 20 * (j % rows))
  }
  g.strokeStyle = 'rgba(74,70,66,.82)'; g.lineWidth = 2.3
  g.beginPath()
  for (let i = -rows; i < cols + rows; i++) { g.moveTo(i * w, 0); g.lineTo((i + rows) * w, H); g.moveTo(i * w, H); g.lineTo((i + rows) * w, 0) }
  g.stroke()
  g.fillStyle = '#4b4743'
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) for (const k of [0, .5]) { g.beginPath(); g.ellipse((i + k) * w, (j + k) * h, 3, 4, 0, 0, 7); g.fill() }
  const map = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return slabs = map
}

/** An outline in relief: [s, h] around the middle of a panel. */
function relief(k: Kit, e: Elevation, m: string, s: number, h: number, points: P2[], out: number, thick: number) {
  k.face(m, e.facing, ...points.map(([x, y]) => e.p(s + x, h + y, out + thick)))
  points.forEach(([x, y], i) => {
    const [u, v] = points[(i + 1) % points.length], [a, b] = [e.p(s + x, h + y, out), e.p(s + u, h + v, out)], [c, d] = [e.p(s + u, h + v, out + thick), e.p(s + x, h + y, out + thick)]
    const mid = e.p(s + (x + u) / 2, h + (y + v) / 2, 0), centre = e.p(s, h, 0)
    k.face(m, [mid[0] - centre[0], mid[1] - centre[1], mid[2] - centre[2]], a, b, c, d)
  })
}

/** The shield with the crown of towers on the parapets, and the large one above the balcony, as polar outlines around the centre. */
const shield: P2[] = [[-.17, .13], [-.21, .19], [-.13, .2], [-.12, .25], [0, .23], [.12, .25], [.13, .2], [.21, .19], [.17, .13], [.16, -.06], [.1, -.17], [0, -.22], [-.1, -.17], [-.16, -.06]]
const arms: P2[] = [[-.5, .5], [-.72, .5], [-.72, .74], [-.5, .74], [-.5, .9], [-.18, .9], [-.18, .84], [.18, .84], [.18, .9], [.5, .9], [.5, .74], [.72, .74], [.72, .5], [.5, .5], [.44, -.5], [.32, -.78], [.32, -.9], [-.32, -.9], [-.32, -.78], [-.44, -.5]]

/** The slabs start whole at the corner of the square and stand on the granite. */
function lay(object: THREE.Group, foot: number) {
  const mesh = object.children.find(o => o.name === 'slabs') as THREE.Mesh, { position, normal, uv } = mesh.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const t = [normal.getZ(i), -normal.getX(i)]
    uv.setXY(i, ((position.getX(i) - ring[4][0]) * t[0] + (position.getZ(i) - ring[4][1]) * t[1]) / (7 * RHOMB[0]), (position.getY(i) - foot) / (5 * RHOMB[1]))
  }
}

const area = (r: P2[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2

function build(ground: Ground, _: unknown, mobile = false) {
  const k = new Kit(), obstacles: Obstacle[] = []
  const level = ground(...f.p2(2, 24)), roof = level + H
  const base = (x: number, z: number) => ground(x, z) - 1
  const sign = Math.sign(area(ring))
  const Y = (h: number) => level + h

  // A flat rectangle on a wall: s0, s1 along the edge from a to b (metres from a), heights above the street.
  const wall = (a: P2, b: P2, s0: number, s1: number) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = (s: number): P2 => [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]
    const out: P2 = [(b[1] - a[1]) * sign, (a[0] - b[0]) * sign]
    return { out, from: t(s0), to: t(s1), L, t }
  }
  /** Glass with pale bars: `across` panes high, the lower `split` of them divided by `mullions`. */
  const glazing = (w: Elevation, s0: number, s1: number, h0: number, h1: number, out: number, across: number, split: number, leaves = 2, bars = 'white') => {
    w.rect('glass', s0, s1, h0, h1, out)
    const step = (h1 - h0) / across, t = .025
    for (const s of [s0 + .03, s1 - .03]) w.rect(bars, s - .03, s + .03, h0, h1, out + .025)
    for (let i = 0; i <= across; i++) { if (mobile && i % 2) continue; const h = Math.min(h1 - .03, Math.max(h0 + .03, h0 + step * i)), b = i === split ? .05 : t; w.rect(bars, s0 + .06, s1 - .06, h - b, h + b, out + .025) }
    const upper = split ? h0 + step * split : h1
    for (let i = 1; i < leaves; i++) { const s = s0 + (s1 - s0) * i / leaves; w.rect(bars, s - .035, s + .035, h0, upper, out + .025) }
  }
  const quad = (m: string, a: P2, b: P2, s0: number, s1: number, h0: number, h1: number, lift = .05) => {
    const w = wall(a, b, s0, s1)
    k.panel(m, w.from, w.to, Y(h0), Y(h1), w.out, lift)
  }

  // Windows of the plain fronts: pale slabs, narrow dark openings in a regular grid.
  const grid = (a: P2, b: P2, rows: number[], width: number, height: number, pitch: number, from = 1.6, to = 0) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor((L - from - to) / pitch)
    const start = from + (L - from - to - n * pitch) / 2 + pitch / 2
    for (let i = 0; i < n; i++) for (const y of rows) {
      const s = start + i * pitch, mid = wall(a, b, s, s).from
      if (ground(...mid) > Y(y) - .2) continue
      quad('frame', a, b, s - width / 2 - .12, s + width / 2 + .12, y - .12, y + height + .12, .04)
      quad('glass', a, b, s - width / 2, s + width / 2, y, y + height, .08)
    }
  }

  // Plain fronts of the prism. The north one and the east one, seen on the square, follow below.
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (i === 3 || i === 4 || i === 5) return
    const w = wall(a, b, 0, 0)
    k.face(i === 0 || i === 9 ? 'slabs' : 'plaster', [w.out[0], 0, w.out[1]], [a[0], base(...a), a[1]], [b[0], base(...b), b[1]], [b[0], roof, b[1]], [a[0], roof, a[1]])
  })
  court.forEach((a, i) => {
    const b = court[(i + 1) % court.length], w = wall(a, b, 0, 0)
    k.face('plaster', [-w.out[0], 0, -w.out[1]], [a[0], base(...a), a[1]], [b[0], base(...b), b[1]], [b[0], roof, b[1]], [a[0], roof, a[1]])
  })
  shaft.forEach((a, i) => {
    const b = shaft[(i + 1) % shaft.length], w = wall(a, b, 0, 0)
    k.face('plaster', [-w.out[0], 0, -w.out[1]], [a[0], base(...a), a[1]], [b[0], base(...b), b[1]], [b[0], roof, b[1]], [a[0], roof, a[1]])
  })

  // North front, from the photographs of 2007, 2009 and 2024: seven bays of portico, four windows on each side of a balcony, a loggia of ten bays.
  const n = elevation(k, ring[4], ring[3], level), SOFFIT = 4.65, SLABS = 4.95, CORNICE = 20.76, TOP = 21.65
  const windows = [0, 1, 2, 3].flatMap(i => [4.76 + 2.045 * i, FRONT - 6.14 - 2.045 * i]), win: P2 = [5.8, 10.17], bay = 1.38
  const loggia = [4.8, 24.56, 12.8, 18.05], balcony = [12.9, 16.4, 5.55, 11.92]
  n.pierced('slabs', 0, FRONT, SLABS, CORNICE, [...windows.map(s => [s, s + bay, ...win]), loggia, balcony])
  // A thin joint where the slabs meet the granite, then the beam of the portico.
  n.rect('lava', 0, FRONT, SOFFIT, SLABS, -.04)
  for (const s of windows) {
    const [h0, h1] = win, e = s + bay
    n.pierced('lava', s, e, h0, h1, [[s + .1, e - .1, h0 + .1, h1 - .1]], .05)
    n.side('lava', s, h0, h1, 0, .05, -1); n.side('lava', e, h0, h1, 0, .05, 1); n.flat('lava', s, e, h1, 0, .05, 1)
    n.reveal('lava', s + .1, e - .1, h0 + .1, h1 - .1, .05, -.28)
    n.rect('lava', s + .1, e - .1, h0 + .1, h0 + 1, -.27)
    glazing(n, s + .1, e - .1, h0 + 1, h1 - .1, -.28, 7, 3)
    n.box('lava', s + .13, e - .13, h0 + .17, h0 + .95, -.05, .07)
    if (!mobile) relief(k, n, 'lava', s + bay / 2, h0 + .57, shield, .07, .04)
  }
  {
    // The balcony: a dark surround up to the arms of the city, a glazed door behind three panels.
    const [s0, s1, h0, h1] = balcony, mid = (s0 + s1) / 2
    n.pierced('lava', s0, s1, h0, h1, [[13.25, 16.05, h0 + .9, 10.05]], .05)
    n.side('lava', s0, h0, h1, 0, .05, -1); n.side('lava', s1, h0, h1, 0, .05, 1); n.flat('lava', s0, s1, h1, 0, .05, 1)
    n.reveal('lava', 13.25, 16.05, h0 + .9, 10.05, .05, -.35)
    glazing(n, 13.25, 16.05, h0 + .95, 10.05, -.35, 7, 3, 3)
    const [b0, b1] = [mid - 2.05, mid + 2.05], out = .85
    n.rect('lava', b0, b1, 5.75, 6.62, out); n.flat('lava', b0, b1, 6.62, out - .12, out, 1); n.rect('lava', b0, b1, 5.75, 6.62, .05)
    k.face('lava', [n.facing[0], -1, n.facing[2]], n.p(b0, 5.75, out), n.p(b1, 5.75, out), n.p(b1 - .3, 5.45, .1), n.p(b0 + .3, 5.45, .1))
    k.face('lava', [0, 1, 0], n.p(b0, 5.95, 0), n.p(b1, 5.95, 0), n.p(b1, 5.95, out - .12), n.p(b0, 5.95, out - .12))
    for (const [s, sgn] of [[b0, -1], [b1, 1]]) {
      n.side('lava', s, 5.75, 6.62, .05, out, sgn); n.flat('lava', Math.min(s, s - sgn * .12), Math.max(s, s - sgn * .12), 6.62, .05, out, 1)
      n.side('lava', s - sgn * .12, 5.95, 6.62, .05, out - .12, -sgn)
      k.face('lava', [n.p(1, 0)[0] * sgn - n.p(0, 0)[0] * sgn, -.4, n.p(1, 0)[2] * sgn - n.p(0, 0)[2] * sgn], n.p(s, 5.75, 0), n.p(s, 5.75, out), n.p(s - sgn * .3, 5.45, .1))
    }
    k.face('lava', [n.p(0, 0, 0)[0] - n.p(0, 0, 1)[0], 0, n.p(0, 0, 0)[2] - n.p(0, 0, 1)[2]], n.p(b0, 5.95, out - .12), n.p(b1, 5.95, out - .12), n.p(b1, 6.62, out - .12), n.p(b0, 6.62, out - .12))
    relief(k, n, 'stone', mid, 11.2, arms, .05, .16)
    if (!mobile) {
      relief(k, n, 'stone', mid, 11.06, [[-.3, .42], [.3, .42], [.27, -.35], [.16, -.52], [0, -.58], [-.16, -.52], [-.27, -.35]], .21, .05)
      for (const x of [-.36, 0, .36]) relief(k, n, 'stone', mid + x, 11.86, [[-.09, -.12], [.09, -.12], [.09, .12], [-.09, .12]], .21, .06)
    }
  }
  {
    // The loggia: piers as deep as the recess, a pale boarded ceiling, windows from pier to pier.
    const [s0, s1, h0, h1] = loggia, back = -1.35, step = 2.0483
    n.side('stone', s0, h0, h1, back, 0, 1); n.side('stone', s1, h0, h1, back, 0, -1)
    n.flat('ceiling', s0, s1, h1, back, 0, -1); n.flat('lava', s0, s1, h0, back, .03, 1); n.rect('lava', s0, s1, h0 - .06, h0, .03)
    n.rect('lava', s0, s1, h0, h1, back)
    for (let i = 0; i < 10; i++) {
      const a = i ? 6.27 + step * (i - 1) + .49 : s0, b = i === 9 ? s1 : 6.27 + step * i
      if (i < 9) { n.rect('lava', b, b + .49, h0, h1, .02); n.side('lava', b, h0, h1, back, .02, -1); n.side('lava', b + .49, h0, h1, back, .02, 1) }
      glazing(n, a + .06, b - .06, h0 + .95, h1 - .25, back + .03, 6, 2)
      n.box('lava', a + .06, b - .06, h0 + .1, h0 + 1.02, -.12, .03)
      if (!mobile) relief(k, n, 'lava', (a + b) / 2, h0 + .58, shield, .03, .04)
    }
  }
  for (let i = 0; i < 8; i++) { const s = 7.51 + 2.047 * i; n.rect('frame', s - .19, s + .19, 19.2, 19.6, .01) }
  {
    // Portico: eight piers, the entrances behind them, a passage open to the street at the corner.
    const deep = -3.4, piers = [[0, .76], [4.04, 4.8], [8.03, 8.8], [12, 12.85], [16.02, 16.9], [20.15, 20.92], [24.05, 24.86], [28.12, FRONT]]
    for (const [a, b] of piers) {
      n.rect('granite', a, b, -.4, SOFFIT, 0); n.rect('granite', a, b, -.4, SOFFIT, -.75)
      n.side('granite', a, -.4, SOFFIT, -.75, 0, -1); n.side('granite', b, -.4, SOFFIT, -.75, 0, 1)
    }
    n.flat('stone', 0, FRONT, SOFFIT, deep, 0, -1)
    n.rect('granite', 0, FRONT, -.4, SOFFIT, deep); n.side('granite', FRONT - .02, -.4, SOFFIT, deep, 0, -1)
    for (let i = 0; i < piers.length - 1; i++) {
      const a = piers[i][1] - .1, b = piers[i + 1][0] + .1, w = (b - a - .5) / 2
      for (const s of [a, a + w + .5]) {
        n.rect('frame', s, s + w, 0, 3.55, deep + .03)
        glazing(n, s + .06, s + w - .06, .12, 3.45, deep + .05, mobile ? 1 : 3, 0, 3, 'metal')
      }
    }
  }
  // Fair-faced frieze and cornice, along the square and down the east side.
  const e = elevation(k, ring[5], ring[4], level)
  for (const [w, s0, s1] of [[n, -.55, FRONT + .55], [e, 0, e.L + .55]] as [Elevation, number, number][]) {
    w.rect('stone', Math.max(0, s0), Math.min(w.L, s1), CORNICE - .05, 21.2, .02); w.flat('stone', Math.max(0, s0), Math.min(w.L, s1), CORNICE - .05, 0, .02, -1)
    k.face('stone', [w.facing[0], -1.5, w.facing[2]], w.p(s0 + .5, 21.12, .03), w.p(s1 - .5, 21.12, .03), w.p(s1, 21.28, .55), w.p(s0, 21.28, .55))
    w.rect('stone', s0, s1, 21.28, TOP, .55); w.flat('stone', s0, s1, TOP, -.35, .55, 1)
    k.face('stone', [-w.facing[0], 0, -w.facing[2]], w.p(s0, H - .1, -.35), w.p(s1, H - .1, -.35), w.p(s1, TOP, -.35), w.p(s0, TOP, -.35))
  }
  for (const s of [-.55, FRONT + .55]) n.side('stone', s, 21.28, TOP, -.35, .55, Math.sign(s))
  n.side('stone', FRONT, CORNICE, 21.28, -.35, .02, 1); e.side('stone', 0, 21.28, TOP, -.35, .55, -1)

  // East front: pink slabs around a smooth panel three storeys high, a granite plinth with a barred window on every column, except the last one at the south
  // corner, which is blind (C3D-102EAAFD foto 5: dark stone plinth 5 m high and large travertine slabs above it, no windows on this side).
  // C3D-102EAAFD foto 2-4: windows two leaves wide between deep dark jambs, a row of small vents at the pavement and a travertine bench along the foot.
  const J = 41.6, rows4 = [6.85, 10.45, 14.15, 17.75], columns = Array.from({ length: 9 }, (_, i) => 37 - 3.92 * i), ww = 1.3, wh = 1.9
  const openings = rows4.flatMap(h => columns.map(s => [s - ww / 2, s + ww / 2, h, h + wh])), corner = [[45.2, 46.3, 13.7, 15.6], [45.2, 46.3, 17.2, 19.15], [45, 46.5, 5.85, 10.2]]
  const high = openings.filter(o => o[2] > 17), low = openings.filter(o => o[2] < 17), deep = mobile ? -.02 : -.3
  e.pierced('slabs', J, e.L, 5, CORNICE, mobile ? [] : corner); e.pierced('slabs', 0, J, 17.5, CORNICE, mobile ? [] : high)
  e.pierced('ashlar', 0, J, 5, 17.5, mobile ? [] : low, .07); e.flat('stone', 0, J, 17.5, 0, .07, 1); e.flat('stone', 0, J, 5, 0, .07, -1); e.side('stone', J, 5, 17.5, 0, .07, 1)
  for (const [s0, s1, h0, h1] of [...openings, ...corner]) {
    const dark = s0 === 45, out = h0 < 17 && s1 < J ? .07 : 0, near = mobile ? out + .03 : out + deep
    if (!mobile) e.reveal('lava', s0, s1, h0, h1, out, near)
    e.rect('glass', s0, s1, h0, h1, near)
    if (!mobile) { e.rect('frame', (s0 + s1) / 2 - .03, (s0 + s1) / 2 + .03, h0, h1, near + .02); e.rect('frame', s0, s1, h0 + wh * .62, h0 + wh * .62 + .05, near + .02) }
    if (dark) { e.pierced('lava', s0 - .12, s1 + .12, h0 - .12, h1 + .12, [[s0, s1, h0, h1]], .05); e.box('lava', s0 + .1, s1 - .1, h0 + .1, h0 + .9, near, .06) } else if (!mobile) e.box('stone', s0 - .06, s1 + .06, h0 - .09, h0, out, out + .1)
  }
  const strip = [40.92, ...columns.slice(2)].map(s => [s - .65, s + .65, 1.5, 4.6]), door = [32.1, 34.3, 0, 3.45], small = [37, 38.6, 2.3, 4.4]
  const vents = [40.92, columns[0], ...columns.slice(2)].map(s => [s - .3, s + .3, .3, .75])
  e.pierced('granite', 0, 44.7, -1, 5, [...strip, ...vents, door, small]); e.rect('granite', 44.7, e.L, SOFFIT, 5)
  for (const [s0, s1, h0, h1] of [...strip, door, small]) { e.reveal('granite', s0, s1, h0, h1, 0, -.35); e.rect(s0 === 32.1 ? 'frame' : 'glass', s0, s1, h0, h1, -.35) }
  for (const [s0, s1, h0, h1] of vents) { e.reveal('lava', s0, s1, h0, h1, 0, -.2); e.rect('lava', s0, s1, h0, h1, -.2) }
  for (const [s0, s1, h0, h1] of strip) for (let i = 1; i < 6; i++) e.rect('frame', s0 + (s1 - s0) * i / 6 - .015, s0 + (s1 - s0) * i / 6 + .015, h0, h1, -.33)
  for (const [s0, s1] of [[0, door[0]], [door[1], 44.7]]) e.box('stone', s0, s1, 0, .42, .05, .55)
  // The two floodlights on the cornice that wash the front (photo 2).
  for (const s of [14, 31]) accendi('flood', e.p(s, TOP - .4, .9), { radius: 15, strength: .8 })

  // South front of the wing: granite plinth, the travertine portal into the court, three rows of windows and the strip under the diamonds.
  // C3D-1E7686B6 foto 7: nine columns visible, portal about 9 m wide. Positions along the front are estimated on the photo (+-2 m).
  {
    const w = elevation(k, ring[6], ring[5], level), LS = w.L, cols = Array.from({ length: 11 }, (_, i) => (LS - 30) / 2 + 3 * i)
    const list = rows4.flatMap(h => cols.map(s => [s - ww / 2, s + ww / 2, h, h + wh])), lowS = list.filter(o => o[2] < 17), highS = list.filter(o => o[2] > 17)
    const [p0, p1] = [LS - 17.6, LS - 8.6], grates = [3.2, 6.2, 9.2, 12.2, 15.2, LS - 5.2, LS - 2].map(s => [s - .65, s + .65, 1.5, 4.6]), court = [p0 + .9, p1 - 1.5, -1, 4.6]
    w.pierced('slabs', 0, LS, 17.5, CORNICE, mobile ? [] : highS); w.pierced('ashlar', 0, LS, 5, 17.5, mobile ? [] : lowS, .07); w.flat('stone', 0, LS, 5, 0, .07, -1)
    w.flat('stone', 0, LS, 17.5, 0, .07, 1); w.side('stone', 0, 5, 17.5, 0, .07, -1); w.side('stone', LS, 5, 17.5, 0, .07, 1)
    for (const [s0, s1, h0, h1] of list) {
      const out = h0 < 17 ? .07 : 0, near = mobile ? out + .03 : out + deep
      if (!mobile) w.reveal('lava', s0, s1, h0, h1, out, near)
      w.rect('glass', s0, s1, h0, h1, near)
      if (!mobile) { w.rect('frame', (s0 + s1) / 2 - .03, (s0 + s1) / 2 + .03, h0, h1, near + .02); w.rect('frame', s0, s1, h0 + wh * .62, h0 + wh * .62 + .05, near + .02); if (h0 < 17) w.box('stone', s0 - .06, s1 + .06, h0 - .09, h0, out, out + .1) }
    }
    w.pierced('granite', 0, LS, -1, 5, [...grates, court])
    for (const [s0, s1, h0, h1] of grates) { w.reveal('granite', s0, s1, h0, h1, 0, -.35); w.rect('glass', s0, s1, h0, h1, -.35); for (let i = 1; i < 6; i++) w.rect('frame', s0 + (s1 - s0) * i / 6 - .015, s0 + (s1 - s0) * i / 6 + .015, h0, h1, -.33) }
    w.rect('lava', court[0], court[1], -1, court[3], -1.6); w.flat('lava', court[0], court[1], court[3], -1.6, 0, -1)
    w.side('lava', court[0], -1, court[3], -1.6, 0, 1); w.side('lava', court[1], -1, court[3], -1.6, 0, -1)
    // Frame of travertine: a wide pier at the east end, a thin one at the west, the architrave, four dark piers between.
    w.box('stone', p1 - 1.5, p1, -1, 5.6, -.1, .5); w.box('stone', p0, p0 + .9, -1, 5.6, -.1, .5); w.box('stone', p0, p1, 4.6, 5.6, -.1, .5)
    for (let i = 0; i < 4; i++) { const s = p0 + .9 + (p1 - 1.5 - p0 - .9) * (i + .5) / 4; w.box('lava', s - .3, s + .3, -1, 4.6, -1.2, -.6) }
    for (const s of [LS / 3, 2 * LS / 3, LS - 3.8]) accendi('flood', w.p(s, TOP - .4, .9), { radius: 14, strength: .7 })
    for (const [s0, s1] of [[0, LS]]) {
      w.rect('stone', s0, s1, CORNICE - .05, 21.2, .02); w.flat('stone', s0, s1, CORNICE - .05, 0, .02, -1)
      k.face('stone', [w.facing[0], -1.5, w.facing[2]], w.p(s0 + .5, 21.12, .03), w.p(s1 - .5, 21.12, .03), w.p(s1, 21.28, .55), w.p(s0, 21.28, .55))
      w.rect('stone', s0, s1, 21.28, TOP, .55); w.flat('stone', s0, s1, TOP, -.35, .55, 1)
      k.face('stone', [-w.facing[0], 0, -w.facing[2]], w.p(s0, H - .1, -.35), w.p(s1, H - .1, -.35), w.p(s1, TOP, -.35), w.p(s0, TOP, -.35))
    }
  }

  // Salmon-plaster building against the south-west corner (C3D-1E7686B6 foto 7, 11 and 12): five floors, three levels of iron balconies on the lane side,
  // an arcade with shop windows at street level. Its width is about 12 m (estimated on the photos, +-2 m).
  {
    const w = elevation(k, ring[8], ring[7], level), s0 = w.L - 12, cols = [1.5, 4.5, 7.5, 10.5].map(c => s0 + c), floors = [5.4, 9.4, 13.4, 17.4]
    const list = floors.flatMap(h => cols.map(c => [c - .65, c + .65, h, h + 1.7])), shops = cols.map(c => [c - 1.15, c + 1.15, .25, 3.7])
    w.pierced('salmon', s0, w.L, 0, H, [...list, ...shops], .04)
    for (const [a, b, h0, h1] of list) {
      w.rect('glass', a, b, h0, h1, .06); w.rect('frame', (a + b) / 2 - .03, (a + b) / 2 + .03, h0, h1, .07)
      w.box('stone', a - .08, b + .08, h0 - .1, h0, .04, .12)
      if (h0 > 6 && h0 < 17.5 && !mobile) {
        w.box('stone', a - .35, b + .35, h0 - .12, h0 - .02, .04, .95); w.box('frame', a - .35, b + .35, h0 - .02, h0 + .95, .9, .94)
        for (const side of [a - .35, b + .35 - .04]) w.box('frame', side, side + .04, h0 - .02, h0 + .95, .04, .94)
      }
    }
    for (const [a, b, h0, h1] of shops) { w.rect('glass', a, b, h0, h1, .06); w.box('stone', a - .3, a - .1, 0, 4.1, .04, .16) }
    w.box('stone', s0, w.L, 4.1, 4.5, .04, .2); w.box('stone', s0, w.L, H - .5, H, .04, .45)
  }

  // plain fronts: ground floor and four storeys of windows
  const rows = [1.2, 5.2, 8.6, 12.1, 15.6]
  const plain: [number, number, number, number][] = [[6, 7, 1.5, 0], [7, 8, 12.6, 1.5], [8, 9, 3, 3], [9, 0, 1.6, 1.6], [0, 1, 1.6, 1.6], [1, 2, 0, 0]]
  for (const [i, j, from, to] of plain) {
    const a = ring[i], b = ring[j]
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 5) continue
    grid(a, b, rows, .95, 2.4, 2.9, from, to)
  }
  grid(court[0], court[1], [1.2, 6, 9, 12.5, 16], .95, 2.2, 3.4, 1.5, 1.5)

  const ledge = (a: P2, b: P2) => { const w = area(ring) > 0 ? elevation(k, b, a, level) : elevation(k, a, b, level); w.box('stone', -.3, w.L + .3, H - .9, H + .1, 0, .3) }
  // cornice and parapet around the roofs
  for (const [r, hole] of [[ring, false], [court, true]] as [P2[], boolean][]) {
    if (hole) continue
    // The two fronts on the square have the moulded cornice of their own.
    r.forEach((a, i) => { if (i !== 3 && i !== 4 && i !== 5) ledge(a, r[(i + 1) % r.length]) })
  }
  k.cap('roofgrey', ring, roof, [court, shaft, ...lows.map(l => l.ring)])
  for (const low of lows) {
    k.cap('roofgrey', low.ring, low.roof)
    k.walls('plaster', low.ring, low.roof, roof, true)
  }
  // the wing's red tiled roof inside its terrace, stair heads, plant rooms, a white box on the main roof
  const tiled = frame(...f.p2(19, -17), AZ)
  k.roof('tiles', 'plaster', tiled, [1.5, 13, -7.5, 7.5], roof + .1, roof + 2.6, { hip0: 5, hip1: 5, over: .2 })
  const box = (u0: number, u1: number, v0: number, v1: number, h: number, m: string) => {
    const r = [f.p2(u0, v0), f.p2(u0, v1), f.p2(u1, v1), f.p2(u1, v0)]
    k.walls(m, r, roof, roof + h); k.cap(m, r, roof + h)
  }
  box(-20, -8, -3, 9, 3.4, 'white')
  box(-30, -26, 22, 27, 2.6, 'white')
  box(-5, -1, 13, 17, 2.4, 'plaster')
  if (!mobile) {
    // Two rows of flag poles with three taller ones between them.
    const pole = (s: number, h: number) => { const [x, , z] = n.p(s, 0, .1), r = .035; k.walls('metal', [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], level + TOP, level + h) }
    for (let i = 0; i < 11; i++) pole(1.04 + .765 * i, 24.8)
    for (let i = 0; i < 10; i++) pole(19.82 + .775 * i, 24.8)
    for (const s of [10.48, 14.3, 18.1]) pole(s, 26.8)
    for (let i = 0; i < 6; i++) box(-26 + i * 3.2, -24.4 + i * 3.2, 4, 7, .9, 'metal')
  }
  // collisions
  obstacles.push({ ring, holes: [court, shaft, ...lows.map(l => l.ring)], top: level + TOP })
  for (const low of lows) obstacles.push({ ring: low.ring, top: low.roof + 1 })
  for (const [u0, u1, v0b, v1b, h] of [[-20, -8, -3, 9, 3.4]] as number[][])
    obstacles.push({ ring: [f.p2(u0, v0b), f.p2(u0, v1b), f.p2(u1, v1b), f.p2(u1, v0b)], top: roof + h })
  const object = k.build({
    plaster: paint(0xd6cdb9), ashlar: paint(0xd9c1b4, 'smooth'), salmon: paint(0xdb9c7c), stone: paint(0xd2cec6, 'smooth'), lava: paint(0x58575c, 'smooth'), granite: paint(0x5c5a5a, 'smooth'), glass: paint(0x4a5a68, 'smooth'),
    frame: paint(0x33353a, 'smooth'), white: paint(0xd9d3c4, 'smooth'), metal: paint(0x6d7278, 'smooth'), roofgrey: paint(0x9a9892, 'smooth'), ceiling: paint(0x9b8874, 'smooth'),
    tiles: paint(0xcfa68a, 'roof'),
    slabs: Object.assign(paint(0xf3e4dc, 'smooth'), { map: diamonds() }),
  })
  lay(object, level + SLABS)
  return { object, obstacles }
}

export default { name: 'palazzo-dei-bruzi', replace: ['47a3687fe92647d1-1'], build } satisfies Place
