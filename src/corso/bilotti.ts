import * as THREE from 'three'
import type { Ground, Obstacle } from '../geo.ts'
import { weather } from '../materials.ts'
import { Kit, paint, type P2, type P3 } from '../places/kit.ts'
import { freeAfterUpload, side } from '../telefono.ts'

/**
 * Piazza Carlo Bilotti as rebuilt in 2015-2017: a deck over the car park, higher than the old terrain model.
 * Outline from the aerial view of October 2025 and the OSM footprints of the pavilion and the sail; heights from photos of 2017 and 2026.
 */
export const deck: P2[] = [[-612.5,-1464.5],[-573.8,-1466.6],[-572.6,-1445.1],[-566,-1436],[-562,-1428.5],[-558.4,-1421.2],[-554.5,-1381.6],[-553.5,-1376.5],[-566,-1378],[-585.3,-1370],[-605,-1369.4],[-607.5,-1375]]
/** Right-angled wedge in the south-west corner: the stepped sail, highest at the corner. */
export const sail: P2[] = [[-604.9,-1369.2],[-585.3,-1370],[-588.6,-1371.1],[-591.7,-1372.8],[-596.4,-1377.1],[-601.3,-1382.9],[-603.9,-1386.8],[-606,-1390.8]]
export const centre: P2 = [-605,-1450]
export const SAIL_HEIGHT = 2.4

export const area = (r: P2[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
export const inside = ([x, z]: P2, r: P2[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c }
export const dense = (r: P2[], step = 4) => r.flatMap((a, i) => {
  const b = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step))
  return Array.from({ length: n }, (_, j): P2 => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n])
})

/** Least squares plane through the ground along the edge, lifted to clear the whole interior. */
export function plane(ground: Ground, lift = 0.3) {
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], T = [0, 0, 0]
  for (const [x, z] of dense(deck, 3)) {
    const v = [1, x + 590, z + 1420], h = ground(x, z)
    for (let i = 0; i < 3; i++) { T[i] += v[i] * h; for (let j = 0; j < 3; j++) S[i][j] += v[i] * v[j] }
  }
  const M = S.map((r, i) => [...r, T[i]])
  for (let i = 0; i < 3; i++) {
    const p = M.reduce((b, _, r) => r >= i && Math.abs(M[r][i]) > Math.abs(M[b][i]) ? r : b, i);[M[i], M[p]] = [M[p], M[i]]
    for (let r = 0; r < 3; r++) if (r !== i) { const f = M[r][i] / M[i][i]; M[r] = M[r].map((q, k) => q - f * M[i][k]) }
  }
  const [a, b, c] = M.map((r, i) => r[3] / r[i])
  const fit = (x: number, z: number) => a + b * (x + 590) + c * (z + 1420)
  let need = 0
  for (let x = -615; x <= -550; x += 2) for (let z = -1470; z <= -1368; z += 2) if (inside([x, z], deck)) need = Math.max(need, ground(x, z) + 0.05 - fit(x, z))
  const up = Math.max(lift, need)
  return (x: number, z: number) => fit(x, z) + up
}
export type Plane = ReturnType<typeof plane>

const vec = (r: P2[]) => r.map(p => new THREE.Vector2(...p))
/** Polygon on a surface given by `y`, in any material. */
export function sheet(k: Kit, m: string, ring: P2[], y: (x: number, z: number) => number, holes: P2[][] = []) {
  const all = [...ring, ...holes.flat()]
  for (const t of THREE.ShapeUtils.triangulateShape(vec(ring), holes.map(vec)))
    k.face(m, [0, 1, 0], ...t.map((i): P3 => [all[i][0], y(...all[i]), all[i][1]]))
}
function fenceSegments(path: P2[]) {
  const segments: [P2, P2][] = []
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4))
    const at = (j: number): P2 => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]
    for (let j = 0; j < n; j++) segments.push([at(j), at(j + 1)])
  }
  return segments
}

