import * as THREE from 'three'
import type { Block, Palazzo } from '../corso/types.ts'
import { random, type Ground, type Obstacle, type Point } from '../geo.ts'
import { Kit, paint, type P2, type P3 } from '../places/kit.ts'
import { addPlants, kinds, plant, type Plant } from '../vegetation.ts'

// Palazzo giallo ocra lungo la scalinata (EUBUCCO a875a742f1114fb6-0, parti :1-:8). Quote delle gronde dal LiDAR, campate e piani contati sulle foto.
const look = { wall: '#c0a35f', trim: '#c4a76a', base: '#b9ad94', shutters: null, blind: '#6b4435', rail: 'iron', railColor: '#2f4a3c' } as const
const grey = '#8d8a84'

const palazzi: Palazzo[] = [
  // visto: foto della scalinata, 4 piani sopra il piano rialzato in pietra; tre campate sul lato corto, balconi con ringhiera in ferro sull'ultima a est; tetto piano (LiDAR 258,9 m)
  // stimato: i 26 m su via Sabotino (8 campate, balconi a campate alterne come sul fronte della scalinata)
  {
    name: 'Palazzo giallo, scalinata (parte 7)',
    ring: [[-672.4, -624.86], [-669.19, -613.85], [-661.5, -600.41], [-653.59, -603.27], [-661.07, -628.6]],
    street: 241.4, ground: 3.5, floor: 3.41, floors: 4,
    look,
    sides: {
      0: { rear: true },
      2: { shops: 'WWW', rows: ['WWW', 'WWB'] },
      3: { shops: 'WWWPWWWW', rows: ['WBWWBWWB'] },
      4: { rear: true },
    },
    roof: { kind: 'flat', color: grey, attic: 0.7 },
  },
  // visto: fronte di 26,8 m sulla scalinata, 8 campate di finestre con tapparelle rosso bruno, balconi sull'ultima campata a est; zoccolo in pietra fino a 248,2 m; gronda a 265 m dal LiDAR, un piano più in alto del corpo vicino perché segue la salita
  // stimato: ultimo piano, coperto dall'albero, lato ovest verso la piazzetta in cima, retro a nord
  {
    name: 'Palazzo giallo, scalinata (parte 8)',
    ring: [[-669.19, -613.85], [-668.41, -611.19], [-686.96, -604.59], [-686.68, -591.31], [-661.5, -600.41]],
    street: 242.8, ground: 5.4, floor: 3.36, floors: 5,
    look,
    sides: {
      0: { rear: true },
      1: { rear: true },
      2: { shops: 'WWPW', rows: ['WWWW'] },
      3: { shops: 'WWWWWWWW', rows: ['WWWWWWWW', 'WWWWWWWB'] },
      4: { rear: true },
    },
    roof: { kind: 'hip', color: '#cfc4ac', pitch: 0.06, over: 0.8 },
  },
  // stimato: le parti 1-6 lungo via Sabotino, da LiDAR e sagome; fronte est a finestre, ritmo di 3,3 m
  {
    name: 'Palazzo giallo, scalinata (parte 6)',
    ring: [[-678.85, -646.95], [-672.4, -624.86], [-661.07, -628.6], [-667.58, -650.67]],
    ground: 3.1, floor: 3.1, floors: 5,
    look: { ...look, wall: '#cdbf9c' },
    sides: { 0: { rear: true }, 2: { shops: 'WWWPWWW', rows: ['WBWWBWW'] }, 3: { rear: true } },
    roof: { kind: 'flat', color: grey, attic: 0.6 },
  },
  {
    name: 'Palazzo giallo, scalinata (parte 5)',
    ring: [[-682.23, -658.54], [-678.85, -646.95], [-667.58, -650.67], [-671.0, -662.24]],
    ground: 3.3, floor: 3.0, floors: 2,
    look: { ...look, wall: '#c9a98a' },
    sides: { 0: { rear: true }, 1: { rear: true }, 2: { shops: 'WPWW', rows: ['WWWW'] } },
    roof: { kind: 'flat', color: grey, attic: 0.5 },
  },
  {
    name: 'Palazzo giallo, scalinata (parte 1)',
    ring: [[-671.0, -662.24], [-675.52, -677.56], [-684.44, -672.46], [-677.39, -660.14]],
    ground: 3.5, floor: 3.5, floors: 4,
    look: { ...look, wall: '#c9b583' },
    sides: { 0: { shops: 'WWPWW', rows: ['WBWWB'] }, 1: { rear: true }, 2: { rear: true }, 3: { rear: true } },
    roof: { kind: 'hip', color: grey, pitch: 0.12, over: 0.8 },
  },
  {
    name: 'Palazzo giallo, scalinata (parte 2)',
    ring: [[-675.52, -677.56], [-676.41, -680.58], [-679.92, -679.53], [-683.3, -682.42], [-685.63, -681.8], [-687.58, -685.14], [-690.75, -683.49], [-684.44, -672.46]],
    ground: 3.4, floor: 3.3, floors: 4,
    look: { ...look, wall: '#d3c29a' },
    sides: Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, { rear: true }])),
    roof: { kind: 'hip', color: grey, pitch: 0.1, over: 0.7 },
  },
  {
    name: 'Palazzo giallo, scalinata (parte 3)',
    ring: [[-690.75, -683.49], [-707.63, -674.7], [-702.68, -665.77], [-686.05, -675.28]],
    ground: 3.2, floor: 3.0, floors: 4,
    look: { ...look, wall: '#cbb98f' },
    sides: { 0: { rear: true }, 1: { rear: true }, 2: { rear: true }, 3: { rear: true } },
    roof: { kind: 'hip', color: grey, pitch: 0.12, over: 0.7 },
  },
  {
    name: 'Palazzo giallo, scalinata (parte 4)',
    ring: [[-702.68, -665.77], [-701.93, -664.41], [-690.29, -670.9], [-688.8, -668.87], [-685.11, -668.39], [-682.23, -658.54], [-677.39, -660.14], [-686.05, -675.28]],
    ground: 3.4, floor: 3.34, floors: 4,
    look: { ...look, wall: '#d0be94' },
    sides: Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, { rear: true }])),
    roof: { kind: 'hip', color: grey, pitch: 0.1, over: 0.7 },
  },
]

