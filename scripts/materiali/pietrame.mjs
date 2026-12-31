// node scripts/materiali/pietrame.mjs [anteprima.png]
// Muro alto dietro il Duomo, in pietrame, ricomposto in una tavola che si ripete: public/data/duomo-pietrame.webp.
// La copia del catalogo è troppo piccola: usa quella larga 3840 px di Wikimedia Commons, scaricata una volta in .cache/duomo/.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { fotoRiservate } from './isolati.mjs'

const root = new URL('../../', import.meta.url), cache = new URL('.cache/duomo/', root), id = 'duomo-testata', sha256 = '25a2c0944a837e0f98ce67743b7d0a701ef2d9a1673fa6a9a15b48bf6105f137'
const foto = JSON.parse(readFileSync(new URL('docs/riferimenti/duomo.json', root), 'utf8')).foto.find(f => f.id === id)
if (fotoRiservate().ids.has(id) || foto.licenza !== 'CC BY-SA 4.0') throw Error('Foto riservata o senza licenza aperta')
mkdirSync(cache, { recursive: true })
const path = new URL(id + '-3840.jpg', cache)
if (!existsSync(path)) {
  const r = await fetch(foto.immagine.replace(/\/\d+px-/, '/3840px-'), { headers: { 'User-Agent': 'cosenza3d-texture/1.0' } })
  if (!r.ok) throw Error(r.status + ' ' + foto.immagine)
  writeFileSync(path, Buffer.from(await r.arrayBuffer()))
}
const bytes = readFileSync(path)
if (createHash('sha256').update(bytes).digest('hex') !== sha256) throw Error('Copia diversa da quella verificata')
const image = await loadImage(bytes), W = image.width, H = image.height, g = createCanvas(W, H).getContext('2d')
g.drawImage(image, 0, 0)
const px = g.getImageData(0, 0, W, H).data

// Zona di muro in luce e, dal suo angolo, i pezzi da evitare (fori, mattoni, ombre), in pixel della foto da 3840: x0, y0, x1, y1.
const zona = [1980, 1280, 3080, 2480], vani = [[0, 60, 200, 370], [350, 90, 385, 125], [240, 90, 270, 125], [745, 240, 770, 275], [215, 340, 240, 372], [470, 355, 495, 385], [740, 355, 765, 390], [200, 455, 225, 480], [475, 525, 555, 555],
  [625, 470, 875, 840], [155, 850, 185, 900], [955, 600, 985, 635], [970, 730, 1000, 755], [870, 680, 910, 715], [960, 945, 1030, 980], [970, 865, 1000, 890], [640, 860, 670, 880], [410, 1005, 430, 1045], [655, 1005, 685, 1040], [845, 1030, 870, 1065],
  [980, 1015, 1010, 1050], [0, 1030, 40, 1070], [175, 1035, 210, 1065], [0, 1080, 90, 1200], [300, 1080, 380, 1150], [270, 1140, 350, 1200], [655, 1140, 690, 1175], [600, 95, 720, 125], [545, 235, 590, 255], [940, 215, 1030, 310], [885, 0, 925, 20], [1085, 245, 1100, 385], [540, 0, 665, 55]].map(([a, b, c, d]) => [zona[0] + a, zona[1] + b, zona[0] + c, zona[1] + d])
const [zx0, zy0, zx1, zy1] = zona, w = zx1 - zx0, h = zy1 - zy0, src = new Float32Array(3 * w * h)
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let c = 0; c < 3; c++) src[3 * (j * w + i) + c] = px[4 * ((zy0 + j) * W + zx0 + i) + c]
// Luce pareggiata: ogni zona di 96 px prende la luminosità media del muro.
const P = 96, gw = Math.ceil(w / P), gh = Math.ceil(h / P), somma = new Float32Array(gw * gh), conta = new Float32Array(gw * gh)
const libero = (x, y, l) => vani.every(([a, b, c, d]) => zx0 + x + l <= a || zx0 + x >= c || zy0 + y + l <= b || zy0 + y >= d)
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (libero(i, j, 1)) { const t = Math.floor(j / P) * gw + Math.floor(i / P), p = 3 * (j * w + i); somma[t] += src[p] * .3 + src[p + 1] * .6 + src[p + 2] * .1; conta[t]++ }
const media = somma.reduce((a, b) => a + b) / conta.reduce((a, b) => a + b), luce = (i, j) => { const x = Math.min(gw - 1.001, Math.max(0, i / P - .5)), y = Math.min(gh - 1.001, Math.max(0, j / P - .5)), a = Math.floor(x), b = Math.floor(y), v = (c, d) => { const t = d * gw + c; return conta[t] > 200 ? somma[t] / conta[t] : media }; return (v(a, b) * (1 - x + a) + v(a + 1, b) * (x - a)) * (1 - y + b) + (v(a, b + 1) * (1 - x + a) + v(a + 1, b + 1) * (x - a)) * (y - b) }
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (media / luce(i, j)) ** .8; for (let c = 0; c < 3; c++) src[3 * (j * w + i) + c] *= k }

