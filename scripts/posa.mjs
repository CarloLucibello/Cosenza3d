// Usage: npm run posa -- [<case>] --ritrova <photo> [--da <photo>,...] | <case> [--scrivi | --aperture <wall>] | --muri=x,z[,radius] | --ritaglio <photo>[,x,y,width,height] | --proietta <pair>
// Measures where the photographs of a case were taken from, out of points marked by hand on walls of the city. Guide: docs/foto-citta/README.md
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { catalogo, scatto } from './riferimenti.mjs'
import { percorsoFoto, radice } from './facciate/archivio.mjs'
import { citta, muroDi, quotaTetto } from './facciate/citta.mjs'
import { ottica, parete } from './facciate/geometria.mjs'
import { otticaFoto } from './facciate/ottica.mjs'
import { fotoRiservate } from './facciate/riservate.mjs'
import { mediana, testo } from './facciate/scheda.mjs'
import { calcola, ruotato } from '#city3d/foto/posa-punti'
import { cerca, impostaRicerca, impostaRicercaCatalogo, stimaCamera } from './posa/ritrova.mjs'

const cartella = join(radice, 'docs/verifica-fronti/isolati'), manifesto = join(radice, 'docs/riferimenti/confronti/issue-61.json')
const uscita = join(radice, '.cache/posa')
const n2 = v => v === null || v === undefined || !Number.isFinite(v) ? '–' : v.toFixed(2)

let perId
const edificio = id => {
  const b = (perId ??= new Map(citta().edifici.map(b => [b.id, b]))).get(id)
  if (!b) throw new Error('Sagoma sconosciuta: ' + id)
  return b
}

/** Names become numbers: the ends of a side of a footprint, its roof line, the ground. */
export function sciogli(caso, ottiche = new Map()) {
  const { ground } = citta(), muri = {}, lati = {}
  for (const [nome, m] of Object.entries(caso.muri ?? {})) {
    if (m.sagoma) { const b = edificio(m.sagoma), { da, a } = muroDi(b, m.lato); lati[nome] = b; muri[nome] = { da, a, gira: m.gira, sagoma: m.sagoma } } else muri[nome] = m
  }
  const punti = caso.punti.map(p => {
    if (p.mondo) return p
    if (!muri[p.muro]) throw new Error(`Punto «${p.nome}»: muro ${p.muro} assente`)
    const piano = parete(muri[p.muro]), s = p.s === 'inizio' ? 0 : p.s === 'fine' ? piano.lunghezza : p.s
    if (p.y !== 'suolo' && p.y !== 'tetto') return { ...p, s }
    const b = lati[p.muro], out = p.y === 'suolo' ? (p.out ?? 0) + .3 : 0
    if (p.y === 'tetto' && !(b?.roof && b.source === 'LiDAR')) throw new Error(`Punto «${p.nome}»: la sagoma non ha un tetto dal rilievo`)
    return { ...p, s, y: s => { const [x, , z] = piano.punto([s, 0], out); return p.y === 'suolo' ? ground(x, z) : quotaTetto(b, [x, z]) } }
  })
  return { muri, punti, suolo: ground, foto: caso.foto.map(f => {
    const { ottica = f.ottica ?? ottiche.get(f.id), ...posa } = f.posa ?? {}
    return { id: f.id, size: f.size, camera: f.camera, ...ottica && !f.specchiata && { ottica }, ...posa }
  }) }
}

