import { Group, IcosahedronGeometry, Matrix4 } from 'three'
import { shapeOf } from '../buildings.ts'
import { oval, pavement, type Slab } from '../corso/paving.ts'
import { random, type Obstacle } from '../geo.ts'
import { accendi } from '../lampade.ts'
import type { Place } from '../places.ts'
import { lift } from '../roofs.ts'
import { backlit } from '../superfici.ts'
import { FacadeKit, facciata } from './facciata.ts'
import { paint, type P2, type P3 } from './kit.ts'
import { volume, type Tratto } from './mancini/rilievo.ts'
import { chiazze, crepa } from './mancini/terra.ts'
import { poster } from './ovest/insegne.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'

const officine = 'a7a43e1eb5c84b5f-1', rimessa = '780f36f8e3614382-0', vetrata = 'f0028e0c67944e99-0', fondo = '5f0433231ecd418c-0:3'
const replace = [officine, rimessa, vetrata, fondo]
type Site = Tratto & { signs: Group }

function fronte(site: Site, id: string, da: number, a: number) {
  const { k, ground, part } = site, b = part(id), left = b.ring[da], right = b.ring[a]
  const y = ground((left[0] + right[0]) / 2, (left[1] + right[1]) / 2)
  const f = facciata(k, left, right, y), detail = facciata(k.details, left, right, y)
  const { eave, planes } = shapeOf(b, ground), height = (p: P2) => eave + lift(planes, p) - y
  const w = f.width / 2, h0 = height(left), h1 = height(right)
  f.panel('umido', 0, -.62, f.width, 1.05, .012)
  f.relief('bordo', [[-w, h0 - .18], [w, h1 - .18], [w, h1], [-w, h0]], .17, -.01)
  const luce = (x: number, h: number, radius = 14, tint: 'white' | 'amber' = 'white') => {
    const [u, v] = f.at(x, .48)
    detail.block('ferro', x, h, .41, .12, .48)
    detail.block('acceso', x, h - .09, .35, .1, .49, .24)
    accendi('hung', [u, y + h, v], { radius, strength: 1.27, tint })
  }
  const pluviale = (x: number, h: number) => {
    detail.panel('colatura', x, -.25, .31, h + .25, .019)
    detail.block('ferro', x, -.25, .106, h + .25, .18, .07)
    for (let i = .7; i < h; i += 2.3) detail.block('zinco', x, i, .15, .043, .2, .06)
  }
  const griglia = (x: number, sill: number, width: number, h: number, cols: number, rows: number, frame = 'acciaio', glass = 'vetro') => {
    f.panel('ombra', x, sill - .07, width + .13, h + .14, .025)
    f.panel(glass, x, sill, width, h, .042)
    for (let i = 0; i <= cols; i++) detail.panel(frame, x + width * (i / cols - .5), sill, i && i < cols ? .045 : .066, h, .062)
    for (let j = 0; j <= rows; j++) detail.panel(frame, x, sill + h * j / rows - .021, width, .043, .074)
    detail.block('bordo', x, sill - .1, width + .22, .095, .145)
  }
  return { ...f, site, detail, luce, pluviale, griglia, y, w, edificio: b.edificio }
}
type Fronte = ReturnType<typeof fronte>

// The drawings occupy the same wall panels, without lettering or pixels from the photographs.
function graffiti(f: Fronte, x: number, y: number, width: number, h: number, style: number | 'bandiera') {
  const symbol = typeof style === 'string'
  const variant = symbol ? 0 : Math.abs(Math.round(f.at(x)[1] + y)) % 3
  poster(f.site.signs, f.at(x, .092), f.out, f.y + y + h / 2, width, h, 'officine-' + style + '-' + variant, null, (g, w, h) => {
    const rand = random(577 + (symbol ? 0 : style) + 531 * variant)
    g.lineCap = 'round'
    g.lineJoin = 'round'
    const ink = '#373335', paper = '#c9c4b7'
    const stroke = (color: string, lw: number) => {
      g.strokeStyle = color
      g.lineWidth = lw
      g.stroke()
    }
    const oval = (color: string, x: number, y: number, rx: number, ry: number, a = 0) => {
      g.fillStyle = color
      g.beginPath()
      g.ellipse(x, y, rx, ry, a, 0, 2 * Math.PI)
      g.fill()
    }
    g.scale(w / 300, h / 100)
    if (style === 'bandiera') {
      oval(paper, 150, 51, 142, 43)
      stroke(ink, 5)
      for (const s of [1, -1]) for (let i = 0; i < 7; i++) {
        const t = i * .29
        oval('#292f2b', 150 + 133 * s * Math.cos(t), 48 + 45 * Math.sin(t), 21, 3.8, s * (t - .68))
      }
      for (const [i, color] of [ink, '#7b3838'].entries()) {
        const y = 55 - 17 * i
        g.beginPath()
        g.moveTo(61, y)
        g.bezierCurveTo(153, y + 13, 184, y - 14, 242, y - 3)
        stroke(color, 18)
      }
    } else {
      const [edge, fill] = [['#897570', '#524f4d'], ['#803d39', '#a89a93'], ['#56959f', '#b7a085'], ['#629376', '#626969'], ['#e1ac35', '#995670']][style]
      const marks = [
        [[12,64], [19,26], [3,20], [34,15], [25,31], [40,51], [29,57], [36,72]],
        [[-2,1], [41,20], [22,30], [31,57], [3,70], [20,48]],
        [[0,60], [16,8], [28,42], [40,2], [33,69]],
        [[4,19], [27,69], [5,53], [31,15], [43,15]],
        [[18,77], [4,36], [36,56], [29,23], [4,6], [48,-4]],
        [[44,11], [14,3], [4,22], [28,27], [10,61], [47,44]],
        [[0,63], [20,28], [0,5], [35,7], [33,20], [18,31], [43,69]],
      ]
      const n = [7, 5, 6, 8, 6][style]
      for (let i = 0; i < 60; i++)
        oval(i % 3 ? edge : fill, 16 + 268 * rand(), 29 + 46 * rand(), 2 + 17 * rand(), 2 + rand() * 22, 1 - rand() * 2)
      for (let i = 0; i < n; i++) {
        const px = 14 + i * 266 / n, py = 13 + 19 * rand()
        const mark = marks[(i * (3 + variant) + style * 2 + variant) % marks.length]
        g.beginPath()
        const slope = .2 - .53 * rand()
        for (const [u, v] of mark) g.lineTo(px + 6.3 * u / n + v * slope, py + v * .79)
        if (style) stroke(edge, 29)
        stroke(ink, 13 + 11 * rand())
        stroke(fill, 8 + 5 * rand())
        stroke(paper, .7 + 1.6 * rand())
      }
      g.fillStyle = ink
      for (let i = 0; i < 19; i++) g.fillRect(22 + rand() * 254, 68 + 7 * rand(), .6 + rand(), 19 * rand())
    }
    for (let i = 0; i < 460; i++) g.clearRect(300 * rand(), 100 * rand(), .3 + 3 * rand(), .4 + 1.5 * rand())
  }, 192)
}

