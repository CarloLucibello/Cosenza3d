import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { addPlants, kinds, plant } from '../../vegetation.ts'
import { frame, Kit, paint, type Frame, type P2, type P3 } from '../kit.ts'
import { poster } from './insegne.ts'

// IIS Valentini-Majorana, Castrolibero: two four-storey wings in a V with a vaulted green hall between them.
// Frames have u along the facade and v positive towards the forecourt (about south). Levels are absolute: roofs and terraces from the LiDAR,
// bands and windows of the western front from the photograph of 2025, whose pose rests on that roof. The other fronts repeat them.
/** Red bands between the windows, foot and head. */
const RED = [[258.9, 260.6], [261.9, 263.5], [265.05, 266.55]]
const L = RED.map(([y]) => y), BOX = 268.08, TOP = 270.4, EAVE = 270.15, RIDGE = 271.1, TERRACE = 266.65, ANNEX = 260
const RIDGE_HALL = 267.1, HALF = 19

function build(ground: Ground, mobile: boolean) {
  const kit = new Kit(), obstacles: Obstacle[] = [], signs = new THREE.Group()
  const west = frame(-2468.03, -2678.95, 72.2), east = frame(-2393.48, -2710.47, 51.3), hall = frame(-2404, -2695, 155)

  const base = (x: number, z: number) => ground(x, z) - 1
  const box = (m: string, f: Frame, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, cap = m) => {
    const r = f.rect(u0, u1, v0, v1)
    kit.walls(m, r, y0, y1); kit.cap(cap, r, y1); kit.cap(m, r, y0, [], true)
  }
  const post = (m: string, f: Frame, u0: number, u1: number, v0: number, v1: number, y1: number) => {
    const r = f.rect(u0, u1, v0, v1)
    kit.walls(m, r, base, y1); kit.cap(m, r, y1)
  }
  const solid = (ring: P2[], top: number, overhead = false) => obstacles.push({ ring, top, overhead })
  const normal = (a: P2, b: P2, inside: P2): P2 => {
    const n: P2 = [b[1] - a[1], a[0] - b[0]]
    return n[0] * (a[0] - inside[0]) + n[1] * (a[1] - inside[1]) < 0 ? [-n[0], -n[1]] : n
  }

  /** Ribbon windows over red spandrels on the wall from a to b, up to `top`. */
  const ribbons = (a: P2, b: P2, out: P2, top: number, ground0 = true, bands = RED) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length < 1.5) return
    const p = (t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    const panes = Math.max(1, Math.round(length / 1.07))
    const window = (y0: number, y1: number) => {
      kit.panel('glass', a, b, y0, y1, out, .03)
      if (mobile) return
      for (let i = 0; i <= panes; i++) {
        const t = i / panes, w = .03 / length
        kit.panel('frame', p(Math.max(0, t - w)), p(Math.min(1, t + w)), y0, y1, out, .06)
        // Drawn curtains, scattered.
        if (i < panes && Math.sin((a[0] + i * 7.3 + y0 * 3.1) * 12.9898) > .35) kit.panel('veil', p(t + w), p(t + 1 / panes - w), y0 + .05, y1 - .05, out, .04)
      }
      kit.panel('frame', a, b, y0, y0 + .06, out, .07)
    }
    const sill = Math.max(ground(...a), ground(...b), ground(...p(.5))) + .35
    if (ground0 && L[0] - sill > 1.2) window(sill, L[0] - .1)
    bands.forEach(([y, y1], i) => {
      if (y + .5 < sill || y >= top) return
      kit.panel('red', a, b, y, Math.min(top, y1), out, .12)
      const head = Math.min(top - .2, bands[i + 1]?.[0] ?? BOX)
      if (head - y > 2.3) window(Math.max(y1, sill), head)
    })
  }

  /** The front of a wing: bays between concrete fins, each closed at the top by a grey box. */
  const front = (f: Frame, edges: number[], v: number) => {
    edges.slice(1).forEach((u1, i) => {
      const u0 = edges[i]
      ribbons(f.p2(u0 + .35, v), f.p2(u1 - .35, v), normal(f.p2(u0, v), f.p2(u1, v), f.p2(u0, v - 5)), BOX)
      box('panel', f, u0 + .5, u1 - .5, v - .2, v + .8, BOX, TOP)
      solid(f.rect(u0 + .5, u1 - .5, v - .2, v + .8), TOP, true)
    })
    for (const u of edges) post('concrete', f, u - .25, u + .25, v - .1, v + .8, TOP - .6)
  }

  /** A bay of the western front between u0 and u1: flat red bands and windows under a projecting box, an open ground floor. */
  const V = -.5, DEEP = -3
  const bay = (u0: number, u1: number, bands: number[][], head: number) => {
    const a = west.p2(u0, V), b = west.p2(u1, V), out = normal(a, b, west.p2(u0, V - 5))
    ribbons(a, b, out, EAVE, false, bands)
    const back: [P2, P2] = [west.p2(u0, DEEP), west.p2(u1, DEEP)], foot = LANDING - .4
    kit.panel('dark', ...back, foot, head, out, .02)
    if (!mobile) {
      for (let u = u0 + .6; u < u1; u += 1.18) kit.panel('frame', west.p2(u, DEEP), west.p2(u + .07, DEEP), foot, head, out, .06)
      kit.panel('frame', ...back, LANDING + 2.1, LANDING + 2.18, out, .07)
    }
    kit.cap('concrete', west.rect(u0, u1, DEEP, V + .12), head, [], true)
    solid(west.rect(u0, u1, DEEP, V), RIDGE, true)
  }

  /** Concrete frames across a terrace: each beam runs from its pillar on the front back to the wing. */
  const pergola = (f: Frame, edges: number[], v0: number, v1: number) => {
    const y = 268.5
    for (const u of edges) {
      post('concrete', f, u - .4, u + .4, v1 - .4, v1 + .4, y)
      box('concrete', f, u - .4, u + .4, v0, v1 - .4, y - .75, y)
      solid(f.rect(u - .4, u + .4, v0, v1 + .4), y, true)
    }
  }

  /** A block with plain walls, ribbons on the listed sides and an optional flat top. */
  const block = (f: Frame, local: P2[], top: number, sides: number[], cap?: string) => {
    const ring = local.map(([u, v]) => f.p2(u, v))
    const c: P2 = [ring.reduce((s, p) => s + p[0] / ring.length, 0), ring.reduce((s, p) => s + p[1] / ring.length, 0)]
    kit.walls('concrete', ring, base, top)
    for (const i of sides) ribbons(ring[i], ring[(i + 1) % ring.length], normal(ring[i], ring[(i + 1) % ring.length], c), top)
    if (cap) kit.cap(cap, ring, top)
    return ring
  }
  const parapet = (ring: P2[], y: number) => {
    kit.walls('white', ring, y - .1, y + .9); kit.walls('white', ring, y, y + .9, true)
  }
  const fins = (f: Frame, edges: number[], v: number, out: number, top: number) => {
    for (const u of edges) post('concrete', f, u - .3, u + .3, Math.min(v, v + out), Math.max(v, v + out), top)
  }

  // Metal roof with standing seams; `hip0`, `hip1` as in Kit.roof.
  const metal = (f: Frame, u0: number, u1: number, v0: number, v1: number, hip0: number, hip1: number) => {
    kit.roof('roof', 'concrete', f, [u0, u1, v0, v1], EAVE, RIDGE, { hip0, hip1, over: .3 })
    if (mobile) return
    const mid = (v0 + v1) / 2
    for (let u = u0 + Math.max(hip0, 2); u <= u1 - Math.max(hip1, 1); u += 3.6) for (const v of [v0, v1]) {
      const a = f.p3(u - .06, EAVE + .07, v), b = f.p3(u + .06, EAVE + .07, v)
      kit.face('white', [0, 1, 0], a, b, f.p3(u + .06, RIDGE + .07, mid), f.p3(u - .06, RIDGE + .07, mid))
    }
  }

  // Stair lantern on the ridge.
  const lantern = (f: Frame, u: number, v: number) => {
    box('concrete', f, u - 2.6, u + 2.6, v - 2, v + 2, EAVE - .5, 272.2)
    box('glass', f, u - 2.3, u + 2.3, v - 1.75, v + 1.75, 272.2, 273)
    box('white', f, u - 2.7, u + 2.7, v - 2.1, v + 2.1, 273, 273.3)
    solid(f.rect(u - 2.7, u + 2.7, v - 2.1, v + 2.1), 273.3)
  }

  // Glazed stair tower: a cylinder with a concrete ring at each floor.
  const tower = (f: Frame, u: number, v: number, r: number, top: number) => {
    const [x, z] = f.p2(u, v), y0 = ground(x, z) - 1
    const drum = (m: string, radius: number, from: number, to: number) =>
      kit.add(m, new THREE.CylinderGeometry(radius, radius, to - from, mobile ? 10 : 18), new THREE.Matrix4().makeTranslation(x, (from + to) / 2, z))
    drum('glass', r, y0, top - 1.3)
    for (const y of [...L, BOX]) if (y < top - 1.4) drum('concrete', r + .1, y - .2, y + .2)
    drum('concrete', r + .1, top - 1.3, top)
    const ring = Array.from({ length: 10 }, (_, i): P2 => [x + Math.cos(i * Math.PI / 5) * (r + .1), z + Math.sin(i * Math.PI / 5) * (r + .1)])
    if (!mobile) for (const [px, pz] of ring) kit.add('white', new THREE.BoxGeometry(.08, top - 1.3 - y0, .08),
      new THREE.Matrix4().makeTranslation(x + (px - x) * r / (r + .1), (y0 + top - 1.3) / 2, z + (pz - z) * r / (r + .1)))
    solid(ring, top)
  }

  // Western wing: three open bays on the lower west end, then three boxed bays on each side of the stair tower.
  const LANDING = 256.62
  const rear: P2[] = [[-30, -9], [-30, -19.8], [-4, -20.5], [-4, -22.6], [50, -23.6], [50, -12.5], [41.9, -12.5]]
  const ring = (local: P2[]) => local.map(([u, v]) => west.p2(u, v))
  const upper = ring([...rear, [41.9, V], [-7, V], [-7, -9]]), lower = ring([...rear, [41.9, DEEP], [1.05, DEEP], [1.05, V], [-7, V], [-7, -9]])
  const middle = ring([...rear, [41.9, V], [27.35, V], [27.35, DEEP], [20.7, DEEP], [20.7, V], [15.3, V], [15.3, DEEP], [8.6, DEEP], [8.6, V], [-7, V], [-7, -9]])
  kit.walls('concrete', lower, base, L[0]); kit.walls('concrete', middle, L[0], L[1]); kit.walls('concrete', upper, L[1], EAVE)
  solid(lower, RIDGE)
  for (let u = -4; u < 49; u += 7.43) {
    const u1 = Math.min(50, u + 7.43)
    ribbons(west.p2(u + .3, -23.6), west.p2(u1 - .3, -23.6), normal(west.p2(u, -23.6), west.p2(u1, -23.6), west.p2(u, -10)), EAVE)
    fins(west, [u1], -23.5, -.5, EAVE)
  }
  ribbons(west.p2(-29.7, -20.2), west.p2(-4.5, -20.8), normal(west.p2(-30, -20), west.p2(-4, -20.6), west.p2(-17, -10)), EAVE)
  ribbons(west.p2(50, -23.3), west.p2(50, -12.8), normal(west.p2(50, -23), west.p2(50, -12), west.p2(30, -15)), EAVE)
  ribbons(west.p2(-30, -19.5), west.p2(-30, -9), normal(west.p2(-30, -19), west.p2(-30, -9), west.p2(-10, -15)), EAVE)
  ribbons(west.p2(-29.5, -9), west.p2(-7.5, -9), normal(west.p2(-30, -9), west.p2(-7, -9), west.p2(-17, -15)), EAVE, false)
  // The end wall towards the hall is glass from top to bottom.
  kit.panel('glass', west.p2(41.9, -12.2), west.p2(41.9, -.9), LANDING, EAVE - .4, normal(west.p2(41.9, -12), west.p2(41.9, 0), west.p2(30, -6)), .05)
  metal(west, -30, -6.7, -20.3, -9, 4, 0)
  metal(west, -7, 41.9, -23.4, -.5, 0, 0)
  metal(west, 41.6, 50, -23.4, -12.5, 0, 4)
  lantern(west, 14, -11.5)

  // Terrace: its front carries the same bands, with a light coping.
  solid(block(west, [[-30, -9], [-7, -9], [-7, V], [-30, V]], TERRACE, [3], 'paving'), TERRACE)
  for (const [u0, u1] of [[-27.4, -20.7], [-19.9, -13.4], [-12.6, -6.6]]) ribbons(west.p2(u0, V), west.p2(u1, V), normal(west.p2(u0, V), west.p2(u1, V), west.p2(-17, -5)), TERRACE - .05)
  box('white', west, -29.8, -7, V - .2, V + .16, TERRACE - .1, TERRACE + .08)
  pergola(west, [-27.8, -20.3, -13], -9, -.1)

  // The six bays. The third and the fourth open two storeys high.
  for (const [u0, u1, high] of [[1.05, 8.6, 0], [9.05, 15.3, 1], [21.1, 27.35, 1], [27.77, 34.55, 0], [35, 41.4, 0]]) bay(u0, u1, RED.slice(high), L[high])
  ribbons(west.p2(-5.9, V), west.p2(.55, V), normal(west.p2(-6, V), west.p2(0, V), west.p2(-3, -5)), EAVE)
  for (const [u0, u1] of [[-7, -.68], [1.05, 7.38], [8.54, 14.75], [20.58, 26.8], [27.8, 34.04], [35.05, 41.25]]) {
    box('panel', west, u0, u1, V - .15, .3, BOX, TOP)
    solid(west.rect(u0, u1, V - .15, .3), TOP, true)
  }
  for (const [u0, u1, top] of [[-6.6, -5.9, BOX], [.5, 1.02, 269.8], [8.6, 9.05, BOX], [20.7, 21.1, BOX], [27.35, 27.77, 269.8], [34.55, 35, 269.8], [41.4, 41.9, 269.8]]) {
    post('concrete', west, u0, u1, V - .2, .3, top)
    kit.walls('concrete', west.rect(u0, u1, DEEP, V), base, L[1])
    solid(west.rect(u0, u1, DEEP, .3), top)
  }

  // Tiled stair wall with the Province banner, and the glazed tower hanging beside it from the first floor.
  post('tile', west, 15.3, 20.75, DEEP, -.05, 270.05)
  solid(west.rect(15.3, 20.75, DEEP, -.05), 270.05)
  {
    const [x, z] = west.p2(19.6, .05), n = mobile ? 10 : 18
    const drum = (m: string, r: number, y0: number, y1: number) => kit.add(m, new THREE.CylinderGeometry(r, r, y1 - y0, n), new THREE.Matrix4().makeTranslation(x, (y0 + y1) / 2, z))
    drum('veil', 1.05, 259.3, 268.3)
    for (const [y0, y1] of [[268.17, 269.72], [265.17, 265.52], [262.14, 262.53], [259.1, 259.53]]) drum('concrete', 1.12, y0, y1)
    if (!mobile) for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6
      kit.add('frame', new THREE.BoxGeometry(.06, 9, .06), new THREE.Matrix4().makeTranslation(x + Math.cos(a) * 1.06, 263.8, z + Math.sin(a) * 1.06))
    }
    solid(Array.from({ length: 10 }, (_, i): P2 => [x + Math.cos(i * Math.PI / 5) * 1.12, z + Math.sin(i * Math.PI / 5) * 1.12]), 269.72, true)
  }
  banner(signs, west.p2(16.52, .02), normal(west.p2(16, 0), west.p2(18, 0), west.p2(17, -5)), 264.3, 1.05, 8)

  // Landing, flight of steps and the doors of the second bay.
  {
    const south = normal(west.p2(0, 0), west.p2(20, 0), west.p2(10, -5))
    const slab = (u0: number, u1: number, v0: number, v1: number, y: number, m = 'step') => {
      const r = west.rect(u0, u1, v0, v1)
      kit.walls(m, r, base, y); kit.cap(m, r, y)
      obstacles.push({ ring: r, top: y, tread: true })
    }
    slab(1.02, 16.6, DEEP, 2.9, LANDING)
    for (let k = 1; k <= 6; k++) slab(2.6 + k * .3, 16.6, 2.9 + (k - 1) * .42, 2.9 + k * .42, LANDING - k * .16)
    for (const d of [0, 1.02]) {
      kit.panel('frame', west.p2(5.6 + d, DEEP), west.p2(6.6 + d, DEEP), LANDING, LANDING + 2.2, south, .08)
      kit.panel('glass', west.p2(5.68 + d, DEEP), west.p2(6.52 + d, DEEP), LANDING + .08, LANDING + 2.12, south, .1)
    }
    // White bed with the olive tree.
    const bed = west.rect(16.6, 21.6, 1, 5.2)
    kit.walls('white', bed, base, LANDING); kit.cap('soil', bed, LANDING - .05); solid(bed, LANDING)
    // Two round concrete bowls with cycads.
    for (const [u, v] of [[1.8, 9.2], [18.4, 7]]) {
      const [x, z] = west.p2(u, v), y = ground(x, z), at = new THREE.Matrix4().makeTranslation(x, y + .4, z)
      kit.add('white', new THREE.CylinderGeometry(1.2, .85, .8, mobile ? 8 : 14), at)
      kit.add('dark', new THREE.CylinderGeometry(1.32, 1.32, .09, mobile ? 8 : 14), new THREE.Matrix4().makeTranslation(x, y + .5, z))
      solid(Array.from({ length: 8 }, (_, i): P2 => [x + Math.cos(i * Math.PI / 4) * 1.25, z + Math.sin(i * Math.PI / 4) * 1.25]), y + .8)
      rosette(kit, [x, y + .8, z], .13, 1.25, mobile ? 12 : 20)
    }
  }

  // Rounded western end.
  const bow = block(west, [[-30, -18.5], [-33.5, -16.8], [-36, -13], [-36.8, -8.5], [-35.5, -4.6], [-32.5, -2.4], [-30, -2]], 265.2, [0, 1, 2, 3, 4, 5], 'paving')
  parapet(bow, 265.2); solid(bow, 266.1)
  // Second stair tower towards the hall.
  solid(block(west, [[44.5, -9], [50.8, -9], [50.8, -1.2], [44.5, -1.2]], TERRACE, [], 'paving'), TERRACE)
  tower(west, 46.4, -.6, 1.6, TERRACE + 1.2)

  // Low wing in front of the western end: tiles, a light band over the glazed entrance and the board of the school.
  // Of its two lines only the second can be read on the photograph.
  const annex = west.rect(-22, .7, V, 6.8), PARAPET = ANNEX + .7
  kit.walls('tile', annex, base, PARAPET); kit.cap('paving', annex, ANNEX); kit.walls('tile', annex, ANNEX, PARAPET, true); solid(annex, PARAPET)
  const south = normal(west.p2(-22, 6.8), west.p2(0, 6.8), west.p2(-11, 0)), front2 = (m: string, u0: number, u1: number, y0: number, y1: number, d = .05) => kit.panel(m, west.p2(u0, 6.8), west.p2(u1, 6.8), y0, y1, south, d)
  front2('pale', -22, -7.2, 259.25, PARAPET - .02)
  front2('dark', -21, -7.3, 255.6, 259.25)
  for (const u of [-21, -16.6, -12.2, -7.7]) front2('concrete', u, u + .4, 255.6, 259.25, .09)
  if (!mobile) {
    for (let u = -20; u < -7.6; u += 1.1) front2('frame', u, u + .06, 255.6, 258.7, .08)
    for (const y of [257.4, 258.65]) front2('frame', -21, -7.3, y, y + .08, .08)
    for (let y = 256; y < PARAPET; y += .42) for (const [u0, u1] of [[-7.2, .7]]) front2('joint', u0, u1, y, y + .025, .02)
  }
  front2('frame', -6.2, -4.4, 256.5, 257.6, .07)
  for (const u of [-6.1, -5.25]) front2('glass', u, u + .75, 256.58, 257.52, .09)
  poster(signs, west.p2(-11.3, 6.9), south, 260.03, 8.4, 1.15, 'ettore-majorana', '#c3ccd8', (g, w, h) => {
    g.fillStyle = '#59708c'
    g.font = 'bold ' + Math.floor(h * .36) + 'px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('ETTORE MAJORANA', w / 2, h * .62)
  })

  // Eastern wing.
  solid(block(east, [[-2.6, -22.4], [48, -21.4], [48, -9], [26.6, -9], [26.6, -.3], [5, -.3], [5, -6.5], [-1.4, -6.5]], EAVE, []), RIDGE)
  for (let u = -2.4; u < 47; u += 8.4) {
    const v = (w: number) => -22.45 + (w + 2.6) / 50.6
    ribbons(east.p2(u + .3, v(u)), east.p2(u + 8.1, v(u + 8.4)), normal(east.p2(u, v(u)), east.p2(u + 8.4, v(u + 8.4)), east.p2(u, -10)), EAVE)
    fins(east, [u + 8.4], v(u + 8.4), -.55, EAVE)
  }
  ribbons(east.p2(-2.5, -21.8), east.p2(-1.5, -7), normal(east.p2(-2.6, -22.4), east.p2(-1.4, -6.5), east.p2(20, -10)), EAVE)
  ribbons(east.p2(48, -20.8), east.p2(48, -9.3), normal(east.p2(48, -21), east.p2(48, -9), east.p2(30, -15)), EAVE, false)
  ribbons(east.p2(27, -9), east.p2(47.5, -9), normal(east.p2(27, -9), east.p2(48, -9), east.p2(40, -15)), EAVE, false)
  metal(east, -2.4, 26.6, -22.4, -.5, 6, 0)
  metal(east, 26.6, 48, -21.8, -9, 0, 4)
  lantern(east, 17.5, -11.5)
  front(east, [5.2, 12.3, 19.5, 26.6], -.3)
  // Low block with the second stair, seen only in the LiDAR.
  solid(block(east, [[-2.4, -6.5], [5, -6.5], [5, .4], [-2.4, .4]], TERRACE, [2], 'paving'), TERRACE)

  solid(block(east, [[26.6, -9], [48, -9], [48, -.4], [26.6, -.4]], TERRACE, [1, 2], 'paving'), TERRACE)
  pergola(east, [33.7, 40.8, 47.6], -9, -.2)

  const prow = block(east, [[48, -21.4], [51.6, -18], [52, -11], [55.4, -7.5], [55, -4], [52.5, -2.6], [48, -2.8]], 265.2, [0, 1, 2, 3, 4, 5], 'paving')
  parapet(prow, 265.2); solid(prow, 266.1)
  const terrace = east.rect(26.3, 48.4, -.3, 7)
  kit.walls('concrete', terrace, base, ANNEX); kit.cap('paving', terrace, ANNEX); parapet(terrace, ANNEX - .4); solid(terrace, ANNEX + .5)
  ribbons(east.p2(27, 7), east.p2(48, 7), normal(east.p2(26, 7), east.p2(48, 7), east.p2(36, 0)), L[0])

  // The two white domes at the north-eastern end.
  for (const [u, v, y] of [[43, -16, 270.4], [43, -5, TERRACE]]) {
    const [x, z] = east.p2(u, v), n = mobile ? 10 : 18
    kit.add('white', new THREE.CylinderGeometry(2.5, 2.5, 1.4, n), new THREE.Matrix4().makeTranslation(x, y + .5, z))
    kit.add('white', new THREE.SphereGeometry(2.35, n, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(x, y + 1.2, z))
    solid(Array.from({ length: 8 }, (_, i): P2 => [x + Math.cos(i * Math.PI / 4) * 2.5, z + Math.sin(i * Math.PI / 4) * 2.5]), y + 3.55)
  }

  // Low link behind the hall.
  const link: P2[] = [hall.p2(-18, 13), [-2409.9, -2726.8], hall.p2(-20, -11)]
  kit.walls('concrete', link, base, 258); kit.cap('tile', link, 258); solid(link, 258)

  vault(kit, hall, ground, mobile, solid)

  // Lawn between the front and the yard, behind the kerb seen on the photograph, with its cypresses and the palm.
  const kerb: P2[] = [[27.65, 13], [34.9, 18.4], [38.5, 19.3], [42.2, 20.4], [47.5, 21.4]]
  kerb.slice(1).forEach((b, i) => {
    const a = kerb[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * .14, (b[0] - a[0]) / l * .14], y = (q: P2) => ground(...q)
    const q = [a, b, [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]].map(([u, v]) => west.p2(u, v))
    const top = q.map((p): P3 => [p[0], y(p) + .16, p[1]])
    kit.face('white', [0, 1, 0], ...top)
    for (const [j, k] of [[0, 1], [2, 3], [1, 2], [3, 0]]) {
      const c = q.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4] as P2, [0, 0] as P2)
      kit.face('white', [(q[j][0] + q[k][0]) / 2 - c[0], 0, (q[j][1] + q[k][1]) / 2 - c[1]], top[j], top[k], [q[k][0], y(q[k]) - .2, q[k][1]], [q[j][0], y(q[j]) - .2, q[j][1]])
    }
    obstacles.push({ ring: q, top: Math.max(...top.map(p => p[1])), tread: true })
  })
  for (let u = 23; u < 47.4; u += 2.44) {
    const edge = (u: number) => { const i = Math.max(1, kerb.findIndex(k => k[0] >= u)), [a, b] = [kerb[i - 1], kerb[i]]; return u < a[0] ? 5.4 + (u - 23) * 1.63 : a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]) }
    for (let k = 0; k < 6; k++) {
      const p = (u: number, t: number): P3 => { const [x, z] = west.p2(u, 4.6 + (edge(u) - 4.6) * t); return [x, ground(x, z) + .07, z] }
      kit.face('lawn', [0, 1, 0], p(u, k / 6), p(u + 2.44, k / 6), p(u + 2.44, (k + 1) / 6), p(u, (k + 1) / 6))
    }
  }
  {
    // The trees of the orthophoto have no species: here the photograph gives it. The small treads take them away.
    let seed = 11
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const trees: [number, number, number, number, number][] = [[36.9, 19.4, kinds.cypress, 50, 9], [45.4, 19.8, kinds.cypress, 48, 9], [-7.3, 8.9, kinds.cypress, 50, 17], [17.1, 4.1, kinds.olive, 42, 22]]
    for (const [u, v, kind, height, crown] of trees) {
      // Phones draw every kind of near tree with a call of its own: the olive stays the tree of the data.
      if (mobile && kind === kinds.olive) continue
      const [x, z] = west.p2(u, v), y = ground(x, z)
      obstacles.push({ ring: [[x - .8, z - .8], [x + .8, z - .8], [x + .8, z + .8], [x - .8, z + .8]], top: y + .04, tread: true })
      addPlants([plant(x, v < 5 ? LANDING - .1 : y, z, kind, height, rand, 1, crown)])
    }
    const [x, z] = west.p2(36.3, 7.4), y = ground(x, z)
    kit.add('trunk', new THREE.CylinderGeometry(.85, .55, 2.2, mobile ? 7 : 11), new THREE.Matrix4().makeTranslation(x, y + 1.05, z))
    rosette(kit, [x, y + 2.1, z], .36, 5.6, mobile ? 24 : 56)
    solid([[x - .5, z - .5], [x + .5, z - .5], [x + .5, z + .5], [x - .5, z + .5]], y + 2)
  }

  const object = kit.build({
    concrete: paint(0xb9b9b5, 'smooth'), panel: paint(0xbebbb4, 'smooth'), red: paint(0x9f4f4f, 'smooth'), tile: paint(0x6d7b79, 'smooth'), white: paint(0xd9d8d3, 'smooth'),
    glass: paint(0x46606f, 'smooth'), veil: paint(0xa3b1b2, 'smooth'), frame: paint(0xc2c6c6, 'smooth'), dark: paint(0x26323a, 'smooth'), joint: paint(0x596563, 'smooth'), pale: paint(0xb9bbab, 'smooth'),
    step: paint(0x9b9a95, 'smooth'), soil: paint(0x5f5a3c, 'smooth'), leaf: paint(0x5f7d38, 'smooth'), dry: paint(0xa98a3c, 'smooth'), lawn: paint(0x727d50), trunk: paint(0x7a6a55, 'smooth'), roof: paint(0xd8dcde, 'smooth'),
    green: paint(0x2e5e4d, 'smooth'), paving: paint(0xc8a89a), wood: paint(0x5b3d30, 'smooth'),
  })
  object.add(signs)
  return { object, obstacles }
}

