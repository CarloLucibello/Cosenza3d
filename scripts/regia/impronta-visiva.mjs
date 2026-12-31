import { createCanvas, loadImage } from '@napi-rs/canvas'

const LATO = 512, MARGINE = 13, MIN_PUNTI = 18
const PAROLE = 6 // Coordinate a quarti di pixel, scala e 128 bit di luminanza.

// BRIEF with a fixed set of luminance comparisons. No pixels are stored in the fingerprint.
const campioni = (() => {
  let stato = 54017
  const offset = () => {
    stato = (Math.imul(1664525, stato) + 1013904223) >>> 0
    return (stato >>> 16) % 23 - 11
  }
  return Array.from({ length: 128 }, () => [offset(), offset(), offset(), offset()])
})()

function puntiDi(grigio, w, h, scala, punti) {
  const peso = new Float32Array(w * h)
  const dx = new Int16Array(w * h), dy = new Int16Array(w * h)
  for (let i = w; i < peso.length - w; i++) {
    dx[i] = grigio[i + 1] - grigio[i - 1]
    dy[i] = grigio[i + w] - grigio[i - w]
  }
  for (let y = MARGINE; y < h - MARGINE; y++) for (let x = MARGINE; x < w - MARGINE; x++) {
    const i = y * w + x
    let xx = 0, yy = 0, xy = 0
    for (let j = i - w - 1; j <= i + w - 1; j += w) for (let k = j; k <= j + 2; k++) {
      xx += dx[k] * dx[k]
      yy += dy[k] * dy[k]
      xy += dx[k] * dy[k]
    }
    // Harris corner response: sufficient gradient in both directions.
    peso[i] = xx * yy - xy * xy - .04 * (xx + yy) ** 2
  }
  const celle = Array.from({ length: 36 }, () => [])
  for (let y = MARGINE; y < h - MARGINE; y++) for (let x = MARGINE; x < w - MARGINE; x++) {
    const i = y * w + x, p = peso[i]
    if (p < 6e4 || p <= peso[i - 1] || p < peso[i + 1] || p <= peso[i - w] || p < peso[i + w]) continue
    celle[Math.floor(y * 6 / h) * 6 + Math.floor(x * 6 / w)].push({ x, y, p })
  }
  const media = i => (grigio[i] * 4 + grigio[i - 1] + grigio[i + 1] + grigio[i - w] + grigio[i + w]) / 8
  for (const cella of celle) {
    const scelti = []
    for (const { x, y } of cella.sort((a, b) => b.p - a.p)) {
      if (scelti.some(p => (p.x - x) ** 2 + (p.y - y) ** 2 < 36)) continue
      const segni = [0, 0, 0, 0], i = y * w + x
      for (const [j, [ax, ay, bx, by]] of campioni.entries())
        if (media(i + ax + ay * w) > media(i + bx + by * w)) segni[j >>> 5] |= 1 << (j & 31)
      punti.push(Math.round(x / scala * 4) + (Math.round(y / scala * 4) << 16), Math.round(scala * 1000), ...segni)
      scelti.push({ x, y })
      if (scelti.length === 4) break
    }
  }
}

export async function improntaVisiva(file) {
  const image = await loadImage(file), k = Math.min(1, LATO / Math.max(image.width, image.height))
  const w = Math.round(image.width * k), h = Math.round(image.height * k)
  const punti = [], tela = createCanvas(w, h), ctx = tela.getContext('2d')
  for (let s = 1; Math.min(w, h) * s >= 90 && s >= .36; s *= .86) {
    const ws = Math.round(w * s), hs = Math.round(h * s)
    ctx.drawImage(image, 0, 0, ws, hs)
    const { data } = ctx.getImageData(0, 0, ws, hs), grigio = new Uint8Array(ws * hs)
    for (let i = 0, j = 0; i < grigio.length; i++, j += 4) grigio[i] = (54 * data[j] + 183 * data[j + 1] + 19 * data[j + 2]) >>> 8
    puntiDi(grigio, ws, hs, s, punti)
  }
  return punti.length >= MIN_PUNTI * PAROLE ? { w, h, punti: Buffer.from(new Uint32Array(punti).buffer).toString('base64') } : null
}

