import { onPhone } from '../telefono.ts'
import { Builder, Frame, type V3 } from './build.ts'
import { front } from './plan.ts'

// Measured on a photograph of 8 March 2026 rectified on the plane of the wall; the LiDAR gives the same heights and width of the nave.
export const FACADE = { half: 11.65, nave: 6, aisle: 11.75, eave: 17.3, apex: 19.4, cornice: 9.2, outerEave: 9.95, thick: 1.6 }

type P2 = [number, number]
const warm = (k: number): [number, number, number] => [k * 1.34, k * 1.31, k * 1.26]
const AGED: [number, number, number] = [.42, .41, .4], GABLE: [number, number, number] = [1.06, 1.05, 1.03]
const DARK = 0x262120, WOOD = 0x583931, PANEL = 0x80584a, GLASS = 0x9caeb3, IRON = 0x524b40, LEAD = 0x1f1512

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
  let u = 0
  for (let i = 0; i < outer.length - 1; i++) {
    const [a, h] = outer[i], [c, k] = outer[i + 1], v = u + Math.hypot(c - a, k - h) / 8
    // Follow the voussoirs around the curve instead of carrying the horizontal courses through the arch.
    b.quad('stone', [0, 0, 1], [a, h, d], [c, k, d], [...inner[i + 1], d], [...inner[i], d], tint,
      i > 0 && i < outer.length - 2 ? [[u, .041], [v, .041], [v, .052], [u, .052]] : undefined)
    u = v
  }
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
  const main = x === 0, detail = !onPhone(), photo = main && detail, n = detail ? 14 : 6
  const outlines = [...layers, door].map(l => shift(outline(l.hw, 0, l.spring, l.apex, n)))
  const centre: P2 = [x, door.spring * .8]
  const depths = [0, ...layers.map(l => l.depth), .04]
  layers.forEach((l, k) => band(b, outlines[k], outlines[k + 1], l.depth, warm(l.tint)))
  outlines.forEach((line, j) => reveal(b, line, depths[j], depths[j + 1], centre, depths[j + 1] < depths[j], warm(j ? .82 : .92)))
  if (detail) {
    // Mouldings concentric with the arch, above the capitals.
    for (const [k, l] of layers.entries()) {
      const curve = (t: number) => outlines[k].slice(1, -1).map(([a, y], i): P2 => {
        const [u, v] = outlines[k + 1][i + 1]
        return [a + t * (u - a), y + t * (v - y)]
      })
      const outer = curve(.16), inner = curve(.38)
      const depth = l.depth + (main ? .056 : .034)
      band(b, outer, inner, depth, warm(1.32))
      reveal(b, outer, l.depth, depth, centre, false, warm(.79))
      reveal(b, inner, l.depth, depth, centre, true, warm(.7))
    }
  }
  const hole = outlines[outlines.length - 1]
  b.poly('dark', [0, 0, 1], hole.map(([a, y]): V3 => [a, y, .05]), DARK)
  const top = door.spring, width = door.hw * (main ? 1.94 : 1.86)
  const leaf = shift(outline(width / 2, .05, top, door.apex - (main ? .055 : .12), n))
  // Il ritaglio copre otto colonne e sette file, dal basamento alla traversa.
  const wood = (points: P2[], depth: number, tint: number, upper = false) => b.poly(photo ? 'wood' : 'dark', [0, 0, 1],
    points.map(([a, y]): V3 => [a, y, depth]), photo ? 0xffffff : tint,
    photo ? points.map(([a, y]) => [.5 + (a - x) / width, (y - .47) / 2.63 + (upper ? 2 / 7 : 0)]) : undefined)
  if (photo) {
    const left = -width / 2, right = width / 2
    wood([[left, .05], [left, 3.1], [right, 3.1], [right, .05]], .1, WOOD)
    wood([[left, 3.1], ...leaf.slice(1, -1), [right, 3.1]], .1, WOOD, true)
  } else wood(leaf, .1, WOOD)
  if (main) {
    b.box('dark', [-width / 2, width / 2], [.05, .47], [.1, .123], 0x785344)
    b.box('stone', [-1.76, 1.76], [0, .13], [.12, .39], warm(1.12))
    b.box('dark', [-width / 2, width / 2], [.43, .47], [.123, .135], LEAD)
    b.box('dark', [-width / 2, width / 2], [3.07, 3.17], [.1, .127], WOOD)
  }
  b.box('dark', [x - .02, x + .02], [.05, top], [.1, .13], LEAD)
  const step = width / panels, pitch = main ? 2.63 / 7 : step, rows = Math.floor((door.apex - .2) / pitch), rise = door.apex - top
  const radius = (rise * rise + door.hw * door.hw) / (2 * door.hw), half = (h: number) => h < top ? door.hw : door.hw - radius + Math.sqrt(Math.max(0, radius * radius - (h - top) ** 2))
  for (let i = 0; i < panels; i++) for (let j = 0; j < rows; j++) {
    const a = x - width / 2 + step * (i + .5), h = (main ? .47 : .12) + pitch * (j + .5), w = step * .36
    if (h + w >= door.apex - .12) break
    if (Math.abs(a - x) + w > half(h + w) - .08) continue
    b.box('dark', [a - w, a + w], [h - w, h + w], [.1, .128], main ? WOOD : PANEL)
    const inset = photo ? w : w * .78
    wood([[a - inset, h - inset], [a + inset, h - inset], [a + inset, h + inset], [a - inset, h + inset]], .13, 0x684437, h > 3.1)
  }
  for (const u of [x - .18, x + .18]) {
    disc(b, u, 1.24, .05, .14, 'dark', 0x5c4a38, 10)
  }
  // jamb shafts with capitals
  for (const side of [-1, 1]) layers.slice(0, 3).forEach((l, k) => {
    const mid = (layers[k].hw + layers[k + 1].hw) / 2, c = x + side * mid
    if (main && detail) {
      const point = (angle: number, h: number): V3 => [c + .11 * Math.sin(angle), h, l.depth + .11 * Math.cos(angle)]
      for (let i = -4; i < 4; i++) {
        const a = i * Math.PI / 8, z = (i + 1) * Math.PI / 8
        b.quad('stone', [Math.sin(a), 0, Math.cos(a)], point(a, .34), point(z, .34),
          point(z, l.spring - .22), point(a, l.spring - .22), warm(1.26))
      }
      b.box('stone', [c - .16, c + .16], [0, .44], [0, l.depth + .15], warm(.97))
      b.box('stone', [c - .14, c + .14], [1.6, 1.68], [0, l.depth + .14], warm(.86))
      b.box('stone', [c - .19, c + .19], [l.spring + .08, l.spring + .14], [0, l.depth + .17], warm(1.2))
    } else b.box('stone', [c - .1, c + .1], [.15, l.spring - .22], [0, l.depth + .05], warm(1.1))
    b.box('stone', [c - .17, c + .17], [l.spring - .22, l.spring + .08], [0, l.depth + .1], warm(1.04))
    b.box('stone', [c - .2, c + .2], [l.spring - .3, l.spring - .2], [0, l.depth + .13], warm(.88))
    // Three folded leaves under the abacus, with a projecting central rib.
    for (const i of [-1, 0, 1]) {
      const a = c + i * .109, y = l.spring - .29, d = l.depth + .135
      const root: V3 = [c + i * .073, y - .12, d], tip: V3 = [a + i * .024, y + .091, d + .026]
      const rib: V3 = [a, y + .026, d + .066]
      for (const side of [-1, 1]) {
        const edge: V3 = [a + side * .058, y + .012, d + .019]
        b.poly('stone', [0, 0, 1], [root, edge, rib], warm(.97))
        b.poly('stone', [0, 0, 1], [rib, edge, tip], warm(1.16))
      }
    }
  })
}

