// Review page of one wall. The geometry and the checks are those of geometria.mjs and scheda.mjs, which also fill and export the record.
import { adattaPosa, applica, parete, raddrizza, risoluzione } from './geometria.mjs'
import { allineamentoRegolare, applicaModificheFile, campateRipetute, spostaFila, tipiPerCampata } from './file.mjs'
import { TIPI, allineamento, campate, colonne, mancanze, modulo } from './scheda.mjs'

const $ = id => document.getElementById(id)
const R = (v, k = 2) => Math.round(v * 10 ** k) / 10 ** k + 0
const num = (v, k = 2) => Number.isFinite(v) ? R(v, k).toFixed(k).replace('.', ',') : '—'
const limita = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const COLORI = { proposta: '#ffb020', osservato: '#38d27a', stimato: '#b48cff' }
const TRATTO = { proposta: [7, 4], osservato: [], stimato: [2, 3] }
const NOMI = {
  terra: { S: 'vetrina', P: 'portone', Q: 'portone ad arco', A: 'vetrina ad arco', G: 'serranda', H: 'serranda sotto lunetta', O: 'portico aperto', W: 'finestra', F: 'portale' },
  piani: { W: 'finestra', D: 'portafinestra, ringhiera a filo', B: 'portafinestra con balcone', C: 'portafinestra, balcone comune', L: 'loggia rientrante', S: 'fascia di vetro', A: 'finestra ad arco', Z: 'portafinestra ad arco con balcone', Y: 'portafinestra ad arco, balcone comune' },
}
const MOTIVI = ['non è un\'apertura', 'doppione', 'ostacolo davanti', 'appartiene a un altro muro', 'altro']
const gruppo = a => a.piano ? 'piani' : 'terra'
const MARGINI = { ml: 78, mr: 14, mt: 28, mb: 26 }

const S = {
  scheda: null, base: '', impronta: '', tempiPrima: [], L: 0, fotoId: '', sel: new Set(), hover: null, hoverPunto: null,
  annulla: [], ripeti: [], ultimo: null, immagini: new Map(), al: new Map(), zoom: 1, piatta: null, rapido: false, tempo: new Map(),
  slittamento: 0, conflitto: null, esito: {}, calcolo: false, drag: null, tip: null, inquadra: true, crop: new Map(),
  fisse: new Map(), candidate: new Map(), rifare: new Set(), regolazione: false, ricerca: null, rifinendo: false, mostraCitta: false, citta: null, cittaSeq: 0, cittaErrore: '',
}
const lavoroFile = () => ({ anteprima: false, proposta: null, piano: 0, delta: '', piani: new Set(), tipi: new Map(), centri: '' })
S.lavoroFile = lavoroFile()
let P = null, Q = null, dpr = 1

// ---------- small helpers ----------
function h(tag, attrs, ...figli) {
  const e = document.createElement(tag), dopo = {}
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === false || v === null) continue
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k === 'class') e.className = v
    else if (k === 'value' || k === 'selected') dopo[k] = v
    else if (k in e) e[k] = v
    else e.setAttribute(k, v === true ? '' : v)
  }
  e.append(...figli.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false))
  Object.assign(e, dopo)
  return e
}
const bottone = (testo, onclick, { titolo, classe, disabilitato, k } = {}) => h('button', { type: 'button', onclick, title: titolo, class: classe, disabled: disabilitato, 'data-k': k }, testo)
function ricostruisci(el, figli) {
  const a = document.activeElement, k = a && el.contains(a) ? a.dataset.k : null
  el.replaceChildren(...figli.flat(Infinity).filter(Boolean))
  if (k) el.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus()
}
let timerMessaggio
function messaggio(testo, errore = false) {
  const el = $('stato')
  el.textContent = testo
  el.classList.toggle('errore', errore)
  clearTimeout(timerMessaggio)
  if (testo && !errore) timerMessaggio = setTimeout(() => { el.textContent = '' }, 7000)
}

// ---------- state ----------
const fotoCorrente = () => S.scheda.foto.find(f => f.id === S.fotoId)
const alCorrente = () => S.al.get(S.fotoId)
const sporca = () => !!S.scheda && JSON.stringify(S.scheda) !== S.base
const ordina = () => S.scheda.aperture.sort((a, b) => a.piano - b.piano || a.s - b.s)
const tempoDi = id => { let t = S.tempo.get(id); if (!t) S.tempo.set(id, t = { inizio: new Date().toISOString(), ms: 0, correzioni: 0 }); return t }

async function carica() {
  const r = await fetch('/api/scheda'), j = await r.json()
  if (!r.ok) throw new Error(j.errore)
  imposta(j.scheda, j.impronta)
}
function imposta(scheda, impronta) {
  const { tempi = [], ...lavoro } = scheda
  lavoro.aperture ??= []
  Object.assign(S, { scheda: lavoro, tempiPrima: tempi, base: JSON.stringify(lavoro), impronta, annulla: [], ripeti: [], ultimo: null, conflitto: null, slittamento: 0, hover: null, hoverPunto: null, piatta: null, esito: {}, tempo: new Map(), crop: new Map(), fisse: new Map(), candidate: new Map(), rifare: new Set(), citta: null })
  S.sel = new Set()
  S.lavoroFile = lavoroFile()
  S.L = parete(lavoro.muro).lunghezza
  ricalcola()
  document.title = 'Revisione · ' + lavoro.nome
  $('titolo').textContent = lavoro.nome
  const sel = $('foto-sel')
  sel.replaceChildren(...lavoro.foto.map(f => h('option', { value: f.id }, f.id)))
  $('scelta-foto').hidden = lavoro.foto.length < 2
  scegliFoto(S.fotoId && lavoro.foto.some(f => f.id === S.fotoId) ? S.fotoId : lavoro.foto[0].id)
}
function ricalcola(solo) {
  for (const f of S.scheda.foto) {
    if (solo && f.id !== solo) continue
    try { S.al.set(f.id, allineamento(S.scheda, f)) } catch (e) { S.al.set(f.id, { ...S.al.get(f.id), errore: e.message }) }
  }
}
function scegliFoto(id) {
  S.fotoId = id
  $('foto-sel').value = id
  S.piatta = null
  tempoDi(id)
  caricaImmagine(S.scheda.foto.find(f => f.id === id))
  S.citta = null
  programmaCitta()
  richiedi()
}
async function caricaImmagine(f) {
  if (S.immagini.has(f.id)) return
  S.immagini.set(f.id, { stato: 'carico' })
  try {
    const r = await fetch('/api/foto/' + f.id)
    if (!r.ok) throw new Error((await r.json()).errore)
    const bmp = await createImageBitmap(await r.blob()), c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d', { willReadFrequently: true })
    g.drawImage(bmp, 0, 0)
    S.immagini.set(f.id, { bmp, data: g.getImageData(0, 0, bmp.width, bmp.height), w: bmp.width, h: bmp.height })
  } catch (e) { S.immagini.set(f.id, { errore: e.message }) }
  richiedi()
}

// ---------- edits and history ----------
function manuale(a) {
  if (a.stato === 'proposta') a.stato = 'osservato'
  a.foto ??= []
  if (!a.foto.includes(S.fotoId)) a.foto.push(S.fotoId)
}
function fine(pre, { chiave, unisci, conta = true } = {}) {
  ordina()
  if (JSON.stringify(S.scheda) === pre) return false
  S.lavoroFile.anteprima = false
  if (!unisci) { S.annulla.push(pre); if (S.annulla.length > 300) S.annulla.shift() }
  S.ripeti = []
  S.ultimo = chiave ? { chiave, t: Date.now() } : null
  if (conta) tempoDi(S.fotoId).correzioni++
  ricalcola(S.fotoId)
  richiedi()
  return true
}
function modifica(fn, { chiave, conta } = {}) {
  const pre = JSON.stringify(S.scheda), unisci = !!chiave && S.ultimo?.chiave === chiave && Date.now() - S.ultimo.t < 900 && S.annulla.length > 0
  fn()
  return fine(pre, { chiave, unisci, conta })
}
function ripristina(json) {
  S.scheda = JSON.parse(json)
  S.lavoroFile.anteprima = false
  S.sel = new Set()
  S.hover = null
  S.ultimo = null
  S.piatta = null
  S.crop.clear()
  ricalcola()
  programmaCitta()
  richiedi()
}
function annulla() {
  if (S.drag || !S.annulla.length) return
  S.ripeti.push(JSON.stringify(S.scheda))
  S.fisse.clear()
  ripristina(S.annulla.pop())
  messaggio('Annullato')
}
function ripeti() {
  if (S.drag || !S.ripeti.length) return
  S.annulla.push(JSON.stringify(S.scheda))
  S.fisse.clear()
  ripristina(S.ripeti.pop())
  messaggio('Ripetuto')
}

function assegna(campo, valore) {
  const sel = [...S.sel], errori = []
  const ok = modifica(() => {
    for (const a of sel) {
      if (campo === 'stato') { a.stato = valore; a.foto ??= []; if (!a.foto.includes(S.fotoId)) a.foto.push(S.fotoId); continue }
      if (campo === 'tipo') { if (!TIPI[gruppo(a)].includes(valore)) { errori.push(a); continue } a.tipo = valore }
      else if (campo === 'larghezza') { if (!(valore > 0)) { errori.push(a); continue } a.larghezza = R(valore) }
      else if (campo === 'basso') { if (!(valore < a.alto)) { errori.push(a); continue } a.basso = R(valore) }
      else if (campo === 'alto') { if (!(valore > a.basso)) { errori.push(a); continue } a.alto = R(valore) }
      else if (campo === 's') a.s = R(valore)
      manuale(a)
    }
  })
  if (errori.length) messaggio(`${errori.length} aperture non accettano questo valore e sono rimaste come prima`, true)
  else if (!ok) richiedi()
}
function conferma() {
  const sel = [...S.sel].filter(a => a.stato === 'proposta')
  if (!sel.length) return messaggio('Nessuna proposta nella selezione')
  modifica(() => sel.forEach(manuale))
  messaggio(`${sel.length} proposte confermate`)
}
function stima() {
  if (!S.sel.size) return
  assegna('stato', 'stimato')
}
function cancella() {
  const sel = new Set(S.sel)
  if (!sel.size) return
  const motivo = $('motivo')?.value || MOTIVI[0]
  modifica(() => {
    for (const a of sel) if (a.stato === 'proposta' || a.punteggio !== undefined) (S.scheda.scartate ??= []).push({ piano: a.piano, s: a.s, tipo: a.tipo, larghezza: a.larghezza, motivo })
    S.scheda.aperture = S.scheda.aperture.filter(a => !sel.has(a))
  })
  S.sel = new Set()
  S.hover = null
  messaggio(`${sel.size} cancellate`)
}
function sposta(ds, dy, dl, dh) {
  const sel = [...S.sel]
  if (!sel.length) return
  modifica(() => {
    for (const a of sel) {
      if (dl) { const w = Math.max(.2, a.larghezza + dl); a.s = R(limita(a.s, w / 2, S.L - w / 2)); a.larghezza = R(w) }
      if (dh) a.alto = R(Math.max(a.basso + .2, a.alto + dh))
      if (ds) a.s = R(limita(a.s + ds, a.larghezza / 2, S.L - a.larghezza / 2))
      if (dy) { a.basso = R(a.basso + dy); a.alto = R(a.alto + dy) }
      manuale(a)
    }
  }, { chiave: 'tasti' })
}
function aggiungi(s, y) {
  const { piani, aperture } = S.scheda, piano = piani.findIndex(p => y >= p.da && y < p.a)
  if (piano < 0) return messaggio('Il doppio clic va dentro un piano', true)
  const v = aperture.filter(a => a.piano === piano).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0], p = piani[piano]
  const larghezza = v?.larghezza ?? (piano ? 1.2 : 2.5), alt = v ? v.alto - v.basso : piano ? 1.6 : 2.8
  const basso = v ? v.basso : limita(R(y - alt / 2), p.da, Math.max(p.da, p.a - alt))
  const nuova = { piano, s: R(limita(s, larghezza / 2, S.L - larghezza / 2)), larghezza, basso, alto: R(basso + alt), tipo: v?.tipo ?? (piano ? 'W' : 'S'), stato: 'osservato', foto: [S.fotoId] }
  modifica(() => aperture.push(nuova))
  S.sel = new Set([nuova])
  richiedi()
}

