import { accendi } from '../../lampade.ts'
import { elevation } from '../alzato.ts'
import { facciata } from '../facciata.ts'
import type { P2 } from '../kit.ts'
import { volume, type Tratto } from './rilievo.ts'

const depot = '958439d334a140ae-0:13'
const tower = '03b191005f8c4d18-0:14', arcade = '03b191005f8c4d18-0:19'
export const latoEst = [depot, tower, arcade]

export function deposito(t: Tratto) {
  const { k, part, ground } = t, b = part(depot)
  volume(t, b, 'ochre')
  const base = ground(...b.ring[1])
  for (const i of [0, 1, 2, 4]) {
    const a = b.ring[i], c = b.ring[i + 1]
    const f = facciata(k, a, c, base), d = facciata(k.details, a, c, base)
    f.panel('plinth', 0, -.7, f.width, 1.65, .04)
    f.block('sand', 0, 9.91, f.width, .2, .14)
    for (const x of [.31 - f.width / 2, f.width * .19]) {
      d.panel('plinth', x, .94, .29, 8.97, .057)
      d.block('metal', x, -.34, .1, 10.37, .21, .055)
    }
    d.panel('metal', 0, 6.14, f.width, .041, .17)
    const groups = i === 1 ? [6, 2, 3, 2] : i === 0 ? [4, 3, 6, 2] : [3, 3]
    for (const [j, count] of groups.entries()) {
      const x = f.width * ((j + .5) / groups.length - .5), width = count * .86
      f.panel('steel', x, .27, width * .81, .59, .09)
      for (const y of [3.36, 7.09]) {
        f.panel('stone', x, y, width, 1.71, .05)
        for (let m = 0; m < count; m++) {
          const bay = x + .86 * (m + .5 - count / 2)
          f.panel((m + j) % 3 === 1 ? 'glass' : 'dark', bay, y + .07, .79, 1.55, .08)
          if ((m * 3 + j + i) % 7 === 0) d.panel('steel', bay, y + .92, .79, .7, .11)
        }
        d.block('sand', x, y - .12, width + .16, .14, .21)
        if ((i + j + y) % 3 < 1.6) {
          const pos = x + (j % 2 ? .4 : -.36) * width, h = y - (j === 1 ? 1.08 : .77)
          d.block('stone', pos, h, .87, .59, .49)
          d.oval('metal', pos + .11, h + .3, .24, .24, .5, 12)
          d.panel('stone', pos - .33, h + .38, .08, y - h, .26)
        }
      }
    }
  }
}

