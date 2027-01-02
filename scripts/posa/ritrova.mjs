import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { catalogo, scatto } from '../riferimenti.mjs'
import { percorsoFoto, radice } from '../facciate/archivio.mjs'
import { ottica, parete } from '../facciate/geometria.mjs'
import { otticaFoto } from '../facciate/ottica.mjs'
import { fotoRiservate } from '../facciate/riservate.mjs'
import { calcola, scalaDi, sulPiano } from '#city3d/foto/posa-punti'

const distanza = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const media = v => v.reduce((s, x) => s + x, 0) / v.length
const mediana = v => {
  const valori = v.toSorted((a, b) => a - b)
  return (valori[Math.floor((v.length - 1) / 2)] + valori[Math.floor(v.length / 2)]) / 2
}

export function concordanza(confronti, size) {
  const gruppi = new Map()
  for (const { foto, punti } of confronti) for (const p of punti) {
    if (!gruppi.has(p.nome)) gruppi.set(p.nome, [])
    gruppi.get(p.nome).push({ foto, ...p })
  }
  return [...gruppi].map(([nome, riscontri]) => {
    const validi = riscontri.filter(p => p.pixel)
    if (!validi.length) return { nome, riscontri, motivo: 'nessuna trasformazione utile' }
    const scartoPx1280 = Math.max(...validi.flatMap(a => validi.map(b => distanza(a.pixel, b.pixel)))) / scalaDi(size)
    if (scartoPx1280 > 8) return { nome, riscontri, scartoPx1280, motivo: 'foto discordi' }
    const pixel = [0, 1].map(i => media(validi.map(p => p.pixel[i])))
    return { nome, pixel, scartoPx1280: validi.length > 1 ? scartoPx1280 : null, riscontri }
  })
}

function fotoDiLavoro(zone, controlli) {
  const foto = zone.flatMap(z => z.foto), catalogate = new Map(foto.map(f => [f.id, f]))
  const riservate = fotoRiservate(radice, foto)
  const protette = new Set([...riservate.ids, ...controlli].map(f => scatto(f)))
  const protetta = ({ id, sha256 }) => protette.has(scatto(id)) || riservate.digests.has(sha256)
  const verifica = (id, sha256) => {
    const f = catalogate.get(id)
    if (!f || sha256 !== undefined && f.sha256 !== sha256) throw new Error('Foto o impronta fuori catalogo: ' + id)
    if (protetta(f)) throw new Error('Foto riservata al controllo: ' + id)
    return f
  }
  return { catalogate, protetta, verifica }
}

const misurata = f => f?.camera?.pose?.length === 5 && f.camera.pose.every(Number.isFinite) && f.camera.fov > 0 && f.camera.fov < 180 && f.sha256
const puntiDiLavoro = (caso, id) => (caso.punti ?? []).filter(p => p.uso !== 'verifica' && p.pixel[id]).map(p => ({ nome: p.nome, pixel: p.pixel[id] }))
const zoneDiVerifica = (caso, id) => [
  ...(caso.punti ?? []).filter(p => p.uso === 'verifica' && p.pixel[id]).map(p => [p.pixel[id], p.pixel[id]]),
  ...(caso.fronti ?? []).filter(f => f.foto === id && f.scala?.pixel?.length === 2).map(f => f.scala.pixel),
]

