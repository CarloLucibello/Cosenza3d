import * as THREE from 'three'
import { pavingMesh, styles } from '../../corso/paving.ts'
import type { Ground } from '../../geo.ts'
import type { P2, P3 } from '../kit.ts'
import { area, bar, box, cylinder, deck, lerp, outward, point, pt, quay, ring, station, uv, type Site } from './vaglio-lise-comune.ts'

// Canopies from the OSM roof outlines, tracks from OSM rails, shapes and colours from the platform photos.
const up: P3 = [0, 1, 0]
const endOfTracks = -44, lastArch = endOfTracks - 2, soffitHeight = 4.35
const terminal = [108, 112.4], narrow = [69.6, 74, 81.8, 86.1, 94.5, 98.2]

/** One flat mesh for the entire station. Keep the joints registered across the ends of tracks 1 and 2. */
function platforms(s: Site, ground: Ground) {
  const positions: number[] = [], colors: number[] = [], kind: number[] = [], tex: number[] = []
  function floor(u0: number, u1: number, v0: number, v1: number, color: number, lift = 0, grooves = false) {
    const tint = new THREE.Color(color)
    for (const [u, v] of [[u0, v0], [u1, v1], [u1, v0], [u0, v0], [u0, v1], [u1, v1]]) {
      positions.push(...point(u, quay + lift, v))
      colors.push(tint.r, tint.g, tint.b)
      kind.push(grooves ? styles.grooves : styles.tile)
      // The shader's 1/3 m tile becomes a square metre on the platform.
      if (grooves) tex.push(v, u)
      else tex.push(v / 3, u / 3)
    }
  }

  // [u0, u1, v0, v1, sides bordering a track]
  const list: [number, number, number, number, number[]][] = [
    [-176, -93, 99.6, 119.4, [-1, 1]], [-93, endOfTracks, 97, 119.4, [1]],
    [endOfTracks, 220, 97, 106.4, [1]], [endOfTracks, 219, 113.9, 119.4, [-1, 1]],
    [-176, 220, 126.6, 132.3, [-1, 1]],
    [-177, -93, 60, 68.3, [1]], [-177, -93, 75.3, 80.2, [-1, 1]], [-177, -93, 87.3, 92.7, [-1, 1]],
  ]
  for (const [u0, u1, v0, v1, edges] of list) {
    const ring = station.rect(u0, u1, v0, v1)
    s.kit.walls('stone', ring, (x, z) => ground(x, z) - .5, quay)
    floor(u0, u1, v0, v1, 0x898581)
    s.obstacles.push({ ring, top: quay, tread: true })
    for (const e of edges) {
      const strip = (d: number, w: number, color: number, tactile = false) => {
        const a = e < 0 ? v0 + d : v1 - d - w
        floor(u0, u1, a, a + w, color, .008, tactile)
      }
      strip(0, .35, 0xd3c7b2)
      strip(.35, .19, 0x4c4946)
      strip(.54, .38, 0xe7be67, true)
    }
  }
  floor(-176, endOfTracks, 103.8, 104.1, 0xaba7a0, .008, true)
  const mesh = pavingMesh(positions, colors, kind, tex)
  mesh.name = 'Banchine di Vaglio Lise'
  return mesh
}