export function portici(t: Tratto) {
  const { part, ground, k } = t, high = part(tower), low = part(arcade)
  volume(t, high, 'white')
  volume(t, low, 'white')

  // The posts belong to the two-storey base. The loggias above stand farther back.
  const [a, b, c] = low.ring, base = ground(...b)
  const shops = elevation(k, b, c, base), front = elevation(k, high.ring[11], high.ring[0], base)
  const n = 14, span = shops.L / n, podium = 232.73 - base
  const row = facciata(k, b, c, base), trims = elevation(k.details, b, c, base)
  const pillar = (x: number) => {
    shops.box('white', x, x + .39, -1.6, podium, .01, .92)
    const ring = row.footprint(x - shops.L / 2 + .195, .39, .92)
    t.obstacles.push({ ring, top: base + podium, edificio: low.edificio })
  }
  for (let i = 0; i < n; i++) {
    const left = i * span, right = left + span
    const up = i < 5 || i === 9
    shops.rect(up ? 'sky' : 'glass', left + .26, right - .26, -1.2, 3.17, .06)
    shops.rect(up ? 'lightbox' : 'metal', left + .21, right - .21, 3.2, 3.81, .07)
    shops.rect(i % 3 ? 'glass' : 'sky', left + .26, right - .26, 4.49, 6.63, .06)
    if (!up) {
      shops.rect('steel', left + .42, right - .1, i % 3 ? 2.45 : .89, 3.14, .14)
      for (let h = 2.98; h > (i % 3 ? 2.45 : .89); h -= .15)
        trims.rect('metal', left + .42, right - .1, h, h + .022, .17)
    }
    trims.rect('aluminium', left + .4, right, 2.26, 2.34, .11)
    shops.rect('lit', left + 1.96, right - 1.65, 3.27, 3.74, .11)
    trims.rect(up ? 'blue' : 'burgundy', left + 2.27, right - 1.98, 3.38, 3.6, .13)
    for (let j = 1; j < 5; j++) {
      const x = left + span * j / 5
      shops.rect('stone', x - .046, x + .046, 4.49, 6.63, .095)
      shops.rect('metal', x - .034, x + .034, -.42, 3.17, .095)
    }
    pillar(left)
    shops.box('white', left, right, 3.94, 4.26, .03, .86)
    shops.box('lit', left + .09, left + .31, 3.18, 3.75, .88, 1.03)
    accendi('hung', shops.p(left + .2, 3.44, 1.08), { radius: 9.6, strength: 1.18, tint: 'white' })
  }
  pillar(shops.L - .39)
  const north = facciata(k, a, b, base)
  for (const x of [-5, -1, 3.1]) north.panel('glass', x, -.42, 3.21, 3.63, .06)

  const edge = front.L - 6, end = 16, depth = 1.62, step = (255.56 - 232.73) / 7
  front.rect('charcoal', 0, end, podium, 255.49 - base, .055)
  for (let row = 0; row < 7; row++) {
    const y = podium + step * row
    for (const x of [3.72, 8.44, 13.16, edge + 3])
      front.rect('dark', x - 1.56, x + 1.56, y + .84, y + 2.45, .11)
    front.box('white', end, edge, y - .07, y + .71, 0, depth)
    front.rect('steel', end, edge, y + .71, y + .97, depth - .13)
    front.rect('metal', end, edge, y + .96, y + 1.02, depth - .09)
    front.box('white', end, edge, y + step - .21, y + step - .06, 0, depth)
    for (let j = 0; j < 13; j++) {
      const x = end + j * (edge - end) / 13, w = (edge - end) / 13
      const shade = (j * 7 + row * 5) % 17
      front.rect('silver', x, x + w, y + .06, y + step - .2, .065)
      front.rect(shade % 3 ? 'glass' : 'blue', x + .51, x + w - .21, y + .51, y + step - .57, .091)
      front.rect('aluminium', x + w / 2, x + w / 2 + .09, y + .81, y + step - .55, .119)
      if (shade < 6) front.rect(shade < 3 ? 'stone' : 'steel', x + .51, x + w - .21, y + .98 + shade * .24, y + step - .53, .14)
      front.box('white', x, x + .31, y + .71, y + step - .2, .01, depth - .025)
    }
    front.box('white', edge - .19, edge, y + .71, y + step - .2, .01, depth)
  }
  const facade = facciata(k, high.ring[11], high.ring[0], base)
  const inset = facade.footprint(15, 21, -2.72, -10.3)
  k.prism('white', inset, 255.23, 258.04, 'roof')
  t.obstacles.push({ ring: inset, top: 258.04, edificio: high.edificio })
  const rear = elevation(k, high.ring[4], high.ring[5], base)
  for (let i = 0; i < 9; i++) {
    const h = podium + step * (i - 2)
    for (let j = 0; j < 20; j++) {
      const mid = (j + .5) * rear.L / 20
      rear.rect(j % 4 === 1 ? 'steel' : 'glass', mid - 1.04, mid + 1.04, h + .72, h + 2.48, .05)
    }
  }
  const corner = facciata(k, high.ring[9], high.ring[10], base)
  for (let i = 0; i < 7; i++) {
    corner.panel('charcoal', 0, podium + i * step, corner.width, step - .08, .045)
    for (const x of [-3.61, 0, 3.61]) corner.panel('glass', x, podium + i * step + .81, 2.3, 1.66, .08)
  }
}

export const uffici = 'osm-863188104'