// Black line drawing on a pale grey wash, at the south end of the park side (C3D-71F8A555, photo 3).
function volto(f: Fronte, x: number, y: number, width: number, h: number) {
  poster(f.site.signs, f.at(x, .094), f.out, f.y + y + h / 2, width, h, 'officine-volto', null, (g, w, h) => {
    const rand = random(1205), X = (u: number) => u * w, Y = (v: number) => v * h
    g.lineCap = g.lineJoin = 'round'
    g.fillStyle = 'rgba(176,182,194,.94)'
    g.beginPath()
    for (let i = 0; i <= 24; i++) g.lineTo(X(i / 24), Y(.012 * rand()))
    for (let i = 0; i <= 12; i++) g.lineTo(X(.995 - .01 * rand()), Y(i / 12 * .98))
    for (let i = 24; i >= 0; i--) g.lineTo(X(i / 24), Y(.99 - .012 * rand()))
    for (let i = 12; i >= 0; i--) g.lineTo(X(.005 + .01 * rand()), Y(i / 12 * .98))
    g.fill()
    const ink = (lw: number, color = '#25252a') => { g.strokeStyle = color; g.lineWidth = lw * w; g.stroke() }
    const curve = (...p: number[]) => {
      g.moveTo(X(p[0]), Y(p[1]))
      g.bezierCurveTo(X(p[2]), Y(p[3]), X(p[4]), Y(p[5]), X(p[6]), Y(p[7]))
    }
    const disc = (u: number, v: number, r: number, color: string) => {
      g.beginPath()
      g.ellipse(X(u), Y(v), X(r), X(r), 0, 0, 2 * Math.PI)
      g.fillStyle = color
      g.fill()
    }
    // Almond eye under a heavy double lid, a long brow, the bridge and wing of the nose, the cheek and the mouth.
    g.beginPath()
    curve(.12, .4, .22, .2, .42, .2, .56, .36)
    curve(.56, .36, .44, .52, .24, .52, .12, .4)
    g.fillStyle = '#e4e6ea'
    g.fill()
    ink(.012)
    disc(.34, .36, .062, '#44444c')
    disc(.34, .36, .026, '#121216')
    g.beginPath(); curve(.08, .33, .2, .1, .44, .1, .6, .3); ink(.013)
    g.beginPath(); curve(.05, .22, .2, .03, .5, .04, .66, .2); ink(.02)
    g.beginPath(); curve(.62, .3, .58, .45, .5, .58, .56, .7); curve(.56, .7, .6, .8, .74, .78, .72, .66); ink(.012)
    disc(.66, .72, .022, '#1c1c20')
    g.beginPath(); curve(.22, .6, .3, .78, .45, .92, .6, .96); ink(.009)
    g.beginPath(); curve(.4, .88, .6, .95, .8, .92, .96, .8); ink(.014)
    for (const [cx, cy] of [[.3, .56], [.36, .62], [.2, .46], [.62, .5], [.5, .8], [.42, .72], [.72, .6]]) {
      for (let i = 0; i < 16; i++) {
        const u = cx + .16 * (rand() - .5), v = cy + .1 * (rand() - .5)
        g.beginPath()
        g.moveTo(X(u), Y(v))
        g.lineTo(X(u + .03 + .04 * rand()), Y(v + .05 + .04 * rand()))
        ink(.0022 + .002 * rand(), 'rgba(37,37,42,.7)')
      }
    }
    for (let i = 0; i < 90; i++) g.clearRect(X(rand()), Y(rand()), X(.003 + .01 * rand()), Y(.004 + .01 * rand()))
  }, 384)
}

// A yellow shield with the lettering painted across it (C3D-71F8A555, photos 3 and 4).
function scudo(f: Fronte, x: number, y: number, width: number, h: number) {
  poster(f.site.signs, f.at(x, .097), f.out, f.y + y + h / 2, width, h, 'officine-scudo', null, (g, w, h) => {
    const X = (u: number) => u * w, Y = (v: number) => v * h
    g.beginPath()
    g.moveTo(X(.02), Y(.08))
    g.lineTo(X(.98), Y(.04))
    g.lineTo(X(.99), Y(.52))
    g.bezierCurveTo(X(.93), Y(.88), X(.62), Y(1), X(.5), Y(1))
    g.bezierCurveTo(X(.3), Y(1), X(.04), Y(.86), X(.01), Y(.52))
    g.closePath()
    g.fillStyle = '#c7b56c'
    g.fill()
    g.lineWidth = .012 * w
    g.strokeStyle = '#8f8147'
    g.stroke()
    g.fillStyle = '#3d382a'
    g.font = `bold ${Math.round(.26 * h)}px sans-serif`
    g.fillText('U', X(.2), Y(.36))
    g.save()
    g.rotate(-.12)
    g.font = `bold ${Math.round(.25 * h)}px sans-serif`
    g.fillText('SQUALU', X(.1), Y(.78), X(.78))
    g.restore()
    for (let i = 0; i < 40; i++) g.clearRect(X((i * .2469) % 1), Y((i * .3713) % 1), X(.02), Y(.012))
  }, 192)
}

