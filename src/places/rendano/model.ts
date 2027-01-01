import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, offset, paint, type P2, type P3 } from '../kit.ts'
import { poster } from '../ovest/insegne.ts'
import { glazing, weather } from '../../materials.ts'
import { fregi } from './fregi.ts'
import { ATTICO, fronte, GRONDA } from './fronte.ts'
import { monuments } from './monuments.ts'

// u: along the main axis towards the square (azimuth 52°), v: to the right (south-east). Behind the front the heights are above the portico floor.
const f = frame(260.5, 341.4, 52)
const FLOOR = 267.3
// Raise the portico to the stair landing while keeping the LiDAR-calibrated cornice and roofs.
const STRETCH = 1.235
const PORTICO_STRETCH = (265.3 + 8 * STRETCH - FLOOR) / 8
const Y = (h: number) => FLOOR + (h < 0 ? h : Math.min(h, 8) * PORTICO_STRETCH + Math.max(0, h - 8) * STRETCH)

function theatre(k: Kit, ground: Ground, obstacles: Obstacle[], mobile: boolean) {
  const base = (x: number, z: number) => ground(x, z) - 1.2
  const dense = (r: P2[]) => r.flatMap((a, i) => {
    const b = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)
    return Array.from({ length: n }, (_, j): P2 => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n])
  })
  const poly = (...p: [number, number][]) => p.map(([u, v]) => f.p2(u, v))
  const solid = (m: string, ring: P2[], h: number, cap = m) => { k.walls(m, dense(ring), base, Y(h)); k.cap(cap, ring, Y(h)) }
  const fermo = (ring: P2[], top: number, overhead = false) => obstacles.push({ ring, top, overhead })
  const block = (ring: P2[], h: number) => obstacles.push({ ring, top: Y(h) })

  // Flat decorations on a facade: `s` runs along the wall, `d` is the distance in front of it.
  type Wall = (s: number, d?: number) => P2
  const front = (u: number): Wall => (s, d = 0) => f.p2(u + d, s)
  const side = (v: number): Wall => (s, d = 0) => f.p2(s, v + Math.sign(v) * d)
  const normal = (w: Wall): P2 => { const a = w(0), b = w(0, 1); return [b[0] - a[0], b[1] - a[1]] }
  const panel = (m: string, w: Wall, s: number, width: number, h0: number, h1: number, lift = 0.06, arch = 0) =>
    k.panel(m, w(s - width / 2), w(s + width / 2), Y(h0), Y(h1), normal(w), lift, arch)

  fronte(k, f, ground, obstacles, mobile)

  // Tiled roofs behind the attic.
  k.roof('coppi', 'tan', f, [-20, -0.6, -10, 10], 287.3, 289.87, { hip1: 7, over: 0 })
  for (const sign of [-1, 1]) k.roof('coppi', 'tan', f, sign < 0 ? [-20, -7.4, -15.9, -10.2] : [-20, -7.4, 10.2, 15.9], 287, 288, { hip1: 3, over: 0 })
  // Grey coping following the rear profile of the roofs.
  const back: P3 = [f.p2(-1, 0)[0] - f.p2(0, 0)[0], 0, f.p2(-1, 0)[1] - f.p2(0, 0)[1]], coping: P2[] = [[-16.1, ATTICO], [-13.2, 288.4], [-10.3, ATTICO], [0, 290.2], [10.3, ATTICO], [13.2, 288.4], [16.1, ATTICO]]
  for (let i = 1; i < coping.length; i++) {
    const p = ([v, y]: P2, u: number, d: number) => f.p3(u, y + d, v), [a, b] = [coping[i - 1], coping[i]]
    k.face('slate', back, p(a, -20.1, -0.4), p(b, -20.1, -0.4), p(b, -20.1, 0.1), p(a, -20.1, 0.1))
    k.face('slate', [0, 1, 0], p(a, -20.1, 0.1), p(b, -20.1, 0.1), p(b, -19.6, 0.1), p(a, -19.6, 0.1))
    k.face('slate', [-back[0], 0, -back[2]], p(a, -19.6, -0.5), p(b, -19.6, -0.5), p(b, -19.6, 0.1), p(a, -19.6, 0.1))
  }
  // Plain ochre render on the rear, above the auditorium roof.
  k.face('tan', back, ...([[-16.18, Y(7)], [16.18, Y(7)], ...[...coping].reverse()] as P2[]).map(([v, y]) => f.p3(-20.06, y, v)))
  fermo(f.rect(-20.7, -4.8, -11.2, 11.2), 290.2)
  fermo(f.rect(-4.8, 0.9, -11.2, 11.2), 288.4, true)
  fermo(f.rect(-1, 0.9, -4.1, 4.1), 289.6, true)
  fermo(f.rect(-1, 0.3, -1.95, 1.95), 291.1, true)
  for (const [v0, v1] of [[-10.6, -7.84], [-4.36, -1.74], [1.74, 4.36], [7.84, 10.6]]) fermo(f.rect(-1.2, 0, v0, v1), GRONDA)
  for (const v of [-10.6, 9.4]) for (const [u0, u1] of [[-7, -4.74], [-1.26, 0]]) fermo(f.rect(u0, u1, v, v + 1.2), GRONDA)
  for (const sign of [-1, 1]) fermo(sign < 0 ? f.rect(-20.7, -6.1, -17.2, -11.2) : f.rect(-20.7, -6.1, 11.2, 17.2), 288.6)

  // Horseshoe auditorium with its dark, shallow roof.
  const drum: P2[] = [f.p2(-44, -12.6), f.p2(-32, -12.6),
    ...Array.from({ length: 15 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * (i + 1) / 16; return f.p2(-32 + 12.4 * Math.cos(a), 12.6 * Math.sin(a)) }),
    f.p2(-32, 12.6), f.p2(-44, 12.6)]
  solid('white', drum, 15.2)
  k.band('slate', drum, Y(15.05), Y(15.45), 0.3)
  const hub = f.p3(-32, Y(16.6), 0)
  drum.forEach((a, i) => { const b = drum[(i + 1) % drum.length]; k.face('slate', [0, 1, 0], [a[0], Y(15.45), a[1]], [b[0], Y(15.45), b[1]], hub) })
  block(offset(drum, 0.4), 16.6)

  // Low flanking corridors under lean-to roofs.
  for (const sign of [-1, 1]) {
    const inner = sign * 9, outer = sign * (sign < 0 ? 16.4 : 17)
    const ring = poly([-20, inner], [-20, outer], [-44, outer], [-44, inner])
    k.walls(sign < 0 ? 'white' : 'tan', dense(ring), base, (x, z) => {
      const v = (x - f.p2(0, 0)[0]) * Math.cos(52 * Math.PI / 180) + (z - f.p2(0, 0)[1]) * Math.sin(52 * Math.PI / 180)
      return Y(Math.abs(v - outer) < 0.1 ? 13.1 : Math.abs(v - inner) < 0.1 ? 14.8 : 13.1 + 1.7 * (outer - v) / (outer - inner))
    })
    k.face('slate', [0, 1, 0], f.p3(-20, Y(14.8), inner), f.p3(-44, Y(14.8), inner), f.p3(-44, Y(13.1), outer), f.p3(-20, Y(13.1), outer))
    for (const t of [-23, -27.5, -32, -36.5]) panel('glass', side(outer), t, 1.2, 6.2, 8.2, 0.07)
    block(poly([-20.7, sign * 8.9], [-20.7, outer + sign * 0.2], [-44, outer + sign * 0.2], [-44, sign * 8.9]), 14.8)
  }

  // Stage house and the lower annex beside it.
  const stage = f.rect(-60.5, -44, -13.7, 12)
  k.walls('tan', dense(stage), base, Y(21))
  k.band('white', stage, Y(20.7), Y(21.2), 0.3)
  k.roof('slate', 'tan', frame(...f.p2(-52.25, -0.85), 142), [-12.85, 12.85, -8.25, 8.25], Y(21.2), Y(22.7), { over: 0.3 })
  for (const v of [-7, 0, 6]) panel('glass', (s, d = 0) => f.p2(-60.5 - d, s), v, 1.6, 16.8, 18.8, 0.07)
  for (const t of [-57, -49]) panel('glass', side(-13.7), t, 1.4, 15.8, 18.3, 0.07)
  block(offset(stage, 0.4), 22.8)
  const annex = f.rect(-60.5, -44, 12, 20.5)
  solid('white', annex, 17.9, 'slate')
  k.band('slate', annex, Y(17.9), Y(18.25), 0.15)
  for (const t of [-56, -49]) panel('glass', side(20.5), t, 1.2, 15.5, 17.1, 0.07)
  block(offset(annex, 0.2), 18.3)
}