/** One column and beam of a platform canopy: a concrete plate that flares out into two curved arms. */
function column(s: Site, u: number, v: number, half: number, material: string) {
  const { kit, obstacles } = s, head = quay + soffitHeight
  const profile: [number, number][] = s.mobile ? [[.6, -.05], [.5, 1.8], [.66, 2.75], [1.25, 3.55], [half, soffitHeight]]
    : [[.6, -.05], [.5, 1.8], [.54, 2.27], [.66, 2.75], [.89, 3.17], [1.25, 3.55], [1.72, 3.87], [2.26, 4.1], [half, soffitHeight]]
  const outline = [...profile.map(([w, y]) => new THREE.Vector2(w, y)), ...profile.slice().reverse().map(([w, y]) => new THREE.Vector2(-w, y))]
  const at = (p: THREE.Vector2, d: number) => point(u + d, quay + p.y, v + p.x)
  const o = point(0, 0, 0), a = point(1, 0, 0), along: P3 = [a[0] - o[0], 0, a[2] - o[2]], b = point(0, 0, 1), across: P3 = [b[0] - o[0], 0, b[2] - o[2]]
  for (const t of THREE.ShapeUtils.triangulateShape(outline, [])) for (const d of [-.24, .24])
    kit.face(material, [along[0] * d, 0, along[2] * d], ...t.map(i => at(outline[i], d)))
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]
    if (Math.abs(p.y - q.y) < .01 && p.y > 4) return
    // Outward normal of the edge in the (v, y) plane.
    let nx = q.y - p.y, ny = p.x - q.x
    if (nx * (p.x + q.x) + ny * (p.y + q.y - 4.4) < 0) { nx = -nx; ny = -ny }
    if (Math.abs(p.y + .05) < .01 && Math.abs(q.y + .05) < .01) return
    kit.face(material, [across[0] * nx, ny, across[2] * nx], at(p, -.24), at(q, -.24), at(q, .24), at(p, .24))
  })
  for (const d of [-.244, .244]) {
    const n: P3 = [along[0] * Math.sign(d), 0, along[2] * Math.sign(d)]
    s.near.face('concreteWear', n, point(u + d, quay, v - .6), point(u + d, quay, v + .6),
      point(u + d, quay + .14, v + .58), point(u + d, quay + .14, v - .58))
  }
  obstacles.push({ ring: station.rect(u - .24, u + .24, v - .6, v + .6), top: head })
}

function waitingArea({ kit, near, mobile, obstacles }: Site) {
  for (const [a, b] of [[-90, -77], [-73, -52]]) {
    const v = 101.2
    for (const h of [.16, 1]) bar(kit, 'lamp', point(a, quay + h, v), point(b, quay + h, v), .05)
    const n = Math.ceil((b - a) / 2)
    for (let i = 0; i <= n * 10; i += mobile ? 10 : 1) {
      const u = a + (b - a) * i / (10 * n), post = i % 10 === 0
      bar(near, 'lamp', point(u, quay + (post ? 0 : .16), v), point(u, quay + 1, v), post ? .05 : .018)
    }
    obstacles.push({ring:station.rect(a,b,v-.03,v+.03),top:quay+1.025})
  }
  for (const [u, v] of [[-67, 115], [-57, 115]]) {
    for (const d of [-.86, .86]) box(near,'panel',u+d-.04,u+d+.04,v-.2,v+.2,quay,quay+.45)
    box(kit,'white',u-1.24,u+1.24,v-.26,v+.26,quay+.45,quay+.52)
    for (const d of [-.81,0,.81]) box(kit,'white',u+d-.38,u+d+.38,v+.2,v+.26,quay+.52,quay+.93)
    obstacles.push({ring:station.rect(u-1.24,u+1.24,v-.26,v+.26),top:quay+.93})
  }
}

function canopies(s: Site) {
  const { kit, obstacles, near, mobile } = s
  const list: [number, number, number, number, 'fs' | 'fc'][] = [
    [-177, 87, 98.8, 105.2, 'fs'], [87, 220, 97.4, 104.2, 'fs'], [-176.6, 219.6, 112, 118.4, 'fs'], [-176.5, 220, 125.4, 131.4, 'fs'],
    [-177, -91.5, 60.4, 68.6, 'fc'], [-177, -91.5, 74.2, 81.4, 'fc'], [-177, -91.5, 86.8, 93.6, 'fc'],
  ]
  const under = quay + soffitHeight, top = quay + 4.95
  for (const [u0, u1, v0, v1, kind] of list) {
    const r = station.rect(u0, u1, v0, v1), mid = (v0 + v1) / 2
    const soffit = kind === 'fs' ? 'precast' : 'stone'
    kit.walls(kind === 'fs' ? 'white' : 'stone', r, under, top)
    kit.cap(kind === 'fs' ? 'white' : 'stone', r, under + .02, [], true)
    kit.cap('stone', r, top)
    obstacles.push({ ring: r, top, overhead: true })
    for (let u = u0 + 4.5; u < u1 - 1; u += 10) column(s, u, mid, Math.min(2.9, (v1 - v0) * .45), soffit)
    if (mobile) continue
    if (kind === 'fs') for (let u = u0 + 9.5; u < u1 - 1; u += 10) {
      box(near, 'lamp', u - .72, u + .72, mid - .12, mid + .12, under - .09, under, 'white', 'white')
    }
    // Joints of the soffit panels and ribs of the metal fascia.
    for (const d of [-.3, -.12, .12, .3]) near.face('lamp', [0, -1, 0],
      ...station.rect(u0, u1, mid + d * (v1 - v0) - .012, mid + d * (v1 - v0) + .012).map(p => pt(p, under - .01)))
    if (kind === 'fs') for (const v of [v0 - .025, v1 + .025]) for (const y of [under + .2, under + .4]) {
      const n = point(0, 0, v < mid ? -1 : 1), o = point(0, 0, 0)
      near.face('lamp', [n[0] - o[0], 0, n[2] - o[2]], point(u0, y, v), point(u1, y, v), point(u1, y + .018, v), point(u0, y + .018, v))
    }
  }
}

