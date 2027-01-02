// Contact sheets of the received photos with the outlines of the buildings in doubt and a small plan turned the way the phone looked. They stay on this computer.
import { createCanvas, loadImage } from '@napi-rs/canvas'

const ALTA = 620, COLONNE = 4, RIGHE = 2
export const COLORI = ['#5cc8ff', '#ff8a6b', '#ffd23f', '#8ee06b', '#ff8af0', '#b9a5ff', '#ffb347', '#4fe0c0']

const LATO = 230, DAVANTI = 78, DIETRO = 22, rad = Math.PI / 180

/** The houses around the phone, seen from above with the direction of the shot upwards. `intorno` is `{ posizione, azimut, fov, precisione, case: [{ ring, lettera }] }`. */
export function pianta(g, { posizione: [x, z], azimut, fov, precisione, case: case_ }, domande) {
  const scala = LATO / (DAVANTI + DIETRO), s = Math.sin(azimut * rad), c = Math.cos(azimut * rad)
  const p = ([a, b]) => { const e = a - x, n = z - b; return [LATO / 2 + (e * c - n * s) * scala, (DAVANTI - (e * s + n * c)) * scala] }
  const giro = punti => { g.beginPath(); punti.forEach(q => g.lineTo(...p(q))); g.closePath() }
  g.beginPath(); g.rect(0, 0, LATO, LATO); g.clip()
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, LATO, LATO)
  for (const { ring, lettera } of case_) {
    const n = lettera ? domande.findIndex(d => lettera.split(' ')[0] === d.lettera) : -1
    giro(ring); g.fillStyle = n < 0 ? '#c9c4b8' : COLORI[n % COLORI.length]; g.fill()
    g.lineWidth = 1; g.strokeStyle = '#555'; g.stroke()
  }
  const qui = p([x, z]), raggio = (DAVANTI + DIETRO) * 1.2 * scala
  g.beginPath(); g.moveTo(...qui); g.arc(...qui, raggio, (-90 - fov / 2) * rad, (-90 + fov / 2) * rad); g.closePath(); g.fillStyle = '#1665c033'; g.fill()
  g.beginPath(); g.arc(...qui, precisione * scala, 0, 7); g.strokeStyle = '#1665c0'; g.stroke()
  g.beginPath(); g.arc(...qui, 4, 0, 7); g.fillStyle = '#1665c0'; g.fill()
  g.font = 'bold 15px sans-serif'; g.fillStyle = '#000'
  for (const { ring, lettera } of case_) if (lettera) {
    // The part inside the plan: the middle of a large house may be outside.
    const dentro = ring.map(p).map(q => q.map(v => Math.min(LATO - 14, Math.max(4, v))))
    g.fillText(lettera, ...[0, 1].map(j => dentro.reduce((a, q) => a + q[j], 0) / dentro.length + 5 * j))
  }
}

/** `voci` are `{ nome, immagine, intorno, domande: [{ lettera, p, contorni }] }`. Gives one picture every eight photos. */
export async function provini(voci) {
  const fogli = []
  for (let i = 0; i < voci.length; i += COLONNE * RIGHE) {
    const foto = await Promise.all(voci.slice(i, i + COLONNE * RIGHE).map(async v => ({ ...v, img: await loadImage(v.immagine) })))
    const larga = Math.round(Math.max(...foto.map(f => ALTA * f.img.width / f.img.height))), c = createCanvas(COLONNE * (larga + 6), Math.ceil(foto.length / COLONNE) * (ALTA + 6)), g = c.getContext('2d')
    for (const [k, { img, nome, domande, intorno }] of foto.entries()) {
      const w = ALTA * img.width / img.height
      g.save()
      g.translate(k % COLONNE * (larga + 6), Math.floor(k / COLONNE) * (ALTA + 6))
      g.beginPath(); g.rect(0, 0, w, ALTA); g.clip()
      g.drawImage(img, 0, 0, w, ALTA)
      g.font = 'bold 17px sans-serif'
      const scrivi = (testo, x, y, colore) => { g.lineWidth = 4; g.strokeStyle = '#000'; g.strokeText(testo, x, y); g.fillStyle = colore; g.fillText(testo, x, y) }
      for (const [n, { lettera, p, contorni }] of domande.entries()) {
        const colore = COLORI[n % COLORI.length]
        g.lineWidth = 3; g.strokeStyle = colore
        for (const punti of contorni) {
          g.beginPath(); punti.forEach(([u, v]) => g.lineTo(u * w, v * ALTA)); g.closePath(); g.stroke()
          const [x, y] = [0, 1].map(j => punti.reduce((s, q) => s + Math.min(1, Math.max(0, q[j])), 0) / punti.length)
          scrivi(lettera, Math.min(w - 20, Math.max(4, x * w - 6)), Math.min(ALTA - 8, Math.max(44, y * ALTA)), colore)
        }
        scrivi(`${lettera} ${Math.round(p * 100)}%${contorni.length ? '' : ' (fuori)'}`, 6, 46 + 22 * n, colore)
      }
      g.fillStyle = '#000a'; g.fillRect(0, 0, w, 24)
      scrivi(nome, 6, 18, '#fff')
      g.translate(0, ALTA - LATO)
      pianta(g, intorno, domande)
      g.restore()
    }
    fogli.push(c.toBuffer('image/jpeg', 84))
  }
  return fogli
}