/** Arching fronds around a heart, from upright to hanging: a palm or a cycad. */
function rosette(kit: Kit, [x, y, z]: P3, width: number, reach: number, count: number) {
  const steps = [0, .18, .42, .7, 1]
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996, t = (i + .5) / count, c = Math.cos(a), s = Math.sin(a), l = reach * (.72 + .28 * Math.sin(Math.PI * t))
    const rib: P2[] = [[0, 0]], leaf = t > .86 ? 'dry' : 'leaf'
    for (const [k, q] of steps.slice(1).entries()) {
      const e = 1.4 - 1.35 * t - 1.35 * (steps[k] + q) / 2, d = (q - steps[k]) * l, [h, v] = rib[k]
      rib.push([h + Math.cos(e) * d, v + Math.sin(e) * d])
    }
    const at = (k: number, side = 0): P3 => {
      const [h, v] = rib[k], w = width * [.25, .9, 1, .75, .06][k] * side
      return [x + c * h - s * w, y + v - Math.abs(w) * .7, z + s * h + c * w]
    }
    for (let k = 0; k < 4; k++) for (const side of [-1, 1]) for (const up of [1, -1]) kit.face(leaf, [0, up, 0], at(k), at(k, side), at(k + 1, side), at(k + 1))
  }
}

/** Piecewise linear interpolation of [v, u] pairs. */
const along = (line: P2[], v: number) => {
  const i = Math.max(1, line.findIndex(p => p[0] >= v))
  const [a, b] = [line[i - 1], line[i]]
  return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0])
}

