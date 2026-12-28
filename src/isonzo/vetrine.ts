import { Group } from 'three'
import { random } from '../geo.ts'
import { poster } from '../places/ovest/insegne.ts'

type Draw = (g: CanvasRenderingContext2D, width: number, height: number) => void

function glass(g: CanvasRenderingContext2D, w: number, h: number, door: boolean) {
  const rand = random(205), colors = ['#4c6059', '#975431', '#b48f63', '#956c4a', '#b4c9bf', '#6c3430', '#46322a']
  const rect = (color: string, x: number, y: number, width: number, height: number) => {
    g.fillStyle = color
    g.fillRect(x * w, y * h, width * w, height * h)
  }
  const room = g.createLinearGradient(0, 0, 0, h)
  room.addColorStop(0, '#876557')
  room.addColorStop(.42, '#c6a889')
  room.addColorStop(.68, '#51362d')
  room.addColorStop(1, '#82716b')
  g.fillStyle = room
  g.fillRect(0, 0, w, h)
  if (door) {
    rect('#986c58', .51, .1, .49, .61)
    rect('#573f38', .74, .41, .26, .38)
    rect('#281f20', .78, .45, .2, .14)
    rect('#aad0c5', .8, .515, .16, .046)
    for (const x of [.16, .53, .85]) {
      rect('#473230', x, .58, .022, .24)
      rect('#392727', x - .072, .81, .17, .013)
      rect('#62302e', x - .125, .55, .26, .025)
      for (const dx of [-.12, .09]) {
        rect('#a45a47', x + dx, .67, .08, .016)
        rect('#423438', x + dx, .686, .009, .18)
        rect('#423438', x + dx + .071, .686, .009, .18)
      }
    }
    rect('#ffe9ca', .38, .11, .018, .63)
    rect('#f1c89d50', .366, .74, .05, .24)
  } else {
    // Bottles stand on four shelves behind the counter.
    for (let i = 0; i < 4; i++) {
      const y = .2 + i * .095
      rect('#483132', 0, y, .89, .017)
      rect('#edd5aa', 0, y, .89, .009)
      for (let x = .015; x < .84; x += .04 + rand() * .028) {
        const color = colors[Math.floor(rand() * colors.length)]
        const b = .026 + rand() * .016, l = .034 + rand() * .023
        const bottle = g.createLinearGradient(w * x, 0, w * (x + b), 0)
        bottle.addColorStop(0, '#372929')
        bottle.addColorStop(.38, color)
        bottle.addColorStop(.75, color)
        bottle.addColorStop(1, '#382826')
        g.fillStyle = bottle
        g.beginPath()
        g.roundRect(w * x, h * (y - l), w * b, h * l, w * b * .32)
        g.fill()
        rect(color, x + b * .3, y - l - .017, b * .4, .024)
        rect('#502e28', x + b * .28, y - l - .018, b * .44, .005)
        rect(rand() > .2 ? '#f0d7b6' : '#983d2b', x, y - l * .72, b, l * .45)
        rect('#fff7db77', x + b * .1, y - l, .004, l)
      }
    }
    rect('#634b3b', .88, .04, .12, .68)
    rect('#3d322c', 0, .55, .4, .24)
    for (let x = .04; x < .38; x += .04) {
      rect('#d5e0dc', x, .506, .032, .044)
      rect('#89989b', x + .005, .511, .022, .034)
      rect('#87b7b9', x, .605, .027, .08)
    }
    rect('#d5c9ad', .39, .597, .61, .04)
    rect('#83756b', .41, .637, .59, .24)
    for (let x = .43; x < 1; x += .055) rect('#53443d', x, .637, .021, .24)
    const side = g.createLinearGradient(w * .26, 0, w * .46, 0)
    side.addColorStop(0, '#4d6569')
    side.addColorStop(.4, '#a3e4df')
    side.addColorStop(1, '#645f56')
    g.fillStyle = side
    g.beginPath()
    g.roundRect(w * .26, h * .595, w * .2, h * .3, [w * .13, 0, 0, 0])
    g.fill()
    rect('#352b26', .68, 0, .009, .3)
    g.fillStyle = '#fff2ca'
    g.beginPath()
    g.ellipse(w * .685, h * .31, w * .12, h * .04, 0, 0, Math.PI * 2)
    g.fill()
  }
  riflesso(g, w, h)
  const frame = '#534734'
  for (const x of door ? [0, .32, .65, .978] : [0, .978]) rect(frame, x, 0, .022, 1)
  for (const y of door ? [0, .59, .605, .81, .978] : [0, .978]) rect(frame, 0, y, 1, .018)
  if (door) {
    g.strokeStyle = frame
    g.lineWidth = Math.max(1, w * .008)
    for (const x of [.17, .5, .83]) for (const y of [.161, .434]) {
      g.beginPath()
      g.ellipse(w * x, h * y, w * .158, h * .152, 0, 0, Math.PI * 2)
      g.stroke()
    }
    rect('#cab490', .29, .45, .016, .128)
  }
}

