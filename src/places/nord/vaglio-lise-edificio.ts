import { offset, type P2 } from '../kit.ts'
import {
  area, bar, bay, block, box, corners, cylinder, deck, lerp, outward, point, pt, ring, side, skin, solid, station, uv,
  type Block, type Site,
} from './vaglio-lise-comune.ts'

// Plan and heights from the 2009 LiDAR (1 m grid), facades from the photos in docs/riferimenti/vaglio-lise.json.
const floor = 207 // first office floor, above the pilotis
const inside = (x: number, z: number, r: P2[]) => r.reduce((odd, a, i) => {
  const b = r[(i + 1) % r.length]
  return (a[1] > z) !== (b[1] > z) && x < a[0] + (z - a[1]) * (b[0] - a[0]) / (b[1] - a[1]) ? !odd : odd
}, false)

type Office = { b: Block, base: number, top: number, look: 'taupe' | 'green' }
type Module = { b: Block, top: number, floor: number, box: number, pilotis: boolean }

const column = (s: Site, at: P2, size: number, y0: number, y1: number, m = 'concrete', sides = 4) => {
  const r = Array.from({ length: sides }, (_, i): P2 => {
    const a = (i + .5) / sides * 2 * Math.PI - 13 * Math.PI / 180, k = size / 2 / Math.cos(Math.PI / sides)
    return [at[0] + k * Math.cos(a), at[1] + k * Math.sin(a)]
  })
  s.kit.walls(m, r, y0, y1)
  s.obstacles.push({ ring: r, top: y1 })
}

function offices(s: Site, list: Office[]) {
  const { kit, mobile } = s
  const covered = (p: P2, y0: number, y1: number, self: Office) => list.some(o =>
    o !== self && o.base <= y0 + .6 && o.top >= y1 - .6 && inside(p[0], p[1], corners(o.b)))
  for (const o of list) {
    const { b, base, top, look } = o, r = corners(b), count = Math.max(1, Math.round((top - .7 - base) / 3.6)), h = (top - .7 - base) / count
    const core = look === 'taupe' ? 'panel' : 'concrete'
    kit.walls(core, r, base, top - .05); kit.cap('concrete', r, base, [], true)
    kit.band('concrete', r, top - .7, top, .4); kit.cap('stone', r, top - .06)
    for (let k = 0; k < count; k++) kit.band('concrete', r, base + k * h - .2, base + k * h + .2, .32)
    for (let i = 0; i < 4; i++) {
      const face = side(b, i), n = Math.max(1, Math.round(face.width / 11)), w = face.width / n
      for (let j = 0; j < n; j++) {
        const c = -face.width / 2 + (j + .5) * w
        const free = Array.from({ length: count }, (_, k) => base + k * h).filter(y =>
          ![-.3, 0, .3].every(t => covered(face.at(c + t * w, .5), y, y + h, o)))
        if (!free.length) continue
        const low = free[0]
        for (const t of [c - w / 2 + .28, c + w / 2 - .28]) bay(kit, 'concrete', face, t - .24, t + .24, low, top - .7, 0, .28)
        for (const y of free) {
          const narrow = w < 8.5, half = narrow ? .28 * w : .31 * w, glass0 = y + 1.45, glass1 = y + h - .42
          const d = look === 'green' ? .8 : .6
          bay(kit, look === 'green' ? 'green' : 'panel', face, c - half, c + half, y + .3, glass0, 0, d)
          bay(kit, 'glass', face, c - half, c + half, glass0, glass1, 0, d - .08)
          if (mobile) continue
          bay(kit, 'white', face, c - half - .05, c + half + .05, glass1, glass1 + .12, 0, d)
          for (let t = c - half + .08; t < c + half; t += (2 * half - .16) / Math.round(2 * half / 1.2))
            skin(kit, 'white', face, t - .05, t + .05, glass0, glass1, d - .05)
          skin(kit, 'white', face, c - half, c + half, glass0 + .42, glass0 + .5, d - .05)
          if (narrow) continue
          for (const t of [c - .41 * w, c + .41 * w]) {
            skin(kit, 'white', face, t - .5, t + .5, y + .85, glass1 + .1, .05)
            skin(kit, 'glass', face, t - .4, t + .4, y + .95, glass1, .09)
          }
        }
        if (w >= 8.5) for (const t of [c - .345 * w, c + .345 * w]) bay(kit, 'concrete', face, t - .14, t + .14, low, top - .7, 0, .22)
      }
    }
    s.obstacles.push({ ring: corners(b, .4), top, overhead: true })
  }
}

