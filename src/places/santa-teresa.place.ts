import * as THREE from 'three'
import type { Ground, Obstacle } from '../geo.ts'
import type { BuildingPart } from '../buildings.ts'
import type { Place } from '../places.ts'
import { lift, planeHeight, roofBreaks, roofTriangles, type Plane } from '../roofs.ts'
import { weather } from '../materials.ts'
import { frame, Kit, offset, paint, type Frame, type P2, type P3 } from './kit.ts'

const ids = ['e9560df3869547a5-0', 'e9560df3869547a5-1', 'e9560df3869547a5-2']
const facadeX = (z: number) => -709.03 + .045 * (z + 991)
/** Height of the thresholds over the landing: a plinth with three steps in front of each door. */
const landing = .45, doors = [[.1, 2.65], [9, 1.5], [-9, 1.5]], plinths = [[13.35, 10.5], [7.5, 2.75], [-2.55, -7.5], [-10.5, -13.35]]

/**
 * The front, in metres from its axis (v, positive to the left of who looks at it), from the threshold (h) and outwards (u).
 * Widths and heights were read on the 2017 photograph, scaled on the LiDAR width of the front; depths are estimates.
 */
function facade(k: Kit, f: Frame, y: number, summit: number) {
  type VH = [number, number]
  const top = summit - y, inset = -.35, foot = -landing - .05
  const [o, east, left] = [f.p3(0, 0, 0), f.p3(1, 0, 0), f.p3(0, 0, 1)]
  const out = (u: number, v: number, h: number): P3 => [(east[0] - o[0]) * u + (left[0] - o[0]) * v, h, (east[2] - o[2]) * u + (left[2] - o[2]) * v]
  const at = (u: number, [v, h]: VH) => f.p3(u, y + h, v)
  const sheet = (m: string, u: number, ring: VH[], holes: VH[][] = [], side = 1) => {
    const all = [...ring, ...holes.flat()], v2 = (r: VH[]) => r.map(p => new THREE.Vector2(...p))
    for (const t of THREE.ShapeUtils.triangulateShape(v2(ring), holes.map(v2))) k.face(m, out(side, 0, 0), ...t.map(i => at(u, all[i])))
  }
  /** The thickness of an opening, seen from inside it. */
  const reveal = (m: string, path: VH[], u0: number, u1: number, centre: VH, sign = 1) => {
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]]
      k.face(m, out(0, sign * (centre[0] - (a[0] + b[0]) / 2), sign * (centre[1] - (a[1] + b[1]) / 2)), at(u0, a), at(u0, b), at(u1, b), at(u1, a))
    }
  }
  const rect = (a: number, b: number, h0: number, h1: number): VH[] => [[a, h0], [a, h1], [b, h1], [b, h0]]
  const arch = (c: number, r: number, h0: number, h1: number, n: number): VH[] =>
    [[c + r, h0], ...Array.from({ length: n + 1 }, (_, i): VH => [c + r * Math.cos(Math.PI * i / n), h1 - r + r * Math.sin(Math.PI * i / n)]), [c - r, h0]]
  const block = (m: string, a: number, b: number, h0: number, h1: number, u0: number, u1: number, ends = true) => {
    sheet(m, u1, rect(a, b, h0, h1))
    for (const [v, s] of [[a, a < b ? -1 : 1], [b, a < b ? 1 : -1]]) k.face(m, out(0, s, 0), at(u0, [v, h0]), at(u1, [v, h0]), at(u1, [v, h1]), at(u0, [v, h1]))
    if (ends) for (const [h, d] of [[h0, -1], [h1, 1]]) k.face(m, [0, d, 0], at(u0, [a, h]), at(u1, [a, h]), at(u1, [b, h]), at(u0, [b, h]))
  }
  const archivolt = (c: number, r: number, h1: number, wide: number, u: number, n: number) => {
    const inner = arch(c, r, 0, h1, n).slice(1, -1), outer = arch(c, r + wide, 0, h1 + wide, n).slice(1, -1)
    for (let i = 1; i < inner.length; i++) sheet('course', u, [inner[i - 1], outer[i - 1], outer[i], inner[i]])
  }
  const balusters = (a: number, b: number, h0: number, h1: number, u: number) => {
    const n = Math.round((b - a) / .36)
    block('stone', a, b, h1 - .13, h1, u - .1, u + .1)
    block('stone', a, b, h0, h0 + .1, u - .1, u + .1)
    for (let i = 0; i <= n; i++) {
      const v = a + .07 + (b - a - .14) * i / n
      block('stone', v - .06, v + .06, h0 + .1, h1 - .13, u - .06, u + .06, false)
    }
  }

  // Central body, with the parapets that rise at its sides, cut by the great arch.
  const bodyTop = 21.05, great = arch(.1, 3.85, foot, 16.25, 18)
  sheet('brick', 0, [[6.5, foot], [6.5, 22.2], [4.65, 22.2], [4.65, bodyTop], [-4.65, bodyTop], [-4.65, 22.2], [-6.5, 22.2], [-6.5, foot], ...great.slice().reverse()])
  reveal('brick', great, 0, -1.5, [.1, 6])
  archivolt(.1, 3.85, 16.25, .5, .03, 18)
  k.face('brick', [0, 1, 0], at(0, [4.65, bodyTop]), at(-.7, [4.65, bodyTop]), at(-.7, [-4.65, bodyTop]), at(0, [-4.65, bodyTop]))
  balusters(-4.65, 4.65, bodyTop, 22.5, -.3)

  // Stained glass between slender piers.
  const crown = (v: number, r = 3.85) => 12.4 + Math.sqrt(Math.max(0, r * r - (v - .1) ** 2))
  sheet('glass', -1.5, arch(.1, 3.85, 8, 16.25, 18))
  const bays = 9, wide = 7.7 / bays
  for (let i = 0; i < bays; i++) {
    const a = -3.75 + i * wide, b = a + wide
    if (i) block('mullion', a - .13, a + .13, 8, crown(a) - .05, -1.5, -1.12)
    const high = Math.min(crown(a + .2), crown(b - .2)) - .2
    for (let j = 0, h = 8.2; h + 1.1 < high; j++, h += 1.2) {
      const c = (a + b) / 2, m = ['amber', 'rust', 'olive', 'amber', 'glass'][(i * 3 + j * 2 + (i * j) % 3) % 5]
      if (m !== 'glass') sheet(m, -1.47, [[c - .22, h + .2], [c, h], [c + .22, h + .2], [c + .22, h + .85], [c, h + 1.05], [c - .22, h + .85]])
    }
  }

  /** A door in its frame of dark red stone, with the bronze panels in relief. */
  const door = (c: number, half: number, high: number, u: number, columns: number[], rows: number[]) => {
    const w = .42, inside = rect(c - half, c + half, foot, high)
    sheet('porphyry', u + .12, [[c - half - w, foot], [c - half - w, high + w], [c + half + w, high + w], [c + half + w, foot], [c + half, foot], [c + half, high], [c - half, high], [c - half, foot]])
    reveal('porphyry', inside, u + .12, u - .4, [c, high / 2])
    reveal('porphyry', rect(c - half - w, c + half + w, foot, high + w), u, u + .12, [c, high / 2], -1)
    sheet('bronze', u - .4, inside)
    for (let i = 1; i < columns.length; i++) for (let j = 1; j < rows.length; j++)
      block('relief', c + columns[i - 1] + .07, c + columns[i] - .07, rows[j - 1] + .08, rows[j] - .08, u - .4, u - .34)
    k.face('stone', [0, 1, 0], at(.12, [c - half - 1.2, 0]), at(.12, [c + half + 1.2, 0]), at(u - .4, [c + half + 1.2, 0]), at(u - .4, [c - half - 1.2, 0]))
  }

  // Pink stone portal with its steep gable, the statue on a corbel and a row of dark inserts.
  const face = -.35, gable: VH[] = [[3.95, 8.2], [2.27, 8.2], [.1, 11.9], [-2.07, 8.2], [-3.75, 8.2]]
  const opening = rect(.1 - 1.93, .1 + 1.93, foot, 6.2)
  sheet('pink', face, [[3.95, foot], ...gable, [-3.75, foot], ...opening])
  for (let i = 1; i < gable.length; i++) {
    const [a, b] = [gable[i - 1], gable[i]]
    k.face('pink', [0, 1, 0], at(face, a), at(face, b), at(-1.5, b), at(-1.5, a))
    const low = (p: VH, d = .2): VH => [p[0], p[1] - (Math.abs(a[1] - b[1]) > .1 ? d * 1.95 : d)]
    sheet('moulding', face + .1, [a, b, low(b), low(a)])
    k.face('moulding', [0, 1, 0], at(face, a), at(face, b), at(face + .1, b), at(face + .1, a))
  }
  for (const v of [-2.55, 2.75]) sheet('moulding', face + .03, rect(v - .05, v + .05, foot, 8))
  for (let i = -4; i <= 4; i++) sheet('porphyry', face + .02, rect(.1 + i * .54 - .13, .1 + i * .54 + .13, 6.9, 7.4))
  door(.1, 1.93, 6.2, face, [-1.93, -.98, 0, .98, 1.93], [0, 2, 4.05, 6.2])
  block('moulding', -.2, .4, 7.75, 8.5, face, face + .45)
  const solid = (g: THREE.BufferGeometry, h: number, scale: P3 = [1, 1, 1]) => k.add('marble', g.scale(...scale), f.matrix(face + .24, y + h, .1))
  solid(new THREE.CylinderGeometry(.24, .32, 1.5, 8), 9.25, [.9, 1, .9])
  solid(new THREE.SphereGeometry(.18, 8, 6), 10.15)

  // Pale plinth between the short flights that lead to the doors.
  for (const [a, b] of plinths) block('plinth', a, b, foot, .02, -.4, 1.2)
  for (const [c, w] of doors) for (const [i, u] of [.5, .85, 1.2].entries()) {
    const h = -i * landing / 3
    sheet('riser', u, rect(c - w, c + w, h - landing / 3, h))
    k.face('stone', [0, 1, 0], at(i ? u - .35 : -.4, [c - w, h]), at(u, [c - w, h]), at(u, [c + w, h]), at(i ? u - .35 : -.4, [c + w, h]))
  }

  for (const s of [1, -1]) {
    const c = 9 * s, side = arch(c, 1.815, foot, 7.46, 12)
    const lights = [-1.72, 0, 1.72].map(d => arch(c + d, .62, 20.8, 29.4, 8))
    // Tower: a core with openings in the front and in the back, and piers at the corners.
    const [near, far, inner, outer] = [inset, -8.05, 5.2 * s, 13.02 * s]
    const panel: VH[] = [[6.5 * s, foot], [6.5 * s, 22.2], [inner, 22.2], [inner, top], [outer, top], [outer, foot], ...(s > 0 ? side : side.slice().reverse())]
    sheet('brick', near, panel, lights)
    sheet('brick', far, rect(inner, outer, 14, top), lights, -1)
    for (const [v, d] of [[inner, -s], [outer, s]]) k.face('brick', out(0, d, 0), at(near, [v, foot]), at(far, [v, foot]), at(far, [v, top]), at(near, [v, top]))
    k.face('roof', [0, 1, 0], at(near, [inner, top]), at(near, [outer, top]), at(far, [outer, top]), at(far, [inner, top]))
    const cope = [[near, .05], [far, -.05]]
    for (const [u, d] of cope) sheet('course', u + d, rect(inner - .05 * s, outer + .05 * s, top - .5, top + .04), [], Math.sign(d))
    for (const [v, d] of [[inner - .05 * s, -s], [outer + .05 * s, s]]) k.face('course', out(0, d, 0), at(near + .05, [v, top - .5]), at(far - .05, [v, top - .5]), at(far - .05, [v, top + .04]), at(near + .05, [v, top + .04]))
    const pierTop = 30.1
    for (const [a, b] of [[4.85 * s, 6.5 * s], [11.47 * s, 13.37 * s]]) for (const [u0, u1] of [[-1.9, 0], [-8.4, -6.5]]) {
      const h0 = u1 ? 14 : a === 4.85 * s ? 21.8 : foot
      sheet('brick', u1, rect(a, b, h0, pierTop))
      sheet('brick', u0, rect(a, b, h0, pierTop), [], -1)
      for (const [v, d] of [[a, -s], [b, s]]) k.face('brick', out(0, d, 0), at(u0, [v, h0]), at(u1, [v, h0]), at(u1, [v, pierTop]), at(u0, [v, pierTop]))
      k.face('course', [0, 1, 0], at(u0, [a, pierTop]), at(u1, [a, pierTop]), at(u1, [b, pierTop]), at(u0, [b, pierTop]))
    }
    // The body stands in front of the towers.
    k.face('brick', out(0, s, 0), at(0, [6.5 * s, foot]), at(near, [6.5 * s, foot]), at(near, [6.5 * s, 22.2]), at(0, [6.5 * s, 22.2]))
    k.face('course', [0, 1, 0], at(0, [4.65 * s, 22.2]), at(-1.9, [4.65 * s, 22.2]), at(-1.9, [6.5 * s, 22.2]), at(0, [6.5 * s, 22.2]))
    k.face('brick', out(0, -s, 0), at(0, [4.65 * s, bodyTop]), at(-1.9, [4.65 * s, bodyTop]), at(-1.9, [4.65 * s, 22.2]), at(0, [4.65 * s, 22.2]))
    // Bell chamber, open to the sky behind.
    const [a, b, u0, u1] = [5.9 * s, 12.32 * s, far + .7, near - .7], room = rect(a, b, 20.8, 30)
    sheet('inside', u1, room, lights, -1)
    sheet('inside', u0, room, lights)
    for (const [v, d] of [[a, s], [b, -s]]) k.face('inside', out(0, d, 0), at(u0, [v, 20.8]), at(u1, [v, 20.8]), at(u1, [v, 30]), at(u0, [v, 30]))
    k.face('inside', [0, 1, 0], at(u0, [a, 20.8]), at(u1, [a, 20.8]), at(u1, [b, 20.8]), at(u0, [b, 20.8]))
    k.face('inside', [0, -1, 0], at(u0, [a, 30]), at(u1, [a, 30]), at(u1, [b, 30]), at(u0, [b, 30]))
    for (const d of [-1.72, 0, 1.72]) {
      const light = arch(c + d, .62, 20.8, 29.4, 8)
      for (const [u, t] of [[near, near - .7], [far, far + .7]]) reveal('brick', [...light, light[0]], u, t, [c + d, 25])
      balusters(c + d - .62, c + d + .62, 20.8, 22.17, near - .25)
    }
    // Side entrance under its arch.
    reveal('brick', side, near, near - .6, [c, 4])
    archivolt(c, 1.815, 7.46, .4, near + .03, 12)
    const wall = near - .6
    sheet('pink', wall, [...side, ...rect(c - 1.06, c + 1.06, foot, 4.05)])
    door(c, 1.06, 4.05, wall, [-1.06, 0, 1.06], [0, 1.05, 2.05, 3.05, 4.05])
    sheet('bronze', wall + .06, [[c - .3, 5.3], [c, 5.05], [c + .3, 5.3], [c + .3, 5.9], [c, 6.12], [c - .3, 5.9]])
  }
}