/** Vertical glass fence along a polyline, with a steel handrail and white kerb. */
export function fence(k: Kit, path: P2[], y: (x: number, z: number) => number, height = 1.1) {
  for (const [p, q] of fenceSegments(path)) {
    const [yp, yq] = [y(...p), y(...q)], l = Math.hypot(q[0] - p[0], q[1] - p[1]), o: P2 = [(q[1] - p[1]) / l * 0.06, -(q[0] - p[0]) / l * 0.06]
    const at = (r: P2, h: number, s = 0): P3 => [r[0] + o[0] * s, h, r[1] + o[1] * s]
    k.quad('glass', at(p, yp + 0.2), at(q, yq + 0.2), at(q, yq + height), at(p, yp + height))
    k.quad('white', at(p, yp), at(q, yq), at(q, yq + 0.22, 0), at(p, yp + 0.22, 0))
    for (const s of [-1, 1]) k.quad('steel', at(p, yp + height, s), at(q, yq + height, s), at(q, yq + height + 0.05, s), at(p, yp + height + 0.05, s))
    k.quad('steel', at(p, yp + height + 0.05, -1), at(q, yq + height + 0.05, -1), at(q, yq + height + 0.05, 1), at(p, yp + height + 0.05, 1))
  }
}
/** Collision strips matching the fence's straight, segmented glass panels. */
export function fenceObstacles(path: P2[], y: (x: number, z: number) => number, height = 1.1, width = 0.2): Obstacle[] {
  return fenceSegments(path).map(([p, q]) => {
    const length = Math.hypot(q[0] - p[0], q[1] - p[1])
    const nx = (q[1] - p[1]) / length * width / 2, nz = -(q[0] - p[0]) / length * width / 2
    return {
      ring: [[p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz]],
      top: Math.max(y(...p), y(...q)) + height + 0.05,
    }
  })
}
/** Flat band along a segment, on the deck. */
export function strip(k: Kit, m: string, a: P2, b: P2, width: number, y: (x: number, z: number) => number, lift = 0.014) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P2 = [-(b[1] - a[1]) / l * width / 2, (b[0] - a[0]) / l * width / 2]
  const steps = Math.max(1, Math.ceil(l / 6))
  for (let i = 0; i < steps; i++) {
    const p: P2 = [a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps], q: P2 = [a[0] + (b[0] - a[0]) * (i + 1) / steps, a[1] + (b[1] - a[1]) * (i + 1) / steps]
    const c = [[p[0] + n[0], p[1] + n[1]], [q[0] + n[0], q[1] + n[1]], [q[0] - n[0], q[1] - n[1]], [p[0] - n[0], p[1] - n[1]]] as P2[]
    k.face(m, [0, 1, 0], ...c.map((r): P3 => [r[0], y(...r) + lift, r[1]]))
  }
}
const clipLine = (a: P2, b: P2): [P2, P2] | null => {
  let lo = 1, hi = 0
  for (let i = 0; i <= 200; i++) { const t = i / 200; if (inside([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], deck)) { lo = Math.min(lo, t); hi = Math.max(hi, t) } }
  return lo > hi ? null : [[a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo], [a[0] + (b[0] - a[0]) * hi, a[1] + (b[1] - a[1]) * hi]]
}