/** The square modules with a green parapet and a ribbon window, set on a recessed glazed floor. */
function modules(s: Site, list: Module[]) {
  const { kit, mobile } = s
  for (const { b, top, floor: base, box: y, pilotis } of list) {
    const r = corners(b)
    if (pilotis) {
      solid(kit, 'concrete', corners(b, .2), base - .5, base, 'stone', 'concrete')
      for (const u of [-1, 1]) for (const v of [-1, 1]) column(s, b.f.p2(u * (b.du / 2 - .6), v * (b.dv / 2 - .6)), .6, deck - .1, base - .5)
    }
    kit.walls('glass', corners(b, -1.3), base, y)
    for (const u of [-1, 1]) for (const v of [-1, 1]) {
      const [x, z] = b.f.p2(u * (b.du / 2 - .25), v * (b.dv / 2 - .25))
      kit.walls('concrete', [[x - .22, z - .22], [x + .22, z - .22], [x + .22, z + .22], [x - .22, z + .22]], base, y)
    }
    kit.walls('concrete', r, y, top - .05); kit.cap('concrete', r, y, [], true)
    kit.band('concrete', r, y, y + .3, .18); kit.band('concrete', r, top - .45, top, .3); kit.cap('stone', r, top - .06)
    for (let i = 0; i < 4; i++) {
      const face = side(b, i), half = face.width / 2 - .45
      skin(kit, 'green', face, -half, half, y + .35, y + 1.9, .08)
      skin(kit, 'glass', face, -half, half, y + 2.05, top - .75, .06)
      for (const t of [-half - .1, half + .1]) bay(kit, 'concrete', face, t - .2, t + .2, y, top - .4, 0, .24)
      if (mobile) continue
      for (let t = -half; t <= half + .01; t += 2 * half / 7) skin(kit, 'white', face, t - .05, t + .05, y + 2.05, top - .75, .1)
    }
    s.obstacles.push({ ring: corners(b, .3), top, overhead: true })
  }
}

/** Wall of the atrium between two points of the station grid, in bays with a few left open as doors. */
function screen(s: Site, a: P2, b: P2, lower: string, sill: number, doors: (i: number, n: number) => boolean) {
  const { kit } = s, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 3.6))
  const normal: P2 = [(b[1] - a[1]) / l, (a[0] - b[0]) / l]
  for (let i = 0; i < n; i++) {
    const p = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n)
    for (const out of [normal, [-normal[0], -normal[1]] as P2]) {
      if (!s.mobile) {
        kit.panel(lower === 'glass' ? 'white' : 'concrete', p, lerp(p, q, .035), deck, 205, out, .1)
        kit.panel('white', p, q, 204.1, 204.22, out, .1)
      }
      if (doors(i, n)) kit.panel('glass', p, q, 204.2, 205, out, .05)
      else {
        kit.panel(lower, p, q, deck, sill, out, .06)
        kit.panel('glass', p, q, sill, 205, out, .05)
      }
    }
    if (!doors(i, n)) {
      const w: P2 = [normal[0] * .15, normal[1] * .15]
      s.obstacles.push({ ring: [[p[0] + w[0], p[1] + w[1]], [q[0] + w[0], q[1] + w[1]], [q[0] - w[0], q[1] - w[1]], [p[0] - w[0], p[1] - w[1]]], top: 205 })
    }
  }
}

