import { discesa, ottica, parete } from '../facciate/geometria.mjs'
import { mediana } from '../facciate/scheda.mjs'
import { scalaDi, sulPiano } from '#city3d/foto/posa-punti'
import { stimaProfondita } from './profondita.mjs'
import { distinta } from './viste.mjs'

const CAMPI = ['sinistra', 'destra', 'basso', 'alto']
const arrotonda = (v, cifre = 3) => +v.toFixed(cifre) + 0
const coord = (r, f) => Object.fromEntries(CAMPI.map(k => [k, f(r[k], k)]))
const puntoValido = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
const scatolaValida = r => r && CAMPI.every(k => Number.isFinite(r[k])) && r.destra > r.sinistra && r.alto > r.basso
const larghezza = r => r.destra - r.sinistra
const altezza = r => r.alto - r.basso
const angoli = ({ sinistra: s, destra: d, basso: b, alto: a }) => [[s, a], [d, a], [s, b], [d, b]]
const riquadro = p => [Math.min(...p.map(v => v[0])), Math.min(...p.map(v => v[1])), Math.max(...p.map(v => v[0])), Math.max(...p.map(v => v[1]))]
const daValori = valori => Object.fromEntries(CAMPI.map((k, i) => [k, valori[i]]))
const daRiquadro = ([s, b, d, a]) => ({ sinistra: s, destra: d, basso: b, alto: a })
const taglia = (a, b) => Math.max(...CAMPI.map(k => Math.abs(a[k] - b[k])))
const rettangoloMediano = misure => coord(misure[0].rettangolo, (_, k) => mediana(misure.map(m => m.rettangolo[k])))

const riservata = f => f.riservata || f.uso === 'verifica' || f.ruolo === 'verifica'

// An ordinary burst can retain one frame. A reserved image excludes all its copies.
export function esclusioni(foto, riservate = []) {
  const vietate = new Set(riservate)
  for (const f of foto) if (riservata(f) || vietate.has(f.id)) {
    vietate.add(f.id)
    if (f.sha256) vietate.add(f.sha256)
  }
  return f => vietate.has(f.id) || vietate.has(f.sha256)
}

export function otticaAffidabile(f) {
  const { camera, size } = f
  if (riservata(f) || f.esclusaStime || f.livello !== 'sicura' ||
      !puntoValido(size) || size.some(v => v <= 0) || !Array.isArray(camera?.pose) ||
      camera.pose.length !== 5 || !camera.pose.every(Number.isFinite) || !Number.isFinite(camera.fov) || !(camera.fov > 0 && camera.fov < 130) ||
      !Number.isFinite(camera.roll ?? 0) || (camera.centro && !puntoValido(camera.centro))) return
  const vista = ottica(camera, size), originale = p => camera.specchiata ? [size[0] - p[0], p[1]] : p
  return { ...vista, originale, pixel: p => { const q = vista.pixel(p); return q && originale(q) }, fattore: scalaDi(size),
    size, pianta: [camera.pose[0], camera.pose[2]] }
}

const area = p => Math.abs(p.reduce((somma, [x, y], i) => {
  const [u, v] = p[(i + 1) % p.length]
  return somma + x * v - y * u
}, 0)) / 2

function distanzaBordo([x, y], [a, b], [c, d]) {
  const u = c - a, v = d - b
  const t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v)))
  return Math.hypot(x - a - t * u, y - b - t * v)
}