/** What stops a camera from being used, in words. */
export function giudizio(r, foto, { verificheRichieste = true } = {}) {
  const mie = r.letture.flatMap(l => l.scatti.filter(s => s.foto === foto.id).map(s => ({ ...s, uso: l.uso, riscontro: l.riscontro,
    scartoM: l.nota.s || l.nota.y || l.scatti.length > 1 || !l.muro ? l.scartoM : null })))
  const calcolo = mie.filter(m => m.uso === 'calcolo' && m.scartoPx !== null)
  const medio = Math.sqrt(calcolo.reduce((s, m) => s + m.scartoPx ** 2, 0) / calcolo.length), verifiche = mie.filter(m => m.uso === 'verifica' && m.scartoM !== null), sigma = r.sigma[r.camere.findIndex((_, i) => r.ordine[i] === foto.id)]
  const incerta = Math.hypot(sigma.x, sigma.z), motivi = []
  if (!Number.isFinite(medio) || !Number.isFinite(incerta) || mie.some(v => v.scartoPx === null))
    motivi.push('posa indeterminata o punti non proiettabili')
  if (r.libertà < 3) motivi.push('i punti bastano appena a trovare la camera, aggiungine altri')
  if (medio > 8) motivi.push(`scarto medio ${medio.toFixed(1)} px`)
  if (incerta > 1) motivi.push(`posizione incerta di ${incerta.toFixed(1)} m`)
  if (r.ambigue.some(a => a.foto === foto.id)) motivi.push('un’altra posizione spiega quasi altrettanto bene i punti')
  const massimo = Math.max(0, ...verifiche.map(v => v.scartoM))
  const massimoPx = Math.max(0, ...mie.filter(v => v.scartoM === null && v.residuoVerificaPx1280)
    .map(v => Math.hypot(...v.residuoVerificaPx1280)))
  const gruppi = Map.groupBy(mie.filter(m => m.residuoVerificaPx1280), m => m.riscontro)
  const riscontri = [...gruppi].map(([geometria, punti]) => ({
    geometria, punti: punti.length, residuoPx1280: [0, 1].map(k => mediana(punti.map(p => p.residuoVerificaPx1280[k]))),
  }))
  const concordi = riscontri.filter(({ residuoPx1280: [x, y] }, i) => Math.hypot(x, y) >= 5 &&
    riscontri.some(({ residuoPx1280: [u, v] }, j) => i !== j && Math.hypot(u, v) >= 5 &&
      x * u + y * v >= .8 * Math.hypot(x, y) * Math.hypot(u, v)))
  if (concordi.length) motivi.push(`scarto sistematico su geometrie distinte (${concordi.map(r => r.geometria).join(', ')})`)
  if (verificheRichieste && !verifiche.length && !riscontri.length) motivi.push('nessun punto di verifica')
  else if (massimo > .5) motivi.push(`un punto di verifica cade a ${n2(massimo)} m dal suo posto`)
  if (massimoPx > 8) motivi.push(`un punto di verifica ha uno scarto di ${n2(massimoPx)} px su 1280`)
  return { medio, incerta, motivi, riscontri }
}

export const risolviCaso = (caso, ottiche) => { const dati = sciogli(caso, ottiche); return { ...calcola(dati), ordine: caso.foto.map(f => f.id), dati } }

