import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { city, contains } from '../../src/areas.ts'
import { openSite } from '../cantiere.mjs'
import { radice } from '../facciate/archivio.mjs'
import { citta, quotaTetto } from '../facciate/citta.mjs'
import { ottica } from '../facciate/geometria.mjs'
import { calcolaSezioni, datiSezioni, tratti } from '../regia/sezioni.mjs'
import { attraversa } from '../serie/viste.mjs'
import { valutaMisureSuolo } from './riscontri-suolo.mjs'

const trattiNoti = new Map(Object.entries(tratti).map(([nome, { da, a }]) => [nome.toLowerCase(), { nome, da, a }]))
const erroreTratto = 'Indica Piazza Loreto, Via Riccardo Misasi o xA,zA,xB,zB lungo l’asse della strada, in metri locali.'

export function asseSezioni(testo) {
  const nome = testo.trim(), noto = trattiNoti.get(nome.toLowerCase())
  if (noto) return noto
  const campi = nome.split(',').map(p => p.trim()), [x, z, u, v] = campi.map(Number)
  if (campi.length !== 4 || campi.some(p => !p) || ![x, z, u, v].every(Number.isFinite) ||
      !contains(city, x, z) || !contains(city, u, v) || Math.hypot(u - x, v - z) < 1) throw new Error(erroreTratto)
  return { nome: 'Tratto A–B', da: [x, z], a: [u, v] }
}

export function preparaSezioni(asse) {
  return { ...asse, ...calcolaSezioni(asse, datiSezioni(radice, citta().edifici)) }
}

/** Il terreno corretto e impacchettato insieme alla scena del gioco. */
export async function terrenoDellaBuild(build) {
  const folder = join(build, 'citta'), files = await readdir(folder)
  const indici = files.includes('indice-computer.json') ? ['indice-computer.json'] : files.filter(f => /^indice-[a-f\d]+\.json$/.test(f))
  for (const nome of indici) {
    const indice = JSON.parse(await readFile(join(folder, nome), 'utf8'))
    if (nome === 'indice-computer.json' || indice.pages?.length) {
      const site = await openSite(false)
      try {
        const { openSolids } = await site.load('/src/blocchi/collisioni.ts')
        return openSolids(gunzipSync(await readFile(join(folder, indice.files.collisioni)))).ground
      } finally { await site.close() }
    }
  }
  throw new Error('Indice della città per computer assente in ' + folder)
}

/** Taglia prima di dividere per la profondità, anche quando un estremo è dietro la camera. */
function taglia(a, b, [w, h]) {
  let ingresso = 0, uscita = 1
  const piani = ([x, y, d]) => [d - .01, x, w * d - x, y, h * d - y]
  const q = piani(b)
  for (const [i, p] of piani(a).entries()) {
    if (p < 0 && q[i] < 0) return null
    if (p < 0) ingresso = Math.max(ingresso, p / (p - q[i]))
    if (q[i] < 0) uscita = Math.min(uscita, p / (p - q[i]))
  }
  if (ingresso > uscita) return null
  return [ingresso, uscita].map(t => pixel(a.map((p, i) => p + t * (b[i] - p))))
}

const pixel = ([x, y, d]) => [x / d, y / d]
const colori = {
  carreggiata: { colore: '#43dfff', nome: 'Bordo carreggiata' },
  cordolo: { colore: '#ffea5a', nome: 'Sommità cordolo' },
  marciapiede: { colore: '#ff9c53', nome: 'Interno marciapiede' },
  muro: { colore: '#f685ea', nome: 'Base del muro' },
}

export function visibileDallaCamera({ da, a, limite }, { pose: [x, y, z] }, terreno, edifici) {
  const estensione = [x, z].map((p, i) => [Math.min(p, da[i] - limite, a[i] - limite), Math.max(p, da[i] + limite, a[i] + limite)])
  const sagome = []
  for (const b of edifici) {
    if (b.holes?.length) continue
    const ingombro = [0, 1].map(i => {
      const valori = b.ring.map(p => p[i])
      return [Math.min(...valori), Math.max(...valori)]
    })
    if (ingombro.some(([min, max], i) => max < estensione[i][0] || min > estensione[i][1])) continue
    const alto = Math.min(...b.ring.map(p => b.roof ? quotaTetto(b, p) : terreno(...p) + b.h))
    sagome.push({ ring: b.ring, ingombro, alto })
  }
  return ([u, v, w]) => {
    const d = Math.hypot(u - x, w - z)
    if (d < .2) return true
    // Il punto al piede del proprio muro può cadere appena dentro dopo l’arrotondamento dello scarto.
    const fine = [u - .1 * (u - x) / d, w - .1 * (w - z) / d], inizio = [x, z]
    return !sagome.some(({ ring, ingombro, alto }) => Math.max(y, v) < alto &&
      ingombro.every(([min, max], i) => Math.min(inizio[i], fine[i]) < max && Math.max(inizio[i], fine[i]) > min) &&
      attraversa(inizio, fine, ring))
  }
}

