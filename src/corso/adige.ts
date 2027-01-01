import * as THREE from 'three'
import type { Ground } from '../geo.ts'
import { Kit, paint, type P2 } from '../places/kit.ts'
import { poster } from '../places/ovest/insegne.ts'
import { board, clothes, display, lettering, vetrine, type Draw } from './negozi.ts'
import { blade, box, find, panel, shopBays, top, wall, type Wall } from './sud-dettagli.ts'

type Shops = ReturnType<typeof vetrine>

function flag(k: Kit, group: THREE.Group, w: Wall, s: number, out: number, y: number, text: string, ink: string, back: string) {
  box(k, 'bianco', w, s - .06, s + .06, out, out + .71, y, y + .69)
  for (const sign of [-1, 1]) {
    const [x, h, z] = w.at(s + .072 * sign, out + .36, y + .345)
    const normal: P2 = [w.d[0] * sign, w.d[1] * sign]
    poster(group, [x, z], normal, h, .67, .65, 'bandiera ' + text, back, lettering(text, ink, 'bold #px sans-serif'), 96)
  }
}

const lunette: Draw = (g, w, h) => {
  g.translate(w / 2, h)
  g.scale(w / 2, h)
  g.fillStyle = '#18151b'
  g.strokeStyle = '#96857c'
  g.lineWidth = .023
  g.beginPath()
  g.arc(0, 0, 1, Math.PI, 2 * Math.PI)
  g.fill()
  for (const r of [.22, .94]) {
    g.beginPath()
    g.arc(0, 0, r, Math.PI, 2 * Math.PI)
    g.stroke()
  }
  for (let i = 0; i < 16; i++) {
    g.rotate(-Math.PI / 16)
    g.beginPath()
    g.moveTo(.22, 0)
    g.lineTo(.9, 0)
    g.arc(.84, .06, .06, 0, Math.PI * 1.65)
    g.stroke()
    g.beginPath()
    g.moveTo(.24, 0)
    g.quadraticCurveTo(.56, .19, .8, 0)
    g.stroke()
  }
}

const ironwork: Draw = (g, w, h) => {
  g.strokeStyle = '#655858'
  g.lineWidth = w * .009
  for (let i = 0; i < 6; i++) {
    const x = w * (i + .5) / 6
    for (const sign of [-1, 1]) {
      g.beginPath()
      g.moveTo(x, h / 2)
      g.lineTo(x - w * .076, h * (.5 + sign * .25))
      g.lineTo(x, h * (.5 + sign * .46))
      g.lineTo(x + w * .076, h * (.5 + sign * .25))
      g.closePath()
      g.stroke()
      for (const side of [-1, 1]) {
        g.beginPath()
        g.arc(x + side * w * .04, h * (.5 + sign * .38), w * .032, 0, 2 * Math.PI)
        g.stroke()
      }
    }
  }
}

const menu: Draw = (g, w, h) => {
  g.fillStyle = '#fff5db'
  g.font = 'italic ' + Math.round(w * .25) + 'px serif'
  g.textAlign = 'center'
  g.fillText('Alarico', w / 2, h * .16, w * .94)
  g.font = Math.round(w * .11) + 'px sans-serif'
  for (const [i, line] of ['CAFFETTERIA', 'CORNETTERIA', 'CREPERIA', 'APERITIVI', 'COCKTAIL'].entries())
    g.fillText(line, w / 2, h * (.32 + .14 * i), w * .93)
}