function muretto(f: Fronte) {
  const { k, ground, obstacles } = f.site, rand = random(714)
  for (let i = 0; i < 10; i++) {
    const x = -20.6 + i * 4.65, y = ground(...f.at(x, 6.03)) - f.y + .4
    const ring = f.footprint(x, 4.65, 6.19, 5.86)
    k.prism('umido', ring, f.y + y - 1.1, f.y + y)
    f.block('bordo', x, y, 4.64, .094, 6.22, 5.83)
    obstacles.push({ ring, top: f.y + y + .094 })
    for (const d of [5.65, 6.51, 7.12]) {
      const p = f.at(x + rand() - .5, d), height = (i < 5 ? 2.4 : i < 8 ? 1.5 : 2.3) * (d === 7.12 ? .62 : 1.04)
      poster(f.site.signs, p, f.out, ground(...p) + height * .32, 5.26, height, 'rovi-' + i % 2, null, (g, w, h) => {
        const rng = random(415 + i)
        for (let j = 0; j < 550; j++) {
          const x = w * rng(), y = h * (.81 - (.56 + .18 * Math.sin(x / 13)) * rng())
          g.strokeStyle = ['#666c45', '#434b34', '#69644c', '#5a4839'][j % 4]
          g.lineWidth = .5 + 2.5 * rng()
          g.beginPath()
          g.moveTo(x, h)
          g.quadraticCurveTo(x + 14 * rng(), h * .53, x + 24 * rng() - 12, y)
          g.stroke()
        }
      }, 256)
    }
    if (i === 2 || i === 3) {
      const base = ground(...f.at(x, 6.33)) - f.y
      for (let j = -2; j < 3; j++) {
        const h = base + 3 + 3 * rand(), lean = j * .63 + rand() - .5
        f.detail.relief('secco', [[x - .04, base], [x + .04, base], [x + lean, h]], 6.36, 6.31)
        f.detail.relief('secco', [[x + lean * .43, .43 * h + .57 * base], [x + lean * .43 + .045, .43 * h + .57 * base], [x + lean + .71, h - .64]], 6.39)
      }
    }
  }
}

function parco(site: Site) {
  const f = fronte(site, officine + ':18', 0, 1), step = f.width / 12
  muretto(f)
  for (let i = 0; i < 12; i++) {
    const x = step * (i - 5.5), high = 5.28 - i * .1
    if (i === 8) {
      f.panel('ombra', x, .79, 2.35, high - .79, .024)
      f.panel('chiuso', x, .84, 2.27, high - 1.16, .052)
      for (let j = 1; j < 15; j++) f.detail.panel('bordo', x, .84 + j * .21, 2.26, .021, .068)
    } else if (i !== 7) {
      f.panel('mattone', x, .8, 2.07, 1.25, .026)
      f.griglia(x, 2.04, 2.07, high - 2.04, i > 2 && i < 11 ? 6 : 2, i > 2 && i < 11 ? 7 : 3, 'acciaio', i % 3 ? 'vetro' : 'scuro')
      for (let j = 1; j < 8; j++) f.detail.panel('malta', x, .78 + j * .15, 2.05, .017, .047)
    }
    if (i === 2 || i === 5 || i === 11) f.pluviale(x - step / 2, high + .35)
  }
  volto(f, 5.9, .3, 5.4, 3.9)
  scudo(f, 11.77, 1.55, 1.95, 1.75)
  graffiti(f, 20.86, .51, 4.52, 1.33, 3)
  const end = fronte(site, officine + ':17', 1, 2)
  // C3D-71F8A555, photos 4 to 6: crumbling grey render, a strip window over an iron lintel, a bricked-up gate and a black tag.
  end.panel('grigio', 0, -.1, end.width, 6.3, .03)
  poster(site.signs, end.at(0, .036), end.out, end.y + 3.2, end.width, 6.3, 'officine-testata', null, (g, w, h) => {
    const rand = random(3021)
    for (let i = 0; i < 26; i++) {
      const x = w * rand(), y = h * (.18 + .8 * rand()), r = 8 + 26 * rand()
      g.fillStyle = i % 5 || y < h * .6 ? '#77736e' : '#7e5947'
      g.beginPath()
      for (let j = 0; j < 9; j++) g.lineTo(x + r * (1 + .5 * rand()) * Math.cos(j * .7), y + r * .7 * (1 + .5 * rand()) * Math.sin(j * .7))
      g.fill()
    }
    const soot = g.createLinearGradient(0, h * .8, 0, h)
    soot.addColorStop(0, 'rgba(38,36,34,0)')
    soot.addColorStop(1, 'rgba(38,36,34,.85)')
    g.fillStyle = soot
    g.fillRect(0, h * .8, w, h * .2)
  }, 384)
  end.griglia(-1.2, 3.3, 3.4, .95, 2, 1, 'ferro', 'scuro')
  end.block('ruggine', -.8, 3.03, 7, .14, .3)
  end.panel('pannello', 4.5, .05, 2.9, 3.75, .04)
  end.block('bordo', 4.5, 3.8, 3.1, .12, .1)
  for (const x of [3.02, 5.98]) end.block('bordo', x, .05, .14, 3.85, .1)
  end.pluviale(-5.84, 5.27)
  graffiti(end, -.9, .62, 3.4, 2.3, 0)
  for (const [n, side] of [[17, 0], [16, 0], [15, 0], [5, 3], [6, 3], [14, 0], [13, 1]]) {
    const front = fronte(site, officine + ':' + n, side, side + 1)
    const bays = Math.max(1, Math.round(front.width / 4))
    for (let i = 0; i < bays; i++) {
      const x = front.width * ((i + .5) / bays - .5)
      front.block('bordo', x - (front.width / bays - .28) / 2, -.36, .28, 5.29, .18)
      front.panel('chiuso', x, -.11, front.width / bays - .7, 3.55, .033)
      front.griglia(x, 3.53, front.width / bays - .7, 1.15, 5, 2)
    }
  }
  const x = -260.25, z = -1291, y = site.ground(x, z)
  const palo = facciata(site.k, [x - 1, z], [x + 1, z], y)
  palo.block('acciaio', 0, -.2, .19, 6.56, .09, -.09)
  palo.block('acciaio', .32, 6.31, .76, .13, .11, -.11)
  palo.block('acceso', .5, 6.21, .4, .1, .11, -.11)
  accendi('street', [x + .5, y + 6.21, z], { radius: 31, strength: 1.65, tint: 'white' })
  site.obstacles.push({ ring: palo.footprint(0, .19, .09, -.09), top: y + 6.44 })
}

