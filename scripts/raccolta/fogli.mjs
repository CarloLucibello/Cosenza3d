// The sheets to read the received photos: each photo beside the game from the same spot, with the same letter on the same wall, and a small plan.
// They hold private photos and stay on this computer.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { citta, muroDi } from '../facciate/citta.mjs'
import { parete } from '../facciate/geometria.mjs'
import { lati } from '../regia/vie.mjs'
import { azimutVero, profili } from '../serie/inquadrati.mjs'
import { COLORI, pianta } from './provini.mjs'

/** A wall is asked about when this share of the plausible cameras sees it: the reader tells whether it is really there. */
const VISTO = { p: .3, celle: 12, quadro: .01, massimo: 9 }
const ALTA = 760, LARGA = 230, PER_FOGLIO = 4, ATTORNO = 35
const numero = n => n.toLocaleString('it-IT', { maximumFractionDigits: 1 })

/** The walls of a photo with their letter, the most evident first. Without a compass there are none: what such a photo shows goes in `altro`. */
export function daChiedere(scatto, esito, tutta = { ...citta(), muroDi }) {
  const vista = profili(scatto, tutta), linee = new Map(vista?.muri.map(m => [m.id + '/' + m.lato, m.punti]))
  const muri = (esito?.palazzi ?? []).flatMap(b => b.lati.filter(l => l.p >= VISTO.p && l.celle >= VISTO.celle && l.quadro >= VISTO.quadro).map(l => ({ ...l, sagoma: b.sagoma, vista: b.vista, chiave: b.sagoma + '/' + l.lato })))
    .sort((a, b) => b.p * b.quadro - a.p * a.quadro).slice(0, VISTO.massimo)
  return { camera: vista?.camera ?? null, attorno: vista ? muriAttorno(vista.camera, tutta) : [], muri: muri.map((m, i) => ({ ...m, lettera: String.fromCharCode(65 + i), contorno: linee.get(m.chiave) ?? null })) }
}

const ROSA = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']
/** The walls around a photo as `chiave · metri · verso · distanza`, for when it shows one that has no letter: the phone may be wrong by more than it says. */
function muriAttorno({ pose: [x, , z] }, { edifici }) {
  return edifici.filter(b => b.ring.some(p => Math.hypot(p[0] - x, p[1] - z) < ATTORNO)).flatMap(b => lati(b).map(l => ({ ...l, b, d: Math.hypot(l.centro[0] - x, l.centro[1] - z) }))).filter(l => l.d < ATTORNO).sort((a, b) => a.d - b.d)
    .map(({ b, lato, lunghezza, normale, d }) => { const m = muroDi(b, lato); return `${b.id}/${lato} · ${numero(lunghezza)} × ${numero(m.alto - m.basso)} m · guarda ${ROSA[(Math.round(Math.atan2(normale[0], -normale[1]) / (Math.PI / 4)) + 8) % 8]} · a ${Math.round(d)} m` })
}

/** The game from the cameras of these photos, where there is a build. */
export async function catture(voci, dist, dove) {
  if (!existsSync(join(dist, 'gioca.html'))) return
  process.env.DIST = dist
  const { captureViews } = await import('../views.mjs'), viste = voci.filter(v => v.camera && !existsSync(join(dove, v.file + '.jpg')))
  if (viste.length) await captureViews(dove, viste.map(({ file, camera: { pose, fov, size: [w, h] } }) => [file, { pose, fov, size: [Math.round(ALTA * w / h), ALTA] }]), { photographic: true })
}

function traccia(g, contorno, lettera, colore, w) {
  if (!contorno) return
  g.beginPath(); contorno.forEach(([u, v]) => g.lineTo(u * w, v * ALTA)); g.closePath()
  g.lineWidth = 2; g.strokeStyle = colore; g.stroke()
  const [x, y] = [0, 1].map(j => contorno.reduce((s, q) => s + Math.min(1, Math.max(0, q[j])), 0) / contorno.length)
  scrivi(g, lettera, Math.min(w - 20, Math.max(4, x * w - 6)), Math.min(ALTA - 8, Math.max(44, y * ALTA)), colore, 20)
}
function scrivi(g, testo, x, y, colore, corpo = 14) {
  g.font = `bold ${corpo}px sans-serif`; g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(testo, x, y); g.fillStyle = colore; g.fillText(testo, x, y)
}

/**
 * Strips `photo | before | after`, two a row, for whoever judges a change. `voci` are `{ nome, immagini: [photo, before, after] }`. `uguali` names the
 * photos where the game did not change: whoever says that a thing is done there has not seen it.
 */