const counter = (bakery: boolean): Draw => (g, w, h) => {
  g.fillStyle = '#30211d'
  g.fillRect(w * .52, h * .33, w * .33, h * .58)
  for (let i = 0; i < 6; i++) {
    g.fillStyle = '#c49c64'
    g.fillRect(w * .54, h * (.45 + i * .061), w * .3, h * .007)
    for (let j = 0; j < 7; j++) {
      g.fillStyle = ['#7e492b', '#ce8341', '#fff1b7', '#874533'][(i * 3 + j) % 4]
      g.fillRect(w * (.55 + j * .041), h * (.416 + i * .061), w * .03, h * .034)
    }
  }
  for (const x of bakery ? [.1, .25, .4, .55, .7, .85] : [.21, .46, .71]) {
    g.fillStyle = '#433933'
    const y = h * (bakery ? .11 : .26)
    g.fillRect(w * x, 0, w * .008, y)
    const light = g.createRadialGradient(w * x, y, 0, w * x, y, w * .18)
    light.addColorStop(0, '#ffdb81')
    light.addColorStop(1, '#ffb24800')
    g.fillStyle = light
    g.fillRect(w * (x - .18), 0, w * .36, h * .55)
    g.fillStyle = '#fff6cc'
    g.beginPath()
    g.arc(w * x, y, w * (bakery ? .017 : .036), 0, 2 * Math.PI)
    g.fill()
  }
  for (let i = 0; i < 3; i++) {
    g.fillStyle = '#e6bb76'
    g.fillRect(w * .04, h * (.55 + .08 * i), w * .47, h * .014)
    for (let j = 0; j < 5; j++) {
      g.fillStyle = ['#ac632f', '#e7aa55', '#d2a374'][(i + j) % 3]
      g.beginPath()
      g.ellipse(w * (.09 + .09 * j), h * (.536 + .08 * i), w * .04, h * .02, 0, 0, 2 * Math.PI)
      g.fill()
    }
  }
  g.fillStyle = bakery ? '#9a643d' : '#f7eed5'
  g.fillRect(w * .04, h * .73, w * .47, h * .25)
}

function drain(k: Kit, w: Wall, s: number, top: number, mobile: boolean) {
  k.add('ferro', new THREE.CylinderGeometry(.055, .055, top, mobile ? 5 : 8).translate(...w.at(s, .16, top / 2)))
  if (!mobile) for (let y = 1.4; y < top; y += 3) box(k, 'zinco', w, s - .075, s + .075, .04, .23, y, y + .048)
}

