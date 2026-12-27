import type { Ground } from '../../geo.ts'
import type { P2, P3 } from '../kit.ts'
import { area, bar, box, deck, lerp, local, outward, point, pt, ring, uv, type Site } from './vaglio-lise-comune.ts'

// The raised forecourt, the access ramp and the two ramps down to the car park, from the LiDAR and the aerial view.
const centre: [number, number] = [-8, 6], radius = 22
const up: P3 = [0, 1, 0]
const rampTop = (v: number) => 199.75 + (deck - 199.75) * Math.min(1, Math.max(0, (v + 116) / 71))

const circle = (r: number, from = 0, to = 360, steps = 28) => Array.from({ length: steps + (to - from < 360 ? 1 : 0) }, (_, i): [number, number] => {
  const a = (from + (to - from) * i / steps) * Math.PI / 180
  return [centre[0] + r * Math.cos(a), centre[1] + r * Math.sin(a)]
})

const densify = (r: P2[], step = 8) => r.flatMap((a, i) => {
  const b = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step))
  return Array.from({ length: n }, (_, k) => lerp(a, b, k / n))
})

/** Dark openings of the lower floor where the wall is tall enough. */
function openings(s: Site, r: P2[], ground: Ground, courtyard: boolean) {
  const sign = area(r) * (courtyard ? -1 : 1)
  r.forEach((a, i) => {
    const b = r[(i + 1) % r.length], mid = lerp(a, b, .5), base = ground(...mid)
    if (deck - base < 2.8 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 3.5) return
    s.kit.panel('dark', lerp(a, b, .14), lerp(a, b, .86), base + .15, deck - 1.05, outward(a, b, sign), .07)
  })
}

function railing(s: Site, m: string, line: P2[], y: (p: P2) => number, height = 1) {
  const { near } = s
  line.slice(1).forEach((b, i) => {
    const a = line[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4))
    for (let k = 0; k < n; k++) {
      const p = lerp(a, b, k / n), q = lerp(a, b, (k + 1) / n)
      bar(near, m, pt(p, y(p)), pt(p, y(p) + height), .1)
      bar(near, m, pt(p, y(p) + height), pt(q, y(q) + height), .09)
      bar(near, m, pt(p, y(p) + height * .6), pt(q, y(q) + height * .6), .16)
    }
  })
}

/** A sloping strip with thickness: points are [u, v, height]. */
function strip(s: Site, line: [number, number, number][], half: number) {
  const { kit, obstacles } = s
  const sides = line.map(([u, v, y], i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
    const du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv)
    return { left: uv(u - dv / l * half, v + du / l * half), right: uv(u + dv / l * half, v - du / l * half), y }
  })
  sides.slice(1).forEach((q, i) => {
    const p = sides[i]
    const top = [pt(p.left, p.y), pt(q.left, q.y), pt(q.right, q.y), pt(p.right, p.y)]
    kit.face('stone', up, ...top)
    kit.face('concrete', [0, -1, 0], ...top.map(([x, y, z]): P3 => [x, y - .55, z]))
    for (const [a, b, c] of [[p.left, q.left, p.right], [p.right, q.right, p.left]])
      kit.face('concrete', [a[0] - c[0], 0, a[1] - c[1]], pt(a, p.y - .55), pt(b, q.y - .55), pt(b, q.y), pt(a, p.y))
    obstacles.push({ ring: [p.left, q.left, q.right, p.right], top: Math.max(p.y, q.y) + 1, overhead: true })
  })
  for (const edge of ['left', 'right'] as const) {
    const at = sides.map(q => q[edge]), y = sides.map(q => q.y)
    at.slice(1).forEach((b, i) => {
      const a = at[i]
      bar(kit, 'white', [a[0], y[i] + .65, a[1]], [b[0], y[i + 1] + .65, b[1]], .28)
      bar(s.near, 'white', [a[0], y[i], a[1]], [a[0], y[i] + .72, a[1]], .1)
    })
  }
}