/** The long hall: pilotis along the forecourt, atrium behind glass, a low glazed floor above it. */
function hall(s: Site) {
  const { kit, near, mobile } = s
  const line = ring([[-62, -10], [-60, 4], [-48, 18], [-36, 38], [-28, 46], [-8, 48], [20, 50], [44, 48], [62, 40]])
  const outer = [...line, ...ring([[62, 76], [72, 78], [72, 97], [-88, 97], [-88, 8], [-75, 8], [-75, -10]])]
  const court = station.rect(8, 28, 68, 88)

  for (const [y0, y1, roof] of [[205, 205.6, 'stone'], [206.6, 207.1, 'stone']] as const) {
    kit.walls('concrete', outer, y0, y1); kit.walls('concrete', court, y0, y1, true)
    kit.cap(roof, outer, y1, [court]); kit.cap('white', outer, y0, [court], true)
  }
  const glazed = offset(outer, -.7)
  kit.walls('glass', glazed, 205.6, 206.6); kit.walls('glass', offset(court, .7), 205.6, 206.6, true)
  if (!mobile) glazed.forEach((a, i) => {
    const b = glazed[(i + 1) % glazed.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), out = outward(a, b, area(glazed))
    for (let t = .9; t < l; t += 1.8) kit.panel('white', lerp(a, b, (t - .06) / l), lerp(a, b, (t + .06) / l), 205.6, 206.6, out, .05)
  })
  s.obstacles.push({ ring: outer, holes: [court], top: 207.1, overhead: true, edificio: 'E000023' })

  // Glass wall of the atrium, set back behind the portico.
  const front = ring([[-66, -6], [-64, 5], [-52, 21], [-40, 40], [-31, 50], [-8, 52], [20, 54], [44, 52], [60, 45]])
  front.slice(1).forEach((b, i) => screen(s, front[i], b, 'glass', 202.4, (j, n) => j === Math.floor(n / 2) && i % 2 === 0))
  screen(s, uv(60, 45), uv(62, 76), 'glass', 202.4, () => false)
  screen(s, uv(-88, 97), uv(72, 97), 'green', 203.4, j => j % 7 === 3)
  screen(s, uv(72, 97), uv(72, 78), 'green', 203.4, () => false)
  // Doors to the forecourt and to the three narrow-gauge platforms, which start here.
  screen(s, uv(-88, 12), uv(-88, 97), 'green', 203.4, (j, n) => [21, 64, 77.8, 89].some(v => Math.abs(12 + 85 * (j + .5) / n - v) < 1.8))
  screen(s, uv(-80, -6), uv(-66, -6), 'glass', 202.4, j => j === 1)
  screen(s, uv(-80, -6), uv(-80, 12), 'glass', 202.4, () => false)
  screen(s, uv(-80, 12), uv(-88, 12), 'glass', 202.4, () => false)
  court.forEach((a, i) => screen(s, a, court[(i + 1) % 4], 'glass', 202.4, j => i === 3 && j === 2))

  // Portico columns along the forecourt, then the cross-shaped pillars of the atrium.
  line.slice(1).forEach((b, i) => {
    const a = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 8.5) || 1
    const out = outward(a, b, area(outer))
    for (let j = 0; j < n; j++) {
      const p = lerp(a, b, (j + .5) / n)
      column(s, [p[0] - out[0] * .7, p[1] - out[1] * .7], .75, deck - .1, 205)
    }
  })
  for (let u = -76; u <= 56; u += mobile ? 20 : 10) for (let v = 57; v <= 87; v += 10) {
    if (u > 2 && u < 34 && v > 62) continue
    column(s, uv(u, v), .85, deck - .1, 205, 'white', mobile ? 4 : 8)
  }
  for (let u = -76; u <= -42; u += 10) column(s, uv(u, u < -55 ? 27 : 47), .85, deck - .1, 205, 'white', mobile ? 4 : 8)
  // Coffered ceiling of the atrium, open around the courtyard.
  if (!mobile) {
    const rib = (u0: number, u1: number, v0: number, v1: number, drop: number) => box(near, 'concrete', u0, u1, v0, v1, 205 - drop, 205, 'concrete', 'concrete')
    for (let u = -86; u <= -40; u += 5) rib(u - .14, u + .14, 42, 94, .35)
    for (let v = 42; v <= 94; v += 5.2) rib(-86, -40, v - .14, v + .14, .4)
    for (let u = -35; u <= 57; u += 5) for (const [v0, v1] of u > 7 && u < 29 ? [[57, 68], [88, 95]] : [[57, 95]]) rib(u - .14, u + .14, v0, v1, .35)
    for (let v = 57.2; v <= 94; v += 5.2) for (const [u0, u1] of v > 68 && v < 88 ? [[-40, 8], [28, 59]] : [[-40, 59]]) rib(u0, u1, v - .14, v + .14, .4)
    // Rows of roof lights.
    for (const [v, u0, u1] of [[81, 34, 60], [86, -34, 4], [91, -84, 68], [94.2, -84, 68]]) for (let u = u0; u < u1; u += 2.6)
      box(near, 'white', u, u + 1.4, v, v + .7, 207.1, 207.38)
  }
}

