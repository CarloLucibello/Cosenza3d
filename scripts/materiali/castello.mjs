// node scripts/materiali/castello.mjs [cartella per le tavole in PNG]
// Raddrizza le foto aperte del Castello: public/data/castello.webp (sei fronti), castello-muro.webp e castello-intonaco.webp (muri ripetuti).
// Le copie a 1280 px del catalogo non bastano: usa gli originali di Wikimedia Commons, scaricati una volta in .cache/castello/.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { applica, omografiaDaPosa } from '../facciate/geometria.mjs'
import { fotoRiservate } from './isolati.mjs'

const root = new URL('../../', import.meta.url), cache = new URL('.cache/castello/', root)
const catalogo = JSON.parse(readFileSync(new URL('docs/riferimenti/castello.json', root), 'utf8')).foto
const yaw = 11 * Math.PI / 180, mondo = (x, z) => [-78.62 + x * Math.cos(yaw) + z * Math.sin(yaw), 346.31 - x * Math.sin(yaw) + z * Math.cos(yaw)], corte = 384
const lerp = (a, b, t) => a + (b - a) * t, gradino = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u) }

/** Pose calcolate insieme su spigoli e aperture visti in più foto, con le quote del LiDAR. Vedi docs/castello.md. */
const foto = {
  nord: { id: 'castello-normanno-svevo-cosenza-138', file: '9/9f/Castello_Normanno-Svevo_Cosenza_138.jpg', sha256: 'bc8440bdcfff5a8f8d26c0655c15a13e5a2d28c9f2cbe798dfd2cd2e99292c38',
    camera: { pose: [-85.31, 382.22, 294.47, 192.44, 21.02], fov: 54.68, roll: -2.8 } },
  alto: { id: 'castello-corte-tetto', file: '5/59/Castello_Normanno-Svevo_Cosenza_120.jpg', sha256: '520900a34f784d0ccb3e31032cf6ff473e3fe1ea3a374b707867dac7e2f4ecb5',
    camera: { pose: [-84.39, 396.15, 371.53, 351.27, -10.68], fov: 38.02, roll: .75 } },
  fasce: { id: 'castello-fasce', file: '6/65/Castello_Normanno-Svevo_Cosenza_36.jpg', sha256: '98b5afb22b10166614d3155635d6d937581af1e587c03a0d74782b209f18267f',
    camera: { pose: [-75.75, 386.02, 357.38, 208.3, 6.76], fov: 54.65, roll: -2.8 } },
  // L'autore ha raddrizzato le verticali: il centro ottico è sotto il bordo della foto.
  torre: { id: 'castello-ottagono', file: 'b/b7/Cosenza_-_Castello_Normanno-Svevo_-_2.jpg', sha256: '61ac772eaf55899a9ae9f4f50115a9d9deceeaef0a2f22dc41a1464e718e02f4',
    camera: { pose: [-13.59, 362.55, 400.04, 306.49, 0], fov: 43.1, roll: 0, centro: [.5108, 1.0386] }, tinta: [.95, 1, 1.1] },
}
const { ids } = fotoRiservate()
mkdirSync(cache, { recursive: true })
for (const f of Object.values(foto)) {
  const path = new URL(f.file.split('/').pop(), cache)
  if (ids.has(f.id) || catalogo.find(({ id }) => id === f.id)?.licenza !== 'CC BY-SA 4.0') throw Error('Foto riservata o senza licenza aperta: ' + f.id)
  if (!existsSync(path)) {
    const r = await fetch('https://upload.wikimedia.org/wikipedia/commons/' + f.file, { headers: { 'User-Agent': 'cosenza3d-texture/1.0' } })
    if (!r.ok) throw Error(r.status + ' ' + f.file)
    writeFileSync(path, Buffer.from(await r.arrayBuffer()))
  }
  const bytes = readFileSync(path)
  if (createHash('sha256').update(bytes).digest('hex') !== f.sha256) throw Error('Originale diverso da quello verificato: ' + f.file)
  const image = await loadImage(bytes), g = createCanvas(image.width, image.height).getContext('2d')
  g.drawImage(image, 0, 0)
  Object.assign(f, { size: [image.width, image.height], pixel: g.getImageData(0, 0, image.width, image.height).data })
}