function disc(b: Builder, x: number, y: number, r: number, d: number, kind: 'stone' | 'dark' | 'glass', tint: number | [number, number, number], n = 24) {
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
  const r = 2
  disc(b, 0, y, r, .06, onPhone() ? 'dark' : 'glass', GLASS, 48)
  for (const q of [-1.62, -.62, .62, 1.62]) {
    const span = Math.sqrt(r * r - q * q)
    b.box('dark', [q - .024, q + .024], [y - span, y + span], [.06, .09], IRON)
  }
  for (const q of [-1, 0, 1]) {
    const span = Math.sqrt(r * r - q * q)
    b.box('dark', [-span, span], [y + q - .024, y + q + .024], [.06, .09], IRON)
  }
  ring(b, 0, y, r, r + .2, .1, warm(.62))
  ring(b, 0, y, r + .2, r + .5, .16, warm(1.18))
  ring(b, 0, y, r + .5, r + .6, .13, warm(.7))
  ring(b, 0, y, r + .6, r + 1.02, .2, warm(1.24))
  ring(b, 0, y, r + 1.02, r + 1.13, .26, warm(.8))
  hood(b, y + .42, r + 1.12, r + 1.64, .5)
  // The arch rests on two raised panels with a dark coping and a thin shaft beside the rose.
  for (const s of [-1, 1]) {
    const box = (from: number, to: number, y0: number, y1: number, d: number, tint: [number, number, number]) =>
      b.box('stone', s < 0 ? [-to, -from] : [from, to], [y0, y1], [0, d], tint)
    box(3.7, 5.3, FACADE.aisle - .1, y + .86, .2, warm(1.02))
    box(3.35, 5.42, y + .86, y + 1, .34, AGED)
    box(3.52, 3.68, FACADE.cornice + .2, y + .6, .16, warm(1.12))
    box(3.44, 3.76, y + .6, y + .86, .24, warm(1.02))
  }
}