/** Lattice arches carrying the contact wire, from canopy roof to canopy roof. */
function arches(s: Site) {
  const { kit, obstacles, mobile } = s, base = quay + 5
  const spans = [-166, -146, -126, -96, -66, lastArch, -16, 14, 44, 74, 94, 124, 154, 184, 214]
  for (const u of spans) for (const [v0, v1] of [[102, 115.2], [115.2, 128.4]]) {
    const n = mobile ? 8 : 16
    const arc = (i: number, lift: number): P3 => { const t = i / n; return point(u, base + lift + 3 * 4 * t * (1 - t), v0 + (v1 - v0) * t) }
    for (let i = 0; i < n; i++) {
      bar(kit, 'dark', arc(i, 0), arc(i + 1, 0), .11)
      bar(kit, 'dark', arc(i, .6), arc(i + 1, .6), .11)
      bar(kit, 'dark', arc(i, i % 2 ? .6 : 0), arc(i + 1, i % 2 ? 0 : .6), .07)
    }
    if (v0 !== 102 || u >= lastArch) {
      for (const v of v0 === 102 ? terminal : [121, 125]) {
        const t = (v - v0) / (v1 - v0)
        bar(kit, 'dark', point(u, base + .9, v), point(u, base + .1 + 12 * t * (1 - t), v), .07)
      }
    }
    obstacles.push({ ring: station.rect(u - .25, u + .25, v0, v1), top: base + 3.7, overhead: true })
  }
  // One contact wire over each of the electrified tracks beside the platforms.
  if (!mobile) for (const v of [...terminal, 121, 125])
    bar(s.near, 'dark', point(terminal.includes(v) ? lastArch : spans[0], base + .9, v), point(214, base + .9, v), .03)
}