/** Average over the source pixels that one output pixel covers, so that a reduced wall keeps its stones without aliasing. */
function campione({ size: [W, H], pixel }, [x, y], raggio, out) {
  const r = Math.max(.5, raggio), x0 = Math.max(0, Math.round(x - r)), x1 = Math.min(W - 1, Math.max(x0, Math.round(x + r) - 1)), y0 = Math.max(0, Math.round(y - r)), y1 = Math.min(H - 1, Math.max(y0, Math.round(y + r) - 1))
  out[0] = out[1] = out[2] = 0
  let n = 0
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++, n++) for (let c = 0, p = 4 * (j * W + i); c < 3; c++) out[c] += pixel[p + c]
  if (n) for (let c = 0; c < 3; c++) out[c] /= n
  return n > 0
}

const L = 2048, A = 1024, tavola = new Float32Array(L * A * 4), rgb = [0, 0, 0]
const aNord = z => ({ da: mondo(0, z), a: mondo(-1, z) }), aSud = z => ({ da: mondo(0, z), a: mondo(1, z) })
/** Un muro nel riquadro della tavola, con due pixel di margine: `da` e `a` in metri locali, s verso destra per chi lo guarda. */
function riquadro([x, y, w, h], muro, [s0, s1, y0, y1], scegli) {
  const viste = new Map()
  const H = f => viste.get(f) ?? viste.set(f, omografiaDaPosa(f.camera, f.size, muro)).get(f)
  for (let j = -2; j < h + 2; j++) for (let i = -2; i < w + 2; i++) {
    const s = lerp(s0, s1, Math.min(1, Math.max(0, (i + .5) / w))), q = lerp(y1, y0, Math.min(1, Math.max(0, (j + .5) / h))), n = 4 * ((y + j) * L + x + i)
    let peso = 0
    for (const [t, v, f, k] of scegli(s, q)) if (k > 1e-4) {
      const p = applica(H(f), [t, corte + v]), d = applica(H(f), [t + (s1 - s0) / w, corte + v])
      if (!campione(f, p, Math.hypot(d[0] - p[0], d[1] - p[1]) / 2, rgb)) continue
      for (let c = 0; c < 3; c++) tavola[n + c] += k * rgb[c] * (f.tinta?.[c] ?? 1)
      peso += k
    }
    for (let c = 0; c < 3; c++) tavola[n + c] /= peso || 1
    tavola[n + 3] = 255
  }
}
const { nord, alto, fasce, torre } = foto