type Scala = Pick<Fronte, 'block' | 'detail' | 'footprint' | 'site' | 'y' | 'edificio'>

function pianerottolo(f: Scala, x: number, y: number, w: number, a: number, b: number, spessore: number) {
  f.block('acciaio', x, y - spessore, w, spessore, b, a)
  f.site.obstacles.push({ ring: f.footprint(x, w, b, a), top: f.y + y, tread: true, edificio: f.edificio })
}

function rampa(f: Scala, left: number, right: number, y0: number, dy: number, a: number, depth: number, count: number) {
  const step = (right - left) / count
  for (let i = 0; i < count; i++) pianerottolo(f, left + step * (i + .5), y0 + dy * (dy < 0 ? i : i + 1) / count, step, a, a + depth, .068)
  for (const d of [a + .03, a + depth - .03]) {
    for (const [y, h] of [[-.08, .19], [.35, .039], [.67, .039], [1, .05]]) {
      const lo = y0 + y, hi = lo + dy
      f.detail.relief('acciaio', [[left, lo], [right, hi], [right, hi + h], [left, lo + h]], d, d - .046)
    }
    const montanti = Math.ceil((right - left) / 1.55)
    for (let j = 0; j <= montanti; j++) f.detail.block('acciaio', left + j * step * count / montanti, y0 + dy * j / montanti, .05, 1.05, d, d - .05)
  }
}

function scala(f: Fronte) {
  const left = -7.24, right = -4.18, depth = 1.32
  pianerottolo(f, right + .7, 1.8, 1.4, 0, depth * 2, .2)
  pianerottolo(f, left - .77, 3.6, 1.54, 0, depth, .19)
  for (const [x, d, h] of [[right + 1.31, .12, 1.8], [right + 1.31, 2.54, 1.8], [right + .09, 2.54, 1.8], [left - 1.47, 1.23, 3.6], [left - .09, 1.23, 3.6]])
    f.block('ferro', x, -.25, .11, h + .17, d + .055, d - .055)
  rampa(f, left, right, 0, 1.8, depth, depth, 10)
  rampa(f, left, right, 3.6, -1.8, 0, depth, 10)
  const end = facciata(f.site.k.details, f.at(right + 1.4, 2 * depth), f.at(right + 1.4, 0), f.y)
  for (const h of [.35, .67, 1]) {
    end.block('acciaio', 0, 1.8 + h, end.width, .045, .05)
    for (const [x, y, w, d] of [[right + .7, 1.8, 1.4, depth * 2], [left - .77, 3.6, 1.54, depth]])
      f.detail.block('acciaio', x, y + h, w, .05, d, d - .05)
  }
  for (const x of [-depth + .04, 0, depth - .04]) end.block('acciaio', x, 1.8, .05, 1.04, .05)
  f.detail.block('acciaio', left - 1.5, 3.6, .05, 1.04, depth, depth - .05)
}

function scalaCurva(f: Fronte) {
  const { site, y, edificio } = f
  const a = site.part(rimessa + ':2').ring[3], b = f.at(-1.06)
  const fianco = facciata(site.k, a, b, y), detail = facciata(site.k.details, a, b, y)
  pianerottolo(f, 0, 3.38, 2.12, 0, 1.36, .17)
  rampa({ ...fianco, detail, site, y, edificio }, -fianco.width / 2, fianco.width / 2, 0, 3.38, .06, 1.26, 18)
  for (const x of [-1, 1]) f.block('ferro', x, -.16, .08, 4.55, 1.35, 1.27)
  for (const h of [3.77, 4.06, 4.39]) {
    f.detail.block('acciaio', 0, h, 2.1, .046, 1.36, 1.31)
    f.detail.block('acciaio', 1, h, .046, .046, 1.34)
  }
}

function agave(site: Site, u: number, v: number, size: number, body = 'mattone') {
  const { ground, k, obstacles } = site, y = ground(u, v)
  const ring: P2[] = Array.from({ length: 10 }, (_, j) => [u + .38 * size * Math.cos(j * .2 * Math.PI), v + .38 * size * Math.sin(j * .2 * Math.PI)])
  k.prism(body, ring, y - .12, y + .42 * size, 'ombra')
  k.band('ruggine', ring, y + .32 * size, y + .43 * size, .04)
  obstacles.push({ ring, top: y + .43 * size })
  for (let j = 0; j < 19; j++) {
    const a = 2.4 * j, r = size * (.19 + .025 * j), l = size * (1.55 - .047 * j)
    const point = (s: number, t: number): P3 => [u + s * r * Math.cos(a) + t * Math.sin(a), y + size * .4 + l * (2 * s - s * s), v + s * r * Math.sin(a) - t * Math.cos(a)]
    const blade = [point(0, 0), point(.28, size * .093), point(1, 0), point(.28, -size * .093)]
    for (const direction of [1, -1]) k.details.face(j % 3 ? 'foglie' : 'verde', [0, direction, 0], ...blade)
  }
}

function fioriera(f: Fronte, x: number, d: number, size: number) {
  const [u, v] = f.at(x, d)
  agave(f.site, u, v, size)
}

// Prickly pears in a concrete bed: flat pads on edge, in tiers.
function ficodindia(site: Site, u: number, v: number, seed: number) {
  const { ground, k, obstacles } = site, y = ground(u, v), rand = random(seed)
  const ring: P2[] = [[u - .55, v - .55], [u + .55, v - .55], [u + .55, v + .55], [u - .55, v + .55]]
  k.prism('cemento', ring, y - .1, y + .4)
  obstacles.push({ ring, top: y + .4 })
  for (let i = 0; i < 11; i++) {
    const a = 6.28 * rand(), r = .42 * rand(), h = .35 + 1 * rand(), tilt = .5 * (rand() - .5)
    const pad = new Matrix4().makeRotationY(-a).multiply(new Matrix4().makeRotationZ(tilt)).multiply(new Matrix4().makeScale(.17, .25 + .08 * rand(), .045))
    pad.setPosition(u + r * Math.cos(a), y + h, v + r * Math.sin(a))
    k.details.add('foglie', new IcosahedronGeometry(1, 1), pad)
  }
}

