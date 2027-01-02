// The buildings a photo shows, from the data of the phone alone: position, compass, tilt and lens. The image is never opened.
import { rad } from '../../src/geo.ts'
import { fieldOfView } from '../../src/site/ottica.ts'
import { ottica, parete } from '../facciate/geometria.mjs'
import { occupato, spigoli } from '#city3d/foto/spigoli'
import { muriVisti } from './viste.mjs'

/** Minimum share of plausible camera poses that see a building for cataloging (`sicuro`) or listing it as a candidate (`possibile`). */
export const SOGLIE = { sicuro: .5, possibile: .3, quadro: .02 }
/** Degrees from magnetic to true north in Cosenza in 2027. Phones give the magnetic one unless they say otherwise. */
export const DECLINAZIONE = 4.5
const POSE = 48, BUSSOLA = 9, OCCHIO = 1.6, FRONTALE = 35, ACCORDO = .6, RAGGIO = 340

/** Angle of view of the long side, without zoom: measured on the shots of the site, 16:9, and the usual one of a phone for the others. */
export function lente([w, h], focale35) {
  const exif = fieldOfView(focale35, w, h)
  if (exif) return exif
  const lungo = Math.max(w, h), foto = lungo / Math.min(w, h) > 1.6 ? { lato: 78, scarto: 3 } : { lato: 70, scarto: 6 }
  return { fov: 2 * Math.atan(Math.tan(foto.lato / 2 * rad) * h / lungo) / rad, scarto: foto.scarto }
}

export const azimutVero = ({ direzione, nord }) => direzione + (nord === 'T' ? 0 : DECLINAZIONE)

/** The camera as the phone describes it, null without position or direction. `posizione` is in the metres of the game. */
export function cameraTelefono({ posizione, direzione, nord, inclinazione, size, focale35 }, ground) {
  if (!posizione || !Number.isFinite(direzione)) return null
  const { x, z } = posizione
  return { pose: [x, ground(x, z) + OCCHIO, z, azimutVero({ direzione, nord }), inclinazione ?? 0], roll: 0, fov: lente(size, focale35).fov, size }
}

// Evenly spread and always the same: two readings of a photo agree.
const halton = (i, b) => { let f = 1, r = 0; for (; i; i = Math.floor(i / b)) { f /= b; r += f * (i % b) } return r }

function* plausibili(camera, precisione, chiuso, scarto) {
  const { pose: [x, y, z, azimut, inclinazione] } = camera, sigma = precisione / 1.51
  if (!chiuso([x, z])) yield camera
  for (let k = 2; k < POSE * 12; k++) {
    const r = sigma * Math.sqrt(-2 * Math.log(1 - halton(k, 2))), a = 2 * Math.PI * halton(k, 3)
    const px = x + r * Math.cos(a), pz = z + r * Math.sin(a)
    // Nobody takes the photo of a street from inside a house.
    if (chiuso([px, pz])) continue
    const giro = BUSSOLA * Math.sqrt(-2 * Math.log(1 - halton(k, 5))) * Math.cos(2 * Math.PI * halton(k, 7))
    yield { ...camera, pose: [px, y, pz, azimut + giro, inclinazione], fov: camera.fov + scarto * (2 * halton(k, 11) - 1) }
  }
}

/** A wall with the share of the frame it fills and the angle from straight on. */
function misura({ id, lato, basso, alto, celle }, camera, muro) {
  const { size: [w, h] } = camera, { pixel } = ottica(camera, camera.size), { lunghezza, punto, coordinate } = parete(muro)
  let area = 0, s = 0
  for (const [i, j] of celle) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => pixel(punto([u * lunghezza / 10, basso + v * (alto - basso) / 6])))
    s += (i + .5) * lunghezza / 10 / celle.length
    if (q.every(Boolean)) area += Math.abs(q.reduce((t, p, k) => { const r = q[(k + 1) % 4]; return t + p[0] * r[1] - r[0] * p[1] }, 0)) / 2
  }
  const c = coordinate(camera.pose)
  return { id, lato, lunghezza, griglia: celle, celle: celle.length, quadro: Math.min(1, area / w / h),
    angolo: Math.atan2(Math.abs(c.s - s), c.out) / rad, distanza: Math.hypot(c.s - s, c.out),
    angoloCentro: Math.atan2(c.s - lunghezza / 2, c.out) / rad }
}

/** The definitions of docs/riferimenti: a front is read nearly straight on, a corner view shows the side or the corner, a detail isolates few elements. */
function vistaDi(muri) {
  const quadro = muri.reduce((s, m) => s + m.quadro, 0), [primo] = muri
  if (muri.length === 1 && primo.celle < 24) return 'dettaglio'
  return primo.angolo <= FRONTALE && primo.quadro > .65 * quadro ? 'frontale' : 'scorcio'
}

function mediana(valori) {
  valori.sort((a, b) => a - b)
  const m = valori.length >> 1
  return (valori[m] + valori[(valori.length - 1) >> 1]) / 2
}

/**
 * Buildings in a photo, the most evident first: `p` is the share of plausible cameras that see it, `quadro` the share of the frame it fills,
 * `vista` is `incerta` when those cameras disagree. `lati` has the same measures for each wall. Null when the phone gave no position or direction.
 * The wall's `copertura` stores the signed median angle at its midpoint and one byte per cell (in column order) counting the cameras that see it.
 */