function tracks(s: Site, ground: Ground) {
  const { near, kit, mobile } = s
  // [v, u0, u1, gauge]
  const list: [number, number, number, number][] = [
    ...terminal.map((v): [number, number, number, number] => [v, endOfTracks, 222, 1.435]),
    [121, -188, 222, 1.435], [125, -189, 222, 1.435], [134, -189, 222, 1.435],
    ...narrow.map((v): [number, number, number, number] => [v, -181, -93.5, .95]),
  ]
  for (const [v, u0, u1, gauge] of list) {
    const half = gauge / 2, n = Math.ceil((u1 - u0) / 60)
    for (let k = 0; k < n; k++) {
      const [a, b] = [k / n, (k + 1) / n]
      const p = (t: number, d: number, lift: number): P3 => {
        const q = uv(u0 + (u1 - u0) * t, v + d)
        return pt(q, ground(...q) + lift)
      }
      const bed = half + (gauge > 1 ? .62 : .45)
      near.face('stone', up, p(a, -bed, .06), p(b, -bed, .06), p(b, bed, .06), p(a, bed, .06))
      for (const d of [-half, half]) {
        near.face('dark', up, p(a, d - .045, .24), p(b, d - .045, .24), p(b, d + .045, .24), p(a, d + .045, .24))
        for (const e of [-.045, .045]) {
          const o = uv(0, 0), q = uv(0, e)
          near.face('dark', [q[0] - o[0], 0, q[1] - o[1]], p(a, d + e, .07), p(b, d + e, .07), p(b, d + e, .24), p(a, d + e, .24))
        }
      }
    }
    if (mobile) continue
    for (let u = u0 + .6; u < u1; u += 1.3) {
      const y = ground(...uv(u, v)) + .09
      near.face('panel', up, point(u - .13, y, v - half - .4), point(u + .13, y, v - half - .4), point(u + .13, y, v + half + .4), point(u - .13, y, v + half + .4))
    }
  }
  function bufferStop(u: number, v: number, direction: number, halfGauge: number) {
    const y = ground(...uv(u, v)), back = u + direction * 1.5, width = halfGauge + .45
    for (const d of [-halfGauge, halfGauge]) {
      bar(kit, 'dark', point(u, y, v + d), point(u, y + 1.15, v + d), .16)
      bar(kit, 'dark', point(back, y + .1, v + d), point(u, y + 1.1, v + d), .13)
    }
    box(kit, 'dark', u - .2, u + .2, v - width, v + width, y + .95, y + 1.25, 'dark', 'dark')
    const face = u + direction * .22
    box(kit, 'red', face - .04, face + .04, v - .12, v + .12, y + 1.02, y + 1.18)
    s.obstacles.push({ ring: station.rect(Math.min(back, u - .2), Math.max(back, u + .2), v - width, v + width), top: y + 1.25 })
  }
  for (const v of narrow) bufferStop(-94.3, v, -1, .95 / 2)
  for (const v of terminal) bufferStop(endOfTracks + 1, v, 1, 1.435 / 2)

  const edge = endOfTracks - .25
  for (const h of [.14, 1.02]) bar(kit, 'panel', point(edge, quay + h, 106.4), point(edge, quay + h, 113.9), .055)
  for (let i = 0; i <= 45; i++) {
    const v = 106.4 + i / 6, post = i % 9 === 0
    if (post || !mobile) bar(near, 'panel', point(edge, quay + (post ? 0 : .14), v), point(edge, quay + 1, v), post ? .06 : .022)
  }
  s.obstacles.push({ ring: station.rect(edge - .03, edge + .03, 106.4, 113.9), top: quay + 1.05 })

  // Lattice masts behind the buffer stops.
  for (const v of [71.8, 83.9, 96.3]) {
    const y = deck, legs: [number, number][] = [[-.3, -.3], [.3, -.3], [.3, .3], [-.3, .3]]
    for (const [du, dv] of legs) bar(kit, 'white', point(-92.4 + du, y, v + dv), point(-92.4 + du, y + 9, v + dv), .1)
    for (let h = .2; h < 8.6; h += 1.1) {
      bar(kit, 'white', point(-92.1, y + h, v - .3), point(-92.1, y + h + 1.1, v + .3), .06)
      bar(kit, 'white', point(-92.7, y + h + 1.1, v - .3), point(-92.7, y + h, v + .3), .06)
    }
    s.obstacles.push({ ring: station.rect(-92.75, -92.05, v - .35, v + .35), top: y + 9 })
  }
}

