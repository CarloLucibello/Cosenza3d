import type { Place } from '../../places.ts'
import type { Ground, Obstacle } from '../../geo.ts'
import { facciata, FacadeKit, intonaco } from '../facciata.ts'
import { arco, cornice } from '../profili.ts'
import { centinato } from '../san-gaetano/muro.ts'
import { glazing, weather } from '../../materials.ts'
import { frame, offset, paint, type P2, type P3 } from '../kit.ts'
import { chiesa } from './chiesa.ts'
import { salvatore } from './salvatore.ts'

type Side = 'n' | 's' | 'w' | 'e'
type Box = [number, number, number, number] // x0, x1, z0, z1 (world, north is -z)

const ring = ([x0, x1, z0, z1]: Box): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
/** Subdivided ring, so that foundations follow the slope along long walls. */
const dense = (r: P2[]) => r.flatMap((a, i) => {
  const b = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)
  return Array.from({ length: n }, (_, j): P2 => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n])
})

const OUT: Record<Side, P2> = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }
/** Point on a wall line: s is x for north/south walls, z for east/west ones. */
const on = (side: Side, line: number, s: number): P2 => side === 'n' || side === 's' ? [s, line] : [line, s]

function build(ground: Ground, _buildings: unknown, mobile = false) {
  const k = new FacadeKit(mobile), obstacles: Obstacle[] = []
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

  const foto = chiesa(k, ground, obstacles, mobile)

  // Former convent, now State Archive: north and east wings around the cloister.
  const NW: Box = [99.6, 145.4, -356.6, -343.4], WE = 261.4
  block('plaster', NW, WE)
  k.roof('coppi', 'plaster', frame(99.6, -350, 90), [-4, 45.8, -6.6, 6.6], WE, 263.9, { hip1: 6, over: 0.45 })
  eaves(NW, WE)
  solid(NW, 263.9)
  const loggia: Box = [99.6, 145.4, -359.8, -356.6]
  block('plaster', loggia, 258.2); k.cap('flat', ring(loggia), 258.25)
  k.band('trim', ring(loggia), 257.9, 258.4, 0.12)
  solid(loggia, 258.5)
  for (const y of [249.4, 253.4, 258.4]) {
    row('s', -343.4, 102, 124, y, 3.6)
    if (y < 257.8) row('n', -359.8, 100, 145, y, 3.6)
  }
  row('n', -356.6, 100, 142, 259, 3.6, 1, 1.5)
  row('e', 145.4, -359.5, -357, 255.3, 2.4); row('e', 145.4, -356, -351, 257.4, 2.4)

  const EW: Box = [125.6, 142.3, -343.4, -310.2], EE = 262.4
  block('plaster', EW, EE)
  k.roof('coppi', 'plaster', frame(134, -310.2, 0), [0.45, 39.8, -8.4, 8.3], EE, 264.8, { hip1: 5, over: 0.45 })
  eaves(EW, EE)
  solid([125.6, 142.3, -350, -310.2], 264.8)
  for (const y of [254, 258.8]) {
    row('w', 125.6, -343, -318, y, 3.8)
    row('e', 142.3, -343, -309.5, y, 3.8)
    row('s', -310.2, 127.5, 141, y, 3.6)
  }

  // Cloister: west and south walks, flat greenish annex and arcades.
  const walkW: Box = [99.4, 102.3, -343.4, -322], walkS: Box = [102.3, 125.6, -322.4, -317]
  block('plaster', walkW, 256)
  k.roof('coppi', 'plaster', frame(99.4, -322, 0), [0.4, 21, 0, 2.9], 256.1, 257.5, { ridgeV: 0, over: 0.3 })
  solid(walkW, 257.7, 0.4)
  block('plaster', walkS, 255.8)
  k.roof('coppi', 'plaster', frame(102.3, -317, 90), [2.9, 22.9, -5.4, -.1], 255.9, 257.7, { ridgeV: -.1, over: 0 })
  solid(walkS, 257.8)
  const flat: Box = [102.3, 109.6, -341, -324.5]
  block('plaster', flat, 254.2); k.cap('flat', ring(flat), 254.25)
  k.band('trim', ring(flat), 253.95, 254.4, 0.12)
  solid(flat, 254.5, 0.3)
  for (let x = 110.8; x < 124.5; x += 2.8) {
    panel('dark', 's', -343.4, x, ground(x, -343), 2, 3.2, 0.12, true)
    panel('dark', 'n', -322.4, x, ground(x, -323), 2, 3.2, 0.12, true)
  }
  for (let z = -340.5; z < -324; z += 2.9) panel('dark', 'w', 125.6, z, ground(125, z), 2, 3.2, 0.12, true)
  row('e', 109.6, -340.5, -325, 251.1, 3, 1, 1.6)

  // Entrance wall of the Archive, between the church and SS. Salvatore.
  const GATE: Box = [99.4, 105.2, -322, -317], gy = ground(102.2, -316.6)
  block('muroArchivio', GATE, 259.4)
  k.band('trim', ring(GATE), 259.1, 259.45, 0.12)
  // Two leaves in a stone arch, with an iron fan over them.
  const varco = facciata(k, [99.4, -317], [105.2, -317], 0), arcata = mobile ? 8 : 18
  varco.relief('dark', centinato(-.1, gy, 2.5, 4.9, arcata), .02)
  varco.panel('wood', -.1, gy, 2.5, 3.6, .04)
  cornice(k, varco, 'trim', [[-1.35, gy], [-1.35, gy + 3.65], ...arco(-.1, gy + 3.65, 1.25, arcata), [1.15, gy]], [[0, 0], [0, .14], [.26, .14], [.3, .19], [.4, .19], [.42, 0]])
  if (!mobile) {
    for (const s of [-1, 1]) for (const [y, h] of [[.3, 1.4], [1.95, 1.4]]) cornice(k, varco, 'recess', [[-.1 + s * .62 - .42, gy + y], [-.1 + s * .62 - .42, gy + y + h], [-.1 + s * .62 + .42, gy + y + h], [-.1 + s * .62 + .42, gy + y]], [[0, .04], [.03, .065], [.06, .045]], true)
    varco.panel('recess', -.1, gy, .03, 3.6, .05)
    for (let i = 1; i < 10; i++) { const a = i * Math.PI / 10; varco.relief('iron', [[-.1 + .2 * Math.cos(a) - .012, gy + 3.65 + .2 * Math.sin(a)], [-.1 + .2 * Math.cos(a) + .012, gy + 3.65 + .2 * Math.sin(a)], [-.1 + 1.25 * Math.cos(a) + .012, gy + 3.65 + 1.25 * Math.sin(a)], [-.1 + 1.25 * Math.cos(a) - .012, gy + 3.65 + 1.25 * Math.sin(a)]], .05) }
  }
  window('s', -317, 102.2, gy + 7.2, 1.2, 2)
  solid(GATE, 259.6, 0.3)

  const SS: Box = [105.2, 126, -317, -308.2]
  block('lime', SS, 260)
  k.roof('coppi', 'aged', frame(105.2, -312.6, 90), [0, 20.8, -4.4, 4.4], 260, 262.7, { over: .27 })
  solid(SS, 263.18, .6)
  salvatore(k, ground)
  row('n', -317, 106, 125, 257.8, 3.6, 1, 1.4)

  const smooth = (color: number) => paint(color, 'smooth')
  const object = k.build({
    iron: smooth(0x3d3732), stone: paint(0xe9d3aa, 'stone'), trim: paint(0xecdcbc), niche: paint(0xc9ab80), plaster: paint(0xe2d0ae), lime: intonaco(0xf1dfbc), aged: intonaco(0xd0aa8d), dark: smooth(0x4a4038), flat: paint(0xaaa996),
    recess: smooth(0x302722), inlay: smooth(0x97643e), wood: smooth(0x573f33), glass: smooth(0x71808d), ashlar: intonaco(0xd9cdb6), worn: paint(0xafa08b, 'stone'),
    // Read on the photographs of 1 May 2022, overcast, and 8 March 2026.
    muroArchivio: paint(0xb5a78e), asfalto: weather(smooth(0x777776), 'render'), sasso: paint(0xa59b88, 'stone'), pietraTorre: weather(smooth(0xcabc9e), 'render'),
    pietra: weather(smooth(0xe0c49a), mobile ? 'render' : 'travertino'), cornice: weather(smooth(0xe0c8a2), 'render'), pietraScura: weather(smooth(0x9c9484), 'render'), pietraGrigia: weather(smooth(0xb9b09d), 'render'),
    intonaco: paint(0xcbc9c0), intonacoGrigio: paint(0xcac5b5), ruvido: paint(0xb0a998), bianco: weather(smooth(0xd9d6c8), 'render'), mattone: paint(0xb08a6c),
    scanalatura: smooth(0x968c79), marmo: smooth(0xd9d4c6), scritta: smooth(0x77736a), cupola: paint(0x978d7b), coppi: paint(0xa87d62, 'tiles'),
    legno: smooth(0x4d382c), affresco: smooth(0x8a7d78), pavimento: paint(0xb7aa96), buio: smooth(0x2a2927), vetro: mobile ? smooth(0x46525c) : glazing(smooth(0x3a444d)), piombo: smooth(0x2c2f33),
    vetroA: smooth(0x44506a), vetroB: smooth(0x5c6672), vetroC: smooth(0x6f6353), vetroD: smooth(0x4f3f45), infisso: smooth(0xb9b4a8), persiana: smooth(0x5b4a3e),
    ferro: smooth(0x35332f), rame: smooth(0x5f7a68), bronzo: smooth(0x4b5a4c),
  })
  if (foto) object.add(foto.mesh())
  return { object, obstacles }
}

export default {
  name: 'san-francesco-paola',
  replace: ['9ad9ec5d3f2445cb-1', '9ad9ec5d3f2445cb-2', '9ad9ec5d3f2445cb-3'],
  build,
} satisfies Place
