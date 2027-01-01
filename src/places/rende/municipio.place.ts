import * as THREE from 'three'
import { glazing } from '../../materials.ts'
import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { localPhoto } from '../foto.ts'
import { bar, column, dir, square } from '../nord/chiese.ts'

// Town hall of Rende: a horseshoe of offices round a court, closed to the south by a dark tiled block between
// two pale wings. Plan and heights from the 2009 LiDAR, fronts from photographs.
// u runs east-south-east along the front, v out of it to the south-south-west.
const f = frame(-1405, -6375, 116)
/** Roofs of the central block, of its set-back sides, of the horseshoe, of the wings and of the inner terraces. */
const TOP = 194.55, FLANK = 193.45, RING = 193.95, WING = 190.4
/** Axis of the front and centre of the horseshoe. */
const AXIS = -5, CU = -4.6, CV = -16
/** Front planes of the central block, of the sides, of the wings and of the arms of the horseshoe. */
const FRONT = 15, SIDE = 13, WINGS = 6, ARMS = -3

const at = (u: number, v: number, y: number): P3 => f.p3(u, y, v)
const out = (du: number, dv: number, up = 0): P3 => { const [x, z] = dir(f, du, dv); return [x, up, z] }
const world = (r: P2[]) => r.map(p => f.p2(...p))