function misuraOsservazione(piano, muro, vista, { angoli: segnati, contorno, riquadro: box }, out, tolleranzaPx) {
  const davanti = piano.coordinate(vista.centro).out - out
  if (davanti <= .3) return { motivo: 'Camera dietro o troppo vicina al piano' }
  const boxValido = Array.isArray(box) && box.length === 4 && box.every(Number.isFinite) && box[0] < box[2] && box[1] < box[3]
  const lista = segnati ?? contorno ?? (boxValido ? [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]] : [])
  if (!Array.isArray(lista) || (segnati ? lista.length !== 4 : lista.length < 3) ||
      lista.some(p => !puntoValido(p) || p.some((v, i) => v <= 0 || v >= vista.size[i] - 1)))
    return { motivo: 'Apertura tagliata o punti non validi' }
  const [u, v, w, h] = riquadro(lista)
  if (Math.min(w - u, h - v) < 8) return { motivo: 'Apertura troppo piccola nella foto' }
  const sul = lista.map(p => sulPiano(vista, piano, vista.originale(p), out))
  if (sul.some(p => !p || ![p.s, p.y].every(Number.isFinite))) return { motivo: 'Raggi senza intersezione con il muro' }
  const s = mediana(sul.map(p => p.s))
  if (davanti < .25 * Math.hypot(s - piano.coordinate(vista.centro).s, davanti)) return { motivo: 'Vista troppo radente' }
  const proietta = (r, offset = out) => angoli(r).map(q => vista.pixel(piano.punto(q, offset)))
  let rettangolo
  if (segnati) rettangolo = { sinistra: (sul[0].s + sul[2].s) / 2, destra: (sul[1].s + sul[3].s) / 2,
    basso: (sul[2].y + sul[3].y) / 2, alto: (sul[0].y + sul[1].y) / 2 }
  else {
    const p = sul.map(({ s, y }) => [s, y])
    rettangolo = daRiquadro(riquadro(p))
    if (contorno && area(p) < .64 * larghezza(rettangolo) * altezza(rettangolo))
      return { motivo: 'Contorno troppo irregolare per misurare un rettangolo' }
  }
  const erroriBox = (r, offset) => {
    const proiettati = proietta(r, offset)
    return proiettati.every(Boolean) ? riquadro(proiettati).map((a, i) => a - box[i]) : [1e4, 1e4, 1e4, 1e4]
  }
  // In a perspective view the corners of a box enclose the opening without usually touching a corner of it.
  if (!segnati && !contorno) rettangolo = daValori(discesa(CAMPI.map(k => rettangolo[k]), valori => erroriBox(daValori(valori)),
    [1e-3, 1e-3, 1e-3, 1e-3], tolleranzaPx * vista.fattore))
  if (!scatolaValida(rettangolo) || larghezza(rettangolo) < .3 || larghezza(rettangolo) > 7 || altezza(rettangolo) < .3 ||
      rettangolo.sinistra < 0 || rettangolo.destra > piano.lunghezza || rettangolo.basso < muro.basso - .12 || rettangolo.alto > muro.alto + .12)
    return { motivo: 'Apertura fuori dal muro o misure non plausibili' }

  const bersaglio = segnati ?? proietta(rettangolo)
  const scarti = (r, offset) => {
    if (!segnati && !contorno) return erroriBox(r, offset).map(Math.abs)
    const angoli = proietta(r, offset)
    if (!bersaglio.every(Boolean) || !angoli.every(Boolean)) return [Infinity]
    const vertici = angoli.map(([x, y], i) => Math.hypot(x - bersaglio[i][0], y - bersaglio[i][1]))
    if (segnati) return vertici
    const ordine = [0, 1, 3, 2]
    return [...vertici, ...contorno.map(p => Math.min(...ordine.map((j, i) => distanzaBordo(p, angoli[j], angoli[ordine[(i + 1) % 4]]))))]
  }
  if (Math.max(...scarti(rettangolo)) > tolleranzaPx * vista.fattore) return { motivo: 'Punti incompatibili con il rettangolo sul muro' }
  const mPerPx = Math.max(larghezza(rettangolo) / (w - u), altezza(rettangolo) / (h - v))
  if (mPerPx > .06) return { motivo: 'Risoluzione insufficiente sul muro' }
  const riproiezione = (r, offset) => {
    const vertici = proietta(r, offset)
    if (!vertici.every(Boolean) || !bersaglio.every(Boolean)) return Infinity
    const somma = vertici.reduce((totale, [x, y], i) => totale + (x - bersaglio[i][0]) ** 2 + (y - bersaglio[i][1]) ** 2, 0)
    return Math.sqrt(somma / vertici.length) / vista.fattore
  }
  return { rettangolo, scarti, riproiezione, fattore: vista.fattore, pianta: vista.pianta, metri: mPerPx * vista.fattore }
}

function riassunto(errori, fattore) {
  if (errori.some(e => !Number.isFinite(e))) return null
  const media = errori.reduce((somma, e) => somma + e, 0) / errori.length, massimo = Math.max(...errori)
  return { medioPx: arrotonda(media, 2), massimoPx: arrotonda(massimo, 2), massimo1280Px: arrotonda(massimo / fattore, 2),
    scartiPx: errori.map(e => arrotonda(e, 2)) }
}

