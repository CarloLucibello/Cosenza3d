import * as THREE from 'three'
import type { Obstacle, Point } from '../geo.ts'
import { accendi } from '../lampade.ts'
import type { Place } from '../places.ts'
import { Kit, nearby, paint, type P2, type P3 } from './kit.ts'
import { poster } from './ovest/insegne.ts'

// The vaulted stair of via Agostino Casini: it leaves Corso Telesio under the house that stands on the common wall of two footprints,
// and climbs to the west (C3D-2F5667D9, foto 5, 6). Mouth and length are read on the ortophoto, width and heights on foto 6 (stimati).
const A: P2 = [69.43, -57.67], B: P2 = [63.04, -69.31], C: P2 = [60.85, -53.86]
const WIDTH = 2.3, PILLAR = .3, LENGTH = 7.2, SPRING = 2.25, RISE = 1.15, EAVE = 258.6, STEP = .17
const length = Math.hypot(C[0] - A[0], C[1] - A[1])
const u: P2 = [(C[0] - A[0]) / length, (C[1] - A[1]) / length]
// To the north of the common wall, into the triangle.
const n: P2 = [-u[1], u[0]]
// The front of the house meets the axis of the stair a little out of square: the mouth follows it.
const lean = ((B[0] - A[0]) * u[0] + (B[1] - A[1]) * u[1]) / ((B[0] - A[0]) * n[0] + (B[1] - A[1]) * n[1])
const at = (t: number, v: number): P2 => [A[0] + (t + lean * v) * u[0] + v * n[0], A[1] + (t + lean * v) * u[1] + v * n[1]]
const cut = (v: number): P2 => {
  const s = v / ((B[0] - A[0]) * n[0] + (B[1] - A[1]) * n[1])
  return [A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s]
}
// The stair runs in a notch of the footprint: a pillar of 30 cm stays on the common wall and a wall of the same thickness closes the end.
// The ring keeps the first corner of the original, where the measured roof planes start.
const south = PILLAR, far = PILLAR + WIDTH
const notch: P2[] = [cut(south), at(LENGTH, south), at(LENGTH, far), cut(far)]

