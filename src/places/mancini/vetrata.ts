import { shapeOf } from '../../buildings.ts'
import { mix } from '../../geo.ts'
import { facciata } from '../facciata.ts'
import type { P2, P3 } from '../kit.ts'
import { liscio } from '../profili.ts'
import { volume, type Tratto } from './rilievo.ts'

const body = '15631668e3cd47be-0'
export const curva = [1, 2, 3, 4, 5].map(i => body + ':' + i)

export function vetrata(t: Tratto) {
  const { k, part, obstacles, ground } = t
  const [middle, round, north, tower, south] = curva.map(part)
  for (const b of [middle, north, tower, south]) volume(t, b, 'white')
  const base = ground(...round.ring[2]), top = shapeOf(round, ground).top
  const a = round.ring[0], b = round.ring.at(-1)!, f = facciata(k, a, b, base)
  const { at, width, out } = f, half = width / 2, eave = top - base, sill = 3.21
  const point = (x: number, y: number, d: number): P3 => {
    const [u, v] = at(x, d)
    return [u, base + y, v]
  }

  // The straight sides of the semi-ellipse continue into the two wings.
  const segments = 20
  const arc = (i: number, scale: number): P2 => {
    const angle = Math.PI * i / segments
    return at(-half * Math.cos(angle) * scale, (2.43 + 8.67 * Math.sin(angle)) * scale)
  }
  const plan = (scale: number) => [at(-half * scale), ...Array.from({ length: segments + 1 }, (_, i) => arc(i, scale)), at(half * scale)]
  const foyer = plan(.76), roof = plan(1)
  k.prism('dark', foyer, base - .83, base + sill, 'metal')
  k.cap('white', roof, top)
  k.cap('sand', plan(.83), base + sill - .24, [], true)
  obstacles.push({ ring: foyer, top: base + sill, edificio: round.edificio },
    { ring: roof, top: top + 1.05, edificio: round.edificio, overhead: true })
  for (const s of [-1, 1]) {
    const wing = f.footprint(s * (half - 1.41), 2.82, 2.44, -.25)
    k.prism('white', wing, base - .83, top)
    for (const y of [4.1, 7.89]) f.panel('blue', s * (half - 1.36), y, 1.47, 2.08, 2.48)
    obstacles.push({ ring: wing, top, edificio: round.edificio })
  }
  for (let i = 0; i <= segments; i += 4) {
    const p = arc(i, .82)
    liscio(k, 'stone', p, base, [[.35, -.65], [.35, sill]], 12)
    const ring = Array.from({ length: 8 }, (_, j): P2 => [p[0] + .35 * Math.cos(j * Math.PI / 4), p[1] + .35 * Math.sin(j * Math.PI / 4)])
    obstacles.push({ ring, top: base + sill, edificio: round.edificio })
  }
  for (let i = 0; i < segments; i++) {
    const p = arc(i, .76), q = arc(i + 1, .76)
    const normal: P3 = [p[1] - q[1], 0, q[0] - p[0]]
    const onGlass = (j: number, y: number, d: number): P3 => {
      const [x, z] = arc(j, mix(.83, 1, (y - sill) / (eave - sill)) + d)
      return [x, base + y, z]
    }
    const panel = (m: string, from: number, to: number, low: number, high: number, d: number) =>
      k.face(m, normal, onGlass(from, low, d), onGlass(to, low, d), onGlass(to, high, d), onGlass(from, high, d))
    panel('stone', i, i + 1, sill - .26, sill, .015)
    panel('steel', i, i + 1, eave - .21, eave, .006)
    for (let j = 0; j < 7; j++) {
      const low = mix(sill, eave - .21, j / 7), high = mix(sill, eave - .21, (j + 1) / 7)
      const tone = (i * 3 + j * 7) % 13
      panel(tone < 3 ? 'glass' : j > 4 || i === 12 ? 'sky' : 'blue', i, i + 1, low, high, 0)
      if (tone < 4) panel(j > 3 ? 'aluminium' : 'sky', i + .14, i + .27, low + .07, high - .05, .002)
      panel('aluminium', i, i + 1, low, low + .055, .004)
    }
    panel('aluminium', i, i + .043, sill, eave - .17, .006)
    const rail = facciata(k.details, arc(i, 1), arc(i + 1, 1), top)
    rail.panel('steel', -rail.width / 2, 0, .051, 1.04, 0)
    for (const y of [.22, .47, .72, .98]) rail.panel('steel', 0, y, rail.width + .02, .052, 0)
    k.panel('metal', p, q, base + .25, base + 2.93, [normal[0], normal[2]], .025)
    const door = i === 9 || i === 10
    k.panel(door ? 'blue' : 'glass', p, q, base + (door ? .02 : .41), base + 2.81, [normal[0], normal[2]], .045)
    k.panel('steel', p, q, base + 2.29, base + 2.36, [normal[0], normal[2]], .056)
    k.panel('steel', p, arc(i + .065, .76), base + .28, base + 2.87, [normal[0], normal[2]], .07)
  }

  const side = facciata(k, middle.ring[4], a, base)
  side.panel('steel', -.12, .02, 6.63, 2.82, .046)
  for (let j = -8; j <= 8; j++) side.panel('dark', -.12 + j * .37, .1, .29, 2.64, .063)
  for (const x of [-2.84, 0, 2.84]) {
    side.oval('stone', x, 4.7, .66, .66, .06)
    side.oval('dark', x, 4.7, .52, .52, .09)
  }

  // The stepped wall and the ribs over the terrace are visible above the glass from both ends of the street.
  const step = (w: number, z: number, back: number, y: number, h: number) => {
    const ring = f.footprint(0, w, z, back)
    k.prism('white', ring, base + y, base + h, 'stone')
    obstacles.push({ ring, top: base + h, edificio: middle.edificio })
  }
  step(15.6, .18, -6.1, 9.5, 17.42)
  f.block('white', 0, 17.16, 12.21, .26, 1.56)
  step(13.6, -.22, -6.54, 16.84, 18.38)
  step(11.9, -1.12, -6.9, 17.52, 19.3)
  const crown = shapeOf(tower, ground).top - base
  step(13.2, -5.42, -12.4, 13.42, crown - 1.07)
  step(12.04, -5.6, -12.6, crown - 1.21, crown)
  f.block('metal', 0, crown - 1.12, 13.6, .17, -5.14, -5.63)
  f.oval('steel', 0, crown - 1.12, 1.84, 1.84, -5.02, 32)
  f.oval('silver', 0, crown - 1.12, 1.67, 1.67, -4.98, 32)
  for (const x of [-2.45, 2.45]) {
    f.oval('stone', x, 16.24, .93, .93, .28)
    f.oval('dark', x, 16.24, .74, .74, .35)
  }
  for (const [n, height, d, radius, foot] of [[11, 19.51, .08, 1.42, 17.39], [7, 12.52, 4.64, 1.01, eave]]) {
    obstacles.push({ ring: f.footprint(0, (n - 1) * 1.08 + .18, d + radius, d - radius),
      top: base + height + radius, edificio: round.edificio, overhead: true })
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 1.08
      const rib = (s: number, angle: number, r: number) => point(x + s * .09, height + r * Math.sin(angle), d + r * Math.cos(angle))
      for (let j = 0; j < 8; j++) {
        const u = Math.PI * j / 8, v = Math.PI * (j + 1) / 8
        for (const s of [-1, 1]) {
          k.face('white', [s * out[1], 0, -s * out[0]], rib(s, u, radius), rib(s, v, radius), rib(s, v, radius - .17), rib(s, u, radius - .17))
          const r = s === 1 ? radius : radius - .17
          k.face('stone', [0, s, 0], rib(1, u, r), rib(1, v, r), rib(-1, v, r), rib(-1, u, r))
        }
      }
      for (const z of [d + radius, d - radius + .17])
        f.block('white', x, foot, .18, height - foot, z, z - .17)
    }
  }
  for (const x of [-4.6, 4.64]) {
    liscio(k, 'metal', at(x, -10.65), base + crown, [[.15, -.1], [.11, 4.88]], 8)
    f.block('steel', x, crown + 2.8, .45, 1.95, -10.39, -10.88)
    obstacles.push({ ring: f.footprint(x, .45, -10.39, -10.88), top: base + crown + 4.88, edificio: tower.edificio })
  }
}