// ---------- camera of the photo ----------
const POSA = { sicura: 'posa-sicura', probabile: 'posa-probabile', incerta: 'posa-incerta' }
const tonda = c => ({ pose: c.pose.map(v => R(v)), fov: R(c.fov), roll: R(c.roll ?? 0) })
const stessa = (a, b) => !!a && !!b && a.pose.every((v, i) => Math.abs(v - b.pose[i]) < .006) && Math.abs(a.fov - b.fov) < .006 && Math.abs((a.roll ?? 0) - (b.roll ?? 0)) < .006
const fotoDi = id => S.scheda.foto.find(f => f.id === id)
function etichettaPosa(f) {
  if (!f.camera) return null
  const p = f.posa
  if (p?.metodo === 'automatica') return { testo: `trovata da sola · ${p.fiducia ?? '?'}`, classe: POSA[p.fiducia] ?? 'posa-mano', titolo: p.margine !== undefined ? `Margine sulla seconda soluzione: ${num(p.margine, 1)}` : '' }
  if (p?.metodo === 'a mano') return { testo: 'corretta a mano', classe: 'posa-mano', titolo: '' }
  return { testo: 'posa della scheda', classe: 'posa-nota', titolo: 'La scheda non dice come è stata trovata' }
}
function cameraCambiata(id) {
  S.rifare.add(id)
  programmaCitta()
}
// A change of the camera made by a person: rounded, and marked as such. `chiave` merges a burst of clicks into one step of the history.
function cambiaCamera(scrivi, chiave) {
  const f = fotoCorrente()
  if (!f?.camera) return false
  const ok = modifica(() => {
    const c = structuredClone(f.camera)
    c.roll ??= 0
    scrivi(c)
    f.camera = tonda(c)
    f.posa = { metodo: 'a mano' }
  }, { chiave })
  if (ok) { S.fisse.delete(f.id); cameraCambiata(f.id) }
  return ok
}
const REGOLE = [
  { k: 'azimut', nome: 'Direzione', unita: '°', passo: .2, leggi: c => c.pose[3], scrivi: (c, v) => { c.pose[3] = (v % 360 + 360) % 360 } },
  { k: 'inclinazione', nome: 'Inclinazione', unita: '°', passo: .2, leggi: c => c.pose[4], scrivi: (c, v) => { c.pose[4] = limita(v, -85, 85) } },
  { k: 'roll', nome: 'Rotazione', unita: '°', passo: .1, leggi: c => c.roll ?? 0, scrivi: (c, v) => { c.roll = limita(v, -45, 45) } },
  { k: 'fov', nome: 'Campo visivo', unita: '°', passo: .5, leggi: c => c.fov, scrivi: (c, v) => { c.fov = limita(v, 8, 120) } },
  { k: 'altezza', nome: 'Altezza dal piede', unita: 'm', passo: .1, leggi: c => c.pose[1] - S.scheda.muro.basso, scrivi: (c, v) => { c.pose[1] = S.scheda.muro.basso + v } },
]
// Moves along the view and across it, in the horizontal plane.
const MOSSE = [
  { k: 'avanti', nome: 'Avanti / indietro', passo: .5, muovi: (c, d) => { const a = c.pose[3] * Math.PI / 180; c.pose[0] += d * Math.sin(a); c.pose[2] -= d * Math.cos(a) } },
  { k: 'destra', nome: 'Destra / sinistra', passo: .5, muovi: (c, d) => { const a = c.pose[3] * Math.PI / 180; c.pose[0] += d * Math.cos(a); c.pose[2] += d * Math.sin(a) } },
]
const regola = (r, v) => cambiaCamera(c => r.scrivi(c, v), 'cam-' + r.k)
const muovi = (m, d) => cambiaCamera(c => m.muovi(c, d), 'cam-' + m.k)

