import { accendi } from '../../lampade.ts'
import { facciata } from '../facciata.ts'
import { frame } from '../kit.ts'
import type { Tratto } from './rilievo.ts'

export const cantiere = [4, 5, 6].map(n => '958439d334a140ae-0:' + n)

// The 2009 survey still shows the workshops. The 2024 site and the balconies seen from both ends of the park give the new outline.
export function torre({ k, ground, obstacles }: Tratto) {
  const { rect, p2 } = frame(-179.1, -931.4, -8.7)
  const base = ground(...p2(0, 0)), podium = 3.92, floor = 3.16, height = podium + 12 * floor
  const core = rect(1.81, 35.6, -5.3, 5.3), upper = rect(0, 37.6, -5.3, 5.3)
  const terraces = rect(17.25, 37.6, -7.3, -5.3)
  k.prism('white', core, base - 2, base + height, 'roof')
  obstacles.push({ ring: core, top: base + height },
    { ring: upper, top: base + height + .6, overhead: true },
    { ring: terraces, top: base + height + .6, overhead: true })
  const south = facciata(k, p2(1.81, -5.3), p2(1.81, 5.3), base)
  const west = facciata(k, p2(35.6, -5.3), p2(1.81, -5.3), base)
  const north = facciata(k, p2(35.6, 5.3), p2(35.6, -5.3), base)
  const east = facciata(k, p2(1.81, 5.3), p2(35.6, 5.3), base)
  for (const x of [-4.84, 4.84]) {
    south.block('white', x, -1.2, .92, height + 1.8, 1.81)
    obstacles.push({ ring: south.footprint(x, .92, 1.81), top: base + height + .6 })
  }
  for (const x of [6.36, 8.19, 10.02]) {
    west.panel('charcoal', x, -.3, .71, height, .06)
    west.panel('glass', x, 1.1, .41, height - 2, .1)
  }
  west.block('charcoal', -1.15, -.5, 4.84, height + .82, .18)
  for (const f of [south, west, north, east]) {
    const n = Math.round(f.width / 3.26), bay = f.width / n
    for (let j = 0; j < n; j++) f.panel('glass', (j + .5 - n / 2) * bay, -.8, bay - .35, 4.14, .04)
  }
  for (let i = 0; i < 12; i++) {
    const y = podium + i * floor
    if ([0, 4, 8, 10].includes(i)) {
      south.panel('warm', 0, y + 2.64, 8.67, .27, .16)
      for (const x of [-2.7, 0, 2.7]) south.block('lit', x, y + 2.83, .25, .085, 1.2, .95)
    }
    for (const f of [south, north]) {
      f.panel('charcoal', 0, y, 8.76, 2.92, .025)
      for (const x of [-3.23, -1.08, 1.08, 3.23])
        f.panel('glass', x, y, 1.98, 2.58, .08)
      const width = f === south ? 8.76 : 12.6
      const x = f === south ? 0 : 1, out = f === south ? 1.81 : 2
      f.block('white', x, y - .23, width, .28, out)
      f.block('white', x, y, width, .98, out, out - .17)
    }
    for (let j = 0; j < 5; j++) west.panel('glass', -15 + j * 3.2, y + .09, 2.72, 2.44, .07)
    for (let j = 0; j < 9; j++) east.panel('glass', -14.4 + j * 3.6, y + .85, 1.85, 1.64, .04)
    const w = i < 8 ? 18.35 : 12.9, mid = w / 2 - west.width / 2
    west.block('white', mid, y - .23, w, .28, 2)
    west.block('white', mid - 1, y, w + 2, .98, 2, 1.83)
    west.block('white', mid + w / 2, y, .16, .98, 1.84)
  }
  south.block('white', 0, height - .2, 8.76, .72, 1.81)
  north.block('white', 1, height - .2, 12.6, .72, 2)
  west.block('white', -7.72, height - .2, 18.35, .72, 2)
  for (const x of [-3.54, 2.98]) {
    const [u, v] = south.at(x, .8)
    south.block('lit', x, 3.51, .38, .08, 1, .61)
    accendi('hung', [u, base + 3.51, v], { tint: 'amber', radius: 8.4 })
  }
}