function archiviDiCaso(caso, soloMisure = false) {
  const zone = catalogo(), pubbliche = zone.flatMap(z => z.foto)
  const catalogate = new Map(pubbliche.map(f => [f.id, f.sha256]))
  const cartellaFronte = join(radice, '.cache/raccolta/fronte'), manifestoFronte = join(cartellaFronte, 'fronte.json')
  const privateFronte = caso.foto.some(f => f.file !== undefined)
    ? JSON.parse(readFileSync(manifestoFronte, 'utf8')).foto ?? [] : []
  const privatePerId = new Map(privateFronte.map(f => [f.id, f]))
  const riservate = fotoRiservate(radice, [...pubbliche, ...privateFronte])
  const controllo = new Set([...riservate.ids, ...(caso.controllo ?? [])].map(id => scatto(id)))
  const impronte = new Set([...riservate.digests, ...[...pubbliche, ...privateFronte].filter(f => controllo.has(scatto(f.id))).map(f => f.sha256)])
  const percorsi = new Map(), ottiche = new Map(), impronteFoto = new Map()
  const viste = new Set()
  for (const f of caso.foto) {
    const locale = privatePerId.get(f.id)
    const sha = locale?.sha256 ?? catalogate.get(f.id)
    if (controllo.has(scatto(f.id)) || impronte.has(sha) || f.uso === 'verifica' || f.ruolo === 'verifica' || f.riservata || f.esclusaStime || locale?.esclusaStime)
      throw new Error('Foto riservata al controllo: ' + f.id)
    if (!sha || f.sha256 !== undefined && f.sha256 !== sha) throw new Error('Impronta della foto non valida: ' + f.id)
    if (viste.has(sha) || viste.has(scatto(f.id))) throw new Error('Scatto ripetuto: ' + f.id)
    viste.add(sha)
    viste.add(scatto(f.id))
    impronteFoto.set(f.id, sha)
    let percorso, ottica
    if (f.file === undefined) {
      if (soloMisure && catalogate.has(f.id)) continue
      percorso = percorsoFoto(f.id, zone)
    } else {
      if (catalogate.has(f.id) || !locale || f.file !== locale.file || !/^[a-f0-9]{64}$/.test(locale.sha256)
        || f.sha256 !== undefined && locale.sha256 !== f.sha256 || locale.size?.length !== 2 || !locale.size.every((v, i) => v === f.size[i]))
        throw new Error(`${f.id}: la foto locale deve corrispondere a fronte.json`)
      const directory = realpathSync(cartellaFronte)
      percorso = realpathSync(resolve(radice, f.file))
      if (!percorso.startsWith(directory + sep)) throw new Error(`${f.id}: la foto locale è fuori dalla cartella del fronte`)
      const sha256 = createHash('sha256').update(readFileSync(percorso)).digest('hex')
      if (sha256 !== locale.sha256) throw new Error(`${f.id}: la foto locale non ha l’impronta di fronte.json`)
      ottica = locale.ottica
    }
    percorsi.set(f.id, percorso)
    if (!f.posa?.fov && !f.posa?.centro && f.posa?.ottica === undefined && f.ottica === undefined
      && !f.specchiata) ottiche.set(f.id, locale ? ottica : otticaFoto(percorso, f.size))
  }
  return { percorsi, ottiche, impronteFoto }
}

const arrotonda = ({ pose, fov, roll, centro }) => ({ pose: pose.map(v => +v.toFixed(2)), fov: +fov.toFixed(2), roll: +roll.toFixed(2), ...centro && { centro: centro.map(v => +v.toFixed(3)) } })

async function tavola(foto, camera, r, caso, percorso) {
  const image = await loadImage(readFileSync(percorso)), [w, h] = foto.size, k = 1600 / Math.max(w, h), canvas = createCanvas(Math.round(w * k), Math.round(h * k)), ctx = canvas.getContext('2d'), view = ottica(camera, foto.size)
  if (image.width !== w || image.height !== h) throw new Error(`${foto.id}: la foto misura ${image.width}×${image.height}, il caso dice ${w}×${h}`)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height); ctx.lineWidth = 2; ctx.font = 'bold 15px sans-serif'; ctx.shadowColor = 'black'; ctx.shadowBlur = 3
  const at = p => p?.map(v => v * k)
  const usati = new Set(r.letture.filter(l => l.scatti.some(s => s.foto === foto.id)).map(l => l.muro))
  for (const [nome, muro] of Object.entries(r.dati.muri)) if (usati.has(nome)) {
    const piano = parete(muro), { ground } = citta(), b = caso.muri[nome].sagoma && edificio(caso.muri[nome].sagoma)
    const angoli = [0, piano.lunghezza].map(s => { const [x, , z] = piano.punto([s, 0]); return [[s, ground(x, z)], [s, b?.roof ? quotaTetto(b, [x, z]) : ground(x, z) + 10]] })
    const poly = [angoli[0][0], angoli[0][1], angoli[1][1], angoli[1][0]].map(p => at(view.pixel(piano.punto(p))))
    if (poly.includes(null) || poly.includes(undefined)) continue
    ctx.strokeStyle = '#35c4ff'; ctx.beginPath(); poly.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath(); ctx.stroke()
  }
  for (const p of r.dati.punti) {
    const l = r.letture.find(l => l.nome === p.nome), q = at(p.pixel[foto.id])
    if (!q) continue
    const m = p.mondo ?? (l.s === null || l.y === null ? null : parete(r.dati.muri[p.muro]).punto([l.s, l.y], p.out ?? 0)), v = m && at(view.pixel(m))
    ctx.strokeStyle = ctx.fillStyle = p.uso === 'verifica' ? '#7dff6a' : '#ffe600'
    ctx.beginPath(); ctx.moveTo(q[0] - 9, q[1]); ctx.lineTo(q[0] + 9, q[1]); ctx.moveTo(q[0], q[1] - 9); ctx.lineTo(q[0], q[1] + 9); ctx.stroke(); ctx.fillText(p.nome, q[0] + 9, q[1] - 6)
    if (v) { ctx.strokeStyle = '#ff3df2'; ctx.beginPath(); ctx.arc(v[0], v[1], 6, 0, 7); ctx.stroke() }
  }
  const file = join(foto.file ? join(radice, '.cache/raccolta/fronte') : uscita, `${caso.id}-${foto.id}.jpg`)
  await writeFile(file, canvas.toBuffer('image/jpeg', 88), { mode: 0o600 })
  return file
}