export function vetrine({ k, ground, part, obstacles }: Tratto) {
  const b = part(uffici)
  const [a, u, v, d] = b.ring, base = ground(...d), h = b.h
  k.prism('charcoal', b.ring, base - .8, base + h, 'roof')
  obstacles.push({ ring: b.ring, top: base + h, edificio: b.edificio })
  const f = facciata(k, d, v, base), w = f.width, left = -w / 2, edge = w / 2 - 4.1
  const slab = f.footprint(0, w, 1.67)
  k.prism('charcoal', slab, base - .8, base + .69, 'stone')
  obstacles.push({ ring: slab, top: base + .69, edificio: b.edificio })
  f.block('burgundy', edge + 2.05, 3.26, 4.1, h - 3.26, 1.17)
  for (const y of [4.23, 6.84, 9.46]) {
    f.panel('silver', edge + 2.1, y, 2.11, 1.85, 1.21)
    f.panel(y > 9 ? 'glass' : 'steel', edge + 2.1, y + .81, 1.92, .91, 1.24)
    f.panel('white', edge + 2.1, y + .82, .08, .92, 1.26)
  }
  const span = (edge - left) / 4
  const curve = (x: number) => 1.36 - .74 * ((x - left) / (edge - left)) ** 2
  for (let i = 0; i < 4; i++) {
    const x = left + span * i, next = x + span
    const front = facciata(k, f.at(x, curve(x)), f.at(next, curve(next)), base)
    front.block('silver', 0, 8.22, front.width, h - 8.22, 0, -1.43)
    front.panel('metal', 0, 9.54, 1.25, 1.21, .03)
    front.panel('stone', 0, 9.61, 1.12, 1.06, .06)
    for (let j = 0; j < 3; j++) {
      const col = front.width / 3, pos = (j - 1) * col
      for (let r = 0; r < 3; r++)
        front.panel(['blue', 'glass', 'sky'][(i + (j === 0 ? 1 : 0) + r) % 3], pos, 4.04 + r * 1.39, col - .051, 1.34, -.29)
    }
    if (i % 2 === 0) front.block('white', -span / 2 + .14, 3.74, .28, 4.51, .08, -1.09)
  }
  f.block('white', edge - .84, 10.36, 3.2, .42, 1.51)
  f.block('silver', (edge + left) / 2, 3.2, edge - left, .92, 1.68)
  f.block('white', (edge + left) / 2, 2.93, edge - left, .36, 1.91)
  f.panel('lit', (edge + left) / 2, 3.44, 2.36, .51, 1.71)
  for (const x of [left + 1.03, edge - 1.21]) f.panel('teal', x, 2.94, .64, .34, 1.94)
  const detail = facciata(k.details, d, v, base)
  for (let j = 0; j < 6; j++) {
    const x = left + w * (j + .5) / 6
    f.panel(j === 1 ? 'sky' : 'glass', x, .69, w / 6 - .12, 2.5, .08)
    f.panel('silver', x, .69, .063, 2.5, .11)
    f.panel('silver', x, 2.52, w / 6, .07, .11)
    if (j % 2 === 0) f.block('burgundy', x - w / 12 + .12, .68, .25, 2.26, .71)
    detail.panel('metal', x, .69, .054, .97, 1.65)
    for (const y of [.91, 1.13, 1.37, 1.64]) detail.panel('steel', x, y, w / 6, .045, 1.67)
  }
  for (const x of [left + 2.31, edge - 1.8]) {
    const [u, z] = f.at(x, .92)
    accendi('hung', [u, base + 2.91, z], { tint: 'amber', radius: 5.7, strength: .93 })
  }
  // C3D-3DE0B9FF, photo 10: burgundy tiles with a full-height stair window and a grey balcony on the left; on the right a grey block with
  // shuttered windows above white columns, a glazed ground floor and a lit shop.
  const side = facciata(k, a, d, base), sw = side.width, half = sw / 4
  side.panel('burgundy', -half, .68, sw / 2, h - .7, .04)
  side.panel('steel', half, 3.4, sw / 2, h - 3.42, .04)
  side.block('silver', -half - .4, 3.2, sw / 2 - 1.2, .36, 1.3)
  side.panel('glass', -sw * .3, 3.8, 1.7, h - 4.6, .09)
  for (const x of [-sw * .3 - .85, -sw * .3, -sw * .3 + .85]) side.panel('steel', x, 3.8, .1, h - 4.6, .12)
  for (const y of [4.9, 7.6, 10.2]) for (const x of [-sw * .12, -sw * .22 - 3.2]) side.panel('glass', x, y, 1.5, 1.35, .08)
  for (const x of [half - 3.6, half, half + 3.6]) side.block('white', x, -.1, .5, 3.4, .32)
  side.panel('glass', half, .63, sw / 2 - 1, 2.56, .09)
  side.panel('lit', half + 2.2, .7, 2.4, 1.9, .11)
  for (const y of [4.9, 7.6, 10.2]) for (const x of [half - 4, half - 1.3, half + 1.4, half + 4]) {
    side.panel('glass', x, y, 1.6, 1.4, .07)
    side.panel('silver', x, y + 1.4, 1.75, .09, .1)
  }
  for (const [left, right] of [[v, u], [u, a]]) {
    const f = facciata(k, left, right, base)
    for (const y of [1.32, 5.34, 9.71]) for (const x of [-4, 0, 4]) f.panel('glass', x, y, 1.84, 1.28, .05)
  }
}