/** The hall: a pointed vault of green metal, wider towards its curved and glazed southern front. */
function vault(kit: Kit, f: Frame, ground: Ground, mobile: boolean, solid: (ring: P2[], top: number) => void) {
  const north: P2[] = [[-HALF, 3], [-16.1, -9.6], [-11, -20], [13, -18], [16.4, -7], [HALF, 8]]
  const south: P2[] = [[-HALF, 18.2], [-11.4, 21], [-1.4, 23.4], [10, 23], [HALF, 21]]
  const roof = (v: number) => RIDGE_HALL - 8.1 * (Math.min(HALF, Math.abs(v)) / HALF) ** 1.75
  const stations = [-HALF, -16.1, -13.5, -11, -8, -4, 0, 4, 8, 10, 13, 16.4, HALF]
  const out = (du: number, dv: number): P3 => { const a = f.p3(du, 0, dv), o = f.p3(0, 0, 0); return [a[0] - o[0], 0, a[2] - o[2]] }
  const low = (u: number, v: number) => ground(...f.p2(u, v)) - 1
  const over = 1.6, up: P3 = [0, 1, 0]
  stations.slice(1).forEach((b, i) => {
    const a = stations[i], ya = roof(a), yb = roof(b)
    const na = along(north, a), nb = along(north, b), sa = along(south, a), sb = along(south, b)
    kit.face('green', up, f.p3(na - .3, ya, a), f.p3(sa + over, ya, a), f.p3(sb + over, yb, b), f.p3(nb - .3, yb, b))
    kit.face('wood', [0, -1, 0], f.p3(sa, ya - .06, a), f.p3(sa + over, ya - .06, a), f.p3(sb + over, yb - .06, b), f.p3(sb, yb - .06, b))
    kit.face('wood', out(1, 0), f.p3(sa + over, ya - .7, a), f.p3(sb + over, yb - .7, b), f.p3(sb + over, yb, b), f.p3(sa + over, ya, a))
    for (const [u0, u1, dir] of [[na, nb, -1], [sa, sb, 1]]) kit.face('red', out(dir, 0),
      f.p3(u0, low(u0, a), a), f.p3(u1, low(u1, b), b), f.p3(u1, yb - .03, b), f.p3(u0, ya - .03, a))
    solid([f.p2(na, a), f.p2(sa, a), f.p2(sb, b), f.p2(nb, b)], Math.max(ya, yb) + .2)
    // Curtain wall in the middle of the southern gable.
    if (a < -11 || b > 10) return
    const p0 = f.p2(sa, a), p1 = f.p2(sb, b), n: P2 = [out(1, 0)[0], out(1, 0)[2]]
    const sill = Math.max(ground(...p0), ground(...p1)) + .3
    const at = (t: number, y: number, lift: number): P3 => [p0[0] + (p1[0] - p0[0]) * t + n[0] * lift, y, p0[1] + (p1[1] - p0[1]) * t + n[1] * lift]
    kit.face('glass', out(1, 0), at(0, sill, .08), at(1, sill, .08), at(1, yb - 1.1, .08), at(0, ya - 1.1, .08))
    if (mobile) return
    for (const y of [257, 259.8, 262.4]) if (y > sill && y < Math.min(ya, yb) - 1.2) kit.panel('white', p0, p1, y, y + .1, n, .13)
    const bars = Math.max(1, Math.round((b - a) / 1.6))
    for (let k = 0; k < bars; k++) {
      const t = k / bars, y = ya + (yb - ya) * t - 1.1
      kit.face('white', out(1, 0), at(t, sill, .14), at(t + .04, sill, .14), at(t + .04, y, .14), at(t, y, .14))
    }
  })
  // Concrete pilasters on the front and ridge capping.
  for (const v of [-HALF, -11, 10, HALF]) {
    const u = along(south, v), r = f.rect(u - .3, u + .5, v - .45, v + .45)
    kit.walls('concrete', r, (x, z) => ground(x, z) - 1, roof(v) - .7); kit.cap('concrete', r, roof(v) - .7)
  }
  const r0 = along(north, 0) - .3, r1 = along(south, 0) + over
  for (const s of [-1, 1]) kit.face('tile', up, f.p3(r0, RIDGE_HALL + .12, 0), f.p3(r1, RIDGE_HALL + .12, 0), f.p3(r1, roof(.3) + .03, .3 * s), f.p3(r0, roof(.3) + .03, .3 * s))
  // Sides under the eaves.
  for (const [v, dir] of [[-HALF, -1], [HALF, 1]]) {
    const u0 = along(north, v), u1 = along(south, v)
    kit.face('red', out(0, dir), f.p3(u0, low(u0, v), v), f.p3(u1, low(u1, v), v), f.p3(u1, roof(v), v), f.p3(u0, roof(v), v))
    for (let u = u0 + 1; u + 2 < u1; u += 3.5) {
      const a = f.p2(u, v), b = f.p2(u + 2.2, v), y = Math.max(ground(...a), ground(...b)) + 1.1
      if (roof(v) - y > 1.8) kit.panel('glass', a, b, y, roof(v) - .6, [out(0, dir)[0], out(0, dir)[2]], .08)
    }
  }
}

/** Vertical blue banner of the Province. */
function banner(group: THREE.Group, p: P2, out: P2, y: number, width: number, height: number) {
  poster(group, p, out, y, width, height, 'provincia', '#9fa6bd', (g, w, h) => {
    const text = 'PROVINCIA DI COSENZA'
    g.fillStyle = '#f4f2ea'
    g.font = 'bold ' + Math.round(w * .31) + 'px serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    ;[...text].forEach((c, i) => g.fillText(c, w / 2, h * (.04 + .92 * (i + .5) / text.length)))
  }, 48)
}

export default {
  name: 'Istituto Valentini-Majorana',
  replace: ['c01b982027cb4702-0'],
  build: (ground, _buildings, mobile) => build(ground, mobile),
} satisfies Place