// C3D-3EE0F3FE: terracotta pots and prickly pears along the edge of the yard (photos 9 and 11), and the shade net in front of the low shed (photo 7).
function arredo(site: Site) {
  for (const [u, v, size] of [[-224.3, -1378.5, .55], [-223.3, -1380.3, .48], [-222.5, -1377.8, .4]]) agave(site, u, v, size, 'cotto')
  const { k, ground, obstacles } = site, rail: [P2, P2] = [[-225.3, -1356.2], [-222.1, -1360]]
  const length = Math.hypot(rail[1][0] - rail[0][0], rail[1][1] - rail[0][1]), n = Math.round(length / 1.6)
  const at = (t: number): P2 => [rail[0][0] + (rail[1][0] - rail[0][0]) * t, rail[0][1] + (rail[1][1] - rail[0][1]) * t]
  for (let i = 0; i <= n; i++) {
    const [x, z] = at(i / n), y = ground(x, z)
    k.prism('ferro', [[x - .035, z - .035], [x + .035, z - .035], [x + .035, z + .035], [x - .035, z + .035]], y - .05, y + 1.1)
    if (i < n) {
      const [x2, z2] = at((i + 1) / n), y2 = ground(x2, z2)
      for (const h of [.35, .7, 1.05]) k.face('ferro', [0, 1, 0], [x, y + h, z], [x2, y2 + h, z2], [x2, y2 + h + .045, z2], [x, y + h + .045, z])
    }
  }
  obstacles.push({ ring: [[-225.3, -1356.2], [-222.1, -1360], [-222, -1359.9], [-225.2, -1356.1]], top: ground(-223.7, -1358) + 1.1 })
  ficodindia(site, -224.8, -1359.6, 7)
  ficodindia(site, -222.9, -1360.8, 8)
  const f = fronte(site, officine + ':9', 2, 3), posts = Math.round(f.width / 3)
  for (let i = 0; i <= posts; i++) f.block('acciaio', f.width * (i / posts - .5), -.1, .07, 2.6, 2.63, 2.56)
  poster(site.signs, f.at(0, 2.6), f.out, f.y + 1.3, f.width, 2.4, 'officine-rete', null, (g, w, h) => {
    const rand = random(96)
    g.fillStyle = '#3f6e59'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 900; i++) {
      g.fillStyle = i % 2 ? 'rgba(20,50,35,.16)' : 'rgba(150,190,165,.1)'
      g.fillRect(w * rand(), h * rand(), 3 + 22 * rand(), 1 + 2 * rand())
    }
    g.fillStyle = '#4c7f67'
    g.fillRect(0, 0, w, 5)
  }, 512)
}

function cortile(site: Site) {
  const f = fronte(site, officine + ':7', 0, 1)
  poster(site.signs, f.at(0, .021), f.out, f.y + 3.36, f.width, 6.72, 'officine-scrostature', null, (g, w, h) => {
    const rand = random(1879)
    for (let i = 0; i < 80; i++) {
      const x = w * rand(), y = i < 28 ? 0 : i < 56 ? h : 64 + rand() * 48
      g.fillStyle = ['#92877c', '#a89f95', '#c4b8ac', '#86766a'][i % 4]
      for (let j = 0; j < 42; j++) {
        const r = (rand() - .5) * 5, s = (rand() - .5) * 7
        g.beginPath()
        g.ellipse(x + 6 * r, y + 7 * s, 3.65 - Math.abs(s), 3.5 - Math.abs(r), r + s, 0, 2 * Math.PI)
        g.fill()
      }
    }
    for (let i = 0; i < 780; i++) g.clearRect(w * rand(), h * rand(), 4, 3)
  }, 512)
  f.panel('ombra', -8, 3.57, 1.48, 2.52, .023)
  f.panel('interno', -8, 3.61, 1.25, 2.38, .049)
  f.detail.panel('ferro', -7.61, 3.62, .046, 2.38, .065)
  f.detail.panel('ferro', -8, 5.67, 1.24, .046, .069)
  scala(f)
  for (const [i, x] of [-4.6, .03, 4.04, 8].entries()) {
    f.griglia(x, 4.78, 2.24, 1.36, 2, 1, 'chiaro', 'scuro')
    if (!i) f.panel('interno', x + .56, 4.79, 1.11, 1.33, .05)
    f.griglia(x, .91, 2.12, 1.51, 4, 2, 'ferro', 'scuro')
    graffiti(f, x, 2.31 + .21 * (i % 2), 4.15, 2.25 - .4 * (i % 2), [1, 1, 3, 2][i])
    graffiti(f, x, .04, 3.86, .87, [0, 3, 1, 4][i])
  }
  graffiti(f, 1.53, 1.03, .76, 1.14, 4)
  graffiti(f, -4.46, 6.19, 3.86, .51, 0)
  graffiti(f, 5.94, .94, 1.52, 1.48, 1)
  for (const x of [-6.46, 2.12, 9.56]) f.pluviale(x, 6.84)
  f.luce(2.12, 6.35, 16)
  const ingresso = fronte(site, officine + ':6', 7, 0)
  ingresso.griglia(-1.14, .11, 1.93, 4.56, 2, 3, 'ferro', 'scuro')
  ingresso.panel('interno', -1.14, 1.77, 1.77, .87, .08)
  ingresso.luce(-1.14, 5.1, 11)
  graffiti(ingresso, 1.08, 1.62, 2.17, 3.02, 'bandiera')
  graffiti(ingresso, .11, .13, 4.17, 1.53, 1)
  for (const [n, i, j] of [[5, 7, 0], [4, 5, 0], [3, 0, 1], [2, 1, 2], [9, 2, 3]]) {
    const g = fronte(site, officine + ':' + n, i, j), count = Math.round(g.width / 4.1)
    for (let l = 0; l < count; l++) {
      const x = g.width * ((l + .5) / count - .5)
      if (l % 4 === 1) g.panel('ferro', x, -.12, 2.5, 3.34, .043)
      else g.griglia(x, 1.16, 2.12, 1.6, 4, 3)
      if (n !== 9) g.griglia(x, 3.98, 1.93, 1.12, 2, 1)
    }
    if (n === 5 || n === 3) g.luce(0, 4.04)
  }
}