/** Weathered round arch over the rose. */
function hood(b: Builder, y: number, r0: number, r1: number, d: number) {
  const n = 18, start = .13, at = (r: number, i: number): P2 => { const w = start + (Math.PI - 2 * start) * i / n; return [r * Math.cos(w), y + r * Math.sin(w)] }
  for (let i = 0; i < n; i++) {
    const [p, q, u, v] = [at(r0, i), at(r0, i + 1), at(r1, i + 1), at(r1, i)], m = (i + .5) * Math.PI / n
    const V = ([a, h]: P2, k: number): V3 => [a, h, k]
    b.quad('stone', [0, 0, 1], V(p, d), V(q, d), V(u, d), V(v, d), warm(.86))
    b.quad('stone', [Math.cos(m), Math.sin(m), 0], V(v, 0), V(u, 0), V(u, d), V(v, d), AGED)
    b.quad('stone', [-Math.cos(m), -Math.sin(m), 0], V(p, 0), V(q, 0), V(q, d), V(p, d), warm(.8))
  }
}

function smallRose(b: Builder, x: number, y: number) {
  disc(b, x, y, .8, .06, 'dark', 0x4d5458, 32)
  // Quatrefoil: four lobes around the centre, with a small hole between each pair.
  const r = (w: number) => {
    const k = (w + Math.PI / 4) % (Math.PI / 2) - Math.PI / 4, c = .32, l = .27
    return c * Math.cos(k) + Math.sqrt(Math.max(0, l * l - (c * Math.sin(k)) ** 2))
  }
  const n = 48, at = (i: number, inner: boolean): V3 => {
    const w = i * 2 * Math.PI / n, q = inner ? r(w) : .84
    return [x + q * Math.cos(w), y + q * Math.sin(w), .13]
  }
  for (let i = 0; i < n; i++) b.quad('stone', [0, 0, 1], at(i, true), at(i + 1, true), at(i + 1, false), at(i, false), warm(.8))
  for (let i = 0; i < 4; i++) { const w = (i + .5) * Math.PI / 2; disc(b, x + .58 * Math.cos(w), y + .58 * Math.sin(w), .075, .14, 'dark', DARK, 8) }
  ring(b, x, y, .82, .98, .17, warm(.66), 24)
  ring(b, x, y, .98, 1.2, .14, warm(1.18), 24)
  ring(b, x, y, 1.2, 1.3, .12, warm(.62), 24)
  ring(b, x, y, 1.3, 1.6, .26, warm(1.08), 24)
}