function indipendenti(misure, centro) {
  const distinte = new Map(misure.map(a => [a, new Set(misure.filter(b => distinta(a.pianta, b.pianta, centro)))]))
  if (misure.every(m => distinte.get(m).size === misure.length - 1)) return new Set(misure)
  const ordinate = misure.toSorted((a, b) => distinte.get(b).size - distinte.get(a).size || a.foto.localeCompare(b.foto))
  let migliori = []
  function cerca(gruppo, restanti) {
    if (gruppo.length > migliori.length) migliori = gruppo
    // At most one photo from each group of mutually too-close poses.
    const fasce = []
    for (const m of restanti) {
      const fascia = fasce.find(f => f.every(n => !distinte.get(m).has(n)))
      if (fascia) fascia.push(m)
      else fasce.push([m])
    }
    if (gruppo.length + fasce.length <= migliori.length) return
    for (let i = 0; gruppo.length + restanti.length - i > migliori.length; i++) {
      const m = restanti[i]
      cerca([...gruppo, m], restanti.slice(i + 1).filter(n => distinte.get(m).has(n)))
    }
  }
  cerca([], ordinate)
  return new Set(migliori)
}

function raccogli(osservazioni, out, { piano, muro, viste, tolleranzaPx, centro }) {
  const difetti = [], misure = [], impronte = new Set(), scatti = new Set()
  for (const o of osservazioni) {
    const f = viste.get(o.foto)
    if (!f?.vista) { difetti.push({ foto: o.foto, motivo: f?.motivo ?? 'Foto sconosciuta' }); continue }
    if (scatti.has(o.foto) || f.sha256 && impronte.has(f.sha256)) {
      difetti.push({ foto: o.foto, motivo: 'Foto ripetuta' }); continue
    }
    const misura = misuraOsservazione(piano, muro, f.vista, o, out, tolleranzaPx)
    if (misura.motivo) { difetti.push({ foto: o.foto, motivo: misura.motivo }); continue }
    scatti.add(o.foto)
    if (f.sha256) impronte.add(f.sha256)
    misure.push({ ...misura, foto: o.foto, camera: piano.coordinate(f.vista.centro) })
  }
  const selezione = indipendenti(misure, centro)
  return { difetti, misure: misure.filter(m => {
    if (selezione.has(m)) return true
    difetti.push({ foto: m.foto, motivo: 'Punto di scatto troppo vicino a un altro' })
    return false
  }) }
}

function combina({ id, out, osservazioni, precedente, pianoPrecedente = out }, contesto) {
  if (!Number.isFinite(out)) return { id, difetti: [{ motivo: 'Offset del piano non valido' }] }
  if (precedente !== undefined && !scatolaValida(precedente)) return { id, difetti: [{ motivo: 'Rettangolo precedente non valido' }] }
  if (precedente?.out !== undefined && !Number.isFinite(precedente.out)) return { id, difetti: [{ motivo: 'Offset precedente non valido' }] }
  const outPrecedente = precedente?.out ?? pianoPrecedente
  const { tolleranzaPx, tolleranzaM } = contesto
  const { difetti, misure } = raccogli(osservazioni, out, contesto)
  const entro = (m, r) => Math.max(...m.scarti(r)) <= tolleranzaPx * m.fattore && taglia(m.rettangolo, r) <= tolleranzaM
  const concordano = (a, b) => entro(a, b.rettangolo) && entro(b, a.rettangolo)
  const gruppi = misure.map(a => misure.filter(b => concordano(a, b))).sort((a, b) => b.length - a.length)
  const [gruppo = []] = gruppi
  const coincidenti = (a, b) => a.length === b.length && a.every(m => b.includes(m))
  const lega = gruppi.some(g => g.length === gruppo.length && !coincidenti(g, gruppo))
  const valida = gruppo.length >= 2 && gruppo.length > misure.length / 2 && !lega
  const gruppoValido = valida && gruppo.every(m => entro(m, rettangoloMediano(gruppo.filter(n => n !== m))))
  if (!gruppoValido) return { id, out, difetti: [...difetti, { motivo: 'Mancano due viste indipendenti concordi' }],
    misure: misure.map(m => ({ foto: m.foto, rettangolo: coord(m.rettangolo, v => arrotonda(v)) })) }

  const rettangolo = rettangoloMediano(gruppo), confronto = precedente !== undefined
  const residui = misure.map(m => {
    const usata = gruppo.includes(m), esclusa = usata ? rettangoloMediano(gruppo.filter(n => n !== m)) : rettangolo
    if (!usata) difetti.push({ foto: m.foto, motivo: 'Misura discordante' })
    return { foto: m.foto, usata,
      residuo: riassunto(m.scarti(rettangolo), m.fattore), indipendente: riassunto(m.scarti(esclusa), m.fattore),
      ...(confronto && { precedente: riassunto(m.scarti(precedente, outPrecedente), m.fattore) }) }
  })
  const usati = residui.filter(r => r.usata)
  const migliora = !confronto || (usati.every(r => !r.precedente || r.indipendente.medioPx <= r.precedente.medioPx &&
      r.indipendente.scartiPx.every((v, i) => v <= r.precedente.scartiPx[i] + 3)) &&
    usati.some(r => !r.precedente || r.precedente.medioPx > r.indipendente.medioPx))
  if (!migliora) difetti.push({ motivo: 'Verifica incrociata senza miglioramento rispetto alla misura precedente' })
  const daProporre = coord(rettangolo, v => arrotonda(v))
  return { id, out, rettangolo: daProporre, s: arrotonda((rettangolo.sinistra + rettangolo.destra) / 2),
    larghezza: arrotonda(larghezza(rettangolo)), altezza: arrotonda(altezza(rettangolo)), residui, difetti,
    scartoM: arrotonda(Math.max(...gruppo.flatMap(a => gruppo.map(b => taglia(a.rettangolo, b.rettangolo))))),
    ...(migliora && { correzione: daProporre, ...(confronto && { variazione: coord(rettangolo, (v, k) => arrotonda(v - precedente[k])) }) }) }
}