function build(ground: Ground, buildings: BuildingPart[]) {
  const k = new Kit(), obstacles: Obstacle[] = []
  const replacement = buildings.filter(b => ids.includes(b.id.split(':')[0]))
  for (const b of replacement) {
    const bottom = Math.min(...b.ring.map(p => ground(...p))) - 0.25
    const outline = offset(b.ring, 0.28)
    const holes = b.holes?.map(h => offset(h, -0.28))
    const [[x0, z0]] = b.ring
    const eave = b.roof?.length
      ? Math.min(...b.ring.map(p => lift(b.roof!, [p[0] - x0, p[1] - z0])))
      : Math.max(...b.ring.map(p => ground(...p))) + b.h
    const planes: Plane[] = b.roof?.length ? b.roof.map(([a,c,d])=>[a,c,d-a*x0-c*z0-eave]) : [[0,0,0]]
    const roofs = roofTriangles(outline, holes ?? [], planes)
    const top = roofs.length ? Math.max(...roofs.flatMap(({ plane, triangle }) => triangle.map(p => eave + planeHeight(plane, p)))) : eave
    const dense=(ring:P2[])=>ring.flatMap((p,i)=>{
      const q=ring[(i+1)%ring.length]
      return roofBreaks(p,q,planes).slice(0,-1).map((t):P2=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])
    })
    const height=(x:number,z:number)=>eave+lift(planes,[x,z])
    // The front has walls of its own, and the towers are all part of it.
    if (!b.id.startsWith(ids[1]) && !b.id.startsWith(ids[2])) {
      const front = (p: P2) => p[0] > facadeX(p[1]) - .8, ring = dense(outline), turn = Math.sign(THREE.ShapeUtils.area(ring.map(p => new THREE.Vector2(...p))))
      ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; if (!front(p) || !front(q)) k.wall('brick', p, q, bottom, height, turn) })
    } else { obstacles.push({ ring: outline, holes, top }); continue }
    for (const hole of holes ?? []) k.walls('brick', dense(hole), bottom, height, true)
    if (roofs.length) for (const { plane, triangle } of roofs)
      k.face('roof', [0, 1, 0], ...triangle.map(([x, z]) => [x, eave + planeHeight(plane, [x, z]), z] as [number, number, number]))
    else k.cap('roof', outline, top, holes ?? [])
    obstacles.push({ ring: outline, holes, top })
  }

  // Twelve broad risers follow the slope of the LiDAR from the square to a deep landing.
  const z0 = -978.3, z1 = -1007.8, count = 12, run = .9, deep = 4.4, end = deep + (count - 1) * run
  const zs = Array.from({ length: 75 }, (_, j) => z0 + (z1 - z0) * j / 74)
  const at = (z: number, d: number): P2 => [facadeX(z) + d, z]
  const highest = (...ds: number[]) => Math.max(...zs.flatMap(z => ds.map(d => ground(...at(z, d)))))
  const level = highest(0, 1, 2, 3, 4, deep) + .05, toe = highest(end)
  const levels: number[] = []
  for (let i = 0; i < count; i++) {
    const s = i < count - 1 ? end - (i + 1) * run : 0, t = i < count - 1 ? s + run : deep
    const y = i < count - 1 ? Math.max(toe + (level - toe) * (i + 1) / count, highest(s, s + run / 2, t) + .03) : level
    const ring = [at(z0, s), at(z0, t), at(z1, t), at(z1, s)]
    k.walls('riser', [...zs.map(z => at(z, s)), ...zs.slice().reverse().map(z => at(z, t))], (x, z) => ground(x, z) - .2, () => y)
    k.cap('stone', ring, y)
    obstacles.push({ ring, top: y, tread: true })
    levels.push(y)
  }
  // Low walls that close the stair at its ends, sloping with it.
  for (const [a, b] of [[z0, z0 + .35], [z1 - .35, z1]]) {
    const top = (x: number, z: number) => {
      const t = Math.max(0, (x - facadeX(z) - deep) / (end + .3 - deep))
      return level + .45 + (levels[0] - level) * t
    }
    const cuts = [0, deep, end + .3], ring = [...cuts.map(d => at(a, d)), ...cuts.slice().reverse().map(d => at(b, d))]
    k.walls('plinth', ring, (x, z) => ground(x, z) - .2, top)
    for (let i = 1; i < cuts.length; i++) {
      const p = (z: number, d: number): P3 => { const [x] = at(z, d); return [x, top(x, z), z] }
      k.face('plinth', [0, 1, 0], p(a, cuts[i - 1]), p(a, cuts[i]), p(b, cuts[i]), p(b, cuts[i - 1]))
      const part = [at(a, cuts[i - 1]), at(a, cuts[i]), at(b, cuts[i]), at(b, cuts[i - 1])]
      obstacles.push({ ring: part, top: Math.max(...part.map(p => top(...p))) })
    }
  }

  const f = frame(facadeX(-993.2), -993.2, 87.42), threshold = level + landing
  facade(k, f, threshold, 280.1)
  for (const [c, w] of doors) for (const [i, u] of [.5, .85, 1.2].entries())
    obstacles.push({ ring: f.rect(-.4, u, c - w, c + w), top: threshold - i * landing / 3, tread: true })
  for (const [a, b] of plinths) obstacles.push({ ring: f.rect(-.4, 1.2, b, a), top: threshold + .02 })

  const object = k.build({
    brick: weather(new THREE.MeshLambertMaterial({ color: 0x927255 }), 'courses'), course: paint(0x86684e, 'smooth'),
    inside: paint(0x5a3e2c, 'smooth'), stone: paint(0xa9a59a, 'smooth'), riser: paint(0x928e83, 'smooth'), plinth: paint(0xbdb9ae, 'smooth'), roof: paint(0x65594d, 'roof'),
    pink: paint(0xa18f8b, 'smooth'), moulding: paint(0xac9b96, 'smooth'), porphyry: paint(0x70524c, 'smooth'), marble: paint(0xdcdad4, 'smooth'),
    bronze: paint(0x353a3d, 'smooth'), relief: paint(0x434a4d, 'smooth'), mullion: paint(0x69726f, 'smooth'),
    glass: paint(0x33271b, 'smooth'), amber: paint(0x6b5230, 'smooth'), rust: paint(0x5a3626, 'smooth'), olive: paint(0x575039, 'smooth'),
  })
  return { object, obstacles }
}

export default { name: 'santa-teresa', replace: ids, build } satisfies Place
