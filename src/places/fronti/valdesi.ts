import type { BuildingPart, Facades } from '../../buildings.ts'
import { random, type Ground, type Obstacle } from '../../geo.ts'
import { addPlants, kinds, plant } from '../../vegetation.ts'
import { facciata, intonaco } from '../facciata.ts'
import { paint } from '../kit.ts'
import { fronte } from './storici.ts'

const south = '1e59338205cb419e-0:1', north = '1e59338205cb419e-0:2'

export function valdesi(ground: Ground, buildings: BuildingPart[], obstacles: Obstacle[], mobile: boolean): Record<string, Facades> {
  const materials = {
    yellow: intonaco(0xead8ac), cream: intonaco(0xe4d6be), stone: paint(0xb9ac9c, 'stone'),
    rim: paint(0xf2e5ce), ochre: paint(0xb09572), rose: paint(0xb88470), shadow: paint(0x56493e),
    wood: paint(0x654130, 'smooth'), walnut: paint(0x805038, 'smooth'), glass: paint(0x46525b, 'smooth'),
    sky: paint(0x758087, 'smooth'), iron: paint(0x3e4141, 'smooth'),
  }
  const front = fronte.bind(null, ground, mobile, 'Palazzo Valdesi', materials, 'yellow')
  return {
    [south]: { 2: front() },
    [north]: { 0: front(({ k, b }) => {
      const a = buildings.find(v => v.id === south)!.ring[2]
      const base = ground((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) + .1
      const { width, block, panel, footprint, at } = facciata(k, a, b, base)
      const fine = facciata(k.details, a, b, base)
      // The parapet hides the sloping roof from the square. The central bay rises above both wings.
      block('yellow', 0, 9.79, width, 3.62, .08, -.34)
      block('cream', 0, 12.35, 6.46, 2.26, .3, -.56)
      block('stone', 0, 14.66, 6.87, .09, .55, -.68)
      obstacles.push({ ring: footprint(0, width, .08, -.34), top: base + 13.41 },
        { ring: footprint(0, 6.87, .55, -.68), top: base + 14.75 })
      block('stone', 0, -1.35, width, 2.33, .13)
      for (const [y, h, d] of [[.9,.13,.21],[1.09,.1,.18],[6.02,.37,.22],[6.5,.15,.25],[12,.28,.41],[13.31,.16,.22]])
        block('cream', 0, y, width, h, d)
      const rand = random(713)
      for (const s of [-1, 1]) {
        const x = s * 4.93
        for (let i = 0; i < 9; i++) {
          const offset = s * (3.58 + .39 * i), depth = 4.72 - .019 * i * i
          const [u, v] = at(offset, depth), y = ground(u, v), h = .95 + rand() * .18
          addPlants([plant(u, y, v, kinds.shrub, h * 10, rand, 1, 6.1)])
          obstacles.push({ ring: footprint(offset, 1, depth + .5, depth - .5), top: y + h })
        }
        for (const u of [s * 2.96, s * (width / 2 - .46)]) {
          block('ochre', u, 1.22, .93, 4.82, .13)
          for (let i = 0; i < 10; i++) fine.block('cream', u, 1.23 + i * .48, .92, .446, .22, .12)
        }
        panel('cream', x, 1.39, 2.95, 4.34, .05)
        panel('yellow', x, 1.5, 2.68, 4.11, .08)
        const window = .04 + s * 4.79
        block('rim', window, 7.27, 2.4, .11, .26)
        panel('wood', window, 7.36, 1.19, 2.13, .16)
        for (const side of [-1, 1]) {
          panel('glass', window + side * .28, 7.45, .49, 1.93, .18)
          const shutter = window + side * .87
          panel('wood', shutter, 7.36, .55, 2.13, .2)
          for (let i = 0; i < 22; i++) fine.panel('walnut', shutter, 7.45 + .089 * i, .43, .061, .226)
        }
        panel('cream', window, 9.49, 1.54, .71, .12)
        panel('ochre', window, 9.62, 1.13, .25, .14)
        fine.block('rim', window, 10.12, 1.68, .15, .24)
        block('rim', window, 10.32, 2.29, .15, .32)
        block('cream', window, 6.77, 1.18, .52, .12)
        fine.block('rim', window, 6.74, 1.29, .08, .22)
        fine.block('rim', window, 7.23, 1.29, .09, .24)
        for (let i = -2; i <= 2; i++) {
          fine.block('stone', window + i * .2, 6.83, .079, .40, .18, .12)
          for (const y of [6.84, 7.16]) fine.block('rim', window + i * .2, y, .125, .07, .19, .12)
        }
        for (let i = 0; i < 9; i++) fine.block('rim', s * (3.41 + i * .435), 11.83, .21, .22, .32)
        panel('iron', x, -.39, 1.43, .72, .16)
        for (let i = -4; i <= 4; i++) fine.panel('stone', x + i * .15, -.39, .03, .72, .18)
      }

      block('cream', 0, 1, 5.29, 11.12, .23)
      block('stone', 0, -.45, 4.54, 6.74, .36)
      panel('shadow', 0, -.11, 2.41, 4.73, .39)
      panel('wood', 0, .03, 2.24, 3.25, .42)
      for (const s of [-1, 1]) {
        for (const y of [.27,1.58]) {
          fine.panel('walnut', s * .55, y, .94, 1.19, .45)
          fine.panel('wood', s * .55, y + .09, .78, 1.01, .47)
        }
        block('cream', s * 1.76, -.11, .67, 4.64, .72, .35)
        for (const y of [.12,3.98,4.27]) fine.block('rim', s * 1.76, y, .89, .19, .84, .34)
        for (let i = 0; i < 4; i++) fine.panel('stone', s * 1.76 + (i - 1.5) * .125, .74, .043, 3.1, .735)
        for (const x of [1.71,2.38]) {
          block('rose', s * x, 6.49, .43, 3.95, .53, .21)
          for (const y of [6.49,10.26,10.48]) fine.block('rim', s * x, y, .59, .2, .62, .23)
        }
      }
      panel('glass', 0, 3.43, 2.1, .78, .43)
      block('rim', 0, 4.44, 4.91, .21, .81, .22)
      panel('shadow', 0, 4.91, 1.67, .72, .4)
      block('stone', 0, 5.92, 4.78, .36, 1.34, .21)
      obstacles.push({ ring: footprint(0, 4.78, 1.34), top: base + 6.28, overhead: true })
      panel('shadow', 0, 6.28, 2.94, 5.5, .28, 1.47)
      panel('glass', 0, 6.35, 2.71, 5.24, .3, 1.355)
      for (const x of [-.68,.68]) panel('sky', x, 6.45, 1.23, 2.2, .32)
      fine.arch('stone', 0, 10.31, 1.47, .28, .52, .23, 17)
      fine.arch('rim', 0, 10.31, 1.75, .19, .57, .24, 17, .028)
      for (let i = -3; i <= 3; i++) fine.panel('iron', .38 * i, 8.73, .035, 1.53 + Math.sqrt(1.84 - (.38 * i) ** 2), .36)
      for (let i = -12; i <= 12; i++) fine.block('iron', .18 * i, 6.28, .045, .95, 1.27, 1.21)
      block('iron', 0, 7.21, 4.42, .08, 1.32, 1.17)
      for (const s of [-1, 1]) fine.block('iron', s * 2.16, 7.21, .09, .08, 1.26, .4)
      for (const [y,w,d] of [[12.37,6.42,.51],[12.68,6.9,.68],[14.5,6.72,.44]]) block('rim', 0, y, w, .19, d)
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const x = s * (1.45 + .295 * i), y = 11.91 - .21 * i
          fine.oval('stone', x, y, .289, .237, .53, 12)
          fine.oval('rim', x, y, .201, .16, .566, 12)
        }
        for (const x of [1.71,2.38]) {
          for (const side of [-1,1]) fine.oval('cream', s * x + side * .17, 10.37, .127, .136, .662, 10)
        }
        for (let i = 0; i < 4; i++) fine.block('stone', s * (1.44 + i * .18), 4.74 + .28 * i, .47, .29, .58, .36)
        fine.block('rim', s * 4.94, 6.43, 2.64, .1, .34)
      }
      fine.oval('stone', 0, 12.02, .46, .52, .645)
      fine.oval('cream', 0, 12.04, .344, .41, .67)
      for (let i = -7; i <= 7; i++) fine.block('stone', i * .413, 12.12, .18, .27, .49, .21)
    }) },
  }
}