export function impostaRicerca(caso, id, da, zone = catalogo()) {
  const { verifica } = fotoDiLavoro(zone, caso.controllo ?? [])
  const destinazione = verifica(id), nota = caso.foto.find(f => f.id === id)
  if (nota && nota.sha256 !== destinazione.sha256) throw new Error('Impronta del caso diversa dal catalogo: ' + id)
  if (nota?.specchiata) throw new Error('Foto specchiata: ' + id)
  const scelte = da === undefined ? caso.foto.filter(f => f.id !== id && f.camera).map(f => f.id) : [...new Set(da.split(','))]
  const viste = new Set([scatto(id)]), impronte = new Set([destinazione.sha256]), ignorate = [], riferimenti = []
  for (const nome of scelte) {
    const f = caso.foto.find(f => f.id === nome), fonte = verifica(nome, f?.sha256)
    if (viste.has(scatto(nome)) || impronte.has(fonte.sha256)) {
      ignorate.push({ foto: nome, motivo: 'stesso scatto' })
      continue
    }
    if (!misurata(f)) throw new Error('Serve una camera misurata nel caso per ' + nome)
    if (f.specchiata) throw new Error('Foto specchiata: ' + nome)
    const punti = puntiDiLavoro(caso, nome)
    if (!punti.length) {
      ignorate.push({ foto: nome, motivo: 'nessun punto di calcolo' })
      continue
    }
    viste.add(scatto(nome))
    impronte.add(fonte.sha256)
    riferimenti.push({ id: nome, sha256: fonte.sha256, size: f.size, punti, esclusi: zoneDiVerifica(caso, nome) })
  }
  if (!riferimenti.length) throw new Error('Servono altre foto di lavoro con camera e punti misurati nello stesso caso')
  return { destinazione: { id, sha256: destinazione.sha256, ...nota?.size && { size: nota.size } }, riferimenti, ignorate, zone }
}

export function impostaRicercaCatalogo(casi, id, zone = catalogo()) {
  const { catalogate, protetta, verifica } = fotoDiLavoro(zone, casi.flatMap(c => c.controllo ?? []))
  const { sha256 } = verifica(id), gruppo = scatto(id)
  const riferimenti = [], ignorate = []
  for (const caso of casi) for (const f of caso.foto ?? []) {
    if (f.id === id || !misurata(f) || f.specchiata) continue
    const fonte = catalogate.get(f.id)
    if (!fonte || fonte.sha256 !== f.sha256 || protetta(fonte)) continue
    if (scatto(f.id) === gruppo || f.sha256 === sha256) {
      ignorate.push({ foto: f.id, caso: caso.id, motivo: 'stesso scatto' })
      continue
    }
    const punti = puntiDiLavoro(caso, f.id)
    if (!punti.length) continue
    const esclusi = casi.flatMap(c => zoneDiVerifica(c, f.id))
    riferimenti.push({ caso: caso.id, id: f.id, sha256: f.sha256, size: f.size, punti, esclusi })
  }
  return { destinazione: { id, sha256 }, riferimenti, ignorate, zone, automatico: true }
}

export function scegliCaso(confronti, size) {
  const perCaso = Map.groupBy(confronti, c => c.caso)
  const candidati = [...perCaso].map(([caso, esiti]) => {
    const punti = concordanza(esiti, size), validi = punti.filter(p => p.pixel)
    const distanzaMinima = 24 * scalaDi(size)
    const compatibile = validi.some((a, i) => validi.slice(i + 1).some(b => distanza(a.pixel, b.pixel) >= distanzaMinima))
    const riferimenti = esiti.map(({ foto, abbinamenti, punti, motivo }) => ({ foto, abbinamenti, ritrovati: punti.filter(p => p.pixel).length, motivo }))
    return { caso, punti, validi: validi.length, compatibile, riferimenti }
  }).sort((a, b) => b.validi - a.validi || a.caso.localeCompare(b.caso))
  const compatibili = candidati.filter(c => c.compatibile)
  const scelto = compatibili.length === 1 ? compatibili[0] : null
  const motivo = compatibili.length > 1 ? 'più casi compatibili: ' + compatibili.map(c => c.caso).join(', ')
    : compatibili.length === 0 ? 'nessun caso con due dettagli distinti riconosciuti' : undefined
  const casi = candidati.map(({ punti, ...resto }) => resto)
  return { caso: scelto?.caso ?? null, punti: scelto?.punti ?? [], casi, motivo }
}

