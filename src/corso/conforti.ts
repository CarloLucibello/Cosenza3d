import * as THREE from 'three'
import type { Ground } from '../geo.ts'
import { Kit, paint } from '../places/kit.ts'
import { clothes, display, lettering, vetrine } from './negozi.ts'
import { box, find, shopBays, top, wall, type Wall } from './sud-dettagli.ts'

type Bay = ReturnType<typeof shopBays>[number]

export function conforti(ground: Ground, mobile: boolean) {
  const k = new Kit(), group = new THREE.Group()
  const { picture, threshold, glass } = vetrine(group, ground, mobile)
  const shop = (w: Wall, b: Bay, name: string, head: number, style: Parameters<typeof display>[0], seed: number) =>
    picture(w, name, b.left, b.right, threshold(w, b.middle), head, glass, display(style, seed), null)
  const sign = (w: Wall, b: Bay, name: string, low: number, high: number, ink: string, back: string, font = 'bold #px sans-serif') =>
    picture(w, name + ' insegna', b.left, b.right, low, high, .16, lettering(name, ink, font), back)
  const jambs = (w: Wall, b: Bay, head: number, material: string) => {
    for (const s of [b.left - .1, b.right + .1]) box(k, material, w, s - .1, s + .1, -.02, .13, 0, head)
  }
  const planter = (w: Wall, s: number, y: number, out: number, width: number) => {
    box(k, 'cotto', w, s - width, s + width, out - .26, out, y + .81, y + 1)
    for (let i = 0; i < 5; i++) {
      const a = s + width * (i * .4 - 1)
      const drop = Math.abs(Math.sin(a * 4)) * (width > .5 ? .47 : .12)
      box(k, i % 2 ? 'foglie' : 'edera', w, a, a + width * .44, out - .19, out + .06, y + .98 - drop, y + 1.07 + drop * .34)
    }
  }

  // The BNL signs continue round the corner, below the two sets of balconies on via Conforti.
  const slab = find('Soletta bianca')
  for (const side of [5, 6]) {
    const w = wall(slab, side, ground), bays = shopBays(w, slab.sides![side])
    for (const [i, b] of (side === 5 ? bays.slice(-5) : bays).entries()) {
      const books = side === 5 && i < 2
      shop(w, b, books ? 'libri' + i : 'sportello', 4.24, books
        ? { kind: 'libri', back: ['#bf9361', '#6b453a'], goods: ['#a62726', '#344257', '#9c7538', '#e3d8ba'], frame: '#453a39', bars: i ? [.22, .78] : [], glare: .6 }
        : { kind: 'riflesso', back: ['#435755', '#183e37'], frame: '#776e61', bars: [.32, .68], glare: .83 }, 230 + i)
      box(k, 'zinco', w, b.left - .08, b.right + .08, 0, .13, 4.2, 4.83)
      if (books) sign(w, b, i ? 'f' : 'la Feltrinelli', 4.2, 4.83, '#fcfaef', '#ad2028', 'bold #px serif')
      else {
        picture(w, 'BNL', b.left, b.right, 4.26, 4.79, .16, (g, width, height) => {
          g.translate(.05 * width, 0)
          lettering('BNL', '#214937', 'bold #px sans-serif')(g, width * .27, height)
          g.translate(.29 * width, .22 * height)
          lettering('GRUPPO BNP PARIBAS', '#3b5046', '#px sans-serif')(g, width * .57, height * .56)
        }, '#efefe7')
        box(k, 'verde', w, b.left, b.right, .1, .18, 4.21, 4.29)
      }
    }
  }

  const cream = find('Casa verde chiaro'), north = wall(cream, 1, ground)
  for (const [i, b] of shopBays(north, cream.sides![1]).slice(0, 2).entries()) {
    shop(north, b, 'Cento50 ' + i, 3.12,
      { kind: 'riflesso', back: ['#322f2c', '#191717'], frame: '#373332', bars: [], glare: .37 }, 240 + i)
    sign(north, { ...b, left: b.middle - .63, right: b.middle + .63 }, 'Cento50', 1.85, 2.21, '#f3eddf', '#302e2c', 'italic #px serif')
    jambs(north, b, 3.26, 'pietra')
    box(k, 'pietra', north, b.left - .2, b.right + .2, 0, .14, 3.1, 3.31)
  }

  const ochre = find('Casa di mattoni'), west = wall(ochre, 1, ground)
  for (const [i, b] of shopBays(west, ochre.sides![1]).entries()) {
    if (i === 2) {
      shop(west, b, 'portone Isonzo', 3.13,
        { kind: 'riflesso', back: ['#b2a794', '#514a44'], frame: '#574636', bars: [.13, .5, .87], transom: .24, glare: .24 }, 245)
    } else {
      const fashion = i > 2
      shop(west, b, 'Isonzo ' + i, 3.22, fashion
        ? { kind: i === 4 ? 'manichini' : 'porta', back: ['#666d61', '#afac9d'], goods: clothes, frame: '#e7e2d4', bars: [], glare: .63 }
        : { kind: 'riflesso', back: ['#475253', '#182129'], frame: '#434547', bars: [.56], glare: .74 }, 246 + i)
      jambs(west, b, 3.81, 'avorio')
      box(k, 'avorio', west, b.left - .2, b.right + .2, -.02, .13, 3.19, 3.82)
      if (fashion) sign(west, b, 'EDDICOTT', 3.24, 3.76, '#ffffff', '#b6a58f', '#px sans-serif')
    }
    if (i !== 4) planter(west, b.middle, ochre.ground, .95, 1.19)
  }
  for (const s of [1.02, 10.02, 16.28, 24.9])
    box(k, 'zinco', west, s - .045, s + .045, .05, .16, 0, top(ochre))
  box(k, 'bianco', west, 14.19, 15.07, 0, .42, 7.07, 7.74)
  k.add('zinco', new THREE.CircleGeometry(.25, 16).rotateY(Math.atan2(...west.n)).translate(...west.at(14.55, .43, 7.4)))

  const yellow = find('giallo con logge'), east = wall(yellow, 0, ground)
  const [optician, boutique] = shopBays(east, yellow.sides![0])
  shop(east, optician, 'ottico', 3.49, { kind: 'ottica', back: ['#e7e7d8', '#98b1c2'], goods: clothes, frame: '#625142', bars: [.52], glare: .57 }, 251)
  sign(east, optician, 'OTTICA  del Corso', 3.51, 3.96, '#422f25', '#b09e7c', '#px serif')
  shop(east, boutique, 'moda', 3.49, { kind: 'moda', back: ['#534635', '#443634'], goods: clothes, frame: '#272327', bars: [.4], glare: .64 }, 252)
  box(k, 'zinco', east, 5.86, 6.72, 0, .43, 4.39, 5.08)

  const piave = find('Palazzo bianco con balconi'), a = wall(piave, 1, ground), b = wall(piave, 2, ground)
  for (const [i, bay] of shopBays(a, piave.sides![1], a.length + b.length).entries()) {
    const w = bay.middle < a.length ? a : b
    const { left, right, middle } = bay
    const opening = w === a ? bay : { ...bay, left: left - a.length, right: right - a.length, middle: middle - a.length }
    if (i < 2 || i === 3) {
      const dark = i === 3
      shop(w, opening, 'Piave ' + i, 3.4, dark
        ? { kind: 'gioielli', back: ['#7a4125', '#2d241d'], goods: ['#b09255', '#ceb488', '#f4c996'], frame: '#453330', bars: [], glare: .44 }
        : { kind: i ? 'porta' : 'manichini', back: ['#fff0c8', '#c5b29d'], goods: clothes, frame: '#f1efdf', bars: [], glare: .57 }, 255 + i)
      jambs(w, opening, 4.14, 'bianco')
      if (i === 0) box(k, 'bianco', w, left, right, 0, .13, 3.39, 4.14)
      else sign(w, opening, dark ? 'CALLIPO' : 'ZUIKI', 3.39, 4.14, dark ? '#ecc987' : '#655e5c', dark ? '#422823' : '#fcf9ef')
    }
    if (i < 5) for (const side of [-.77, .77]) {
      planter(w, opening.middle + side, piave.ground, .83, .23)
      if (i % 2) planter(w, opening.middle + side, piave.ground + piave.floor, .83, .23)
    }
  }

  for (const [side, name] of [[1, 'Banca Intesa'], [2, 'Banca Intesa Sanpaolo (lame bianche) (corpo 2)']] as const) {
    const p = find(name), w = wall(p, side, ground), bays = shopBays(w, p.sides![side])
    for (const [i, bay] of bays.entries()) {
      shop(w, bay, 'Intesa', 3.49, { kind: 'riflesso', back: ['#46736e', '#183333'], frame: '#53565a', bars: [.5], glare: .97 }, 260)
      sign(w, bay, i === bays.length - 1 ? 'ASSICURAZIONI' : 'BANCA', 2.73, 3.04, '#24473d', '#faf8ed', '#px serif')
    }
  }
  group.add(k.build({
    pietra: paint(0xc5ac87), avorio: paint(0xe4ddca), bianco: paint(0xfaf8f1, 'smooth'),
    verde: paint(0x287356, 'smooth'), zinco: paint(0x827974, 'smooth'),
    cotto: paint(0x885344), foglie: paint(0x485839, 'smooth'), edera: paint(0x2a412e, 'smooth'),
  }))
  return group
}
