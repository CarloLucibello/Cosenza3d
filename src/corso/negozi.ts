import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../geo.ts'
import { joinModels } from '../join.ts'
import { accendi } from '../lampade.ts'
import { Kit, paint } from '../places/kit.ts'
import { poster } from '../places/ovest/insegne.ts'
import { blade, box, find, panel, shopBays, wall, type Wall } from './sud-dettagli.ts'
import { tavoli } from './tavoli.ts'
import { paintShop } from './vetrine.ts'

// Shop fronts between Viale Trieste and Via Piave, from the photographs of 28 and 31 December 2026.
// Christmas lights, the red carpet and the faces and logos on the posters are left out.
export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void
type Window = { back: [string, string], goods: string[], shelves: number, rail?: boolean, frame: string, leaves: number[], transom?: number, seed: number, display?: Draw, lit?: boolean }

/** A lit shop behind its glass: clothes on a rail, folded or boxed goods on shelves, a pale reflection, then the metal frame. `leaves` and `transom` are fractions of the opening. */
const shop = ({ back, goods, shelves, rail, frame, leaves, transom, seed, display }: Window): Draw => (g, w, h) => {
  const rng = random(seed), fill = g.createLinearGradient(0, 0, 0, h)
  fill.addColorStop(0, back[0]); fill.addColorStop(1, back[1])
  g.fillStyle = fill
  g.fillRect(0, 0, w, h)
  if (rail) {
    const y = h * .36, unit = h * .1
    g.fillStyle = '#5a564f'
    g.fillRect(w * .06, y - h * .008, w * .88, Math.max(1, h * .01))
    for (let x = w * .08; x < w * .9 - unit; x += unit * (.45 + .35 * rng())) {
      if (rng() < .18) { x += unit; continue }
      const long = h * (.2 + .1 * rng()), half = unit * .42
      g.fillStyle = goods[Math.floor(rng() * goods.length)]
      g.beginPath(); g.moveTo(x + unit / 2, y); g.lineTo(x + unit / 2 + half, y + h * .03); g.lineTo(x + unit / 2 + half * .9, y + long); g.lineTo(x + unit / 2 - half * .9, y + long); g.lineTo(x + unit / 2 - half, y + h * .03); g.fill()
    }
  }
  for (let i = 0; i < shelves; i++) {
    const y = h * (.72 + .2 * (i + 1) / shelves), room = h * .16 / shelves
    for (let x = w * .04; x < w * .94;) {
      const width = h * (.06 + .06 * rng()), height = room * (.3 + .5 * rng())
      if (rng() < .8) { g.fillStyle = goods[Math.floor(rng() * goods.length)]; g.fillRect(x, y - height, width, height) }
      x += width + w * .015
    }
    g.fillStyle = 'rgba(60,54,48,.55)'
    g.fillRect(0, y, w, Math.max(1, h * .012))
  }
  display?.(g, w, h)
  g.fillStyle = 'rgba(28,34,40,.14)'
  g.fillRect(0, 0, w, h)
  g.fillStyle = 'rgba(235,242,246,.13)'
  for (const x of [.1, .55]) {
    g.beginPath(); g.moveTo(w * (x + .2), 0); g.lineTo(w * (x + .36), 0); g.lineTo(w * (x + .12), h); g.lineTo(w * (x - .04), h); g.fill()
  }
  const bar = Math.max(2, h * .02)
  g.fillStyle = frame
  for (const x of [0, ...leaves, 1]) g.fillRect(Math.min(w - bar, Math.max(0, x * w - bar / 2)), 0, bar, h)
  for (const y of [0, ...(transom ? [transom] : []), 1]) g.fillRect(0, Math.min(h - bar, Math.max(0, y * h - bar / 2)), w, bar)
}

export const display = (style: Parameters<typeof paintShop>[1], seed: number): Draw => (g, w, h) => {
  g.scale(w / 256, h / 256)
  paintShop(g, style, seed)
}

