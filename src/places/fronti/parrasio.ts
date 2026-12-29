import { Group } from 'three'
import type { Facades } from '../../buildings.ts'
import type { Ground } from '../../geo.ts'
import { joinModels } from '../../join.ts'
import { facciata, FacadeKit, intonaco } from '../facciata.ts'
import { paint } from '../kit.ts'
import { poster } from '../ovest/insegne.ts'

const id = '48cf0c54ad7844a8-0:21'

export function parrasio(ground: Ground, mobile = false): Record<string, Facades> {
  return { [id]: { 0: ({ a, b }, foot, cuts, tops) => {
    const k = new FacadeKit(mobile), base = ground((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    const wall = facciata(k, a, b, base)
    const { width, out, at, panel } = wall
    const { block, arch, oval, relief } = facciata(k.details, a, b, base)
    const level = (x: number) => ground(...at(x)) - base
    const edge = (i: number) => width * (cuts[i] - .5)
    for (let i = 1; i < cuts.length; i++) {
      const l = edge(i - 1), r = edge(i), yl = tops[i - 1] - base, yr = tops[i] - base
      wall.relief('plaster', [[l, foot - base], [r, foot - base], [r, yr], [l, yl]], 0)
      wall.relief('cream', [[l, yl - .48], [r, yr - .48], [r, yr], [l, yl]], .06)
      relief('stone', [[l, yl - .16], [r, yr - .16], [r, yr], [l, yl]], .22, .04)
    }
    const eave = (x: number) => tops[0] + (tops.at(-1)! - tops[0]) * (x / width + .5) - base
    for (const x of [-9.04, -3.64, 3.08, 8.73]) block('metal', x, level(x) - .1, .088, eave(x) - level(x), .17, .05)
    panel('metal', 0, 5.21, width, .032, .08)

    for (const x of [-11.6, -5.82, 0, 5.76, 11.39]) {
      for (const upper of [false, true]) {
        if (!upper && x === 0) continue
        const y = upper ? 9.18 : 6.12, h = upper ? 2.26 : 1.53
        const glass = x > 8 ? 'sky' : x < -8 ? 'dark' : 'glass'
        panel('stone', x, y - .12, 1.97, h + .42, .04)
        panel('cream', x, y - .1, 1.87, h + .33, .07)
        panel('wood', x, y, 1.38, h, .1)
        for (const dx of [-.32, .32]) panel(glass, x + dx, y + .1, .53, h - .2, .125)
        for (const dx of [-.78, .78]) block('stone', x + dx, y, .12, h + .13, .18, .07)
        block('stone', x, y + h, 1.68, .14, .18, .07)
        block('stone', x, y - .14, 2.04, .14, .27)
        for (const dx of [-.7, .65]) panel('stain', x + dx, y - .65, .063, .5, .046)
      }
    }

    function door(x: number, w: number, h: number, m: string) {
      const y = level(x)
      panel('shadow', x, y - .17, w, h + .17, .055)
      for (const dx of [-w / 4, w / 4]) {
        panel(m, x + dx, y, w / 2 - .044, h, .08)
        const panels = x === 0 ? [[.49, .49], [1.06, 1.49], [2.65, .49]] : [[.13, .72], [.94, .72], [1.75, .72], [2.56, .72]]
        for (const [bottom, height] of panels) {
          panel('oak', x + dx, y + bottom, w / 2 - .19, height, .11)
          panel(m, x + dx, y + bottom + .045, w / 2 - .28, height - .09, .14)
          panel(x === 0 ? 'carving' : 'shadow', x + dx, y + bottom + .11, w / 2 - .41, height - .22, .17)
        }
        if (x === 0) {
          panel('metal', dx, 1, .32, .06, .16)
          oval('wood', dx, 1.8, .26, .37, .19)
          oval('carving', dx, 1.85, .17, .24, .21)
          for (const sign of [-1, 1]) oval('wood', dx + sign * .21, 2.15, .12, .08, .21)
        }
      }
      block('stone', x, y - .21, w + .15, .29, .29)
    }
    for (const x of [-11.6, -5.82]) {
      panel('cream', x, level(x) - .25, 3.1, 3.99, .035)
      door(x, 2.43, 3.41, 'oak')
    }

    const radius = 1.36, spring = 3.38
    panel('shadow', 0, 0, 2 * radius, spring + radius, .033, radius)
    door(0, 2.66, spring, 'wood')
    for (const sign of [-1, 1]) {
      for (const [x, y, r] of [[.42, .04, .35], [.72, .4, .29], [.25, .66, .22]]) {
        oval('metal', sign * x, spring + y + r * .36, r, .74 * r, .09)
        oval('shadow', sign * x, spring + y + r * .36, r - .028, .74 * r - .028, .12)
      }
    }
    block('wood', 0, spring - .04, 2.71, .1, .17)
    arch('stone', 0, spring, radius, .73, .22, .02, 14)
    arch('ashlar', 0, spring, radius + .14, .47, .41, .2, 14, .065)
    for (const sign of [-1, 1]) {
      const x = sign * (radius + .365)
      wall.block('stone', x, -.18, .73, spring + .18, .22)
      for (let i = 0; i < 7; i++) block('ashlar', x, i * spring / 7 + .04, .51, spring / 7 - .08, .41, .19)
      const pot = sign * 2.35, y = level(pot)
      const ring = (radius: number) => Array.from({ length: 10 }, (_, i) =>
        at(pot + radius * Math.sin(i * Math.PI / 5), .225 + radius * Math.cos(i * Math.PI / 5)))
      k.details.prism('clay', ring(.18), base + y - .1, base + y + .45)
      k.details.prism('clay', ring(.216), base + y + .38, base + y + .49, 'shadow')
      for (let i = -4; i <= 4; i++) {
        const tip = pot + i * .109, height = y + 1.31 - Math.abs(i) * .112
        relief(i % 2 ? 'leaf' : 'green', [[pot, y + .47], [tip + .063, height], [tip, height + .1], [tip - .062, height - .04]], .2 + .03 * i)
      }
    }
    block('metal', 2.56, .1, .056, 2.87, .21)
    block('metal', 2.56, 2.66, .7, .54, .26)
    panel('red', 2.56, 2.7, .62, .46, .29)
    for (const [y, w] of [[2.87, .49], [2.98, .28]]) panel('ivory', 2.56, y, w, .03, .31)

    // Central carved shield flanked by the two oval plaques.
    block('cream', 0, 5.5, 2.28, 2.69, .1)
    panel('rose', 0, 5.69, 1.9, 2.3, .13)
    for (const sign of [-1, 1]) {
      oval('stone', sign * .49, 7.28, .22, .32, .19)
      oval('cream', sign * .43, 6.8, .14, .55, .21)
      const x = 2.17 * sign
      oval('ivory', x, 6.81, .48, .8, .17)
      relief('blue', [[x - .26, 6.96], [x + .26, 6.96], [x + .2, 6.57], [x, 6.47], [x - .2, 6.57]], .2)
      oval(sign < 0 ? 'gold' : 'green', x, 7.17, .2, .13, .21, 12)
      panel('gold', x, 6.56, .055, .38, .23)
      panel('gold', x, 6.81, .33, .055, .24)
    }
    oval('cream', 0, 7.71, .39, .31, .25)
    oval('stone', 0, 7.58, .34, .22, .27)
    relief('cream', [[-.54, 7.46], [.54, 7.46], [.36, 6.55], [0, 6.29], [-.36, 6.55]], .31, .13)
    relief('ashlar', [[-.39, 7.35], [.39, 7.35], [.26, 6.61], [0, 6.43], [-.26, 6.61]], .35)
    panel('cream', 0, 6.48, .045, .84, .37)
    panel('cream', 0, 6.99, .66, .044, .38)
    for (const x of [-.43, .43]) {
      oval('cream', x, 6.37, .18, .13, .3)
      oval('stone', x, 6.37, .085, .07, .33)
    }
    block('stone', 0, 6.08, .94, .12, .31)

    for (const x of [5.76, 11.39]) {
      const y = level(x) - .16
      panel('oak', x, y, 4.68, 3.78 - y, .06)
      for (const dx of [-1.76, 1.76]) {
        panel('shadow', x + dx, y, .98, 3.78 - y, .1)
        panel('oak', x + dx, y + .08, .84, 3.63 - y, .13)
      }
      block('shadow', x, y, 2.51, 3.79 - y, .17)
      panel('glass', x, 3.14, 2.22, .47, .2)
      for (const dx of [-.56, .56]) {
        panel(x > 8 ? 'glass' : 'dark', x + dx, y + .08, 1.03, 2.84 - y, .2)
        panel('metal', x + dx, 2.48, 1.08, .055, .22)
      }
    }
    wall.block('oak', 8.53, 3.74, 10.83, .84, .24)
    block('metal', 8.53, 4.57, 11.04, .09, .34)

    const mesh = k.build({
      plaster: intonaco(0xf4e8d5), cream: paint(0xeee3cd), stone: paint(0xdacdb9, 'stone'), ashlar: intonaco(0xd7c8af),
      wood: paint(0x905837, 'smooth'), oak: paint(0x4e3b32, 'smooth'), shadow: paint(0x2d2627, 'smooth'),
      carving: paint(0x77412b), clay: paint(0xca8255), leaf: paint(0x536337), red: paint(0x934649),
      metal: paint(0x50443e, 'smooth'), stain: paint(0xb7a88f), rose: paint(0xc68a75), ivory: paint(0xe7e6d4),
      blue: paint(0x356099), green: paint(0x418572), gold: paint(0xe6b14b), dark: paint(0x292831, 'smooth'),
      glass: paint(0x697584, 'smooth'), sky: paint(0x8c9aaa, 'smooth'),
    })
    poster(mesh, at(8.53, .28), out, base + 4.15, 10.55, .77, 'renzelli', '#292526', (g, w, h) => {
      g.fillStyle = '#edece9'
      g.font = 'bold ' + Math.round(.84 * h) + 'px sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('GRAN CAFFÈ RENZELLI', w / 2, h / 2, w * .96)
    })
    const front = new Group().add(mesh)
    joinModels(front)
    front.name = 'Palazzo Arcivescovile'
    return front
  } } }
}