function chapel(s: Site) {
  const { kit, mobile } = s, centre = uv(17.5, 78.5)
  s.obstacles.push({ ring: cylinder(kit, 'concrete', centre, 6.4, deck - .1, 205.1, mobile ? 16 : 24, 'stone'), top: 205.3 })
  cylinder(kit, 'concrete', centre, 1.2, 205.1, 205.55, 10)
  const spokes = mobile ? 8 : 16
  for (let i = 0; i < spokes; i++) {
    const a = i / spokes * 2 * Math.PI
    bar(kit, 'concrete', pt(centre, 205.24), [centre[0] + 6.3 * Math.cos(a), 205.24, centre[1] + 6.3 * Math.sin(a)], .22)
  }
  s.obstacles.push({ ring: cylinder(kit, 'white', uv(17.5, 73), 3, deck - .1, 204.2, 14, 'stone'), top: 204.2 })
  s.obstacles.push({ ring: cylinder(kit, 'concrete', uv(12.5, 83.5), 1.8, deck - .1, 206, 10), top: 206 })
}

/** Stair towers: blind concrete drums with a slit of glass. */
function drum(s: Site, u: number, v: number, radius: number, y0: number, top: number) {
  const { kit, mobile } = s
  const r = cylinder(kit, 'concrete', uv(u, v), radius, y0, top, mobile ? 12 : 16, 'stone')
  cylinder(kit, 'concrete', uv(u, v), radius + .14, top - .3, top + .04, mobile ? 12 : 16)
  box(kit, 'glass', u - radius - .07, u - radius + .2, v - .22, v + .22, y0 + 4, top - 1.2)
  s.obstacles.push({ ring: r, top })
}