/** Palazzo giallo accanto alla scalinata dei Leoni. */
export default { replace: ['a875a742f1114fb6-0'], palazzi } satisfies Block as Block

// Scalinata dei Leoni. Frame: s sale lungo la scalinata (250°) dall'angolo del palazzo a via Sabotino, t va verso sud dal fronte del palazzo.
const O: P2 = [-653.6, -603.3], TOP: P2 = [-686.7, -591.3]
const LENGTH = Math.hypot(TOP[0] - O[0], TOP[1] - O[1])
const D: P2 = [(TOP[0] - O[0]) / LENGTH, (TOP[1] - O[1]) / LENGTH]
const N: P2 = [D[1], -D[0]]
const at = (s: number, t: number): Point => [O[0] + D[0] * s + N[0] * t, O[1] + D[1] * s + N[1] * t]
const along = (x: number, z: number) => (x - O[0]) * D[0] + (z - O[1]) * D[1]
const dir = (s: number, t: number): P3 => [D[0] * s + N[0] * t, 0, D[1] * s + N[1] * t]
const WIDTH = 12.6
const LANES: [number, number][] = [[0.5, 3.5], [9.1, WIDTH]]
const BED: [number, number] = [3.9, 8.7]
const RISE = 0.165
const TRUNK: P2 = [7.6, 6.3]

type Run = { s0: number, s1: number, flight: boolean, lanes?: boolean }
// visto: gradinata bassa a tutta larghezza, pianerottolo con la vasca, due rampe laterali, pianerottoli e rampe ripetute fino alla piazzetta; sviluppo e quote dal DTM
const plan: Run[] = [
  { s0: 0.2, s1: 3.6, flight: true },
  { s0: 3.6, s1: 7.6, flight: false },
  { s0: 7.6, s1: 13.4, flight: true, lanes: true },
  { s0: 13.4, s1: 16.8, flight: false },
  { s0: 16.8, s1: 21.8, flight: true, lanes: true },
  { s0: 21.8, s1: 25, flight: false },
  { s0: 25, s1: 31.4, flight: true, lanes: true },
  { s0: 31.4, s1: 34.6, flight: false },
  { s0: 34.6, s1: 36.6, flight: true },
]

type Level = Run & { y0: number, y1: number, n: number, y: number[] }