export function sezioniInFoto(tratto, camera, size, terreno, visibile = () => true) {
  const { da, a, sezioni } = tratto
  const [dx, dz] = a.map((v, i) => v - da[i]), lunghezza = Math.hypot(dx, dz), ux = dx / lunghezza, uz = dz / lunghezza
  const { centro, matrice } = ottica(camera, size)
  return sezioni.map(({ metro, carreggiata, sinistra, destra }, indice) => {
    const s = indice === sezioni.length - 1 ? lunghezza : metro, x = da[0] + ux * s, z = da[1] + uz * s
    const segni = [], segmenti = []
    const punto = (scarto, rialzo = 0) => {
      const u = x - uz * scarto, v = z + ux * scarto, y = terreno(u, v) + rialzo
      return { mondo: [u, y, v], coord: matrice([u - centro[0], y - centro[1], v - centro[2]]) }
    }
    const segno = (tipo, lato, { mondo, coord: p }, muro) => {
      const inCampo = p[2] >= .01 && p[0] >= 0 && p[0] <= size[0] * p[2] && p[1] >= 0 && p[1] <= size[1] * p[2]
      if (inCampo && visibile(mondo)) segni.push({ tipo, lato, mondo, pixel: pixel(p), ...muro && { muro } })
    }
    const unisci = (tipo, p, q) => {
      const xy = taglia(p.coord, q.coord, size)
      if (xy && visibile(p.mondo) && visibile(q.mondo) && visibile(p.mondo.map((v, i) => (v + q.mondo[i]) / 2))) {
        segmenti.push({ tipo, pixel: xy })
      }
    }
    for (const [nome, lato] of Object.entries({ sinistra, destra })) {
      if (!lato) continue
      const rialzo = (lato.rialzoCm ?? 0) / 100
      if (lato.cordolo !== undefined) {
        const base = punto(lato.cordolo), sommo = punto(lato.cordolo, rialzo)
        segno('carreggiata', nome, base)
        segno('cordolo', nome, sommo)
        if (rialzo > 0) unisci('cordolo', base, sommo)
        if (lato.marciapiede !== undefined) {
          const interno = punto(lato.interno, rialzo)
          segno('marciapiede', nome, interno)
          unisci('marciapiede', sommo, interno)
        }
      }
      if (lato.muro) segno('muro', nome, punto(lato.muro.scarto, lato.filoMuro ? rialzo : 0), lato.muro)
    }
    if (carreggiata !== undefined) unisci('carreggiata', punto(sinistra.cordolo), punto(destra.cordolo))
    return { metro, segni, segmenti }
  }).filter(({ segni, segmenti }) => segni.length || segmenti.length)
}

