import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../../geo.ts'
import { roofPlanes, roofTriangles, planeHeight, type RoofKind } from '../../roofs.ts'
import { Kit, frame, offset, paint, type Frame, type P2, type P3 } from '../kit.ts'

// Church frame: origin at the middle of the facade, u into the nave (towards the north-west), v to the north-east.
const f = frame(-37.9, -15.5, 310.2)

// Parts of the replaced footprints (73eb9917fa60403b-0, -2 and -3), world coordinates (EUBUCCO).
const CHURCH: P2[] = [[-40.84, -12.05], [-43.77, -8.58], [-70.63, -31.26], [-53.21, -52.39], [-54.74, -53.71], [-52.08, -57.71], [-41.9, -49.88], [-51.09, -38.02], [-32, -22.5]]
const TOWER: P2[] = [[-53.21, -52.39], [-57.39, -47.58], [-62.95, -52.02], [-59.17, -56.94]]
const SIDE: P2[] = [[-30.64, -38.37], [-33.34, -34.35], [-27.6, -29.95], [-32.5, -22.9], [-51.09, -38.02], [-45.94, -44.66]]
const NORTH: P2[] = [[-88.26, -62.08], [-75.12, -82.4], [-52.3, -68.58], [-36.59, -57.83], [-37.6, -56.54], [-25.22, -44.64], [-24.51, -40.78], [-27.45, -37.54], [-29.75, -39.7], [-30.64, -38.37], [-45.94, -44.66], [-41.9, -49.88], [-52.08, -57.71], [-54.74, -53.71], [-68.75, -63.11], [-73.48, -55.99]]
const SOUTH: P2[] = [[-72.52, -49.28], [-65.91, -44.4], [-63.53, -47.57], [-58.22, -46.55], [-70.63, -31.26], [-110.08, -56.45]]
const LINK: P2[] = [[-63.53, -47.57], [-61.23, -50.64], [-57.39, -47.58], [-58.22, -46.55]]
const WEST: P2[] = [[-119.19, -74.8], [-93.85, -59.44], [-92.47, -61.26], [-89.78, -59.74], [-88.26, -62.08], [-73.48, -55.99], [-76.16, -51.97], [-72.52, -49.28], [-110.08, -56.45], [-135.3, -72.55], [-133.17, -80.55]]
const FAR: P2[] = [[-118.62, -88.35], [-120.92, -80.63], [-122.35, -81.3], [-124.18, -77.83], [-119.19, -74.8], [-133.17, -80.55], [-130.58, -90.29]]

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

function win(k: Kit, w: Wall, s: number, y: number, width: number, height: number, arched = false, border = 'trim') {
  const put = (m: string, half: number, y0: number, y1: number, lift: number) =>
    k.panel(m, lerp(w, (s - half) / w.len), lerp(w, (s + half) / w.len), y0, y1, w.out, lift, arched ? half : 0)
  put(border, width / 2 + 0.2, y - 0.2, y + height + 0.2, 0.06)
  put('dark', width / 2, y, y + height, 0.14)
}

/** Closed slab across the facade between u0 and u1, with the outline given as [v, y] pairs. */
function slab(k: Kit, m: string, u0: number, u1: number, profile: [number, number][]) {
  const at = (u: number) => profile.map(([v, y]) => f.p3(u, y, v))
  const a = at(u0), b = at(u1), z = f.p3(0, 0, 0), s = f.p3(-1, 0, 0)
  const out: P3 = [s[0] - z[0], 0, s[2] - z[2]]
  k.face(m, out, ...a)
  k.face(m, [-out[0], 0, -out[2]], ...b)
  const c = f.p3((u0 + u1) / 2, profile.reduce((t, p) => t + p[1], 0) / profile.length, 0)
  a.forEach((p, i) => {
    const j = (i + 1) % a.length
    k.face(m, [(p[0] + a[j][0]) / 2 - c[0], (p[1] + a[j][1]) / 2 - c[1], (p[2] + a[j][2]) / 2 - c[2]], p, a[j], b[j], b[i])
  })
}