function applicaCandidata(id, i) {
  const c = S.candidate.get(id), cand = c?.lista[i], f = fotoDi(id)
  if (!cand || !f) return
  const posa = i === 0 && c.posa ? c.posa : { metodo: 'automatica', fiducia: 'probabile' }
  modifica(() => {
    f.camera = tonda(cand)
    if (cand.specchiata) f.specchiata = true; else delete f.specchiata
    f.posa = posa
  })
  ricalcola(id)
  S.fisse.delete(id)
  S.crop.delete(id)
  S.piatta = null
  cameraCambiata(id)
  richiedi()
}
async function chiamata(percorso, id, corpo) {
  const r = await fetch(`/api/${percorso}?foto=${encodeURIComponent(id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }), j = await r.json()
  if (!r.ok) throw new Error(j.errore)
  return j
}
async function cercaDaSola() {
  const f = fotoCorrente()
  if (S.ricerca) return
  const id = f.id, prima = JSON.stringify([f.camera, !!f.specchiata])
  S.ricerca = { foto: id, t0: Date.now() }
  messaggio('Ricerca della camera in corso: serve almeno mezzo minuto, intanto puoi lavorare')
  richiedi()
  try {
    const j = await chiamata('posa', id, { scheda: S.scheda }), g = fotoDi(id)
    S.candidate.set(id, { lista: j.candidate, posa: j.posa, livello: j.livello, margine: j.margine, prove: j.prove })
    if (!j.candidate.length) messaggio('Nessuna soluzione trovata per ' + id, true)
    else if (JSON.stringify([g.camera, !!g.specchiata]) !== prima) messaggio('Ricerca finita, ma nel frattempo hai cambiato la camera: scegli una soluzione dall\'elenco')
    else { applicaCandidata(id, 0); messaggio(`Camera trovata da sola: ${j.livello}`) }
  } catch (e) { messaggio('Ricerca non riuscita: ' + e.message, true) }
  S.ricerca = null
  richiedi()
}
async function rifinisci() {
  const f = fotoCorrente()
  if (!f?.camera || S.rifinendo) return
  S.rifinendo = true
  messaggio('Rifinitura in corso…')
  richiedi()
  try {
    const { camera } = await chiamata('rifinisci', f.id, { scheda: S.scheda, camera: f.camera })
    if (stessa(camera, fotoCorrente().camera)) messaggio('La camera era già la migliore qui intorno')
    else { cambiaCamera(c => Object.assign(c, camera), 'rifinitura'); S.crop.delete(f.id); messaggio('Camera rifinita') }
  } catch (e) { messaggio('Rifinitura non riuscita: ' + e.message, true) }
  S.rifinendo = false
  richiedi()
}

// What the model of the city shows from this camera, asked of the server a moment after each change: an old answer is dropped.
let timerCitta = null
function programmaCitta() {
  if (!S.mostraCitta || timerCitta) return
  timerCitta = setTimeout(() => { timerCitta = null; richiediCitta() }, 150)
}
async function richiediCitta() {
  const f = S.scheda && fotoCorrente()
  if (!S.mostraCitta || !f?.camera) return
  const seq = ++S.cittaSeq, chiave = JSON.stringify([f.id, f.camera, !!f.specchiata])
  try {
    const dati = await chiamata('citta', f.id, { scheda: S.scheda, camera: f.camera })
    if (seq !== S.cittaSeq) return
    S.citta = { chiave, dati }
    S.cittaErrore = ''
  } catch (e) { if (seq !== S.cittaSeq) return; S.citta = null; S.cittaErrore = e.message }
  richiedi()
}
function mostraCitta(v) {
  S.mostraCitta = v
  S.cittaSeq++
  $('citta').checked = v
  if (v) richiediCitta(); else { S.citta = null; S.cittaErrore = '' }
  richiedi()
}

// Handles on the corners of the wall: dragging one moves the camera as little as needed. A handle that has been dragged stays fixed.
const ANGOLI = ['sb', 'db', 'da', 'sa']
const VICINI = { sb: ['db', 'sa'], db: ['sb', 'da'], da: ['db', 'sa'], sa: ['sb', 'da'] }
function maniglie() {
  const f = fotoCorrente(), al = alCorrente()
  if (!f.camera || !al?.H || !Q) return []
  const { muro } = S.scheda, c = { sb: [0, muro.basso], db: [S.L, muro.basso], da: [S.L, muro.alto], sa: [0, muro.alto] }, m = 12 / Q.k, { H } = al
  const proietta = p => H[6] * p[0] + H[7] * p[1] + H[8] > 0 ? applica(H, p) : null
  const dentro = ([u, v]) => u >= Q.v.x0 + m && u <= Q.v.x0 + Q.v.w - m && v >= Q.v.y0 + m && v <= Q.v.y0 + Q.v.h - m
  const fisse = S.fisse.get(f.id) ?? new Map(), out = []
  for (const id of ANGOLI) {
    const fissa = fisse.get(id)
    if (fissa) { const pixel = proietta(fissa.muro); if (pixel) out.push({ id, muro: fissa.muro, pixel, obiettivo: fissa.pixel, fissa: true }); continue }
    const pixel = proietta(c[id])
    if (pixel && dentro(pixel)) { out.push({ id, muro: c[id], pixel }); continue }
    // A corner outside the frame: the nearest point of one of its two sides that is inside it.
    let best = null
    for (const n of VICINI[id]) for (let k = 1; k <= 120; k++) {
      const q = [0, 1].map(i => c[id][i] + (c[n][i] - c[id][i]) * k / 120), pq = proietta(q)
      if (!pq || !dentro(pq)) continue
      const d = Math.hypot(q[0] - c[id][0], q[1] - c[id][1])
      if (!best || d < best.d) best = { muro: q, pixel: pq, d }
      break
    }
    if (best) out.push({ id, muro: best.muro, pixel: best.pixel, lato: true })
  }
  return out
}
const maniglieFisse = id => S.fisse.get(id) ?? new Map()

// ---------- time ----------
let ultimoInput = Date.now(), ultimoTick = Date.now()
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(ev, () => { ultimoInput = Date.now() }, { passive: true, capture: true })
setInterval(() => {
  const ora = Date.now(), dt = Math.min(ora - ultimoTick, 2000)
  ultimoTick = ora
  const attivo = document.visibilityState === 'visible' && ora - ultimoInput < 60000 && !!S.immagini.get(S.fotoId)?.data
  if (attivo) tempoDi(S.fotoId).ms += dt
  const ms = [...S.tempo.values()].reduce((s, t) => s + t.ms, 0), el = $('cronometro')
  el.textContent = S.scheda ? `Tempo attivo ${num(ms / 60000, 1)} min${attivo ? '' : ' · in pausa'}` : ''
  el.classList.toggle('pausa', !attivo)
  const att = document.getElementById('tempo-ricerca')
  if (att && S.ricerca) att.textContent = Math.round((ora - S.ricerca.t0) / 1000) + ' s'
}, 1000)
const tempiSessione = () => [...S.tempo].filter(([, t]) => t.ms > 0).map(([foto, t]) => ({ foto, inizio: t.inizio, minuti: R(t.ms / 60000), correzioni: t.correzioni }))

// ---------- saving, proposals, export ----------
async function salvaTutto(forza) {
  if (S.calcolo || !S.scheda) return
  const lavoro = JSON.parse(JSON.stringify(S.scheda)), tempi = [...S.tempiPrima, ...tempiSessione()]
  if (forza) S.impronta = forza
  messaggio('Salvataggio…')
  try {
    const r = await fetch('/api/scheda', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scheda: tempi.length ? { ...lavoro, tempi } : lavoro, impronta: S.impronta }) }), j = await r.json()
    if (r.status === 409) { S.conflitto = j; richiedi(); return messaggio('Salvataggio rifiutato: il file è cambiato', true) }
    if (!r.ok) return messaggio(j.errore, true)
    Object.assign(S, { impronta: j.impronta, base: JSON.stringify(lavoro), conflitto: null })
    messaggio(`Salvato · ${num(tempiSessione().reduce((s, t) => s + t.minuti, 0), 1)} min attivi`)
    richiedi()
  } catch (e) { messaggio('Salvataggio non riuscito: ' + e.message, true) }
}
async function proponi() {
  const f = fotoCorrente()
  S.calcolo = true
  messaggio('Calcolo delle proposte in corso…')
  richiedi()
  try {
    const r = await fetch('/api/proponi?foto=' + encodeURIComponent(f.id), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scheda: S.scheda }) }), j = await r.json()
    if (!r.ok) throw new Error(j.errore)
    modifica(() => { S.scheda = j.scheda }, { conta: false })
    S.sel = new Set()
    S.slittamento = j.slittamento
    S.esito.proposte = `${j.aggiunte} proposte nuove, ${j.confermate} aperture già decise ritrovate.`
    S.rifare.delete(f.id)
    messaggio(S.esito.proposte)
  } catch (e) { S.esito.proposte = e.message; messaggio('Proposte non riuscite: ' + e.message, true) }
  S.calcolo = false
  richiedi()
}
async function esportaFile() {
  if (sporca()) return messaggio('Salva prima di esportare', true)
  try {
    const r = await fetch('/api/esporta', { method: 'POST' }), j = await r.json()
    if (!r.ok) throw new Error(j.errore)
    S.esito.esporta = j.uguale ? `${j.uscita} era già aggiornato.` : `Scritto ${j.uscita}.`
    messaggio(S.esito.esporta)
  } catch (e) { S.esito.esporta = e.message; messaggio('Esportazione non riuscita', true) }
  richiedi()
}

// ---------- geometry of the views ----------
function disponi() {
  const wrap = $('prospetto-wrap'), c = $('prospetto'), { ml, mr, mt, mb } = MARGINI, { muro, piani } = S.scheda
  const yBasso = Math.min(muro.basso, piani[0].da) - .2, yAlto = Math.max(muro.alto, piani.at(-1).a) + .2
  // At rest the whole wall is in sight, and a tall one leaves room for the photo below.
  const scala = Math.min((wrap.clientWidth - ml - mr) / S.L, Math.max(260, $('viste').clientHeight * .52 - mt - mb) / (yAlto - yBasso)) * S.zoom
  dpr = window.devicePixelRatio || 1
  P = { ml, mt, scala, yBasso, yAlto, width: Math.round(ml + mr + S.L * scala), height: Math.round(mt + mb + (yAlto - yBasso) * scala) }
  dimensiona(c, P.width, P.height)
  const v = vistaFoto(), k = Math.min(($('foto-wrap').clientWidth - 2) / v.w, Math.max(240, $('viste').clientHeight - $('prospetto-wrap').offsetHeight - $('avvisi').offsetHeight - 120) / v.h, 4)
  Q = { k, v, w: Math.round(v.w * k), h: Math.round(v.h * k) }
  dimensiona($('foto'), Q.w, Q.h)
}
// The part of the photo on show: the whole of it, or the wall with a margin. Fixed once chosen, so that moving a control point does not shift the view.
function vistaFoto() {
  const f = fotoCorrente(), [w, hh] = f.size, intera = { x0: 0, y0: 0, w, h: hh }, al = alCorrente()
  if (!S.inquadra || !al?.H) return intera
  let v = S.crop.get(f.id)
  if (!v) {
    const { muro } = S.scheda, pts = [[0, muro.basso], [S.L, muro.basso], [S.L, muro.alto], [0, muro.alto]].map(p => applica(al.H, p)).concat((f.punti ?? []).map(p => p.pixel))
    const [xa, xb] = [Math.min, Math.max].map(m => m(...pts.map(p => p[0]))), [ya, yb] = [Math.min, Math.max].map(m => m(...pts.map(p => p[1])))
    const pad = .08 * Math.max(xb - xa, yb - ya) + 16, x0 = Math.max(0, xa - pad), y0 = Math.max(0, ya - pad), x1 = Math.min(w, xb + pad), y1 = Math.min(hh, yb + pad)
    v = x1 - x0 < 60 || y1 - y0 < 40 || !Number.isFinite(x0 + x1 + y0 + y1) ? intera : { x0, y0, w: x1 - x0, h: y1 - y0 }
    S.crop.set(f.id, v)
  }
  return v
}
const aSchermo = ([u, v]) => [(u - Q.v.x0) * Q.k, (v - Q.v.y0) * Q.k]
function dimensiona(c, w, hh) {
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(hh * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr) }
  c.style.width = w + 'px'
  c.style.height = hh + 'px'
}
const X = s => P.ml + s * P.scala, Y = y => P.mt + (P.yAlto - y) * P.scala
const dS = x => (x - P.ml) / P.scala, dY = py => P.yAlto - (py - P.mt) / P.scala
const rettangolo = a => [X(a.s - a.larghezza / 2), Y(a.alto), X(a.s + a.larghezza / 2), Y(a.basso)]
const contiene = (a, s, y) => Math.abs(s - a.s) <= a.larghezza / 2 && y >= a.basso && y <= a.alto
function linee() {
  const { piani } = S.scheda, l = piani.map((p, k) => ({ k, y: p.da }))
  l.push({ k: piani.length, y: piani.at(-1).a })
  piani.forEach((p, k) => { if (k && Math.abs(piani[k - 1].a - p.da) > .005) l.push({ k, y: piani[k - 1].a }) })
  return l
}
function colpisci(x, y) {
  const aperture = S.scheda.aperture
  let migliore = null
  for (const a of aperture) {
    const [x0, y0, x1, y1] = rettangolo(a), t = Math.max(3, Math.min(6, (x1 - x0) / 3, (y1 - y0) / 3))
    if (x < x0 - t || x > x1 + t || y < y0 - t || y > y1 + t) continue
    for (const [lato, d] of [['sx', Math.abs(x - x0)], ['dx', Math.abs(x - x1)], ['su', Math.abs(y - y0)], ['giu', Math.abs(y - y1)]])
      if (d <= t && (!migliore || d < migliore.d)) migliore = { tipo: 'bordo', lato, a, d }
  }
  if (migliore) return migliore
  for (const l of linee()) if (Math.abs(y - Y(l.y)) <= 5 && x > P.ml - 70 && x < X(S.L) + 12) return { tipo: 'linea', linea: l }
  const dentro = aperture.filter(a => { const [x0, y0, x1, y1] = rettangolo(a); return x >= x0 && x <= x1 && y >= y0 && y <= y1 })
  return dentro.length ? { tipo: 'corpo', a: dentro.sort((a, b) => a.larghezza * (a.alto - a.basso) - b.larghezza * (b.alto - b.basso))[0] } : null
}
const posizione = (e, c) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }

// ---------- drawing ----------
function testo(g, t, x, y, { size = 12, colore = '#fff', align = 'left', base = 'alphabetic', bold = false } = {}) {
  g.font = `${bold ? '600 ' : ''}${size}px system-ui, sans-serif`
  g.textAlign = align
  g.textBaseline = base
  g.lineWidth = 3
  g.lineJoin = 'round'
  g.strokeStyle = 'rgba(8,9,11,.85)'
  g.strokeText(t, x, y)
  g.fillStyle = colore
  g.fillText(t, x, y)
}
function tratteggio(colore) {
  const c = document.createElement('canvas'), g = c.getContext('2d')
  c.width = c.height = 10
  g.strokeStyle = colore
  g.lineWidth = 1.4
  g.beginPath()
  for (const [a, b] of [[0, 10], [-2, 2], [8, 12]]) { g.moveTo(a, b); g.lineTo(a + 10, b - 10) }
  g.stroke()
  return c
}
let trame = null
function scoperti(piano) {
  const spans = [...S.scheda.foto.flatMap(f => f.visibile ?? []), ...S.scheda.ignoti ?? []].filter(v => v.piano === piano).sort((a, b) => a.da - b.da), out = []
  let s = 0
  for (const v of spans) { if (v.da > s) out.push([s, v.da]); s = Math.max(s, v.a) }
  if (s < S.L) out.push([s, S.L])
  return out
}
function stile(a) {
  const attiva = !a.foto || a.foto.includes(S.fotoId)
  return { colore: COLORI[a.stato] ?? '#fff', tratto: TRATTO[a.stato] ?? [], alpha: attiva ? 1 : .5 }
}
function etichetta(a) {
  const nome = S.scheda.piani[a.piano]?.nome ?? 'piano ' + a.piano
  return `${a.tipo} · ${nome} · s ${num(a.s)} m · ${num(a.larghezza)} × ${num(a.alto - a.basso)} m · ${a.stato}${a.punteggio !== undefined ? ' ' + num(a.punteggio) : ''}${a.dubbi?.length ? ' · ' + a.dubbi.join(', ') : ''}`
}
function nuvoletta(g, t, x, y, larghezza, altezza) {
  g.font = '12.5px system-ui, sans-serif'
  const w = g.measureText(t).width + 14, bx = limita(x, 4, larghezza - w - 4), by = limita(y - 26, 4, altezza - 26)
  g.fillStyle = 'rgba(12,13,16,.94)'
  g.strokeStyle = '#6a6f78'
  g.lineWidth = 1
  g.beginPath()
  g.roundRect(bx, by, w, 22, 5)
  g.fill()
  g.stroke()
  g.fillStyle = '#f2f3f5'
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  g.fillText(t, bx + 7, by + 11.5)
}

function preparaPiatta() {
  const f = fotoCorrente(), im = S.immagini.get(f?.id), al = alCorrente(), { muro } = S.scheda
  if (!im?.data || !al?.H) { S.piatta = null; return }
  const chiave = [f.id, S.rapido, P.yBasso, P.yAlto, ...al.H.map(v => v.toPrecision(9))].join()
  if (S.piatta?.chiave === chiave) return
  let sImg = 20
  if (!S.rapido) {
    try { const [ds, dy] = risoluzione(al.H, [S.L / 2, (muro.basso + muro.alto) / 2]); sImg = limita(1.25 / Math.min(ds, dy), 25, 80) } catch { sImg = 40 }
  }
  const r = raddrizza(im.data, al.H, { da: 0, a: S.L, basso: P.yBasso, alto: P.yAlto, scala: sImg }), c = document.createElement('canvas')
  c.width = r.width
  c.height = r.height
  c.getContext('2d').putImageData(new ImageData(r.data, r.width, r.height), 0, 0)
  S.piatta = { chiave, canvas: c }
}

function disegnaProspetto() {
  const c = $('prospetto'), g = c.getContext('2d'), { piani, aperture } = S.scheda, f = fotoCorrente()
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, P.width, P.height)
  g.fillStyle = '#101114'
  g.fillRect(0, 0, P.width, P.height)
  const x0 = X(0), x1 = X(S.L), yT = Y(P.yAlto), yB = Y(P.yBasso)
  g.imageSmoothingQuality = 'high'
  if (S.piatta) g.drawImage(S.piatta.canvas, x0, yT, x1 - x0, yB - yT)
  else testo(g, S.immagini.get(f.id)?.errore ? 'Foto non disponibile' : 'Caricamento della foto…', (x0 + x1) / 2, (yT + yB) / 2, { size: 15, align: 'center', colore: '#a3a8b0' })
  trame ??= { scoperto: g.createPattern(tratteggio('rgba(255,90,90,.42)'), 'repeat'), ignoto: g.createPattern(tratteggio('rgba(190,195,205,.4)'), 'repeat') }
  // Floors: unseen stretches hatched in red, unknown ones in grey, the stretches of this photo underlined in cyan.
  piani.forEach((p, i) => {
    const top = Y(p.a), bottom = Y(p.da)
    g.fillStyle = trame.scoperto
    for (const [da, a] of scoperti(i)) g.fillRect(X(da), top, X(a) - X(da), bottom - top)
    g.fillStyle = trame.ignoto
    for (const v of S.scheda.ignoti ?? []) if (v.piano === i) {
      g.fillRect(X(v.da), top, X(v.a) - X(v.da), bottom - top)
      testo(g, `ignoto · ${v.resa ?? 'da decidere'}${v.motivo ? ' · ' + v.motivo : ''}`, X(v.da) + 6, top + 16, { size: 12, colore: '#d5d8de' })
    }
    for (const v of f.visibile ?? []) if (v.piano === i) { g.fillStyle = '#4dd0e1'; g.fillRect(X(v.da), bottom - 13, X(v.a) - X(v.da), 4) }
    testo(g, p.nome, 8, (top + bottom) / 2 + 4, { size: 13, bold: true, colore: '#e8e9eb' })
  })
  // Columns and bays of the export, one set for the ground floor and one for the floors above.
  for (const [lista, a, b] of [[aperture.filter(o => !o.piano), 0, 1], [aperture.filter(o => o.piano), 1, piani.length]]) {
    if (!lista.length || a >= b) continue
    const top = Y(piani[b - 1].a), bottom = Y(piani[a].da), cols = colonne(lista)
    g.strokeStyle = 'rgba(255,255,255,.28)'
    g.lineWidth = 1
    g.setLineDash([1, 5])
    for (const { s } of cols) { g.beginPath(); g.moveTo(X(s), top); g.lineTo(X(s), bottom); g.stroke() }
    g.setLineDash([])
    g.strokeStyle = 'rgba(255,255,255,.5)'
    let s = 0
    for (const { width } of campate(cols, S.L)) { s += width; g.beginPath(); g.moveTo(X(s), bottom - 8); g.lineTo(X(s), bottom); g.moveTo(X(s), top); g.lineTo(X(s), top + 8); g.stroke() }
  }
  // Floor lines.
  g.lineWidth = 1.6
  for (const l of linee()) {
    const y = Y(l.y), attiva = S.drag?.linea?.k === l.k || S.hoverLinea === l.k
    g.strokeStyle = attiva ? '#fff' : '#ffe066'
    g.lineWidth = attiva ? 2.4 : 1.6
    g.setLineDash([9, 5])
    g.beginPath()
    g.moveTo(P.ml - 36, y)
    g.lineTo(x1 + 6, y)
    g.stroke()
    g.setLineDash([])
    testo(g, num(l.y), P.ml - 40, y + 4, { size: 12, align: 'right', colore: attiva ? '#fff' : '#ffe066' })
  }
  // Openings.
  const ordinate = [...aperture].sort((a, b) => S.sel.has(a) - S.sel.has(b))
  for (const a of ordinate) {
    const [ax0, ay0, ax1, ay1] = rettangolo(a), { colore, tratto, alpha } = stile(a), sel = S.sel.has(a), hov = S.hover === a
    g.globalAlpha = alpha
    g.fillStyle = colore + (hov ? '66' : sel ? '40' : '26')
    g.fillRect(ax0, ay0, ax1 - ax0, ay1 - ay0)
    g.setLineDash(tratto)
    g.lineWidth = hov || sel ? 2.6 : 1.8
    g.strokeStyle = colore
    g.strokeRect(ax0, ay0, ax1 - ax0, ay1 - ay0)
    g.setLineDash([])
    if (sel) {
      g.strokeStyle = '#fff'
      g.lineWidth = 1.5
      g.strokeRect(ax0 - 2.5, ay0 - 2.5, ax1 - ax0 + 5, ay1 - ay0 + 5)
      g.fillStyle = '#fff'
      for (const [hx, hy] of [[(ax0 + ax1) / 2, ay0], [(ax0 + ax1) / 2, ay1], [ax0, (ay0 + ay1) / 2], [ax1, (ay0 + ay1) / 2]]) g.fillRect(hx - 3, hy - 3, 6, 6)
    }
    g.globalAlpha = 1
    if (ax1 - ax0 > 14 && ay1 - ay0 > 16) testo(g, a.tipo, (ax0 + ax1) / 2, (ay0 + ay1) / 2 + 5, { size: Math.min(18, (ax1 - ax0) * .8), bold: true, align: 'center', colore: '#fff' })
    if (a.dubbi?.length) testo(g, '!', ax1 - 7, ay0 + 14, { size: 14, bold: true, colore: '#ffb020', align: 'center' })
  }
  const { anteprima, proposta } = S.lavoroFile
  if (anteprima && proposta) {
    g.strokeStyle = '#6cb0ff'
    g.lineWidth = 2
    g.setLineDash([4, 3])
    for (const a of proposta.modifiche.values()) {
      const [x0, y0, x1, y1] = rettangolo(a)
      g.strokeRect(x0, y0, x1 - x0, y1 - y0)
    }
    g.setLineDash([])
  }
  // Ruler.
  const passo = [.5, 1, 2, 5, 10, 20].find(p => p * P.scala >= 56) ?? 20
  g.strokeStyle = '#6a6f78'
  g.lineWidth = 1
  for (let s = 0; s <= S.L + 1e-6; s += passo) {
    g.beginPath(); g.moveTo(X(s), P.mt - 4); g.lineTo(X(s), P.mt - 10); g.moveTo(X(s), yB + 4); g.lineTo(X(s), yB + 9); g.stroke()
    testo(g, num(s, passo < 1 ? 1 : 0), X(s), P.mt - 14, { size: 11.5, align: 'center', colore: '#a3a8b0' })
  }
  testo(g, 'm', x1 + 4, P.mt - 14, { size: 11.5, colore: '#a3a8b0' })
  if (S.drag?.tipo === 'rettangolo' && S.drag.mosso) {
    const { x, y, x2, y2 } = S.drag
    g.setLineDash([5, 4]); g.strokeStyle = '#fff'; g.lineWidth = 1.2
    g.strokeRect(Math.min(x, x2), Math.min(y, y2), Math.abs(x2 - x), Math.abs(y2 - y))
    g.setLineDash([])
  }
  const ap = S.drag?.items?.[0]?.a ?? (S.drag ? null : S.hover)
  if (ap) { const [bx, by] = rettangolo(ap); nuvoletta(g, S.drag?.tip ?? etichetta(ap), bx, by, P.width, P.height) }
  else if (S.drag?.tipo === 'linea' && S.drag.tip) nuvoletta(g, S.drag.tip, x0 + 12, Y(S.drag.y), P.width, P.height)
}

function polilinea(g, punti, [w], colore, spessore, tratto) {
  g.strokeStyle = colore
  g.lineWidth = spessore
  g.setLineDash(tratto)
  g.beginPath()
  let prima = null
  for (const p of punti) {
    const [x, y] = aSchermo(p)
    if (prima && Math.hypot(p[0] - prima[0], p[1] - prima[1]) < .2 * w) g.lineTo(x, y); else g.moveTo(x, y)
    prima = p
  }
  g.stroke()
  g.setLineDash([])
}
// Edges and eaves of the model, its skyline, and the edge of the sky seen in the photo: all in pixels of the original file.
function disegnaCitta(g, f) {
  const c = S.citta
  if (!S.mostraCitta || !c) return
  g.save()
  g.globalAlpha = c.chiave === JSON.stringify([f.id, f.camera, !!f.specchiata]) ? 1 : .35
  g.strokeStyle = 'rgba(120,205,255,.8)'
  g.lineWidth = 1.4
  g.beginPath()
  for (const [a, b, x, y] of c.dati.spigoli) { const [u0, v0] = aSchermo([a, b]), [u1, v1] = aSchermo([x, y]); g.moveTo(u0, v0); g.lineTo(u1, v1) }
  g.stroke()
  polilinea(g, c.dati.profilo, f.size, 'rgba(255,170,110,.9)', 1.8, [])
  polilinea(g, c.dati.cielo, f.size, 'rgba(130,255,180,.9)', 1.8, [6, 4])
  g.restore()
}
function rombo(g, [x, y], { fissa, hov, lato }) {
  const r = hov ? 10 : 8
  g.beginPath()
  g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y)
  g.closePath()
  g.fillStyle = fissa ? '#ff9f43' : '#7fd3ff'
  g.fill()
  g.lineWidth = 2
  g.strokeStyle = '#fff'
  g.stroke()
  if (lato) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fillStyle = '#16171a'; g.fill() }
  if (fissa) testo(g, 'fisso', x + 12, y - 8, { size: 11.5, colore: '#ffb766' })
}
function disegnaManiglie(g) {
  const d = S.drag?.tipo === 'maniglia' ? S.drag : null
  for (const m of maniglie()) {
    if (d?.id === m.id) continue
    const [x, y] = aSchermo(m.pixel)
    if (m.fissa && Math.hypot(m.pixel[0] - m.obiettivo[0], m.pixel[1] - m.obiettivo[1]) * Q.k > 2) {
      g.strokeStyle = 'rgba(255,159,67,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(...aSchermo(m.obiettivo)); g.stroke()
    }
    rombo(g, [x, y], { ...m, hov: S.hoverManiglia === m.id })
  }
  if (d?.mosso) rombo(g, aSchermo(d.bersaglio), { fissa: true, hov: true })
}

function disegnaFoto() {
  const c = $('foto'), g = c.getContext('2d'), f = fotoCorrente(), im = S.immagini.get(f.id), al = alCorrente(), { aperture } = S.scheda
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.fillStyle = '#101114'
  g.fillRect(0, 0, Q.w, Q.h)
  if (!im?.bmp) { testo(g, im?.errore ? 'Foto non disponibile: ' + im.errore : 'Caricamento della foto…', Q.w / 2, Q.h / 2, { size: 14, align: 'center', colore: '#a3a8b0' }); return }
  g.imageSmoothingQuality = 'high'
  const [sx, sy] = [im.bmp.width / f.size[0], im.bmp.height / f.size[1]]
  g.drawImage(im.bmp, Q.v.x0 * sx, Q.v.y0 * sy, Q.v.w * sx, Q.v.h * sy, 0, 0, Q.w, Q.h)
  if (!al?.H) return
  disegnaCitta(g, f)
  const pt = (s, y) => aSchermo(applica(al.H, [s, y]))
  const percorso = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath() }
  const { muro } = S.scheda
  g.strokeStyle = 'rgba(255,255,255,.55)'
  g.lineWidth = 1
  percorso([pt(0, muro.basso), pt(S.L, muro.basso), pt(S.L, muro.alto), pt(0, muro.alto)])
  g.stroke()
  g.setLineDash([9, 5])
  g.strokeStyle = '#ffe066'
  g.lineWidth = 1.5
  for (const l of linee()) { const [x0, y0] = pt(0, l.y), [x1, y1] = pt(S.L, l.y); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke() }
  g.setLineDash([])
  const ordinate = [...aperture].sort((a, b) => S.sel.has(a) - S.sel.has(b))
  for (const a of ordinate) {
    const { colore, tratto, alpha } = stile(a), sel = S.sel.has(a), hov = S.hover === a, w = a.larghezza / 2
    const pts = [pt(a.s - w, a.basso), pt(a.s + w, a.basso), pt(a.s + w, a.alto), pt(a.s - w, a.alto)]
    g.globalAlpha = alpha
    g.fillStyle = colore + (hov ? '77' : sel ? '55' : '22')
    percorso(pts)
    g.fill()
    g.setLineDash(tratto)
    g.lineWidth = hov || sel ? 2.8 : 1.8
    g.strokeStyle = sel ? '#fff' : colore
    g.stroke()
    g.setLineDash([])
    g.globalAlpha = 1
    const cx = pts.reduce((s, p) => s + p[0], 0) / 4, cy = pts.reduce((s, p) => s + p[1], 0) / 4
    if (Math.hypot(pts[1][0] - pts[0][0], pts[2][1] - pts[1][1]) > 18) testo(g, a.tipo, cx, cy + 5, { size: 15, bold: true, align: 'center' })
  }
  for (const p of fotoCorrente().punti ?? []) {
    const [u, v] = aSchermo(p.pixel), calcolo = p.uso !== 'verifica', hov = S.hoverPunto === p
    if (p.muro) {
      const [pu, pv] = pt(...p.muro)
      g.strokeStyle = '#ff5c5c'
      g.lineWidth = 2
      g.beginPath(); g.moveTo(u, v); g.lineTo(pu, pv); g.stroke()
      g.beginPath(); g.moveTo(pu - 5, pv - 5); g.lineTo(pu + 5, pv + 5); g.moveTo(pu - 5, pv + 5); g.lineTo(pu + 5, pv - 5); g.stroke()
    }
    g.beginPath()
    g.arc(u, v, hov ? 8 : 6, 0, 7)
    g.fillStyle = calcolo ? '#4da3ff' : '#ff8bd0'
    g.fill()
    g.lineWidth = 2
    g.strokeStyle = '#fff'
    g.stroke()
    const sc = al.scarti?.[fotoCorrente().punti.filter(q => q.muro).indexOf(p)]
    const destra = u > Q.w - 190
    testo(g, `${p.nota ?? ''}${sc ? ` ${num(sc.pixel, 1)} px` : ''}`, destra ? u - 10 : u + 10, v - 8, { size: 12.5, align: destra ? 'right' : 'left' })
  }
  disegnaManiglie(g)
  if (S.hover) { const [x, y] = pt(S.hover.s - S.hover.larghezza / 2, S.hover.alto); nuvoletta(g, etichetta(S.hover), x, y, Q.w, Q.h) }
}

// ---------- pointer on the straightened view ----------
const prospetto = $('prospetto')
function cursore(hit) {
  prospetto.style.cursor = !hit ? 'crosshair' : hit.tipo === 'linea' ? 'ns-resize' : hit.tipo === 'bordo' ? (hit.lato === 'sx' || hit.lato === 'dx' ? 'ew-resize' : 'ns-resize') : S.sel.has(hit.a) ? 'move' : 'pointer'
}
prospetto.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !S.scheda) return
  prospetto.focus()
  const [x, y] = posizione(e, prospetto), hit = colpisci(x, y), pre = JSON.stringify(S.scheda)
  const d = { tipo: 'rettangolo', x, y, x2: x, y2: y, s0: dS(x), yy0: dY(y), y0px: y, pre, mosso: false, shift: e.shiftKey, hit }
  if (hit?.a) {
    if (e.shiftKey) { if (S.sel.has(hit.a)) { S.sel.delete(hit.a); d.tipo = 'niente' } else S.sel.add(hit.a) }
    else if (!S.sel.has(hit.a)) S.sel = new Set([hit.a])
    if (d.tipo !== 'niente') {
      d.tipo = hit.tipo === 'bordo' ? 'bordo' : 'sposta'
      d.lato = hit.lato
      d.items = [...S.sel].map(a => ({ a, s: a.s, larghezza: a.larghezza, basso: a.basso, alto: a.alto }))
    }
  } else if (hit?.tipo === 'linea') { d.tipo = 'linea'; d.linea = hit.linea }
  else { d.base = new Set(e.shiftKey ? S.sel : []); S.sel = new Set(d.base) }
  S.drag = d
  prospetto.setPointerCapture(e.pointerId)
  richiedi()
})
prospetto.addEventListener('pointermove', e => {
  const [x, y] = posizione(e, prospetto), d = S.drag
  if (!d) {
    const hit = colpisci(x, y), a = hit?.a ?? null
    cursore(hit)
    const l = hit?.tipo === 'linea' ? hit.linea.k : null
    if (a !== S.hover || l !== S.hoverLinea) { S.hover = a; S.hoverLinea = l; richiedi({ pannello: false }) }
    return
  }
  if (!d.mosso && Math.hypot(x - d.x, y - d.y) < 3) return
  d.mosso = true
  const ds = R(dS(x) - d.s0), dy = R(dY(y) - d.yy0), { aperture } = S.scheda
  if (d.tipo === 'rettangolo') {
    Object.assign(d, { x2: x, y2: y })
    const [ax, bx, ay, by] = [Math.min(d.x, x), Math.max(d.x, x), Math.min(d.y, y), Math.max(d.y, y)]
    S.sel = new Set([...d.base, ...aperture.filter(a => { const [x0, y0, x1, y1] = rettangolo(a); return x1 >= ax && x0 <= bx && y1 >= ay && y0 <= by })])
  } else if (d.tipo === 'sposta') {
    if (Math.abs(y - d.y0px) > 7) d.verticale = true
    const lo = Math.max(...d.items.map(i => -(i.s - i.larghezza / 2))), hi = Math.min(...d.items.map(i => S.L - (i.s + i.larghezza / 2))), mov = lo <= hi ? limita(ds, lo, hi) : ds
    for (const i of d.items) {
      i.a.s = R(i.s + mov)
      if (d.verticale) { i.a.basso = R(i.basso + dy); i.a.alto = R(i.alto + dy) }
      manuale(i.a)
    }
    d.tip = d.items.length === 1 ? `s ${num(d.items[0].a.s)} m · ${num(d.items[0].a.basso)}–${num(d.items[0].a.alto)} m` : `${d.items.length} aperture · ${num(mov)} m`
  } else if (d.tipo === 'bordo') {
    for (const i of d.items) {
      const w = i.larghezza, sx = i.s - w / 2, dx = i.s + w / 2
      if (d.lato === 'sx') { const m = limita(ds, -sx, w - .2); i.a.s = R(i.s + m / 2); i.a.larghezza = R(w - m) }
      else if (d.lato === 'dx') { const m = limita(ds, .2 - w, S.L - dx); i.a.s = R(i.s + m / 2); i.a.larghezza = R(w + m) }
      else if (d.lato === 'su') i.a.alto = R(Math.max(i.basso + .2, i.alto + dy))
      else i.a.basso = R(Math.min(i.alto - .2, i.basso + dy))
      manuale(i.a)
    }
    const a = d.items[0].a
    d.tip = `${num(a.larghezza)} × ${num(a.alto - a.basso)} m`
  } else if (d.tipo === 'linea') {
    const { piani, muro } = S.scheda, { k } = d.linea, n = piani.length
    const lo = k ? piani[k - 1].da + .3 : muro.basso - 3, hi = k < n ? piani[k].a - .3 : muro.alto + 3
    const nuovo = R(limita(dY(y), Math.min(lo, hi), hi))
    if (k) piani[k - 1].a = nuovo
    if (k < n) piani[k].da = nuovo
    d.tip = `${num(nuovo)} m`
    d.y = nuovo
  }
  richiedi({ pannello: false })
})
prospetto.addEventListener('pointerup', e => {
  const d = S.drag
  if (!d) return
  S.drag = null
  if (d.tipo === 'rettangolo') { if (!d.mosso && !d.shift) S.sel = new Set() }
  else if (!d.mosso && d.tipo === 'sposta' && !d.shift && S.sel.size > 1) S.sel = new Set([d.hit.a])
  else if (d.mosso) fine(d.pre)
  richiedi()
})
prospetto.addEventListener('pointercancel', () => { if (S.drag?.mosso) ripristina(S.drag.pre); S.drag = null; richiedi() })
prospetto.addEventListener('pointerleave', () => { if (!S.drag && (S.hover || S.hoverLinea !== null)) { S.hover = null; S.hoverLinea = null; richiedi({ pannello: false }) } })
prospetto.addEventListener('dblclick', e => {
  const [x, y] = posizione(e, prospetto)
  if (!colpisci(x, y) && x >= X(0) && x <= X(S.L)) aggiungi(R(dS(x)), dY(y))
})

// ---------- pointer on the photo ----------
const canvasFoto = $('foto')
const suFoto = e => posizione(e, canvasFoto).map((v, i) => v / Q.k + [Q.v.x0, Q.v.y0][i])
function sotto(e) {
  const al = alCorrente(), f = fotoCorrente(), [u, v] = suFoto(e)
  const vicino = p => Math.hypot((p[0] - u) * Q.k, (p[1] - v) * Q.k)
  const maniglia = maniglie().find(m => vicino(m.pixel) < 13), punto = (f.punti ?? []).find(p => vicino(p.pixel) < 9)
  if (maniglia || punto || !al?.inversa) return { maniglia, punto }
  const [s, y] = applica(al.inversa, [u, v])
  return { punto, a: S.scheda.aperture.filter(a => contiene(a, s, y)).sort((a, b) => a.larghezza * (a.alto - a.basso) - b.larghezza * (b.alto - b.basso))[0] }
}
canvasFoto.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !S.scheda) return
  const { punto, a, maniglia } = sotto(e)
  if (maniglia) { S.drag = { tipo: 'maniglia', id: maniglia.id, muro: maniglia.muro, bersaglio: maniglia.pixel, camera0: structuredClone(fotoCorrente().camera), pre: JSON.stringify(S.scheda), mosso: false, x: e.clientX, y: e.clientY }; canvasFoto.setPointerCapture(e.pointerId) }
  else if (punto) { S.drag = { tipo: 'punto', punto, pre: JSON.stringify(S.scheda), mosso: false, x: e.clientX, y: e.clientY }; canvasFoto.setPointerCapture(e.pointerId) }
  else if (a) { if (e.shiftKey) { S.sel.has(a) ? S.sel.delete(a) : S.sel.add(a) } else S.sel = new Set([a]) }
  else if (!e.shiftKey) S.sel = new Set()
  richiedi()
})
canvasFoto.addEventListener('pointermove', e => {
  const d = S.drag
  if (d?.tipo === 'punto') {
    if (!d.mosso && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 3) return
    d.mosso = true
    S.rapido = true
    const [u, v] = suFoto(e), [w, hh] = fotoCorrente().size
    d.punto.pixel = [R(limita(u, 0, w), 1), R(limita(v, 0, hh), 1)]
    ricalcola(S.fotoId)
    richiedi({ pannello: false })
    return
  }
  if (d?.tipo === 'maniglia') return trascinaManiglia(e, d)
  if (d) return
  const { punto, a, maniglia } = sotto(e)
  canvasFoto.style.cursor = maniglia || punto ? 'grab' : a ? 'pointer' : 'default'
  if (a !== S.hover || punto !== S.hoverPunto || maniglia?.id !== S.hoverManiglia) { S.hover = a ?? null; S.hoverPunto = punto ?? null; S.hoverManiglia = maniglia?.id ?? null; richiedi({ pannello: false }) }
})
// Live: the camera that moves least while this corner and the ones fixed before fall on the pixels where they were put.
function trascinaManiglia(e, d) {
  if (!d.mosso && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 3) return
  d.mosso = true
  S.rapido = true
  const f = fotoCorrente(), [w, hh] = f.size, [u, v] = suFoto(e), dritto = ([x, y]) => f.specchiata ? [w - x, y] : [x, y]
  d.bersaglio = [limita(u, 0, w), limita(v, 0, hh)]
  const fisse = [...maniglieFisse(f.id)].filter(([id]) => id !== d.id).map(([, m]) => ({ muro: m.muro, pixel: dritto(m.pixel) }))
  try {
    const c = adattaPosa(d.camera0, f.size, S.scheda.muro, [...fisse, { muro: d.muro, pixel: dritto(d.bersaglio) }])
    f.camera = { pose: c.pose, fov: c.fov, roll: c.roll }
  } catch (err) { return messaggio('Camera non calcolabile: ' + err.message, true) }
  ricalcola(f.id)
  programmaCitta()
  richiedi({ pannello: false })
}
canvasFoto.addEventListener('pointerup', () => {
  const d = S.drag
  if (d?.tipo !== 'punto' && d?.tipo !== 'maniglia') return
  S.drag = null
  S.rapido = false
  if (d.tipo === 'maniglia' && d.mosso) {
    const f = fotoCorrente()
    f.camera = tonda(f.camera)
    f.posa = { metodo: 'a mano' }
    S.fisse.set(f.id, new Map([...maniglieFisse(f.id), [d.id, { muro: d.muro, pixel: d.bersaglio.map(v => R(v, 1)) }]]))
    fine(d.pre)
    cameraCambiata(f.id)
  } else if (d.mosso) fine(d.pre)
  richiedi()
})
canvasFoto.addEventListener('pointerleave', () => { if (!S.drag && (S.hover || S.hoverPunto || S.hoverManiglia)) { S.hover = null; S.hoverPunto = null; S.hoverManiglia = null; richiedi({ pannello: false }) } })

// ---------- the panel ----------
const campoNumero = (etichetta, valore, onchange, k, { passo = .01, titolo } = {}) =>
  h('label', { class: 'campo', title: titolo }, h('span', null, etichetta), h('input', { type: 'number', step: passo, value: valore === undefined ? '' : String(R(valore)), placeholder: '—', 'data-k': k, onchange: e => { const v = e.target.valueAsNumber; if (Number.isFinite(v)) onchange(v) }, onkeydown: invio }))
const invio = e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { e.target.value = e.target.defaultValue; e.target.blur() } }
const nomePiano = i => S.scheda.piani[i]?.nome ?? 'piano ' + i

function pannelloSelezione() {
  const sel = [...S.sel], { aperture } = S.scheda, proposte = aperture.filter(a => a.stato === 'proposta')
  const generali = [
    h('div', { class: 'azioni' },
      bottone(`Seleziona le proposte (${proposte.length})`, () => { S.sel = new Set(proposte); richiedi() }, { disabilitato: !proposte.length, titolo: 'Tasto P', k: 'sel-proposte' }),
      bottone('Seleziona la fila', selezionaFila, { disabilitato: !sel.length, titolo: 'Tasto R: tutte le aperture dello stesso piano', k: 'sel-fila' }),
      bottone('Tutte', () => { S.sel = new Set(aperture); richiedi() }, { disabilitato: !aperture.length, titolo: 'Ctrl+A', k: 'sel-tutte' })),
  ]
  if (!sel.length) return ricostruisci($('sez-selezione'), [h('p', { class: 'tenue' }, 'Nessuna apertura selezionata. Clic su un\'apertura, Maiusc+clic per aggiungerne altre, rettangolo sullo sfondo per sceglierne molte. Doppio clic sul prospetto per aggiungerne una.'), generali])
  const comune = c => { const v = new Set(sel.map(a => a[c])); return v.size === 1 ? [...v][0] : undefined }
  const a0 = sel[0], g = comune('piano') !== undefined || sel.every(a => !a.piano) ? gruppo(a0) : null
  const stati = comune('stato')
  const intro = sel.length === 1
    ? [h('p', null, h('span', { class: `bollino ${a0.stato}` }), h('b', null, `${a0.tipo} · ${nomePiano(a0.piano)}`), ` · ${a0.stato}`, a0.punteggio !== undefined ? ` · punteggio ${num(a0.punteggio)}` : ''),
      a0.dubbi?.length ? h('p', { class: 'att' }, 'Dubbi: ' + a0.dubbi.join(', ')) : null, h('p', { class: 'tenue' }, 'Visibile in: ' + (a0.foto?.join(', ') || '—'))]
    : [h('p', null, h('b', null, `${sel.length} aperture`), ` · ${[...new Set(sel.map(a => nomePiano(a.piano)))].join(', ')}`)]
  ricostruisci($('sez-selezione'), [
    intro,
    h('div', { class: 'riga' },
      h('label', { class: 'campo' }, h('span', null, 'Tipo'),
        h('select', { 'data-k': 'tipo', disabled: !g, onchange: e => e.target.value && assegna('tipo', e.target.value), value: comune('tipo') ?? '' },
          comune('tipo') === undefined ? h('option', { value: '' }, '—') : null,
          g ? Object.entries(NOMI[g]).map(([l, n]) => h('option', { value: l }, `${l} · ${n}`)) : null))),
    h('div', { class: 'riga' },
      campoNumero('Larghezza', comune('larghezza'), v => assegna('larghezza', v), 'larghezza', { titolo: 'Metri' }),
      sel.length === 1 ? campoNumero('Centro s', a0.s, v => assegna('s', v), 's', { titolo: 'Metri dal bordo sinistro' }) : null),
    h('div', { class: 'riga' },
      campoNumero('Quota bassa', comune('basso'), v => assegna('basso', v), 'basso', { titolo: 'Quota assoluta in metri' }),
      campoNumero('Quota alta', comune('alto'), v => assegna('alto', v), 'alto', { titolo: 'Quota assoluta in metri' })),
    h('div', { class: 'riga' },
      h('label', { class: 'campo' }, h('span', null, 'Stato'),
        h('select', { 'data-k': 'stato', onchange: e => e.target.value && assegna('stato', e.target.value), value: stati ?? '' },
          stati === undefined ? h('option', { value: '' }, '—') : null, ['proposta', 'osservato', 'stimato'].map(s => h('option', { value: s }, s))))),
    h('div', { class: 'azioni' },
      bottone('Conferma (Invio)', conferma, { classe: 'primario', disabilitato: !sel.some(a => a.stato === 'proposta'), k: 'conferma' }),
      bottone('Stimato (E)', stima, { k: 'stima', disabilitato: stati === 'stimato' }),
      bottone('Cancella (Canc)', cancella, { classe: 'pericolo', k: 'cancella' })),
    h('label', { class: 'campo' }, h('span', null, 'Motivo dello scarto'), h('select', { id: 'motivo', 'data-k': 'motivo', title: 'Registrato in `scartate` per le proposte cancellate: una nuova inferenza non le ripropone' }, MOTIVI.map(m => h('option', { value: m, selected: m === S.motivo }, m)))),
    generali,
  ])
  const m = $('motivo')
  if (m) m.onchange = () => { S.motivo = m.value }
}
function selezionaFila() {
  const piani = new Set([...S.sel].map(a => a.piano))
  S.sel = new Set(S.scheda.aperture.filter(a => piani.has(a.piano)))
  richiedi()
}

function applicaFile(calcola) {
  try {
    const modifiche = calcola()
    if (!modifiche.size) return messaggio('Nessuna proposta da modificare.')
    modifica(() => {
      S.scheda = applicaModificheFile(S.scheda, modifiche)
      S.sel = new Set([...S.sel].map(a => modifiche.get(a) ?? a))
      S.hover = null
    })
    messaggio(`${modifiche.size} proposte modificate. Verificale prima di confermarle.`)
  } catch (e) { messaggio(e.message, true) }
}

function pannelloFile() {
  const lavoro = S.lavoroFile, { piani, aperture } = S.scheda
  const proposte = aperture.filter(a => a.stato === 'proposta')
  const proposta = allineamentoRegolare(S.scheda)
  lavoro.proposta = proposta
  const campate = campateRipetute(S.scheda)
  const centri = campate.map(c => c.s).join(',')
  if (centri !== lavoro.centri) {
    lavoro.centri = centri
    lavoro.tipi.clear()
  }
  const disponibili = new Set(proposte.map(a => a.piano))
  if (!disponibili.has(lavoro.piano)) lavoro.piano = disponibili.values().next().value ?? 0
  const residenziali = [...disponibili].filter(i => i > 0).sort((a, b) => a - b)
  ricostruisci($('sez-file'), [
    h('h3', null, 'Allineamento regolare'),
    proposta
      ? [h('p', null, `${proposta.modifiche.size} proposte dal piano ${nomePiano(proposta.piani[0])} al piano ${nomePiano(proposta.piani.at(-1))}. Passo ${num(proposta.passo)} m.`),
        h('div', { class: 'azioni' },
          bottone(lavoro.anteprima ? 'Nascondi anteprima' : 'Mostra anteprima', () => { lavoro.anteprima = !lavoro.anteprima; richiedi() }, { k: 'anteprima-file' }),
          bottone('Applica allineamento', () => applicaFile(() => allineamentoRegolare(S.scheda)?.modifiche ?? new Map()), { disabilitato: !lavoro.anteprima, k: 'applica-file' })),
        lavoro.anteprima ? h('p', { class: 'tenue' }, 'I contorni azzurri mostrano le nuove quote sul prospetto.') : null]
      : h('p', { class: 'tenue' }, 'Nessuna sequenza regolare da proporre.'),
    h('h3', null, 'Spostamento della fila'),
    h('div', { class: 'riga' },
      h('label', { class: 'campo' }, h('span', null, 'Piano'), h('select', {
        'data-k': 'piano-fila', disabled: !disponibili.size, value: String(lavoro.piano), onchange: e => { lavoro.piano = +e.target.value },
      }, piani.map((p, i) => disponibili.has(i) ? h('option', { value: String(i) }, p.nome) : null))),
      h('label', { class: 'campo' }, h('span', null, 'Sposta di (m)'), h('input', {
        id: 'delta-fila', type: 'number', step: .01, value: lavoro.delta, placeholder: '±0,00', 'data-k': 'delta-fila',
        disabled: !disponibili.size, oninput: e => { lavoro.delta = e.target.value },
      }))),
    bottone('Sposta la fila', () => applicaFile(() => spostaFila(S.scheda, lavoro.piano, $('delta-fila').valueAsNumber)), {
      disabilitato: !disponibili.size, k: 'sposta-fila',
    }),
    h('h3', null, 'Schema finestre e logge'),
    residenziali.length
      ? [h('p', { class: 'tenue' }, 'Scegli i piani e il tipo per ciascuna campata, indicata in metri dal bordo sinistro.'),
        h('div', { class: 'riga' }, residenziali.map(i => h('label', { class: 'campo' },
          h('input', { type: 'checkbox', 'data-k': 'schema-piano-' + i, checked: lavoro.piani.has(i), onchange: e => {
            if (e.target.checked) lavoro.piani.add(i)
            else lavoro.piani.delete(i)
            richiedi()
          } }), piani[i].nome))),
        h('div', { class: 'campate' }, campate.map(({ s, list }, i) => list.some(a => a.stato === 'proposta')
          ? h('label', { class: 'campo' }, num(s), h('select', {
            'aria-label': `Tipo della campata a ${num(s)} m`, 'data-k': 'schema-campata-' + i, value: lavoro.tipi.get(i) ?? '', onchange: e => {
              if (e.target.value) lavoro.tipi.set(i, e.target.value)
              else lavoro.tipi.delete(i)
              richiedi()
            },
          }, h('option', { value: '' }, '—'), h('option', { value: 'W' }, 'Finestra'), h('option', { value: 'L' }, 'Loggia')))
          : null)),
        bottone('Applica lo schema', () => applicaFile(() => tipiPerCampata(S.scheda, lavoro.piani, lavoro.tipi)), {
          disabilitato: !residenziali.some(i => lavoro.piani.has(i)) || !lavoro.tipi.size, k: 'applica-schema',
        })]
      : h('p', { class: 'tenue' }, 'Servono proposte su almeno un piano superiore.'),
    h('p', { class: 'tenue' }, 'Le operazioni modificano le proposte fuori dai tratti ignoti e dalle posizioni scartate.'),
  ])
}

function pannelloMancanze() {
  const { aperture } = S.scheda, conta = s => aperture.filter(a => a.stato === s).length
  let problemi
  try { problemi = mancanze(S.scheda) } catch (e) { problemi = ['Controllo non riuscito: ' + e.message] }
  S.problemi = problemi
  ricostruisci($('sez-mancanze'), [
    h('p', null, ['proposta', 'osservato', 'stimato'].map(s => [h('span', { class: `bollino ${s}` }), `${conta(s)} ${s === 'proposta' ? 'proposte' : s === 'osservato' ? 'osservate' : 'stimate'}   `])),
    problemi.length ? [h('p', { class: 'att' }, `${problemi.length} ${problemi.length === 1 ? 'cosa manca' : 'cose mancano'} per esportare`), h('ul', { class: 'elenco' }, problemi.map(p => h('li', null, p)))]
      : h('p', { class: 'ok' }, 'La scheda è completa: si può esportare.'),
  ])
}

function pannelloProposte() {
  const f = fotoCorrente(), scartate = S.scheda.scartate ?? []
  ricostruisci($('sez-proposte'), [
    h('div', { class: 'azioni' }, bottone(S.calcolo ? 'Calcolo in corso…' : `Proponi da ${f.id}`, proponi, { disabilitato: S.calcolo, k: 'proponi', titolo: 'Segmenta la foto e unisce le proposte senza toccare le decisioni già prese' })),
    f.proposte ? h('p', { class: 'tenue' }, 'Modello: ' + f.proposte) : h('p', { class: 'tenue' }, 'Nessuna proposta da questa foto.'),
    S.esito.proposte ? h('p', null, S.esito.proposte) : null,
    scartate.length ? [h('h3', null, `Scartate (${scartate.length})`), h('ul', { class: 'elenco' }, scartate.map((s, i) => h('li', null, `${s.tipo} · ${nomePiano(s.piano)} · s ${num(s.s)} m · ${s.motivo} `, h('button', { type: 'button', class: 'piccolo', title: 'Togli dalle scartate: una nuova inferenza potrà riproporla', 'data-k': 'scarto' + i, onclick: () => modifica(() => S.scheda.scartate.splice(i, 1)) }, '×'))))] : null,
  ])
}

function pannelloCamera(f) {
  const e = etichettaPosa(f), cand = S.candidate.get(f.id), fisse = maniglieFisse(f.id).size
  const occupato = S.ricerca || S.rifinendo
  const regole = f.camera ? REGOLE.map(r => h('div', { class: 'regola' }, h('span', { class: 'nome' }, r.nome),
    h('input', { type: 'number', step: r.passo, value: String(R(r.leggi(f.camera))), 'data-k': 'r-' + r.k, title: r.unita, onchange: ev => { const v = ev.target.valueAsNumber; if (Number.isFinite(v)) regola(r, v); else richiedi() }, onkeydown: invio }),
    h('span', { class: 'unita' }, r.unita),
    h('span', { class: 'passi' }, [[-5, '−−'], [-1, '−'], [1, '+'], [5, '++']].map(([m, t]) => h('button', { type: 'button', class: 'piccolo', title: `${m > 0 ? '+' : '−'}${num(Math.abs(m) * r.passo, 1)} ${r.unita}`, 'data-k': `r-${r.k}${m}`, onclick: () => regola(r, r.leggi(f.camera) + m * r.passo) }, t))))) : null
  const mosse = f.camera ? MOSSE.map(m => h('div', { class: 'regola' }, h('span', { class: 'nome' }, m.nome), h('span', { class: 'unita' }, 'm'),
    h('span', { class: 'passi' }, [[-5, '−−'], [-1, '−'], [1, '+'], [5, '++']].map(([k, t]) => h('button', { type: 'button', class: 'piccolo', title: `${k > 0 ? '+' : '−'}${num(Math.abs(k) * m.passo, 1)} m`, 'data-k': `m-${m.k}${k}`, onclick: () => muovi(m, k * m.passo) }, t))))) : null
  return [
    e ? h('p', null, h('span', { class: 'posa ' + e.classe, title: e.titolo }, e.testo), f.posa?.margine !== undefined && f.posa.metodo === 'automatica' ? h('span', { class: 'tenue' }, ` · margine ${num(f.posa.margine, 1)}`) : null) : null,
    f.posa?.metodo === 'automatica' && f.posa.fiducia === 'incerta' ? h('p', { class: 'att' }, 'La ricerca non è sicura: controlla la sovrapposizione sulla foto, trascina gli angoli del muro dove devono stare o scegli un\'altra soluzione.') : null,
    h('div', { class: 'azioni' },
      bottone(S.ricerca?.foto === f.id ? 'Cerco…' : 'Cerca da sola', cercaDaSola, { disabilitato: !!S.ricerca, k: 'cerca', titolo: 'Trova la camera dai bordi della foto e dal modello della città: da 15 a 60 secondi' }),
      f.camera ? bottone(S.rifinendo ? 'Rifinisco…' : 'Rifinisci da qui (X)', rifinisci, { disabilitato: occupato, k: 'rifinisci', titolo: 'La camera migliore vicino a quella attuale' }) : null,
      f.camera ? bottone(`Libera gli angoli${fisse ? ` (${fisse})` : ''}`, () => { S.fisse.delete(f.id); richiedi() }, { disabilitato: !fisse, k: 'libera', titolo: 'Gli angoli già trascinati tornano liberi di muoversi' }) : null),
    S.ricerca?.foto === f.id ? h('div', { class: 'attesa' }, h('div', { class: 'barra-attesa' }), h('p', { class: 'tenue' }, 'Ricerca in corso: di solito da 15 a 60 secondi, a volte di più. Puoi continuare a lavorare. ', h('span', { id: 'tempo-ricerca' }, Math.round((Date.now() - S.ricerca.t0) / 1000) + ' s'))) : null,
    f.camera ? h('p', { class: 'tenue' }, 'Trascina i rombi agli angoli del muro sulla foto: la camera si sposta il meno possibile. Un angolo trascinato resta fisso (arancione).') : h('p', { class: 'tenue' }, 'Senza camera: il muro è allineato dai punti di controllo. «Cerca da sola» ne trova una.'),
    S.cittaErrore ? h('p', { class: 'err' }, 'Modello della città: ' + S.cittaErrore) : null,
    cand?.lista.length ? [h('h3', null, `Soluzioni trovate (${cand.lista.length})`), h('div', { class: 'candidate' }, cand.lista.map((c, i) => {
      const scelta = stessa(c, f.camera) && !!c.specchiata === !!f.specchiata
      return h('button', { type: 'button', class: 'candidata' + (scelta ? ' scelta' : ''), 'data-k': 'cand' + i, title: 'Mostra questa soluzione sulla foto e sul prospetto', onclick: () => applicaCandidata(f.id, i) },
        h('b', null, String(i + 1)), h('span', null, `punteggio ${num(c.punteggio, 1)}`), h('span', { class: 'tenue' }, `dir. ${num(c.pose[3], 0)}° · incl. ${num(c.pose[4], 1)}° · campo ${num(c.fov, 0)}°`), c.specchiata ? h('span', { class: 'att' }, 'specchiata') : null)
    }))] : null,
    f.camera ? h('details', { class: 'regolazione', open: S.regolazione, ontoggle: ev => { S.regolazione = ev.target.open } }, h('summary', null, 'Regolazione fine della camera'), regole, mosse, h('p', { class: 'tenue' }, '«−−» e «++» fanno passi cinque volte più grandi. Avanti e destra seguono la direzione della vista.')) : null,
  ]
}

function pannelloAllineamento() {
  const f = fotoCorrente(), al = alCorrente(), punti = f.punti ?? [], suMuro = punti.filter(p => p.muro)
  ricostruisci($('sez-allineamento'), [
    pannelloCamera(f),
    h('p', null, f.camera ? 'Omografia dalla posa della scheda (camera). I punti non la cambiano: mostrano solo lo scarto.' : `Omografia dai punti di controllo (${punti.filter(p => p.uso !== 'verifica' && p.muro).length} usati nel calcolo). Spostali sulla foto.`),
    al?.errore ? h('p', { class: 'err' }, 'Allineamento non calcolabile: ' + al.errore) : null,
    h('label', { class: 'campo' }, h('input', { type: 'checkbox', checked: !!f.specchiata, 'data-k': 'specchiata', onchange: e => modifica(() => { if (e.target.checked) f.specchiata = true; else delete f.specchiata }) }), h('span', { style: 'min-width:0' }, 'foto specchiata dalla fonte')),
    suMuro.length ? h('table', null,
      h('tr', null, h('th', null, 'Punto'), h('th', null, 'Uso'), h('th', null, 'Scarto'), h('th', null, '')),
      suMuro.map((p, i) => {
        const sc = al?.scarti?.[i]
        return h('tr', { class: S.hoverPunto === p ? 'evidenza' : '' }, h('td', null, p.nota || `punto ${i + 1}`),
          h('td', null, f.camera ? (p.uso ?? 'calcolo') : h('select', { 'data-k': 'uso' + i, onchange: e => modifica(() => { if (e.target.value === 'verifica') p.uso = 'verifica'; else delete p.uso }), value: p.uso ?? 'calcolo' }, h('option', { value: 'calcolo' }, 'calcolo'), h('option', { value: 'verifica' }, 'verifica'))),
          h('td', { class: sc && sc.pixel > 3 ? 'att' : '' }, sc ? `${num(sc.pixel, 1)} px · ${num(sc.metri)} m` : '—'))
      })) : h('p', { class: 'tenue' }, 'Nessun punto di controllo.'),
    suMuro.length && al?.scarti ? h('p', { class: 'tenue' }, `Scarto massimo ${num(Math.max(...al.scarti.map(s => s.pixel)), 1)} px.`) : null,
  ])
}

function pannelloTratti() {
  const f = fotoCorrente(), { piani } = S.scheda, vis = f.visibile ?? [], ignoti = S.scheda.ignoti ?? []
  const scelta = (v, chiave, onchange) => h('select', { 'data-k': chiave, onchange: e => onchange(+e.target.value), value: String(v) }, piani.map((p, i) => h('option', { value: i }, p.nome)))
  const numero = (v, chiave, onchange) => h('input', { type: 'number', step: .1, 'data-k': chiave, value: String(R(v)), onchange: e => { const x = e.target.valueAsNumber; if (Number.isFinite(x)) onchange(R(x)) }, onkeydown: invio })
  ricostruisci($('sez-tratti'), [
    h('h3', null, `Tratti visibili in ${f.id}`),
    vis.length ? h('table', null, h('tr', null, h('th', null, 'Piano'), h('th', null, 'da (m)'), h('th', null, 'a (m)'), h('th', null, '')),
      vis.map((v, i) => h('tr', null, h('td', null, scelta(v.piano, 'vp' + i, x => modifica(() => { v.piano = x }))), h('td', null, numero(v.da, 'vd' + i, x => modifica(() => { v.da = x }))), h('td', null, numero(v.a, 'va' + i, x => modifica(() => { v.a = x }))),
        h('td', null, h('button', { type: 'button', class: 'piccolo', title: 'Togli', 'data-k': 'vx' + i, onclick: () => modifica(() => { f.visibile.splice(i, 1) }) }, '×'))))) : h('p', { class: 'tenue' }, 'Nessun tratto: dichiara che cosa si vede in questa foto.'),
    h('div', { class: 'azioni' }, piani.map((p, i) => bottone(`+ ${p.nome} intero`, () => modifica(() => { (f.visibile ??= []).push({ piano: i, da: 0, a: R(S.L) }) }), { k: 'vis+' + i, titolo: 'Tutto il piano è visibile in questa foto' }))),
    h('h3', null, 'Tratti ignoti'),
    ignoti.length ? h('table', null, h('tr', null, h('th', null, 'Piano'), h('th', null, 'da'), h('th', null, 'a'), h('th', null, 'Resa'), h('th', null, '')),
      ignoti.flatMap((v, i) => [
        h('tr', null, h('td', null, scelta(v.piano, 'ip' + i, x => modifica(() => { v.piano = x }))), h('td', null, numero(v.da, 'id' + i, x => modifica(() => { v.da = x }))), h('td', null, numero(v.a, 'ia' + i, x => modifica(() => { v.a = x }))),
          h('td', null, h('select', { 'data-k': 'ir' + i, value: v.resa ?? '', onchange: e => modifica(() => { if (e.target.value) v.resa = e.target.value; else delete v.resa }) }, h('option', { value: '' }, 'scegli'), h('option', { value: 'cieco' }, 'cieco'), h('option', { value: 'stimato' }, 'stimato'))),
          h('td', null, h('button', { type: 'button', class: 'piccolo', title: 'Togli', 'data-k': 'ix' + i, onclick: () => modifica(() => { S.scheda.ignoti.splice(i, 1) }) }, '×'))),
        h('tr', null, h('td', { colSpan: 5 }, h('input', { type: 'text', placeholder: 'motivo', 'data-k': 'im' + i, value: v.motivo ?? '', onchange: e => modifica(() => { v.motivo = e.target.value }), onkeydown: invio }))),
      ])) : h('p', { class: 'tenue' }, 'Nessun tratto ignoto.'),
    h('div', { class: 'azioni' }, bottone('+ Tratto ignoto', () => modifica(() => { (S.scheda.ignoti ??= []).push({ piano: 0, da: 0, a: R(S.L), motivo: '' }) }), { k: 'ign+' })),
  ])
}

function pannelloEsporta() {
  const completa = S.problemi && !S.problemi.length, { uscita } = S.scheda
  let anteprima = ''
  if (completa) {
    try { const t = modulo(S.scheda); anteprima = t.slice(t.indexOf('export const livelli')) } catch (e) { anteprima = e.message }
  }
  ricostruisci($('sez-esporta'), completa ? [
    h('p', { class: 'tenue' }, `File di uscita: ${uscita ?? 'non indicato nella scheda'}`),
    h('pre', { tabIndex: 0 }, anteprima),
    h('div', { class: 'azioni' }, bottone('Esporta', esportaFile, { classe: 'primario', disabilitato: !uscita || sporca(), titolo: sporca() ? 'Salva prima' : 'Scrive il file di uscita', k: 'esporta' })),
    sporca() ? h('p', { class: 'att' }, 'Ci sono modifiche non salvate: salva prima di esportare.') : null,
    S.esito.esporta ? h('p', null, S.esito.esporta) : null,
  ] : [h('p', { class: 'tenue' }, 'L\'anteprima delle righe esportate compare quando la scheda è completa.')])
}

function pannelloComandi() {
  const riga = (k, t) => [h('span', null, k), h('span', null, t)]
  const k = (...t) => t.map(x => h('kbd', null, x))
  ricostruisci($('sez-comandi'), [
    h('p', null, h('span', { class: 'bollino proposta' }), 'proposta  ', h('span', { class: 'bollino osservato' }), 'osservato  ', h('span', { class: 'bollino stimato' }), 'stimato'),
    h('p', null, h('span', { class: 'bollino piano' }), 'linea di piano (trascinala)  ', h('span', { style: 'color:var(--visibile)' }, '▬'), ' tratto visibile'),
    h('p', { class: 'tenue' }, 'Rombo azzurro sulla foto: angolo del muro, trascinabile; arancione: angolo fissato. Con la città accesa: celeste gli spigoli del modello, arancione il profilo dei tetti, verde tratteggiato il bordo del cielo nella foto.'),
    h('p', { class: 'tenue' }, 'Tratteggio rosso: tratto che nessuno ha ancora dichiarato. Grigio: ignoto. Punto azzurro: punto di calcolo, rosa: di verifica, croce rossa: dove cade secondo l\'allineamento.'),
    h('details', { open: true }, h('summary', null, 'Comandi'), h('div', { class: 'comandi' },
      riga(k('doppio clic'), 'aggiunge un\'apertura (prospetto)'),
      riga(k('Maiusc', '+ clic'), 'aggiunge o toglie dalla selezione'),
      riga(k('Tab'), 'apertura seguente (Maiusc: precedente)'),
      riga(k('←', '→', '↑', '↓'), 'sposta di 5 cm (Maiusc 25, Alt 1)'),
      riga(k('Ctrl', '+ frecce'), 'larghezza ←→, altezza ↑↓'),
      riga(k('Invio'), 'conferma le proposte selezionate'),
      riga(k('E'), 'segna stimato'),
      riga(k('Canc'), 'cancella (le proposte vanno in scartate)'),
      riga(k('P'), 'seleziona le proposte'),
      riga(k('R'), 'seleziona la fila'),
      riga(k('Ctrl', 'A'), 'seleziona tutte'),
      riga(k('Esc'), 'deseleziona o annulla il trascinamento'),
      riga(k('F'), 'foto seguente'),
      riga(k('V'), 'foto intera o ingrandita sul muro'),
      riga(k('C'), 'mostra o nasconde la città sulla foto'),
      riga(k('X'), 'rifinisci la camera da qui'),
      riga(k('+', '−', '0'), 'ingrandimento'),
      riga(k('Ctrl', 'Z'), 'annulla (Ctrl+Maiusc+Z ripete)'),
      riga(k('Ctrl', 'S'), 'salva'))),
  ])
}

function avvisi() {
  const f = fotoCorrente(), al = alCorrente(), im = S.immagini.get(f.id), lista = []
  if (S.conflitto) lista.push(h('div', { class: 'avviso errore' }, h('span', null, S.conflitto.errore),
    bottone('Ricarica dal disco', () => { carica().then(() => messaggio('Ricaricata')) }, { titolo: 'Perdi le modifiche non salvate' }),
    bottone('Sovrascrivi comunque', () => salvaTutto(S.conflitto.impronta), { classe: 'pericolo' })))
  if (im?.errore) lista.push(h('div', { class: 'avviso errore' }, `Foto ${f.id}: ${im.errore}`))
  else if (im?.w && (im.w !== f.size[0] || im.h !== f.size[1])) lista.push(h('div', { class: 'avviso errore' }, `La foto scaricata è ${im.w}×${im.h} px, la scheda dice ${f.size.join('×')}: punti e aperture non cadono dove dovrebbero.`))
  if (al?.errore) lista.push(h('div', { class: 'avviso errore' }, 'Allineamento non calcolabile: ' + al.errore))
  if (al && !al.errore && al.specchiata !== !!f.specchiata) lista.push(h('div', { class: 'avviso' }, al.specchiata ? 'La foto sembra specchiata: il muro, letto da sinistra a destra, corre al contrario. Controlla scritte e targhe, poi spunta «foto specchiata dalla fonte» o correggi i punti.' : 'La foto è segnata come specchiata, ma il muro corre nel verso giusto: controlla i punti di controllo.'))
  if (S.rifare.has(f.id)) lista.push(h('div', { class: 'avviso' }, h('span', null, 'Hai cambiato la camera: le aperture già decise restano dove sono, in metri sul muro, ma le proposte vengono dalla foto e dalla vecchia camera.'),
    bottone('Proponi di nuovo', () => proponi(), { classe: 'primario', disabilitato: S.calcolo }), bottone('Ignora', () => { S.rifare.delete(f.id); richiedi() })))
  if (S.slittamento) lista.push(h('div', { class: 'avviso' }, h('span', null, `Le nuove proposte risultano spostate di ${num(S.slittamento)} m rispetto alle aperture già decise: correggi prima l'allineamento (posa o punti di controllo).`), bottone('Ho capito', () => { S.slittamento = 0; richiedi() })))
  const el = $('avvisi'), chiavi = lista.map(e => e.textContent).join('|')
  if (el.dataset.chiavi !== chiavi) { el.dataset.chiavi = chiavi; el.replaceChildren(...lista) }
}

function barra() {
  $('annulla').disabled = !S.annulla.length
  $('ripeti').disabled = !S.ripeti.length
  const sp = sporca()
  $('salva').textContent = sp ? 'Salva ●' : 'Salva'
  $('salva').disabled = S.calcolo
  const f = fotoCorrente()
  $('titolo-foto').textContent = `Foto originale ${f.id} (${f.size.join('×')} px)${f.specchiata ? ', specchiata' : ''}`
  const e = etichettaPosa(f), badge = $('posa-badge')
  badge.hidden = !e
  badge.className = 'posa ' + (e?.classe ?? '')
  badge.textContent = e?.testo ?? ''
  badge.title = e?.titolo ?? ''
}

// ---------- redraw loop ----------
let pianificato = false, daFare = { pannello: false }
function richiedi({ pannello = true } = {}) {
  daFare.pannello ||= pannello
  if (pianificato) return
  pianificato = true
  requestAnimationFrame(() => { pianificato = false; flush() })
}
function flush() {
  if (!S.scheda || !S.fotoId) return
  const { pannello } = daFare
  daFare = { pannello: false }
  // The panel and the notices first: a notice changes the room left to the views.
  if (pannello) {
    pannelloMancanze()
    pannelloSelezione()
    pannelloProposte()
    pannelloFile()
    pannelloAllineamento()
    pannelloTratti()
    pannelloEsporta()
    avvisi()
  }
  disponi()
  preparaPiatta()
  disegnaProspetto()
  disegnaFoto()
  barra()
}

// ---------- keyboard and toolbar ----------
function ciclo(delta) {
  const l = S.scheda.aperture
  if (!l.length) return false
  const i = S.sel.size === 1 ? l.indexOf([...S.sel][0]) : -1, j = i < 0 ? (delta > 0 ? 0 : l.length - 1) : i + delta
  if (j < 0 || j >= l.length) { S.sel = new Set(); richiedi(); return false }
  S.sel = new Set([l[j]])
  const wrap = $('prospetto-wrap'), x = X(l[j].s)
  if (x < wrap.scrollLeft + 40 || x > wrap.scrollLeft + wrap.clientWidth - 40) wrap.scrollLeft = x - wrap.clientWidth / 2
  richiedi()
  return true
}
function zoom(v) {
  S.zoom = limita(R(v, 2), 1, 6)
  $('zoom').value = S.zoom
  $('zoom-val').textContent = String(S.zoom).replace('.', ',') + '×'
  richiedi({ pannello: false })
}
function inquadra(v) {
  S.inquadra = v
  S.crop.clear()
  $('inquadra').checked = v
  richiedi({ pannello: false })
}
function prossimaFoto() {
  const l = S.scheda.foto, i = l.findIndex(f => f.id === S.fotoId)
  if (l.length > 1) scegliFoto(l[(i + 1) % l.length].id)
}
addEventListener('keydown', e => {
  if (!S.scheda) return
  const t = e.target, campo = t.matches?.('input, select, textarea'), tasto = e.key, ctrl = e.ctrlKey || e.metaKey, k = tasto.toLowerCase()
  if (ctrl && k === 's') { e.preventDefault(); return salvaTutto() }
  if (ctrl && (k === 'z' || k === 'y')) {
    if (t.matches?.('input[type=text], input[type=number], textarea')) return
    e.preventDefault()
    return k === 'y' || e.shiftKey ? ripeti() : annulla()
  }
  if (campo || e.altKey && !tasto.startsWith('Arrow')) return
  if (tasto === 'Escape') {
    if (S.drag) { if (S.drag.mosso) ripristina(S.drag.pre); S.drag = null; S.rapido = false; return richiedi() }
    S.sel = new Set(); return richiedi()
  }
  if (t.matches?.('button, summary, a, pre') && ['Enter', ' ', 'Tab'].includes(tasto)) return
  if (tasto === 'Tab' && t === prospetto) { if (ciclo(e.shiftKey ? -1 : 1)) e.preventDefault(); return }
  if (ctrl && k === 'a') { e.preventDefault(); S.sel = new Set(S.scheda.aperture); return richiedi() }
  if (tasto.startsWith('Arrow') && S.sel.size) {
    e.preventDefault()
    const passo = e.altKey ? .01 : e.shiftKey ? .25 : .05, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[tasto]
    return ctrl ? sposta(0, 0, d[0] * passo, d[1] * passo) : sposta(d[0] * passo, d[1] * passo)
  }
  if (ctrl) return
  if (tasto === 'Delete' || tasto === 'Backspace') { e.preventDefault(); return cancella() }
  if (tasto === 'Enter') { e.preventDefault(); return conferma() }
  if (k === 'e') return stima()
  if (k === 'r') return S.sel.size && selezionaFila()
  if (k === 'p') { S.sel = new Set(S.scheda.aperture.filter(a => a.stato === 'proposta')); return richiedi() }
  if (k === 'f') return prossimaFoto()
  if (k === 'v') return inquadra(!S.inquadra)
  if (k === 'c') return mostraCitta(!S.mostraCitta)
  if (k === 'x') return rifinisci()
  if (tasto === '+' || tasto === '=') return zoom(S.zoom + .5)
  if (tasto === '-' || tasto === '−') return zoom(S.zoom - .5)
  if (tasto === '0') return zoom(1)
})
$('annulla').onclick = annulla
$('ripeti').onclick = ripeti
$('salva').onclick = () => salvaTutto()
$('zoom').oninput = e => zoom(+e.target.value)
$('foto-sel').onchange = e => scegliFoto(e.target.value)
$('inquadra').onchange = e => inquadra(e.target.checked)
$('citta').onchange = e => mostraCitta(e.target.checked)
addEventListener('beforeunload', e => { if (sporca()) { e.preventDefault(); e.returnValue = '' } })
new ResizeObserver(() => richiedi({ pannello: false })).observe($('viste'))
carica().then(() => pannelloComandi()).catch(e => {
  document.body.append(h('p', { style: 'padding:20px;color:#ff6b6b' }, 'Impossibile caricare la scheda: ' + e.message))
})
globalThis.__revisione = { S, vista: () => ({ P, Q }), maniglie } // handle for the browser test