export async function strisce(voci, alta = 620) {
  const righe = [], uguali = [], pixel = (img, w, h) => { const g = createCanvas(w, h).getContext('2d'); g.drawImage(img, 0, 0, w, h); return g.getImageData(0, 0, w, h).data }
  for (const { nome, immagini } of voci) {
    const [foto, prima, dopo] = await Promise.all(immagini.map(f => loadImage(f))), w = Math.round(alta * foto.width / foto.height), c = createCanvas(3 * w + 8, alta), g = c.getContext('2d')
    for (const [i, img] of [foto, prima, dopo].entries()) g.drawImage(img, i * (w + 4), 0, w, alta)
    scrivi(g, nome, 6, 20, '#fff', 17)
    const [a, b] = [prima, dopo].map(img => pixel(img, 180, 320))
    let cambiati = 0
    for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 20) cambiati++
    if (cambiati < 30) uguali.push(nome)
    righe.push(c)
  }
  const fogli = []
  for (let i = 0; i < righe.length; i += 2) {
    const due = righe.slice(i, i + 2), c = createCanvas(due.reduce((s, r) => s + r.width + 12, -12), alta), g = c.getContext('2d')
    due.reduce((x, r) => { g.drawImage(r, x, 0); return x + r.width + 12 }, 0)
    fogli.push(c.toBuffer('image/jpeg', 86))
  }
  return { fogli, uguali }
}

/** `voci` are `{ nome, immagine, gioco, scatto, camera, muri }`, `descrivi(chiave)` tells in a few words what the game draws on a wall. */
export async function fogli(voci, descrivi) {
  const { edifici } = citta(), out = []
  for (let i = 0; i < voci.length; i += PER_FOGLIO) {
    const blocchi = await Promise.all(voci.slice(i, i + PER_FOGLIO).map(async v => {
      const foto = await loadImage(v.immagine), gioco = v.gioco && existsSync(v.gioco) ? await loadImage(v.gioco) : null, w = Math.round(ALTA * foto.width / foto.height)
      const c = createCanvas(w * (gioco ? 2 : 1) + LARGA + 8, ALTA), g = c.getContext('2d')
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
      for (const [k, img] of [foto, gioco].filter(Boolean).entries()) {
        g.save(); g.translate(k * w, 0); g.beginPath(); g.rect(0, 0, w, ALTA); g.clip(); g.drawImage(img, 0, 0, w, ALTA)
        v.muri.forEach((m, n) => traccia(g, m.contorno, m.lettera, COLORI[n % COLORI.length], w))
        g.restore()
      }
      scrivi(g, v.nome, 6, 20, '#fff', 17)
      g.save(); g.translate(c.width - LARGA - 4, 0)
      if (v.camera) {
        const { pose: [x, , z], fov, size: [fw, fh] } = v.camera, lettere = new Map([...Map.groupBy(v.muri, m => m.sagoma)].map(([sagoma, suoi]) => [sagoma, suoi.map(m => m.lettera).join(' ')]))
        g.save()
        pianta(g, { posizione: [x, z], azimut: azimutVero(v.scatto), fov: 2 * Math.atan(Math.tan(fov * Math.PI / 360) * fw / fh) * 180 / Math.PI, precisione: v.scatto.precisione ?? 15,
          case: edifici.filter(b => b.ring.some(p => Math.hypot(p[0] - x, p[1] - z) < 130)).map(b => ({ ring: b.ring, lettera: lettere.get(b.id) })) }, v.muri)
        g.restore()
      }
      v.muri.forEach((m, n) => {
        const muro = muroDi(edifici.find(b => b.id === m.sagoma), m.lato), y = LARGA + 24 + n * 52
        scrivi(g, `${m.lettera} ${Math.round(m.p * 100)}% · ${numero(parete(muro).lunghezza)} × ${numero(muro.alto - muro.basso)} m`, 2, y, COLORI[n % COLORI.length])
        g.font = '12px sans-serif'; g.fillStyle = '#222'
        g.fillText(m.angolo > 55 ? `di scorcio, ${m.angolo}°` : `${m.angolo}° dal fronte`, 2, y + 15)
        g.fillText(descrivi(m.chiave), 2, y + 29, LARGA)
      })
      g.restore()
      return c
    }))
    const larga = Math.max(...blocchi.map(c => c.width)), righe = Math.ceil(blocchi.length / 2), c = createCanvas(Math.min(2, blocchi.length) * (larga + 6), righe * (ALTA + 6)), g = c.getContext('2d')
    blocchi.forEach((b, k) => g.drawImage(b, k % 2 * (larga + 6), Math.floor(k / 2) * (ALTA + 6)))
    out.push(c.toBuffer('image/jpeg', 86))
  }
  return out
}
