// Camera of one or more photographs from points marked on them, together with the wall coordinates the points leave open. Pure functions.
import { discesa, ottica, parete, risolvi } from '../facciate/geometria.mjs'

const media = list => list.reduce((a, b) => a + b, 0) / list.length
const osservati = punto => Object.entries(punto.pixel)
/** Pixels of an image 1280 wide, so that tolerances do not depend on the size of the file. */
export const scalaDi = size => Math.max(...size) / 1280

function ruotato({ da, a }, gradi) {
  const [cx, cz] = [(da[0] + a[0]) / 2, (da[1] + a[1]) / 2], c = Math.cos(gradi * Math.PI / 180), s = Math.sin(gradi * Math.PI / 180)
  const giro = ([x, z]) => [cx + (x - cx) * c - (z - cz) * s, cz + (x - cx) * s + (z - cz) * c]
  return { da: giro(da), a: giro(a) }
}

/** Where a pixel falls on the plane `out` metres before a wall. */
export function sulPiano(view, piano, pixel, out = 0) {
  const o = piano.coordinate(view.centro), d = view.raggio(pixel), p = piano.coordinate(view.centro.map((v, i) => v + d[i]))
  const t = (out - o.out) / (p.out - o.out)
  return t > 0 && Number.isFinite(t) ? { s: o.s + t * (p.s - o.s), y: o.y + t * (p.y - o.y) } : null
}

/**
 * A coordinate is a number, for the height also a function of the distance (a roof line), a name shared by several points (an eaves line, a vertical joint) or nothing. Those seen once are read along the ray:
 * they never enter the unknowns, and a point with both of them open says nothing about the camera.
 */
function incognite(punti) {
  const conta = new Map(), chiave = (p, k) => ['number', 'function'].includes(typeof p[k]) ? null : `${k}·${k === 's' ? p.muro + '·' : ''}${p[k] ?? 'punto·' + p.nome}`
  const calcolo = punti.filter(p => p.uso !== 'verifica' && !p.mondo)
  for (const p of calcolo) for (const k of ['s', 'y']) { const c = chiave(p, k); if (c) conta.set(c, (conta.get(c) ?? 0) + osservati(p).length) }
  const nomi = [...conta].filter(([, n]) => n > 1).map(([c]) => c)
  return { nomi, chiave }
}

function previsto(punto, view, pixel, muri, valore) {
  if (punto.mondo) return punto.mondo
  const piano = muri[punto.muro], s = valore(punto, 's'), y = valore(punto, 'y'), linea = typeof y === 'function'
  if (s !== undefined && y !== undefined) return piano.punto([s, linea ? y(s) : y], punto.out ?? 0)
  const r = sulPiano(view, piano, pixel, punto.out ?? 0)
  return r && piano.punto([s ?? r.s, linea ? y(s ?? r.s) : y ?? r.y], punto.out ?? 0)
}