export function building(s: Site) {
  const { kit, near, mobile } = s
  const office = (u: number, v: number, du: number, dv: number, turn: number, top: number, base = floor, look: Office['look'] = 'taupe'): Office =>
    ({ b: block(u, v, du, dv, turn), base, top, look })
  const north = [
    office(38.5, -46, 13, 12, 8, 226), office(50, -36, 10, 12, 8, 222), office(39.5, -32, 11, 16, 8, 218.5),
    office(28, -34, 12, 12, 8, 218.4), office(48.2, -2.5, 10.5, 43, 3, 215),
  ]
  offices(s, north)
  // Pilotis under the offices.
  for (const [u, v] of [[34, -50], [33, -42], [44, -51], [53, -41], [53, -31], [36, -26], [43, -25], [23, -39], [23, -29], [33, -29]])
    column(s, uv(u, v), .7, deck - .1, floor)
  for (let v = -19; v <= 17; v += 9) for (const u of [44.3 + (v + 2.5) * -.05, 52.2 + (v + 2.5) * -.05]) column(s, uv(u, v), .65, deck - .1, floor)
  // Glazed stair lobby below the western towers.
  box(kit, 'glass', 25, 30, -37, -31, deck - .1, 204.4, 'concrete')
  box(kit, 'white', 24.7, 30.3, -37.3, -30.7, 204.4, 204.75, 'white', 'white')
  s.obstacles.push({ ring: station.rect(25, 30, -37, -31), top: 204.75 })
  drum(s, 40.5, -11, 2.1, deck - .1, 218)
  drum(s, 39.6, 8, 2.1, deck - .1, 218)
  drum(s, 41, -40, 2.3, 216, 229)

  // South tower: green bow windows, chimney and mast.
  const tower = [
    office(-82, -5.5, 12, 13, 8, 224, 205.6, 'green'), office(-93, 3.5, 12, 13, 8, 220.4, 205.6, 'green'),
    office(-81, 5.6, 12, 9, 8, 213, 205.6, 'green'),
  ]
  offices(s, tower)
  const slab = station.rect(-100, -72, -22, 8)
  solid(kit, 'concrete', slab, 205, 205.6, 'stone', 'concrete')
  s.obstacles.push({ ring: slab, top: 205.6, overhead: true })
  for (const u of [-98, -90, -82, -74]) for (const v of [-18, -10, -2, 5]) {
    if (u === -98 && v < -10) continue
    column(s, uv(u, v), .7, deck - .1, 205)
  }
  drum(s, -84, -2, 1.2, 223.9, 227.6)
  bar(kit, 'dark', point(-84, 227.6, -2), point(-84, 232.5, -2), .14)
  for (const y of [229.6, 231, 232]) bar(kit, 'dark', point(-84, y, -2.8), point(-84, y, -1.2), .12)

  const ne: [number, number, boolean][] = [[58, 33, true], [48, 23.5, true], [48, 44, true], [37.5, 32.5, true], [27, 43, true], [17.5, 53, false], [7.5, 63, false], [-2, 72, false]]
  modules(s, ne.map(([u, v, pilotis], i) => ({ b: block(u, v, 10.5, 10.5, 8), top: i % 2 ? 212.85 : 213, floor: 207.1, box: 209, pilotis })))

  // South-eastern cluster: glazed restaurant floor and three upper volumes.
  const restaurant = ring([[-36, 36], [-36, 68], [-44, 68], [-44, 86], [-76, 86], [-76, 60], [-72, 60], [-72, 20], [-56, 20], [-48, 36]])
  kit.walls('glass', restaurant, 207.1, 208.7)
  if (!mobile) restaurant.forEach((a, i) => {
    const b = restaurant[(i + 1) % restaurant.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), out = outward(a, b, area(restaurant))
    for (let t = .8; t < l; t += 1.6) kit.panel('white', lerp(a, b, (t - .07) / l), lerp(a, b, (t + .07) / l), 207.1, 208.7, out, .05)
  })
  kit.band('concrete', restaurant, 208.65, 209.2, .45); kit.cap('stone', restaurant, 209.14)
  s.obstacles.push({ ring: restaurant, top: 209.2, overhead: true })
  modules(s, [
    { b: block(-51.5, 62.5, 11, 13, 8), top: 216, floor: 209.14, box: 212, pilotis: false },
    { b: block(-61.5, 55, 13, 14, 8), top: 216.25, floor: 209.14, box: 212, pilotis: false },
    { b: block(-66, 77.5, 20, 19, 8), top: 217.4, floor: 209.14, box: 212.2, pilotis: false },
  ])
  drum(s, -56, 54, 2.2, 209.1, 218.5)
  drum(s, -55.5, 67, 2.2, 209.1, 218.5)

  hall(s)
  chapel(s)

  if (!mobile) {
    // Roof railing and aerials of the south tower.
    const r = corners(tower[0].b, .1)
    r.forEach((a, i) => {
      const b = r[(i + 1) % 4]
      bar(near, 'dark', pt(a, 225.05), pt(b, 225.05), .08)
      for (let k = 0; k <= 5; k++) { const p = lerp(a, b, k / 5); bar(near, 'dark', pt(p, 224), pt(p, 225.05), .07) }
    })
    for (const [u, v, y] of [[36, -48, 226], [-61.5, 58, 216.25]]) bar(near, 'dark', point(u, y, v), point(u, y + 3, v), .08)
    // Mechanical units on the hall roof, as on the aerial view.
    for (const [u, v] of [[-22, 62], [-18, 70], [36, 60], [42, 66], [-30, 84]]) box(near, 'white', u, u + 2.2, v, v + 1.4, 207.1, 208)
  }
}