// C3D-FD1F71F3, dal civico 108 al 100.
function alarico(k: Kit, group: THREE.Group, shops: Shops, ground: Ground, mobile: boolean) {
  const { picture, window, glass } = shops
  const p = find('Casa ocra'), w = wall(p, 0, ground), eave = top(p)
  const bays = shopBays(w, p.sides![0]), [cafe, bakery, door, fashion, last] = bays
  for (const s of [5.08, 18.26]) drain(k, w, s, eave, mobile)
  for (const s of [0, w.length - .38]) box(k, 'pietra', w, s, s + .38, 0, .07, p.ground, eave - .2)
  for (let floor = 0; floor < p.floors; floor++) {
    const y = p.ground + p.floor * floor
    box(k, 'pietra', w, 0, w.length, 0, .13, y - .18, y - .1)
    for (const bay of bays) {
      const { middle: s } = bay
      if (bay === door && floor !== 1) {
        for (const dx of [-.74, .56]) box(k, 'pietra', w, s + dx, s + dx + .18, .01, .07, y + .23, y + .88)
        box(k, 'pietra', w, s - .57, s + .57, .01, .06, y + .26, y + .33)
        box(k, 'pietra', w, s - .035, s + .035, .01, .06, y + .32, y + .86)
      } else if (floor < 2) {
        picture(w, 'ricci in ferro', s - 1.17, s + 1.17, y + .03, y + 1, .775, ironwork, null)
        for (const dx of [-.9, 0, .9]) blade(k, 'pietra', w, s + dx, .14,
          [[0, y - .44], [.27, y - .44], [.72, y - .22], [.72, y - .14], [0, y - .14]])
        if (!mobile) for (const d of [-1, 1]) for (const a of [-.45, .45]) {
          const t = s + a
          panel(k, 'ferro', w, [[t, y - .41], [t + d * .39, y - .21], [t + d * .39, y - .17], [t, y - .37]], .64)
        }
      }
    }
  }
  let edge = 0
  for (const { left, right } of [...bays, { left: w.length, right: w.length }]) {
    box(k, 'zoccolo', w, edge, left, 0, .062, -.36, 1.41)
    edge = right
  }

  const { left, middle: s, right } = door
  const spring = 3.52
  picture(w, 'lunetta 104', left, right, spring, spring + .7, .055, lunette, null)
  for (const r of [.88, 1.08, 1.16]) {
    const arc = (u: number, a: number): P2 => [s + u * Math.cos(a), spring + u * .8 * Math.sin(a)]
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 16, b = a + Math.PI / 16
      panel(k, 'pietra', w, [arc(r, a), arc(r + .044, a), arc(r + .044, b), arc(r, b)], .096)
    }
  }
  for (const x of [left - .31, right]) {
    box(k, 'avorio', w, x, x + .31, .06, .13, .57, spring)
    box(k, 'pietra', w, x - .04, x + .35, .02, .19, spring - .07, spring + .02)
    box(k, 'zoccolo', w, x, x + .31, .07, .15, .55, 1)
    box(k, 'chiaro', w, x + .05, x + .26, .12, .15, 1.09, spring - .16)
  }
  box(k, 'legno', w, left, right, glass, .09, spring - .1, spring)
  for (const d of [-1, 1]) {
    const a = s + .43 * d
    box(k, 'legno', w, a - .425, a + .425, glass, -.01, .72, spring - .1)
    for (const x of [a - .18, a + .18]) box(k, 'pannello', w, x - .15, x + .15, -.02, .012, 1.4, spring - .27)
    box(k, 'pannello', w, a - .33, a + .33, -.02, .012, .94, 1.26)
    box(k, 'ferro', w, a - .04, a + .04, .01, .055, 2.48, 2.56)
    k.add('zinco', new THREE.TorusGeometry(.061, .014, 4, 12).rotateY(Math.atan2(...w.n)).translate(...w.at(a, .048, 2.45)))
  }
  picture(w, '104', right + .42, right + .68, 3.35, 3.53, .07, lettering('104', '#466282', 'bold #px sans-serif'), '#ede8da')
  picture(w, 'Top Suites', right + .42, right + .74, 2.9, 3.18, .07, lettering('TS', '#fff', 'bold #px sans-serif'), '#29232a')
  picture(w, 'Top Suites alto', fashion.middle + .05, fashion.middle + 1.14, 9.16, 10.02, .85, board(['TS', 'TOP SUITES'], '#fff'), '#2b292a')

  for (const [i, b] of [cafe, bakery].entries()) {
    window(w, 'banco ' + i, b.middle, b.right - b.left, 3.72,
      { back: i ? ['#56382b', '#e7a869'] : ['#74462d', '#af7040'], goods: [], shelves: 0, frame: '#74584b', leaves: [.54], seed: 130 + i, display: counter(!!i), lit: true })
    box(k, 'legno', w, b.left, b.right, -.03, .11, 3.73, 4.65)
    box(k, 'bianco', w, b.left - .09, b.right + .09, .04, .35, 3.58, 3.73)
  }
  box(k, 'zinco', w, 0, w.length, .08, .125, 4.77, 4.82)
  for (const b of [bakery, fashion, last]) {
    box(k, 'ferro', w, b.middle - .06, b.middle + .06, .08, .54, 4.65, 4.71)
    box(k, 'zinco', w, b.middle - .31, b.middle + .31, .36, .69, 4.58, 4.68)
  }
  picture(w, 'caffè', cafe.left, cafe.right, 3.78, 4.61, .125, lettering('Il caffè di Alarico', '#fdfbf4', 'bold italic #px serif'), '#382b29')
  for (const a of [cafe.left - .62, cafe.right + .1])
    picture(w, 'lavagna Alarico', a, a + .55, 1.34, 3.41, .085, menu, '#332e2a')
  picture(w, 'forno', bakery.left, bakery.right, 3.91, 4.62, .13, lettering('nøttø', '#deaf91', 'bold #px serif'), '#41302c')
  picture(w, 'forno pane', bakery.left + .1, bakery.right - .1, 3.76, 3.97, .14, lettering('PIZZA, PANE E LIEVITI VARI', '#e2c09f', 'bold #px sans-serif'), '#41302c')

  for (const [i, b] of [fashion, last].entries()) {
    for (const a of [b.left - .25, b.right]) box(k, 'pietra', w, a, a + .25, 0, .105, .2, 3.87)
    for (let j = 0; j < 12; j++) {
      const x = (n: number) => b.left + n * (b.right - b.left) / 12
      const y = (n: number) => 3.7 - .19 * (n / 6 - 1) ** 2
      panel(k, 'pietra', w, [[x(j), y(j)], [x(j + 1), y(j + 1)], [x(j + 1), 3.87], [x(j), 3.87]], .105)
    }
    picture(w, 'vetrina ' + i, b.left, b.right, .61, 3.7, glass,
      display(i ? { kind: 'ottica', back: ['#fff7bc', '#ffd77d'], goods: clothes, frame: '#faf7ed', bars: [.55], glare: .52 }
        : { kind: 'porta', back: ['#d3c4b3', '#946644'], goods: clothes, frame: '#a4a3a0', bars: [.59], glare: .85 }, 140 + i), null, true)
    const number = i ? '100' : '102'
    picture(w, number, b.right + .32, b.right + .58, 3.1, 3.29, .07, lettering(number, '#466282', 'bold #px sans-serif'), '#ede8da')
  }
  picture(w, 'compagnia', fashion.left, fashion.right, 3.07, 3.33, glass + .02, lettering('COMPAGNIA DI NAVIGAZIONE', '#f6f7fa', 'bold #px sans-serif'), '#4f5056')
  picture(w, 'one', last.left, last.right, 3.12, 3.72, glass + .02, lettering('one', '#fff', 'bold #px sans-serif'), '#66b6ce', true)
  flag(k, group, w, last.left - .1, .1, 3.28, 'one', '#fff', '#66b6ce')
}