export default {
  name: 'passaggio-casini',
  replace: [],
  reshape: { '3e96b5383cef4371-1:6': [A, ...notch, B, C] as Point[] },
  build: (ground, _, mobile) => {
    const k = new Kit(), obstacles: Obstacle[] = []
    const centre = south + WIDTH / 2, low = ground(...at(0, centre)), high = ground(...at(LENGTH, centre))
    const count = Math.max(1, Math.round((high - low) / STEP)), rise = (high - low) / count
    const floor = (t: number) => low + (high - low) * Math.min(1, Math.max(0, t / LENGTH))
    const treadLength = LENGTH / count

    // Steps: blocks above the terrain under them, each a walkable tread.
    for (let i = 0; i < count; i++) {
      const t0 = i * treadLength, t1 = (i + 1) * treadLength, top = low + (i + 1) * rise + .02
      const ring = [at(t0, south), at(t1, south), at(t1, far), at(t0, far)]
      k.prism('gradino', ring, top - .4, top)
      obstacles.push({ ring, top, tread: true })
    }

    // Walls of ashlar up to the springing of the vault, then the barrel vault itself.
    const segments = 10, arc = 8
    const wallPoint = (t: number, v: number, y: number): P3 => { const [x, z] = at(t, v); return [x, y, z] }
    for (let i = 0; i < segments; i++) {
      const t0 = LENGTH * i / segments, t1 = LENGTH * (i + 1) / segments
      k.face('pietra', [n[0], 0, n[1]], wallPoint(t0, south + .02, floor(t0) - .3), wallPoint(t1, south + .02, floor(t1) - .3), wallPoint(t1, south + .02, floor(t1) + SPRING), wallPoint(t0, south + .02, floor(t0) + SPRING))
      k.face('pietra', [-n[0], 0, -n[1]], wallPoint(t0, far - .02, floor(t0) - .3), wallPoint(t1, far - .02, floor(t1) - .3), wallPoint(t1, far - .02, floor(t1) + SPRING), wallPoint(t0, far - .02, floor(t0) + SPRING))
      const base = (t: number, a: number): P3 => wallPoint(t, south + .02 + (WIDTH - .04) * (1 - Math.cos(a)) / 2, floor(t) + SPRING + RISE * Math.sin(a))
      for (let j = 0; j < arc; j++) {
        const a0 = Math.PI * j / arc, a1 = Math.PI * (j + 1) / arc, m = Math.PI * (j + .5) / arc
        const inward: P3 = [n[0] * Math.cos(m), -Math.sin(m), n[1] * Math.cos(m)]
        k.face('volta', inward, base(t0, a0), base(t1, a0), base(t1, a1), base(t0, a1))
      }
    }
    // The west end: the wall of the next house, with the grating of a cellar window.
    {
      const p = at(LENGTH - .02, south + .02), q = at(LENGTH - .02, far - .02), o = [-u[0], 0, -u[1]] as P3, y = floor(LENGTH)
      k.face('pietra', o, [p[0], y - .3, p[1]], [q[0], y - .3, q[1]], [q[0], y + SPRING + RISE, q[1]], [p[0], y + SPRING + RISE, p[1]])
      const mid: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      k.panel('ferro', [mid[0] - n[0] * .4 - u[0] * .03, mid[1] - n[1] * .4 - u[1] * .03], [mid[0] + n[0] * .4 - u[0] * .03, mid[1] + n[1] * .4 - u[1] * .03], y + 1.7, y + 2.5, [-u[0], -u[1]], .04)
      accendi('hung', [mid[0] - u[0] * .6, y + 3.05, mid[1] - u[1] * .6], { radius: 7, strength: 1 })
    }

    // Front of the mouth: the arch in a frame of ashlar and the plaster of the house above it.
    const wallOut: P2 = [-u[0], -u[1]]
    const front = (t: number, v: number, y: number): P3 => { const [x, z] = at(0, v); return [x - u[0] * t, y, z - u[1] * t] }
    const g0 = low + .05
    const arch = (r: number, lift: number): P3[] => Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI * i / 12, v = centre - (WIDTH / 2 + r) * Math.cos(a), y = g0 + SPRING + (RISE + r) * Math.sin(a)
      return front(lift, v, y)
    })
    const inside = arch(0, 0), outside = arch(.38, .05)
    for (let i = 0; i < 12; i++) k.face('cornice', [wallOut[0], 0, wallOut[1]], inside[i], inside[i + 1], outside[i + 1], outside[i])
    for (const v of [south - .38, far]) k.face('cornice', [wallOut[0], 0, wallOut[1]], front(.05, v, g0 - .3), front(.05, v + .38, g0 - .3), front(.05, v + .38, g0 + SPRING), front(.05, v, g0 + SPRING))
    const crown = g0 + SPRING + RISE + .38
    k.face('intonaco', [wallOut[0], 0, wallOut[1]], front(0, south, crown), front(0, far, crown), front(0, far, EAVE), front(0, south, EAVE))
    // The spandrels between the arch and the straight top of the opening.
    for (let i = 0; i < 12; i++) {
      const p = outside[i], q = outside[i + 1]
      k.face('intonaco', [wallOut[0], 0, wallOut[1]], p, q, [q[0], crown, q[2]], [p[0], crown, p[2]])
    }
    // Windows in the axis, as on the neighbours.
    for (const [y0, y1, w] of [[5.4, 7.6, .95], [9.3, 11.5, .95], [13, 14.8, .95]] as [number, number, number][]) {
      k.face('infisso', [wallOut[0], 0, wallOut[1]], front(.06, centre - w / 2 - .08, g0 + y0 - .08), front(.06, centre + w / 2 + .08, g0 + y0 - .08), front(.06, centre + w / 2 + .08, g0 + y1 + .08), front(.06, centre - w / 2 - .08, g0 + y1 + .08))
      k.face('vetro', [wallOut[0], 0, wallOut[1]], front(.1, centre - w / 2, g0 + y0), front(.1, centre + w / 2, g0 + y0), front(.1, centre + w / 2, g0 + y1), front(.1, centre - w / 2, g0 + y1))
    }
    // The corner of the next house is a pilaster of ashlar with a niche high up and the street name under it (foto 5).
    const signs = new THREE.Group()
    {
      const Q: P2 = [70.16, -56.35], dir: P2 = [.314, .949], R: P2 = [Q[0] + dir[0] * .9, Q[1] + dir[1] * .9]
      const foot = Math.min(ground(...A), ground(...Q), ground(...R)) - .3, chamfer: P2 = [.85, -.52], face: P2 = [.952, -.306]
      k.panel('conci', A, Q, foot, foot + 8.6, chamfer, .05)
      k.panel('conci', Q, R, foot, foot + 8.6, face, .05)
      const along = (s: number): P2 => [A[0] + (Q[0] - A[0]) * s, A[1] + (Q[1] - A[1]) * s], top = foot + 8.6
      k.panel('nicchia', along(.22), along(.78), top - 2.15, top - .35, chamfer, .07, .32)
      k.panel('conci', along(.15), along(.85), top - 2.35, top - 2.15, chamfer, .1)
      const p = along(.5)
      poster(signs, [p[0] + chamfer[0] * .08, p[1] + chamfer[1] * .08], chamfer, foot + 3.9, 1.05, .5, 'targa-casini', '#4b453d', (g, w, h) => {
        g.strokeStyle = '#8f877a'; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6)
        g.fillStyle = '#d2cab8'; g.textAlign = 'center'; g.textBaseline = 'middle'
        g.font = `bold ${Math.round(h * .3)}px sans-serif`; g.fillText('VIA', w / 2, h * .3)
        g.font = `bold ${Math.round(h * .24)}px sans-serif`; g.fillText('AGOSTINO CASINI', w / 2, h * .66, w * .9)
      }, 192)
    }
    // Flat cover, at the level of the eaves of the two houses.
    k.cap('tetto', notch, EAVE)
    const group = k.build({
      pietra: paint(0x877d69, 'stone'), volta: paint(0x6c6354, 'stone'), gradino: paint(0x57514a, 'stone'), cornice: paint(0xa89f8c, 'stone'),
      intonaco: paint(0xb3a386, 'plaster'), tetto: paint(0x8c7967, 'roof'), infisso: paint(0x4a382c, 'smooth'), vetro: paint(0x2b3438, 'smooth'),
      ferro: paint(0x2b2a28, 'smooth'), conci: paint(0x9a9078, 'stone'), nicchia: paint(0x3a342c, 'smooth'),
    })
    nearby(group, mobile ? 150 : 400)
    group.add(signs)
    nearby(signs, mobile ? 120 : 260)
    // The house over the stair: walkable underneath, solid for flight.
    obstacles.push({ ring: notch, top: EAVE, overhead: true })
    return { object: group, obstacles }
  },
} satisfies Place