function capannone(site: Site) {
  // C3D-3EE0F3FE, photos 2 and 3: opaque glass in squares of about 1.2 m, frames painted in blocks of two or three squares
  // over a corrugated sill of the same family of colours.
  type Block = { frame: string, width: number, cols: number, sill: string }
  const pannelli = (f: Fronte, blocks: Block[]) => {
    let left = -f.w + .34
    for (const [i, { frame, width, cols, sill }] of blocks.entries()) {
      const x = left + width / 2
      f.panel(sill, x, -.24, width, 1.48, .033)
      f.griglia(x, 1.25, width - .095, 3.03, cols, 3, frame, i % 4 === 3 ? 'blu' : 'opaco')
      f.block(frame, left, -.22, .09, 4.65, .113)
      for (let j = 1; j < width * 3.6; j++) f.detail.panel('bordo', left + j / 3.6, -.12, .016, 1.29, .051)
      left += width
    }
    f.block('chiaro', 0, 4.38, f.width, .25, .48)
    f.block('ferro', 0, 4.57, f.width, .11, .59)
    f.luce(-f.w + 3.32, 4.43, 21)
  }
  const v = fronte(site, vetrata + ':1', 6, 0)
  pannelli(v, [
    { frame: 'celeste', width: 7, cols: 6, sill: 'argento' }, { frame: 'giallo', width: 2.4, cols: 2, sill: 'giallo' },
    { frame: 'rosso', width: 1.6, cols: 2, sill: 'arancio' }, { frame: 'chiaro', width: 2.6, cols: 2, sill: 'azzurro' },
    { frame: 'verde', width: 2.64, cols: 3, sill: 'verde' },
  ])
  for (const [i, color] of ['azzurro', 'rosa', 'azzurro'].entries()) v.panel(color, 2.55 + 1.1 * i, .02, 1.02, 1.55, .26)
  v.luce(8.13, 4.44, 13)
  for (let i = 0; i < 2; i++) {
    const h = (j: number) => 4.42 - (i ? .66 : 1.55) * Math.sin(Math.PI * j / 12)
    for (let j = 0; j < 12; j++) {
      const s = -5.15 + j * 1.1
      v.detail.relief('ferro', [[s, h(j)], [s + 1.1, h(j + 1)], [s + 1.1, h(j + 1) + .032], [s, h(j) + .032]], .46 + .12 * i)
    }
  }
  fioriera(v, -3.72, 4.36, 1.32)
  fioriera(v, -2.57, 4.42, 1.62)
  for (const x of [2.4, 4.26]) v.block('ferro', x, -.22, .08, 1.19, 1.65, 1.58)
  for (const [i, color] of ['rosso', 'giallo', 'verde', 'blu'].entries()) v.block(color, 3.33, .47 + .13 * i, 2.1, .11, 1.69, 1.64)
  v.block('blu', 3.33, .36, 2.1, .11, 2.11, 1.58)
  site.obstacles.push({ ring: v.footprint(3.33, 2.1, 2.11, 1.58), top: v.y + .97 })
  v.block('chiaro', 6.84, -.13, 3.15, .84, 2.21, 2.05)
  for (const y of [.76, 1.73, 2.59]) v.detail.block('verde', 6.84, y, 3.15, .046, 2.15, 2.1)
  for (let i = 0; i < 18; i++) v.detail.block('verde', 5.31 + .18 * i, .7, .042, 2, 2.15, 2.1)
  site.obstacles.push({ ring: v.footprint(6.84, 3.15, 2.21, 2.05), top: v.y + 2.7 })
  const lato = fronte(site, vetrata + ':3', 2, 3), terzo = (lato.width - .68) / 3
  pannelli(lato, [{ frame: 'blu', width: terzo, cols: 2, sill: 'blu' }, { frame: 'verde', width: terzo, cols: 2, sill: 'verde' }, { frame: 'rosso', width: terzo, cols: 2, sill: 'rosso' }])
  const f = fronte(site, vetrata + ':1', 5, 6), l = -f.w
  // C3D-3EE0F3FE, photos 1 and 2: a stub clad in pale green tiles with a painted picture, two wide windows under a wooden board,
  // then the doors. Positions along the wall are read with the camera pose, to about a metre.
  poster(site.signs, f.at(l + 2.35, .03), f.out, f.y + 2.3, 4.7, 4.6, 'officine-piastrelle', null, (g, w, h) => {
    const rand = random(88)
    g.fillStyle = '#a7b6a1'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 320; i++) {
      g.fillStyle = rand() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(40,60,40,.07)'
      g.fillRect(w * rand(), h * rand(), w * .08 * rand(), h * .05 * rand())
    }
    g.strokeStyle = 'rgba(70,88,70,.55)'
    g.lineWidth = 1
    const tile = w / 32
    for (let x = 0; x < w; x += tile) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
    for (let y = 0; y < h; y += tile) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
    const foot = g.createLinearGradient(0, h * .8, 0, h)
    foot.addColorStop(0, 'rgba(50,45,38,0)')
    foot.addColorStop(1, 'rgba(50,45,38,.5)')
    g.fillStyle = foot
    g.fillRect(0, h * .8, w, h * .2)
  }, 384)
  poster(site.signs, f.at(l + 2.4, .045), f.out, f.y + 1.95, 1.9, 2, 'officine-quadro', '#4a4a32', (g, w, h) => {
    const rand = random(61)
    g.fillStyle = '#b8a23e'
    g.fillRect(w * .04, h * .04, w * .92, h * .92)
    for (let i = 0; i < 26; i++) {
      g.fillStyle = ['#6f8a3c', '#d5c25a', '#8c9a45', '#4f6b34'][i % 4]
      g.beginPath()
      g.ellipse(w * (.1 + .8 * rand()), h * (.1 + .8 * rand()), w * (.04 + .12 * rand()), h * (.04 + .1 * rand()), 6 * rand(), 0, 2 * Math.PI)
      g.fill()
    }
  }, 128)
  for (const x of [l + 8.4, l + 13.85]) {
    f.griglia(x, 1.1, 4.3, 2, 4, 1, 'chiaro', 'scuro')
    f.block('bordo', x, .98, 4.7, .1, .3)
    for (const dx of [-1.3, .1, 1.5]) f.block('cotto', x + dx, 1.08, .3, .26, .2, .1)
  }
  f.block('legno', l + 11.6, 3.3, 4.7, .9, .08)
  f.detail.panel('azzurro', l + 16.75, -.25, .28, 5.1, .02)
  f.panel('ferro', 6.05, -.13, 2.27, 3.36, .038)
  f.panel('portaverde', l + 22.6, -.1, 1.6, 2.5, .04)
  f.panel('portamarrone', l + 24.8, -.1, 1.5, 2.4, .04)
  f.griglia(l + 23.7, 2.75, 3.9, 1.05, 3, 1, 'rosso')
  f.block('chiaro', 0, 4.38, f.width, .25, .48)
  f.block('ferro', 0, 4.57, f.width, .11, .59)
  f.pluviale(4.4, 4.41)
  f.luce(8.35, 4.4)
}

