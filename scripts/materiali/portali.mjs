// Porte, lunette e rilievi del centro storico, raddrizzati dai quattro spigoli letti sulle foto del catalogo.
// npm run riferimenti -- --scarica <foto>, una volta per ciascuna, poi node --experimental-strip-types scripts/materiali/portali.mjs [anteprima.png]
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { applica, omografia } from '../facciate/geometria.mjs'
import { fotoRiservate } from './isolati.mjs'

const root = new URL('../../', import.meta.url), LATO = 2048, ALTO = 2048, MARGINE = 4
// Spigoli in pixel della foto catalogata: alto a sinistra, alto a destra, basso a destra, basso a sinistra. `guadagno` pareggia la luce.
const pezzi = [
  { id: 'paola-porta', foto: 'chiesa-di-san-francesco-di-paola-cosenza-05', in: [4, 4, 248, 504], spigoli: [[464.8, 757.9], [859.6, 752.6], [890, 1526], [438, 1526]], guadagno: [1.15, 1.13, 1.12] },
  { id: 'paola-lunetta', foto: 'chiesa-di-san-francesco-di-paola-cosenza-05', in: [4, 516, 248, 120], spigoli: [[474, 498], [846, 494], [851.3, 638.5], [468.9, 644.4]], guadagno: [1.08, 1.08, 1.08] },
  { id: 'duomo-capitelli', foto: 'cosenza-duomo-esterno-facciata-del-xiii-secolo-portale-02-capitelli', in: [260, 516, 448, 364], spigoli: [[681.4, 578.2], [1125.6, 578.2], [1125.6, 880.9], [681.4, 880.9]], guadagno: [1, 1.04, 1.02] },
  { id: 'duomo-acanto', foto: 'cosenza-duomo-esterno-facciata-del-xiii-secolo-portale-02-capitelli', in: [716, 516, 96, 152], spigoli: [[123, 4], [244, 4], [246, 203], [126, 203]], guadagno: [1, 1.04, 1.02] },
  { id: 'vergini-porta', foto: 'vergini-facciata', in: [512, 4, 340, 500], spigoli: [[459.4, 1057.2], [832.3, 1056.7], [851.5, 1758.3], [444.4, 1757.7]], guadagno: [2, 1.9, 1.85] },
  { id: 'vergini-portale', foto: 'vergini-facciata', in: [1028, 4, 780, 1000], spigoli: [[246.9, 633.6], [1042.2, 631.1], [1110.3, 1805.6], [185.8, 1804]], guadagno: [.95, .94, .92] },
  { id: 'vergini-ovoli', foto: 'vergini-fronte-cancello', in: [1816, 4, 44, 461], spigoli: [[1054.8, 467.2], [1083.6, 467.1], [1081.3, 780.2], [1052.7, 780]], guadagno: [1.15, 1.13, 1.1] },
  { id: 'vergini-foglie', foto: 'vergini-fronte-cancello', in: [1868, 4, 44, 461], spigoli: [[1116.5, 466.9], [1144.4, 466.8], [1142, 780.7], [1114.2, 780.5]], guadagno: [1.25, 1.23, 1.2] },
  { id: 'vergini-catalano', foto: 'vergini-portale-catalano', in: [4, 1028, 650, 880], spigoli: [[244.2, 144.8], [1051.2, 145], [1051.3, 1253.1], [226.2, 1241.2]], guadagno: [1.12, 1.12, 1.12] },
  { id: 'assisi-fregio', foto: 'francesco-assisi-cosenza-chiesa-di-san-francesco-d-assisi-01-jpg', in: [664, 1028, 1376, 364], spigoli: [[79.6, 801.5], [871.2, 903.9], [871.1, 1099.2], [80.4, 1040.6]], guadagno: [1.2, 1.2, 1.2] },
  { id: 'assisi-finestra', foto: 'francesco-assisi-cosenza-chiesa-di-san-francesco-d-assisi-01-jpg', in: [664, 1400, 264, 450], spigoli: [[441.1, 561.1], [588.7, 590.9], [588.9, 848], [441.4, 828.1]], guadagno: [1.12, 1.12, 1.12] },
  { id: 'domenico-rosone', foto: 'san-domenico-cosenza-chiesa-di-san-domenico-07-jpg', in: [936, 1400, 640, 640], spigoli: [[50, 25], [930, 25], [930, 905], [50, 905]], guadagno: [1.05, 1.07, 1.12] },
  { id: 'domenico-portale', foto: 'cosenza-chiesa-di-san-domenico-06', in: [1584, 1400, 460, 636], spigoli: [[1, 24], [1273, 24], [1273, 1772], [1, 1772]], guadagno: [1, 1, 1.02] },
]

const catalogo = readdirSync(new URL('docs/riferimenti/', root)).filter(f => f.endsWith('.json')).flatMap(f => (JSON.parse(readFileSync(new URL('docs/riferimenti/' + f, root), 'utf8')).foto ?? []).map(foto => ({ ...foto, zona: f.slice(0, -5) })))
const { ids } = fotoRiservate(), aperte = new Map()
async function apri(id) {
  if (aperte.has(id)) return aperte.get(id)
  const foto = catalogo.find(f => f.id === id), bytes = readFileSync(new URL(`.cache/riferimenti/${foto.zona}/${id}.jpg`, root))
  if (ids.has(id) || !/^CC (BY|BY-SA|0)/.test(foto.licenza) || createHash('sha256').update(bytes).digest('hex') !== foto.sha256) throw Error('Foto riservata, senza licenza aperta o diversa dal catalogo: ' + id)
  const image = await loadImage(bytes), g = createCanvas(image.width, image.height).getContext('2d')
  g.drawImage(image, 0, 0)
  const vista = { w: image.width, h: image.height, data: g.getImageData(0, 0, image.width, image.height).data }
  aperte.set(id, vista)
  return vista
}

const tavola = createCanvas(LATO, ALTO), g = tavola.getContext('2d'), tela = g.createImageData(LATO, ALTO)
for (let i = 0; i < tela.data.length; i += 4) tela.data.set([128, 118, 104, 255], i)
for (const { foto, in: [x, y, w, h], spigoli, guadagno } of pezzi) {
  const { w: W, h: H, data } = await apri(foto), piana = omografia([[0, 0], [w, 0], [w, h], [0, h]].map((muro, i) => ({ muro, pixel: spigoli[i] })))
  // Media di quattro letture per pixel: la foto è spesso più fitta della tavola.
  for (let j = -MARGINE; j < h + MARGINE; j++) for (let i = -MARGINE; i < w + MARGINE; i++) {
    const n = 4 * ((y + j) * LATO + x + i), somma = [0, 0, 0]
    for (const [a, b] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) {
      const [u, v] = applica(piana, [Math.min(w - .25, Math.max(.25, i + a)), Math.min(h - .25, Math.max(.25, j + b))])
      const p = 4 * (Math.min(H - 1, Math.max(0, Math.round(v))) * W + Math.min(W - 1, Math.max(0, Math.round(u))))
      for (let c = 0; c < 3; c++) somma[c] += data[p + c] / 4
    }
    for (let c = 0; c < 3; c++) tela.data[n + c] = Math.min(255, somma[c] * guadagno[c])
  }
}
g.putImageData(tela, 0, 0)
writeFileSync(new URL('public/data/portali.webp', root), tavola.toBuffer('image/webp', 90))
if (process.argv[2]) writeFileSync(process.argv[2], tavola.toBuffer('image/png'))