/** A piece of the photograph, enlarged, with the pixels of the original file along its sides: points are read here. */
async function ritaglio(arg) {
  const [id, ...n] = arg.split(','), image = await loadImage(readFileSync(percorsoFoto(id))), [x, y, w, h] = n.length === 4 ? n.map(Number) : [0, 0, image.width, image.height]
  const k = Math.min(1500 / w, 1500 / h), M = 46, canvas = createCanvas(Math.round(w * k) + M, Math.round(h * k) + M), ctx = canvas.getContext('2d')
  ctx.fillStyle = '#16181c'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(image, x, y, w, h, M, M, w * k, h * k)
  const step = [5, 10, 20, 50, 100, 200, 500, 1000].find(s => s * k >= 70) ?? 2000
  ctx.font = '13px sans-serif'; ctx.fillStyle = 'white'; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1
  for (let u = Math.ceil(x / step) * step; u <= x + w; u += step) { const p = M + (u - x) * k; ctx.fillText(u, p - 12, 30); ctx.beginPath(); ctx.moveTo(p, M - 6); ctx.lineTo(p, canvas.height); ctx.stroke() }
  for (let v = Math.ceil(y / step) * step; v <= y + h; v += step) { const p = M + (v - y) * k; ctx.fillText(v, 4, p + 4); ctx.beginPath(); ctx.moveTo(M - 6, p); ctx.lineTo(canvas.width, p); ctx.stroke() }
  await mkdir(uscita, { recursive: true })
  const file = join(uscita, `ritaglio-${id}${n.length ? '-' + n.join('-') : ''}.png`)
  await writeFile(file, canvas.toBuffer('image/png'))
  console.log(`${image.width}×${image.height}\n${file}`)
}

const dentro = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c } return c }