export default {
  name: 'san-francesco-assisi',
  replace: ['73eb9917fa60403b-0', '73eb9917fa60403b-2', '73eb9917fa60403b-3'],
  build(ground: Ground) {
    const k = new Kit()
    const foot = (x: number, z: number) => ground(x, z) - 1.5
    const obstacles: Obstacle[] = []
    const volumes: Volume[] = []
    const solid = (ring: P2[], top: number) => { obstacles.push({ ring, top }); volumes.push({ ring, top }) }
    const covered = (p: P2, y: number, self: P2[]) => volumes.some(v => v.ring !== self && v.top > y && inside(p, v.ring))
    const rand = random(7319)

    const windows = (ring: P2[], top: number, rows: number[], { pitch = 3.4, width = 1.1, height = 1.8, arch = [] as number[], only = (_: number): boolean => true } = {}) => {
      const sign = Math.sign(THREE.ShapeUtils.area(ring.map(p => new THREE.Vector2(...p))))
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
            if (y > ground(...probe) + 0.8 && !covered(probe, y, ring)) win(k, w, s, y, width, height, arch.includes(r))
          })
        }
      })
    }

    /** Walls, hipped roof from the generic roof planes, and window rows. */
    const wing = (ring: P2[], eave: number, kind: RoofKind, rows: number[], opts = {}) => {
      k.walls('conv', ring, foot, eave)
      k.band('trim', ring, eave - 0.6, eave - 0.2, 0.2)
      const { planes } = roofPlanes(ring, kind, 0.3, rand)
      for (const { plane, triangle } of roofTriangles(ring, [], planes))
        k.face('tiles', [0, 1, 0], ...triangle.map(([x, z]): P3 => [x, eave + planeHeight(plane, [x, z]), z]))
      k.cap('tiles', ring, eave - 0.05)
      windows(ring, eave, rows, opts)
    }
    const eaveOf = (ring: P2[], h: number) => Math.max(...ring.map(p => ground(...p))) + h

    // --- Church ---
    const y0 = ground(...f.p2(0, 0)), aisle = y0 + 7.4, naveEave = y0 + 14.4, naveRidge = y0 + 18.4
    const body = f.rect(0, 35.3, -9.1, 9.2), arm = f.rect(24.6, 38, 9.2, 23.4)
    k.walls('wall', CHURCH, foot, aisle)
    k.cap('tiles', CHURCH, aisle)
    k.band('trim', CHURCH, aisle - 0.6, aisle - 0.25, 0.2)
    // Aisle roofs lean against the nave walls.
    for (const [v0, v1, e] of [[-9.1, -5.1, -9.5], [5.1, 9.2, 9.6]] as [number, number, number][]) {
      const u1 = v1 > 0 ? 24.6 : 35.3
      k.face('tiles', [0, 1, 0], f.p3(0.4, aisle - 0.3, e), f.p3(u1, aisle - 0.3, e), f.p3(u1, y0 + 9, v0 > 0 ? 5.1 : -5.1), f.p3(0.4, y0 + 9, v0 > 0 ? 5.1 : -5.1))
    }
    // Nave above the aisles, running into the crossing.
    const nave = f.rect(0.1, 35.3, -5.1, 5.1)
    k.walls('wall', nave, y0 + 6, naveEave)
    k.band('trim', nave, naveEave - 0.6, naveEave - 0.25, 0.2)
    k.roof('tiles', 'wall', f, [0.7, 35.3, -5.1, 5.1], naveEave, naveRidge, { hip1: 4, over: 0.3 })
    for (const sgn of [-1, 1]) {
      const w = wall(f, [1.5, sgn * 5.1], [24, sgn * 5.1], [0, sgn])
      for (const s of [4.4, 11.4, 18.4]) win(k, w, s, naveEave - 4.6, 1.4, 3, true)
    }
    for (const [u, v] of [[5.4, -9.1], [13, -9.1], [20.6, -9.1]]) {
      const w = wall(f, [u - 1, v], [u + 1, v], [0, -1])
      win(k, w, 1, aisle - 4.6, 1.4, 2.6, true)
    }
    // North-east arm of the crossing, with a pyramid roof.
    const armEave = y0 + 13
    k.walls('wall', arm, aisle - 1, armEave)
    k.band('trim', arm, armEave - 0.6, armEave - 0.25, 0.2)
    k.roof('tiles', 'wall', f, [24.6, 38, 9.2, 23.4], armEave, armEave + 5, { hip0: 6, hip1: 6, over: 0.3 })
    windows(arm, armEave, [3.6], { pitch: 4, width: 1.3, height: 2.4, arch: [0], only: i => i === 1 || i === 2 })

    // Neoclassical facade: tall central front between two sloping wings.
    const front = wall(f, [0, -9.1], [0, 9.2], [-1, 0])
    slab(k, 'wall', -0.1, 0.65, [[-9.2, y0 - 1.5], [9.3, y0 - 1.5], [9.3, y0 + 8.3], [5.2, y0 + 9.3], [5.2, y0 + 13.2], [0, y0 + 16], [-5.2, y0 + 13.2], [-5.2, y0 + 9.3], [-9.2, y0 + 8.3]])
    k.band('ochre', f.rect(-0.12, 0.1, -9.3, 9.4), y0 + 6.7, y0 + 7.6, 0.12)
    for (const [v, h] of [[-9.2, 8.3], [-5.2, 13.2], [-2, 13], [2, 13], [5.2, 13.2], [9.3, 8.3]] as [number, number][]) {
      if (Math.abs(v) < 3) continue
      k.add('trim', new THREE.BoxGeometry(0.9, h + 1.4, 0.55), f.matrix(-0.3, y0 - 0.8 + (h + 1.4) / 2, v + (v > 0 ? -0.45 : 0.45)))
    }
    for (const t of [-1, 1]) k.face('ochre', [-1, 0.4, 0], f.p3(-0.2, y0 + 13.2, 5.2 * t), f.p3(-0.2, y0 + 16.1, 0), f.p3(-0.4, y0 + 16.1, 0), f.p3(-0.4, y0 + 13.2, 5.2 * t))
    const mid = front.len / 2 + 0.05
    k.panel('ochre', lerp(front, (mid - 2.2) / front.len), lerp(front, (mid + 2.2) / front.len), y0 - 0.2, y0 + 5.6, front.out, 0.04, 2.2)
    win(k, front, mid, y0, 3, 4.4, true)
    win(k, front, mid, y0 + 9.3, 2.0, 2.8)
    for (const d of [-3.5, 3.5]) {
      const x = mid + d, base = y0 + 9.2
      k.panel('trim', lerp(front, (x - 0.9) / front.len), lerp(front, (x + 0.9) / front.len), base, base + 3.2, front.out, 0.1, 0.9)
      k.panel('ochre', lerp(front, (x - 0.6) / front.len), lerp(front, (x + 0.6) / front.len), base + 0.2, base + 3, front.out, 0.15, 0.6)
    }
    solid(f.rect(0, 35.3, -5.1, 5.1), naveRidge + 0.2)
    solid(f.rect(0, 35.3, -9.1, -5.1), aisle + 2.2)
    solid(f.rect(0, 24.6, 5.1, 9.2), aisle + 2.2)
    solid(arm, armEave + 5.2)
    solid(f.rect(35.3, 38, 9.2, 18.3), aisle + 0.3)

    // --- Apse with the stepped tiled dome ---
    const [ax, az] = f.p2(40.3, -3.4), apse = 7.3, spring = y0 + 9.4
    k.add('wall', new THREE.CylinderGeometry(apse, apse, spring - y0 + 1.6, 16, 1, true).toNonIndexed(), new THREE.Matrix4().makeTranslation(ax, (spring + y0 - 1.6) / 2, az))
    k.add('trim', new THREE.CylinderGeometry(apse + 0.3, apse + 0.3, 0.35, 16), new THREE.Matrix4().makeTranslation(ax, spring - 0.2, az))
    const steps = 8, riser = 0.95
    for (let i = 0; i < steps; i++) {
      const r0 = apse - (apse - 1.9) * i / steps, r1 = apse - (apse - 1.9) * (i + 0.75) / steps, y = spring + i * riser
      k.add('tiles', new THREE.CylinderGeometry(r1, r0, riser, 16).toNonIndexed(), new THREE.Matrix4().makeTranslation(ax, y + riser / 2, az))
    }
    const top = spring + steps * riser
    k.add('wall', new THREE.CylinderGeometry(1.5, 1.7, 2.1, 10).toNonIndexed(), new THREE.Matrix4().makeTranslation(ax, top + 1, az))
    k.add('dark', new THREE.CylinderGeometry(0.62, 0.62, 1.3, 8, 1, false, 0, Math.PI).toNonIndexed(), new THREE.Matrix4().makeTranslation(ax, top + 1.1, az).multiply(new THREE.Matrix4().makeRotationY(-0.5)))
    for (let i = 0; i < 5; i++)
      k.add('tiles', new THREE.CylinderGeometry(1.7 - i * 0.3 - 0.3, 1.7 - i * 0.3, 0.45, 10).toNonIndexed(), new THREE.Matrix4().makeTranslation(ax, top + 2.3 + i * 0.4, az))
    k.add('trim', new THREE.CylinderGeometry(0.05, 0.05, 1.1, 4), new THREE.Matrix4().makeTranslation(ax, top + 4.8, az))
    solid(Array.from({ length: 16 }, (_, i): P2 => [ax + apse * Math.cos(i * Math.PI / 8), az + apse * Math.sin(i * Math.PI / 8)]), top + 5.5)

    // --- Bell tower, on the whole footprint of 73eb9917fa60403b-3 ---
    const tc: P2 = [TOWER.reduce((t, p) => t + p[0], 0) / 4, TOWER.reduce((t, p) => t + p[1], 0) / 4]
    const tg = ground(...tc), belfry = tg + 19.5, tower = tg + 23.8
    k.walls('wall', TOWER, foot, belfry)
    k.band('trim', TOWER, tg + 9.8, tg + 10.2, 0.15)
    k.band('trim', TOWER, belfry - 0.5, belfry, 0.25)
    const shaft = offset(TOWER, -0.2)
    k.walls('wall', shaft, belfry, tower)
    k.band('trim', shaft, tower - 0.5, tower, 0.3)
    TOWER.forEach((a, i) => {
      const b = TOWER[(i + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const o: P2 = [(a[0] + b[0]) / 2 - tc[0], (a[1] + b[1]) / 2 - tc[1]]
      const w = { a, b, out: o, len }
      win(k, w, len / 2, belfry + 0.5, 1.6, 3.2, true)
      win(k, w, len / 2, tg + 11.8, 0.7, 1.6, true)
      k.face('tiles', [o[0], 1, o[1]], [a[0], tower, a[1]], [b[0], tower, b[1]], [tc[0], tower + 3.6, tc[1]])
    })
    k.add('trim', new THREE.CylinderGeometry(0.06, 0.06, 1.6, 4), new THREE.Matrix4().makeTranslation(tc[0], tower + 4.2, tc[1]))
    solid(offset(TOWER, 0.3), tower + 5.1)

    // --- Convent around the cloister ---
    const rows = [2.8, 6.4, 10, 13.6]
    const northEave = ground(-55, -62) + 11
    wing(NORTH, northEave, 'hip', rows, { arch: [0] })
    solid(NORTH, northEave + 3.7)
    wing(SIDE, y0 + 9.4, 'mono', rows)
    solid(SIDE, y0 + 11.9)
    wing(SOUTH, eaveOf(SOUTH, 5.5), 'hip', rows)
    solid(SOUTH, eaveOf(SOUTH, 5.5) + 3.7)
    k.prism('conv', LINK, foot, eaveOf(LINK, 4), 'tiles')
    solid(LINK, eaveOf(LINK, 4) + 0.1)
    wing(WEST, eaveOf(WEST, 7), 'gable', rows)
    solid(WEST, eaveOf(WEST, 7) + 3.7)
    wing(FAR, eaveOf(FAR, 8), 'hip', rows)
    solid(FAR, eaveOf(FAR, 8) + 3.7)

    const object = k.build({
      wall: paint(0xeadaae), conv: paint(0xe4dac0), trim: paint(0xf3e8cf), ochre: paint(0xc89c6c),
      tiles: paint(0xccab93, 'roof'), dark: paint(0x4a4039, 'smooth'),
    })
    return { object, obstacles }
  },
}