/** Buttress in two orders: blackened above a moulding, clean stone below it. */
function pier(b: Builder, a0: number, a1: number) {
  const order = (x0: number, x1: number, y0: number, y1: number, d: number, tint: [number, number, number], side: [number, number, number]) => {
    b.quad('stone', [0, 0, 1], [x0, y0, d], [x1, y0, d], [x1, y1, d], [x0, y1, d], tint)
    for (const [a, s] of [[x0, -1], [x1, 1]] as const) b.quad('stone', [s, 0, 0], [a, y0, 0], [a, y0, d], [a, y1, d], [a, y1, 0], side)
  }
  const SOOT: [number, number, number] = [.6, .575, .54], top = 8.05, waist = 5.35
  order(a0, a1, -2.4, waist, .86, warm(.98), warm(.9))
  b.box('stone', [a0 - .08, a1 + .08], [waist, waist + .16], [0, .98], AGED)
  b.quad('stone', [0, 1, 1], [a0, waist + .16, .94], [a1, waist + .16, .94], [a1 - .12, waist + .5, .66], [a0 + .12, waist + .5, .66], AGED)
  order(a0 + .12, a1 - .12, waist + .16, top, .66, SOOT, warm(.72))
  b.quad('stone', [0, 1, .3], [a0 + .06, top, .72], [a1 - .06, top, .72], [a1 - .06, top + .22, 0], [a0 + .06, top + .22, 0], AGED)
  b.box('stone', [a0 - .06, a1 + .06], [-2.4, .45], [0, .96], warm(.84))
}

/** Oval coat of arms: gilt and white for the basilica, green and blue for the archbishop. */
function arms(b: Builder, x: number, y: number, papal: boolean) {
  const oval = (rx: number, ry: number, dx: number, dy: number, d: number, tint: number, n = 20) =>
    b.poly('dark', [0, 0, 1], Array.from({ length: n }, (_, i): V3 => [x + dx + rx * Math.cos(i * 2 * Math.PI / n), y + dy + ry * Math.sin(i * 2 * Math.PI / n), d]), tint)
  oval(.42, .63, 0, 0, .9, 0xb7ab8e)
  oval(.385, .59, 0, 0, .905, 0xe6e2d2)
  const bright = papal ? 0xc9a648 : 0x4c7a4d
  for (const s of [-1, 1]) b.quad('dark', [0, 0, 1], [x + s * .3, y - .28, .91], [x + s * .24, y - .33, .91], [x - s * .2, y + .22, .91], [x - s * .26, y + .17, .91], bright)
  oval(.17, .1, 0, .33, .915, bright, 12)
  b.poly('dark', [0, 0, 1], [[-.17, .17], [.17, .17], [.17, -.1], [0, -.29], [-.17, -.1]].map(([a, h]): V3 => [x + a, y + h, .92]), papal ? 0xb8403a : 0x2f62a8)
  b.poly('dark', [0, 0, 1], [[-.17, .17], [.17, .17], [.17, -.1]].map(([a, h]): V3 => [x + a, y + h, .925]), papal ? 0x3f78b8 : 0x5a8fd0)
}