export const riquadri = {
  nord: [[4, 4, 948, 528], aNord(-35.6), [.9, 24.6, -.6, 12.6]],
  corte: [[960, 4, 1038, 520], aSud(-12.9), [-22.6, 3.35, 0, 13]],
  torre: [[4, 540, 358, 480], aNord(-36.63), [-7.9, 1.05, -.9, 11.1]],
  rudere: [[370, 540, 1182, 438], aNord(18.4), [1.05, 20.75, -.1, 7.2]],
  ottagonoE: [[1560, 540, 212, 480], { da: mondo(22.8, 38.9), a: mondo(22.9, 33.7) }, [0, 5.2, -1.6, 10.2]],
  ottagonoSE: [[1780, 540, 174, 480], { da: mondo(19.4, 41.5), a: mondo(22.8, 38.9) }, [0, 4.28, -1.6, 10.2]],
}
// La passerella copre il piede del corpo ovest: al suo posto il muro più in alto, ribaltato e spostato di lato dalla feritoia. Oltre il bordo della foto, il muro accanto.
riquadro(...riquadri.nord, (s, q) => {
  const piede = 3.1 + .06 * (s - 12.4), coperto = gradino(12.1, 12.35, s) * (1 - gradino(piede - .2, piede + .2, q)), lato = gradino(16.4, 17.2, s) * (1 - gradino(19.6, 20.4, s))
  const oltre = gradino(22.1, 22.5, s), su = 6.7 - q, falda = q + .84 * gradino(6, 8, q)
  return [[s, q, (1 - coperto) * (1 - oltre)], [s - 2.8, falda, (1 - coperto) * oltre], [s, su, coperto * (1 - lato) * (1 - oltre)], [s - 4, su, coperto * lato], [s - 2.8, su, coperto * oltre]].map(([t, v, k]) => [t, v, nord, k])
})
// A sinistra la foto finisce prima dello spigolo: la striscia di muro libera fra le finestre.
riquadro(...riquadri.torre, (s, q) => {
  const bordo = -7.75 + .13 * (11 - q), fuori = 1 - gradino(bordo, bordo + .25, s)
  return [[s, q, nord, 1 - fuori], [s + 3.5, q, nord, fuori]]
})
// L'albero e la pergola coprono due pezzi di muro: il muro libero fra il portale e la finestra, e quello più in alto.
riquadro(...riquadri.corte, (s, q) => {
  const chioma = gradino(-5.5, -5.2, s) * (1 - gradino(5.6, 5.9, q)), pergola = (1 - gradino(-17.6, -17.3, s)) * (1 - gradino(1, 1.25, q))
  return [[s, q, alto, (1 - chioma) * (1 - pergola)], [-13.4 + (s + 5.5) % 3.5, q, alto, chioma], [s < -19 ? s + 3 : s + 1.5, q + 2.2, alto, pergola]]
})
riquadro(...riquadri.rudere, (s, q) => {
  const cassetta = (1 - gradino(1.95, 2.05, s)) * (1 - gradino(1.95, 2.05, q))
  return [[s, q, fasce, 1 - cassetta], [s + .92, q, fasce, cassetta]]
})

// Lo spigolo est sporge meno della sagoma di 35 cm, e un faretto copre il piede. La foto è di fine pomeriggio: si toglie una parte del rosso del sole.
riquadro(...riquadri.ottagonoE, (s, q) => { const t = s * 4.83 / 5.2, faro = gradino(4.1, 4.3, t) * (1 - gradino(-.7, -.5, q)), y = Math.min(q, 9.52); return [[t, y, torre, 1 - faro], [t - 1.3, y, torre, faro]] })
riquadro(...riquadri.ottagonoSE, (s, q) => [[s, Math.min(q, 9.75), torre, 1]])

