import type { Building, Facades } from '../../buildings.ts'
import type { Ground, Obstacle } from '../../geo.ts'
import { facciata, intonaco } from '../facciata.ts'
import { paint } from '../kit.ts'
import { fronte } from './storici.ts'

const body = 'fcc7662e4a8c46dd-2:3', wing = 'fcc7662e4a8c46dd-2:5'

export function gaetano(ground: Ground, buildings: Building[], obstacles: Obstacle[], mobile: boolean): Record<string, Facades> {
  const materials = {
    lime: intonaco(0xf5e7bf, false), trim: intonaco(0xd0bea8), edge: paint(0xefe4d4), wall: intonaco(0xead8b4),
    stone: paint(0xcebaa4, 'stone'), paving: paint(0x9d958c, 'stone'), base: paint(0xb7aba3, 'stone'),
    tile: paint(0x875847), wood: paint(0x58372d, 'smooth'), walnut: paint(0x805642, 'smooth'),
    shadow: paint(0x271f1e, 'smooth'), iron: paint(0x454239, 'smooth'), glass: paint(0x647582, 'smooth'),
    glassLight: paint(0x64879a, 'smooth'), amber: paint(0xc39556), oxide: paint(0x9d5644), stain: paint(0xad9982),
  }
  const front = fronte.bind(null, ground, mobile, 'San Gaetano', materials)
  const [, left, right] = buildings.find(v => v.id === body)!.ring
  const threshold = ground((left[0] + right[0]) / 2, (left[1] + right[1]) / 2) + 1.24
  return {
    [body]: { 1: front('lime', ({ k, a, b }) => {
      const { width, block, panel, footprint, relief, oval } = facciata(k, a, b, threshold)
      const fine = facciata(k.details, a, b, threshold)
      const half = width / 2
      panel('base', 0, -4.1, width, 5.26, .035)
      block('trim', 0, 1.12, width, .09, .092)
      // The stair widens at the square. Each tread meets the slope independently.
      const steps = 11
      for (let i = 0; i <= steps; i++) {
        const d = 1.03 + i * .355, top = threshold - .17 * i
        const ring = footprint(.085 * i, 4.65 + .24 * i, d, i ? d - .355 : 0)
        k.prism('paving', ring, (x, z) => Math.min(top - .19, ground(x, z) - .22), top)
        obstacles.push({ ring, top, tread: true })
        fine.block('base', .085 * i, -.17 * i - .046, 4.65 + .24 * i, .046, d + .033, d - .012)
        if (i % 3 === 0) for (const s of [-1, 1]) {
          const x = .085 * i + s * (2.24 + i * .12)
          fine.block('iron', x, -.17 * i, .046, .91, d, d - .048)
        }
      }
      for (const s of [-1, 1]) {
        const line = (i: number) => fine.at(.085 * i + s * (2.24 + i * .12), 1.01 + i * .355)
        const rail = facciata(k.details, line(0), line(9), threshold), l = rail.width / 2, drop = 9 * .17
        rail.relief('iron', [[-l,.88],[l,.88 - drop],[l,.93 - drop],[-l,.93]], .027, -.027)
        facciata(k.details, line(9), line(0), threshold).relief('iron', [[l,.88],[-l,.88 - drop],[-l,.93 - drop],[l,.93]], .027)
        block('trim', s * (half - .18), .98, .36, 11.25, .115)
      }

      // Stone portal, recessed leaves and a small arched mosaic above the lintel.
      panel('shadow', 0, 0, 2.82, 5.36, .077, 1.41)
      panel('wood', 0, .026, 2.65, 5.23, .102, 1.325)
      for (const s of [-1, 1]) {
        const x = s * .658
        for (const [y, h] of [[.23,1.3],[1.72,.59],[2.5,1.23]]) {
          fine.panel('walnut', x, y, 1.07, h, .132)
          fine.panel('shadow', x, y + .064, .93, h - .13, .154)
          fine.panel('wood', x, y + .107, .84, h - .214, .18)
        }
        block('stone', s * 1.73, -.13, .66, 5.69, .25, .045)
        for (const offset of [1.49,1.62,1.97]) fine.block('edge', s * offset, .25, .072, 3.68, .333, .23)
        for (const y of [.14,3.8,4,5.48]) fine.block('trim', s * 1.73, y, .83, .13, .367, .21)
        fine.oval('trim', s * 1.59, 5.04, .25, .235, .29)
        fine.panel('stain', s * 2.05, 4.51, .064, 1.16, .04)
      }
      fine.block('shadow', 0, .01, .037, 5.2, .19, .1)
      fine.block('walnut', 0, 3.86, 2.65, .12, .17, .11)
      for (const [r, w, d] of [[1.41,.13,.32],[1.54,.18,.28],[1.72,.07,.37]]) fine.arch('stone', 0, 3.95, r, w, d, .08, 16)
      block('stone', 0, 5.52, 4.35, .43, .32)
      for (let i = -7; i <= 7; i++) fine.block('edge', i * .27, 5.68, .148, .22, .45, .29)
      block('trim', 0, 5.92, 4.63, .18, .52)
      fine.block('tile', 0, 6.09, 4.71, .08, .55)
      for (const [m, w, h, d] of [['stone',2.08,1.97,.1],['shadow',1.8,1.82,.14],['glass',1.69,1.76,.17]] as const)
        panel(m, 0, 6.14, w, h, d, w / 2)
      fine.oval('amber', 0, 7.14, .54, .62, .2)
      fine.oval('oxide', 0, 7.02, .38, .49, .22)
      fine.oval('glassLight', 0, 6.92, .23, .36, .24)

      block('trim', 0, 8.29, width, .22, .31)
      fine.block('edge', 0, 8.49, width, .09, .35)
      for (const [m, r, d] of [['stone',1.78,.09],['trim',1.62,.16],['shadow',1.49,.195],['glass',1.39,.22]] as const)
        oval(m, 0, 10.44, r, r, d, 40)
      for (const s of [-1, 1]) {
        fine.panel('iron', 0, 10.44 + s * .48, 2.58, .022, .25)
        fine.panel('iron', s * .49, 9.16, .018, 2.56, .26)
      }
      const eave = 12.22, peak = 15.43
      block('trim', 0, eave, width, .17, .22)
      relief('lime', [[-half,eave],[half,eave],[0,peak]], .06, -.46)
      for (const s of [-1, 1]) {
        relief('trim', [[0,peak - .18],[s * half,eave - .12],[s * half,eave + .12],[0,peak + .08]], .22, -.46)
        panel('trim', s * .51, eave + .18, .94, 1.48, .12, .47)
        panel('shadow', s * .51, eave + .18, .59, 1.26, .15, .295)
      }
      obstacles.push({ ring: footprint(0, width, .22, -.46), top: threshold + peak + .08 })
      obstacles.push({ ring: footprint(0, .6, .14, .06), top: threshold + peak + 1.04 })
      fine.block('iron', 0, peak, .065, 1.04, .14, .06)
      fine.block('iron', 0, peak + .68, .6, .07, .14, .06)
    }) },
    [wing]: { 0: front('wall', ({ base, wall, near }) => {
      const y = threshold - base
      wall.panel('base', 0, -2.04, wall.width, y + 2.04, .064)
      wall.block('paving', 0, y - .21, wall.width, .25, 1.07)
      obstacles.push({ ring: wall.footprint(0, wall.width, 1.07), top: base + y + .04, overhead: true })
      wall.panel('wood', -1.28, y, 1.3, 2.71, .1, .65)
      near.arch('stone', -1.28, y + 2.06, .65, .18, .22, .08)
      for (const x of [-1.28,1.24]) wall.panel('shadow', x, -1.23, 1.23, y + .73, .1)
      for (const bottom of [y + .64, y + 3.58]) {
        wall.panel('wood', 1, bottom, 1.39, 1.84, .09)
        wall.panel('glass', 1, bottom + .11, 1.14, 1.6, .12)
        for (const s of [-1, 1]) near.panel('walnut', 1 + .82 * s, bottom, .44, 1.84, .16)
      }
      for (let i = -16; i <= 16; i++) near.block('iron', i * .175, y, .037, .94, .97, .92)
      wall.block('iron', 0, y + .93, wall.width, .065, 1, .9)
    }), 1: front('wall', ({ base, wall, near }) => {
      const shop = 244.23 - base
      wall.panel('base', 0, -2, wall.width, shop + 2, .06)
      wall.block('trim', 0, shop, wall.width, .19, .23)
      for (const [x, w] of [[-8.76, 2.4], [-5.64, 3.2], [-2.64, 2.48], [.25, 2.44], [3.7, 3.82], [8, 3.81]]) {
        const y = ground(...wall.at(x)) - base
        wall.panel('iron', x, y - .12, w, shop - y, .085)
        wall.panel('glass', x, y - .12, w - .23, shop - y - .76, .11)
        near.block('iron', x, y - .1, .073, shop - y - .63, .15, .09)
      }
      for (const x of [-8.84,-5.22,-1.59,2.1]) {
        const balcony = x === -5.22 || x === -1.59
        const y = shop + (balcony ? .45 : 1.15), h = balcony ? 2.69 : 1.93
        wall.panel('stone', x, y - .14, 1.93, h + .33, .065)
        wall.panel('wood', x, y, 1.54, h, .088)
        for (const s of [-1, 1]) near.panel('glass', x + .344 * s, y + .09, .61, h - .18, .111)
        near.block('stone', x, y - .14, 1.88, .16, balcony ? .78 : .18)
        if (balcony) {
          near.block('iron', x, y + .89, 1.85, .061, .76, .69)
          for (let i = -5; i <= 5; i++) near.block('iron', x + i * .171, y, .037, .9, .74, .69)
          for (const s of [-1, 1]) near.block('iron', x + .861 * s, y + .89, .04, .06, .74)
        }
        wall.panel('wood', x, shop + 4.12, 1.3, 1.9, .078)
        near.panel('shadow', x, shop + 4.12, .049, 1.9, .114)
        near.oval('shadow', x, shop + 6.58, .26, .136, .068, 10)
      }
      for (const x of [-7, .14, 4.18]) near.block('iron', x, shop, .085, 6.91, .158, .07)
      wall.block('trim', -3.4, shop + 6.92, 14.81, .21, .24)
      for (const x of [6.8, 9.34]) wall.panel('wood', x, shop + 4.4, 1.17, 1.86, .09)
    }) },
  }
}