// Quilting: tasselli scelti dove combaciano con i vicini, cuciti lungo il taglio di minore differenza. La tavola si chiude su se stessa.
let seme = 41; const caso = () => { seme = (seme * 1103515245 + 12345) % 2147483648; return seme / 2147483648 }
const N = 1024, L = 176, S = 48, passo = N / 8, out = new Float32Array(3 * N * N), fatto = new Uint8Array(N * N), presi = [], m = v => ((v % N) + N) % N
for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) {
  const ox = q * passo, oy = r * passo
  let best = null, least = Infinity
  for (let k = 0; k < 2500; k++) {
    const x = Math.floor(caso() * (w - L)), y = Math.floor(caso() * (h - L))
    if (!libero(x, y, L)) continue
    let d = 0, n = 0
    for (let j = 0; j < L; j += 5) for (let i = 0; i < L; i += 5) { const t = m(oy + j) * N + m(ox + i); if (!fatto[t]) continue; for (let c = 0; c < 3; c++) d += (out[3 * t + c] - src[3 * ((y + j) * w + x + i) + c]) ** 2; n++ }
    // Ogni pietra si riconosce: un tassello già usato vale poco.
    d = (n ? d / n : 0) + presi.reduce((a, [u, v]) => a + 5000 * Math.max(0, 1 - Math.hypot(u - x, v - y) / 170), 0)
    if (d < least) { least = d; best = [x, y] }
  }
  presi.push(best)
  const [x, y] = best, diff = (i, j) => { const t = m(oy + j) * N + m(ox + i); if (!fatto[t]) return 0; let d = 0; for (let c = 0; c < 3; c++) d += (out[3 * t + c] - src[3 * ((y + j) * w + x + i) + c]) ** 2; return d }
  // Un taglio per ciascun lato già coperto: quota[lato][t] è a che profondità il nuovo tassello prende il posto del vecchio.
  const taglio = at => { const e = new Float32Array(L * S); for (let t = 0; t < L; t++) for (let i = 0; i < S; i++) e[t * S + i] = diff(...at(t, i)) + (t ? Math.min(...[-1, 0, 1].map(o => i + o < 0 || i + o >= S ? Infinity : e[(t - 1) * S + i + o])) : 0); let i = 0; for (let o = 1; o < S; o++) if (e[(L - 1) * S + o] < e[(L - 1) * S + i]) i = o; const via = new Int16Array(L); for (let t = L - 1; t >= 0; t--) { via[t] = i; if (t) { let b = i; for (const o of [-1, 1]) if (i + o >= 0 && i + o < S && e[(t - 1) * S + i + o] < e[(t - 1) * S + b]) b = i + o; i = b } } return via }
  const lati = [taglio((t, i) => [i, t]), taglio((t, i) => [t, i]), taglio((t, i) => [L - 1 - i, t]), taglio((t, i) => [t, L - 1 - i])]
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    const t = m(oy + j) * N + m(ox + i), v = fatto[t] ? Math.min(i - lati[0][j], j - lati[1][i], L - 1 - i - lati[2][j], L - 1 - j - lati[3][i]) : 9, k = Math.min(1, Math.max(0, (v + 2) / 4))
    for (let c = 0; c < 3; c++) out[3 * t + c] = out[3 * t + c] * (fatto[t] ? 1 - k : 0) + src[3 * ((y + j) * w + x + i) + c] * (fatto[t] ? k : 1)
    fatto[t] = 1
  }
}
const tela = createCanvas(N, N), d = tela.getContext('2d'), im = d.createImageData(N, N)
for (let i = 0; i < N * N; i++) { for (let c = 0; c < 3; c++) im.data[4 * i + c] = Math.min(255, out[3 * i + c] * 1.06); im.data[4 * i + 3] = 255 }
d.putImageData(im, 0, 0)
writeFileSync(new URL('public/data/duomo-pietrame.webp', root), tela.toBuffer('image/webp', 82))
if (process.argv[2]) writeFileSync(process.argv[2], tela.toBuffer('image/png'))
const somme = [0, 1, 2].map(c => { let s = 0; for (let i = 0; i < N * N; i++) s += out[3 * i + c]; return Math.round(s / N / N * 1.06) })
console.log('Tinta media', somme.join(', '), '· 1024 px coprono circa 8,4 m')
