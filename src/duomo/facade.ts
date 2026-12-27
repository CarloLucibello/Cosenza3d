import { Builder, Frame, type V3 } from './build.ts'
import { front } from './plan.ts'

// Measured on the frontal photographs (scale from the width of the facade, 23.4 m, and from a standing person).
export const FACADE = { half: 11.85, nave: 5.35, aisle: 12.7, eave: 16.4, apex: 18.1, cornice: 9.2, outerEave: 9.97, thick: 1.6 }

type P2 = [number, number]
const warm = (k: number): [number, number, number] => [k * 1.34, k * 1.31, k * 1.26]
const AGED: [number, number, number] = [.42, .41, .4], GABLE: [number, number, number] = [1.06, 1.05, 1.03]
const DARK = 0x262120, WOOD = 0x3e2720, GLASS = 0x536889, IRON = 0x2a2a30, LEAD = 0x231914

/** Two-centred pointed arch from the base up the jambs to the apex and down again. */
function outline(hw: number, base: number, spring: number, apex: number, n = 6): P2[] {
  const h = apex - spring, r = (h * h + hw * hw) / (2 * hw), top = Math.acos((r - hw) / r)
  const left: P2[] = [], right: P2[] = []
  for (let i = 0; i <= n; i++) {
    const t = top * i / n, x = hw - r + r * Math.cos(t), y = spring + r * Math.sin(t)
    right.push([x, y]); left.push([-x, y])
  }
  return [[-hw, base], ...left, ...right.reverse().slice(1), [hw, base]]
}

function band(b: Builder, outer: P2[], inner: P2[], d: number, tint: [number, number, number]) {
  for (let i = 0; i < outer.length - 1; i++)
    b.quad('stone', [0, 0, 1], [outer[i][0], outer[i][1], d], [outer[i + 1][0], outer[i + 1][1], d], [inner[i + 1][0], inner[i + 1][1], d], [inner[i][0], inner[i][1], d], tint)
}

function reveal(b: Builder, line: P2[], d0: number, d1: number, centre: P2, inward: boolean, tint: [number, number, number]) {
  for (let i = 0; i < line.length - 1; i++) {
    const [p, q] = [line[i], line[i + 1]], s = inward ? -1 : 1
    const hint: V3 = [s * ((p[0] + q[0]) / 2 - centre[0]), s * ((p[1] + q[1]) / 2 - centre[1]), 0]
    b.quad('stone', hint, [p[0], p[1], d0], [q[0], q[1], d0], [q[0], q[1], d1], [p[0], p[1], d1], tint)
  }
}

interface Layer { hw: number, spring: number, apex: number, depth: number, tint: number }

function portal(b: Builder, x: number, layers: Layer[], door: { hw: number, spring: number, apex: number }, panels: number) {
  const shift = (o: P2[]): P2[] => o.map(([a, y]) => [a + x, y])
  const outlines = [...layers.map(l => shift(outline(l.hw, 0, l.spring, l.apex))), shift(outline(door.hw, 0, door.spring, door.apex))]
  const centre: P2 = [x, door.spring * .8]
  const depths = [0, ...layers.map(l => l.depth), .04]
  layers.forEach((l, k) => band(b, outlines[k], outlines[k + 1], l.depth, warm(l.tint)))
  outlines.forEach((line, j) => reveal(b, line, depths[j], depths[j + 1], centre, depths[j + 1] < depths[j], warm(j ? .82 : .92)))
  const hole = outlines[outlines.length - 1]
  b.poly('dark', [0, 0, 1], hole.map(([a, y]): V3 => [a, y, .05]), DARK)
  const leaf = shift(outline(door.hw * .93, .05, door.spring, door.apex - .12))
  b.poly('dark', [0, 0, 1], leaf.map(([a, y]): V3 => [a, y, .1]), WOOD)
  const top = door.spring
  b.box('dark', [x - .025, x + .025], [.05, top], [.1, .13], IRON)
  const cols = panels, rows = Math.floor((top - .4) / .6)
  for (let i = 1; i < cols; i++) {
    const a = x - door.hw * .93 + door.hw * 1.86 * i / cols
    if (Math.abs(a - x) > .06) b.box('dark', [a - .014, a + .014], [.2, top], [.1, .12], LEAD)
  }
  for (let j = 0; j <= rows; j++) b.box('dark', [x - door.hw * .93, x + door.hw * .93], [.3 + j * .6 - .014, .3 + j * .6 + .014], [.1, .12], LEAD)
  for (const u of [x - .18, x + .18]) {
    disc(b, u, 1.24, .085, .14, 'dark', 0x947047, 12)
    b.box('dark', [u - .023, u + .023], [1.01, 1.26], [.14, .21], 0xb19360)
  }
  // jamb shafts with capitals
  for (const side of [-1, 1]) layers.slice(0, 3).forEach((l, k) => {
    if (k === 1) return
    const mid = (layers[k].hw + layers[k + 1].hw) / 2, c = x + side * mid
    b.box('stone', [c - .1, c + .1], [.15, l.spring - .22], [0, l.depth + .05], warm(1.1))
    b.box('stone', [c - .17, c + .17], [l.spring - .22, l.spring + .08], [0, l.depth + .1], warm(1.04))
  })
}