function cars(s: Site) {
  const { near } = s
  // [u, v, heading in the station frame, colour]
  const list: [number, number, number, string][] = []
  const colours = ['white', 'dark', 'red', 'white', 'blue', 'white', 'dark']
  const row = (a: [number, number], b: [number, number], step: number, turn: number) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), along = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI
    for (let t = step / 2, i = 0; t < l; t += step, i++) {
      if ((list.length * 7 + i) % 9 === 4) continue
      list.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l, along + turn, colours[list.length % colours.length]])
    }
  }
  row([30.5, -22], [33, 16], 2.7, 90)
  row([28, 24], [3, 44], 2.8, 90)
  row([-4, 43], [-26, 41], 5.6, 0)
  row([-49, -12], [-47, 6], 2.7, 90)
  for (const [u, v, heading, colour] of list) {
    const a = heading * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a)
    const rect = (l0: number, l1: number, w: number) => ring([
      [u + c * l0 - sn * w, v + sn * l0 + c * w], [u + c * l1 - sn * w, v + sn * l1 + c * w],
      [u + c * l1 + sn * w, v + sn * l1 - c * w], [u + c * l0 + sn * w, v + sn * l0 - c * w]])
    const body = rect(-2.05, 2.05, .88), low = rect(-1.35, .9, .82), high = rect(-.95, .35, .72)
    s.obstacles.push({ ring: body, top: deck + 1.45 })
    near.walls('dark', rect(-1.7, 1.7, .78), deck + .2, deck + .34)
    // Four wheels as octagons just proud of the flanks.
    for (const l of [-1.35, 1.35]) for (const w of [-.91, .91]) {
      const at = (dl: number, y: number) => pt(uv(u + c * (l + dl) - sn * w, v + sn * (l + dl) + c * w), y)
      const o = uv(0, 0), q = uv(-sn * w, c * w)
      near.face('dark', [q[0] - o[0], 0, q[1] - o[1]], ...Array.from({ length: 8 }, (_, i) => at(.34 * Math.cos(i * Math.PI / 4), deck + .34 + .34 * Math.sin(i * Math.PI / 4))))
    }
    near.walls(colour, body, deck + .32, deck + .9); near.cap(colour, body, deck + .9)
    // Cabin with raked windows, narrower at the top.
    const middle = pt(uv(u - c * .25, v - sn * .25), deck + 1.1)
    low.forEach((p, i) => {
      const j = (i + 1) % 4, q = [pt(p, deck + .9), pt(low[j], deck + .9), pt(high[j], deck + 1.45), pt(high[i], deck + 1.45)]
      near.face('glass', [(q[0][0] + q[1][0]) / 2 - middle[0], .4, (q[0][2] + q[1][2]) / 2 - middle[2]], ...q)
    })
    near.cap(colour, high, deck + 1.45)
  }
}

