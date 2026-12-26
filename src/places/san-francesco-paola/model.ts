import * as THREE from 'three'
import type { Place } from '../../places.ts'
import type { Ground, Obstacle } from '../../geo.ts'
import { surface } from '../../materials.ts'
import { Kit, frame, offset, type P2, type P3 } from './kit.ts'

type Side = 'n' | 's' | 'w' | 'e'
type Box = [number, number, number, number] // x0, x1, z0, z1 (world, north is -z)

const std = (color: number, roughness = 0.92, map: THREE.Texture | null = null) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, map })
const ring = ([x0, x1, z0, z1]: Box): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
/** Subdivided ring, so that foundations follow the slope along long walls. */
const dense = (r: P2[]) => r.flatMap((a, i) => {
  const b = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)
  return Array.from({ length: n }, (_, j): P2 => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n])
})

const OUT: Record<Side, P2> = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }
/** Point on a wall line: s is x for north/south walls, z for east/west ones. */
const on = (side: Side, line: number, s: number): P2 => side === 'n' || side === 's' ? [s, line] : [line, s]

function build(ground: Ground) {
  const k = new Kit(), obstacles: Obstacle[] = []
  const base = (x: number, z: number) => ground(x, z) - 1.3
  const solid = (box: Box, top: number, pad = 0.5) => obstacles.push({ ring: offset(ring(box), pad), top })
  const block = (m: string, box: Box, top: number) => { k.walls(m, dense(ring(box)), base, top); k.cap(m, ring(box), top) }
  const slab = (m: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    k.walls(m, ring([x0, x1, z0, z1]), y0, y1); k.cap(m, ring([x0, x1, z0, z1]), y1); k.cap(m, ring([x0, x1, z0, z1]), y0, [], true)
  }
  /** Flat shape standing out `lift` metres from a wall. */
  const panel = (m: string, side: Side, line: number, s: number, y0: number, w: number, h: number, lift: number, arched = false) =>
    k.panel(m, on(side, line, s - w / 2), on(side, line, s + w / 2), y0, y0 + h, OUT[side], lift, arched ? w / 2 : 0)
  const window = (side: Side, line: number, s: number, y0: number, w: number, h: number, arched = false, frameM = 'trim') => {
    panel(frameM, side, line, s, y0 - 0.2, w + 0.45, h + 0.45, 0.07, arched)
    panel('dark', side, line, s, y0, w, h, 0.13, arched)
  }
  const row = (side: Side, line: number, from: number, to: number, y: number, step: number, w = 1.1, h = 1.8) => {
    const n = Math.max(1, Math.floor((to - from) / step)), pad = (to - from - n * step) / 2
    for (let i = 0; i < n; i++) {
      const s = from + pad + step * (i + 0.5), p = on(side, line, s), o = OUT[side]
      if (y > ground(p[0] + o[0], p[1] + o[1]) + 0.6) window(side, line, s, y, w, h)
    }
  }
  const eaves = (box: Box, y: number, m = 'trim') => k.band(m, ring(box), y - 0.32, y - 0.04, 0.22)

  // Bell tower, flush with the facade on its west side.
  const TW: Box = [80, 85.4, -321.6, -315.8], cx = 82.7, cz = -318.7
  const LOW = 248.3, MID = 256.9, BELL = 258.4, TOP = 262.9, DOME = 263.7
  const inset = (d: number): Box => [TW[0] + d, TW[1] - d, TW[2] + d, TW[3] - d]
  block('stone', TW, MID)
  k.walls('stone', ring(inset(0.3)), MID, TOP); k.cap('stone', ring(inset(0.3)), TOP)
  k.band('trim', dense(ring(TW)), 242.3, 242.9, 0.2)
  k.band('trim', ring(TW), LOW - 0.5, LOW + 0.2, 0.32)
  k.band('trim', ring(TW), MID - 0.6, MID + 0.15, 0.42)
  k.band('trim', ring(inset(0.3)), BELL - 0.35, BELL, 0.28)
  k.band('trim', ring(inset(0.3)), TOP - 0.55, TOP, 0.3)
  k.band('trim', ring(inset(0.3)), TOP + 0.3, DOME, 0.5)
  k.walls('stone', ring(inset(0.3)), TOP, DOME)
  const faces: [Side, number, number, number][] = [['s', TW[3], cx, 1], ['n', TW[2], cx, -1], ['w', TW[0], cz, -1], ['e', TW[1], cz, 1]]
  for (const [side, line, s, dir] of faces) {
    const inner = line - dir * 0.3
    for (const e of [-2.3, 2.3]) {
      panel('trim', side, line, s + e, 242.9, 0.65, LOW - 0.5 - 242.9, 0.09)
      panel('trim', side, line, s + e, LOW + 0.2, 0.65, MID - 0.6 - LOW - 0.2, 0.09)
      panel('trim', side, inner, s + e * 0.84, BELL, 0.45, TOP - 0.55 - BELL, 0.16)
    }
    if (side !== 'e') {
      window(side, line, s, 251, 1.45, 2.9, true)
      panel('trim', side, line, s, 253.95, 2.3, 0.22, 0.2)
    }
    if (side === 's' || side === 'w') {
      window(side, line, s, 244.3, 1.1, 2.2, true)
      panel('trim', side, line, s, 242.95, 2, 0.95, 0.11)
    }
    window(side, inner, s, BELL + 0.25, 1.65, 3.4, true)
  }
  for (const [x, z] of ring(inset(0.3))) {
    const column = new THREE.CylinderGeometry(0.22, 0.26, TOP - 0.55 - BELL, 8)
    k.add('trim', column, new THREE.Matrix4().makeTranslation(x + Math.sign(cx - x) * 0.05, (BELL + TOP - 0.55) / 2, z + Math.sign(cz - z) * 0.05))
  }
  // Iron railing with corner statuettes around the dome.
  const rail = offset(ring(inset(0.3)), 0.3)
  rail.forEach((a, i) => {
    const b = rail[(i + 1) % 4]
    const bar = (y: number) => k.add('iron', new THREE.BoxGeometry(Math.abs(b[0] - a[0]) + 0.08, 0.08, Math.abs(b[1] - a[1]) + 0.08),
      new THREE.Matrix4().makeTranslation((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2))
    bar(DOME + 1.05); bar(DOME + 0.55)
    for (let j = 1; j < 8; j++) k.add('iron', new THREE.BoxGeometry(0.07, 1.05, 0.07),
      new THREE.Matrix4().makeTranslation(a[0] + (b[0] - a[0]) * j / 8, DOME + 0.52, a[1] + (b[1] - a[1]) * j / 8))
    k.add('trim', new THREE.BoxGeometry(0.45, 0.7, 0.45), new THREE.Matrix4().makeTranslation(a[0], DOME + 0.35, a[1]))
    k.add('iron', new THREE.ConeGeometry(0.22, 0.9, 6), new THREE.Matrix4().makeTranslation(a[0], DOME + 1.15, a[1]))
  })
  // Squarish dome: superellipse rings blending into a round top.
  const profile = [[2.3, 0], [2.3, 0.45], [2.15, 1.1], [1.75, 1.75], [1.15, 2.2], [0.5, 2.45]], SIDES = 24
  const loop = ([r, y]: number[]): P3[] => Array.from({ length: SIDES }, (_, i) => {
    const t = i / SIDES * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), q = r / (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (1 / 3.2)
    return [cx + q * c, DOME + y, cz + q * s]
  })
  for (let j = 0; j + 1 < profile.length; j++) {
    const a = loop(profile[j]), b = loop(profile[j + 1])
    for (let i = 0; i < SIDES; i++) {
      const n = (i + 1) % SIDES, t = (i + 0.5) / SIDES * 2 * Math.PI
      k.face('dome', [Math.cos(t), 0.35, Math.sin(t)], a[i], a[n], b[n], b[i])
    }
  }
  for (const t of [0, 1, 2, 3].map(i => i * Math.PI / 2)) profile.slice(0, -1).forEach(([r, y], j) => {
    const [r1, y1] = profile[j + 1]
    const a = new THREE.Vector3(cx + r * Math.cos(t), DOME + y, cz + r * Math.sin(t)), b = new THREE.Vector3(cx + r1 * Math.cos(t), DOME + y1, cz + r1 * Math.sin(t))
    const d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
    k.add('iron', new THREE.CylinderGeometry(0.07, 0.07, d.length(), 5), new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)))
  })
  const up = (g: THREE.BufferGeometry, m: string, y: number, dx = 0) => k.add(m, g, new THREE.Matrix4().makeTranslation(cx + dx, y, cz))
  up(new THREE.CylinderGeometry(0.45, 0.6, 0.7, 8), 'trim', DOME + 2.65)
  up(new THREE.CylinderGeometry(0.68, 0.5, 0.2, 8), 'trim', DOME + 3.1)
  up(new THREE.CylinderGeometry(0.16, 0.34, 0.65, 8), 'trim', DOME + 3.5)
  up(new THREE.SphereGeometry(0.4, 10, 8), 'dome', DOME + 4.15)
  up(new THREE.BoxGeometry(0.1, 1.8, 0.1), 'iron', DOME + 5.35)
  up(new THREE.BoxGeometry(0.8, 0.1, 0.1), 'iron', DOME + 5.8)
  up(new THREE.BoxGeometry(0.7, 0.35, 0.05), 'iron', DOME + 4.95, -0.38)
  solid(TW, DOME + 1.6, 0.8)
  obstacles.push({ ring: ring(inset(1.6)), top: DOME + 6.3 })

  // Facade: two orders and a flat attic hiding the nave roof.
  const FZ = -315.8, FX = 92.4, DOOR = ground(FX, FZ + 0.6)
  const FA: Box = [85.4, 99.4, -317.2, FZ]
  block('stone', FA, 260.2)
  solid(FA, 261, 0.9)
  const course = (y0: number, y1: number, d: number) => slab('trim', 85.4, 99.4 + d, y0, y1, FZ - 0.2, FZ + d)
  course(248.3, 248.65, 0.45); course(249.6, 250.15, 0.7)
  course(258.3, 258.6, 0.35); course(259.7, 260.1, 0.55)
  slab('trim', 85.4, 100.1, 260.1, 260.55, -317.4, FZ + 0.75)
  slab('stone', 85.6, 99.2, 260.55, 261, -317, FZ + 0.1)
  for (let x = 85.9; x < 99.3; x += 1.25) slab('trim', x, x + 0.3, 248.65, 249.6, FZ - 0.1, FZ + 0.16)
  for (const x of [86.05, 89.7, 95.1, 98.75]) {
    slab('trim', x - 0.6, x + 0.6, ground(x, FZ + 0.5) - 1, DOOR + 0.9, FZ - 0.2, FZ + 0.48)
    slab('trim', x - 0.45, x + 0.45, DOOR + 0.9, 247.85, FZ - 0.2, FZ + 0.3)
    slab('trim', x - 0.6, x + 0.6, 247.85, 248.3, FZ - 0.2, FZ + 0.42)
    slab('trim', x - 0.55, x + 0.55, 250.15, 250.9, FZ - 0.2, FZ + 0.36)
    slab('trim', x - 0.36, x + 0.36, 250.9, 257.85, FZ - 0.2, FZ + 0.22)
    slab('trim', x - 0.55, x + 0.55, 257.85, 258.3, FZ - 0.2, FZ + 0.32)
  }
  for (const x of [87.9, 96.9]) {
    window('s', FZ, x, 244, 1.45, 2.7, true); panel('niche', 's', FZ, x, 244, 1.45, 2.7, 0.16, true)
    panel('trim', 's', FZ, x, 251.8, 2.2, 4.8, 0.07, true); panel('niche', 's', FZ, x, 252.1, 1.6, 4.15, 0.13, true)
  }
  panel('trim', 's', FZ, FX, DOOR, 3.2, 248.2 - DOOR, 0.07, true)
  panel('dome', 's', FZ, FX, DOOR, 2.5, 4.1, 0.13)
  panel('niche', 's', FZ, FX, DOOR + 4.55, 2.4, 1.35, 0.13, true)
  window('s', FZ, FX, 251.9, 2.15, 4.3)
  panel('trim', 's', FZ, FX, 256.65, 2.9, 0.25, 0.22)
  const disc = (r: number, m: string, z: number) => k.add(m, new THREE.CircleGeometry(r, 14), new THREE.Matrix4().makeTranslation(FX, 257.6, z))
  disc(0.72, 'trim', FZ + 0.1); disc(0.42, 'niche', FZ + 0.16)
  // Steps below the tower, where the ground drops towards the road.
  for (let i = 0; i < 3; i++) slab('flat', 80 - i * 0.35, 85.4, base(80, FZ + 1), ground(82.7, FZ + 1) + 0.55 - i * 0.18, FZ, FZ + 0.7 + i * 0.4)
  solid([80, 85.4, FZ + 0.5, FZ + 1.6], ground(86.2, FZ + 2.4) + 0.3, 0.8)

  // Nave with clerestory windows above the west chapels.
  const NV: Box = [85.4, 99.4, -347, -317.2], NEAVE = 257.2, NRIDGE = 259.9
  block('white', NV, NEAVE)
  k.roof('coppi', 'white', frame(FX, FZ, 0), [1.2, 31.2, -7, 7], NEAVE, NRIDGE, { over: 0.45 })
  eaves([85.4, 99.4, -347, -317.2], NEAVE)
  solid(NV, NRIDGE)
  for (const z of [-326, -331.8, -337.6, -343.4]) {
    window('w', 85.4, z, 253.1, 1.5, 2.9, true)
    window('e', 99.4, z, 253.1, 1.5, 2.9, true)
  }
  // Chapels and later houses along the road, under a single lean-to roof.
  const AI: Box = [80, 85.4, -347, -321.6], AE = 249.9, AT = 252.2
  k.walls('plaster', dense(ring(AI)), base, AE)
  k.roof('coppi', 'plaster', frame(85.4, -321.6, 0), [0.35, 25.05, -5.4, 0], AE, AT, { ridgeV: 0, over: 0.35 })
  k.face('plaster', [0, 0, 1], [80, AE, -321.6], [85.4, AE, -321.6], [85.4, AT, -321.6])
  k.face('plaster', [0, 0, -1], [80, AE, -347], [85.4, AE, -347], [85.4, AT, -347])
  k.face('plaster', [1, 0, 0], [85.4, AE, -347], [85.4, AT, -347], [85.4, AT, -321.6], [85.4, AE, -321.6])
  solid(AI, AT)
  for (const z of [-323.5, -329.5, -333]) panel('trim', 'w', 80, z, base(80, z) + 1.3, 0.55, AE - base(80, z) - 1.6, 0.09)
  eaves(AI, AE)
  for (const z of [-326.5, -337, -341, -345]) window('w', 80, z, 246.6, 0.9, 1.5)
  for (const z of [-331.2, -337, -341, -345]) window('w', 80, z, 242.9, 0.9, 1.5)
  k.add('dark', new THREE.CircleGeometry(0.55, 12), new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(79.86, 248.4, -323.8))
  panel('dome', 'w', 80, -326.5, ground(79.6, -326.5), 1.3, 2.7, 0.13, true)

  // Tall north block with a hipped roof.
  const NB: Box = [83.4, 99.6, -363, -347], PE = 255.6
  block('niche', NB, PE)
  k.roof('coppi', 'niche', frame(91.5, -347, 0), [0, 16, -8.1, 8.1], PE, 259, { hip0: 6.5, hip1: 8, over: 0.5 })
  eaves(NB, PE)
  solid(NB, 259, 0.6)
  for (const y of [241.2, 245, 249, 252.4]) {
    row('w', 83.4, -362.5, -347.5, y, 3.7)
    row('n', -363, 84, 99, y, 3.7)
  }
  row('e', 99.6, -362.8, -357.3, 252.4, 2.7)
  const terrace: Box = [83.4, 99.9, -367.2, -363]
  block('plaster', terrace, 245.2); k.cap('flat', offset(ring(terrace), -0.3), 245.25)
  k.band('trim', ring(terrace), 244.9, 245.4, 0.12)
  row('w', 83.4, -367, -363.2, 241.6, 3); row('n', -367.2, 84, 99.5, 241.6, 3.6)
  solid(terrace, 245.5)

  // Former convent, now State Archive: north and east wings around the cloister.
  const NW: Box = [99.6, 145.4, -356.6, -343.4], WE = 256.6
  block('plaster', NW, WE)
  k.roof('coppi', 'plaster', frame(99.6, -350, 90), [-4, 45.8, -6.6, 6.6], WE, 259.1, { hip1: 6, over: 0.45 })
  eaves(NW, WE)
  solid(NW, 259.1)
  const loggia: Box = [99.6, 145.4, -359.8, -356.6]
  block('plaster', loggia, 253.4); k.cap('flat', ring(loggia), 253.45)
  k.band('trim', ring(loggia), 253.1, 253.6, 0.12)
  solid(loggia, 253.7)
  for (const y of [244.6, 248.6, 253.6]) {
    row('s', -343.4, 102, 124, y, 3.6)
    if (y < 253) row('n', -359.8, 100, 145, y, 3.6)
  }
  row('n', -356.6, 100, 142, 254.2, 3.6, 1, 1.5)
  row('e', 145.4, -359.5, -357, 250.5, 2.4); row('e', 145.4, -356, -351, 252.6, 2.4)

  const EW: Box = [125.6, 142.3, -343.4, -310.2], EE = 257.6
  block('plaster', EW, EE)
  k.roof('coppi', 'plaster', frame(134, -310.2, 0), [0.45, 39.8, -8.4, 8.3], EE, 260, { hip1: 5, over: 0.45 })
  eaves(EW, EE)
  solid([125.6, 142.3, -350, -310.2], 260)
  for (const y of [249.2, 254]) {
    row('w', 125.6, -343, -318, y, 3.8)
    row('e', 142.3, -343, -309.5, y, 3.8)
    row('s', -310.2, 127.5, 141, y, 3.6)
  }

  // Cloister: west and south walks, flat greenish annex and arcades.
  const walkW: Box = [99.4, 102.3, -343.4, -322], walkS: Box = [102.3, 125.6, -322.4, -317]
  block('plaster', walkW, 251.2)
  k.roof('coppi', 'plaster', frame(99.4, -322, 0), [0.4, 21, 0, 2.9], 251.3, 252.7, { ridgeV: 0, over: 0.3 })
  solid(walkW, 252.9, 0.4)
  block('plaster', walkS, 251)
  k.roof('coppi', 'plaster', frame(102.3, -317, 90), [0.4, 22.9, -5.4, 0], 251.1, 252.9, { ridgeV: 0, over: 0.3 })
  solid(walkS, 253)
  const flat: Box = [102.3, 109.6, -341, -324.5]
  block('plaster', flat, 249.4); k.cap('flat', ring(flat), 249.45)
  k.band('trim', ring(flat), 249.15, 249.6, 0.12)
  solid(flat, 249.7, 0.3)
  for (let x = 110.8; x < 124.5; x += 2.8) {
    panel('dark', 's', -343.4, x, ground(x, -343), 2, 3.2, 0.12, true)
    panel('dark', 'n', -322.4, x, ground(x, -323), 2, 3.2, 0.12, true)
  }
  for (let z = -340.5; z < -324; z += 2.9) panel('dark', 'w', 125.6, z, ground(125, z), 2, 3.2, 0.12, true)
  row('e', 109.6, -340.5, -325, 246.3, 3, 1, 1.6)

  // Entrance wall of the Archive, between the church and SS. Salvatore.
  const GATE: Box = [99.4, 105.2, -322, -317], gy = ground(102.2, -316.6)
  block('niche', GATE, 254.6)
  k.band('trim', ring(GATE), 254.3, 254.65, 0.12)
  panel('trim', 's', -317, 102.2, gy, 3.3, 5.4, 0.07, true); panel('dome', 's', -317, 102.2, gy, 2.4, 4.9, 0.13, true)
  window('s', -317, 102.2, gy + 7.2, 1.2, 2)
  solid(GATE, 254.8, 0.3)

  // SS. Salvatore: gabled hall with its carved portal facing west.
  const SS: Box = [105.2, 126, -317, -308.2], SE = 255.2
  block('plaster', SS, SE)
  k.roof('coppi', 'plaster', frame(105.2, -312.6, 90), [0, 20.8, -4.4, 4.4], SE, 257.9, { over: 0.4 })
  eaves(SS, SE)
  solid(SS, 257.9, 0.6)
  const sy = ground(104.6, -312.6)
  panel('trim', 'w', 105.2, -312.6, sy, 4, 5.6, 0.08, true)
  panel('dome', 'w', 105.2, -312.6, sy, 2.2, 4.2, 0.15, true)
  panel('trim', 'w', 105.2, -312.6, sy + 5.6, 4.6, 0.4, 0.3)
  window('w', 105.2, -312.6, sy + 6.6, 1.6, 2.2, true)
  for (const z of [-314.7, -310.5]) window('w', 105.2, z, 252.2, 0.8, 1.6, true)
  row('s', -308.2, 106, 125, 251.9, 3.1, 1, 1.7)
  row('s', -308.2, 106, 125, 248.3, 3.1, 1, 1.4)
  row('n', -317, 106, 125, 253, 3.6, 1, 1.4)

  return {
    object: k.build({
      stone: std(0xf3d8a6, 0.92, surface('stone')), trim: std(0xf0ddb8), niche: std(0xc9ab80), white: std(0xe9ddc2),
      plaster: std(0xe6d2ac), coppi: std(0xe9a878, 0.92, surface('roof')), dark: std(0x4a4038, 0.85),
      dome: std(0x735a47, 0.85), iron: std(0x3d3732, 0.85), flat: std(0xaaa996),
    }),
    obstacles,
  }
}

export default {
  name: 'san-francesco-paola',
  replace: ['9ad9ec5d3f2445cb-1', '9ad9ec5d3f2445cb-2', '9ad9ec5d3f2445cb-3'],
  build,
} satisfies Place