function ovs(k: Kit, group: THREE.Group, shops: Shops, ground: Ground) {
  const { picture, glass, threshold } = shops
  const p = find('Soletta bianca'), w = wall(p, 5, ground), side = p.sides![5]
  const bays = shopBays(w, side).slice(0, 5)
  const end = bays[4].right + .2
  box(k, 'antracite', w, 0, end, 0, .22, 3.78, p.ground - .16)
  for (const [i, b] of bays.entries()) {
    const door = i === 1 || i === 4
    picture(w, 'OVS ' + i, b.left, b.right, threshold(w, b.middle), 3.77, glass, display({
      kind: door ? 'porta' : i === 2 ? 'riflesso' : i === 3 ? 'griglia' : 'moda',
      back: door ? ['#524b4b', '#847566'] : i === 2 ? ['#c5efff', '#91b3c0'] : ['#f7f3e7', '#b9c9d2'], goods: clothes,
      frame: '#35373d', bars: door ? [.21, .79] : [], glare: .68,
    }, 163 + i), null, !door)
    if (!door) continue
    box(k, 'antracite', w, b.left, b.right, .19, .29, 3.86, 5.13)
    picture(w, 'OVS', b.left, b.right, 4.12, 5.08, .31, lettering('OVS', '#ffe169', '#px sans-serif'), null, true)
    picture(w, 'OVS sotto', b.left, b.right, 3.96, 4.16, .31, lettering('LOVE PEOPLE NOT LABELS', '#f7cb46', '#px sans-serif'), null)
  }
  for (const s of [3.4, 13.55, 17.65])
    picture(w, 'Unipol', s - 1.08, s + 1.08, 5.47, 6.28, 1.16, lettering('Unipol', '#dbb474', 'bold #px sans-serif'), null)
  const eave = top(p)
  for (const a of [0, 5.84]) box(k, 'grigio', w, a, a + .2, 0, 1.18, p.ground - .16, eave)
  box(k, 'grigio', w, 0, 6, 0, 1.18, eave - .46, eave)
  for (let i = 0; i < p.floors; i++) {
    const y = p.ground + i * p.floor
    if (i % 2 === 1) box(k, 'zinco', w, 4.93, 5.68, .02, .4, y + 2.32, y + 2.86)
  }
  for (const s of [5.17, 15.92]) flag(k, group, w, s, 1.05, 12.22, 'Unipol', '#994d32', '#e3e3ed')
}