function traliccio(site: Site) {
  const f = fronte(site, rimessa + ':2', 6, 7)
  f.griglia(0, 1.23, 1.7, 1.35, 3, 1)
  for (const n of [4, 5]) {
    const lato = fronte(site, rimessa + ':' + n, 0, 1)
    for (const x of [-1.96, 1.96]) lato.griglia(x, 1.2, 1.82, 1.39, 3, 1)
    if (n === 4) graffiti(lato, -.34, 2.8, 6.61, 1.6, 0)
  }
  for (const d of [.14, 6.65]) {
    for (const h of [3.7, 4.4]) f.block('ruggine', 2.68, h, 8.53, .063, d, d - .07)
    for (let i = 0; i < 12; i++) {
      const x = -1.54 + .7 * i, lo = i % 2 ? 3.7 : 4.4, hi = 8.1 - lo
      f.detail.relief('ruggine', [[x, lo], [x + .7, hi], [x + .7, hi + .049], [x, lo + .049]], d, d - .05)
    }
  }
  for (const x of [-1.51, 2.71, 6.91]) {
    f.block('ruggine', x, 4.39, .084, .088, 6.68)
    f.block('ruggine', x, -.16, .117, 4.57, 6.67, 6.55)
    site.obstacles.push({ ring: f.footprint(x, .117, 6.67, 6.55), top: f.y + 4.48 })
  }
  site.obstacles.push({ ring: f.footprint(2.68, 8.53, 6.67), top: f.y + 4.48, overhead: true })
}

function curva(site: Site) {
  traliccio(site)
  const fianco = fronte(site, rimessa + ':3', 2, 3)
  fianco.panel('verde', .03, -.11, 1.96, 2.45, .033)
  const ovest = fronte(site, rimessa + ':3', 4, 5)
  const angolo = fronte(site, rimessa + ':3', 5, 6)
  angolo.griglia(0, 1.82, angolo.width - .68, 2.05, 6, 2, 'ferro')
  graffiti(angolo, 0, .34, 4.52, 1.24, 0)
  ovest.griglia(0, 1.81, ovest.width - .68, 2.08, 8, 2, 'ferro')
  ovest.panel('arancio', -3.2, -.15, 1.03, 1.93, .045)
  ovest.block('ferro', 0, 4.01, ovest.width + .38, .13, 1.06)
  site.obstacles.push({ ring: ovest.footprint(0, ovest.width + .38, 1.06), top: ovest.y + 4.14, overhead: true })
  graffiti(ovest, 1.68, .11, 5.53, 1.53, 2)
  for (const x of [-1.6, .3, 3.6]) fioriera(ovest, x, .66, .52)
  for (let i = 1; i <= 5; i++) {
    const f = fronte(site, rimessa + ':2', i, i + 1), bays = Math.round(f.width / 2.63)
    for (let j = 0; j < bays; j++) {
      const x = f.width * ((j + .5) / bays - .5)
      const lato = i === 4
      f.griglia(lato ? x * 1.28 : x, 4.21, lato ? 1.08 : 1.62, 1.02, 3, 1)
      if (i === 5 && j === 2) {
        f.griglia(x - .38, .21, 2.91, 2.68, 9, 1, 'ferro')
        f.block('ruggine', x - .38, 3.08, 3.16, .14, .44)
      } else f.griglia(i === 5 && j === 1 ? x - .24 : x, 1.15, 1.68, 1.52, 4, 3, 'ferro')
    }
    if (i % 2) graffiti(f, 0, .08, f.width * .94, 1.1, i === 3 ? 0 : 2)
    if (i === 4) {
      f.panel('ombra', 0, 3.37, 1.23, 2.64, .084)
      scalaCurva(f)
      f.luce(.72, 5.88)
      fioriera(f, .67, 2.69, 1.37)
      fioriera(f, 1.7, 2.52, .94)
    }
  }
  const fondoCorte = fronte(site, fondo, 0, 1)
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 5.43
    fondoCorte.griglia(x, 1.85, 4.12, 1.97, 6, 3)
    fondoCorte.panel(i % 3 === 0 ? 'chiuso' : 'calce', x, -.12, 4.15, 1.92, .033)
  }
  fondoCorte.luce(-17, 4.06, 16, 'amber')
  graffiti(fondoCorte, -16.3, .11, 6.53, 1.74, 4)
}


const yard: P2[] = [[-240.59, -1361.93], [-232, -1369], [-225, -1378], [-207, -1374], [-202, -1368], [-202, -1358], [-186, -1352],
  [-182, -1322], [-190, -1324], [-221, -1294], [-227, -1272], [-237.73, -1342.58]]
// West wall of the park side and the edge of the carriageway, in metres (C3D-71F8A555, photos 1 to 7).
const wall = (z: number) => -247.8 + (z + 1316.4) * .1438
const kerb = (z: number) => -262.2 + (z + 1295) * .02