type Livery = 'regional' | 'blue' | 'railcar'
/** A stationary vehicle on a track at v, from u0 to u1, with a nose at the ends asked for. */
function vehicle(s: Site, u0: number, u1: number, v: number, livery: Livery, nose0: boolean, nose1: boolean, ground: Ground) {
  const { kit, obstacles } = s, rail = ground(...uv((u0 + u1) / 2, v)) + .24, half = livery === 'railcar' ? 1.3 : 1.42
  const n0 = nose0 ? 1.6 : .15, n1 = nose1 ? 1.6 : .15
  const r = ring([[u0, v - half * .6], [u0 + n0, v - half], [u1 - n1, v - half], [u1, v - half * .6], [u1, v + half * .6], [u1 - n1, v + half], [u0 + n0, v + half], [u0, v + half * .6]])
  const body = livery === 'railcar' ? 'blue' : 'white'
  kit.walls(body, r, rail + .85, rail + 3.55); kit.cap('stone', r, rail + 3.55); kit.cap('dark', r, rail + .85, [], true)
  const sign = area(r)
  r.forEach((a, i) => {
    const b = r[(i + 1) % r.length], out = outward(a, b, sign), l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const band = (m: string, y0: number, y1: number, lift = .03) => kit.panel(m, a, b, rail + y0, rail + y1, out, lift)
    const nose = (i === 7 && nose0) || (i === 3 && nose1) || ((i === 0 || i === 6) && nose0) || ((i === 2 || i === 4) && nose1)
    if (nose) {
      band(livery === 'railcar' ? 'white' : 'red', .95, 1.95, .04); band('glass', 2.05, 3.15, .05); band('blue', 3.15, 3.5, .04)
      if (i === 7 || i === 3) {
        const panel = (m: string, a0: number, a1: number, y: number, h: number, lift: number) =>
          s.near.panel(m, lerp(a, b, a0), lerp(a, b, a1), rail + y, rail + y + h, out, lift)
        panel('dark', .1, .9, 3.14, .26, .07)
        panel('panel', .48, .52, 2.05, 1.09, .07)
        for (const t of [.18, .82]) {
          panel('dark', t - .13, t + .13, 1.43, .29, .07)
          panel('lamp', t - .09, t + .09, 1.5, .15, .09)
        }
      }
      return
    }
    if (l < 3) return
    if (livery === 'railcar') band('white', 2.05, 3.5)
    else { band('blue', 2.85, 3.5); band(livery === 'regional' ? 'yellow' : 'red', 1.55, 1.75); if (livery === 'blue') band('blue', .9, 1.5) }
    for (let t = .9; t < l - 1.5; t += 1.7)
      kit.panel('glass', lerp(a, b, t / l), lerp(a, b, (t + 1.3) / l), rail + 2.05, rail + 2.8, out, .06)
  })
  box(kit, 'dark', u0 + 2, u1 - 2, v - .9, v + .9, rail + 3.55, rail + 3.8)
  box(kit, 'dark', u0 + 1, u1 - 1, v - 1.18, v + 1.18, rail + .48, rail + .85)
  for (const u of [u0 + 3.4, u1 - 3.4]) box(kit, 'dark', u - 1.4, u + 1.4, v - 1.05, v + 1.05, rail + .05, rail + .86)
  obstacles.push({ ring: r, top: rail + 3.8 })
}

function trains(s: Site, ground: Ground) {
  const { kit, obstacles } = s
  for (let i = 0; i < 3; i++) vehicle(s, -84 + i * 19.4, -65.2 + i * 19.4, 121, 'regional', i === 0, i === 2, ground)
  vehicle(s, -39, -17, 108, 'blue', true, true, ground)
  vehicle(s, -158, -141, 81.8, 'railcar', true, true, ground)
  // The open freight wagons left in the yard, as on the aerial view.
  for (let i = 0; i < 5; i++) {
    const u = 122 + i * 11.8, v = 6.5, y = ground(...uv(u + 5, v))
    const r = station.rect(u, u + 10.4, v - 1.4, v + 1.4)
    kit.walls('red', r, y + 1.15, y + 2.5); kit.walls('red', station.rect(u + .15, u + 10.25, v - 1.25, v + 1.25), y + 1.45, y + 2.5, true)
    kit.cap('dark', station.rect(u + .15, u + 10.25, v - 1.25, v + 1.25), y + 1.45); kit.cap('dark', r, y + 1.15, [], true)
    for (const a of [u + 1, u + 7.4]) box(kit, 'dark', a, a + 2, v - 1, v + 1, y, y + 1.15)
    obstacles.push({ ring: r, top: y + 2.5 })
  }
}