const plaisir: Draw = (g, w, h) => {
  g.fillStyle = '#ebb87b'
  for (const x of [0, .97]) g.fillRect(x * w, 0, .03 * w, h)
  lettering('Le Plaisir', '#f7db99', 'italic #px serif')(g, w, .83 * h)
  g.translate(0, h * .7)
  lettering('Bar  ·  Pasticceria  ·  Gelateria', '#fff1de', 'italic #px serif')(g, w, .26 * h)
}

function pasticceria(k: Kit, shops: Shops, ground: Ground, mobile: boolean) {
  const { picture, window } = shops
  const p = find('Casa rosa ad angolo'), w = wall(p, 0, ground), flank = wall(p, 1, ground)
  const [bar, shutter, phone] = shopBays(w, p.sides![0], w.length + flank.length)
  const eave = top(p)
  for (const s of [.76, 12.35]) drain(k, w, s, eave, mobile)
  for (const face of [w, flank]) {
    box(k, 'bianco', face, 0, face.length, 0, .07, eave - 1.22, eave - .18)
    box(k, 'bianco', face, 0, face.length, 0, .08, p.ground - .3, p.ground + .16)
    box(k, 'bianco', face, 0, .41, 0, .06, p.ground, eave - .2)
  }
  for (const x of [6.18, 11.28, w.length - .41]) box(k, 'bianco', w, x, x + .41, 0, .05, p.ground, eave - .18)
  for (const [x, y] of [[4.13, p.ground], [1.71, p.ground + p.floor]]) {
    box(k, 'zinco', w, x - .35, x + .35, .02, .37, y + .06, y + .68)
    box(k, 'bianco', w, x + .11, x + .17, .01, .11, y + .68, y + 2.46)
  }
  window(w, 'Le Plaisir banco', bar.middle, bar.right - bar.left, 2.75,
    { back: ['#543e2e', '#e4b47d'], goods: [], shelves: 0, frame: '#725947', leaves: [.54], seed: 151, display: counter(false), lit: true }, -.34)
  box(k, 'legno', w, .18, 5.27, 0, .24, 2.71, 4.11)
  picture(w, 'Le Plaisir', .18, 5.27, 2.72, 4.1, .26, plaisir, '#6d4036')
  picture(w, 'gelati', .24, 1.64, .78, 2.3, .085, board(['CAFFÈ', 'GELATI', 'DOLCI'], '#fff3da'), '#4e332b')
  box(k, 'zinco', w, shutter.left, shutter.right, 0, .08, 3.04, 3.97)
  if (!mobile) for (let y = 3.1; y < 3.96; y += .08) box(k, 'ferro', w, shutter.left, shutter.right, .08, .1, y, y + .028)
  for (const [i, x] of [phone.left - 3.9, phone.left - 2.64, phone.left - 1.38].entries()) {
    box(k, 'pietra', w, x, x + 1.18, 0, .1, .67, 2.55)
    picture(w, 'locandina ' + i, x + .06, x + 1.12, .74, 2.48, .12, (g, w, h) => {
      g.fillStyle = ['#b86839', '#88352a', '#425567'][i]
      g.beginPath()
      g.arc(w / 2, h * .41, w * .34, 0, 2 * Math.PI)
      g.fill()
      for (let j = 0; j < 5; j++) g.fillRect(w * .15, h * (.71 + .04 * j), w * (.7 - j * .05), h * .012)
    }, '#fff6e5')
  }
  picture(w, 'telefonia', phone.left, phone.right, -.38, 3, shops.glass,
    display({ kind: 'profumi', back: ['#f9f8f2', '#d2d3cb'], goods: clothes, frame: '#f3eddf', bars: [.33, .67], glare: .62 }, 152), null, true)
  picture(w, 'Recover Phone', phone.left, phone.right, 2.91, 3.83, .11, board(['RECOVER', 'PHONE'], '#b2372c'), '#e9e3da')
  for (const a of [phone.left - .14, phone.right]) box(k, 'avorio', w, a, a + .14, 0, .13, -.52, 4)
  box(k, 'avorio', w, phone.left - .14, phone.right + .14, 0, .13, 3.84, 4)

  picture(w, 'uscita Adige', 16.53, 17.76, 2.83, 3.91, .14, board(['VIA DI', 'FUGA', '→'], '#994741'), '#fcf8f1')
}