/** Le foto devono avere una posa affidabile. Gli angoli annotati seguono alto-sinistra, alto-destra, basso-sinistra, basso-destra dal punto di vista del muro. */
export function misuraAperture({ muro, foto, aperture, tolleranzaPx = 5, tolleranzaM = .25, riservate = [] }) {
  if (![muro?.da, muro?.a].every(puntoValido) || !Number.isFinite(muro.basso) || !Number.isFinite(muro.alto) || muro.basso >= muro.alto ||
      !muro.da.some((v, i) => v !== muro.a[i])) throw Error('Muro non valido')
  if (![tolleranzaPx, tolleranzaM].every(v => Number.isFinite(v) && v > 0)) throw Error('Tolleranze non valide')
  const piano = parete(muro), centro = muro.da.map((v, i) => (v + muro.a[i]) / 2)
  const esclusa = esclusioni(foto, riservate)
  const viste = new Map(foto.map(f => {
    const vietata = esclusa(f), vista = !vietata && otticaAffidabile(f)
    return [f.id, { sha256: f.sha256, vista, motivo: vietata ? 'Foto riservata' : 'Posa non affidabile' }]
  }))
  return { unita: { muro: 'm', residui: 'px originali', tolleranza: 'px su lato lungo di 1280' }, tolleranzaPx, tolleranzaM,
    aperture: aperture.map(a => misuraConProfondita(a, { piano, muro, viste, tolleranzaPx, tolleranzaM, centro })) }
}

function misuraConProfondita(a, contesto) {
  const out = a.out === undefined ? contesto.muro.out : a.out
  if (out !== undefined) return { ...combina({ ...a, out }, contesto), profondita: { stato: 'esplicita', motivo: 'Offset fornito' } }
  const conContorni = a.osservazioni.filter(o => o.angoli || o.contorno)
  const { misure } = raccogli(conContorni, 0, contesto)
  const profondita = stimaProfondita(misure, contesto.tolleranzaPx, a.classe)
  if (profondita.stato === 'stimata') {
    const controllo = new Set(profondita.foto)
    const sulPianoStimato = combina({ ...a, out: profondita.out, pianoPrecedente: 0,
      osservazioni: conContorni.filter(o => controllo.has(o.foto)) }, contesto)
    if (sulPianoStimato.rettangolo) return { ...sulPianoStimato, profondita }
    profondita.stato = 'incerta'
    profondita.motivo = 'Rettangolo discordante sul piano stimato'
    delete profondita.out
  }
  return { ...combina({ ...a, out: 0 }, contesto), profondita }
}