/** The workshop sheds east of the tracks and the goods shed north of the station. */
function sheds(s: Site, ground: Ground) {
  const { kit, obstacles, mobile } = s
  const footing = (x: number, z: number) => ground(x, z) - 1
  const hut = (u0: number, u1: number, v0: number, v1: number, top: number, wall: string, roof: string) => {
    const r = station.rect(u0, u1, v0, v1)
    kit.walls(wall, r, footing, top); kit.cap(roof, r, top)
    obstacles.push({ ring: r, top })
  }
  const windows = (u0: number, u1: number, v: number, dir: number, y0: number, y1: number, step: number) => {
    const o = uv(0, 0), q = uv(0, dir)
    for (let u = u0 + step / 2; u < u1; u += step) {
      const a = uv(u - .7, v), b = uv(u + .7, v), out: P2 = [q[0] - o[0], q[1] - o[1]]
      kit.panel('white', a, b, y0 - .15, y1 + .15, out, .05); kit.panel('glass', lerp(a, b, .1), lerp(a, b, .9), y0, y1, out, .08)
    }
  }
  // Two gabled naves, with flat annexes on both sides.
  for (const [v0, v1, ridge] of [[170, 186, 212], [186, 199, 212.15]]) {
    kit.walls('concrete', station.rect(-121, -25, v0, v1), footing, 208.8)
    kit.roof('glass', 'concrete', station, [-121, -25, v0, v1], 208.8, ridge, { over: v0 === 170 ? .5 : .15 })
    obstacles.push({ ring: station.rect(-121.5, -24.5, v0, v1), top: ridge })
  }
  hut(-121, -25, 167.4, 170, 205.6, 'concrete', 'stone')
  hut(-95, -25, 199, 206, 206.6, 'concrete', 'stone')
  hut(-121, -95, 199, 206, 209.8, 'concrete', 'stone')
  if (!mobile) {
    windows(-121, -25, 167.4, -1, 202.2, 204.2, 4.4)
    windows(-121, -25, 170, -1, 206, 208.2, 4.4)
    windows(-95, -25, 206, 1, 202.4, 205, 4.4)
    windows(-121, -95, 206, 1, 202.4, 206.6, 4.4)
    windows(-121, -25, 199, 1, 206.9, 208.3, 4.4)
  }
  // Goods shed: corrugated light roof on the southern half, dark flat roof on the northern one.
  for (const [u0, u1, v0, v1, roof] of [[105, 169, 43.5, 61, 'white'], [169, 216, 43.5, 57.5, 'panel']] as const) {
    const r = station.rect(u0, u1, v0, v1)
    kit.walls('stone', r, footing, 202.9)
    kit.roof(roof, 'stone', station, [u0, u1, v0, v1], 202.9, 204.1, { over: .3 })
    obstacles.push({ ring: r, top: 204.1 })
    for (let u = u0 + 4; u < u1 - 3; u += 9) {
      const a = uv(u, v0), b = uv(u + 3.6, v0), o = uv(0, 0), q = uv(0, -1)
      kit.panel('dark', a, b, ground(...a) + .1, ground(...a) + 4.1, [q[0] - o[0], q[1] - o[1]], .06)
    }
  }
}

/** The water tower of the yard: place, width and height from the LiDAR, shape estimated. */
function waterTower(s: Site, ground: Ground) {
  const { kit, obstacles, mobile } = s, at = uv(-155.5, 200.5), y = ground(...at), sides = mobile ? 12 : 20
  const turned = (m: string, r0: number, r1: number, y0: number, y1: number) => kit.add(m,
    new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, 1, true), new THREE.Matrix4().makeTranslation(at[0], y + (y0 + y1) / 2, at[1]))
  const shaft = cylinder(kit, 'concrete', at, 2.7, y - 1, y + 19, sides)
  turned('concrete', 2.7, 5.5, 19, 21.4)
  turned('concrete', 5.5, 5.5, 21.4, 26)
  for (const h of [21.4, 26]) cylinder(kit, 'concrete', at, 5.75, y + h - .15, y + h + .15, sides)
  turned('stone', 5.6, .25, 26.15, 27.2)
  const tank = shaft.map(([x, z]): P2 => [at[0] + (x - at[0]) * 2.1, at[1] + (z - at[1]) * 2.1])
  obstacles.push({ ring: shaft, top: y + 27.2 }, { ring: tank, top: y + 27.2, overhead: true })
}

export function railway(s: Site, ground: Ground) {
  const floor = platforms(s, ground)
  waitingArea(s)
  canopies(s)
  arches(s)
  tracks(s, ground)
  trains(s, ground)
  sheds(s, ground)
  waterTower(s, ground)
  return floor
}