function gentile(k: Kit, { picture, glass }: Shops, ground: Ground) {
  const tower = find('Torre olivastra con antenna (ovest) (corpo 2)'), grey = wall(tower, 3, ground)
  for (const x of [7.28, 9.64, grey.length - .24]) box(k, 'bianco', grey, x - .18, x + .18, 0, .1, tower.ground, top(tower))
  for (let i = 0; i < tower.floors; i++) {
    const y = tower.ground + i * tower.floor
    box(k, 'grigio', grey, 7.47, grey.length - .43, .01, .046, y + .07, y + .82)
  }
  const [, entry, gate, shop] = shopBays(grey, tower.sides![3])
  box(k, 'bianco', grey, entry.left - .12, entry.right + .12, 0, .14, 2.8, 4.5)
  picture(grey, 'ingresso', entry.left, entry.right, -.27, 2.81, glass,
    display({ kind: 'banca', back: ['#f4f3ec', '#bab6b0'], frame: '#faf8ee', bars: [.6], glare: .4 }, 162))
  box(k, 'bianco', grey, gate.left - .12, gate.right + .12, 0, .08, 3.09, 4.54)
  picture(grey, 'Gentile', gate.left, gate.right, 3.36, 4.19, .12, lettering('GENTILE', '#fffcf3', 'bold #px serif'), '#ab9b88')
  picture(grey, 'grata Gentile', gate.left, gate.right, -.26, 2.86, .02,
    display({ kind: 'griglia', back: ['#36302a', '#2f2c2b'], frame: '#5d5a56', goods: clothes, bars: [], glare: .23 }, 164))
  picture(grey, 'Vanity Pizza', shop.left, shop.right, 3.1, 4.52, .12, lettering('Vanity Pizza', '#f2eee6', '#px sans-serif'), '#212023')
  picture(grey, 'pizzeria', shop.left, shop.right, -.27, 2.86, glass, counter(true), '#53351f')
}

export function adige(ground: Ground, mobile: boolean) {
  const group = new THREE.Group(), k = new Kit(), shops = vetrine(group, ground, mobile)
  alarico(k, group, shops, ground, mobile)
  ovs(k, group, shops, ground)
  pasticceria(k, shops, ground, mobile)
  gentile(k, shops, ground)
  group.add(k.build({
    ferro: paint(0x28272a, 'smooth'), zinco: paint(0xaaa59e, 'smooth'), bianco: paint(0xeee9dd, 'smooth'),
    pietra: paint(0xc8a885), zoccolo: paint(0x9a826b), avorio: paint(0xe4d79a), antracite: paint(0x565960, 'smooth'),
    chiaro: paint(0xece6c4, 'smooth'), grigio: paint(0xd0d8e5, 'smooth'),
    legno: paint(0x744e46, 'smooth'), pannello: paint(0x56352e, 'smooth'),
  }))
  return group
}