/** Deck, sail, kerbs, glass fences, paving bands and stair openings. */
export function square(k: Kit, ground: Ground, h: Plane, obstacles: Obstacle[], mobile: boolean) {
  const low = (x: number, z: number) => ground(x, z) - 0.9
  sheet(k, 'paving', deck, h)
  k.walls('wall', dense(deck, 3), low, h)
  // Paving: the ring under the figures and long bands that cross the square.
  const ring = (r0: number, r1: number) => Array.from({ length: 48 }, (_, i) => {
    const a = i / 48 * Math.PI * 2, b = (i + 1) / 48 * Math.PI * 2
    const p = (r: number, t: number): P2 => [centre[0] + Math.cos(t) * r, centre[1] + Math.sin(t) * r]
    return [p(r0, a), p(r1, a), p(r1, b), p(r0, b)] as P2[]
  })
  for (const q of ring(3.45, 3.95)) k.face('band', [0, 1, 0], ...q.map((r): P3 => [r[0], h(...r) + 0.014, r[1]]))
  for (const [ang, w] of [[-20, 0.5], [38, 0.5], [104, 0.6]] as [number, number][]) {
    const t = ang * Math.PI / 180, d: P2 = [Math.cos(t), Math.sin(t)], seg = clipLine([centre[0] - d[0] * 70, centre[1] - d[1] * 70], [centre[0] + d[0] * 70, centre[1] + d[1] * 70])
    if (seg) strip(k, 'band', seg[0], seg[1], w, h)
  }
  // The kerb along the street side, a low white nosing.
  strip(k, 'planter', [-611.4, -1463.8], [-606.2, -1392], 1.6, h, 0.012)
  strip(k, 'white', [-612.3, -1464.2], [-606.4, -1392], 0.3, h, 0.02)
  // Obstacles follow the tilt of the deck, in bands 6 m wide.
  for (let x = -614; x < -552; x += 6) {
    const r = clipX(deck, x, x + 6), top = Math.max(...[[x, -1470], [x, -1368], [x + 6, -1470], [x + 6, -1368]].map(([a, b]) => h(a, b))) + 0.1
    if (r.length > 2) obstacles.push({ ring: r, top, tread: h })
  }
  // Sail: three long low steps along the whole hypotenuse, then one inclined surface rising to the corner.
  const corner = sail[0], scaled = (f: number) => sail.map(([x, z]): P2 => [corner[0] + (x - corner[0]) * f, corner[1] + (z - corner[1]) * f])
  const steps: [number, number][] = [[1, 0.3], [0.86, 0.6], [0.73, 0.9]]
  steps.forEach(([f, rise], i) => {
    const r = scaled(f), top = (x: number, z: number) => h(x, z) + rise, base = (x: number, z: number) => h(x, z) + (i ? steps[i - 1][1] : 0)
    sheet(k, 'paving', r, top)
    k.walls('white', dense(r, 2.5), base, top)
  })
  const slope = scaled(0.6), foot = steps[2][1], legs = [slope[1], slope[slope.length - 1]]
  const crest = (x: number, z: number) => {
    for (const v of legs) {
      const dx = v[0] - corner[0], dz = v[1] - corner[1], s = ((x - corner[0]) * dx + (z - corner[1]) * dz) / (dx * dx + dz * dz)
      if (s > -1e-6 && s < 1 + 1e-6 && Math.hypot(x - corner[0] - s * dx, z - corner[1] - s * dz) < 0.05) return SAIL_HEIGHT - (SAIL_HEIGHT - foot) * s
    }
    return foot
  }
  for (let i = 1; i < slope.length - 1; i++) k.face('paving', [0, 1, 0], ...[corner, slope[i], slope[i + 1]].map((q): P3 => [q[0], h(...q) + crest(...q), q[1]]))
  k.walls('white', dense(slope, 2.5), (x, z) => h(x, z) + foot, (x, z) => h(x, z) + crest(x, z))
  obstacles.push({ ring: sail, top: h(...corner) + SAIL_HEIGHT + 0.1 })
  // A second raised edge along the north-east side of the deck, a ramp 4 m wide rising 1 m towards the street.
  const E: P2[] = [[-572.6, -1445.1], [-566, -1436], [-562, -1428.5]], I: P2[] = [[-576, -1441.8], [-570.2, -1434.5], [-566.2, -1428.2]]
  const lift = new Map([...E.map(q => [q.join(), 1] as const), ...I.map(q => [q.join(), 0] as const)])
  sheet(k, 'paving', [...E, ...I.slice().reverse()], (x, z) => h(x, z) + (lift.get([x, z].join()) ?? 0))
  for (let i = 1; i < E.length; i++) k.face('wall', [9.1, 0, -6.6], [E[i - 1][0], h(...E[i - 1]), E[i - 1][1]], [E[i][0], h(...E[i]), E[i][1]], [E[i][0], h(...E[i]) + 1, E[i][1]], [E[i - 1][0], h(...E[i - 1]) + 1, E[i - 1][1]])
  k.face('wall', [0, 0, 1], [E[2][0], h(...E[2]), E[2][1]], [E[2][0], h(...E[2]) + 1, E[2][1]], [I[2][0], h(...I[2]), I[2][1]])
  obstacles.push({ ring: [...E, ...I.slice().reverse()], top: h(...E[1]) + 1.1 })
  // Street level apron between the square, the sail and the shops of the Farmacia building, laid on the ground.
  const apron: P2[] = [[-609, -1361.8], [-604.5, -1361.8], [-571.2, -1360.8], [-568.7, -1360], [-563.5, -1355.7], [-553.5, -1376.5], [-566, -1378], [-585.3, -1370], [-605, -1369.4], [-607.5, -1375], [-609, -1375]]
  const cut = (a: P2, b: P2, c: P2, n = 0): P2[][] => {
    const e = [[a, b], [b, c], [c, a]], l = e.map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1])), m = l.indexOf(Math.max(...l))
    if (l[m] < 4.5 || n > 6) return [[a, b, c]]
    const [p, q] = e[m], o = [a, b, c].find(v => v !== p && v !== q)!, mid: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
    return [...cut(p, mid, o, n + 1), ...cut(mid, q, o, n + 1)]
  }
  for (const t of THREE.ShapeUtils.triangulateShape(vec(apron), []))
    for (const tri of cut(...(t.map(i => apron[i]) as [P2, P2, P2]))) k.face('planter', [0, 1, 0], ...tri.map((q): P3 => [q[0], ground(...q) + 0.06, q[1]]))
  // Glass fences: along the west street and east of the sail on the south edge.
  fence(k, [[-612.5, -1464.5], [-606.4, -1392]], h)
  obstacles.push(...fenceObstacles([[-612.5, -1464.5], [-606.4, -1392]], h))
  // Glass parapet visible along the raised east edge behind the Harris islands.
  fence(k, eastParapet, h)
  obstacles.push(...fenceObstacles(eastParapet, h))
  // Stair openings with glass parapets, dark inside.
  for (const [x0, x1, z0, z1] of [[-584, -580.5, -1441, -1433], [-577.5, -574.5, -1394, -1386]]) {
    const r: P2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
    sheet(k, 'steel', r, (x, z) => h(x, z) + 0.02)
    fence(k, [...r, r[0]], h, 1.0)
    obstacles.push({ ring: r, top: h(x0, z0) + 1.1 })
  }
}