export function addFacade(b: Builder) {
  const c = Math.cos(front.turn), s = Math.sin(front.turn), F = FACADE
  b.frame = new Frame([front.u, front.v], [c, s], [s, -c])
  const H = F.half, N = F.nave, T = F.thick

  // Body in three pieces: the low tier, the sloping aisle ends and the nave gable.
  const facing = onPhone() ? 'stone' : 'ashlar'
  b.box(facing, [-H, H], [-2.4, F.cornice], [-T, 0], warm(1), { back: false })
  for (const side of [-1, 1]) {
    const q = (a: number, y: number, d: number): V3 => [side * a, y, d]
    b.poly(facing, [0, 0, 1], [q(N, F.cornice, 0), q(H, F.cornice, 0), q(H, F.outerEave, 0), q(N, F.aisle, 0)], warm(1))
    b.poly('stone', [side, 0, 0], [q(H, F.cornice, -T), q(H, F.cornice, 0), q(H, F.outerEave, 0), q(H, F.outerEave, -T)], warm(.95))
    b.poly('stone', [0, 1, 0], [q(N, F.aisle + .06, 0.15), q(H, F.outerEave + .06, .15), q(H, F.outerEave + .06, -T), q(N, F.aisle + .06, -T)], warm(.8))
    b.poly('stone', [0, 0, 1], [q(N, F.aisle, .3), q(H, F.outerEave, .3), q(H, F.outerEave + .2, .3), q(N, F.aisle + .2, .3)], AGED)
    b.poly('stone', [0, -1, 0], [q(N, F.aisle, 0), q(H, F.outerEave, 0), q(H, F.outerEave, .3), q(N, F.aisle, .3)], AGED)
    b.poly('stone', [0, 1, 0], [q(N, F.aisle + .2, .3), q(H, F.outerEave + .2, .3), q(H, F.outerEave + .2, 0), q(N, F.aisle + .2, 0)], AGED)
  }
  b.box(facing, [-N, N], [F.cornice, F.aisle], [-T, 0], warm(1), { back: false })
  b.box(facing, [-N, N], [F.aisle, F.eave], [-T, 0], GABLE, { back: false })
  const g = (a: number, y: number, d: number): V3 => [a, y, d]
  b.poly(facing, [0, 0, 1], [g(-N, F.eave, 0), g(N, F.eave, 0), g(0, F.apex, 0)], GABLE)
  for (const side of [-1, 1]) {
    const e = g(side * N, F.eave, 0), t = g(0, F.apex, 0)
    b.poly('stone', [side, 1, 0], [[e[0] + side * .12, e[1] - .02, .18], [0, F.apex + .22, .18], [0, F.apex + .22, -T], [e[0] + side * .12, e[1] - .02, -T]], warm(.72))
    b.poly('stone', [0, 0, 1], [[e[0] + side * .12, e[1] - .02, .18], [0, F.apex + .22, .18], [t[0], t[1], .18], [e[0], e[1] - .26, .18]], AGED)
  }

  for (const side of [-1, 1]) {
    const span = (from: number, to: number): [number, number] => side < 0 ? [-to, -from] : [from, to]
    pier(b, ...span(9.65, 11.7))
    pier(b, ...span(4.85, 6.45))
    arms(b, side * 5.65, 4.3, side > 0)
    smallRose(b, side * 7.75, 7)
    // String courses: over the side portals, beside the main one and between the inner buttresses.
    b.box('stone', span(6.45, 9.65), [4.95, 5.1], [0, .24], AGED)
    b.box('stone', span(3, 4.85), [1.6, 1.74], [0, .16], warm(.8))
    b.box('stone', span(3, 4.85), [3.2, 3.34], [0, .12], warm(.94))
    b.box('stone', span(3, 4.85), [-.4, .5], [0, .14], warm(.86))
  }

  b.box('stone', [-H, H], [F.cornice - .3, F.cornice - .08], [0, .2], warm(1.12))
  b.box('stone', [-H, H], [F.cornice - .08, F.cornice + .08], [0, .34], AGED)
  b.box('stone', [-4.85, 4.85], [6.94, 7.08], [0, .2], AGED)

  mainRose(b, 12.36)

  b.poly('photostone', [0, 0, 1], [g(3.6, 15.4, .02), g(5.2, 15.4, .02), g(5.2, 16.95, .02), g(3.6, 16.95, .02)], 0xffffff,
    [[0, 0], [1, 0], [1, 1], [0, 1]])

  portal(b, 0, [
    { hw: 2.97, spring: 3.35, apex: 6.7, depth: .36, tint: 1.1 }, { hw: 2.62, spring: 3.35, apex: 6.32, depth: .2, tint: .8 },
    { hw: 2.36, spring: 3.35, apex: 6, depth: .34, tint: 1.16 }, { hw: 2.02, spring: 3.35, apex: 5.62, depth: .12, tint: .78 },
  ], { hw: 1.68, spring: 3.3, apex: 5.22 }, 8)
  for (const side of [-1, 1]) portal(b, side * 7.75, [
    { hw: 1.7, spring: 2.35, apex: 4.75, depth: .3, tint: 1.1 }, { hw: 1.5, spring: 2.35, apex: 4.48, depth: .16, tint: .8 },
    { hw: 1.34, spring: 2.35, apex: 4.24, depth: .28, tint: 1.16 }, { hw: 1.18, spring: 2.35, apex: 3.98, depth: .1, tint: .78 },
  ], { hw: 1.03, spring: 2.3, apex: 3.68 }, 5)

  // Iron cross on a small stone pedestal.
  b.box('stone', [-.22, .22], [F.apex + .1, F.apex + .4], [-.45, 0], warm(.8))
  b.box('stone', [-.13, .13], [F.apex + .4, F.apex + .85], [-.36, -.09], warm(.8))
  b.box('dark', [-.035, .035], [F.apex + .85, F.apex + 2.15], [-.26, -.19], 0x4d3a30)
  b.box('dark', [-.32, .32], [F.apex + 1.78, F.apex + 1.85], [-.26, -.19], 0x4d3a30)
  b.frame = null
}
