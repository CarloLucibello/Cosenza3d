import * as THREE from 'three'
import { random } from '../../geo.ts'
import { frame, type P2, type P3 } from '../kit.ts'
import { type Site, slab } from './stazione-casali-comune.ts'

// Goods shed beside the line: roof and loading dock from the 2011 LiDAR, width of the body, gable end and timber brackets from the photo of 8 May 2017.
export const shed = frame(727.37, 197.05, 295.6)
const length = 7.2, body = 3.8, ridgeAt = 260.8, slope = .42, wallTop = ridgeAt - slope * body - .12, swEdge = -7.1, neEdge = 7.1, DOCK = 253.38

export function magazzino(s: Site) {
  const { kit, obstacles, ground, mobile } = s, f = shed, footing = (x: number, z: number) => ground(x, z) - .5, rand = random(1705)
  const walls = f.rect(-length, length, -body, body), out: P3 = [f.p2(-1, 0)[0] - f.p2(0, 0)[0], 0, f.p2(-1, 0)[1] - f.p2(0, 0)[1]], back = out.map(v => -v) as P3
  // Dock a metre high along the line, wider than the shed and longer at both ends.
  const dock = f.rect(-24, 31, -7.2, 3.8)
  kit.walls('concrete', dock, footing, DOCK); kit.cap('earth', dock, DOCK, [walls]); kit.band('concrete', dock, DOCK - .12, DOCK + .03, .04)
  obstacles.push({ ring: dock, top: DOCK, tread: () => DOCK })
  const wall = (a: P2, b: P2) => kit.wall('shedWall', a, b, footing, wallTop, 1)
  wall(walls[1], walls[0]); wall(walls[3], walls[2])
  const at = (v: number, y: number, lift = 0): P3 => f.p3(-length - lift, y, v), face = (m: string, lift: number, ...p: [number, number][]) => kit.face(m, out, ...p.map(([v, y]) => at(v, y, lift)))
  const top = (v: number) => ridgeAt - .14 - slope * Math.abs(v)
  // Gable towards Cosenza Casali: round window, board, wide window with a segmental head.
  const eye = 259.13, r = .5, n = mobile ? 10 : 24, circle = (radius: number): [number, number][] => Array.from({ length: n }, (_, i) => [radius * Math.cos(i / n * 2 * Math.PI), eye + radius * Math.sin(i / n * 2 * Math.PI)])
  const [w, h0, h1] = [1.02, 256.1, 257.28]
  {
    const outline = [[-body, 251.5], [body, 251.5], [body, top(body)], [0, top(0)], [-body, top(-body)]] as [number, number][], holes = [circle(r).reverse(), [[-w, h0], [-w, h1], [w, h1], [w, h0]] as [number, number][]]
    const all = [...outline, ...holes.flat()], v = (l: [number, number][]) => l.map(p => new THREE.Vector2(...p))
    for (const t of THREE.ShapeUtils.triangulateShape(v(outline), holes.map(v))) face('shedWall', 0, ...t.map(i => all[i]))
    kit.face('shedWall', back, f.p3(length, 251.5, -body), f.p3(length, 251.5, body), f.p3(length, top(body), body), f.p3(length, top(0), 0), f.p3(length, top(-body), -body))
  }
  for (let i = 0; i < n; i++) {
    const [a, b] = [circle(r)[i], circle(r)[(i + 1) % n]], [c, d] = [circle(r + .13)[i], circle(r + .13)[(i + 1) % n]]
    face('white', .02, a, b, d, c); kit.face('white', [f.p3(0, 0, -a[0])[0] - f.p3(0, 0, 0)[0], eye - a[1], f.p3(0, 0, -a[0])[2] - f.p3(0, 0, 0)[2]], at(...a, .02), at(...b, .02), at(...b, -.2), at(...a, -.2))
  }
  face('dark', -.2, ...circle(r)); face('beam', -.17, [-.03, eye - r], [.03, eye - r], [.03, eye + r], [-.03, eye + r]); face('beam', -.17, [-r, eye - .03], [r, eye - .03], [r, eye + .03], [-r, eye + .03])
  face('glass', -.2, [-w, h0], [w, h0], [w, h1], [-w, h1])
  for (const [a, b, c, d] of [[-w, -w + .07, h0, h1], [w - .07, w, h0, h1], [-.36, -.31, h0 + .22, h1 - .1], [.31, .36, h0 + .22, h1 - .1], [-w, w, h0, h0 + .22], [-w, w, h1 - .07, h1]]) face('timber', -.16, [a, c], [b, c], [b, d], [a, d])
  // The arch of the frame fills the corners of the opening.
  for (let i = 0; i < 8; i++) { const v = (k: number) => -w + 2 * w * k / 8, y = (k: number) => h1 - .24 + .2 * Math.sqrt(Math.max(0, 1 - (v(k) / w) ** 2)); face('timber', -.15, [v(i), y(i)], [v(i + 1), y(i + 1)], [v(i + 1), h1], [v(i), h1]) }
  for (const v of [-w, w]) kit.face('shedStain', f.p3(0, 0, -v).map((q, i) => q - f.p3(0, 0, 0)[i]) as P3, at(v, h0), at(v, h1), at(v, h1, -.2), at(v, h0, -.2))
  kit.face('white', [0, 1, 0], at(-w, h0), at(w, h0), at(w, h0, -.2), at(-w, h0, -.2)); face('white', .02, [-w - .22, h0 - .1], [w + .22, h0 - .1], [w + .22, h0], [-w - .22, h0])
  if (!mobile) for (let i = 0; i < 46; i++) {
    // Runs under the window and the roof, damp at the foot.
    const low = i % 3, v = low === 2 ? (rand() - .5) * 2 * w : (rand() - .5) * 2 * (body - .3), y = low === 0 ? 253.4 + rand() * .3 : low === 1 ? top(v) - .15 - rand() * .4 : h0 - .1, tall = low === 0 ? .4 + rand() * 1 : .5 + rand() * 1.3, wide = .04 + rand() * (low ? .1 : .5), dir = low ? -1 : 1
    if (low === 1 && Math.abs(v) < 1.2) continue
    face(rand() < .5 ? 'shedStain' : 'patch', .004, [v - wide, y], [v + wide, y], [v + wide * .5, y + dir * tall], [v - wide * .4, y + dir * tall * .9])
  }

  // One roof over the body and the open canopies on both long sides: tiles above, bare timber below.
  const u0 = -length - .3, u1 = length + .3, rise = (v: number) => ridgeAt - slope * Math.abs(v)
  for (const edge of [swEdge, neEdge]) {
    kit.face('roof', [0, 1, 0], f.p3(u0, ridgeAt + .04, 0), f.p3(u1, ridgeAt + .04, 0), f.p3(u1, rise(edge) + .04, edge), f.p3(u0, rise(edge) + .04, edge))
    kit.face('beam', [0, -1, 0], f.p3(u0, ridgeAt - .12, 0), f.p3(u1, ridgeAt - .12, 0), f.p3(u1, rise(edge) - .12, edge), f.p3(u0, rise(edge) - .12, edge))
    const o = f.p2(0, 0), q = f.p2(0, Math.sign(edge)), out: P3 = [q[0] - o[0], 0, q[1] - o[1]]
    kit.face('dark', out, f.p3(u0, rise(edge) - .12, edge), f.p3(u1, rise(edge) - .12, edge), f.p3(u1, rise(edge) + .04, edge), f.p3(u0, rise(edge) + .04, edge))
  }
  // Rafters at both ends and, under the wide eaves, struts from the wall.
  const timber = (p: P3, q: P3, t: number) => { const [a, b] = [new THREE.Vector3(...p), new THREE.Vector3(...q)]; kit.add('timber', new THREE.BoxGeometry(t, a.distanceTo(b), t * 1.3), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1))) }
  for (const u of mobile ? [-length] : [-length - .1, -2.4, 2.4, length + .1]) for (const sign of [-1, 1]) {
    const edge = sign < 0 ? swEdge : neEdge, y = (v: number) => rise(v) - .2
    timber(f.p3(u, y(sign * body), sign * body), f.p3(u, y(edge), edge), .14)
    timber(f.p3(u, wallTop - 1.75, sign * body), f.p3(u, y(edge - sign * 1.3), edge - sign * 1.3), .15)
    if (!mobile) timber(f.p3(u, wallTop - 1.85, sign * body), f.p3(u, y(edge) - .5, edge - sign * .15), .05)
  }
  if (!mobile) {
    for (const sign of [-1, 1]) for (const v of [body + 1.1, body + 2.2]) timber(f.p3(u0, rise(v) - .16, sign * v), f.p3(u1, rise(v) - .16, sign * v), .1)
    // Uneven tiles along the gable, the chimney with its little hood, the bracket of the telephone line.
    for (let v = swEdge; v < neEdge; v += .23) { const p = f.p3(u0 - .02, rise(v) + .07, v); kit.add('roof', new THREE.CylinderGeometry(.06, .075, .3, 6, 1).rotateZ(Math.PI / 2).rotateY((90 - 295.6) * Math.PI / 180), new THREE.Matrix4().makeTranslation(p[0] , p[1] + .02 * Math.sin(v * 9), p[2])) }
    const chimney = (a: number, y0: number, y1: number, m: string) => slab(kit, m, f.rect(6.6 - a, 6.6 + a, 1.9 - a, 1.9 + a), y0, y1)
    chimney(.24, 259.5, 260.95, 'shedStain'); chimney(.29, 260.95, 261.03, 'stain'); for (const [a, b] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) slab(kit, 'stain', f.rect(6.6 + a - .05, 6.6 + a + .05, 1.9 + b - .05, 1.9 + b + .05), 261.03, 261.4); chimney(.3, 261.4, 261.47, 'stain'); chimney(.17, 261.47, 261.6, 'stain')
    timber(at(-1.72, 258.05, .12), at(-1.72, 260.75, .12), .05); for (const y of [258.4, 259.5]) timber(at(-1.72, y, .12), at(-1.72, y - .25, 0), .03); for (const y of [260.4, 260.65]) timber(at(-2.1, y, .12), at(-1.34, y, .12), .035)
  }
  obstacles.push({ ring: walls, top: ridgeAt })
  obstacles.push({ ring: f.rect(u0, u1, swEdge, -body), top: wallTop, overhead: true })
  obstacles.push({ ring: f.rect(u0, u1, body, neEdge), top: wallTop, overhead: true })
}