export function scalinata(ground: Ground, mobile = false): { object: THREE.Object3D, obstacles: Obstacle[] } {
  const g = (s: number, t: number) => ground(...at(s, t))
  const sample = (s0: number, s1: number, t0: number, t1: number) => {
    const values: number[] = []
    for (let s = s0; s <= s1 + 1e-6; s += Math.max(0.25, (s1 - s0) / 8)) for (let t = t0; t <= t1 + 1e-6; t += Math.max(0.5, (t1 - t0) / 6)) values.push(g(s, t))
    return values
  }
  const peak = (s0: number, s1: number, t0 = 0, t1 = WIDTH) => Math.max(...sample(s0, s1, t0, t1))
  const low = (s0: number, s1: number, t0: number, t1: number) => Math.min(...sample(s0, s1, t0, t1)) - 0.3

  // Landings sit at the highest ground they cover, flights share the rise in equal risers.
  const landings = plan.map(r => r.flight ? NaN : Math.ceil((peak(r.s0, r.s1) + 0.03) * 100) / 100)
  const levels: Level[] = plan.map((r, i) => {
    if (!r.flight) return { ...r, y0: landings[i], y1: landings[i], n: 0, y: [] }
    const y0 = i === 0 ? Math.min(...sample(r.s0, r.s0 + 0.2, 0, WIDTH)) + 0.01 : landings[i - 1]
    const y1 = i === plan.length - 1 ? Math.max(landings[i - 1] + 0.3, Math.ceil((peak(r.s0, r.s1) + 0.03) * 100) / 100) : landings[i + 1]
    const n = Math.max(1, Math.round((y1 - y0) / RISE)), rise = (y1 - y0) / n, dl = (r.s1 - r.s0) / n
    const y: number[] = []
    for (let j = 1; j <= n; j++) y.push(Math.min(y1, Math.max(y0 + j * rise, peak(r.s0 + (j - 1) * dl, r.s0 + j * dl) + 0.02, y[j - 2] ?? y0)))
    y[n - 1] = y1
    return { ...r, y0, y1, n, y }
  })
  const head = (l: Level, s: number) => l.flight ? l.y0 + (l.y1 - l.y0) * (s - l.s0) / (l.s1 - l.s0) : l.y0
  const levelAt = (s: number) => levels.find(l => s < l.s1) ?? levels.at(-1)!
  const surface = (s: number) => { const l = levelAt(s); return l.flight ? l.y[Math.min(l.n - 1, Math.max(0, Math.floor((s - l.s0) / ((l.s1 - l.s0) / l.n))))] : l.y0 }

  const k = new Kit(), fine = new Kit(), obstacles: Obstacle[] = []
  const P = (s: number, t: number, y: number): P3 => { const [x, z] = at(s, t); return [x, y, z] }
  const up: P3 = [0, 1, 0]

  /** Box set in the frame of the stairs; the top may slope along s. `skip` lists faces to leave out: T F B L R. */
  function solid(m: string, s0: number, s1: number, t0: number, t1: number, yb: number, y0: number, y1 = y0, skip = '', kit = k) {
    const has = (c: string) => !skip.includes(c)
    if (has('T')) kit.face(m, up, P(s0, t0, y0), P(s1, t0, y1), P(s1, t1, y1), P(s0, t1, y0))
    if (has('F')) kit.face(m, dir(-1, 0), P(s0, t0, yb), P(s0, t1, yb), P(s0, t1, y0), P(s0, t0, y0))
    if (has('B')) kit.face(m, dir(1, 0), P(s1, t0, yb), P(s1, t1, yb), P(s1, t1, y1), P(s1, t0, y1))
    if (has('L')) kit.face(m, dir(0, -1), P(s0, t0, yb), P(s1, t0, yb), P(s1, t0, y1), P(s0, t0, y0))
    if (has('R')) kit.face(m, dir(0, 1), P(s0, t1, yb), P(s1, t1, yb), P(s1, t1, y1), P(s0, t1, y0))
  }
  /** Walkable obstacle, its height a function of s. */
  const walkable = (s0: number, s1: number, t0: number, t1: number, height: (s: number) => number) => {
    const ring: Point[] = [at(s0, t0), at(s1 + 0.03, t0), at(s1 + 0.03, t1), at(s0, t1)]
    obstacles.push({ ring, top: height(s1), tread: (x, z) => height(along(x, z)) })
  }
  const blocking = (s0: number, s1: number, t0: number, t1: number, top: number) =>
    obstacles.push({ ring: [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)], top })

  // Steps and landings
  for (const l of levels) {
    if (!l.flight) {
      solid('step', l.s0, l.s1, 0, WIDTH, 0, l.y0, l.y0, 'FBLR')
      walkable(l.s0, l.s1, 0, WIDTH, () => l.y0)
      continue
    }
    const dl = (l.s1 - l.s0) / l.n
    const lanes = l.lanes ? LANES : [[0.5, WIDTH] as [number, number]]
    for (const [t0, t1] of lanes) {
      for (let j = 0; j < l.n; j++) {
        const sa = l.s0 + j * dl, sb = sa + dl, yb = j ? l.y[j - 1] : low(sa, sa + 0.3, t0, t1)
        k.face('step', up, P(sa, t0, l.y[j]), P(sb, t0, l.y[j]), P(sb, t1, l.y[j]), P(sa, t1, l.y[j]))
        if (l.y[j] - yb > 0.01) k.face('step', dir(-1, 0), P(sa, t0, yb), P(sa, t1, yb), P(sa, t1, l.y[j]), P(sa, t0, l.y[j]))
      }
      walkable(l.s0, l.s1, t0, t1, s => surface(s))
    }
  }
  // The top slab ends in a short apron that runs down into the ground of the little square.
  const last = levels.at(-1)!, reach = 2.6, columns = 4
  for (let j = 0; j < columns; j++) {
    const t0 = 0.5 + (WIDTH - 0.5) * j / columns, t1 = 0.5 + (WIDTH - 0.5) * (j + 1) / columns
    const e0 = Math.min(last.y1, g(last.s1 + reach, t0) + 0.03), e1 = Math.min(last.y1, g(last.s1 + reach, t1) + 0.03)
    const s1 = last.s1 + reach
    k.face('step', up, P(last.s1, t0, last.y1), P(s1, t0, e0), P(s1, t1, e1), P(last.s1, t1, last.y1))
    k.face('step', dir(1, 0), P(s1, t0, Math.min(e0, low(s1, s1, t0, t1)) - 0.05), P(s1, t1, Math.min(e1, low(s1, s1, t0, t1)) - 0.05), P(s1, t1, e1), P(s1, t0, e0))
    const ring: Point[] = [at(last.s1, t0), at(s1, t0), at(s1, t1), at(last.s1, t1)]
    obstacles.push({ ring, top: last.y1, tread: (x, z) => {
      const u = (along(x, z) - last.s1) / reach, v = ((x - O[0]) * N[0] + (z - O[1]) * N[1] - t0) / (t1 - t0)
      return last.y1 + (e0 + (e1 - e0) * v - last.y1) * Math.min(1, Math.max(0, u))
    } })
  }
  // Retaining faces of the landings towards the beds between the lanes.
  for (const [i, l] of levels.entries()) if (!l.flight) {
    const [b0, b1] = BED
    if (levels[i + 1]?.lanes) solid('wall', l.s1, l.s1 + 0.01, b0, b1, low(l.s1, l.s1, b0, b1), l.y0, l.y0, 'TFLR')
    if (levels[i - 1]?.lanes) solid('wall', l.s0, l.s0 + 0.01, b0, b1, low(l.s0, l.s0, b0, b1), l.y0, l.y0, 'TBLR')
  }

  // Cheeks, parapets and the inner walls that hold the beds. Tops follow the nosing line of each flight.
  const wallRun = (l: Level, t0: number, t1: number, height: number, cap = 0.08, hold = true) => {
    const a = head(l, l.s0) + height, b = head(l, l.s1) + height, yb = low(l.s0, l.s1, t0, t1)
    solid('wall', l.s0, l.s1, t0, t1, yb, a, b, 'T')
    solid('cap', l.s0 - 0.04, l.s1 + 0.04, t0 - 0.05, t1 + 0.05, a - cap, a, b, 'FBLR')
    if (hold) obstacles.push({ ring: [at(l.s0, t0), at(l.s1, t0), at(l.s1, t1), at(l.s0, t1)], top: Math.max(a, b) + cap })
  }
  for (const l of levels) {
    if (l.flight) {
      wallRun(l, 0, 0.5, 0.85)
      if (l.lanes) {
        wallRun(l, 3.5, BED[0], 0.5)
        wallRun(l, BED[1], 9.1, 0.5)
      }
    }
    // The wall of the garden on the south side, with the hedge above it.
    wallRun(l, WIDTH, WIDTH + 0.55, l.flight ? 1.1 : 1.0, 0.1)
  }

  // Plinth of the palazzo, down to the pavement where the wall of the generator starts higher up.
  const rim = (ring: Point[]) => ring.reduce((sum, [x, z]) => sum + ground(x, z), 0) / ring.length - 1.3
  const shelf = rim(palazzi[1].ring), foot = rim(palazzi[0].ring)
  for (let s = 0; s < LENGTH; s += 1) {
    const bottom = s < 8.4 ? foot : shelf, floor = Math.min(g(s, 0), g(s + 1, 0)) - 0.3
    if (bottom - floor > 0.05) k.face('plinth', dir(0, 1), P(s, 0.02, floor), P(s + 1, 0.02, floor), P(s + 1, 0.02, bottom + 0.1), P(s, 0.02, bottom + 0.1))
  }

  // Basin with its pale rim and pebble-dash sides, on the first landing.
  const base = levels[1].y0
  const sC = 5.6, tC = 6.3, lobe = (a: number, rs: number, rt: number): [number, number] => {
    const c = Math.cos(a), s = Math.sin(a), e = 2 / 2.5
    const q = Math.pow(Math.abs(c), e) * Math.sign(c), w = Math.pow(Math.abs(s), e) * Math.sign(s)
    return [rt * w, rs * q * (q > 0 ? 0.78 : 1)]
  }
  const sides = mobile ? 20 : 36, rimTop = base + 0.95, water = rimTop - 0.2
  const outline = (grow: number) => Array.from({ length: sides }, (_, i): P2 => {
    const [dt, ds] = lobe(i * 2 * Math.PI / sides, 1.7 + grow, 2.2 + grow)
    return [sC + ds, tC + dt]
  })
  const outer = outline(0), inner = outline(-0.4), edge = outline(-0.1)
  const ring3 = (r: P2[], y: number): P3[] => r.map(([s, t]) => P(s, t, y))
  const around = (a: P3[], b: P3[], m: string, flip: boolean) => a.forEach((p, i) => {
    const j = (i + 1) % a.length, mid = [(p[0] + a[j][0]) / 2 - at(sC, tC)[0], 0, (p[2] + a[j][2]) / 2 - at(sC, tC)[1]] as P3
    k.face(m, flip ? [-mid[0], 0, -mid[2]] : mid, p, a[j], b[j], b[i])
  })
  around(ring3(outer, base - 0.1), ring3(outer, rimTop - 0.14), 'pebble', false)
  around(ring3(outer, rimTop - 0.14), ring3(edge, rimTop), 'cap', false)
  const top = ring3(edge, rimTop), inside = ring3(inner, rimTop)
  top.forEach((p, i) => { const j = (i + 1) % sides; k.face('cap', up, p, top[j], inside[j], inside[i]) })
  around(ring3(inner, rimTop), ring3(inner, water), 'cap', true)
  k.cap('water', inner.map(([a, b]) => at(a, b)), water)
  obstacles.push({ ring: outer.map(([s, t]) => at(s, t)), top: rimTop })

  // Bank of river pebbles behind the basin, up to the tree.
  const bankS0 = sC + 1.2, bankS1 = 10.4
  const bank = (s: number, t: number) => {
    const u = (s - bankS0) / (bankS1 - bankS0), edge = Math.min(1, (t - BED[0]) / 0.8, (BED[1] - t) / 0.8)
    const mound = rimTop + 0.2 * Math.sin(Math.PI * Math.min(1, u * 1.4))
    return Math.max(g(s, t) + 0.04, mound - 0.15 * (1 - edge) - 0.9 * Math.max(0, u - 0.35) ** 1.5)
  }
  const bs = 6, bt = 5
  for (let i = 0; i < bs; i++) for (let j = 0; j < bt; j++) {
    const sa = bankS0 + (bankS1 - bankS0) * i / bs, sb = bankS0 + (bankS1 - bankS0) * (i + 1) / bs
    const ta = BED[0] + (BED[1] - BED[0]) * j / bt, tb = BED[0] + (BED[1] - BED[0]) * (j + 1) / bt
    k.face('pebble', up, P(sa, ta, bank(sa, ta)), P(sb, ta, bank(sb, ta)), P(sb, tb, bank(sb, tb)), P(sa, tb, bank(sa, tb)))
  }
  for (const [t, out] of [[BED[0], -1], [BED[1], 1]] as const) for (let i = 0; i < bs; i++) {
    const sa = bankS0 + (bankS1 - bankS0) * i / bs, sb = bankS0 + (bankS1 - bankS0) * (i + 1) / bs
    k.face('pebble', dir(0, out), P(sa, t, low(sa, sb, t, t)), P(sb, t, low(sa, sb, t, t)), P(sb, t, bank(sb, t)), P(sa, t, bank(sa, t)))
  }
  k.face('pebble', dir(1, 0), P(bankS1, BED[0], low(bankS1, bankS1, BED[0], BED[1])), P(bankS1, BED[1], low(bankS1, bankS1, BED[0], BED[1])), P(bankS1, BED[1], bank(bankS1, BED[1])), P(bankS1, BED[0], bank(bankS1, BED[0])))
  obstacles.push({ ring: [at(bankS0, BED[0]), at(bankS1, BED[0]), at(bankS1, BED[1]), at(bankS0, BED[1])], top: rimTop + 0.3 })

  // Lamp posts: cast iron, fluted foot, tapering shaft, curved arm with a bell lamp.
  const lathe = (kit: Kit, m: string, [x, z]: Point, profile: P2[], n: number, y0: number) => {
    for (let i = 0; i < n; i++) {
      const a0 = 2 * Math.PI * i / n, a1 = 2 * Math.PI * (i + 1) / n, mid = (a0 + a1) / 2
      for (let j = 0; j + 1 < profile.length; j++) {
        const [r0, h0] = profile[j], [r1, h1] = profile[j + 1], c = (a: number, r: number, h: number): P3 => [x + Math.cos(a) * r, y0 + h, z + Math.sin(a) * r]
        if (r0 < 1e-6 && r1 < 1e-6) continue
        kit.face(m, [Math.cos(mid), r0 > r1 ? 0.5 : 0, Math.sin(mid)], c(a0, r0, h0), c(a1, r0, h0), c(a1, r1, h1), c(a0, r1, h1))
      }
    }
  }
  const tube = (kit: Kit, m: string, a: P3, b: P3, r: number) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va)
    const matrix = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1))
    kit.add(m, new THREE.CylinderGeometry(r, r, d.length(), 4, 1, true), matrix)
  }
  const lamp = (s: number, t: number, toward: number) => {
    const p = at(s, t), y = levels[1].y0
    lathe(k, 'cast', p, [[0.32, 0], [0.32, 0.18], [0.2, 0.4], [0.17, 0.7], [0.1, 0.95], [0.075, 5.6]], mobile ? 6 : 8, y)
    lathe(k, 'cast', p, [[0.15, 0.95], [0.15, 1.08], [0.1, 1.14]], 8, y)
    const h = y + 5.6, arm = (u: number): P3 => [p[0] + N[0] * toward * u * 0.9, h + Math.sin(u * Math.PI * 0.9) * 0.42 - u * 0.1, p[1] + N[1] * toward * u * 0.9]
    const steps = mobile ? 2 : 5
    for (let i = 0; i < steps; i++) tube(k, 'cast', arm(i / steps), arm((i + 1) / steps), 0.04)
    const end = arm(1)
    lathe(k, 'white', [end[0], end[2]], [[0.05, 0], [0.22, -0.2], [0.26, -0.38], [0.12, -0.46]], 8, end[1])
    obstacles.push({ ring: Array.from({ length: 6 }, (_, i): Point => [p[0] + Math.cos(i * 1.047) * 0.25, p[1] + Math.sin(i * 1.047) * 0.25]), top: y + 5.8 })
  }
  // visto: due lampioni in ghisa con braccio ricurvo verso il palazzo, uno davanti alla vasca a sinistra, uno al piede della rampa di destra
  lamp(3.4, 10.2, -1)
  lamp(4.4, 1.6, -1)

  // Pillar with its vase at the foot of the south wall.
  const pillar = (s: number, t: number, top: number) => {
    const yb = low(s - 0.4, s + 0.4, t - 0.4, t + 0.4)
    solid('cap', s - 0.4, s + 0.4, t - 0.4, t + 0.4, yb, top, top, '')
    solid('cap', s - 0.5, s + 0.5, t - 0.5, t + 0.5, top, top + 0.1, top + 0.1)
    blocking(s - 0.45, s + 0.45, t - 0.45, t + 0.45, top + 0.7)
    if (!mobile) lathe(fine, 'terra', at(s, t), [[0.0, 0], [0.16, 0], [0.12, 0.12], [0.26, 0.32], [0.3, 0.5], [0.24, 0.56], [0.33, 0.66]], 10, top + 0.1)
  }
  pillar(0.55, WIDTH + 0.35, Math.max(g(0.55, WIDTH + 0.35), levels[0].y0) + 2.4)

  // The garden wall along via Sabotino turns away from the pillar, with the hedge above it.
  {
    const t0 = WIDTH + 0.75, t1 = WIDTH + 13, a = g(0.55, t0) + 1.9, b = g(0.55, t1) + 1.9, yb = low(0.35, 0.75, t0, t1)
    solid('wall', 0.3, 0.8, t0, t1, yb, a, b, 'T')
    solid('cap', 0.25, 0.85, t0, t1, a - 0.08, a, b, 'FBLR')
    obstacles.push({ ring: [at(0.3, t0), at(0.8, t0), at(0.8, t1), at(0.3, t1)], top: Math.max(a, b) + 0.1 })
  }

  // Cedar, shrubs of the beds and hedges use the shared plants. The obstacles above keep out generic trees at these places.
  const rand = random(17), plants: Plant[] = []
  const grow = (x: number, y: number, z: number, kind: number, dm: number, crown: number, tint: string, seed = rand) => {
    const p = plant(x, y, z, kind, dm, seed, 1, crown), c = new THREE.Color(tint).multiplyScalar(0.9 + seed() * 0.2)
    plants.push([...p.slice(0, 7), c.r, c.g, c.b])
  }
  const [tx, tz] = at(...TRUNK), ty = g(...TRUNK) - 0.2
  obstacles.push({ ring: Array.from({ length: 10 }, (_, i): Point => [tx + Math.cos(i * Math.PI / 5) * 0.6, tz + Math.sin(i * Math.PI / 5) * 0.6]), top: ty + 25 })
  // LiDAR puts the crown at about 268 m; tier widths are estimated from the 2026 photos.
  const treeY = ty + 0.2, treeH = 24.8
  const stem = (h: number): P3 => [tx + 0.15 * h / treeH, treeY + h, tz - 0.65 * h / treeH]
  const branch = (a: P3, b: P3, r0: number, r1: number) => {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b)
    const axis = end.clone().sub(start)
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize())
    const matrix = new THREE.Matrix4().makeRotationFromQuaternion(rotation)
    matrix.setPosition(start.lerp(end, 0.5))
    k.add('bark', new THREE.CylinderGeometry(r1, r0, axis.length(), mobile ? 4 : 5), matrix)
  }
  branch(stem(0), stem(treeH), 0.42, 0.035)
  const foliage = random(285)
  const greens = ['#263629', '#2e432e', '#344932']
  const tiers = mobile ? 9 : 14, arms = mobile ? 5 : 8
  for (let tier = 0; tier < tiers; tier++) {
    const u = tier / (tiers - 1)
    const [x, y, z] = stem(0.7 + u * 22.5)
    const radius = 2.5 + 2.15 * Math.exp(-(((u - 0.72) / 0.3) ** 2)) - 0.9 * u
    const phase = tier * 0.49
    for (let arm = 0; arm < arms; arm++) {
      const a = phase + arm * Math.PI * 2 / arms + 0.3 * (foliage() - 0.5)
      const dx = Math.cos(a), dz = Math.sin(a)
      const length = radius * (0.63 + 0.37 * foliage())
      const root: P3 = [x, y + 0.5 * (foliage() - 0.5), z]
      const mid: P3 = [x + dx * length * 0.55, root[1] + 0.43, z + dz * length * 0.55]
      const tip: P3 = [x + dx * length, root[1] - 0.3, z + dz * length]
      branch(root, mid, 0.092, 0.054)
      branch(mid, tip, 0.054, 0.015)
      const positions = mobile || (tier + arm) % 3 === 0 ? [0.36, 0.84] : [0.3, 0.61, 0.92]
      for (const f of positions) {
        const side = (foliage() - 0.5) * 0.75
        const height = 11 + 6 * foliage() + 2.5 * (1 - u)
        const width = (mobile ? 10 : 7.6) + 3.8 * foliage() - 1.6 * f
        grow(x + dx * length * f - dz * side, root[1] + 0.2 - 0.95 * f,
          z + dz * length * f + dx * side, kinds.shrub, height, width,
          greens[(tier + arm) % greens.length], foliage)
      }
    }
  }
  const [crownX, crownY, crownZ] = stem(treeH - 1.6)
  grow(crownX, crownY, crownZ, kinds.shrub, 10, 7, greens[0], foliage)
  for (const [s, t] of [[8.9, 5.4], [8.9, 7.2], [9.6, 6.3]]) grow(...P(s, t, ty), kinds.shrub, 40, 13, '#22331d')
  grow(-659, ground(-659, -582.3) - 0.3, -582.3, kinds.cypress, 264, 70, '#3f5548')
  for (const [s, t, dm] of [[20.5, 6.3, 34], [27, 6.2, 30], [29.6, 6.6, 34]]) grow(...P(s, t, g(s, t) - 0.1), kinds.shrub, dm, 20, '#3f5233')
  for (let s = 1.8; s < 14.4; s += mobile ? 2.4 : 1.3) grow(...P(s, WIDTH + 1.2, head(levelAt(s), s) + 0.5), kinds.shrub, 24 + rand() * 9, 12, '#3b5130')
  for (let t = WIDTH + 1.6; t < WIDTH + 13; t += mobile ? 2.4 : 1.3) grow(...P(1.3, t, g(0.55, t) + 1.2), kinds.shrub, 19 + rand() * 8, 11, '#41562f')
  addPlants(plants)

  if (!mobile) {
    // Lions: small and white, couchant on the bank on either side of the trunk.
    const lion = (s: number, t: number, face: number) => {
      const y = bank(s, t), p = (a: number, b: number, c: number): P3 => {
        const dx = Math.cos(face), dz = Math.sin(face), [x, z] = at(s, t)
        return [x + dx * a - dz * b, y + c, z + dz * a + dx * b]
      }
      const body = new THREE.SphereGeometry(1, 6, 4)
      const mat = new THREE.Matrix4()
      const add = (sx: number, sy: number, sz: number, px: number, py: number, pz: number) => {
        const [x, yy, z] = p(px, pz, py)
        fine.add('white', body, mat.makeRotationY(-face).scale(new THREE.Vector3(sx, sy, sz)).setPosition(x, yy, z))
      }
      add(0.3, 0.17, 0.15, 0, 0.17, 0)
      add(0.14, 0.14, 0.13, 0.28, 0.36, 0)
      add(0.19, 0.19, 0.19, 0.2, 0.34, 0)
      add(0.14, 0.06, 0.05, 0.3, 0.07, 0.09)
      add(0.14, 0.06, 0.05, 0.3, 0.07, -0.09)
      solid('cap', s - 0.4, s + 0.4, t - 0.3, t + 0.3, y - 0.1, y + 0.08, y + 0.08, 'FBLR', fine)
    }
    lion(7, tC - 1.95, Math.atan2(-D[1], -D[0]))
    lion(7, tC + 1.95, Math.atan2(-D[1] - 0.4, -D[0]))

    // Round newels at the ends of the rim, black handrails along the lane walls.
    for (const t of [tC - 2.75, tC + 2.75]) {
      const p = at(sC, t), y = base
      lathe(fine, 'cap', p, [[0.2, 0], [0.2, 1.0], [0.24, 1.05], [0.2, 1.12], [0.12, 1.2], [0.0, 1.24]], 8, y)
      obstacles.push({ ring: Array.from({ length: 6 }, (_, i): Point => [p[0] + Math.cos(i * 1.047) * 0.22, p[1] + Math.sin(i * 1.047) * 0.22]), top: y + 1.2 })
    }
    for (const l of levels) if (l.flight && l.lanes) for (const t of [BED[0] - 0.2, BED[1] + 0.2]) {
      const a = head(l, l.s0) + 0.5, b = head(l, l.s1) + 0.5, post = Math.max(2, Math.round((l.s1 - l.s0) / 1.7))
      for (let i = 0; i <= post; i++) {
        const u = i / post, s = l.s0 + (l.s1 - l.s0) * u, y = a + (b - a) * u
        tube(fine, 'iron', P(s, t, y), P(s, t, y + 0.62), 0.025)
      }
      tube(fine, 'iron', P(l.s0, t, a + 0.62), P(l.s1, t, b + 0.62), 0.03)
      tube(fine, 'iron', P(l.s0, t, a + 0.3), P(l.s1, t, b + 0.3), 0.02)
    }
  }

  const materials = {
    step: paint(0x78746a), wall: paint(0xc5bca6), cap: paint(0xcfc9b8), pebble: paint(0x8d887c), plinth: paint(0xb7ab92, 'stone'),
    water: paint(0x5c7f80, 'smooth'), iron: paint(0x1c1c1e, 'smooth'), cast: paint(0x5c6e6a, 'smooth'), white: paint(0xe9e6dd, 'smooth'), terra: paint(0xa8806c),
    bark: paint(0x443c32, 'smooth'),
  }
  const object = new THREE.Group()
  object.add(k.build(materials))
  if (!mobile) {
    const details = fine.build(materials)
    details.children.forEach(m => { m.userData.range = 650 })
    object.add(details)
  }
  return { object, obstacles }
}