/** The outlines of the walls of the city over a photograph, from the camera its pair has now: which footprint and side is which. */
async function proietta(id) {
  const coppia = JSON.parse(readFileSync(manifesto, 'utf8')).find(c => c.id === id)
  if (!coppia) throw new Error('Coppia sconosciuta: ' + id)
  const image = await loadImage(readFileSync(percorsoFoto(coppia.foto))), k = 1600 / Math.max(image.width, image.height), canvas = createCanvas(Math.round(image.width * k), Math.round(image.height * k)), ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  const { edifici, ground } = citta(), { pose } = coppia.camera, view = ottica(coppia.camera, [canvas.width, canvas.height]), righe = []
  ctx.font = 'bold 13px sans-serif'; ctx.lineWidth = 1.5; ctx.shadowColor = 'black'; ctx.shadowBlur = 3
  for (const b of edifici) b.ring.forEach((p, i) => {
    if (Math.hypot(p[0] - pose[0], p[1] - pose[2]) > 160 || b.party?.includes(i)) return
    const muro = muroDi(b, i), piano = parete(muro), su = s => { const [x, , z] = piano.punto([s, 0]); return b.roof ? quotaTetto(b, [x, z]) : ground(x, z) + b.h }, giu = s => { const [x, , z] = piano.punto([s, 0]); return ground(x, z) }
    if (piano.lunghezza < 2.5 || piano.coordinate(pose).out < .3) return
    const poly = [[0, giu(0)], [0, su(0)], [piano.lunghezza, su(piano.lunghezza)], [piano.lunghezza, giu(piano.lunghezza)]].map(q => view.pixel(piano.punto(q)))
    if (poly.includes(null) || !poly.some(([u, v]) => u > 0 && u < canvas.width && v > 0 && v < canvas.height) || Math.abs(poly[0][0] - poly[3][0]) < 14) return
    // Only what the camera sees: the middle of the wall, near its top, with nothing before it.
    const [mx, , mz] = piano.punto([piano.lunghezza / 2, 0], .3), visto = su(piano.lunghezza / 2) - 1
    if (edifici.some(o => { if (o === b || Math.hypot(o.ring[0][0] - pose[0], o.ring[0][1] - pose[2]) > 220) return false; let vicino = false; for (let t = .02; t < .98 && !vicino; t += .02) { const [x, z] = [pose[0] + t * (mx - pose[0]), pose[2] + t * (mz - pose[2])]; vicino = dentro(o.ring, x, z) && (o.roof ? quotaTetto(o, [x, z]) : ground(x, z) + o.h) > pose[1] + t * (visto - pose[1]) } return vicino })) return
    const n = righe.push({ n: righe.length, sagoma: b.id, lato: i, metri: +piano.lunghezza.toFixed(2), suolo: muro.basso, tetto: muro.alto, rilievo: b.source ?? '–', distanza: Math.round(Math.hypot((muro.da[0] + muro.a[0]) / 2 - pose[0], (muro.da[1] + muro.a[1]) / 2 - pose[2])) }) - 1
    ctx.strokeStyle = ctx.fillStyle = `hsl(${n * 67 % 360} 100% 65%)`
    ctx.beginPath(); poly.forEach((q, j) => j ? ctx.lineTo(...q) : ctx.moveTo(...q)); ctx.closePath(); ctx.stroke()
    ctx.fillText(String(n), (poly[0][0] + poly[2][0]) / 2 - 6, Math.max(14, Math.min(canvas.height - 6, (poly[1][1] + poly[2][1]) / 2 + 16)))
  })
  await mkdir(uscita, { recursive: true })
  const file = join(uscita, `proiezione-${id}.jpg`)
  await writeFile(file, canvas.toBuffer('image/jpeg', 90))
  console.table(righe); console.log(file)
}

function muriVicini(arg) {
  const [x, z, r = 25] = arg.split(',').map(Number), righe = []
  for (const b of citta().edifici) b.ring.forEach((p, i) => {
    const q = b.ring[(i + 1) % b.ring.length], t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / (Math.hypot(q[0] - p[0], q[1] - p[1]) ** 2 || 1))), d = Math.hypot(p[0] + t * (q[0] - p[0]) - x, p[1] + t * (q[1] - p[1]) - z)
    if (d > r || b.party?.includes(i)) return
    const m = muroDi(b, i)
    righe.push({ sagoma: b.id, lato: i, distanza: +d.toFixed(1), da: m.da.map(v => v.toFixed(1)).join(', '), a: m.a.map(v => v.toFixed(1)).join(', '), metri: +parete(m).lunghezza.toFixed(2), suolo: m.basso, tetto: m.alto, rilievo: b.source ?? '–' })
  })
  console.table(righe.sort((a, b) => a.distanza - b.distanza))
}

/** One pair per line, as the manifest is written. */
export const riga = v => Array.isArray(v) ? '[' + v.map(riga).join(', ') + ']' : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, w]) => `${JSON.stringify(k)}: ${riga(w)}`).join(', ') + '}' : JSON.stringify(v)

