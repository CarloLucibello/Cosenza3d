// npm run riferimenti -- --scarica chiesa-di-san-gaetano-cosenza-01, poi lo stesso con 02 e 04
// node scripts/materiali/gaetano.mjs
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { applica, omografiaDaPosa } from '../facciate/geometria.mjs'
import { fotoRiservate } from './isolati.mjs'

const root = new URL('../../', import.meta.url), json = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'))
const catalogo = json('docs/riferimenti/arenella-e-spirito-santo.json').foto
const pose = Object.fromEntries(json('docs/verifica-fronti/isolati/gaetano-valdesi.json').foto.map(f => [f.id, f.camera]))
// Posa della terza foto: 23 punti della facciata già misurati sulle prime due. Scarto mediano di 4 px.
pose['chiesa-di-san-gaetano-cosenza-04'] = { pose: [192.18, 243.3, -142.13, 129.3, 31.64], fov: 67.63, roll: 2.7 }

const { ids } = fotoRiservate()
async function apri(n, guadagno) {
  const id = 'chiesa-di-san-gaetano-cosenza-' + n, foto = catalogo.find(f => f.id === id)
  const bytes = readFileSync(new URL('.cache/riferimenti/arenella-e-spirito-santo/' + id + '.jpg', root))
  if (ids.has(id) || foto.licenza !== 'CC BY-SA 4.0' || createHash('sha256').update(bytes).digest('hex') !== foto.sha256)
    throw Error('Foto riservata, senza licenza aperta o diversa dal catalogo: ' + id)
  const image = await loadImage(bytes), size = [image.width, image.height], g = createCanvas(...size).getContext('2d')
  g.drawImage(image, 0, 0)
  return { camera: pose[id], size, pixel: g.getImageData(0, 0, ...size).data, guadagno }
}
// La foto del portale è più scura: la tinta della pietra coincide con quella delle altre due.
const [scala, piazza, portale] = [await apri('01', [1.12, 1.12, 1.12]), await apri('02', [1.12, 1.12, 1.12]), await apri('04', [1.5, 1.48, 1.44])]

const facciata = { da: [206.59, -137.73], a: [196.97, -131.4] }, terrazza = { da: [194.958, -134.326], a: [190.533, -130.827] }
const canvas = createCanvas(1024, 488), contesto = canvas.getContext('2d'), tela = contesto.createImageData(1024, 488), somma = new Float32Array(tela.data.length)
const lerp = (a, b, t) => a + (b - a) * t

const gradino = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u) }

function campione({ size: [W, H], pixel, guadagno }, [x, y], c) {
  const a = Math.min(W - 2, Math.max(0, Math.floor(x))), b = Math.min(H - 2, Math.max(0, Math.floor(y))), p = 4 * (b * W + a) + c
  const tx = Math.min(1, Math.max(0, x - a)), ty = Math.min(1, Math.max(0, y - b))
  return guadagno[c] * lerp(lerp(pixel[p], pixel[p + 4], tx), lerp(pixel[p + 4 * W], pixel[p + 4 * W + 4], tx), ty)
}

/** Raddrizza il muro fra [s0, s1] e [y0, y1], a `d` metri dal filo, in un riquadro della tavola con due pixel di margine. */
function riquadro(foto, muro, d, [s0, s1, y0, y1], [x, y, w, h], scegli = (s, q) => [[s, q, foto, 1]]) {
  const viste = new Map()
  const omografia = f => viste.get(f) ?? viste.set(f, omografiaDaPosa(f.camera, f.size, muro, d)).get(f)
  for (let j = -2; j < h + 2; j++) for (let i = -2; i < w + 2; i++) {
    const u = Math.min(1, Math.max(0, (i + .5) / w)), v = Math.min(1, Math.max(0, (j + .5) / h)), n = 4 * ((y + j) * 1024 + x + i)
    for (const [s, q, f, peso, tono = 1] of scegli(lerp(s0, s1, u), lerp(y1, y0, v))) {
      const p = applica(omografia(f), [s, q])
      for (let c = 0; c < 3; c++) somma[n + c] += peso * tono * campione(f, p, c)
    }
    somma[n + 3] = 255
  }
}

riquadro(portale, facciata, .15, [3.15, 7.95, 243.98, 249.8], [2, 2, 348, 422])
riquadro(portale, facciata, .38, [3.4, 7.96, 249.72, 250.35], [2, 430, 348, 54])
// L'arco copre il colmo delle ante: le ultime righe ripetono quelle più in basso.
riquadro(portale, facciata, -.35, [4.42, 6.76, 244.1, 248.95], [356, 2, 148, 290], (s, q) => [[s, q > 247.6 ? 495.2 - q : q, portale, 1]])
riquadro(portale, facciata, -.3, [4.74, 6.66, 250.82, 252.6], [356, 298, 148, 162])
// Tenda, cartello, pianta e fioriera coprono parti del muro: al loro posto l'intonaco accanto, dalla seconda foto o ribaltato.
riquadro(scala, terrazza, 0, [0, 5.64, 241.2, 244.15], [510, 2, 510, 266], (s, q) => {
  const tenda = (1 - gradino(2.7, 2.95, s)) * gradino(243.55, 243.8, q)
  const cartello = gradino(2.86, 2.94, s) * (1 - gradino(3.4, 3.48, s)) * gradino(242.75, 242.83, q) * (1 - gradino(243.1, 243.18, q))
  const pianta = gradino(3.72, 3.78, s) * (1 - gradino(4.95, 5.15, s)) * (1 - gradino(242.75, 243, q))
  const basso = gradino(3.72, 3.78, s) * (1 - gradino(241.6, 241.85, q)), sotto = Math.max(1 - gradino(242.15, 242.4, q), 1 - gradino(4, 4.15, s))
  const ribaltato = 2.35 + Math.abs((s - 3.72) % 2.3 - 1.15) * 1.05
  const coperto = Math.max(pianta, basso), libero = (1 - tenda) * (1 - cartello) * (1 - coperto)
  return [[s, q, scala, libero, 1.25], [5.5 - .62 * s, q, scala, tenda, 1.25], [s - .6, q, scala, (1 - tenda) * cartello, 1.25],
    [s, q, piazza, coperto * (1 - sotto)], [ribaltato, q, scala, coperto * sotto, 1.25]]
})
// Il cartello della chiesa, dai quattro spigoli letti sulla prima foto.
for (let j = -2; j < 86; j++) for (let i = -2; i < 130; i++) {
  const u = Math.min(1, Math.max(0, (i + .5) / 128)), v = Math.min(1, Math.max(0, (j + .5) / 84)), n = 4 * ((274 + j) * 1024 + 512 + i)
  const p = [0, 1].map(c => lerp(lerp([586.5, 1140.5][c], [644, 1148][c], u), lerp([585, 1175.5][c], [642.5, 1179.5][c], u), v))
  for (let c = 0; c < 3; c++) somma[n + c] = 1.15 * campione(scala, p, c)
  somma[n + 3] = 255
}
tela.data.set(somma)
contesto.putImageData(tela, 0, 0)
writeFileSync(new URL('public/data/gaetano.webp', root), canvas.toBuffer('image/webp', 90))
if (process.argv[2]) writeFileSync(process.argv[2], canvas.toBuffer('image/png'))
