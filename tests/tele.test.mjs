import assert from 'node:assert/strict'
import test from 'node:test'
import { GlobalFonts, Image, createCanvas } from '@napi-rs/canvas'
import * as THREE from 'three'
import { city, contains } from '../src/areas.ts'
import { drawMap, margin, resolution } from '../src/mappa.ts'
import { encodeTexture, registerFonts } from '../scripts/tele.mjs'

const faces = registerFonts()

test('Georgia, serif e sans-serif sono i caratteri incorporati, in tutti i pesi e gli stili usati', () => {
  assert.equal(faces.length, 12)
  for (const { alias, weight, style, path } of faces) GlobalFonts.registerFromPath(path, 'Prova ' + alias, { weight, style })
  const text = 'Comunità Parrocchiale · ROMANÒ DIVÈS «Esso» 0123', size = 40
  const paint = font => {
    const canvas = createCanvas(900, 60), g = canvas.getContext('2d')
    g.font = font
    g.fillText(text, 4, 44)
    return { width: g.measureText(text).width, pixels: canvas.data() }
  }
  const widths = {}
  for (const [alias, generic] of [['Georgia', 'Georgia, serif'], ['serif', 'serif'], ['sans-serif', 'sans-serif']]) {
    assert.equal(GlobalFonts.families.find(family => family.family === alias)?.styles.length, 4, alias + ': mancano facce')
    for (const [weight, style, asked] of [[400, 'normal', ''], [700, 'normal', 'bold '], [400, 'italic', 'italic '], [700, 'italic', 'italic bold ']]) {
      const ours = paint(`${style === 'italic' ? 'italic ' : ''}${weight} ${size}px "Prova ${alias}"`), theirs = paint(`${asked}${size}px ${generic}`)
      assert.equal(theirs.width, ours.width, `${asked}${generic}: la larghezza non è quella del carattere incorporato`)
      assert.ok(theirs.pixels.equals(ours.pixels), `${asked}${generic}: i pixel non sono quelli del carattere incorporato`)
      widths[asked + generic] = theirs.width
    }
  }
  assert.equal(paint(`500 ${size}px sans-serif`).width, widths['sans-serif'], 'il peso 500 cade sul 400, come con Arial')
  assert.equal(new Set([widths['Georgia, serif'], widths.serif, widths['sans-serif']]).size, 3, 'due famiglie danno la stessa larghezza')
})

// Grain as in the plaster atlas: the same offset on the three channels. With `stripes`, one-pixel lines of red and blue.
function grain(side, amplitude, stripes) {
  const canvas = createCanvas(side, side), g = canvas.getContext('2d'), image = g.createImageData(side, side)
  let state = 12345, level = 0
  for (let i = 0; i < image.data.length; i++) {
    if (i % 4 === 0) {
      state = Math.imul(state ^ (state >>> 15), 2246822519) >>> 0
      level = 128 + ((state >>> 8) % (2 * amplitude + 1)) - amplitude
    }
    image.data[i] = i % 4 === 3 ? 255 : level - 8 * (i % 4)
  }
  g.putImageData(image, 0, 0)
  if (stripes) for (let x = 0; x < side; x += 4) {
    g.fillStyle = x % 8 ? '#f00' : '#00f'
    g.fillRect(x, 0, 1, side)
  }
  return canvas
}
const decode = bytes => {
  const image = new Image(), canvas = createCanvas(1, 1)
  image.src = bytes
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d').drawImage(image, 0, 0)
  return canvas
}