export const lettering = (text: string, color: string, font: string): Draw => (g, w, h) => {
  g.fillStyle = color
  g.font = font.replace('#', String(Math.floor(h * .74)))
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, w / 2, h / 2, w * .94)
}

/** Ribs of a lowered rolling shutter. */
const shutter: Draw = (g, w, h) => {
  g.fillStyle = '#5d2f2b'
  g.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += h / 26) { g.fillStyle = 'rgba(20,8,8,.45)'; g.fillRect(0, y, w, h / 70); g.fillStyle = 'rgba(255,220,205,.1)'; g.fillRect(0, y + h / 60, w, h / 90) }
}

/** Nested diamonds in relief on a dark board, over the wooden shop. */
const diamonds: Draw = (g, w, h) => {
  g.fillStyle = '#2e2a29'
  g.fillRect(0, 0, w, h)
  for (let i = 9; i > 0; i--) {
    const r = i * h * .125
    g.strokeStyle = i % 3 ? '#4b4542' : '#b9b2a6'
    g.lineWidth = h * .025
    g.beginPath(); g.moveTo(w / 2 - r * 1.15, h / 2); g.lineTo(w / 2, h / 2 - r); g.lineTo(w / 2 + r * 1.15, h / 2); g.lineTo(w / 2, h / 2 + r); g.closePath(); g.stroke()
  }
}

export const board = (lines: string[], color: string): Draw => (g, w, h) => {
  const step = h / lines.length
  for (const line of lines) {
    lettering(line, color, 'bold #px sans-serif')(g, w, step)
    g.translate(0, step)
  }
}

const bottles: Draw = (g, w, h) => {
  const rng = random(78), glass = ['#905637', '#b69c67', '#5d795c', '#9faec2', '#58372e']
  for (const y of [.29, .42, .55]) {
    g.fillStyle = '#d7b889'
    g.fillRect(w * .24, h * y, w * .52, h * .012)
    for (let x = .25; x < .735; x += .04) {
      if (rng() < .18) continue
      const b = h * (.045 + .034 * rng())
      g.fillStyle = glass[Math.floor(rng() * glass.length)]
      g.fillRect(x * w, h * y - b, .026 * w, b)
      g.fillRect((x + .008) * w, h * y - b - .026 * h, .01 * w, .03 * h)
      g.fillStyle = '#ece4ca'
      g.fillRect(x * w, h * y - b * .7, .026 * w, b * .42)
    }
  }
  g.fillStyle = '#90664f'
  g.fillRect(.21 * w, h * .61, w * .58, .34 * h)
  g.fillStyle = '#ded7c3'
  g.fillRect(.21 * w, h * .61, w * .58, .03 * h)
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 ? '#f5bc63' : '#9ad9ef'
    g.beginPath()
    g.arc(w * (.35 + .06 * i), h * .57, w * .021, 0, Math.PI * 2)
    g.fill()
  }
}

const optician: Draw = (g, w, h) => {
  g.strokeStyle = '#b22c31'
  g.lineWidth = .032 * w
  for (const x of [.35, .63]) {
    g.beginPath()
    g.ellipse(x * w, h * .47, w * .12, h * .16, 0, 0, 2 * Math.PI)
    g.stroke()
  }
  g.fillStyle = g.strokeStyle
  g.fillRect(.465 * w, h * .43, .06 * w, .03 * h)
}

const blueShop: Draw = (g, w, h) => {
  g.fillStyle = '#c9edff'
  g.fillRect(w * .04, h * .17, w * .26, h * .73)
  g.fillStyle = '#f8dddd'
  g.fillRect(w * .35, h * .27, w * .31, h * .61)
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i % 2 ? '#7ecbbf' : '#8880aa'
    g.fillRect(.72 * w, (.24 + i * .12) * h, .24 * w, .1 * h)
    g.fillRect(.4 * w, (.38 + i * .055) * h, .21 * w, .01 * h)
  }
}