function disc(b: Builder, x: number, y: number, r: number, d: number, kind: 'stone' | 'dark', tint: number | [number, number, number], n = 24) {
  b.poly(kind, [0, 0, 1], Array.from({ length: n }, (_, i): V3 => [x + r * Math.cos(i * 2 * Math.PI / n), y + r * Math.sin(i * 2 * Math.PI / n), d]), tint)
}

function ring(b: Builder, x: number, y: number, r0: number, r1: number, d: number, tint: [number, number, number], n = 32) {
  for (let i = 0; i < n; i++) {
    const s = i * 2 * Math.PI / n, t = (i + 1) * 2 * Math.PI / n
    const p = (r: number, w: number): V3 => [x + r * Math.cos(w), y + r * Math.sin(w), d]
    b.quad('stone', [0, 0, 1], p(r1, s), p(r1, t), p(r0, t), p(r0, s), tint)
    b.quad('stone', [Math.cos((s + t) / 2), Math.sin((s + t) / 2), 0], [x + r1 * Math.cos(s), y + r1 * Math.sin(s), 0], [x + r1 * Math.cos(t), y + r1 * Math.sin(t), 0], p(r1, t), p(r1, s), warm(.9))
  }
}

function mainRose(b: Builder, y: number) {
  const r = 1.9
  disc(b, 0, y, r, .06, 'dark', GLASS, 32)
  for (let k = -1; k <= 1; k++) {
    const q = k * r / 2, span = Math.sqrt(r * r - q * q)
    b.box('dark', [q - .028, q + .028], [y - span, y + span], [.06, .09], IRON)
    b.box('dark', [-span, span], [y + q - .028, y + q + .028], [.06, .09], IRON)
  }
  ring(b, 0, y, r, r + .2, .1, warm(.62))
  ring(b, 0, y, r + .2, r + .75, .12, warm(1.32))
  ring(b, 0, y, r + .75, r + .87, .1, warm(.7))
  ring(b, 0, y, r + .87, r + 1.4, .2, warm(1.24))
  ring(b, 0, y, r + 1.4, r + 1.62, .26, warm(.86))
  hood(b, y, r + 1.62, r + 1.95, .5)
}

/** Weathered round arch over the rose, resting on short jambs. */
function hood(b: Builder, y: number, r0: number, r1: number, d: number) {
  const n = 18, at = (r: number, i: number): P2 => [r * Math.cos(i * Math.PI / n), y + r * Math.sin(i * Math.PI / n)]
  for (let i = 0; i < n; i++) {
    const [p, q, u, v] = [at(r0, i), at(r0, i + 1), at(r1, i + 1), at(r1, i)], m = (i + .5) * Math.PI / n
    const V = ([a, h]: P2, k: number): V3 => [a, h, k]
    b.quad('stone', [0, 0, 1], V(p, d), V(q, d), V(u, d), V(v, d), warm(.74))
    b.quad('stone', [Math.cos(m), Math.sin(m), 0], V(v, 0), V(u, 0), V(u, d), V(v, d), AGED)
    b.quad('stone', [-Math.cos(m), -Math.sin(m), 0], V(p, 0), V(q, 0), V(q, d), V(p, d), warm(.8))
  }
}

