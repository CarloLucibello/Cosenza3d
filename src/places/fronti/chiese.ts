import type { Facades } from '../../buildings.ts'
import type { Ground, Obstacle } from '../../geo.ts'
import { facciata, intonaco } from '../facciata.ts'
import { paint } from '../kit.ts'
import { fronte } from './storici.ts'

export function chiese(ground: Ground, obstacles: Obstacle[], mobile: boolean): Record<string, Facades> {
  const materials = {
    mattone: intonaco(0xcfa77c, false), fuga: paint(0xac825b, 'smooth'), pietra: paint(0xc7bdae, 'stone'),
    avorio: intonaco(0xeadcc4, false), calce: paint(0xeee4cd), zoccolo: paint(0xb4a38d),
    ferro: paint(0x454143, 'smooth'), vetro: paint(0x343032, 'smooth'), legno: paint(0x5c4235, 'smooth'),
    noce: paint(0x804d34, 'smooth'), ottone: paint(0xa7885d, 'smooth'),
  }
  const cenisio = fronte.bind(null, ground, mobile, 'Piazza Cenisio', materials, 'mattone')
  const fianco = cenisio(({ wall, near }) => {
    const { width, block, panel } = wall
    const passo = width / 4
    for (let i = 0; i <= 4; i++) {
      const x = (i - 2) * passo
      block('pietra', x, -1, .56, 17.2, .27)
      if (i === 4) continue
      const u = x + passo / 2
      panel('ferro', u, 2.45, .96, 12.74, .04)
      for (let j = 0; j < 8; j++) near.panel('vetro', u, 2.52 + j * 1.58, .77, 1.45, .065)
      for (const y of [5.47, 10.77]) near.block('pietra', u, y, passo - .54, .12, .09)
    }
  })
  const risvolto = cenisio(({ wall, base }) => wall.panel('ferro', 0, 244.23 - base, wall.width, .89, .04))
  // Three planes meet at the portal. The dark course and the threshold are level across the fold.
  const timpano = (ingresso = false) => cenisio(({ wall, near, base, k, b, tops, cuts }) => {
    const { width, panel } = wall
    panel('ferro', 0, 244.23 - base, width, .89, .04)
    const n = Math.max(1, Math.round(width / 2.6))
    for (let i = 0; i < n; i++) {
      const x = width * (i / n - .5), y = tops[0] + i / n * (tops.at(-1)! - tops[0]) - base
      near.panel('fuga', x, -1, .048, y + .95, .065)
    }
    for (let i = 1; i < cuts.length; i++) {
      const l = width * (cuts[i - 1] - .5), r = width * (cuts[i] - .5)
      const p = tops[i - 1] - base, q = tops[i] - base
      wall.relief('pietra', [[l, p - .35], [r, q - .35], [r, q], [l, p]], .17, 0)
    }
    if (!mobile) {
      const step = (tops.at(-1)! - tops[0]) / width
      for (let y = -1; y < Math.max(...tops) - base - .32; y += .143) {
        const w = Math.min(width, (Math.max(...tops) - base - .32 - y) / Math.abs(step))
        if (w > .01) near.panel('fuga', Math.sign(step) * (width - w) / 2, y, w, .011, .018)
      }
    }
    if (!ingresso) return
    const { block, footprint } = facciata(k, [b[0] + .17, b[1] + 1], [b[0] - .17, b[1] - 1], 235.25)
    for (let i = 0; i < 13; i++) {
      const d = 5.78 - i * .39, y = 1.085 - .15 * (12 - i), w = 15.4 - i * .24
      block('pietra', 0, -2.35, w, 2.35 + y, d, -.95)
      obstacles.push({ ring: footprint(0, w, d, -.95), top: 235.25 + y, tread: true })
    }
    block('pietra', 0, 1.07, 4.18, 7.33, .3, -.65)
    for (const x of [-1.95, 1.95]) block('calce', x, 1.08, .31, 7.3, .61, .26)
    block('calce', 0, 8.06, 4.26, .36, .65, .26)
    block('vetro', 0, 1.085, 3.59, 6.96, .33, .29)
    for (const x of [-.85, .85]) {
      block('noce', x, 1.09, 1.67, 6.85, .35, .32)
      for (let j = 0; j < 4; j++) {
        const y = 1.25 + j * 1.69
        block('legno', x, y, 1.46, 1.45, .38, .35)
        block('noce', x, y + .08, 1.3, 1.29, .41, .38)
      }
    }
    for (const x of [-.15, .15]) block('ottone', x, 2.25, .048, .46, .47, .4)
    // The stone frame alongside the steps has a passage at the end facing the square.
    for (const [from, to, top] of [[-.15, 5.53, 2.03], [9.56, 10.36, 2.03]]) {
      block('pietra', 8.27, -2.35, .76, 2.35 + top, to, from)
      obstacles.push({ ring: footprint(8.27, .76, to, from), top: 235.25 + top })
    }
    block('pietra', 8.27, 2.03, .76, 1.29, 10.36, -.15)
    obstacles.push({ ring: footprint(8.27, .76, 9.56, 5.53), top: 238.57, overhead: true })
    block('ferro', 0, 20.25, .12, 1.82, .02, -.18)
    block('ferro', 0, 21.41, 1.08, .11, .02, -.18)
    obstacles.push({ ring: footprint(0, 1.08, .02, -.18), top: 257.32 })
  })
  const giovanni = fronte(ground, mobile, 'San Giovanni Gerosolimitano', materials, 'avorio', ({ wall, near, base }) => {
    const { panel, footprint, block, relief, width } = wall
    for (const s of [-1, 1]) {
      const x = width / 2 * s
      relief('avorio', [[0, 5.86], [x, 5.86], [x, 8.16], [0, 9.68]], .03, -.26)
      relief('calce', [[1.32*s, 9.11], [x, 7.95], [x, 8.16], [1.32*s, 9.32]], .22, -.26)
    }
    obstacles.push({ ring: footprint(0, width, .22, -.26), top: base + 9.32 })
    block('zoccolo', 0, -1.2, width, 1.8, .06)
    for (let i = 0; i < 3; i++) {
      const y = .16 * (i + 1), d = 1.68 - i * .38, w = 3.72 - .27 * i
      block('pietra', 0, -.5, w, .5 + y, d)
      obstacles.push({ ring: footprint(0, w, d), top: base + y, tread: true })
    }
    block('calce', 0, .45, 3.64, 4.36, .12)
    panel('vetro', 0, .48, 2.12, 3.72, .14)
    for (const s of [-1, 1]) {
      panel('legno', s * .49, .48, .96, 3.62, .16)
      block('calce', s * 1.55, .28, .51, 4.42, .27)
      near.block('calce', s * 1.55, .21, .66, 1, .33)
      near.block('calce', s * 1.55, 4.46, .71, .21, .34)
      near.block('ottone', s * .11, 1.61, .04, .31, .22, .15)
    }
    block('avorio', 0, 4.77, 3.7, .83, .17)
    for (const [y, w, h, d] of [[4.7, 3.93, .12, .33], [5.41, 3.94, .12, .34], [5.53, 4.21, .13, .45]])
      block('calce', 0, y, w, h, d)
    near.oval('ottone', 0, 5.09, .16, .22, .2)
    block('pietra', 0, 5.66, 1.84, 1.97, .14)
    near.oval('pietra', 0, 7.57, .92, .17, .15)
    panel('calce', 0, 5.66, 1.54, 1.84, .16)
    panel('vetro', 0, 5.66, 1.5, 1.13, .18)
    for (const x of [-.38, 0, .38]) near.panel('legno', x, 5.66, .05, 1.13, .21)
    near.panel('legno', 0, 6.23, 1.5, .05, .21)

    // Bell gable above the portal. The outer jambs are tied into the sloping roof.
    block('avorio', 0, 7.68, 2.74, 1.91, .27, -.53)
    for (const x of [-1.22, 0, 1.22]) block('avorio', x, 9.59, .3, 1.49, .27, -.53)
    for (const x of [-.61, .61]) {
      const arc = (u: number) => 10.32 + Math.sqrt(Math.max(0, .46**2 - u*u))
      for (let i = 0; i < 10; i++) {
        const l = -.46 + i * .092, r = l + .092
        relief('avorio', [[x + l, arc(l)], [x + r, arc(r)], [x + r, 10.84], [x + l, 10.84]], .27, -.53)
      }
      block('ferro', x, 10.32, .93, .06, -.15, -.27)
      block('ferro', x, 10.08, .055, .4, -.15, -.27)
      relief('ottone', [[x - .27, 9.76], [x + .27, 9.76], [x + .15, 10.2], [x - .15, 10.2]], .02, -.42)
      near.oval('ferro', x, 9.74, .06, .08, -.13)
    }
    for (const x of [-1.22, 0, 1.22]) block('avorio', x, 10.32, .3, .52, .27, -.53)
    relief('avorio', [[-1.42, 10.84], [1.42, 10.84], [0, 12.01]], .27, -.54)
    near.panel('vetro', 0, 11.01, .19, .42, .29)
    obstacles.push({ ring: footprint(0, 2.84, .27, -.54), top: base + 12.01 })
  })
  return {
    '2a56f99cdc284d85-0:4': { 4: fianco, 5: risvolto, 6: risvolto, 7: timpano(), 8: timpano(true) },
    '2a56f99cdc284d85-0:1': { 0: timpano() },
    '2a56f99cdc284d85-0:2': { 2: risvolto, 3: fianco },
    'e889794ae8544514-1': { 3: giovanni },
  }
}