export const clothes = ['#2b2c33', '#6b6a70', '#c9c4ba', '#7a2f33', '#39455a', '#b79f7d']
const reds = ['#b3262b', '#d9d2c4', '#8c1f25', '#3a3c44', '#c8463f', '#6d6f76'], gifts = ['#b3262b', '#2f5d3c', '#d6b45e', '#e6ddcb', '#8c1f25']

export function vetrine(group: THREE.Group, ground: Ground, mobile: boolean, pixels = mobile ? 128 : 256) {
  const glass = mobile ? -.02 : -.33
  /** Picture on a front, from s0 to s1 and from y0 to y1 metres over the street. */
  const picture = (w: Wall, key: string, s0: number, s1: number, y0: number, y1: number, out: number, draw: Draw, back: string | null = '#30343a', lit = false) => {
    const [x, y, z] = w.at((s0 + s1) / 2, out, (y0 + y1) / 2)
    return poster(group, [x, z], w.n, y, s1 - s0, y1 - y0, 'corso-sud ' + key, back, draw, pixels, lit)
  }
  const threshold = (w: Wall, s: number) => { const [x, , z] = w.at(s, .3, 0); return Math.max(0, ground(x, z) - w.level + .04) + .02 }
  const window = (w: Wall, key: string, middle: number, width: number, top: number, look: Window, low = threshold(w, middle)) =>
    picture(w, key, middle - width / 2, middle + width / 2, low, top, glass, shop(look), '#30343a', look.lit)
  return { picture, window, threshold, glass }
}