/**
 * The north end of the tall block, which looks at the workshops and the car park: nine floors of loggias behind parapets of glass, each with its slab,
 * and under the north corner a portico of white piers with a glass canopy (C3D-EBC330D3 photo 17, C3D-3EE0F3FE photo 17). The floors are counted on the
 * photographs, the depth of the loggias is that of the west front.
 */
export function testata(t: Tratto) {
  const { k, part, ground, obstacles } = t, high = part(tower), { ring } = high
  const step = 3.3, from = 3.3
  // The east return stands over the low buildings that lean against it: its loggias start above their roofs.
  for (const [i, low, rows] of [[8, from, 9], [9, from, 9], [5, 8.6, 7], [0, from, 9], [2, from, 9]]) {
    const a = ring[i], b = ring[i + 1], base = ground(...a), f = elevation(k, a, b, base)
    f.rect('charcoal', 0, f.L, low, low + rows * step, .05)
    obstacles.push({ ring: facciata(k, a, b, base).footprint(0, f.L, 1.2), top: base + low + rows * step, overhead: true, edificio: high.edificio })
    const n = Math.max(2, Math.round(f.L / 3.6))
    for (let r = 0; r < rows; r++) {
      const y = low + r * step
      f.box('white', 0, f.L, y + step - .3, y + step - .06, 0, 1.2)
      f.rect('glass', .25, f.L - .25, y + .1, y + 1.02, 1.15)
      f.rect('steel', .25, f.L - .25, y + 1.0, y + 1.06, 1.17)
      for (let j = 0; j < n; j++) {
        const x = (j + .5) * f.L / n
        f.rect((j + r) % 4 === 1 ? 'blue' : 'glass', x - .9, x + .9, y + .25, y + step - .5, .08)
      }
    }
    for (let j = 0; j <= n; j++) f.box('white', Math.max(0, j * f.L / n - .09), Math.min(f.L, j * f.L / n + .09), low, low + rows * step, 0, 1.2)
  }
  // The portico: four piers and a canopy of glass, along the north face and at the corner of the south one.
  for (const i of [8, 2]) {
    const a = ring[i], b = ring[i + 1], base = ground(...a), f = elevation(k, a, b, base), face = facciata(k, a, b, base), reach = 2.2
    f.rect('charcoal', 0, f.L, 0, from, .04)
    f.rect('glass', .5, f.L - .5, .05, from - .35, .07)
    for (const x of [.2, f.L * .36, f.L * .68, f.L - .2]) {
      f.box('white', x - .26, x + .26, 0, from, reach - .5, reach)
      obstacles.push({ ring: face.footprint(x - f.L / 2, .52, reach, reach - .5), top: base + from, edificio: high.edificio })
    }
    f.box('glass', 0, f.L, from, from + .07, 0, reach)
    f.box('steel', 0, f.L, from - .03, from + .1, reach - .06, reach)
  }
}