function build(ground: Ground, _buildings?: unknown, mobile = false) {
  const kit = new Kit(), obstacles: Obstacle[] = []
  theatre(kit, ground, obstacles, mobile)
  const figure = monuments(kit, f, ground, obstacles, mobile)
  const glass = paint(mobile ? 0x526581 : 0x394251, 'smooth')
  const finish = (color: number) => weather(paint(color, 'smooth'), 'render'), smooth = (color: number) => paint(color, 'smooth')
  const object = kit.build({
    // Repainted between 2023 and 2026: tints from the photographs of March 2026, against the white of the frames.
    pietra: finish(0xdbd0b8), lesena: finish(0xddd3bc), cornice: finish(0xdfd5bf), giunto: smooth(0x8a7e6b), intonaco: finish(0xdcd4c4),
    rosso: finish(0xc46b52), muretto: finish(0xbd6e5c), rosaTerrazza: finish(0xc27461), terrazza: finish(0xd5cab5),
    tan: finish(0xcbb38f), white: finish(0xe1d1b9), coppi: paint(0xa7876f, 'tiles'), slate: paint(0x716a62),
    granito: weather(smooth(0x8f8f87), 'render'), pietraChiara: paint(0xb3aea2), marmo: weather(smooth(0xd9d6cc), 'render'), marmoVecchio: weather(smooth(0xb5b0a4), 'render'),
    pavimento: paint(0xb7aa96), gradini: paint(0x6b6860), alzata: smooth(0x97928a), selciato: finish(0x85827b),
    glass: mobile ? glass : glazing(glass), vetro: mobile ? glass : glazing(smooth(0x46566b)), infisso: smooth(0xe4e6e6),
    porta: smooth(0x2d3431), portaChiara: smooth(0x424b46), buio: smooth(0x1d1f1e), metallo: smooth(0x2f3634), verde: smooth(0x2f7f58), coccio: smooth(0x9d5a40),
    bronzo: smooth(0x4c5f55), bronzoScuro: smooth(0x333c37), scritta: smooth(0x5d5c56), ferro: smooth(0x2b2f2f), ghisa: smooth(0x2c3738), lume: smooth(0xc9cdc6), ciotola: smooth(0x403f3d), agave: smooth(0x5f7a5c),
  })
  object.add(...figure.children)
  if (!mobile) object.add(fregi(f))
  poster(object, f.p2(.1, 0), [Math.sin(52 * Math.PI / 180), -Math.cos(52 * Math.PI / 180)], 285.19, 9.7, .52, 'teatro-rendano', null, (g, w, h) => {
    const testo = 'TEATRO COMUNALE A.RENDANO'
    g.fillStyle = '#7a785e'
    g.font = Math.floor(h * .94) + 'px sans-serif'
    g.textBaseline = 'middle'
    g.scale(w * .97 / g.measureText(testo).width, 1)
    g.fillText(testo, 0, h * .54)
  }, mobile ? 512 : 1000)
  return { object, obstacles }
}

export default { name: 'rendano', replace: ['ab7965ad4c674ad8-1', 'e4d789a1a0674007-0', '1e56d489a69349ab-0'], build } satisfies Place