const contaBit = v => {
  v -= (v >>> 1) & 0x55555555
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333)
  return ((((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24)
}

const coordinate = p => [(p & 65535) / 4, (p >>> 16) / 4]
const distanza = (a, b, i, j) => contaBit(a[i + 2] ^ b[j + 2]) + contaBit(a[i + 3] ^ b[j + 3]) +
  contaBit(a[i + 4] ^ b[j + 4]) + contaBit(a[i + 5] ^ b[j + 5])
const decodifica = ({ punti }) => {
  const b = Buffer.from(punti, 'base64')
  return new Uint32Array(b.buffer, b.byteOffset, b.byteLength / 4)
}
const chiavi = (d, i) => [d[i + 2], d[i + 3], d[i + 4], d[i + 5]].flatMap((v, k) =>
  [k * 131072 + (v & 16383), k * 131072 + 65536 + ((v >>> 16) & 16383)])

function indizi(dati) {
  const chiavi = new Set()
  for (let i = 0; i < dati.length; i += PAROLE) for (let j = 0; j < 4; j++) {
    const a = dati[i + 2 + j], b = dati[i + 2 + (j + 1) % 4]
    chiavi.add((a & 0xffff0000) | (b & 0xffff))
    chiavi.add((a << 16) | (b >>> 16))
  }
  return chiavi
}

/** Shortlist old shots sharing distinct parts of the fingerprints. Geometric checks still decide the match. */
export function suggerisciConfronti(nuove, archivio) {
  const indice = new Map(), possibili = nuove.map(() => [])
  for (const [i, n] of nuove.entries()) if (n.indice) for (const k of indizi(n.indice.punti)) {
    const lista = indice.get(k)
    if (lista) lista.push(i)
    else indice.set(k, [i])
  }
  if (!indice.size) return possibili
  for (const vecchia of archivio) {
    if (!vecchia.impronta) continue
    const voti = new Uint16Array(nuove.length)
    for (const k of indizi(decodifica(vecchia.impronta))) for (const i of indice.get(k) ?? []) voti[i]++
    for (const [i, n] of voti.entries()) if (n >= 20) possibili[i].push(vecchia)
  }
  return possibili
}

export function indiceVisivo(impronta) {
  if (!impronta) return null
  const dati = decodifica(impronta), indice = new Map(), codici = []
  for (let i = 0; i < dati.length; i += PAROLE) {
    const segni = chiavi(dati, i)
    codici.push(segni)
    for (const k of segni) {
      const lista = indice.get(k)
      if (lista) lista.push(i)
      else indice.set(k, [i])
    }
  }
  return { ...impronta, punti: dati, indice, chiavi: codici }
}

function abbinamenti(a, b) {
  const { punti: dati } = a, { punti: altri, indice } = b, abbinati = []
  for (let i = 0; i < dati.length; i += PAROLE) {
    const candidati = new Set(a.chiavi[i / PAROLE].flatMap(k => indice.get(k) ?? []))
    let primo, minimo = 20, secondo = 128
    for (const j of candidati) {
      const d = distanza(dati, altri, i, j)
      if (d < minimo) { secondo = minimo; minimo = d; primo = j }
      else if (d < secondo) secondo = d
    }
    if (primo !== undefined && minimo < secondo * .83) abbinati.push({
      a: coordinate(dati[i]), b: coordinate(altri[primo]), s: dati[i + 1] / altri[primo + 1], d: minimo,
    })
  }
  return abbinati.sort((a, b) => a.d - b.d)
}

const cella = ([x, y]) => Math.floor(y / 16) * 32 + Math.floor(x / 16)

function allinea(punti, a, b, riservata) {
  const scalaMin = riservata ? .42 : .55, scalaMax = riservata ? 2.4 : 1.82, areaMin = riservata ? .25 : .45
  let migliore = null
  for (const [i, p] of punti.slice(0, 40).entries()) for (const q of punti.slice(i + 1, 45)) {
    const x = q.a[0] - p.a[0], y = q.a[1] - p.a[1], r = x * x + y * y
    if (r < 60 ** 2) continue
    const s = ((q.b[0] - p.b[0]) * x + (q.b[1] - p.b[1]) * y) / r
    if (s < scalaMin || s > scalaMax) continue
    const dx = p.b[0] - s * p.a[0], dy = p.b[1] - s * p.a[1]
    const x0 = Math.max(dx, 0), x1 = Math.min(a.w * s + dx, b.w), y0 = Math.max(dy, 0), y1 = Math.min(a.h * s + dy, b.h)
    const areaA = a.w * a.h * s * s, areaB = b.w * b.h
    const areaComune = (x1 - x0) * (y1 - y0), comune = areaComune / Math.max(areaA, areaB)
    if (x1 <= x0 || y1 <= y0 || comune < areaMin) continue
    const celle = new Map()
    for (const p of punti) {
      const [x, y] = p.b
      if (Math.abs(s / p.s - 1) > .19 || Math.hypot(s * p.a[0] + dx - x, s * p.a[1] + dy - y) > 2.2) continue
      const k = cella(p.b)
      if (!celle.has(k)) celle.set(k, p)
    }
    const inlier = [...celle.values()]
    if (inlier.length < MIN_PUNTI || inlier.length <= (migliore?.inlier.length ?? 0)) continue
    const xs = inlier.map(p => p.b[0]), ys = inlier.map(p => p.b[1])
    if (Math.max(...xs) - Math.min(...xs) >= .56 * (x1 - x0) && Math.max(...ys) - Math.min(...ys) >= .56 * (y1 - y0)) {
      migliore = { inlier, sovrapposizione: comune, contenuta: areaComune / Math.min(areaA, areaB), x0, x1, y0, y1, dx, dy, s }
    }
  }
  return migliore
}

function ritaglioConcorde(punti, { inlier, x0, x1, y0, y1, dx, dy, s }) {
  const proietta = ([x, y]) => [s * x + dx, s * y + dy]
  const dentro = ([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1
  // In a crop, features outside the overlap have no counterpart.
  const comuni = punti.filter(p => dentro(p.b) && dentro(proietta(p.a)))
  const celle = new Set(comuni.map(p => cella(p.b)))
  if (inlier.length < .54 * celle.size) return false
  const quadranti = [0, 0, 0, 0]
  for (const { b: [x, y] } of inlier) quadranti[Number(x > (x0 + x1) / 2) + 2 * Number(y > (y0 + y1) / 2)]++
  if (quadranti.filter(n => n >= 3).length < 3) return false

  // Refine the transform proposed by two points on all the geometrically consistent matches.
  const centro = chiave => [0, 1].map(i => inlier.reduce((somma, p) => somma + p[chiave][i], 0) / inlier.length)
  const [ax, ay] = centro('a'), [bx, by] = centro('b')
  const centrati = inlier.map(({ a: [x, y], b: [u, v] }) => [x - ax, y - ay, u - bx, v - by])
  const prodotto = centrati.reduce((somma, [x, y, u, v]) => somma + x * u + y * v, 0)
  const quadrati = centrati.reduce((somma, [x, y]) => somma + x * x + y * y, 0)
  const scala = prodotto / quadrati
  const scarti = centrati.map(([x, y, u, v]) => Math.hypot(scala * x - u, scala * y - v) / Math.max(1, scala)).sort((a, b) => a - b)
  return scarti[Math.floor(scarti.length / 2)] <= 1.4
}

export function confrontoVisivo(a, b, { vicine = false, tempiDiversi = false, riservata = false } = {}) {
  if (!a || !b) return null
  const punti = abbinamenti(a, b)
  if (punti.length < MIN_PUNTI) return null
  const allineamento = allinea(punti, a, b, riservata)
  if (!allineamento) return null
  const { inlier, sovrapposizione, contenuta, s } = allineamento
  const mediana = inlier[Math.floor(inlier.length / 2)].d
  const quota = inlier.length / new Set(punti.map(p => cella(p.b))).size
  if (!tempiDiversi && s >= .55 && s <= 1.82 && sovrapposizione >= .45 && contenuta >= .94 && mediana <= 11 && quota >= .58) return 'copia'
  if (riservata && contenuta >= .97 && mediana <= 12 && ritaglioConcorde(punti, allineamento)) return 'copia'
  if (vicine && sovrapposizione >= .94 && mediana <= 13 && quota >= .52) return 'raffica'
  return null
}