const LONTANO = 400
function modello({ foto, muri, punti, suolo }) {
  const { nomi, chiave } = incognite(punti), girano = Object.keys(muri).filter(m => muri[m].gira)
  const usati = punti.filter(p => p.uso !== 'verifica')
  const campi = f => ['x', 'y', 'z', 'azimut', 'inclinazione', 'roll', ...f.fov ? [] : ['fov'], ...f.centro ? ['cv'] : []]
  const inizio = []
  let n = 0
  for (const f of foto) { inizio.push(n); n += campi(f).length }
  const base = n
  const camera = (q, i) => {
    const f = foto[i], k = inizio[i], libera = !f.fov, c = k + 6 + (libera ? 1 : 0)
    return { pose: q.slice(k, k + 5), roll: q[k + 5], fov: libera ? Math.max(5, Math.min(130, q[k + 6])) : f.fov, ...f.centro && { centro: [.5, q[c]] } }
  }
  const pareti = q => Object.fromEntries(Object.entries(muri).map(([m, muro]) => {
    const g = girano.indexOf(m)
    return [m, parete(g < 0 ? muro : ruotato(muro, q[base + nomi.length + g]))]
  }))
  const residui = q => {
    const qui = pareti(q), out = []
    const valore = (p, k) => { if (['number', 'function'].includes(typeof p[k])) return p[k]; const i = nomi.indexOf(chiave(p, k)); return i < 0 ? undefined : q[base + i] }
    foto.forEach((f, i) => {
      const c = camera(q, i), view = ottica(c, f.size), scala = scalaDi(f.size)
      for (const p of usati) {
        const pixel = p.pixel[f.id]
        if (!pixel) continue
        const m = previsto(p, view, pixel, qui, valore), u = m && view.pixel(m)
        out.push(...u ? [(u[0] - pixel[0]) / scala, (u[1] - pixel[1]) / scala] : [LONTANO, LONTANO])
      }
      const occhio = f.occhio === null ? 0 : (c.pose[1] - suolo(c.pose[0], c.pose[2]) - (f.occhio ?? 1.6)) / .25
      // Straightened verticals mean an image plane that stands upright.
      out.push(occhio, c.roll / (f.centro ? 1 : 3))
      if (f.centro) out.push(c.pose[4], 0)
      out.push(f.fov ? 0 : (c.fov - 52) / 25, f.centro ? (c.centro[1] - .5) / .5 : 0)
    })
    for (let g = 0; g < girano.length; g++) out.push(q[base + nomi.length + g] / muri[girano[g]].gira, 0)
    return out
  }
  return { nomi, chiave, girano, campi, inizio, base, camera, pareti, residui, usati }
}

const costo = r => r.reduce((s, v) => { const a = Math.abs(v); return s + (a < 3 ? v * v : 6 * a - 9) }, 0)
const passi = ({ foto, m }) => [...foto.flatMap(f => m.campi(f).map(c => c === 'cv' ? 1e-5 : 1e-3)), ...m.nomi.map(() => 1e-3), ...m.girano.map(() => 1e-3)]

/** Cameras to start from: all around the wall with most points, looking at it, besides the one already known. */
function partenze(f, { muri, punti, suolo }) {
  const qui = punti.filter(p => p.uso !== 'verifica' && p.pixel[f.id]), conta = new Map(), list = []
  for (const p of qui) if (p.muro) conta.set(p.muro, (conta.get(p.muro) ?? 0) + 1)
  if (f.camera) list.push(f.camera)
  const principale = [...conta].sort((a, b) => b[1] - a[1])[0]?.[0]
  if (!principale) return list
  const piano = parete(muri[principale]), punti1 = qui.filter(p => p.muro === principale), noti = k => punti1.map(p => p[k]).filter(Number.isFinite)
  const meta = [noti('s').length ? media(noti('s')) : piano.lunghezza / 2, noti('y').length ? media(noti('y')) : suolo(...muri[principale].da) + 6]
  const [px, py] = [0, 1].map(i => media(punti1.map(p => p.pixel[f.id][i]))), fov = f.fov ?? 50, [tx, ty, tz] = piano.punto(meta)
  for (const d of [5, 10, 20, 40, 80]) for (const lato of [-65, -40, -15, 15, 40, 65]) {
    const r = lato * Math.PI / 180, [x, , z] = piano.punto([meta[0] + d * Math.sin(r), 0], d * Math.cos(r)), y = suolo(x, z) + (f.occhio ?? 1.6)
    const fuoco = f.size[1] / 2 / Math.tan(fov * Math.PI / 360), piana = Math.hypot(tx - x, tz - z)
    const azimut = Math.atan2(tx - x, -(tz - z)) * 180 / Math.PI - Math.atan((px - f.size[0] / 2) / fuoco) * 180 / Math.PI
    const inclinazione = Math.atan2(ty - y, piana) * 180 / Math.PI + Math.atan((py - f.size[1] / 2) / fuoco) * 180 / Math.PI
    list.push({ pose: [x, y, z, azimut, Math.max(-60, Math.min(60, f.centro ? 0 : inclinazione))], roll: 0, fov, ...f.centro && { centro: [.5, .5] } })
  }
  return list
}