async function ritrova(caso, id, da) {
  if (caso && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(caso.id)) throw new Error('ID del caso non valido')
  const casi = caso ? [] : readdirSync(cartella).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(readFileSync(join(cartella, f), 'utf8')))
  const impostazioni = caso ? impostaRicerca(caso, id, da) : impostaRicercaCatalogo(casi, id)
  const r = cerca(impostazioni), trovato = casi.find(c => c.id === r.caso)
  const fonte = caso ?? (trovato && { ...trovato, foto: trovato.foto.filter(f => f.id !== id) })
  const { camera, risultato, usati, motivo } = fonte ? stimaCamera(r, sciogli(fonte)) : { usati: [], motivo: r.motivo }
  const stima = risultato && giudizio(risultato, r.destinazione, { verificheRichieste: false })
  const rapporto = { ...r, camera: stima?.motivi.length === 0 ? arrotonda(camera) : null, usati,
    scartoMedioPx1280: stima?.medio ?? null, incertezzaM: stima?.incerta ?? null,
    motivi: [...fonte ? ['rivedere a mano i punti ritrovati e misurare la gronda di verifica'] : [], ...(motivo ? [motivo] : stima.motivi)] }
  const base = join(uscita, `${caso ? caso.id + '-' : ''}${id}-ritrova`)
  await mkdir(uscita, { recursive: true })
  await writeFile(base + '.json', JSON.stringify(rapporto, null, 2) + '\n')
  const validi = r.punti.filter(p => p.pixel)
  if (r.casi) {
    const assenti = r.ignorate.filter(f => f.motivo === 'manca una copia locale conforme al catalogo').length
    console.log(`${id} · ${r.riferimenti.length} riferimenti confrontati in ${r.casi.length} casi${assenti ? ` · ${assenti} copie locali mancanti` : ''}`)
    if (r.caso) console.log(`  Caso ritrovato: ${r.caso}`)
  }
  if (fonte) console.log(`${id} · ${validi.length}/${r.punti.length} punti ritrovati · ${validi.filter(p => p.scartoPx1280 !== null).length} con più riscontri`)
  for (const { foto, abbinamenti } of r.confronti) console.log(`  ${foto} · ${abbinamenti} abbinamenti`)
  if (caso) for (const { foto, motivo } of r.ignorate) console.log(`  ${foto} · ${motivo}`)
  if (stima) console.log(`  scarto medio ${n2(stima.medio)} px su 1280 · posizione ± ${n2(stima.incerta)} m`)
  if (rapporto.camera) console.log(`  posa proposta ${rapporto.camera.pose.join(', ')} · campo ${rapporto.camera.fov}°`)
  console.log(`  ${fonte ? 'DA RIVEDERE' : 'RICERCA FERMA'} · ${rapporto.motivi.join(' · ')}\n  ${base}.json`)
  if (validi.length) {
    const image = await loadImage(readFileSync(percorsoFoto(id, impostazioni.zone)))
    const [w, h] = r.destinazione.size, k = Math.min(1, 1600 / Math.max(w, h))
    if (image.width !== w || image.height !== h) throw new Error(`${id}: la foto orientata non misura ${w}×${h} px`)
    const canvas = createCanvas(Math.round(w * k), Math.round(h * k)), ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    ctx.font = 'bold 15px sans-serif'; ctx.shadowColor = 'black'; ctx.shadowBlur = 4; ctx.lineWidth = 2
    for (const { nome, pixel, scartoPx1280 } of validi) {
      const [x, y] = pixel.map(v => v * k)
      ctx.strokeStyle = ctx.fillStyle = scartoPx1280 === null ? '#ffe600' : '#35c4ff'
      ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.stroke(); ctx.fillText(nome, x + 7, y - 6)
    }
    await writeFile(base + '.jpg', canvas.toBuffer('image/jpeg', 88))
    console.log(`  ${base}.jpg`)
  }
  if (!rapporto.camera) process.exitCode = 2
}