export function negozi(ground: Ground, mobile = false): { object: THREE.Group, obstacles: Obstacle[] } {
  const k = new Kit(), displays = new THREE.Group(), obstacles: Obstacle[] = []
  const north = wall(find('lesene grigie, Corso (est) (corpo 1)'), 0, ground), south = wall(find('lesene grigie, Corso (est) (corpo 2)'), 0, ground)
  const yellow = find('Casa gialla'), west = wall(yellow, 0, ground)
  const { picture, window, threshold, glass } = vetrine(displays, ground, mobile)

  // Caruso: two windows and a dark glass door between them.
  const pale: [string, string] = ['#eef3ea', '#c3c9bd']
  window(north, 'caruso a', 2.875, 1.94, 3.1, { back: pale, goods: clothes, shelves: 1, rail: true, frame: '#26282b', leaves: [], seed: 11 })
  window(north, 'caruso porta', 8.175, 1.84, 3.1, { back: pale, goods: clothes, shelves: 2, rail: true, frame: '#1f2124', leaves: [.33, .66], transom: .3, seed: 12 })
  window(north, 'caruso b', 13.25, 1.94, 3.1, { back: ['#dfe9f0', '#c98b62'], goods: ['#c8703f', '#e8e0d2', '#8b3f35'], shelves: 1, frame: '#26282b', leaves: [], seed: 13 })
  picture(north, 'caruso', 7.1, 9.25, 3.32, 3.82, .05, lettering('CARUSO', '#f4f6f2', 'bold #px serif'), null)
  for (const s of [2.875, 13.25]) box(k, 'verde', north, s - .95, s + .95, -.02, .12, .1, .32)

  // Closed shop next to the pilaster: dark cladding, blue jamb, ribbed box and shutter.
  picture(south, 'serranda', 2.1, 4.9, threshold(south, 3.5), 3.55, mobile ? -.01 : -.165, shutter)
  box(k, 'ombra', south, .98, 2, 0, .05, 0, 4.2)
  box(k, 'bianco', south, 1.15, 1.85, 0, .08, .6, 2.5)
  box(k, 'blu', south, 2, 2.1, 0, .06, 0, 3.6)
  box(k, 'bianco', south, 2, 4.95, 0, .07, 3.6, 4.2)
  // Two shops that no photograph shows.
  for (const [i, s] of [8.3, 11.45].entries()) window(south, 'altro ' + i, s, 2.14, 3.55, { back: ['#d8d3c6', '#9a9488'], goods: clothes, shelves: 1, rail: true, frame: '#3a3c40', leaves: [.5], transom: .28, seed: 21 + i })

  // Wooden shop with the diamonds.
  window(south, 'legno', 15, 2.54, 2.45, { back: ['#fff1dc', '#d9b98c'], goods: reds, shelves: 2, rail: true, frame: '#a98a5e', leaves: [.33, .66], seed: 31 })
  box(k, 'legno', south, 16.3, 17.38, 0, .1, 0, 4.1)
  box(k, 'legno', south, 13.4, 13.7, 0, .1, 0, 4.1)
  box(k, 'legno', south, 13.7, 16.3, 0, .08, 2.45, 4.1)
  picture(south, 'rombi', 13.78, 16.22, 2.55, 3.7, .1, diamonds)
  for (const [m, r, out] of [['ombra', .5, .11], ['legno', .42, .12], ['bianco', .34, .13]] as const) panel(k, m, south, [[16.84 - r * .85, 1.6], [16.84, 1.6 - r], [16.84 + r * .85, 1.6], [16.84, 1.6 + r]], out)
  box(k, 'ombra', south, 13.3, 17.4, 0, .4, 4.12, 4.2)

  // Main door of the block.
  picture(south, 'portone', 19.14, 21.46, threshold(south, 20.3), 4, glass, shop({ back: ['#f3dfae', '#b99a5c'], goods: [], shelves: 0, frame: '#eceae2', leaves: [.18, .5, .82], transom: .4, seed: 41 }))

  // Vacant shop: white box over a wide window.
  window(south, 'bianco', 25.4, 4.5, 2.65, { back: ['#cfe3e2', '#a9bdbb'], goods: [], shelves: 0, frame: '#f1f2ef', leaves: [.32, .6, .82], seed: 51 })
  box(k, 'bianco', south, 22.98, 27.82, 0, .14, 2.65, 4)
  for (const s of [22.98, 27.68]) box(k, 'bianco', south, s, s + .14, 0, .14, 0, 2.65)
  box(k, 'ombra', south, 22.8, 28.1, 0, .45, 4.02, 4.1)

  // Fashion shop: grey awning, black sign, tall white pots.
  window(south, 'moda', 30.6, 2.14, 3.3, { back: ['#e9f7ec', '#a9c4b2'], goods: clothes, shelves: 1, rail: true, frame: '#3b3e40', leaves: [.45], transom: .24, seed: 61 })
  blade(k, 'tenda', south, 30.6, 2.9, [[.02, 3.84], [.02, 3.9], [1, 3.5], [1, 3.44]])
  blade(k, 'tenda', south, 30.6, 2.9, [[.97, 3.26], [.97, 3.48], [1, 3.48], [1, 3.26]])
  box(k, 'ombra', south, 32.35, 33.75, 0, .07, 1.95, 2.5)
  picture(south, 'abfashion', 32.45, 33.65, 2.05, 2.4, .08, lettering('abfashion', '#f2f2ee', 'bold #px sans-serif'), '#26262a')
  for (const s of [29.15, 32.05, 33.95]) {
    const [x, , z] = south.at(s, .45, 0), y = ground(x, z)
    k.add('bianco', new THREE.CylinderGeometry(.25, .17, .85, mobile ? 6 : 10).translate(x, y + .425, z))
    k.add('rosso', new THREE.IcosahedronGeometry(.17, 0).translate(x, y + .95, z))
    obstacles.push({ ring: [[x - .25, z - .25], [x + .25, z - .25], [x + .25, z + .25], [x - .25, z + .25]], top: y + 1.05 })
  }

  const fronts = shopBays(west, yellow.sides![0])
  const [, , razors, lights, pub, glasses] = fronts
  for (const [i, { left, right, middle }] of fronts.entries()) {
    const trim = i === 3 ? 'metallo' : i === 4 ? 'ombra' : 'bianco'
    for (const a of [left - .12, right]) box(k, trim, west, a, a + .12, 0, .12, -.1, 3.08)
    box(k, trim, west, left - .12, right + .12, 0, .16, 3.08, 3.86)
    if (i < 2) {
      window(west, 'fondo sud', middle, right - left, 3.06,
        { back: ['#679aca', '#885574'], goods: [], shelves: 0, frame: '#938a87', leaves: [.33, .71], transom: .22, seed: 66, display: blueShop, lit: true })
      picture(west, 'cassonetto', left - .08, right + .08, 3.12, 3.82, .18, () => {}, '#d4f3ff', true)
      accendi('flood', west.at(middle, 1.65, 3.45), { strength: .8, radius: 5 })
    }
  }
  const sign = ({ left, right }: typeof pub, lines: string[]) =>
    picture(west, lines[0], left - .09, right + .09, 3.11, 3.83, .175, board(lines, '#373541'), '#efeae4')
  sign(razors, ['RASOI ELETTRICI', 'PICCOLI ELETTRODOMESTICI'])
  sign(lights, ['LAMPADARI     APPLIQUES     LUMI', 'Ricambi'])
  box(k, 'metallo', west, lights.left, lights.right, 0, .12, -.1, .66)
  window(west, 'natale', lights.middle, lights.right - lights.left, 3.06,
    { back: ['#fdf4df', '#d8c08e'], goods: gifts, shelves: 3, frame: '#77756f', leaves: [.2, .4, .6, .8], transom: .2, seed: 71 }, .66)
  const badge: Draw = (g, w, h) => {
    g.strokeStyle = '#e9e3ca'
    g.lineWidth = .045 * h
    for (const x of [.13, .87]) for (const r of [.34, .41]) {
      g.beginPath()
      g.arc(w * x, h / 2, h * r, 0, 2 * Math.PI)
      g.stroke()
    }
    board(['BULLDOG', 'ale house'], '#d8f6ff')(g, w, h)
  }
  picture(west, 'bulldog', pub.left - .09, pub.right + .09, 3.11, 3.83, .175, badge, '#26242a', true)
  const { high, low, out } = yellow.sides![0].canopy![0], slope = Math.atan2(out, high - low)
  const h = Math.hypot(out, high - low) * .58
  picture(west, 'tenda bulldog', pub.middle - .94, pub.middle + .94, (high + low - h) / 2 + .02, (high + low + h) / 2 + .02,
    out / 2, board(['BULLDOG', 'ale house'], '#ede8d9'), null)?.rotateX(-slope)
  accendi('globe', west.at(pub.middle, .31, 3.95), { radius: 7, strength: .48, tint: 'white' })
  window(west, 'pub', pub.middle, pub.right - pub.left, 3.06,
    { back: ['#644940', '#141317'], goods: [], shelves: 0, frame: '#272327', leaves: [.19, .8], transom: .19, seed: 78, display: bottles, lit: true })
  box(k, 'ombra', west, pub.right + .19, pub.right + .91, 0, .11, 1.28, 2.39)
  picture(west, 'bulldog laterale', pub.right + .19, pub.right + .91, 1.55, 1.98, .125, board(['BULLDOG', 'ale house'], '#eee8db'), '#29262a')
  sign(glasses, ['Effetto Visivo', 'ottica'])
  window(west, 'angolo', glasses.middle, glasses.right - glasses.left, 3.06,
    { back: ['#b2cace', '#788782'], goods: reds, shelves: 3, frame: '#dbdad4', leaves: [.79], transom: .19, seed: 81, display: optician })

  const pink = find('Casa rosa')
  const cable = [wall(yellow, 1, ground).at(5, 0, 7.6), wall(pink, 3, ground).at(4.85, 0, 7.6)]
  const lamp = new THREE.Vector3(...cable[0]).lerp(new THREE.Vector3(...cable[1]), .5)
  lamp.y -= .5
  for (const end of cable) {
    const line = new THREE.LineCurve3(new THREE.Vector3(...end), lamp)
    k.add('ombra', new THREE.TubeGeometry(line, 1, .014, 4))
  }
  k.add('ombra', new THREE.CylinderGeometry(.13, .27, .14, 8).translate(lamp.x, lamp.y - .06, lamp.z))
  k.add('bianco', new THREE.SphereGeometry(.16, 8, 6).translate(lamp.x, lamp.y - .15, lamp.z))
  accendi('hung', [lamp.x, lamp.y - .16, lamp.z], { tint: 'white', radius: 17 })
  for (const i of [0, 3]) {
    const w = wall(pink, i, ground)
    for (const [j, { left, right, kind }] of shopBays(w, pink.sides![i]).entries()) {
      if (kind !== 'G' && kind !== 'A') continue
      const arch = kind === 'A', trim = arch ? 'metallo' : 'bronzo'
      for (const a of [left - .18, right]) box(k, trim, w, a, a + .18, 0, .1, -.1, 3.05)
      if (arch) {
        picture(w, 'vetrata ad arco', left, right, threshold(w, (left + right) / 2), 2.89, glass,
          shop({ back: ['#718485', '#423b38'], goods: [], shelves: 0, frame: '#36363a', leaves: [.5], transom: .3, seed: 87 }))
        continue
      }
      box(k, trim, w, left - .18, right + .18, 0, .11, 3.04, 3.28)
      for (let h = 2.8; h < 3.04; h += .075) box(k, 'tenda', w, left, right, -.05, .06, h, h + .055)
      if (j === 0) {
        const label = i === 0 ? 'ROLEX' : 'TUDOR'
        picture(w, label, left + .36, right - .36, 3.36, 3.76, .07, lettering(label, i === 0 ? '#4effb4' : '#fff3ec', 'bold #px serif'), '#202d2a', true)
      }
    }
  }

  for (const [x, z] of [[-300.99, -599.77], [-295.52, -585.96]]) {
    const y = ground(x, z), n = mobile ? 8 : 16
    k.add('cestino', new THREE.CylinderGeometry(.28, .36, .86, n).translate(x, y + .43, z))
    k.add('metallo', new THREE.CylinderGeometry(.27, .29, .09, n).translate(x, y + .905, z))
    k.add('ombra', new THREE.CircleGeometry(.21, n).rotateX(-Math.PI / 2).translate(x, y + .956, z))
    obstacles.push({ ring: [[x - .33, z - .33], [x + .33, z - .33], [x + .33, z + .33], [x - .33, z + .33]], top: y + .95 })
  }
  const object = k.build({
    cestino: paint(0xb1847c, 'smooth'),
    bronzo: paint(0x9d7751, 'smooth'),
    legno: paint(0xae8d70, 'smooth'), ombra: paint(0x35302f, 'smooth'), bianco: paint(0xe9e8e2, 'smooth'), blu: paint(0x2c4a86, 'smooth'),
    tenda: paint(0x7d7f82, 'smooth'), verde: paint(0x3d5a3a, 'smooth'), rosso: paint(0xa3262c, 'smooth'), metallo: paint(0x85837d, 'smooth'),
  })
  const tables = tavoli(ground, mobile)
  const group = new THREE.Group().add(displays, object)
  if (mobile) joinModels(group)
  group.add(tables.object)
  // From afar only the walls behind them count.
  group.traverse(o => { if (o instanceof THREE.Mesh) o.userData.range = mobile ? 100 : 500 })
  return { object: group, obstacles: [...obstacles, ...tables.obstacles] }
}
