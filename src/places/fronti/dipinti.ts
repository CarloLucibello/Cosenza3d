import { random } from '../../geo.ts'

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void

/** A standing figure, turned a little to one side: cloak with folds, shoulder in the light, head covered or with hair. */
const figure = (g: CanvasRenderingContext2D, x: number, y: number, s: number, cloth: string, skin: string, rand: () => number) => {
  const turn = rand() < .5 ? -1 : 1, body = () => {
    g.beginPath(); g.moveTo(x - .2 * s, y); g.quadraticCurveTo(x - .25 * s, y - .4 * s, x - .09 * s, y - .63 * s)
    g.lineTo(x + .09 * s, y - .63 * s); g.quadraticCurveTo(x + .25 * s, y - .4 * s, x + .2 * s, y)
  }
  g.fillStyle = cloth; body(); g.fill()
  g.save(); body(); g.clip()
  for (let i = 0; i < 5; i++) {
    const u = x + (i - 2) * .08 * s
    g.strokeStyle = i % 2 ? 'rgba(0,0,0,.28)' : 'rgba(255,226,170,.16)'; g.lineWidth = .03 * s
    g.beginPath(); g.moveTo(x + (i - 2) * .03 * s, y - .6 * s); g.quadraticCurveTo(u, y - .3 * s, u + turn * .03 * s, y); g.stroke()
  }
  g.restore()
  g.fillStyle = skin; g.beginPath(); g.ellipse(x + turn * .015 * s, y - .7 * s, .055 * s, .075 * s, 0, 0, 7); g.fill()
  g.fillStyle = rand() < .5 ? cloth : ['#2a1d18', '#4a3323', '#8a7a68'][Math.floor(rand() * 3)]
  g.beginPath(); g.ellipse(x - turn * .02 * s, y - .725 * s, .072 * s, .085 * s, 0, 0, 7); g.ellipse(x + turn * .035 * s, y - .69 * s, .042 * s, .062 * s, 0, 0, 7, true); g.fill('evenodd')
}

/** Short translucent strokes that break the edges, as on a painted wall. */
const strokes = (g: CanvasRenderingContext2D, w: number, h: number, rand: () => number, tints: string[]) => {
  g.save(); g.lineCap = 'round'
  for (let i = 0; i < 900; i++) {
    const x = rand() * w, y = rand() * h, a = rand() * 3, l = h * (.01 + .03 * rand())
    g.globalAlpha = .1 + .12 * rand(); g.strokeStyle = tints[Math.floor(rand() * tints.length)]; g.lineWidth = h * (.004 + .01 * rand())
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke()
  }
  g.restore()
}

/** The painted panel of the lane: a crowd in the light of torches, against a dark blue night (C3D-60BA0E48, foto 11, 12). */
export const dipintoVicolo: Draw = (g, w, h) => {
  const rand = random(1227)
  const night = g.createLinearGradient(0, 0, 0, h)
  night.addColorStop(0, '#1c2b4d')
  night.addColorStop(1, '#3a2c28')
  g.fillStyle = night
  g.fillRect(0, 0, w, h)
  const glow = g.createRadialGradient(.5 * w, .42 * h, 0, .5 * w, .42 * h, .45 * w)
  glow.addColorStop(0, '#f8dca0')
  glow.addColorStop(.35, '#d49a5a99')
  glow.addColorStop(1, '#00000000')
  g.fillStyle = glow
  g.fillRect(0, 0, w, h)
  const cloth = ['#5c3a86', '#2f5d92', '#a9552f', '#d9c6a2', '#3c2a25', '#7b4a52']
  // Three ranks, the farthest dim and small around the light.
  for (const [n, foot, size, dim] of [[18, .66, .34, .45], [14, .8, .46, .22], [10, .98, .6, 0]]) for (let i = 0; i < n; i++) {
    const x = w * (.04 + .92 * i / (n - 1)) + (rand() - .5) * .04 * w, y = h * (foot + .03 * rand()), s = h * size * (.9 + .2 * rand())
    figure(g, x, y, s, cloth[Math.floor(rand() * cloth.length)], rand() < .6 ? '#d9ab80' : '#a67a58', rand)
    if (dim) { g.fillStyle = `rgba(28,30,52,${dim * .25})`; g.fillRect(x - .2 * s, y - .8 * s, .4 * s, .8 * s) }
  }
  strokes(g, w, h, rand, ['#1c2440', '#c98f55', '#3a2c28', '#7a5a8a'])
  g.strokeStyle = '#1a1512'
  g.lineWidth = 3
  g.strokeRect(1.5, 1.5, w - 3, h - 3)
}

/** The panel above the stairs of the little square: a procession in warm colours (C3D-DC17773D, foto 13, 14). */
export const dipintoCorteo: Draw = (g, w, h) => {
  const rand = random(5531)
  g.fillStyle = '#c9a56b'
  g.fillRect(0, 0, w, h)
  const sky = g.createLinearGradient(0, 0, 0, .55 * h)
  sky.addColorStop(0, '#6e8fae')
  sky.addColorStop(1, '#e4c48a')
  g.fillStyle = sky
  g.fillRect(0, 0, w, .55 * h)
  g.fillStyle = '#8a6a44'
  g.fillRect(0, .72 * h, w, .28 * h)
  const cloth = ['#a0402f', '#2c5c8a', '#e3d3a8', '#5a6e3a', '#7a3c6a', '#d0a040']
  for (let i = 0; i < 11; i++) {
    const x = w * (.06 + .88 * i / 10) + (rand() - .5) * .03 * w, y = h * (.86 + .1 * rand()), s = h * (.7 + .2 * rand())
    figure(g, x, y, s, cloth[Math.floor(rand() * cloth.length)], '#cfa27a', rand)
  }
  strokes(g, w, h, rand, ['#8a6a44', '#e4c48a', '#6e8fae', '#5a3a2a'])
  g.strokeStyle = '#3b2c20'
  g.lineWidth = 4
  g.strokeRect(2, 2, w - 4, h - 4)
}