export async function apertureDelCaso(caso, nome, sam = false) {
  const m = caso.muri?.[nome], aperture = !sam && caso.aperture?.[nome]
  if (!m) throw Error('Muro sconosciuto: ' + nome)
  const { percorsi, ottiche, impronteFoto } = archiviDiCaso(caso, !caso.punti && Boolean(aperture))
  const r = caso.punti && risolviCaso(caso, ottiche)
  const muro = { ...m, ...m.sagoma && muroDi(edificio(m.sagoma), m.lato) }
  if (r?.gira[nome]) Object.assign(muro, ruotato(muro, r.gira[nome]))
  const { frontiMisurati, riscontri } = await import('./ciclo/misure.mjs')
  const fronti = r ? [] : frontiMisurati()
  const giudizi = r ? caso.foto.map(f => ({ foto: f.id, ...giudizio(r, f) })) : []
  const foto = caso.foto.map((f, i) => {
    let camera
    if (r) {
      if (!giudizi[i].motivi.length) camera = r.camere[i]
    } else {
      const fonte = fronti.find(v => v.foto.id === f.id && v.foto.sha256 === f.sha256 &&
        v.foto.size.every((x, i) => x === f.size[i]) && v.scala)
      if (fonte) {
        const { larghezza, gronda } = riscontri(fonte)
        if (larghezza.stato === 'compatibile' && gronda.stato === 'compatibile' && gronda.indipendente) camera = fonte.foto.camera
      }
    }
    return { id: f.id, serie: f.serie, size: f.size, sha256: impronteFoto.get(f.id), camera, livello: camera ? 'sicura' : 'incerta' }
  })
  if (aperture) {
    const { misuraAperture } = await import('./serie/correzione.mjs')
    return { muro, giudizi, ...misuraAperture({ muro, foto, aperture }) }
  }
  const { leggiAperture, maschere } = await import('./raccolta/aperture.mjs')
  const sicure = foto.filter(f => f.camera).map(f => ({ ...f, file: percorsi.get(f.id), larghezza: f.size[0], altezza: f.size[1] }))
  if (sicure.length > 1) maschere(sicure)
  return { muro, giudizi, ...leggiAperture(muro, sicure, m.sagoma) }
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { proietta: { type: 'string' }, scrivi: { type: 'boolean' }, muri: { type: 'string' }, ritaglio: { type: 'string' }, ritrova: { type: 'string' }, da: { type: 'string' }, aperture: { type: 'string' }, sam: { type: 'boolean' } } })
  if (values.sam && !values.aperture) throw Error('--sam richiede --aperture')
  if (values.aperture !== undefined && (values.scrivi || values.ritrova || values.muri || values.proietta || values.ritaglio))
    throw Error('--aperture si usa da solo con un caso e il nome di un muro')
  const ricerca = values.ritrova !== undefined
  if (values.da !== undefined && !ricerca) throw new Error('--da richiede --ritrova')
  if (ricerca && (values.scrivi || values.proietta || values.muri || values.ritaglio)) throw new Error('--ritrova produce soltanto una proposta da rivedere')
  if (values.muri) return muriVicini(values.muri)
  if (values.ritaglio) return ritaglio(values.ritaglio)
  if (values.proietta) return proietta(values.proietta)
  const [nome] = positionals
  if (ricerca && !nome) {
    if (values.da !== undefined) throw new Error('--da richiede un caso di riferimento')
    return ritrova(null, values.ritrova)
  }
  const file = [nome, join(cartella, nome + '.json')].find(f => f && existsSync(f) && f.endsWith('.json'))
  if (!file) throw new Error('Indica un caso di docs/verifica-fronti/isolati/ o il percorso del suo JSON')
  const caso = JSON.parse(readFileSync(file, 'utf8'))
  if (ricerca) return ritrova(caso, values.ritrova, values.da)
  if (![caso.id, ...caso.foto.map(f => f.id)].every(id => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)))
    throw new Error('ID del caso o della foto non valido')
  if (values.aperture !== undefined) {
    const rapporto = await apertureDelCaso(caso, values.aperture, values.sam)
    const dir = caso.foto.some(f => f.file) ? join(radice, '.cache/raccolta/fronte') : uscita
    const file = join(dir, caso.id + (values.sam ? '-sam' : '') + '-aperture.json')
    await mkdir(dir, { recursive: true, mode: 0o700 })
    await writeFile(file, JSON.stringify({ nome: values.aperture, ...rapporto }, null, 1), { mode: 0o600 })
    console.table(rapporto.aperture.map(a => ({ id: a.id, larghezza: a.larghezza, altezza: a.altezza, base: a.rettangolo?.basso, 'offset m': a.out,
      profondità: a.profondita?.motivo,
      esito: a.correzione ? a.tipo === null ? 'geometria, tipo incerto' : 'proposta' : a.difetti.at(-1)?.motivo })))
    console.log(...rapporto.motivi ?? [], file)
    for (const g of rapporto.giudizi.filter(g => g.motivi.length)) console.log(`${g.foto} · DA RIVEDERE · ${g.motivi.join(' · ')}`)
    if (!rapporto.aperture.some(a => a.correzione)) process.exitCode = 2
    return
  }
  const { percorsi, ottiche } = archiviDiCaso(caso)
  const r = risolviCaso(caso, ottiche)
  await mkdir(uscita, { recursive: true })
  console.log(`${caso.id} · ${r.libertà} misure in più delle incognite`)
  for (const [m, g] of Object.entries(r.gira)) console.log(`Muro ${m} ruotato di ${n2(g)}° rispetto alla sagoma`)
  let ferme = 0
  for (const [i, foto] of caso.foto.entries()) {
    const c = arrotonda(r.camere[i]), g = giudizio(r, foto), s = r.sigma[i]
    console.log(`\n${foto.id}\n  posa ${c.pose.join(', ')} · campo ${c.fov}°${foto.posa?.fov ? ' (noto)' : ` ± ${n2(s.fov)}`} · rollio ${c.roll}°${c.centro ? ` · centro ${c.centro.join(', ')}` : ''}`)
    console.log(`  scarto medio ${g.medio.toFixed(1)} px su 1280, posizione ± ${n2(g.incerta)} m, quota ± ${n2(s.y)} m${g.motivi.length ? '\n  DA RIVEDERE · ' + g.motivi.join('; ') : ' · utilizzabile'}`)
    console.log('  ' + await tavola(foto, r.camere[i], r, caso, percorsi.get(foto.id)))
    if (g.motivi.length) ferme++
    if (values.scrivi) foto.camera = c
  }
  console.log('\nDettagli in metri dall’estremo sinistro del muro e di quota assoluta. L’asterisco indica un’ipotesi della scheda. I punti di verifica sono esclusi dalla calibrazione e controllano l’accordo con la geometria di riferimento.')
  console.table(r.letture.map(l => ({ nome: l.nome, muro: l.muro ?? 'nel mondo', uso: l.uso, s: n2(l.s) + (l.nota.s ? '*' : ''), y: n2(l.y) + (l.nota.y ? '*' : ''), 'scarto m': n2(l.scartoM), px: l.scatti.map(s => s.scartoPx === null ? '–' : s.scartoPx.toFixed(1)).join(' / '), foto: l.scatti.length })))
  if (values.scrivi && ferme) console.log('Camere invariate. Restano pose da rivedere.')
  if (values.scrivi && !ferme) {
    await writeFile(file, testo(caso) + '\n')
    const righe = readFileSync(manifesto, 'utf8').split('\n'), cambiate = []
    for (const [i, line] of righe.entries()) {
      if (!line.startsWith('  {')) continue
      const c = JSON.parse(line.replace(/,$/, '')), foto = caso.foto.find(f => f.id === c.foto)
      if (!foto) continue
      if (Math.abs(c.camera.size[0] / c.camera.size[1] / (foto.size[0] / foto.size[1]) - 1) > .02) { console.log(`Coppia ${c.id}: è un ritaglio di altre proporzioni, la sua camera non cambia`); continue }
      const { centro: _, ...resto } = c.camera
      c.camera = { ...resto, ...foto.camera }
      righe[i] = '  ' + riga(c) + (line.endsWith(',') ? ',' : '')
      cambiate.push(c.id)
    }
    if (cambiate.length) await writeFile(manifesto, righe.join('\n'))
    console.log(`Camere scritte in ${file}${cambiate.length ? ` e nelle coppie ${cambiate.join(', ')}` : ''}`)
  }
  if (ferme) process.exitCode = 2
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
