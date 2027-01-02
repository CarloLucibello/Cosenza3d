import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import { accendi, riflettori } from '../../lampade.ts'
import { FacadeKit, intonaco } from '../facciata.ts'
import { frame, offset, paint, type Frame, type Kit, type P2, type P3 } from '../kit.ts'
import { Foto } from '../portali.ts'
import { MURO, fronte } from './facciata.ts'

// Church frame: u from the west facade towards the apse, v to the south.
const ORIGIN: P2 = [-88.2, -305.7]
const f = frame(...ORIGIN, 75)
// Same origin turned a quarter: its u is v, its v is -u (for ridges running north-south).
const g = frame(...ORIGIN, 165)

// Parts of the replaced footprints, world coordinates (EUBUCCO).
const CLOISTER: P2[] = [[-97.1, -356.5], [-59.9, -366.7], [-48.8, -324.7], [-60.9, -321.7], [-69.2, -351], [-97.1, -343], [-89, -312.7], [-99.4, -309.4], [-107, -336.9], [-109.3, -336.2], [-113, -349.9]]
const PALACE: P2[] = [[-117.9, -400.2], [-113.4, -388.4], [-121.2, -385.4], [-120.3, -382.4], [-86.5, -393.2], [-83.6, -384.4], [-86.4, -383.5], [-83.9, -376.6], [-89, -374.6], [-91.3, -382.1], [-104.6, -378], [-103.2, -375.5], [-101.5, -376], [-97.1, -356.5], [-113, -349.9], [-122.7, -345.2], [-127.1, -353.6], [-141.7, -391.8], [-127.2, -397.4], [-126.8, -396.5]]
const WELL: P2[] = [[-129.5, -388.9], [-127.8, -384.9], [-122.2, -387], [-124.4, -391]]
const EAST: P2[] = [[-30.9, -317.4], [-37.4, -315.3], [-42.6, -331.4], [-39.1, -332.8], [-34.2, -327.7]]
const TOWER: P2[] = [[-43.7, -299.7], [-49.9, -297.8], [-51.4, -303.2], [-45.3, -304.9]]

type Rect = [number, number, number, number]
type Wall = { a: P2, b: P2, out: P2, len: number }

const inside = ([x, z]: P2, r: P2[]) => r.reduce((s, a, i) => {
  const b = r[(i + 1) % r.length]
  return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !s : s
}, false)

/** Wall segment from a to b whose outside is towards `out`, both in frame coordinates. */
function wall(fr: Frame, a: P2, b: P2, out: P2): Wall {
  const p = fr.p2(...a), q = fr.p2(...b), o = fr.p2(...out), z = fr.p2(0, 0)
  return { a: p, b: q, out: [o[0] - z[0], o[1] - z[1]], len: Math.hypot(q[0] - p[0], q[1] - p[1]) }
}
const lerp = (w: Wall, t: number): P2 => [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t]

/** Framed window centred at distance s along the wall. */
function win(k: Kit, w: Wall, s: number, y: number, width: number, height: number, arched = false, border = 'trim', base = 0.06) {
  const put = (m: string, half: number, y0: number, y1: number, lift: number) =>
    k.panel(m, lerp(w, (s - half) / w.len), lerp(w, (s + half) / w.len), y0, y1, w.out, lift, arched ? half : 0)
  put(border, width / 2 + 0.22, y - 0.22, y + height + 0.22, base)
  put('dark', width / 2, y, y + height, base + 0.05)
}

function circle(k: Kit, m: string, w: Wall, s: number, y: number, r: number, lift: number) {
  const n = Math.hypot(...w.out), [x, z] = lerp(w, s / w.len)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(w.out[0] / n, 0, w.out[1] / n))
  k.add(m, new THREE.CircleGeometry(r, 16), new THREE.Matrix4().compose(new THREE.Vector3(x + w.out[0] / n * lift, y, z + w.out[1] / n * lift), q, new THREE.Vector3(1, 1, 1)))
}
function oculus(k: Kit, w: Wall, s: number, y: number, r: number) {
  circle(k, 'trim', w, s, y, r + 0.22, 0.07)
  circle(k, 'dark', w, s, y, r, 0.11)
}