export default {
  name: 'Municipio di Rende',
  replace: ['07caab6d1e02440c-0'],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const low = (x: number, z: number) => ground(x, z) - 1
    const G = ground(...f.p2(AXIS, FRONT + 1))
    const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => f.rect(u0, u1, v0, v1)
    const solid = (ring: P2[], top: number) => obstacles.push({ ring, top })
    const flat = (m: string, u0: number, u1: number, v0: number, v1: number, y: number) => kit.cap(m, rect(u0, u1, v0, v1), y)
    /** Vertical face over the segment from a to b (local u, v), turned towards the local direction n. */
    const wall = (m: string, a: P2, b: P2, n: P2, y0: number, y1: number) =>
      kit.face(m, out(...n), at(...a, y0), at(...b, y0), at(...b, y1), at(...a, y1))
    const box = (m: string, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, cover = m) => {
      const r = rect(u0, u1, v0, v1)
      kit.walls(m, r, y0, y1); kit.cap(cover, r, y1)
    }
    /** Window on a front facing +v (s = 1) or a side facing +u or -u. */
    const pane = (m: string, a: P2, b: P2, n: P2, y0: number, y1: number, lift = .06) =>
      kit.panel(m, f.p2(...a), f.p2(...b), y0, y1, dir(f, ...n), lift)

    // Central block: the front plane with its curtain of glass over a splayed portal.
    const BACK = -10, L = -11, Rr = 1
    for (const s of [-1, 1]) {
      const edge = s < 0 ? L : Rr, p = (half: number, y: number) => at(AXIS + s * half, FRONT, y)
      const jamb: [number, number][] = [[3, G - .5], [2.45, G + 3.6], [1.8, G + 6.9], [1.8, TOP]]
      for (let i = 0; i + 1 < jamb.length; i++) {
        const [a, y0] = jamb[i], [b, y1] = jamb[i + 1]
        kit.face('dark', out(0, 1), p(a, y0), at(edge, FRONT, y0), at(edge, FRONT, y1), p(b, y1))
      }
      wall('dark', [edge, BACK], [edge, FRONT], [s, 0], G - 1, TOP)
      // Splayed side of the portal.
      const inner = FRONT - 2.3
      kit.face('dark', out(-s, 0), p(3, G - .5), p(2.45, G + 3.6), at(AXIS + s * 2.45, inner, G + 3.6), at(AXIS + s * 3, inner, G - .5))
    }
    // Glass curtain: a pane narrow above and widening over the portal.
    {
      const g = FRONT - .04
      kit.face('mirror', out(0, 1), at(AXIS - 2.45, g, G + 3.6), at(AXIS + 2.45, g, G + 3.6), at(AXIS + 1.8, g, G + 6.9), at(AXIS - 1.8, g, G + 6.9))
      kit.face('mirror', out(0, 1), at(AXIS - 1.8, g, G + 6.9), at(AXIS + 1.8, g, G + 6.9), at(AXIS + 1.8, g, TOP), at(AXIS - 1.8, g, TOP))
      const half = (y: number) => y >= G + 6.9 ? 1.8 : 2.45 - .65 * (y - G - 3.6) / 3.3
      const levels = [0, .08, .22, .365, .51, .65, .79, .915, 1].map(t => G + 3.6 + t * (TOP - G - 3.6))
      for (const y of levels) {
        bar(kit, 'frame', at(AXIS - half(y), FRONT, y), at(AXIS + half(y), FRONT, y), .047)
      }
      for (const v of [-1.8, -.6, .6, 1.8]) bar(kit, 'frame', at(AXIS + v, FRONT, G + 3.6), at(AXIS + v, FRONT, TOP), .047)
      for (const s of [-1, 1]) bar(kit, 'frame', at(AXIS + s * 2.45, FRONT, G + 3.6), at(AXIS + s * 1.8, FRONT, G + 6.9), .047)
      for (const k of [2, 5]) pane('glass', [AXIS - .565, FRONT], [AXIS + .565, FRONT], [0, 1], levels[k] + .035, levels[k + 1] - .035, .01)
    }
    // Entrance behind the splayed opening: dark glazing and the iron gate.
    {
      const inner = FRONT - 2.3
      wall('gate', [AXIS - 3, inner], [AXIS + 3, inner], [0, 1], G - .5, G + 3.6)
      kit.face('dark', [0, -1, 0], at(AXIS - 2.45, FRONT, G + 3.6), at(AXIS + 2.45, FRONT, G + 3.6), at(AXIS + 2.45, inner, G + 3.6), at(AXIS - 2.45, inner, G + 3.6))
      for (let i = -3; i <= 3; i++) {
        const x = AXIS + i * .85
        pane('metal', [x - .04, inner], [x + .04, inner], [0, 1], G - .3, G + 3.55, .3)
      }
      for (const h of [.42, 2.35, 3.3]) bar(kit, 'metal', at(AXIS - 2.7, inner + .3, G + h), at(AXIS + 2.7, inner + .3, G + h), .08)
      if (!mobile) for (let i = 1; i < 28; i++) {
        const h = G + i * .125
        pane('metal', [AXIS - 2.55, inner], [AXIS + 2.55, inner], [0, 1], h, h + .028, .26)
      }
    }
    kit.cap('roof', rect(L, Rr, BACK, FRONT), TOP - .25)
    for (const [u0, u1, v0, v1] of [[L, AXIS - 1.8, FRONT - .25, FRONT], [AXIS + 1.8, Rr, FRONT - .25, FRONT], [AXIS - 1.8, AXIS + 1.8, FRONT - .25, FRONT],
      [L, L + .25, BACK, FRONT - .25], [Rr - .25, Rr, BACK, FRONT - .25], [L + .25, Rr - .25, BACK, BACK + .25]] as const) {
      const r = rect(u0, u1, v0, v1)
      kit.walls('dark', r, TOP - .25, TOP, true); kit.cap('frame', r, TOP + .01)
    }
    wall('dark', [L, BACK], [Rr, BACK], [0, -1], G - 1, TOP)
    solid(rect(L, Rr, BACK, FRONT - 2.3), TOP)
    obstacles.push({ ring: rect(L, Rr, FRONT - 2.3, FRONT), top: TOP, overhead: true })
    solid(rect(L, AXIS - 2.7, FRONT - 2.3, FRONT), TOP); solid(rect(AXIS + 2.7, Rr, FRONT - 2.3, FRONT), TOP)

    // Set-back sides, the glass slot and the thin fin beyond it.
    for (const s of [-1, 1]) {
      const u = (a: number, b: number): [number, number] => s < 0 ? [AXIS - b, AXIS - a] : [AXIS + a, AXIS + b]
      box('dark', ...u(6, 8.9), BACK, SIDE, G - 1, FLANK, 'roof')
      box('glass', ...u(8.9, 9.6), BACK, SIDE - 1.2, G - 1, FLANK - .2, 'roof')
      for (let y = G + 1.1; y < FLANK - .4; y += 1.2) bar(kit, 'frame', at(AXIS + s * 8.9, SIDE - 1.2, y), at(AXIS + s * 9.65, SIDE - 1.2, y), .07)
      bar(kit, 'frame', at(AXIS + s * 9.25, SIDE - 1.17, G), at(AXIS + s * 9.25, SIDE - 1.17, FLANK - .2), .07)
      box('dark', ...u(9.6, 10), BACK, SIDE - .6, G - 1, FLANK - .2)
      solid(rect(...u(6, 10), BACK, SIDE), FLANK)
    }
    // Name and coat of arms on the right of the glass.
    {
      const glyphs: Record<string, number[][]> = {
        M: [[0, 0, 0, 1], [0, 1, .5, .45], [.5, .45, 1, 1], [1, 1, 1, 0]], U: [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 1, 1]],
        N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]], I: [[.5, 0, .5, 1]], C: [[1, 1, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0]],
        P: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, .5], [1, .5, 0, .5]], O: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0]],
      }
      let u = -2.95
      for (const letter of 'MUNICIPIO') {
        const w = letter === 'I' ? .1 : .255
        for (const [a, b, c, d] of glyphs[letter]) {
          bar(kit, 'white', at(u + a * w, FRONT + .08, G + 10.9 + b * .35), at(u + c * w, FRONT + .08, G + 10.9 + d * .35), .058)
        }
        u += w + .11
      }
      const disc = (m: string, r: number, v: number) => {
        for (let i = 0; i < 16; i++) {
          const p = (k: number) => at(.3 + r * Math.cos(k * Math.PI / 8), v, G + 10.55 + r * 1.25 * Math.sin(k * Math.PI / 8))
          kit.face(m, out(0, 1), at(.3, v, G + 10.55), p(i), p(i + 1))
        }
      }
      disc('white', .51, FRONT + .05); disc('metal', .48, FRONT + .07)
      const outline: P2[] = [[0, -.4], [.2, -.43], [.17, -.27], [.27, -.16], [.31, .06], [.25, .16], [.14, .16], [.1, .26], [0, .26]]
      for (const s of [-1, 1]) {
        const edge = (i: number, k: number) => at(.3 + outline[i][0] * s * k, FRONT + .1, G + 10.55 + outline[i][1] * k)
        for (let i = 1; i < outline.length; i++) kit.face('white', out(0, 1), edge(i - 1, .95), edge(i, .95), edge(i, 1.05), edge(i - 1, 1.05))
      }
      const stripe = (u: number, w: number, y: number, h: number) =>
        pane('white', [.3 + u - w / 2, FRONT], [.3 + u + w / 2, FRONT], [0, 1], G + 10.55 + y, G + 10.55 + y + h, .1)
      stripe(0, .32, .305, .065)
      for (const u of [-.18, -.09, 0, .09, .18]) stripe(u, .05, .37, .075)
      stripe(0, .2, -.22, .04)
      for (const u of [-.065, .065]) stripe(u, .06, -.18, .1)
      stripe(0, .19, -.08, .045)
      for (const u of [-.075, 0, .075]) stripe(u, .045, -.035, u ? .1 : .16)
    }

    // Skylight pyramid and plant on the central roof.
    {
      const c: P2[] = [[-8, -3], [-2, -3], [-2, 3], [-8, 3]], apex = at(-5, 0, TOP + 1.45)
      c.forEach((a, i) => {
        const b = c[(i + 1) % 4]
        kit.face('glass', out((a[0] + b[0]) / 2 - AXIS, (a[1] + b[1]) / 2, 2), at(...a, TOP), at(...b, TOP), apex)
        bar(kit, 'frame', at(...a, TOP), apex, .09)
      })
      for (const [u, v] of [[-9.6, -7], [-.8, -6.5], [-4.6, -8]] as P2[]) box('frame', u - .8, u + .8, v - .6, v + .6, TOP - .25, TOP + .55)
    }

    // Pale wings: recessed glazing between pilasters under a deep top band.
    for (const [u0, u1, end] of [[-36, -15, -1], [5, 24.5, 1]] as const) {
      const recess = WINGS - .6, head = G + 5.9
      wall('light', [u0, recess], [u1, recess], [0, 1], G - 1, head)
      box('light', u0, u1, ARMS - 1, WINGS, head, WING, 'roof')
      kit.cap('light', rect(u0, u1, recess, WINGS), head, [], true)
      wall('light', [end < 0 ? u0 : u1, ARMS - 1], [end < 0 ? u0 : u1, recess], [end, 0], G - 1, head)
      const bays = 3, pier = 1.5, w = (u1 - u0 - pier * (bays + 1)) / bays
      for (let i = 0; i <= bays; i++) {
        const u = u0 + i * (w + pier)
        box('light', u, u + pier, recess, WINGS, G - 1, head)
        if (i === bays) break
        const a = u + pier, b = a + w
        pane('glass', [a, recess], [b, recess], [0, 1], G + .25, head - .1, .04)
        for (let k = 0; k <= 4; k++) bar(kit, 'frame', at(a + k * w / 4, recess + .08, G + .25), at(a + k * w / 4, recess + .08, head - .1), .11)
        for (let y = G + .25; y < head; y += mobile ? 2.77 : 1.385) bar(kit, 'frame', at(a, recess + .08, y), at(b, recess + .08, y), .11)
      }
      // Joints of the pale panels on the top band.
      if (!mobile) {
        for (let u = u0 + 2; u < u1 - .5; u += 2) pane('seam', [u, WINGS], [u + .04, WINGS], [0, 1], head, WING, .012)
        pane('seam', [u0, WINGS], [u1, WINGS], [0, 1], head + 1, head + 1.04, .012)
      }
      // Windows of the closed end.
      const eu = end < 0 ? u0 : u1
      for (const v of [-1.5, 1.8]) for (const h of [1.2, 4.4]) pane('window', [eu, v - .6], [eu, v + .6], [end, 0], G + h, G + h + 1.5)
      // Flat plant room lit by small windows on the roof, behind the front band.
      box('light', u0 + 1, u1 - 1, ARMS - .5, ARMS + .1, WING, WING + .5)
      solid(rect(u0, u1, ARMS - 1, recess), WING)
      obstacles.push({ ring: rect(u0, u1, recess, WINGS), top: WING, overhead: true })
      for (let i = 0; i <= bays; i++) solid(rect(u0 + i * (w + pier), u0 + i * (w + pier) + pier, recess, WINGS), WING)
    }
    // Flat decks between the wings' ends and the arms of the horseshoe.
    for (const [u0, u1] of [[-31.9, -15], [5, 22.7]] as const) {
      box('light', u0, u1, CV, ARMS, G - 1, RING, 'roof')
      solid(rect(u0, u1, CV, ARMS), RING)
      for (let u = u0 + 1.8; u < u1 - 1; u += 2.8) pane('window', [u, ARMS], [u + 1, ARMS], [0, 1], WING + 1.1, WING + 2.3)
      const outer = u0 < AXIS ? u0 : u1, way = u0 < AXIS ? -1 : 1
      for (let v = CV + 1.6; v < ARMS - 1; v += 3.4) for (const h of [1.3, 4.9, 8.5]) pane('window', [outer, v], [outer, v + 1.2], [way, 0], G + h, G + h + 1.4)
    }

    // The horseshoe: outer offices, two lower terraces towards the court and the passage to the north.
    const OUT = 27.3, STEP = 16.8, COURT = 11.3
    const polar = (angle: number, r: number): P2 => [CU + r * Math.cos(angle * Math.PI / 180), CV + r * Math.sin(angle * Math.PI / 180)]
    /** Angles run from the east arm (0) through north (-90) to the west arm (-180). */
    const sectors = (a0: number, a1: number) => {
      const n = Math.max(1, Math.ceil((a1 - a0) / (mobile ? 16 : 8)))
      return Array.from({ length: n }, (_, i): [number, number] => [a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n])
    }
    const curved = (m: string, a: number, b: number, r: number, y0: number, y1: number, way: number, lift = 0) => {
      const mid = polar((a + b) / 2, 1)
      wall(m, polar(a, r + way * lift), polar(b, r + way * lift), [way * (mid[0] - CU), way * (mid[1] - CV)], y0, y1)
    }
    const slice = (m: string, a: number, b: number, r0: number, r1: number, y: number) =>
      kit.face(m, [0, 1, 0], at(...polar(a, r0), y), at(...polar(b, r0), y), at(...polar(b, r1), y), at(...polar(a, r1), y))
    for (const [a0, a1, terrace] of [[-180, -96, WING], [-84, 0, 187.2]]) {
      for (const [a, b] of sectors(a0, a1)) {
        curved('light', a, b, OUT, G - 1, RING + .3, 1)
        curved('light', a, b, OUT - .3, RING, RING + .3, -1)
        slice('frame', a, b, OUT - .3, OUT, RING + .3)
        slice('roof', a, b, STEP, OUT - .3, RING)
        curved('court', a, b, STEP, terrace, RING, -1)
        slice('court', a, b, COURT, STEP, terrace)
        curved('court', a, b, COURT, G - 1, terrace, -1)
        curved('window', a, b, STEP, terrace + 1, terrace + 2.3, -1, .05)
        curved('window', a, b, COURT, G + .4, G + 3, -1, .05)
        if (terrace > G + 7) curved('window', a, b, COURT, G + 4.3, G + 6.6, -1, .05)
        if (!mobile) for (const h of [3.7, 7.3]) curved('seam', a, b, OUT, G + h, G + h + .06, 1, .03)
        const u = (b - a) / 8, mid = (a + b) / 2
        for (const h of [1.3, 4.9, 8.5]) curved('window', mid - 1.4 * u, mid + 1.4 * u, OUT, G + h, G + h + 1.4, 1, .05)
        obstacles.push({ ring: world([polar(a, COURT), polar(a, STEP), polar(b, STEP), polar(b, COURT)]), top: terrace })
        obstacles.push({ ring: world([polar(a, STEP), polar(a, OUT), polar(b, OUT), polar(b, STEP)]), top: RING + .3 })
      }
      for (const [angle, way] of [[a0, -1], [a1, 1]]) {
        const n: P2 = [-way * Math.sin(angle * Math.PI / 180), way * Math.cos(angle * Math.PI / 180)]
        wall('light', polar(angle, STEP), polar(angle, OUT), n, G - 1, RING + .3)
        wall('court', polar(angle, COURT), polar(angle, STEP), n, G - 1, terrace)
      }
    }
    // Red stair in the northern passage, climbing towards the court.
    for (let i = 0; i < 12; i++) box('red', CU - 1.2, CU + 1.2, CV - OUT + 3 + i * .5, CV - OUT + 3.5 + i * .5, G - 1, G + .17 * (i + 1))
    box('red', CU - 1.2, CU + 1.2, CV - OUT + 9, CV - COURT, G - 1, G + 2.04)
    solid(rect(CU - 1.2, CU + 1.2, CV - OUT + 6, CV - COURT), G + 2.04)
    // Solar panels in six groups on the outer roof.
    for (const angle of [-189, -155, -121, -63, -29, 6]) {
      const r = 22.3, c = polar(angle, r), a = angle * Math.PI / 180
      const q = (dr: number, dt: number, y: number) => at(c[0] + dr * Math.cos(a) - dt * Math.sin(a), c[1] + dr * Math.sin(a) + dt * Math.cos(a), y)
      const rows = mobile ? 1 : 4
      for (let i = 0; i < rows; i++) {
        const r0 = -3.1 + i * 6.2 / rows, r1 = r0 + 6.2 / rows - (mobile ? 0 : .28)
        kit.face('solar', [0, 1, 0], q(r0, -4.7, RING + .16), q(r0, 4.7, RING + .16), q(r1, 4.7, RING + .42), q(r1, -4.7, RING + .42))
      }
    }

    // Flagpole beside the entrance with the three flags.
    {
      const foot = f.p2(-13.6, FRONT + 3), g = ground(...foot)
      column(kit, 'frame', foot, g - .2, g + 9, .07, 5)
      const flag = (m: string, du: number, y: number) => {
        const p = (d: number, h: number) => at(-13.6 + d, FRONT + 3 + d * .12, h)
        const q: P3[] = [p(du, y), p(du + .42, y), p(du + .42, y - .9), p(du, y - .9)]
        kit.face(m, out(0, 1), ...q); kit.face(m, out(0, -1), ...q)
      }
      flag('green', .08, g + 8.9); flag('white', .5, g + 8.9); flag('stripe', .92, g + 8.9); flag('blue', .08, g + 7.8); flag('blue', .5, g + 7.8)
      solid(square(foot, .12), g + 9)
    }

    const object = kit.build({
      dark: mobile ? paint(0x8f908b, 'smooth') : new THREE.MeshLambertMaterial({ map: localPhoto('rende-municipio') }),
      light: paint(0xc8cac6, 'smooth'), court: paint(0xe2d8c4, 'smooth'), roof: paint(0xbab4a7, 'smooth'),
      mirror: mobile ? paint(0xb6c4ca, 'smooth') : glazing(paint(0xa6b2b7, 'smooth')),
      gate: mobile ? paint(0x89918c, 'smooth') : glazing(paint(0xa4aaa0, 'smooth')),
      seam: paint(0xaaaca8, 'smooth'), frame: paint(0xe4e6e3, 'smooth'), metal: paint(0x55595d, 'smooth'),
      glass: mobile ? paint(0x6d8595, 'smooth') : new THREE.MeshPhongMaterial({ color: 0x607989, specular: 0xb4c8d8, shininess: 60 }),
      window: paint(0x2d363f, 'smooth'), solar: paint(0x2c3342, 'smooth'), red: paint(0x9d5a46, 'smooth'),
      white: paint(0xf2f2ee, 'smooth'), green: paint(0x2f8a4c, 'smooth'), stripe: paint(0xb5262d, 'smooth'), blue: paint(0x2b4a96, 'smooth'),
    })
    if (!mobile) {
      // Start at the corner. At 6 km from the origin, rounding each triangle's normal shifts the joints.
      const { position, normal, uv } = (object.getObjectByName('dark') as THREE.Mesh).geometry.attributes
      const origin = f.p2(L, FRONT), along = dir(f, 1, 0), across = dir(f, 0, 1)
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i) - origin[0], z = position.getZ(i) - origin[1]
        const u = x * along[0] + z * along[1], v = x * across[0] + z * across[1]
        const end = Math.abs(normal.getX(i) * along[0] + normal.getZ(i) * along[1]) > .5
        const height = Math.abs(normal.getY(i)) > .5 ? v : position.getY(i) - TOP
        uv.setXY(i, (end ? v : u) / 4.8 + 1 / 16, height / 4.8 + 1 / 16)
      }
    }
    return { object, obstacles }
  },
} satisfies Place