export const eastParapet: P2[] = [[-562, -1428.5], [-558.4, -1421.2], [-554.5, -1381.6]]

function clipX(r: P2[], x0: number, x1: number): P2[] {
  const cut = (poly: P2[], keep: (p: P2) => boolean, at: (a: P2, b: P2) => P2) => poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length], a = keep(p), b = keep(q)
    return a && b ? [q] : a ? [at(p, q)] : b ? [at(p, q), q] : []
  })
  const xAt = (x: number) => (p: P2, q: P2): P2 => [x, p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])]
  return cut(cut(r, p => p[0] >= x0, xAt(x0)), p => p[0] <= x1, xAt(x1))
}

/** One tile of 4.8 m: slabs of 0.6 x 1.2 m in running bond with slightly different tones. */
const slabMaps = new Map<string, THREE.CanvasTexture | null>()
function slabs(light: number, joint: number) {
  if (typeof document === 'undefined') return null
  const key = light + ',' + joint
  if (slabMaps.has(key)) return slabMaps.get(key)!
  const canvas = document.createElement('canvas'), pixelSide = side(1024); canvas.width = canvas.height = pixelSide
  const g = canvas.getContext('2d')!, seed = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
  g.scale(pixelSide / 1024, pixelSide / 1024)
  g.fillStyle = `rgb(${joint},${joint - 3},${joint - 7})`; g.fillRect(0, 0, 1024, 1024)
  for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) {
    const l = light - 7 + Math.round(seed(r * 4 + c) * 14), x = c * 256 + (r % 2 ? 128 : 0)
    g.fillStyle = `rgb(${l},${l - 2},${l - 5})`
    for (const dx of [0, -1024]) g.fillRect(x + dx + 2, r * 128 + 2, 252, 124)
  }
  const map = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
  map.userData.local = true
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8
  slabMaps.set(key, map)
  return map
}
const linear = (v: number) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
/** The picture is shared by every paving that differs only in tone: `tone` is what its slabs average, `light` those of the picture. */
function pave(color: number, tone: number, light: number, joint: number) {
  const tint = new THREE.Color(color).multiplyScalar(linear(tone / 255) / linear(light / 255))
  const m = new THREE.MeshLambertMaterial({ color: tint, map: slabs(light, joint) })
  return weather(m, 'render')
}

export function materials() {
  const glass = (color: number, opacity: number) => new THREE.MeshPhongMaterial({ color, specular: 0xaec3c6, shininess: 80, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
  const flat = (c: number) => { const m = paint(c, 'smooth'); m.side = THREE.DoubleSide; return m }
  const band = pave(0xcfc4b3, 224, 230, 196), slate = pave(0x74777b, 214, 214, 150)
  for (const m of [band, slate]) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4 }
  const white = paint(0xf1efe9, 'smooth')
  white.polygonOffset = true; white.polygonOffsetFactor = -1; white.polygonOffsetUnits = -2
  return {
    paving: pave(0xe9e0d2, 230, 230, 196), band, wall: paint(0xcfcac1, 'stone'), white, glass: glass(0xb4cfcb, 0.42), glass2: glass(0x5f9487, 0.62),
    steel: flat(0x232426), corten: flat(0x8a4a2a), seat: flat(0xb5795d), 'seat-joint': flat(0x754b3b), soil: flat(0x514333), planter: slate, green: flat(0x547b3b),
  } as Record<string, THREE.Material>
}