export function cerca({ destinazione, riferimenti, ignorate, zone, automatico }) {
  const file = percorsoFoto(destinazione.id, zone), fonti = [], viste = new Set(), copie = new Map()
  ignorate = [...ignorate]
  for (const r of riferimenti) {
    const chiave = `${r.caso}/${scatto(r.id)}`, impronta = `${r.caso}/${r.sha256}`
    if (automatico && (viste.has(chiave) || viste.has(impronta))) {
      ignorate.push({ foto: r.id, caso: r.caso, motivo: 'stesso scatto' })
      continue
    }
    if (!copie.has(r.id)) copie.set(r.id, percorsoFoto(r.id, zone, { facoltativa: automatico }))
    if (!copie.get(r.id)) {
      ignorate.push({ foto: r.id, caso: r.caso, motivo: 'manca una copia locale conforme al catalogo' })
      continue
    }
    viste.add(chiave)
    viste.add(impronta)
    fonti.push({ ...r, file: copie.get(r.id) })
  }
  if (!fonti.length) return { destinazione, riferimenti: [], ignorate, confronti: [], caso: null, casi: [], punti: [], motivo: 'nessuna foto di riferimento disponibile in cache' }
  const dati = { destinazione: { ...destinazione, file }, riferimenti: fonti }
  const input = JSON.stringify(dati)
  const { size, confronti } = JSON.parse(execFileSync('uv', ['run', '--script', join(radice, 'scripts/posa-ritrova.py')],
    { cwd: radice, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'], maxBuffer: 8 << 20 }))
  const scelta = automatico ? scegliCaso(confronti, size) : { punti: concordanza(confronti, size) }
  const ottica = otticaFoto(file, size)
  return { destinazione: { ...destinazione, size, ...ottica && { ottica } }, riferimenti: fonti.map(({ id, sha256, size, caso }) => ({ id, sha256, size, caso })), ignorate,
    confronti: confronti.filter(c => !automatico || c.caso === scelta.caso).map(({ foto, abbinamenti }) => ({ foto, abbinamenti })), ...scelta }
}

export function stimaCamera(ricerca, { foto, punti, muri, suolo }) {
  const { destinazione, punti: proposte } = ricerca
  const misurate = new Map(foto.filter(f => f.camera && f.id !== destinazione.id).map(f => [f.id, f]))
  const viste = new Map([...misurate].map(([id, f]) => [id, ottica(f.camera, f.size)]))
  const noti = new Map(punti.filter(p => p.uso !== 'verifica').map(p => [p.nome, p]))
  const osservati = proposte.filter(p => p.pixel).flatMap(({ nome, pixel, riscontri }) => {
    const p = noti.get(nome), pixelNuovo = { [destinazione.id]: pixel }
    if (p.mondo) return [{ nome, mondo: p.mondo, pixel: pixelNuovo }]
    const muro = muri[p.muro]
    if (muro.gira) return []
    const piano = parete(muro)
    const coordinate = riscontri.filter(r => r.pixel).map(r => sulPiano(viste.get(r.foto), piano, p.pixel[r.foto], p.out ?? 0)).filter(Boolean)
    if (!coordinate.length) return []
    const s = Number.isFinite(p.s) ? p.s : mediana(coordinate.map(c => c.s))
    const y = typeof p.y === 'function' ? p.y(s) : Number.isFinite(p.y) ? p.y : mediana(coordinate.map(c => c.y))
    return Number.isFinite(s) && Number.isFinite(y) ? [{ nome, muro: p.muro, s, y, out: p.out, pixel: pixelNuovo }] : []
  })
  const nota = foto.find(f => f.id === destinazione.id)
  const incognite = 6 + Number(!nota?.fov) + Number(Boolean(nota?.centro))
  const minimo = Math.ceil((incognite + 3) / 2), usati = osservati.map(p => p.nome)
  if (osservati.length < minimo) return { usati, motivo: `servono almeno ${minimo} punti con coordinate nel mondo` }
  const [iniziale] = ricerca.confronti.toSorted((a, b) => b.abbinamenti - a.abbinamenti)
  const f = { id: destinazione.id, size: destinazione.size, fov: nota?.fov, ottica: nota?.ottica ?? destinazione.ottica,
    occhio: nota?.occhio, centro: nota?.centro, camera: misurate.get(iniziale.foto).camera }
  const r = calcola({ foto: [f], punti: osservati, muri, suolo })
  const [camera] = r.camere
  const fuori = r.letture.filter(p => p.scatti[0].scartoPx === null).map(p => p.nome)
  if (fuori.length) return { usati, motivo: 'punti dietro la camera: ' + fuori.join(', ') }
  return { camera, risultato: { ...r, ordine: [f.id] }, usati }
}