/** Una tavola a parte mantiene leggibili le misure verticali già presenti nel giro. */
export async function tavolaSezioni({ id, camera, fronti }, sorgente, out, tratto, ground, { scheda, scala, tolleranzaM } = {}) {
  const sorgenteMisurata = fronti[0].foto.size, foto = await loadImage(await readFile(sorgente))
  const size = [foto.width, foto.height]
  if (sorgenteMisurata.some((v, i) => v !== size[i])) {
    const motivo = 'Dimensioni diverse dalla foto della posa.'
    return { motivo, ...scheda && { misure: valutaMisureSuolo(scheda, fronti[0], [], { scala, motivo }) } }
  }
  const k = Math.min(1, 960 / Math.max(foto.width, foto.height)), w = Math.round(foto.width * k), h = Math.round(foto.height * k)
  const nellaTavola = ([x, y]) => [x * w / foto.width, y * h / foto.height]
  const visibile = visibileDallaCamera(tratto, camera, ground, citta().edifici)
  const sezioni = sezioniInFoto(tratto, camera, size, ground, visibile)
  const misure = scheda && valutaMisureSuolo(scheda, fronti[0], sezioni, { scala, tolleranzaM })
  if (!sezioni.length) return { motivo: 'Le sezioni mancano, sono fuori campo o restano dietro le sagome.', ...misure && { misure } }

  const banda = 35, gap = 8, offset = w + gap, canvas = createCanvas(offset + w, h + 2 * banda), ctx = canvas.getContext('2d')
  ctx.fillStyle = '#171a20'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(foto, 0, banda, w, h)
  ctx.drawImage(foto, offset, banda, w, h)
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 16px sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText('Foto · ' + id, 9, banda / 2, w - 18)
  const titolo = 'Sezioni del modello · ' + tratto.nome + (scheda ? ' · Cerchi bianchi sulle annotazioni' : '')
  ctx.fillText(titolo, offset + 9, banda / 2, w - 18)
  for (const [i, { colore, nome }] of Object.values(colori).entries()) {
    const x = 9 + i * canvas.width / 4
    ctx.fillStyle = colore
    ctx.fillRect(x, h + banda * 1.5 - 4, 8, 8)
    ctx.fillStyle = '#fff'
    ctx.font = '14px sans-serif'
    ctx.fillText(nome, x + 13, h + banda * 1.5, canvas.width / 4 - 22)
  }
  ctx.save()
  ctx.translate(offset, banda)
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()
  for (const { segmenti } of sezioni) for (const { tipo, pixel: [p, q] } of segmenti) {
    ctx.beginPath()
    ctx.moveTo(...nellaTavola(p))
    ctx.lineTo(...nellaTavola(q))
    ctx.strokeStyle = '#191922'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.strokeStyle = colori[tipo].colore
    ctx.lineWidth = 1.3
    ctx.stroke()
  }
  const etichette = []
  for (const { metro, segni } of sezioni) {
    for (const { tipo, pixel } of segni) {
      const [x, y] = nellaTavola(pixel)
      ctx.beginPath()
      ctx.arc(x, y, 2.8, 0, 2 * Math.PI)
      ctx.strokeStyle = '#191922'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = colori[tipo].colore
      ctx.fill()
    }
    const primo = segni.find(s => s.tipo === 'carreggiata') ?? segni[0]
    if (!primo || metro % 5 !== 0) continue
    const [x, y] = nellaTavola(primo.pixel), testo = `${metro} m`
    if (!etichette.some(([u, v]) => Math.abs(x - u) < 52 && Math.abs(y - v) < 18)) {
      etichette.push([x, y])
      ctx.fillStyle = '#fff'
      ctx.strokeStyle = '#191922'
      ctx.font = 'bold 15px sans-serif'
      ctx.lineWidth = 3
      ctx.strokeText(testo, x + 5, y - 10)
      ctx.fillText(testo, x + 5, y - 10)
    }
  }
  const etichetteMisure = []
  for (const punto of misure?.punti ?? []) {
    if (!punto.proiettato) continue
    const [x, y] = nellaTavola(punto.pixel)
    ctx.beginPath()
    ctx.moveTo(...nellaTavola(punto.proiettato))
    ctx.lineTo(x, y)
    ctx.moveTo(x + 4, y)
    ctx.arc(x, y, 4, 0, 2 * Math.PI)
    ctx.strokeStyle = '#191922'
    ctx.lineWidth = 3.5
    ctx.stroke()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.font = 'bold 15px sans-serif'
    const larghezza = Math.min(110, ctx.measureText(punto.id).width), u = Math.min(w - larghezza - 3, x + 7)
    const v = [13, 30, 47, -15].map(dy => y + dy).find(v => v >= 8 && v <= h - 8 &&
      !etichetteMisure.some(e => Math.abs(e.v - v) < 16 && u < e.u + e.larghezza + 3 && e.u < u + larghezza + 3))
    if (v === undefined) continue
    etichetteMisure.push({ u, v, larghezza })
    ctx.fillStyle = '#fff'
    ctx.strokeStyle = '#191922'
    ctx.lineWidth = 3
    ctx.strokeText(punto.id, u, v, 110)
    ctx.fillText(punto.id, u, v, 110)
  }
  ctx.restore()
  const tavola = `${id}-sezioni.jpg`
  await writeFile(join(out, tavola), canvas.toBuffer('image/jpeg', 92))
  return { tavola, inCampo: sezioni.map(s => s.metro), ...misure && { misure } }
}
