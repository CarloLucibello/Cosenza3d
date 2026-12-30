import type { BuildingPart, Facades } from '../../buildings.ts'
import type { Ground, Obstacle } from '../../geo.ts'
import { facciata, intaglio, intonaco } from '../facciata.ts'
import { paint } from '../kit.ts'
import { fronte } from './storici.ts'

const convent = '818a24cd35684f8b-0:5', north = '818a24cd35684f8b-0:8', nave = '818a24cd35684f8b-0:11'

export function vergini(ground: Ground, buildings: BuildingPart[], obstacles: Obstacle[], mobile: boolean): Record<string, Facades> {
  const materials = {
    lime: intonaco(0xeee7d9, false), stone: paint(0xb39c87, 'stone'), carved: paint(0xdac6a9, 'stone'),
    cream: paint(0xf1dfc4), mould: paint(0xb9a083), base: paint(0x99897d, 'stone'), dirt: paint(0x988068),
    shadow: paint(0x32271f, 'smooth'), walnut: paint(0x6b4934, 'smooth'), oak: paint(0xa88059, 'smooth'),
    wood: paint(0x654232, 'smooth'), iron: paint(0x59443a, 'smooth'), glass: paint(0x678094, 'smooth'),
  }
  const front = fronte.bind(null, ground, mobile, 'Santa Maria delle Vergini', materials)
  return {
    [convent]: { 3: front('stone', ({ wall, near, base }) => {
      const { width, block, panel } = wall
      for (const y of [2.91,7.23,11.44]) block('mould', 0, y, width, .15, .16)
      for (let i = -3; i <= 3; i++) {
        const x = i * 3.28
        for (const y of [3.58,7.67]) {
          block('carved', x, y, 1.83, 2.71, .1)
          panel('wood', x, y + .14, 1.42, 2.31, .12)
          for (const s of [-1, 1]) panel('cream', x + .323 * s, y + .21, .597, 2.17, .14)
          near.block('carved', x, y - .12, 1.95, .15, .24)
          for (const s of [-1, 1]) near.panel('dirt', x + .78 * s, y - .62, .081, .5, .04)
        }
        if (Math.abs(i) < 2) continue
        const y = ground(...wall.at(x)) - base
        panel('mould', x, y - .03, 1.72, 2.25, .055, .8)
        panel('shadow', x, y + .06, 1.28, 1.92, .08, .64)
        panel('base', x, y + .03, 1.25, 1.45, .11)
      }
      const x = -.58, y = ground(...wall.at(x)) - base, spring = y + 3.16
      block('stone', x, y - .19, 5.84, 6.4, .18)
      panel('shadow', x, y, 3.58, 4.95, .21, 1.79)
      panel('base', x, y - .13, 3.51, 3.29, .24)
      for (const s of [-1, 1]) {
        for (const [r,w,d] of [[1.79,.25,.31],[2.04,.21,.4],[2.25,.25,.33],[2.5,.09,.43]])
          near.block('carved', x + (r + .5 * w) * s, y - .14, w, 3.3, d, .17)
        near.block('mould', x + s * 2.2, spring - .18, 1.02, .19, .5)
        near.block('carved', x + s * 2.18, y - .26, .98, .73, .49)
      }
      near.arch('stone', x, spring, 1.79, .35, .29, .18)
      near.arch('carved', x, spring, 2.14, .21, .42, .18)
      near.arch('mould', x, spring, 2.35, .2, .34, .18)
      near.arch('carved', x, spring, 2.55, .082, .42, .18)
      block('carved', x, y + 5.9, 5.97, .23, .42)
      for (let i = -5; i <= 5; i++)
        near.panel('iron', x + .29 * i, spring, .035, Math.sqrt(1.79 ** 2 - (.29 * i) ** 2), .27)
    }) },
    [north]: { 1: front('lime'), 2: front('lime') },
    [nave]: {
      1: front('lime'),
      0: front('lime', ({ k, b }) => {
        // The end of the church and the gap in the street both cross a seam in the survey.
        const side = buildings.find(v => v.id === north)!.ring
        const base = ground(...b) + .17
        const { block, panel, relief, width } = facciata(k, side[2], b, base)
        const fine = facciata(k.details, side[2], b, base)
        block('base', 0, -.55, width, .78, .098)
        for (const s of [-1, 1]) {
          block('lime', s * 3.6, .13, .52, 11.07, .14)
          fine.panel('dirt', s * 3.33, .02, .06, 1.39, .15)
        }
        block('carved', 0, 6.46, width, .18, .16)
        block('carved', 0, 11.37, width, .24, .26)
        block('mould', 0, 11.61, width, .09, .3)
        for (const s of [-1, 1]) {
          relief('lime', [[0,11.59],[s * width / 2,11.59],[0,13.61]], .12, -.18)
          relief('carved', [[0,13.52],[s * width / 2,11.41],[s * width / 2,11.69],[0,13.8]], .26, -.21)
        }
        fine.oval('mould', 0, 12.52, .43, .43, .17)
        fine.oval('shadow', 0, 12.52, .31, .31, .21)
        panel('carved', 0, 6.69, 2.84, 4.59, .08)
        panel('wood', 0, 6.83, 2.31, 4.29, .12)
        for (const s of [-1, 1]) {
          panel('glass', s * .52, 6.98, .94, 2.59, .16)
          panel('glass', s * .52, 9.73, .94, 1.24, .16)
        }
        block('carved', 0, -.1, 3.86, .14, .57)
        panel('shadow', 0, .04, 2.84, 4.92, .077)
        for (const s of [-1, 1]) {
          const x = s * .687
          panel('walnut', x, .07, 1.34, 4.8, .099)
          for (const [y,h] of [[.23,.42],[.79,1.31],[2.24,.51],[2.9,1.26],[4.3,.47]]) {
            const columns = h > 1 ? [-.281,.281] : [0]
            for (const dx of columns) {
              const w = h > 1 ? .51 : 1.09
              intaglio(fine, x + dx, y, w, h, .133, ['oak', 'shadow', 'wood'])
            }
          }
          block('carved', s * 1.78, -.07, .72, 4.36, .34)
          for (const u of [1.53,1.68,1.98]) fine.block('cream', s * u, .29, .083, 3.82, .42, .31)
          for (const y of [.23,4.08,4.26]) fine.block('cream', s * 1.81, y, .94, .135, .47, .28)
          for (const y of [.54,3.55,4.61]) fine.oval('mould', s * 2.19, y, .26, .32, .32)
          fine.relief('carved', [[s * 1.4,4.09],[s * 2.11,4.09],[s * 2.11,5.08],[s * .58,5.08],[s * .58,4.77],[s * 1.12,4.61]], .38, .11)
          fine.relief('mould', [[s * 2.19,5.51],[s * 1.33,6.32],[s * .93,6.32],[s * 1.93,5.51]], .46, .22)
          fine.oval('carved', s * 1.13, 6.25, .28, .17, .49)
        }
        block('carved', 0, 4.75, 4.44, .64, .29)
        block('cream', 0, 5.36, 4.92, .18, .49)
        block('mould', 0, 5.54, 4.96, .09, .51)
        fine.block('carved', 0, 5.67, 1.1, 1.3, .32)
        fine.panel('glass', 0, 5.81, .78, 1.04, .36, .39)
        fine.oval('cream', 0, 5.02, .38, .29, .37)

        for (const s of [-1, 1]) {
          for (const [x,y,r] of [[2.28,.61,.31],[2.14,3.54,.19],[1.87,4.52,.26],[1.21,6.21,.22]]) {
            fine.oval('cream', s * x, y, r, r, .512, 16)
            fine.oval('mould', s * x, y, .75 * r, .75 * r, .526, 14)
            fine.oval('carved', s * (x + .035), y - .02, .44 * r, .44 * r, .54, 12)
          }
          for (let i = 0; i < 7; i++) {
            const x = s * (.32 + .198 * i)
            fine.oval('cream', x, 5.13 - .13 * Math.sin(i * .83), .12, .078, .41, 8)
          }
        }
        const end = buildings.find(v => v.id === nave)!.ring[2]
        const gate = facciata(k, side[1], end, ground(...end))
        const bars = facciata(k.details, side[1], end, ground(...end))
        const span = gate.width, r = 1.58, rise = 4.32
        for (const s of [-1, 1]) {
          gate.block('lime', s * (span / 4 + r / 2), -.86, span / 2 - r, 8.44, .03, -.72)
          gate.block('carved', s * 1.91, -.39, .66, 4.77, .23, -.76)
          for (let i = 0; i < 13; i++) bars.block('mould', s * 1.92, .18 + .315 * i, .29, .255, .33, .22)
          bars.block('stone', s * 1.91, -.38, .91, .78, .42, -.74)
          bars.block('cream', s * 1.91, 4.18, .91, .17, .41, -.76)
        }
        gate.block('lime', 0, rise, 2 * r, 7.58 - rise, .03, -.72)
        gate.block('mould', 0, 7.55, span, .19, .16, -.84)
        gate.arch('carved', 0, rise, r, .7, .23, .02)
        const tooth = (i: number, r: number): [number, number] => [r * Math.cos(i * Math.PI / 20), rise + r * Math.sin(i * Math.PI / 20)]
        for (let i = 0; i < 20; i++) bars.relief('mould', [tooth(i, 2.11), tooth(i + .5, 1.79), tooth(i + 1, 2.11)], .36, .22)
        for (let i = -7; i <= 7; i++) {
          gate.block('iron', .206 * i, -.24, .036, 4.51, -.25, -.3)
          bars.oval('iron', .206 * i, 3.83, .052, .088, -.207, 8)
        }
        for (const y of [.22,1.05,3.84,4.13]) gate.block('iron', 0, y, 3.21, .074, -.22, -.31)
        obstacles.push({ ring: gate.footprint(0, span, .03, -.72), top: ground(...end) + 7.74 })
      }),
    },
  }
}