export default {
  name: 'san-domenico',
  replace: ['25dc88463fea4fdc-3', '25dc88463fea4fdc-1', '25dc88463fea4fdc-2', '25dc88463fea4fdc-4'],
  build(ground: Ground, _: unknown, mobile = false) {
    const k = new FacadeKit(mobile), foto = mobile ? null : new Foto()
    const foot = (x: number, z: number) => ground(x, z) - 1.5
    const y0 = ground(...f.p2(-2, 0))
    const obstacles: Obstacle[] = []
    const solid = (ring: P2[], top: number, holes?: P2[][]) => obstacles.push({ ring, top, ...(holes ? { holes } : {}) })
    const block = (m: string, r: Rect, eave: number) => k.prism(m, f.rect(...r), foot, eave, 'tiles')

    // --- Nave ---
    const c = -0.4, eave = y0 + 17.6, ridge = y0 + 20.35
    k.walls('church', f.rect(MURO + .95, 26.5, -7, 6.2), foot, eave)
    k.roof('tiles', 'church', f, [MURO + .95, 26.5, -7, 6.2], eave, ridge, { over: .3 })
    k.band('trim', f.rect(MURO + .95, 26.5, -7, 6.2), eave - 0.75, eave - 0.35, 0.18)
    for (const [v, s] of [[6.2, 1], [-7, -1]]) {
      const side = wall(f, [0, v], [26.5, v], [0, s])
      for (const u of [9.5, 15.7, 21.9]) win(k, side, u, eave - 5.2, 1.9, 3.1)
    }

    // --- Facade ---
    fronte(k, f, foto, foot, obstacles, eave, ridge)
    riflettori([f.p2(-3, -7), f.p2(-3, 6.2)], ground, { step: 5, radius: 7 })

    // --- Low chapels along the south flank ---
    block('church', [6.6, 24, 6.2, 12.55], y0 + 4.6)
    k.face('tiles', [0, 1, 0], f.p3(6.3, y0 + 4.5, 12.75), f.p3(24, y0 + 4.5, 12.75), f.p3(24, y0 + 6.3, 6.25), f.p3(6.3, y0 + 6.3, 6.25))
    k.face('church', f.p3(-1, 0, 0).map((n, i) => n - f.p3(0, 0, 0)[i]) as P3, f.p3(6.6, y0 + 4.6, 6.2), f.p3(6.6, y0 + 4.6, 12.55), f.p3(6.6, y0 + 6.3, 6.2))
    solid(f.rect(7.6, 24, 6.6, 12.6), y0 + 6.3)

    // --- Crossing, drum, dome ---
    const du = 32.5, dv = 0.2, crossEave = y0 + 14.2
    k.walls('church', f.rect(26.4, 39, -7, 7), foot, crossEave)
    k.band('trim', f.rect(26.4, 39, -7, 7), crossEave - 0.6, crossEave - 0.2, 0.18)
    const outer = offset(f.rect(26.4, 39, -7, 7), 0.4), inner = f.rect(du - 4.6, du + 4.6, dv - 4.6, dv + 4.6)
    outer.forEach((a, i) => {
      const j = (i + 1) % 4
      k.face('tiles', [0, 1, 0], [a[0], crossEave - 0.1, a[1]], [outer[j][0], crossEave - 0.1, outer[j][1]], [inner[j][0], y0 + 16.4, inner[j][1]], [inner[i][0], y0 + 16.4, inner[i][1]])
    })
    for (const [a, b, o] of [[[26.4, 7], [39, 7], [0, 1]], [[39, 7], [39, -7], [1, 0]]] as [P2, P2, P2][]) {
      const w = wall(f, a, b, o)
      win(k, w, w.len / 2, y0 + 10, 1.7, 2.6, true)
    }

    const [cx, cz] = f.p2(du, dv), turn = -75 * Math.PI / 180
    const oct = (m: string, flat0: number, flat1: number, a: number, b: number, open = false) => {
      const k8 = 1 / Math.cos(Math.PI / 8)
      const geo = new THREE.CylinderGeometry(flat1 / 2 * k8, flat0 / 2 * k8, b - a, 8, 1, open).rotateY(Math.PI / 8 + turn)
      k.add(m, geo.toNonIndexed(), new THREE.Matrix4().makeTranslation(cx, (a + b) / 2, cz))
      return geo
    }
    /** Frame-coordinate wall on face i of an octagon of the given width across flats. */
    const facet = (flat: number, i: number): Wall => {
      const a = i * Math.PI / 4, h = flat / 2, s = h * Math.tan(Math.PI / 8)
      const n: P2 = [Math.cos(a), Math.sin(a)], t: P2 = [-n[1], n[0]]
      return wall(f, [du + n[0] * h - t[0] * s, dv + n[1] * h - t[1] * s], [du + n[0] * h + t[0] * s, dv + n[1] * h + t[1] * s], n)
    }
    oct('church', 10.8, 10.8, y0 + 13.8, y0 + 20.8)
    oct('trim', 11.3, 11.3, y0 + 16.4, y0 + 17)
    oct('trim', 11.2, 11.2, y0 + 20.4, y0 + 20.9)
    oct('tiles', 11.9, 11.9, y0 + 20.9, y0 + 21.35)
    oct('church', 9.9, 9.9, y0 + 21.3, y0 + 23.2)
    oct('trim', 10.4, 10.4, y0 + 23.1, y0 + 23.5)
    for (let i = 0; i < 8; i++) {
      const w = facet(10.8, i)
      win(k, w, w.len / 2, y0 + 17.2, i % 2 ? 0.9 : 1.4, i % 2 ? 2 : 2.9, true)
      oculus(k, facet(9.9, i), w.len * 0.46, y0 + 22.2, 0.55)
      const a = (i + 0.5) * Math.PI / 4
      for (const [r, m, y, h] of [[5.85, 'trim', y0 + 17, 3.9], [5.55, 'trim', y0 + 21.3, 2.2]] as const)
        k.add(m, new THREE.BoxGeometry(0.55, h, 0.55).rotateY(-a), f.matrix(du + Math.cos(a) * r, y + h / 2, dv + Math.sin(a) * r))
      const [x, z] = f.p2(du + Math.cos(a) * 5.55, dv + Math.sin(a) * 5.55)
      k.add('trim', new THREE.LatheGeometry([[0, 0], [0.25, 0], [0.14, 0.25], [0.36, 0.65], [0.12, 0.95], [0, 1.25]].map(p => new THREE.Vector2(...p as P2)), 6), new THREE.Matrix4().makeTranslation(x, y0 + 23.45, z))
    }
    const spring = y0 + 23.4, rise = 6.1, radius = 4.8
    const profile = Array.from({ length: 9 }, (_, i) => {
      const a = i / 8 * 1.33
      return new THREE.Vector2(radius * Math.cos(a), rise * Math.sin(a) / Math.sin(1.33))
    })
    const dome = new THREE.LatheGeometry(profile, 16, turn).toNonIndexed()
    dome.computeVertexNormals()
    k.add('copper', dome, new THREE.Matrix4().makeTranslation(cx, spring, cz))
    for (let i = 0; i < 16; i++) {
      const a = turn + i * Math.PI / 8
      const curve = new THREE.CatmullRomCurve3(profile.map(p => new THREE.Vector3(Math.sin(a) * p.x, p.y, Math.cos(a) * p.x)))
      k.add('copper', new THREE.TubeGeometry(curve, 8, i % 2 ? 0.05 : 0.08, 3), new THREE.Matrix4().makeTranslation(cx, spring, cz))
    }
    const top = spring + rise
    oct('trim', 3.5, 3.3, top - 0.35, top + 0.25)
    oct('church', 2.4, 2.4, top + 0.2, top + 2.5)
    oct('trim', 3.1, 3.1, top + 2.4, top + 2.75)
    for (let i = 0; i < 8; i++) { const w = facet(2.4, i); win(k, w, w.len / 2, top + 0.6, 0.45, 1.4, true) }
    k.add('copper', new THREE.SphereGeometry(1.35, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(cx, top + 2.7, cz))
    k.add('copper', new THREE.CylinderGeometry(0.15, 0.3, 0.9, 6), new THREE.Matrix4().makeTranslation(cx, top + 4.4, cz))
    k.add('copper', new THREE.SphereGeometry(0.4, 8, 6), new THREE.Matrix4().makeTranslation(cx, top + 5.1, cz))
    k.add('lead', new THREE.BoxGeometry(0.1, 1.3, 0.1), f.matrix(du, top + 6, dv))
    k.add('lead', new THREE.BoxGeometry(0.65, 0.1, 0.1), f.matrix(du, top + 6.25, dv))
    solid(f.rect(26.5, 39.4, -7.4, 7.4), y0 + 16.6)
    // Stepped volumes, so that the drone can fly close to the dome.
    for (const [r, y] of [[6.2, y0 + 24.7], [5, spring + 3.6], [3.9, top + 0.3], [1.8, top + 6.7]])
      solid(Array.from({ length: 12 }, (_, i) => f.p2(du + r * Math.cos(i * Math.PI / 6), dv + r * Math.sin(i * Math.PI / 6))), y)

    // --- Bell tower, on the whole footprint of 25dc88463fea4fdc-4 ---
    const plinth = offset(TOWER, 0.05), shaft = offset(TOWER, -0.4), belfry = offset(TOWER, -0.55)
    k.walls('brick', plinth, foot, y0 + 11.4)
    k.cap('trim', plinth, y0 + 11.4)
    k.walls('brick', shaft, y0 + 11.2, y0 + 16)
    k.band('trim', shaft, y0 + 15.6, y0 + 16.05, 0.25)
    k.cap('trim', shaft, y0 + 16)
    k.walls('brick', belfry, y0 + 15.8, y0 + 21)
    k.band('trim', belfry, y0 + 20.6, y0 + 21.2, 0.45)
    const attic = offset(TOWER, -0.95)
    k.walls('brick', attic, y0 + 21, y0 + 22.4)
    k.band('trim', attic, y0 + 22.2, y0 + 22.5, 0.35)
    const eaves = offset(TOWER, -0.65), tc: P2 = [TOWER.reduce((s, p) => s + p[0], 0) / 4, TOWER.reduce((s, p) => s + p[1], 0) / 4]
    eaves.forEach((a, i) => {
      const b = eaves[(i + 1) % 4]
      k.face('lead', [(a[0] + b[0]) / 2 - tc[0], 1, (a[1] + b[1]) / 2 - tc[1]], [a[0], y0 + 22.5, a[1]], [b[0], y0 + 22.5, b[1]], [tc[0], y0 + 24.1, tc[1]])
      for (const [ring, y, w, h] of [[belfry, y0 + 17, 1.3, 2.9], [shaft, y0 + 12.3, 0.8, 1.7]] as const) {
        const p = ring[i], q = ring[(i + 1) % 4], n: P2 = [(p[0] + q[0]) / 2 - tc[0], (p[1] + q[1]) / 2 - tc[1]]
        const len = Math.hypot(q[0] - p[0], q[1] - p[1])
        win(k, { a: p, b: q, out: n, len }, len / 2, y, w, h, true)
        if (ring === belfry) circle(k, 'dark', { a: attic[i], b: attic[(i + 1) % 4], out: n, len: len - 1.1 }, (len - 1.1) / 2, y0 + 21.7, 0.35, 0.07)
      }
    })
    k.add('lead', new THREE.CylinderGeometry(0.07, 0.07, 1.9, 5), new THREE.Matrix4().makeTranslation(tc[0], y0 + 24.9, tc[1]))
    k.add('lead', new THREE.SphereGeometry(0.32, 8, 6), new THREE.Matrix4().makeTranslation(tc[0], y0 + 24.6, tc[1]))
    solid(offset(TOWER, 0.5), y0 + 26)

    // --- Stone block with the south gable, beside the tower ---
    // West side on the edge of 25dc88463fea4fdc-0.
    k.prism('stone', [f.p2(24.4, 7), f.p2(34.6, 7), f.p2(34.6, 22.6), [-59.2, -289.9], [-61.4, -299.9]], foot, y0 + 11.5, 'tiles')
    k.roof('tiles', 'stone', g, [7, 22.6, -34.6, -24.2], y0 + 11.5, y0 + 14.3)
    const south = wall(f, [24, 22.6], [34.6, 22.6], [0, 1])
    win(k, south, 5.3, y0 + 8.6, 1.3, 2.1, true)
    win(k, south, 5.3, y0 + 3.6, 1.4, 2)
    const southEast = wall(f, [34.6, 22.6], [34.6, 7], [1, 0])
    for (const s of [3, 7.5]) for (const y of [3, 7.5]) win(k, southEast, s, y0 + y, 1.1, 1.8)
    solid(f.rect(23.7, 35, 7.4, 23), y0 + 14.4)

    // --- East end: two gables towards the river, small square chapel ---
    for (const [r, e, a] of [[[39, 47, 0.2, 8.6], y0 + 10.8, y0 + 13.6], [[39, 50, -8.1, 0.2], y0 + 11.3, y0 + 14.3]] as [Rect, number, number][]) {
      block('white', r, e)
      k.roof('tiles', 'white', f, r, e, a, { over: 0.3 })
      const w = wall(f, [r[1], r[3]], [r[1], r[2]], [1, 0])
      oculus(k, w, w.len / 2, e + 0.2, 0.55)
      win(k, w, w.len / 2, y0 + 5.2, 1.3, 2.8, true)
      for (const t of [0.2, 0.8]) win(k, w, w.len * t, y0 + 1.6, 0.8, 1.3)
      k.band('trim', f.rect(...r), e - 0.3, e - 0.05, 0.12)
      solid(f.rect(r[0], r[1] + 0.35, r[2] - 0.3, r[3] + 0.3), a)
    }
    block('white', [41.3, 47.3, 8.6, 12.4], y0 + 5.6)
    k.roof('tiles', 'white', f, [41.3, 47.3, 8.6, 12.4], y0 + 5.6, y0 + 8, { hip0: 2.2, hip1: 2.2 })
    win(k, wall(f, [47.3, 12.4], [47.3, 8.6], [1, 0]), 1.9, y0 + 1.5, 0.9, 2.2, true)
    solid(f.rect(41, 47.7, 9, 12.8), y0 + 8)

    // --- Low house at the east tip ---
    const low = ground(-33, -318) + 5.8
    for (const [a, b, out] of [[EAST[0], EAST[4], [0.95, 0.31]], [EAST[4], EAST[3], [0.72, -0.69]]] as [P2, P2, P2][]) {
      const w: Wall = { a, b, out, len: Math.hypot(b[0] - a[0], b[1] - a[1]) }
      for (const t of [0.3, 0.7]) for (const h of [1.2, 3.8]) win(k, w, w.len * t, ground(...lerp(w, t)) + h, 0.9, 1.3)
    }
    k.prism('white', EAST, foot, low, 'tiles')
    k.band('trim', EAST, low - 0.3, low - 0.05, 0.15)
    k.roof('tiles', 'white', g, [-12, 3, -57.2, -51], low, low + 2.1, { hip0: 2.5, hip1: 2.5, over: 0.1 })
    const river: Wall = { a: EAST[1], b: EAST[0], out: [2.1, 6.5], len: 6.8 }
    win(k, river, 3.4, ground(-34, -316) + 0.1, 1.2, 2.3, true)
    solid(offset(EAST, 0.4), low + 2.2)

    // --- Convent and north-west palace ---
    const solidsAt = (p: P2, y: number) => obstacles.some(o => o.top > y && inside(p, o.ring) && !(o.holes ?? []).some(h => inside(p, h)))
    /** Window rows below the eave on every free stretch of a ring. */
    const windows = (ring: P2[], top: number, others: P2[][], rows: number[], courtyard = false, skip: number[] = []) => {
      const sign = Math.sign(THREE.ShapeUtils.area(ring.map(p => new THREE.Vector2(...p)))) * (courtyard ? -1 : 1)
      ring.forEach((a, i) => {
        if (skip.includes(i)) return
        const b = ring[(i + 1) % ring.length], len = Math.hypot(b[0] - a[0], b[1] - a[1])
        const out: P2 = [(b[1] - a[1]) / len * sign, (a[0] - b[0]) / len * sign]
        const n = Math.floor((len - 1) / 3.6), w = { a, b, out, len }
        for (let j = 0; j < n; j++) {
          const s = len / 2 + (j - (n - 1) / 2) * 3.6, [x, z] = lerp(w, s / len)
          const probe: P2 = [x + out[0] * 0.8, z + out[1] * 0.8]
          for (const d of rows) {
            const y = top - d
            if (y > ground(...probe) + 0.7 && !solidsAt(probe, y) && !others.some(r => inside(probe, r))) win(k, w, s, y, 1.15, 1.85)
          }
        }
      })
    }

    const convent = ground(...f.p2(15, -24)) + 13.2
    // The west front on the square is ochre plaster with stone frames (C3D-51F2A76B, foto 6, 7): side 7 is its long wall, 8 the stone corner pier, 9 the return.
    const west = THREE.ShapeUtils.area(CLOISTER.map(p => new THREE.Vector2(...p))) > 0 ? 1 : -1
    CLOISTER.forEach((a, i) => k.wall([7, 9].includes(i) ? 'alta' : i === 8 ? 'stone' : 'white', a, CLOISTER[(i + 1) % CLOISTER.length], foot, convent, west))
    k.cap('tiles', CLOISTER, convent)
    k.band('trim', CLOISTER, convent - 0.45, convent - 0.15, 0.2)
    k.roof('tiles', 'white', f, [-12.3, 43, -51.5, -38.4], convent, convent + 3.2, { hip0: 6, hip1: 6.5 })
    k.roof('tiles', 'white', g, [-45, -8.3, -43, -30.3], convent, convent + 3.2)
    k.roof('tiles', 'white', g, [-45, -6.8, -1.1, 10], convent, convent + 2.8, { hip1: 4 })
    windows(CLOISTER, convent, [PALACE], [2.9, 6.5], false, [7, 9])
    // Lowest row only outside: the courtyard side has arcades there.
    windows(CLOISTER, convent, [PALACE, f.rect(0, 31, -39.5, -6)], [10], false, [7, 9])
    const front = (i: number, arches: [number, number, boolean][]) => {
      const a = CLOISTER[i], b = CLOISTER[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const w: Wall = { a, b, out: [(b[1] - a[1]) / len * west, (a[0] - b[0]) / len * west], len }
      const base = ground(...lerp(w, .5)), n = Math.floor((len - 1) / 3.6)
      for (let j = 0; j < n; j++) {
        const s = len / 2 + (j - (n - 1) / 2) * 3.6
        for (const y of [base + 5.5, base + 9.3]) {
          win(k, w, s, y, 1.15, 1.9, false, 'pietra')
          k.panel('brick', lerp(w, (s - .78) / len), lerp(w, (s + .78) / len), y + 2.12, y + 2.42, w.out, .07)
        }
      }
      for (const [s, width, door] of arches) {
        win(k, w, s, base, width, 3.2, true, 'brick')
        // The large arch is walled up around a window.
        if (!door) {
          k.panel('alta', lerp(w, (s - width / 2) / len), lerp(w, (s + width / 2) / len), base, base + 3.2, w.out, .13, width / 2)
          win(k, w, s, base + 1.1, 1.15, 1.75, false, 'pietra', .15)
        }
        if (door) k.panel('oak', lerp(w, (s - width / 2) / len), lerp(w, (s + width / 2) / len), base, base + 3.2, w.out, .13, width / 2)
      }
      return w
    }
    front(7, [[9.9, 1.9, true], [15.8, 4, false]])
    const wallA = front(7, [[9.9, 1.9, true], [15.8, 4, false]])
    front(9, [])
    // Lawn with a stone kerb 0.5 m high and a black lamp post in front of it, beyond the paved walk along the wall (C3D-51F2A76B, foto 6).
    const bed = (s: number, o: number): P2 => [wallA.a[0] + (wallA.b[0] - wallA.a[0]) * s / wallA.len + wallA.out[0] * o, wallA.a[1] + (wallA.b[1] - wallA.a[1]) * s / wallA.len + wallA.out[1] * o]
    const lawn: P2[] = [bed(1.4, 3.4), bed(24, 3.4), bed(24, 6.6), bed(1.4, 6.6)]
    const level = Math.max(...lawn.map(p => ground(...p))) + .45
    // The kerb is no obstacle: the trees of the bed would go with it.
    k.prism('pietra', lawn, ground, level, 'erba')
    const [lx, lz] = bed(12.6, 3.9), ly = ground(lx, lz)
    k.add('ferro', new THREE.CylinderGeometry(.05, .08, 4.9, 8), new THREE.Matrix4().makeTranslation(lx, Math.max(ly, level) + 2.45, lz))
    k.add('globo', new THREE.SphereGeometry(.24, 10, 8), new THREE.Matrix4().makeTranslation(lx, Math.max(ly, level) + 5, lz))
    solid([[lx - .1, lz - .1], [lx + .1, lz - .1], [lx + .1, lz + .1], [lx - .1, lz + .1]], Math.max(ly, level) + 5.2)
    accendi('globe', [lx, Math.max(ly, level) + 5, lz], { radius: 16, strength: 1 })
    for (const [a, b, o] of [[[30.3, -8.2], [30.3, -38.5], [-1, 0]], [[30.3, -38.5], [1, -38.5], [0, 1]], [[1, -38.5], [1, -7], [1, 0]]] as [P2, P2, P2][]) {
      const w = wall(f, a, b, o), n = Math.floor(w.len / 3.7)
      for (let i = 0; i < n; i++) {
        const s = (i + 0.5) * w.len / n, y = ground(...lerp(w, s / w.len))
        win(k, w, s, y - 0.1, 2.6, 4, true)
      }
    }

    const palace = ground(...f.p2(-12, -75)) + 10.8
    k.walls('church', PALACE, foot, palace)
    k.walls('church', WELL, foot, palace, true)
    k.cap('tiles', PALACE, palace, [WELL])
    k.band('trim', PALACE, palace - 0.45, palace - 0.15, 0.2)
    k.roof('tiles', 'church', g, [-96, -50, 12.2, 23.3], palace, palace + 3, { hip0: 5, hip1: 5 })
    k.roof('tiles', 'church', f, [-12.2, 24, -83.2, -74.6], palace, palace + 2.5, { hip1: 4 })
    k.roof('tiles', 'church', g, [-75, -51.5, -4.3, 12.2], palace, palace + 2.8, { hip1: 6 })
    k.roof('tiles', 'church', g, [-97, -83.2, 4.6, 13.4], palace, palace + 2.2, { hip0: 4 })
    k.roof('tiles', 'church', f, [17, 22.3, -74.6, -67.3], palace, palace + 1.4, { hip1: 2 })
    windows(PALACE, palace, [CLOISTER], [2.8, 6.3, 9.8])
    solid(offset(CLOISTER, 0.4), convent + 3.3)
    solid(offset(PALACE, 0.4), palace + 3.1, [WELL])

    const object = k.build({
      alta: intonaco(0xdcb48a), grigia: intonaco(0xc4b8a6), ocra: intonaco(0xc4a17e), calce: intonaco(0xe9e6da, false), pietra: paint(0xd8c9ae, 'stone'), scura: paint(0x9a8d7b, 'stone'),
      coppi: paint(0x8d7460, 'tiles'), ferro: paint(0x3b332d, 'smooth'), vetro: paint(0x23262a, 'smooth'), intagli: paint(0x4a2a1c, 'smooth'), pavimento: paint(0xcbbfa9, 'smooth'),
      church: paint(0xe3c8a6), white: paint(0xf0e0c0), erba: paint(0x66713f), globo: paint(0xf3eedc, 'smooth'),
      stone: paint(0xe0cba8, 'stone'), brick: paint(0xd9a484, 'stone'),
      tiles: paint(0x97826e, 'tiles'), copper: paint(0x869d91),
      trim: paint(0xefe1c6), dark: paint(0x4a443f, 'smooth'), wood: paint(0xad7550, 'smooth'), oak: paint(0x89543c, 'smooth'), shadow: paint(0x4e2f26, 'smooth'), lead: paint(0xb4b0a4, 'roof'),
    })
    if (foto) object.add(foto.mesh())
    return { object, obstacles }
  },
}