function smallRose(b: Builder, x: number, y: number) {
  disc(b, x, y, .73, .06, 'dark', DARK, 32)
  const at = (i: number, inner: boolean): V3 => {
    const a = i * Math.PI / 32
    const r = inner ? .42 + Math.sqrt(Math.abs(Math.cos(4*a))) * .18 : .74
    return [x + r * Math.cos(a), y + r * Math.sin(a), .15]
  }
  for (let i = 0; i < 64; i++) {
    b.quad('stone', [0, 0, 1], at(i, true), at(i+1, true), at(i+1, false), at(i, false), warm(.61))
  }
  ring(b, x, y, .72, 1.12, .12, warm(1.3), 20)
  ring(b, x, y, 1.12, 1.24, .1, warm(.66), 20)
  ring(b, x, y, 1.24, 1.62, .28, warm(1.12), 20)
}

function pier(b: Builder, a0: number, a1: number, top: number) {
  const prof: P2[] = [[0, -.4], [.78, -.4], [.78, top - .5], [0, top]]
  const edge = (p: P2, q: P2, tint: [number, number, number]) => {
    const hint: V3 = [0, -(q[0] - p[0]), q[1] - p[1]]
    b.quad('stone', hint, [a0, p[1], p[0]], [a1, p[1], p[0]], [a1, q[1], q[0]], [a0, q[1], q[0]], tint)
  }
  prof.forEach((p, i) => { const q = prof[(i + 1) % prof.length]; if (i === 3) return; edge(p, q, i === 2 ? AGED : warm(.98)) })
  for (const [a, s] of [[a0, -1], [a1, 1]] as const) b.poly('stone', [s, 0, 0], prof.map(([d, y]): V3 => [a, y, d]), warm(.88))
  b.box('stone', [a0 - .06, a1 + .06], [-.4, .6], [0, .9], warm(.84))
  b.box('stone', [a0 - .08, a1 + .08], [5.5, 5.66], [0, .92], AGED)
}

function shield(b: Builder, x: number, y: number, flip: boolean) {
  const p: V3[] = [[x - .3, y + .45, .8], [x + .3, y + .45, .8], [x + .3, y - .1, .8], [x, y - .5, .8], [x - .3, y - .1, .8]]
  b.poly('dark', [0, 0, 1], p, flip ? 0x8a3a30 : 0x3f5f8c)
  b.poly('dark', [0, 0, 1], p.map(([a, h, d]): V3 => [x + (a - x) * .62, y + (h - y) * .62 - .02, d + .01]), flip ? 0xc4aa62 : 0xcfcdbd)
}