export function forecourt(s: Site, ground: Ground) {
  const { kit, obstacles, mobile } = s
  const footing = (x: number, z: number) => ground(x, z) - 1

  const outline = densify(ring([
    [73, 8], [73, 78], [72, 97], [-93, 97], [-93, 62], [-96, 12], [-100, 9], [-101, -5], [-90, -15], [-75, -22], [-58, -22],
    [-45, -18], [-45, -45], [-39, -55], [-29, -45], [-10, -45], [8, -28], [15, -38], [30, -55], [45, -61], [62, -52], [64, -20], [64, 8],
  ]))
  const well = ring(circle(radius))
  const notch = ring([[0, -25], [-10, -32.5], [-22, -33], [-30, -28], [-37, -18], [-38, 3], [-33, -10], [-27, -20], [-17, -25], [-7, -23]])
  kit.walls('concrete', outline, footing, deck)
  kit.cap('stone', outline, deck, [well, notch])
  openings(s, outline, ground, false)
  for (const hole of [well, densify(notch)]) {
    kit.walls('concrete', hole, footing, deck, true)
    openings(s, hole, ground, true)
  }
  obstacles.push({ ring: outline, holes: [well, notch], top: deck, tread: true })

  // Guard rails of the wells: a W rail, with posts when near.
  for (const hole of [well, notch]) {
    kit.walls('white', hole, deck + .45, deck + .75); kit.walls('white', hole, deck + .45, deck + .75, true)
    if (!mobile) hole.forEach((a, i) => {
      const b = hole[(i + 1) % hole.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5))
      for (let k = 0; k < n; k++) { const p = lerp(a, b, k / n); bar(s.near, 'white', pt(p, deck), pt(p, deck + .75), .11) }
    })
  }

  // Red railings on the western edge of the forecourt.
  if (!mobile) for (const line of [[[-45, -18], [-45, -45]], [[8, -28], [15, -38], [30, -55], [45, -61], [62, -52], [64, -20], [64, 8], [73, 8]], [[-75, -22], [-45, -18]]] as [number, number][][])
    railing(s, 'red', ring(line), () => deck)

  // Access ramp from the road west of the station, on piers.
  const foot = ring([[-100, -116], [-81, -116], [-10, -45], [-29, -45]])
  const top = foot.map((p, i): P3 => pt(p, i < 2 ? rampTop(-116) : deck))
  kit.face('stone', up, ...top)
  kit.face('concrete', [0, -1, 0], ...top.map(([x, y, z]): P3 => [x, y - .9, z]))
  const slope = (x: number, z: number) => rampTop(local(x, z)[1])
  for (const [i, j, k] of [[0, 3, 1], [1, 2, 0]]) {
    const a = foot[i], b = foot[j], o = foot[k], out: P3 = [a[0] - o[0], 0, a[1] - o[1]]
    kit.face('concrete', out, pt(a, slope(...a) - .9), pt(b, slope(...b) - .9), pt(b, slope(...b)), pt(a, slope(...a)))
    const inward = (p: P2): P2 => lerp(p, i ? foot[0] : foot[1], .02)
    for (let t = 0; t < 1; t += .125) {
      const p = lerp(a, b, t), q = lerp(a, b, t + .125), pi = inward(p), qi = inward(q), y0 = slope(...p), y1 = slope(...q)
      kit.face('concrete', out, pt(p, y0), pt(q, y1), pt(q, y1 + 1), pt(p, y0 + 1))
      kit.face('concrete', [-out[0], 0, -out[2]], pt(pi, y0), pt(qi, y1), pt(qi, y1 + 1), pt(pi, y0 + 1))
      kit.face('concrete', up, pt(p, y0 + 1), pt(q, y1 + 1), pt(qi, y1 + 1), pt(pi, y0 + 1))
      obstacles.push({ ring: [p, q, qi, pi], top: Math.max(y0, y1) + 1 })
    }
  }
  kit.face('concrete', [foot[0][0] - foot[3][0], 0, foot[0][1] - foot[3][1]], pt(foot[0], rampTop(-116) - .9), pt(foot[1], rampTop(-116) - .9), pt(foot[1], rampTop(-116)), pt(foot[0], rampTop(-116)))
  obstacles.push({ ring: foot, top: deck, tread: slope })
  for (const v of [-101, -88, -75, -62, -50]) {
    const [x, z] = uv(v + 25.5, v), base = ground(x, z)
    if (rampTop(v) - .9 - base > .5) for (const d of [-4, 4]) box(kit, 'concrete', v + 25.5 + d - .7, v + 25.5 + d + .7, v - .7, v + .7, base - 1, rampTop(v) - .85)
  }

  // Helical ramp in the round well, and the straighter one in the crescent beside it.
  const low = (u: number, v: number) => ground(...uv(u, v)) + .15
  const turns = circle(19.3, 150, 440, mobile ? 14 : 24)
  const bottom = low(...turns.at(-1)!)
  strip(s, turns.map(([u, v], i) => [u, v, deck - .04 - (deck - .04 - bottom) * i / (turns.length - 1)]), 2.55)
  const bend: [number, number][] = [[-3, -26.4], [-12, -29.6], [-21, -29.4], [-28.5, -24.6], [-33.8, -15.8], [-36, -6], [-36, .5]]
  const end = low(...bend.at(-1)!)
  strip(s, bend.map(([u, v], i) => [u, v, deck - .04 - (deck - .04 - end) * i / (bend.length - 1)]), 1.9)

  // Lamp posts around the forecourt.
  for (const [u, v] of [[26, -30], [20, 30], [-18, 38], [-46, -2], [-52, -18]]) {
    bar(kit, 'dark', point(u, deck, v), point(u, deck + 6.5, v), .16)
    box(kit, 'white', u - .45, u + .45, v - .18, v + .18, deck + 6.4, deck + 6.62, 'white', 'white')
  }
  if (!mobile) cars(s)
}