function suolo(): Slab[] {
  const strip = (z0: number, z1: number, west: (z: number) => number, east: (z: number) => number, n = 8): P2[] => {
    const zs = Array.from({ length: n + 1 }, (_, i) => z0 + (z1 - z0) * i / n)
    return [...zs.map((z): P2 => [west(z), z]), ...zs.reverse().map((z): P2 => [east(z), z])]
  }
  const off = (d: number) => (z: number) => kerb(z) + d
  return [
    // C3D-3EE0F3FE, photos 1 to 7, 9 to 15 and 17 to 20: broken asphalt and beaten earth, with patches and puddles.
    { ring: yard, color: '#8d877c', kind: 'seamless', lift: .018 },
    ...chiazze(yard, 91, 18, ['#9c917d', '#958e7f', '#a39883'], .02, [2, 6]),
    ...chiazze(yard, 37, 26, ['#706e69', '#787670', '#68676a'], .026, [.8, 3]),
    crepa([-214, -1345], [-226, -1325], 5, .03, '#524f4b'), crepa([-200, -1340], [-194, -1330], 9, .03, '#524f4b'),
    // C3D-3EE0F3FE, photo 1: a disc about 11 m wide painted on the beaten earth of the garden, in rings of blue, red and green on a pale ground,
    // in front of the jug. Centre from the camera (18 m ahead at 327°), size from the angle it fills.
    ...([[5.5, '#b9ab97'], [4.8, '#6c86a3'], [4.2, '#b9ab97'], [3.5, '#ad6a60'], [2.6, '#b9ab97'], [2.1, '#6f9a78'], [1.2, '#b9ab97']] as [number, string][])
      .map(([r, color], i): Slab => ({ ring: oval([-247, -1394], r, r, 0, 28), color, kind: 'seamless', lift: .03 + .0008 * i })),
    // C3D-71F8A555, photos 1 to 7 and 9: a footway of grey aggregate edged in dark stone, then gravel and earth up to the wall.
    { ring: strip(-1338, -1262, off(0), off(2.9)), color: '#8b8883', kind: 'seamless', lift: .03 },
    { ring: strip(-1338, -1262, off(.25), off(.6)), color: '#b08275', kind: 'inlay', lift: .034 },
    { ring: strip(-1338, -1262, off(2.9), off(3.15)), color: '#4c4a49', kind: 'band', lift: .036 },
    { ring: strip(-1316, -1262, off(3.15), z => wall(z) - 5.5), color: '#958e7e', kind: 'seamless', lift: .02 },
    ...chiazze(strip(-1316, -1262, off(3.15), z => wall(z) - 5.5), 53, 7, ['#a39c89'], .024, [1.2, 3.5]).map(slab => ({ ...slab, kind: 'gravel' as const })),
    ...chiazze(strip(-1316, -1262, off(3.15), z => wall(z) - 5.5), 19, 6, ['#807a6d'], .027, [.7, 2]),
  ]
}

export default {
  name: 'officine-mancini',
  replace,
  build(ground, buildings, mobile) {
    const k = new FacadeKit(mobile), obstacles: Obstacle[] = [], signs = new Group()
    const parts = new Map(buildings.filter(b => replace.includes(b.id.split(':')[0]) || b.id === fondo).map(b => [b.id, b]))
    const site: Site = { k, ground, obstacles, signs, part: id => parts.get(id)! }
    for (const b of parts.values()) {
      const west = b.id.startsWith(officine)
      const roof = !b.sheet && west ? 'tegole' : b.cover ? 'lamiera' : 'zinco'
      volume(site, b, west ? 'calce' : 'chiaro', roof)
    }
    // The tree of the survey at the edge of the painted disc, which would take it away, stays (C3D-3EE0F3FE, photo 1).
    addPlants([plant(-251, ground(-251, -1396) - .1, -1396, kinds.broadleaf, 88, random(5131), 1, 41)])
    parco(site)
    cortile(site)
    capannone(site)
    curva(site)
    arredo(site)
    const smooth = (color: number) => paint(color, 'smooth')
    const object = k.build({
      calce: paint(0xbcb3a6), chiaro: paint(0xd4cfc5), bordo: paint(0x887f73), colatura: paint(0x988b7e),
      tegole: paint(0xab907d, 'tiles'), lamiera: paint(0xa6a39c), zinco: paint(0x848682), umido: paint(0x797267),
      ombra: smooth(0x252326), cemento: paint(0x9b978f), grigio: paint(0x9a9590), pannello: paint(0x5f5e5c), scuro: smooth(0x262e31), vetro: smooth(0x45565f), ferro: smooth(0x46484a), acciaio: smooth(0x858681),
      mattone: paint(0x955c48), opaco: smooth(0xa3afab), celeste: smooth(0x8eaec6), argento: paint(0xa7abad), azzurro: smooth(0x86a9c4), rosa: smooth(0xd6a3ae), legno: paint(0xb59c70), cotto: paint(0xa95b3e), portaverde: smooth(0x3f6b58), portamarrone: smooth(0x6d4a36), malta: paint(0xb5947b), ruggine: paint(0x783c2d), chiuso: paint(0x9a9387),
      verde: smooth(0x477f67), blu: smooth(0x567996), arancio: paint(0xbd633d), rosso: smooth(0xb9444c), ocra: paint(0xc5a866),
      giallo: smooth(0xe4b34d), acceso: backlit(smooth(0xecbd8b)), interno: backlit(smooth(0xcd8753)),
      foglie: smooth(0x536d43), secco: smooth(0x695a4c),
    })
    const corte = pavement(suolo(), ground)
    corte.name = 'Sterrato delle officine'
    const { uv, color, position } = corte.geometry.attributes
    for (let i = 0; i < uv.count; i++) {
      const tone = 1 + .05 * Math.sin(position.getX(i) * 3.76 + Math.cos(position.getZ(i) * 1.31) * 35)
      color.setXYZ(i, color.getX(i) * tone, color.getY(i) * tone, color.getZ(i) * tone)
    }
    corte.userData.range = mobile ? 120 : 360
    return { object: object.add(signs, corte), obstacles }
  },
} satisfies Place