test('Una texture ritagliata si codifica senza perdite: alfa, colori sotto la trasparenza parziale e misure restano uguali', () => {
  const canvas = createCanvas(96, 48), g = canvas.getContext('2d')
  g.fillStyle = '#c0392b'
  g.fillRect(8, 8, 30, 30)
  g.fillStyle = 'rgba(30, 90, 200, .37)'
  g.fillRect(30, 12, 40, 30)
  g.strokeStyle = '#fff'
  g.lineWidth = 2.5
  g.beginPath(); g.moveTo(0, 0); g.lineTo(96, 48); g.stroke()
  const texture = new THREE.CanvasTexture(canvas), { bytes, extension, quality } = encodeTexture(texture)
  assert.equal(extension, 'webp')
  assert.equal(quality, 100)
  assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), 'RIFFWEBP')
  const back = decode(bytes)
  assert.deepEqual([back.width, back.height], [96, 48])
  const [before, after] = [canvas.data(), back.data()]
  for (let i = 0; i < before.length; i++) assert.ok(Math.abs(before[i] - after[i]) <= (i % 4 === 3 ? 0 : 1), 'un pixel cambia, o cambia l’alfa')
  assert.ok(encodeTexture(texture).bytes.equals(bytes), 'due codifiche danno file diversi')
})

test('Un intonaco con grana si codifica con perdita, uno con righe nette di colore no', () => {
  const noisy = grain(384, 10), edged = grain(384, 10, true)
  const lossless = noisy.encodeSync('webp', 100), plaster = encodeTexture({ image: noisy })
  assert.ok(lossless.length > 64 * 1024, 'la prova non è abbastanza grande')
  assert.equal(plaster.quality, 90)
  assert.ok(plaster.bytes.length < lossless.length / 2, 'la perdita non fa risparmiare')
  const sign = encodeTexture({ image: edged })
  assert.equal(sign.quality, 100)
  assert.ok(decode(sign.bytes).data().equals(edged.data()), 'i bordi netti perdono pixel')
  assert.equal(encodeTexture({ image: noisy }, 100).quality, 100, 'la qualità richiesta vale sempre')
  assert.equal(decode(plaster.bytes).width, 384)
})

test('La mappa dipinta mette acqua, strade, case e alberi dove stanno, e salta le case lontane', () => {
  const at = (x, z) => [(x - (city.x - city.width / 2) + margin) * resolution, (z - (city.z - city.depth / 2) + margin) * resolution]
  const map = {
    roads: [[[[-600, -500], [-400, -500]], 8], [[[-600, -460], [-400, -460]], 3], [[[-3250, -1000], [-3250, -900]], 8]],
    rivers: [{ name: 'fiume', p: [[-600, -300], [-400, -300]], w: 20 }],
    trees: [[-200, -500, 8]],
    outlines: [[[-300, -450], [-250, -450], [-250, -400], [-300, -400]], [[-3050, -4250], [-3000, -4250], [-3000, -4200], [-3050, -4200]]]
  }
  assert.equal(contains(city, -3050, -4250, 350), false)
  const canvas = createCanvas(1, 1)
  drawMap(canvas, map)
  assert.deepEqual([canvas.width, canvas.height], [city.width,city.depth].map(size=>Math.floor((size+2*margin)*resolution)))
  const colour = (x, z) => {
    const [px, py] = at(x, z)
    return '#' + [...canvas.getContext('2d').getImageData(Math.floor(px), Math.floor(py), 1, 1).data.subarray(0, 3)].map(v => v.toString(16).padStart(2, '0')).join('')
  }
  assert.equal(colour(-500, -300), '#52a7b6', 'fiume')
  assert.equal(colour(-500, -500), '#91a1a1', 'strada larga')
  const narrow = colour(-500, -460)
  const coverage = [0x24, 0x3b, 0x41].map((background, i) =>
    (parseInt(narrow.slice(1+i*2, 3+i*2), 16)-background)/([0x6d, 0x81, 0x84][i]-background))
  assert.ok(Math.min(...coverage)>.25 && Math.max(...coverage)<=1 && Math.max(...coverage)-Math.min(...coverage)<.04,
    `strada stretta: ${narrow}`)
  assert.equal(colour(-275, -425), '#435660', 'casa')
  assert.equal(colour(-200, -500), '#294a44', 'albero')
  assert.equal(colour(-500, -400), '#243b41', 'sfondo')
  assert.equal(colour(-3025, -4225), '#243b41', 'una casa a più di 350 m dall’area non si disegna')
  assert.equal(colour(-3250, -950), '#91a1a1', 'il margine intorno alla città')
})
