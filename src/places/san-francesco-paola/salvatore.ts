import type { Ground } from '../../geo.ts'
import { facciata, type FacadeKit } from '../facciata.ts'

export function salvatore(k: FacadeKit, ground: Ground) {
  const base = ground(104.6, -312.6)
  const front = facciata(k, [105.2, -317], [105.2, -308.2], base)
  const { panel } = front
  const { arch, oval, block, relief } = facciata(k.details, [105.2, -317], [105.2, -308.2], base)
  const eave = 260 - base, ridge = 262.7 - base
  panel('aged', 0, 10.77, 8.8, eave - 10.77, .035)
  panel('ashlar', 0, -1, 8.8, 2.92, .025)
  for (const [x, w, h] of [[-3.86, .55, .4], [-2.49, .85, .24], [2.77, 1.03, .32], [4.1, .59, .66]])
    panel('worn', x, -.5, w, h + .5, .057)
  panel('iron', 0, 7.72, 8.74, .034, .065)
  front.block('ashlar', 0, ridge - .03, .15, .51, .12, -.15)
  front.block('ashlar', 0, ridge + .2, .45, .13, .12, -.15)
  for (const sign of [-1, 1]) {
    const x = sign * 2.96
    panel('ashlar', x, 11.62, 1.38, 2.24, .085)
    panel('recess', x, 11.74, 1.13, 2.08, .11)
    panel('wood', x, 11.77, 1.01, 1.94, .13)
    for (const dx of [-.23, .23]) for (const y of [11.84, 12.44, 13.04])
      panel('glass', x + dx, y, .38, .53, .16)
    block('ashlar', x, 11.58, 1.51, .12, .23)
    for (const dx of [-.47, .52]) panel('worn', x + dx, 11.12, .08, .46, .06)
  }

  // Bifora with a shared mullion, below the two timber windows.
  panel('ashlar', 0, 7.84, 2.62, 2.47, .07)
  panel('trim', 0, 7.99, 2.3, 2.17, .1)
  for (const x of [-.54, .54]) {
    panel('recess', x, 8.01, .78, 1.96, .13, .39)
    panel('glass', x, 8.07, .65, 1.71, .15, .325)
    panel('recess', x, 8.04, .042, 1.78, .18)
    panel('recess', x, 8.69, .66, .05, .18)
    arch('trim', x, 9.58, .39, .13, .22, .1, 10)
  }
  block('trim', 0, 8, .14, 2.18, .22)
  block('ashlar', 0, 7.91, 2.5, .12, .28)
  block('trim', 0, 10.2, 2.63, .15, .24)
  block('ashlar', 0, 10.35, 2.81, .1, .34)

  // The archivolts end at a straight frieze. A blind lunette rests on its cornice.
  const spring = 3.22, radius = 1.11
  block('ashlar', 0, -.22, 4.05, .34, .57)
  panel('ashlar', 0, spring, 3.81, 1.96, .06)
  for (const sign of [-1, 1]) {
    const x = 1.5 * sign
    front.block('stone', x, .1, .8, 3.12, .24)
    block('ashlar', x, .1, .96, .23, .36)
    block('stone', x, .33, .88, .085, .34)
    for (const dx of [-.3, -.1, .1, .3]) block('trim', x + dx, .42, .063, 2.58, .3, .22)
    block('trim', x, 3, .86, .1, .31)
    block('stone', x, 3.1, .94, .12, .4)
    for (let i = 0; i < 4; i++) {
      const u = sign * (1.18 + .16 * i), v = 4.98 - .13 * i
      relief('trim', [[u - .09, v], [u, v + .088], [u + .09, v], [u, v - .088]], .2, .08)
    }
  }
  for (const [r, w, d] of [[1.11, .13, .29], [1.24, .085, .36], [1.325, .18, .26], [1.505, .072, .32], [1.577, .18, .24], [1.757, .075, .32]])
    arch('stone', 0, spring, r, w, d, .05)
  relief('trim', [[-.06, 4.68], [.06, 4.68], [.13, 5.1], [-.13, 5.1]], .39, .2)
  front.block('stone', 0, 5.1, 3.98, .42, .24)
  for (const x of [-1.76, 0, 1.76]) {
    oval('trim', x, 5.36, .12, .12, .27, 12)
    oval('niche', x, 5.36, .057, .057, .29, 8)
  }
  for (const [y, w, d] of [[5.09, 4, .3], [5.51, 4.09, .33], [5.69, 4.28, .46], [5.8, 4.36, .51]])
    block('trim', 0, y, w, .11, d)
  for (let i = -13; i <= 13; i++) block('stone', i * .15, 5.62, .095, .08, .39, .13)
  panel('niche', 0, 5.85, 2.24, 1.25, .055, 1.12)
  arch('stone', 0, 5.98, 1.11, .17, .24, .04)
  arch('trim', 0, 5.98, 1.28, .055, .3, .02)
  oval('stone', 0, 7.24, .14, .16, .32)

  panel('wood', 0, .1, 2.24, spring + radius - .1, .1, radius)
  for (let i = -7; i <= 7; i++) {
    const x = i * .14, top = spring + Math.sqrt(radius ** 2 - x ** 2)
    panel('recess', x, .14, i ? .013 : .036, top - .15, .125)
  }
  panel('recess', 0, 1.98, 2.21, .018, .15)
  oval('iron', .18, 1.39, .052, .052, .18, 10)
  for (const x of [-.48, .48]) {
    panel('recess', x, 2.87, .54, .54, .15)
    panel('inlay', x, 2.9, .48, .48, .17)
    for (const sign of [-1, 1]) {
      const t = .2 * sign
      relief('wood', [[x, 3.14], [x + t, 3.05], [x + t, 3.23]], .19)
      relief('wood', [[x, 3.14], [x + .09, 3.14 + t], [x - .09, 3.14 + t]], .19)
    }
  }
  block('trim', 2.42, 2.86, .8, .41, .09)
  for (const y of [2.97, 3.05, 3.13]) panel('ashlar', 2.42, y, .53, .022, .11)
  block('iron', 3.41, -.44, .08, 3.66, .32, .24)
  block('recess', 3.41, 3.02, .72, .5, .36, .28)
  panel('glass', 3.41, 3.06, .64, .42, .39)
  for (const [y, w] of [[3.19, .5], [3.3, .26]]) panel('trim', 3.41, y, w, .027, .41)

  const side = facciata(k, [105.2, -308.2], [126, -308.2], base)
  for (const x of [-7.3, -.8, 5.9]) {
    side.block('iron', x - 1.35, -.8, .085, eave + .8, .1)
    for (const y of [8.14, 11.83]) {
      side.panel('ashlar', x, y, 1.09, 1.98, .06, .54)
      side.panel('iron', x, y + .09, .78, 1.72, .09, .39)
      side.block('ashlar', x, y, 1.18, .09, .16)
    }
  }
  side.panel('iron', 0, 7.72, side.width, .036, .064)
  side.block('ashlar', 0, eave - .33, side.width, .22, .2)
}