const vettore = (f, c, campi) => campi(f).map(k => ({ x: c.pose[0], y: c.pose[1], z: c.pose[2], azimut: c.pose[3], inclinazione: c.pose[4], roll: c.roll ?? 0, fov: c.fov, cv: c.centro?.[1] ?? .5 })[k])
const normale = a => ((a % 360) + 360) % 360
const lontane = (a, b) => Math.hypot(a.pose[0] - b.pose[0], a.pose[2] - b.pose[2])

function covarianza(q, residui, h) {
  const r = residui(q), J = h.map((d, i) => { const p = [...q]; p[i] += d; return residui(p).map((v, k) => (v - r[k]) / d) }), w = r.map(v => Math.min(1, 3 / Math.max(1e-9, Math.abs(v))))
  const A = J.map(a => J.map(b => a.reduce((s, v, k) => s + v * b[k] * w[k], 0)))
  const scala = Math.max(1, costo(r) / Math.max(1, r.filter(v => v).length - q.length))
  return A.map((_, i) => { const x = risolvi(A, A.map((_, k) => k === i ? 1 : 0)); return x ? Math.sqrt(Math.max(0, x[i] * scala)) : Infinity })
}

/**
 * `foto`: id, size, and what is known of the camera: `fov` if the focal length is, `occhio` for the height above the ground (null if unknown),
 * `centro: true` when the verticals were straightened, which moves the optical centre up or down, `camera` to start from. `muri`: da, a and, if the footprint may be turned, `gira` in degrees.
 */
