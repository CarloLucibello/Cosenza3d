import { ottica } from '../facciate/geometria.mjs'

const tipi = ['carreggiata', 'cordolo', 'marciapiede', 'muro']
const positivo = n => Number.isFinite(n) && n > 0
const scritto = t => typeof t === 'string' && t.trim().length > 0
const inFoto = ([x, y], [w, h]) => x >= 0 && x < w && y >= 0 && y < h

export function leggiMisureSuolo(dati, catalogo, riservate) {
  const valida = (condizione, campo) => {
    if (!condizione) throw new Error('Misure del suolo · ' + campo)
  }
  valida(dati && scritto(dati.asse) && positivo(dati.tolleranzaM), 'indica asse e tolleranzaM positiva.')
  const { asse, tolleranzaM, rilevazione, foto } = dati
  valida(rilevazione?.metodo === 'annotazione manuale su foto' && /^\d{4}-\d{2}-\d{2}$/.test(rilevazione?.data) &&
    !Number.isNaN(Date.parse(rilevazione.data)) && new Date(rilevazione.data).toISOString().slice(0, 10) === rilevazione.data,
  'indica data e metodo della rilevazione.')
  valida(Array.isArray(foto) && foto.length && new Set(foto.map(f => f?.id)).size === foto.length, 'indica una sola scheda per ogni foto.')
  const fonti = new Map(catalogo.map(f => [f.id, f]))
  const schede = foto.map(scheda => {
    const { id, sha256, marginePosaPx, punti } = scheda ?? {}
    const fonte = fonti.get(id)
    valida(fonte && /^[a-f\d]{64}$/.test(sha256) && fonte.sha256 === sha256, `ID o impronta di catalogo non corrispondenti (${id}).`)
    valida(!riservate.ids.has(id) && !riservate.digests.has(sha256), `foto riservata alla verifica (${id}).`)
    valida(positivo(marginePosaPx), `indica il margine di posa in pixel (${id}).`)
    valida(Array.isArray(punti) && punti.length && new Set(punti.map(p => p?.id)).size === punti.length, `indica punti con ID distinti (${id}).`)
    for (const p of punti) {
      valida(p && scritto(p.id) && scritto(p.riferimento) && Number.isFinite(p.metro) && p.metro >= 0 &&
        ['sinistra', 'destra'].includes(p.lato) && tipi.includes(p.tipo), `punto senza identificazione completa (${id} · ${p?.id}).`)
      valida(Array.isArray(p.pixel) && p.pixel.length === 2 && p.pixel.every(Number.isFinite) && positivo(p.marginePx),
        `indica pixel e margine di annotazione (${id} · ${p.id}).`)
      valida(p.tipo !== 'muro' || scritto(p.muro?.id) && Number.isInteger(p.muro?.lato) && p.muro.lato >= 0, `indica sagoma e lato del muro (${id} · ${p.id}).`)
      valida(p.rischio === undefined || scritto(p.rischio), `descrivi il rischio del punto (${id} · ${p.id}).`)
    }
    const { autore, data, tipoData, url, licenza, fonte: archivio } = fonte
    return { foto: { id, sha256, autore, data, tipoData, url, licenza, fonte: archivio }, marginePosaPx, punti }
  })
  return { asse, tolleranzaM, rilevazione, schede }
}

/** Proietta il quadrato d’incertezza sul piano orizzontale alla quota del bordo. */
export function scartoSuolo(view, modello, osservato, marginePx) {
  const [x, y, z] = view.centro, proiettato = view.pixel(modello)
  if (!proiettato) return null
  const scartoPx = Math.hypot(proiettato[0] - osservato[0], proiettato[1] - osservato[1])
  const sulPiano = pixel => {
    const [u, v, w] = view.raggio(pixel), t = (modello[1] - y) / v
    return t > 0 && Number.isFinite(t) ? [x + t * u, z + t * w] : null
  }
  const p = sulPiano(osservato), [u, v] = osservato, vertici = [-marginePx, marginePx].flatMap(a =>
    [-marginePx, marginePx].map(b => sulPiano([u + a, v + b])))
  if (!p || vertici.some(q => !q)) return { proiettato, scartoPx, motivo: 'I raggi d’incertezza sfiorano il piano orizzontale.' }
  const scartoXZ = [p[0] - modello[0], p[1] - modello[2]], scartoM = Math.hypot(...scartoXZ)
  const incertezzaM = Math.max(...vertici.map(([a, b]) => Math.hypot(a - p[0], b - p[1])))
  return { proiettato, scartoPx, scartoXZ, scartoM, incertezzaM, intervalloM: [Math.max(0, scartoM - incertezzaM), scartoM + incertezzaM] }
}

export function valutaMisureSuolo(scheda, fotoMisurata, sezioni, { scala, tolleranzaM, motivo } = {}) {
  const posa = fotoMisurata && { caso: fotoMisurata.caso, camera: fotoMisurata.foto.camera, size: fotoMisurata.foto.size, scala }
  const vista = posa && ottica(posa.camera, posa.size), progressive = new Map(sezioni.map(sezione => [sezione.metro, sezione.segni]))
  const punti = scheda.punti.map(p => {
    const senza = motivo => ({ ...p, stato: 'non valutabile', motivo })
    if (motivo) return senza(motivo)
    if (!posa || scheda.foto.sha256 !== fotoMisurata.foto.sha256) return senza('Posa misurata assente per questa impronta.')
    if (!inFoto(p.pixel, posa.size)) return senza('Il pixel annotato è fuori dall’immagine originale.')
    const segno = progressive.get(p.metro)?.find(s => s.tipo === p.tipo && s.lato === p.lato)
    if (!segno) return senza('Bordo del modello assente, fuori campo o coperto.')
    if (p.tipo === 'muro' && (segno.muro.id !== p.muro.id || segno.muro.lato !== p.muro.lato)) return senza('La sezione incontra un altro muro.')
    const marginePx = p.marginePx + scheda.marginePosaPx, scarto = scartoSuolo(vista, segno.mondo, p.pixel, marginePx)
    if (!scarto) return senza('Bordo del modello dietro la camera.')
    const alBordo = [-marginePx, marginePx].some(m => !inFoto(p.pixel.map(v => v + m), posa.size))
    const rischi = [p.rischio, scala !== 'compatibile' ? 'Riscontro indipendente della scala incerto.' : null,
      alBordo ? 'Il margine in pixel oltrepassa il bordo della foto.' : null, scarto.motivo].filter(Boolean)
    const [minimo, massimo] = scarto.intervalloM ?? []
    const stato = rischi.length ? 'incerto' : minimo > tolleranzaM ? 'incompatibile' : massimo <= tolleranzaM ? 'compatibile' : 'incerto'
    if (stato === 'incerto' && !rischi.length) rischi.push('L’intervallo comprende la tolleranza scelta.')
    return { ...p, stato, modello: segno.mondo, margineTotalePx: marginePx, ...scarto, rischi }
  })
  return { ...scheda, posa, punti }
}