export function addFacade(b: Builder) {
  const c = Math.cos(front.turn), s = Math.sin(front.turn), F = FACADE
  b.frame = new Frame([front.u, front.v], [c, s], [s, -c])
  const H = F.half, N = F.nave, T = F.thick

  // Body in three pieces: the low tier, the sloping aisle ends and the nave gable.
  b.box('stone', [-H, H], [-.4, F.cornice], [-T, 0], warm(1), { back: false })
  for (const side of [-1, 1]) {
    const q = (a: number, y: number, d: number): V3 => [side * a, y, d]
    b.poly('stone', [0, 0, 1], [q(N, F.cornice, 0), q(H, F.cornice, 0), q(H, F.outerEave, 0), q(N, F.aisle, 0)], warm(1))
    b.poly('stone', [side, 0, 0], [q(H, F.cornice, -T), q(H, F.cornice, 0), q(H, F.outerEave, 0), q(H, F.outerEave, -T)], warm(.95))
    b.poly('stone', [0, 1, 0], [q(N, F.aisle + .06, 0.15), q(H, F.outerEave + .06, .15), q(H, F.outerEave + .06, -T), q(N, F.aisle + .06, -T)], warm(.8))
    b.poly('stone', [0, 0, 1], [q(N, F.aisle - .02, .15), q(H, F.outerEave - .02, .15), q(H, F.outerEave + .2, .3), q(N, F.aisle + .2, .3)], AGED)
  }
  b.box('stone', [-N, N], [F.cornice, 12.6], [-T, 0], warm(1), { back: false })
  b.box('stone', [-N, N], [12.6, F.eave], [-T, 0], GABLE, { back: false })
  const g = (a: number, y: number, d: number): V3 => [a, y, d]
  b.poly('stone', [0, 0, 1], [g(-N, F.eave, 0), g(N, F.eave, 0), g(0, F.apex, 0)], GABLE)
  for (const side of [-1, 1]) {
    const e = g(side * N, F.eave, 0), t = g(0, F.apex, 0)
    b.poly('stone', [side, 1, 0], [[e[0] + side * .12, e[1] - .02, .18], [0, F.apex + .22, .18], [0, F.apex + .22, -T], [e[0] + side * .12, e[1] - .02, -T]], warm(.72))
    b.poly('stone', [0, 0, 1], [[e[0] + side * .12, e[1] - .02, .18], [0, F.apex + .22, .18], [t[0], t[1], .18], [e[0], e[1] - .26, .18]], AGED)
  }

  for (const side of [-1, 1]) {
    pier(b, side * 9.25, side * H, 8.1)
    pier(b, side * 4.55, side * 5.95, 8.1)
    shield(b, side * 5.25, 4.4, side > 0)
    b.box('stone', [side * 3.55 - .1, side * 3.55 + .1], [F.cornice + .2, 12.6], [0, .22], warm(1.08))
    b.box('stone', [side * 3.55 - .15, side * 3.55 + .15], [10.8, 11], [0, .26], warm(1.1))
    smallRose(b, side * 7.45, 7.3)
  }

  b.box('stone', [-H, H], [F.cornice - .35, F.cornice - .1], [0, .24], warm(1.12))
  b.box('stone', [-H, H], [F.cornice - .1, F.cornice + .06], [0, .36], AGED)
  for (const side of [-1, 1]) b.box('stone', side < 0 ? [-4.5, -2.6] : [2.6, 4.5], [6.9, 7.06], [0, .22], AGED)
  for (const [a, z] of [[-H, -1.8], [1.8, H]])
    b.box('stone', [a, z], [3.95, 4.05], [0, .1], warm(1.04))
  for (const [a, z] of [[-H, -8.85], [-6.65, -1.8], [1.8, 6.65], [8.85, H]])
    b.box('stone', [a, z], [-.4, .6], [0, .12], warm(.86))

  mainRose(b, 12.2)

  b.poly('photostone', [0, 0, 1], [g(3.4, 14.5, .02), g(5, 14.5, .02), g(5, 16.05, .02), g(3.4, 16.05, .02)], 0xffffff,
    [[0, 0], [1, 0], [1, 1], [0, 1]])

  portal(b, 0, [
    { hw: 2.9, spring: 3.9, apex: 6.9, depth: .36, tint: 1.22 }, { hw: 2.55, spring: 3.7, apex: 6.55, depth: .22, tint: .9 },
    { hw: 2.25, spring: 3.5, apex: 6.25, depth: .36, tint: 1.25 }, { hw: 1.95, spring: 3.3, apex: 5.95, depth: .14, tint: .85 },
  ], { hw: 1.7, spring: 3.1, apex: 5.6 }, 6)
  for (const side of [-1, 1]) portal(b, side * 7.75, [
    { hw: 1.7, spring: 2.8, apex: 4.65, depth: .3, tint: 1.22 }, { hw: 1.5, spring: 2.65, apex: 4.45, depth: .18, tint: .9 },
    { hw: 1.32, spring: 2.5, apex: 4.25, depth: .3, tint: 1.25 }, { hw: 1.15, spring: 2.4, apex: 4.1, depth: .12, tint: .85 },
  ], { hw: 1, spring: 2.3, apex: 3.95 }, 2)

  // cross
  b.box('stone', [-.1, .1], [F.apex + .2, F.apex + 2.0], [-.1, .1], warm(.9))
  b.box('stone', [-.5, .5], [F.apex + 1.35, F.apex + 1.55], [-.1, .1], warm(.9))
  b.frame = null
}
