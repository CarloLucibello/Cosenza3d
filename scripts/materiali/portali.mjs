// Porte, lunette e rilievi del centro storico, raddrizzati dai quattro spigoli letti sulle foto del catalogo.
// npm run riferimenti -- --scarica <foto>, una volta per ciascuna, poi node --experimental-strip-types scripts/materiali/portali.mjs [anteprima.png]
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { applica, omografia } from '../facciate/geometria.mjs'
import { fotoRiservate } from './isolati.mjs'

const root = new URL('../../', import.meta.url), LATO = 1024, MARGINE = 4
// Spigoli in pixel della foto catalogata: alto a sinistra, alto a destra, basso a destra, basso a sinistra. `guadagno` pareggia la luce.
const pezzi = [
  { id: 'paola-porta', foto: 'chiesa-di-san-francesco-di-paola-cosenza-05', in: [4, 4, 248, 504], spigoli: [[464.8, 757.9], [859.6, 752.6], [890, 1526], [438, 1526]], guadagno: [1.15, 1.13, 1.12] },
  { id: 'paola-lunetta', foto: 'chiesa-di-san-francesco-di-paola-cosenza-05', in: [4, 516, 248, 120], spigoli: [[474, 498], [846, 494], [851.3, 638.5], [468.9, 644.4]], guadagno: [1.08, 1.08, 1.08] },
  { id: 'duomo-capitelli', foto: 'cosenza-duomo-esterno-facciata-del-xiii-secolo-portale-02-capitelli', in: [260, 516, 448, 364], spigoli: [[681.4, 578.2], [1125.6, 578.2], [1125.6, 880.9], [681.4, 880.9]], guadagno: [1, 1.04, 1.02] },
  { id: 'duomo-acanto', foto: 'cosenza-duomo-esterno-facciata-del-xiii-secolo-portale-02-capitelli', in: [716, 516, 96, 152], spigoli: [[123, 4], [244, 4], [246, 203], [126, 203]], guadagno: [1, 1.04, 1.02] },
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

const tavola = createCanvas(LATO, LATO), g = tavola.getContext('2d'), tela = g.createImageData(LATO, LATO)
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