export function calcola({ foto, muri = {}, punti, suolo }) {
  for (const f of foto) {
    const vincoli = punti.filter(p => p.uso !== 'verifica' && p.pixel[f.id]).reduce((n, p) => n + (p.mondo ? 2 : ['s', 'y'].filter(k => p[k] !== undefined && p[k] !== null).length), 0)
    if (vincoli < 4) throw new Error(`${f.id}: troppi pochi punti con una coordinata nota (${vincoli} vincoli, ne servono almeno 4)`)
  }
  const dati = { foto, muri, punti, suolo }, scelte = [], ambigue = []
  for (const f of foto) {
    // Alone, with every shared name open: enough to find where it was taken from.
    const uno = { foto: [f], muri: Object.fromEntries(Object.entries(muri).map(([k, m]) => [k, { da: m.da, a: m.a }])), suolo, punti: punti.filter(p => p.pixel[f.id]).map(p => ({ ...p, pixel: { [f.id]: p.pixel[f.id] } })) }
    const m = modello(uno), prove = partenze(f, uno).map(c => {
      const vals = m.nomi.map(nome => { const p = uno.punti.find(p => ['s', 'y'].some(k => m.chiave(p, k) === nome)), k = nome[0], r = sulPiano(ottica(c, f.size), parete(muri[p.muro]), p.pixel[f.id], p.out ?? 0); return r?.[k] ?? 0 })
      const q = discesa([...vettore(f, c, m.campi), ...vals], m.residui, passi({ foto: [f], m }), 3)
      return { camera: m.camera(q, 0), costo: costo(m.residui(q)) }
    }).filter(p => Number.isFinite(p.costo)).sort((a, b) => a.costo - b.costo)
    if (!prove.length) throw new Error(`${f.id}: nessuna partenza utile, indica una camera iniziale`)
    scelte.push(prove[0].camera)
    const altra = prove.find(p => lontane(p.camera, prove[0].camera) > 3)
    if (altra && altra.costo < 1.5 * prove[0].costo + 4) ambigue.push({ foto: f.id, camera: altra.camera })
  }
  const m = modello(dati), pareti0 = m.pareti([...Array(m.base + m.nomi.length + m.girano.length).fill(0)])
  const valori = m.nomi.map(nome => {
    const k = nome[0], letti = punti.filter(p => p.uso !== 'verifica' && !p.mondo && m.chiave(p, k) === nome).flatMap(p => foto.flatMap((f, i) => p.pixel[f.id] ? [sulPiano(ottica(scelte[i], f.size), pareti0[p.muro], p.pixel[f.id], p.out ?? 0)?.[k]] : [])).filter(Number.isFinite)
    return letti.length ? media(letti) : 0
  })
  const h = passi({ foto, m }), q = discesa([...foto.flatMap((f, i) => vettore(f, scelte[i], m.campi)), ...valori, ...m.girano.map(() => 0)], m.residui, h, 3)
  const sigma = covarianza(q, m.residui, h), qui = m.pareti(q), camere = foto.map((_, i) => { const c = m.camera(q, i); return { ...c, pose: [...c.pose.slice(0, 3), normale(c.pose[3]), c.pose[4]] } })
  const viste = foto.map((f, i) => ottica(camere[i], f.size))
  const noto = (p, k) => { if (['number', 'function'].includes(typeof p[k])) return p[k]; const i = m.nomi.indexOf(m.chiave(p, k)); return i < 0 ? undefined : q[m.base + i] }
  const letture = punti.map(p => {
    const scatti = foto.flatMap((f, i) => {
      const pixel = p.pixel[f.id]
      if (!pixel) return []
      const u = previsto(p, viste[i], pixel, qui, noto), v = u && viste[i].pixel(u), su = p.mondo ? null : sulPiano(viste[i], qui[p.muro], pixel, p.out ?? 0)
      return [{ foto: f.id, scartoPx: v ? Math.hypot(v[0] - pixel[0], v[1] - pixel[1]) / scalaDi(f.size) : null, s: su?.s ?? null, y: su?.y ?? null }]
    })
    const letti = k => scatti.map(v => v[k]).filter(v => v !== null), s = noto(p, 's'), linea = noto(p, 'y')
    const y = typeof linea === 'function' ? s !== undefined || letti('s').length ? linea(s ?? media(letti('s'))) : undefined : linea
    return { nome: p.nome, muro: p.muro ?? null, uso: p.uso ?? 'calcolo', s: s ?? (letti('s').length ? media(letti('s')) : null), y: y ?? (letti('y').length ? media(letti('y')) : null), nota: { s: typeof p.s === 'number', y: ['number', 'function'].includes(typeof p.y) }, scatti,
      // How far apart the photographs put the same detail, or how far a check lands from where it is known to be.
      scartoM: p.mondo || !scatti.length ? null : Math.max(0, ...scatti.flatMap(v => [s !== undefined && v.s !== null ? Math.abs(v.s - s) : 0, y !== undefined && v.y !== null ? Math.abs(v.y - (typeof linea === 'function' && s === undefined ? linea(v.s) : y)) : 0]), ...['s', 'y'].map(k => letti(k).length > 1 ? Math.max(...letti(k)) - Math.min(...letti(k)) : 0)) }
  })
  const osservazioni = 2 * m.usati.reduce((n, p) => n + osservati(p).length, 0), eliminate = m.usati.reduce((n, p) => n + (p.mondo ? 0 : ['s', 'y'].filter(k => noto(p, k) === undefined).length * osservati(p).length), 0)
  return { camere, ambigue, letture, gira: Object.fromEntries(m.girano.map((k, i) => [k, q[m.base + m.nomi.length + i]])), libertà: osservazioni - eliminate - q.length,
    sigma: foto.map((f, i) => Object.fromEntries(m.campi(f).map((k, j) => [k, sigma[m.inizio[i] + j]]))) }
}