/** Un pezzo di muro senza salti ai bordi, `metri` di larghezza e altezza: si toglie la luce larga, poi ogni lato si cuce lungo la linea dove i due lembi si somigliano di più. */
function ripetuto(f, muro, [W, A], metri, [s0, y0], scegli) {
  const ox = Math.round(W * .16), oy = Math.round(A * .16), w = W + ox, h = A + oy, H = omografiaDaPosa(f.camera, f.size, muro), m = new Float32Array(w * h * 3), px = metri / W
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const s = s0 + (i + .5) * px, q = y0 - (j + .5) * px
    for (const [t, k] of scegli(s, q)) if (k > 0) {
      const p = applica(H, [t, corte + q]), d = applica(H, [t + px, corte + q])
      campione(f, p, Math.hypot(d[0] - p[0], d[1] - p[1]) / 2, rgb)
      for (let c = 0; c < 3; c++) m[3 * (j * w + i) + c] += k * rgb[c]
    }
  }
  const luce = (a, w, h) => {
    const passo = 16, gw = Math.ceil(w / passo), gh = Math.ceil(h / passo), g = new Float32Array(gw * gh), k = new Float32Array(gw * gh)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = Math.floor(j / passo) * gw + Math.floor(i / passo), p = 3 * (j * w + i); g[t] += .3 * a[p] + .6 * a[p + 1] + .1 * a[p + 2]; k[t]++ }
    const media = g.reduce((s, v) => s + v) / (w * h), r = 5, blur = new Float32Array(gw * gh)
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      let s = 0, q = 0
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const a = Math.min(gw - 1, Math.max(0, i + x)), b = Math.min(gh - 1, Math.max(0, j + y)), e = Math.exp(-(x * x + y * y) / 12); s += e * g[b * gw + a] / k[b * gw + a]; q += e }
      blur[j * gw + i] = s / q / media
    }
    return (i, j) => {
      const x = Math.min(gw - 1.001, Math.max(0, i / passo - .5)), y = Math.min(gh - 1.001, Math.max(0, j / passo - .5)), a = Math.floor(x), b = Math.floor(y)
      return lerp(lerp(blur[b * gw + a], blur[b * gw + a + 1], x - a), lerp(blur[(b + 1) * gw + a], blur[(b + 1) * gw + a + 1], x - a), y - b)
    }
  }
  const piatta = luce(m, w, h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = 1 / piatta(i, j); for (let c = 0; c < 3; c++) m[3 * (j * w + i) + c] *= k }
  // Cucitura: `at(t, i)` è il punto a distanza i dal bordo, `t` corre lungo il bordo.
  const cuci = (lungo, o, at, lontano) => {
    const e = new Float32Array(lungo * o)
    for (let t = 0; t < lungo; t++) for (let i = 0; i < o; i++) {
      let d = 0
      for (let c = 0; c < 3; c++) d += (m[at(t, i) + c] - m[lontano(t, i) + c]) ** 2
      e[t * o + i] = d + (t ? Math.min(...[-1, 0, 1].map(q => i + q < 0 || i + q >= o ? Infinity : e[(t - 1) * o + i + q])) : 0)
    }
    let i = e.subarray((lungo - 1) * o).indexOf(Math.min(...e.subarray((lungo - 1) * o)))
    for (let t = lungo - 1; t >= 0; t--) {
      for (let q = 0; q < o; q++) { const k = gradino(i - 2, i + 2, q); for (let c = 0; c < 3; c++) m[at(t, q) + c] = lerp(m[lontano(t, q) + c], m[at(t, q) + c], k) }
      if (t) { const vicini = [-1, 0, 1].filter(q => i + q >= 0 && i + q < o); i += vicini.reduce((a, q) => e[(t - 1) * o + i + q] < e[(t - 1) * o + i + a] ? q : a) }
    }
  }
  cuci(h, ox, (t, i) => 3 * (t * w + i), (t, i) => 3 * (t * w + i + W))
  cuci(w, oy, (t, i) => 3 * (i * w + t), (t, i) => 3 * ((i + A) * w + t))
  const out = new Float32Array(W * A * 4)
  for (let j = 0; j < A; j++) for (let i = 0; i < W; i++) { for (let c = 0; c < 3; c++) out[4 * (j * W + i) + c] = m[3 * (j * w + i) + c]; out[4 * (j * W + i) + 3] = 255 }
  return out
}

function salva(nome, dati, w, h, qualita) {
  const canvas = createCanvas(w, h), g = canvas.getContext('2d'), image = g.createImageData(w, h)
  image.data.set(dati)
  g.putImageData(image, 0, 0)
  const bytes = canvas.toBuffer('image/webp', qualita)
  writeFileSync(new URL('public/data/' + nome + '.webp', root), bytes)
  if (process.argv[2]) writeFileSync(process.argv[2] + '/' + nome + '.png', canvas.toBuffer('image/png'))
  const media = [0, 1, 2].map(c => Math.round(dati.reduce((s, v, i) => i % 4 === c ? s + v : s, 0) / (w * h)))
  console.log(nome, w + '×' + h, Math.round(bytes.length / 1000) + ' kB', 'media', media.join(' '))
}
salva('castello', tavola, L, A, 86)
// Corpo ovest a nord, con la feritoia coperta dal muro accanto.
salva('castello-muro', ripetuto(nord, aNord(-35.6), [1024, 1024], 5, [13.35, 9.2], (s, q) => { const k = gradino(17.4, 17.7, s) * (1 - gradino(7, 7.3, q)); return [[s, 1 - k], [s - 2.9, k]] }), 1024, 1024, 84)
// Muro della corte sopra il portale.
salva('castello-intonaco', ripetuto(alto, aSud(-12.9), [1024, 448], 8, [-19.9, 9], s => [[s, 1]]), 1024, 448, 84)
