import type { Facades } from '../../buildings.ts'
import { random, type Ground } from '../../geo.ts'
import { facciata, intonaco } from '../facciata.ts'
import { paint } from '../kit.ts'
import { fronte } from './storici.ts'

// The two houses that climb to the left of the church and the convent on the right. Heights above the sea and distances from the church, read on the two photographs of 2022.
// The church and the building on its right are in src/places/san-gaetano.place.ts.
export function gaetano(ground: Ground, mobile: boolean): Record<string, Facades> {
  const materials = {
    cream: intonaco(0xeee6ca, false), white: intonaco(0xe6e2d8), dado: paint(0xb3ab8a), yellow: paint(0xc9bd84), rim: paint(0xe9e6dc),
    wood: paint(0x5e3728, 'smooth'), plank: paint(0x4b2b20, 'smooth'), leaf: paint(0x6b5a45, 'smooth'), dark: paint(0x2f2824, 'smooth'), iron: paint(0x3e3c38, 'smooth'), pipe: paint(0x4b3a33, 'smooth'), stone: paint(0xb9b1a2, 'stone'),
    rough: intonaco(0xc6baa6), glass: paint(0x5b6468, 'smooth'),
  }
  return {
    'fcc7662e4a8c46dd-0:1': {
      // House of the church: dado, two windows on the upper floor, one window and the arched door on the lower one.
      3: fronte(ground, mobile, 'San Gaetano, casa accanto alla chiesa', materials, 'cream', ({ k, a, b }) => {
        const f = facciata(k, a, b, 0), n = facciata(k.details, a, b, 0), x = (t: number) => f.width / 2 - t
        const foot = Math.min(...[1, 5, 8].map(t => ground(...f.at(x(t))))) - .4
        f.panel('dado', 0, foot, f.width, 244.5 - foot, .02)
        f.block('yellow', 0, 251.55, f.width, .1, .08)
        f.block('yellow', 0, 251.72, f.width, .42, .16)
        for (const [t, y, h] of [[3.1, 248.8, 2.08], [7.5, 248.83, 2.06], [7.5, 245.6, 1.93]]) {
          f.panel('wood', x(t), y, 1.12, h, .03)
          for (const s of [-1, 1]) n.panel('leaf', x(t) + s * .27, y + .1, .42, h - .2, .045)
          n.block('rim', x(t), y - .09, 1.28, .08, .13)
        }
        f.panel('rim', x(3.25), 244.5, 1.42, 2.85, .05, .71)
        f.panel('dark', x(3.25), 244.6, .84, 2.4, .07, .42)
        f.panel('wood', x(3.25), 244.6, .84, 1.95, .08)
        for (const [t, y, l, h] of [[5.55, 243.45, .5, .66], [8.1, 243.32, .7, .8], [.75, 245.75, .8, .66]]) {
          f.panel('dark', x(t), y, l, h, .03)
          for (let i = 1; i < 5; i++) n.panel('iron', x(t) - l / 2 + i * l / 5, y, .02, h, .06)
        }
        n.block('rim', x(4.2), 247.42, 8.6, .02, .025)
      }),
      // White house: quoins, string courses, French windows with small balconies over the arched entrance. Distances from the drainpipe.
      2: fronte(ground, mobile, 'San Gaetano, casa bianca', materials, 'white', ({ k, a, b }) => {
        const f = facciata(k, a, b, 0), n = facciata(k.details, a, b, 0), x = (t: number) => f.width / 2 - t
        const foot = Math.min(...[1, 4, 8, 12, 16].map(t => ground(...f.at(x(t))))) - .4, quoins = [.45, 3.87, 7.3, 10.7, 14.1]
        f.block('pipe', x(.02), 242, .11, 10.2, .15, .02)
        f.block('rim', 0, 251.9, f.width, .35, .2)
        for (const y of [249.12, 245.38]) f.block('rim', 0, y, f.width, .2, .13)
        for (const t of quoins) for (let y = 245.75; y < 251.6; y += .29) if (Math.abs(y - 249.1) > .2) n.block('rim', x(t), y, .55, .24, .075, .03)
        for (const q of quoins) {
          const t = q + 1.83
          if (t > f.width - 1) continue
          for (const [y, h] of [[249.54, 2.06], [246.4, 2.13]]) {
            f.panel('rim', x(t), y, 1.4, h + .14, .03)
            f.panel('wood', x(t), y + .05, 1.12, h - .05, .05)
            for (const s of [-1, 1]) n.panel('leaf', x(t) + s * .27, y + .12, .42, h - .25, .065)
            n.block('stone', x(t), y - .1, 1.83, .1, .4)
            for (let j = 0; j < 15; j++) n.block('iron', x(t) - .88 + j * .126, y, .018, .88, .38, .36)
            n.block('iron', x(t), y + .87, 1.8, .035, .39, .35)
            for (const s of [-1, 1]) n.block('iron', x(t) + .89 * s, y + .87, .03, .035, .39)
          }
          // Only the first entrance shows in the photographs: the others are plain doors of the same width.
          const first = q === quoins[0], c = first ? 2.05 : t, y = ground(...f.at(x(c))) - .1
          f.panel('rim', x(c), y, 2.95, 245.06 - y, .04, .62)
          f.panel(first ? 'dado' : 'wood', x(c), y, 1.98, 244.68 - y, .055, .5)
          if (first) f.panel('dark', x(c) - .69, y, .6, 244.35 - y, .065)
          else for (const s of [-1, 1]) for (const [h, top] of [[.15, .95], [1.05, 1.9]]) n.panel('plank', x(c) + s * .47, y + h, .74, top - h, .07)
        }
      }),
    },
    'fcc7662e4a8c46dd-1:17': { 1: fronte(ground, mobile, 'Convento di San Gaetano', materials, 'rough', ({ k, a, b }) => {
      const f = facciata(k, a, b, 0), n = facciata(k.details, a, b, 0), x = (s: number) => s - f.width / 2
      const foot = Math.min(...[0, 8, 16, 24, 30].map(s => ground(...f.at(x(s))))) - .4, sash = (s: number, y: number, w: number, h: number) => {
        f.panel('dark', x(s), y, w, h, .02)
        n.panel('wood', x(s), y, w - .1, h - .06, .03)
        for (const q of [-1, 1]) n.panel('glass', x(s) + q * w * .22, y + .42, w * .34, h - .58, .04)
      }
      // The photograph ends at 24 m: the last two bays repeat the others.
      for (const s of [3.6, 6.85, 10.75, 14.7, 18.4, 22.1, 25.8, 29.1]) {
        sash(s, 251.65, 1.35, 2.45)
        n.block('stone', x(s), 251.52, 1.6, .12, .16)
        f.block('stone', x(s), 254.32, 2.1, .1, .14)
      }
      for (const s of [3.1, 6.8, 10.5, 14.4, 18.2, 21.8, 25.5, 28.9]) sash(s, 247.4, .85, 1.6)
      for (const s of [2, 10.4]) {
        f.panel('dark', x(s), 242.9, 1.75, 3.1, .02, .87)
        n.panel('glass', x(s) - .15, 243, 1.1, 2.4, .035)
      }
      f.block('stone', x(6.1), 244.98, 3.3, .14, .3)
      f.panel('stone', x(6.1), foot, 2.5, 245 - foot, .05)
      f.panel('dark', x(6.1), foot, 1.55, 244.2 - foot, .07, .77)
      f.panel('dark', x(6.3), 245.15, .5, 1.1, .03, .25)
      for (const s of [11.75, 17.2, 23.9]) n.block('pipe', x(s), s < 12 ? 242.9 : foot, .11, 255.9 - (s < 12 ? 242.9 : foot), .15, .02)
      f.block('stone', 0, 255.75, f.width, .12, .1)
      const rand = random(1617)
      for (let i = 0; i < 34; i++) n.panel('dark', x(.6 + rand() * 24), 242.6 + rand() * 9, .09 + .1 * rand(), .1, .01)
    }) },
  }
}