export function inquadrati(scatto, { edifici, ground, muroDi, piano = ground }) {
  const camera = cameraTelefono(scatto, piano)
  if (!camera) return null
  const { x, z } = scatto.posizione, entro = (lista, r) => lista.filter(b => b.ring.some(p => Math.hypot(p[0] - x, p[1] - z) < r))
  const vicini = entro(edifici, RAGGIO), attorno = entro(vicini, 120), perId = new Map(vicini.map(b => [b.id, b]))
  const modello = spigoli(vicini, ground, [x, z]), muri = new Map(), conti = new Map()
  const muro = (b, lato) => { const k = b.id + '/' + lato; if (!muri.has(k)) muri.set(k, muroDi(b, lato)); return muri.get(k) }
  let pose = 0
  for (const prova of plausibili(camera, scatto.precisione ?? 15, p => occupato(attorno, p), lente(scatto.size, scatto.focale35).scarto)) {
    if (pose === POSE) break
    pose++
    const [px, , pz] = prova.pose
    prova.pose[1] = piano(px, pz) + OCCHIO
    const visti = muriVisti(prova, { edifici: vicini, ground, muroDi: muro, modello }).map(m => misura(m, prova, muro(perId.get(m.id), m.lato)))
    for (const [id, suoi] of Map.groupBy(visti, m => m.id)) {
      suoi.sort((a, b) => b.quadro - a.quadro)
      const conto = conti.get(id) ?? { n: 0, quadro: 0, angolo: 0, distanza: 0, viste: {}, lati: new Map() }, vista = vistaDi(suoi)
      conti.set(id, conto)
      conto.n++
      conto.quadro += suoi.reduce((s, m) => s + m.quadro, 0)
      conto.angolo += suoi[0].angolo
      conto.distanza += suoi[0].distanza
      conto.viste[vista] = (conto.viste[vista] ?? 0) + 1
      for (const m of suoi) {
        const l = conto.lati.get(m.lato) ?? { n: 0, quadro: 0, angolo: 0, celle: 0, lunghezza: m.lunghezza, conteggi: Buffer.alloc(60), angoliCentro: [] }
        conto.lati.set(m.lato, l)
        l.n++
        for (const k of ['quadro', 'angolo', 'celle']) l[k] += m[k]
        for (const [i, j] of m.griglia) l.conteggi[i * 6 + j]++
        l.angoliCentro.push(m.angoloCentro)
      }
    }
  }
  const quota = (v, cifre) => +v.toFixed(cifre)
  return [...conti].map(([sagoma, { n, quadro, angolo, distanza, viste, lati }]) => {
    const [[vista, volte]] = Object.entries(viste).sort((a, b) => b[1] - a[1])
    return { sagoma, p: quota(n / pose, 2), quadro: quota(quadro / n, 3), angolo: Math.round(angolo / n), distanza: Math.round(distanza / n),
      vista: volte >= ACCORDO * n ? vista : 'incerta',
      lati: [...lati].sort(([, a], [, b]) => b.quadro - a.quadro).map(([lato, l]) => ({
        lato, p: quota(l.n / pose, 2), quadro: quota(l.quadro / l.n, 3), angolo: Math.round(l.angolo / l.n), celle: Math.round(l.celle / l.n), lunghezza: quota(l.lunghezza, 1),
        copertura: { pose, viste: l.n, celle: l.conteggi.toString('base64'), angolo: mediana(l.angoliCentro) },
      })) }
  }).filter(b => b.p >= SOGLIE.possibile && b.quadro >= SOGLIE.quadro).sort((a, b) => b.p * b.quadro - a.p * a.quadro)
}

/**
 * The camera of a photo and the outlines of the walls it sees, in fractions of the frame: an estimate to recognise them by, not a measure.
 * Null when the phone gave no position or direction.
 */
export function profili(scatto, { edifici, ground, muroDi, piano = ground }) {
  const camera = cameraTelefono(scatto, piano)
  if (!camera) return null
  const { x, z } = scatto.posizione, [w, h] = camera.size
  const entro = r => edifici.filter(b => b.ring.some(p => Math.hypot(p[0] - x, p[1] - z) < r)), vicini = entro(RAGGIO), attorno = entro(120)
  // Where the GPS fell inside a house nothing is in sight: the first plausible camera stands in the street.
  for (const prova of plausibili(camera, scatto.precisione ?? 15, p => occupato(attorno, p), 0)) { camera.pose = prova.pose; break }
  camera.pose[1] = piano(camera.pose[0], camera.pose[2]) + OCCHIO
  const { pixel } = ottica(camera, camera.size), muri = []
  for (const { id, lato, lunghezza } of muriVisti(camera, { edifici: vicini, ground, muroDi })) {
    const { basso, alto, ...muro } = muroDi(vicini.find(b => b.id === id), lato), { punto } = parete(muro)
    const giro = [[0, basso], [lunghezza, basso], [lunghezza, alto], [0, alto]], punti = giro.flatMap((a, i) => {
      const b = giro[(i + 1) % 4]
      // A wall that passes beside the camera has corners behind it: only the part in front is drawn.
      return Array.from({ length: 12 }, (_, k) => pixel(punto([0, 1].map(j => a[j] + (b[j] - a[j]) * k / 12)))).filter(p => p && Math.abs(p[0]) < 4 * w && Math.abs(p[1]) < 4 * h)
    })
    if (punti.length > 2) muri.push({ id, lato, punti: punti.map(([u, v]) => [+(u / w).toFixed(4), +(v / h).toFixed(4)]) })
  }
  return { camera, muri }
}

/** The same outlines by building, for these buildings. */
export function contorni(scatto, sagome, tutta) {
  const out = {}
  for (const { id, punti } of profili(scatto, tutta)?.muri ?? []) if (sagome.includes(id)) (out[id] ??= []).push(punti)
  return out
}