const cover: Draw = (g, w, h) => {
  const rand = random(28)
  for (let i = 0; i < 16; i++) {
    const left = i < 10, x = left ? 0 : w
    const fold = g.createLinearGradient(x, 0, left ? .3 * w : .7 * w, 0)
    fold.addColorStop(0, i % 2 ? '#a9999e3b' : '#0a090e70')
    fold.addColorStop(1, '#1b191e00')
    g.strokeStyle = fold
    g.lineWidth = 1 + rand() * 4
    g.beginPath()
    g.moveTo(x, rand() * h * .32)
    g.quadraticCurveTo(x + (left ? 1 : -1) * w * .08, .42 * h, w / 2, h * rand())
    g.stroke()
  }
}

const lion: Draw = (g, w, h) => {
  g.translate(w / 2, 0)
  g.scale(w, h)
  g.lineWidth = .032
  g.strokeStyle = '#efd29e'
  for (let i = 0; i < 2; i++) {
    g.beginPath()
    g.moveTo(0, .09)
    g.lineTo(.2, .14)
    g.bezierCurveTo(.43, -.04, .54, .25, .38, .31)
    g.lineTo(.42, .57)
    g.lineTo(.22, .82)
    g.lineTo(0, .95)
    g.moveTo(.25, .32)
    g.lineTo(.1, .41)
    g.lineTo(.06, .55)
    g.lineTo(0, .61)
    g.quadraticCurveTo(.17, .78, .2, .59)
    g.stroke()
    g.scale(-1, 1)
  }
}

const name: Draw = (g, w, h) => {
  g.fillStyle = g.strokeStyle = '#f5dcad'
  g.font = '900 ' + Math.floor(h * .83) + 'px sans-serif'
  g.lineJoin = 'round'
  g.lineWidth = h * .036
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.strokeText('FOOR·NADA', w / 2, h / 2, w * .95)
  g.fillText('FOOR·NADA', w / 2, h / 2, w * .95)
}

function riflesso(g: CanvasRenderingContext2D, w: number, h: number) {
  const pane = g.createLinearGradient(0, 0, w * 1.2, h * .11)
  for (const [t, alpha] of [[0, .12], [.22, .25], [.25, .08], [.52, .13], [.76, .27], [1, .11]]) {
    pane.addColorStop(t, 'rgba(177,205,212,' + alpha + ')')
  }
  g.fillStyle = pane
  g.fillRect(0, 0, w, h)
}

export function vetrine(group: Group, mobile: boolean) {
  const picture = (key: string, x: number, z: number, y: number, w: number, h: number, draw: Draw, px: number, back: string | null = null) =>
    poster(group, [x, z], [0, 1], y, w, h, 'Due Leoni ' + key, back, draw, mobile ? px / 2 : px)
  picture('bancone', 2.505, .157, 1.48, 2.07, 2.98, (g, w, h) => glass(g, w, h, false), 256, '#39302a')
  picture('porta', 5.12, .157, 1.5, 1.74, 2.94, (g, w, h) => glass(g, w, h, true), 256, '#39302a')
  picture('copertura', 2.03, 1.501, .515, 1.44, .99, cover, 192, '#302932')
  const mat = new Group()
  poster(mat, [0, 0], [0, 1], -.1, .86, .16, 'Due Leoni tappeto', null, name, mobile ? 64 : 128)
  poster(mat, [0, 0], [0, 1], .1, .19, .19, 'Due Leoni stemma', null, lion, mobile ? 32 : 64)
  mat.rotation.x = -Math.PI / 2
  mat.position.set(5.12, .027, .85)
  group.add(mat)
  picture('insegna', 1.88, 1.335, 2.79, 1.1, .19, name, 256)
  for (const x of [7.85, 9.28]) {
    picture('paravento', x, .045, 1.04, .82, .15, name, 128)
    picture('stemma', x, .045, 1.31, .32, .32, lion, 64)
  }
  picture('targa', 13.78, .5, 1.755, 1.18, .73, (g, w, h) => {
    g.strokeStyle = '#ece0cf'
    g.lineWidth = Math.max(1, h * .018)
    g.strokeRect(w * .035, h * .055, w * .93, h * .89)
    g.beginPath()
    g.moveTo(w * .15, h * .34)
    g.bezierCurveTo(w * .35, -h * .1, w * .48, h * .96, w * .85, h * .58)
    g.moveTo(w * .15, h * .73)
    g.lineTo(w * .85, h * .73)
    g.stroke()
  }, 128, '#8e3233')
  for (const x of [11, 17.8]) for (const dx of [-.4, .4]) {
    poster(group, [x + dx, 13.648], [0, -1], 1.89, .74, 2.34, 'Due Leoni vetrata', '#28262b', riflesso, mobile ? 32 : 64)
  }
}
