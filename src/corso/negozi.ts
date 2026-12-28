import * as THREE from 'three'
import { random, type Ground, type Obstacle, type Point } from '../geo.ts'
import { Kit, paint, type P3 } from '../places/kit.ts'
import { poster } from '../places/ovest/insegne.ts'
import { SOUTH } from './pavimento.ts'
import { blade, box, find, panel, wall, type Wall } from './sud-dettagli.ts'

// Shop fronts and outdoor tables between Viale Trieste and Via Piave, from five photographs of 28 December 2026.
// Christmas lights, the red carpet and the faces and logos on the posters are left out.
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void
type Window = { back: [string, string], goods: string[], shelves: number, rail?: boolean, frame: string, leaves: number[], transom?: number, seed: number }

/** A lit shop behind its glass: clothes on a rail, folded or boxed goods on shelves, a pale reflection, then the metal frame. `leaves` and `transom` are fractions of the opening. */
const shop = ({ back, goods, shelves, rail, frame, leaves, transom, seed }: Window): Draw => (g, w, h) => {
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

const lettering = (text: string, color: string, font: string): Draw => (g, w, h) => {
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

const alehouse: Draw = (g, w, h) => {
  g.fillStyle = '#31343f'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#4a3b33'
  g.fillRect(0, h * .56, w, h * .44)
  g.strokeStyle = '#e8e4dc'
  g.lineWidth = w * .03
  g.beginPath(); g.ellipse(w / 2, h * .33, w * .3, w * .36, 0, 0, Math.PI * 2); g.stroke()
  g.fillStyle = '#e8e4dc'
  g.textAlign = 'center'
  g.font = 'bold ' + Math.floor(w * .19) + 'px sans-serif'
  g.fillText('BULLDOG', w / 2, h * .68, w * .9)
  g.font = Math.floor(w * .13) + 'px serif'
  g.fillText('ale house', w / 2, h * .77, w * .8)
}

const clothes = ['#2b2c33', '#6b6a70', '#c9c4ba', '#7a2f33', '#39455a', '#b79f7d'], reds = ['#b3262b', '#d9d2c4', '#8c1f25', '#3a3c44', '#c8463f', '#6d6f76'], gifts = ['#b3262b', '#2f5d3c', '#d6b45e', '#e6ddcb', '#8c1f25']

export function negozi(ground: Ground, mobile = false): { object: THREE.Group, obstacles: Obstacle[] } {
  const k = new Kit(), group = new THREE.Group(), obstacles: Obstacle[] = []
  const north = wall(find('lesene grigie, Corso (est) (corpo 1)'), 0, ground), south = wall(find('lesene grigie, Corso (est) (corpo 2)'), 0, ground)
  const west = wall(find('Casa gialla (Bulldog)'), 0, ground)
  const glass = mobile ? -.02 : -.33
  /** Picture on a front, from s0 to s1 and from y0 to y1 metres over the street. */
  const picture = (w: Wall, key: string, s0: number, s1: number, y0: number, y1: number, out: number, draw: Draw, back: string | null = '#30343a') => {
    const [x, y, z] = w.at((s0 + s1) / 2, out, (y0 + y1) / 2)
    poster(group, [x, z], w.n, y, s1 - s0, y1 - y0, 'corso-sud ' + key, back, draw, mobile ? 128 : 256)
  }
  const threshold = (w: Wall, s: number) => { const [x, , z] = w.at(s, .3, 0); return Math.max(0, ground(x, z) - w.level + .04) + .02 }
  const window = (w: Wall, key: string, middle: number, width: number, top: number, look: Window, low = threshold(w, middle)) =>
    picture(w, key, middle - width / 2, middle + width / 2, low, top, glass, shop(look))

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

  // Yellow house: the metal front with the Christmas window, the board of the ale house, the white box of the shop at the corner.
  window(west, 'natale', 16.45, 2.9, 3.05, { back: ['#fdf4df', '#d8c08e'], goods: gifts, shelves: 3, frame: '#77756f', leaves: [.36, .7], transom: .2, seed: 71 }, .7)
  box(k, 'metallo', west, 14.85, 18.05, 0, .12, 0, .66)
  box(k, 'metallo', west, 14.85, 18.05, 0, .14, 3.1, 3.9)
  for (const s of [14.85, 17.93]) box(k, 'metallo', west, s, s + .12, 0, .12, .66, 3.1)
  picture(west, 'bulldog', 25.75, 26.65, .55, 2.45, .05, alehouse)
  window(west, 'angolo', 27.6, 2.4, 3.05, { back: ['#eaf6ef', '#b9d0c4'], goods: clothes, shelves: 1, rail: true, frame: '#8d8b84', leaves: [.62], seed: 81 })
  box(k, 'bianco', west, 26.7, 28.9, 0, .2, 3.1, 3.75)

  const object = k.build({
    legno: paint(0xae8d70, 'smooth'), ombra: paint(0x35302f, 'smooth'), bianco: paint(0xe9e8e2, 'smooth'), blu: paint(0x2c4a86, 'smooth'),
    tenda: paint(0x7d7f82, 'smooth'), verde: paint(0x3d5a3a, 'smooth'), rosso: paint(0xa3262c, 'smooth'), metallo: paint(0x85837d, 'smooth'),
  })
  const tables = tavoli(ground, mobile)
  group.add(object, tables.object)
  // From afar only the walls behind them count.
  group.traverse(o => { if (o instanceof THREE.Mesh) o.userData.range = mobile ? 160 : 500 })
  return { object: group, obstacles: [...obstacles, ...tables.obstacles] }
}

/** Beer tables of the pub, placed on the photographs in metres along and across the Corso, and the high table by its door. */
function tavoli(ground: Ground, mobile: boolean) {
  const k = new Kit(), obstacles: Obstacle[] = [], { from, u } = SOUTH
  /** Frame of a piece of furniture: `s` runs along the Corso towards the north, `out` across it towards the east. */
  const spot = (t: number, s: number): Wall => {
    const x = from[0] + u[0] * t + u[1] * s, z = from[1] + u[1] * t - u[0] * s, level = ground(x, z)
    return { length: 0, d: [-u[0], -u[1]], n: [u[1], -u[0]], level, at: (a, out, y): P3 => [x - u[0] * a + u[1] * out, level + y, z - u[1] * a - u[0] * out] }
  }
  const block = (w: Wall, a: number, b: number, top: number) =>
    obstacles.push({ ring: ([[-a, -b], [a, -b], [a, b], [-a, b]] as const).map(([p, q]): Point => { const [x, , z] = w.at(p, q, 0); return [x, z] }), top: w.level + top })
  /** Top on two folding frames; phones get one plate for every frame. */
  const trestle = (w: Wall, middle: number, half: number, top: number) => {
    if (mobile) box(k, 'assi', w, middle - half, middle + half, -.62, .62, top - .045, top)
    else {
      box(k, 'assi', w, middle - half, middle - .0015, -.62, .62, top - .045, top)
      box(k, 'assi chiare', w, middle + .0015, middle + half, -.62, .62, top - .045, top - .002)
    }
    for (const q of [-.46, .46]) {
      if (mobile) { box(k, 'gambe', w, middle - half * .7, middle + half * .7, q - .015, q + .015, top * .45, top - .045); continue }
      for (const e of [-1, 1]) box(k, 'gambe', w, middle + e * half * .75 - .015, middle + e * half * .75 + .015, q - .015, q + .015, 0, top - .045)
      box(k, 'gambe', w, middle - half * .75, middle + half * .75, q - .012, q + .012, top * .5, top * .5 + .035)
    }
  }
  for (const [t, s] of [[7.6, -.1], [8.95, -.05], [7.5, -1.85], [8.8, -1.85], [10.15, -1.85], [11.7, -1.55], [11.75, .45], [13.3, .45], [13.3, -1.1]]) {
    const w = spot(t, s)
    trestle(w, 0, .25, .77)
    for (const e of [-1, 1]) trestle(w, e * .48, .125, .47)
    block(w, .61, .62, .77)
  }
  const bar = spot(4, -4.5)
  box(k, 'nero', bar, -.34, .34, -.38, .38, 1.02, 1.06)
  for (const a of [-.31, .31]) for (const b of [-.35, .35]) box(k, 'nero', bar, a - .02, a + .02, b - .02, b + .02, 0, 1.02)
  block(bar, .34, .38, 1.06)
  for (const [t, s, back] of [[3.85, -3.78, 1], [4.75, -3.85, 1], [3.3, -4.4, 0]]) {
    const w = spot(t, s)
    box(k, 'nero', w, -.2, .2, -.2, .2, .73, .77)
    if (back) box(k, 'nero', w, -.2, .2, .18, .21, .88, 1.04)
    else box(k, 'nero', w, .18, .21, -.2, .2, .88, 1.04)
    for (const a of [-.17, .17]) for (const b of [-.17, .17]) box(k, 'nero', w, a - .015, a + .015, b - .015, b + .015, 0, back && b > 0 || !back && a > 0 ? .9 : .73)
    block(w, .2, .2, .77)
  }
  // Menu board on an easel.
  const menu = spot(5.8, -.5)
  box(k, 'assi', menu, -.45, .45, -.03, .03, .08, 1.3)
  for (const q of [-.035, .035]) box(k, 'nero', menu, -.38, .38, Math.min(0, q), Math.max(0, q), .22, 1.2)
  block(menu, .45, .1, 1.3)
  const object = k.build({ assi: paint(0x5b4338, 'smooth'), 'assi chiare': paint(0x634a3e, 'smooth'), gambe: paint(0x2a5a44, 'smooth'), nero: paint(0x4b4846, 'smooth') })
  object.name = 'Tavoli del Corso'
  return { object, obstacles }
}
