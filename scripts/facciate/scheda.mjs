// The record of a wall: photographs, alignment, openings and the decisions of whoever checked them. Pure functions, also for the review page.
import { affinaPosa, applica, inversa, omografia, omografiaDaPosa, ottica, parete, scartoRetta, specchiata } from './geometria.mjs'

export const TIPI = { terra: 'SPQAGHOWF', piani: 'WDBCLSAZY' }
export const STATI = ['proposta', 'osservato', 'stimato']
const GUESS = { finestra: 'W', porta: 'P', vetrina: 'S', serranda: 'G', arco: 'A' }
const OSTACOLI = ['auto', 'albero', 'persona', 'palo', 'tenda']
const round = (v, k = 2) => +v.toFixed(k) + 0
export const mediana = list => { const v = [...list].sort((a, b) => a - b), n = v.length; return n ? (v[(n - 1) >> 1] + v[n >> 1]) / 2 : NaN }
const lettere = piano => piano ? TIPI.piani : TIPI.terra
export const vicina = (a, b) => a.piano === b.piano && Math.abs(a.s - b.s) < Math.max(.6, Math.min(a.larghezza ?? 1.2, b.larghezza ?? 1.2) / 2)
export const ordina = list => list.sort((a, b) => a.piano - b.piano || a.s - b.s)

/** Wall → pixels of the original file, with the distances of the control points in pixels and in metres on the wall. */
export function allineamento(scheda, foto) {
  const { muro } = scheda, { size: [w, h], punti = [], rette = [], camera, specchiata: flip = false } = foto
  const dritto = ([u, v]) => flip ? [w - u, v] : [u, v], { coordinate, punto } = parete(muro)
  const suMuro = p => p.muro && !p.fuori, calcolo = punti.filter(p => p.uso !== 'verifica' && suMuro(p))
  let H = camera ? omografiaDaPosa(camera, [w, h], muro) : omografia(calcolo.map(p => ({ muro: p.muro, pixel: dritto(p.pixel) })))
  if (flip) H = [w * H[6] - H[0], w * H[7] - H[1], w * H[8] - H[2], ...H.slice(3)]
  const back = inversa(H), vista = camera && ottica(camera, [w, h])
  // Points off the wall need a camera: a homography knows nothing about them.
  const scarti = punti.filter(p => camera || suMuro(p)).map(p => {
    const [u, v] = suMuro(p) ? applica(H, p.muro) : dritto(vista.pixel(p.mondo ?? punto(p.muro, p.fuori)) ?? [NaN, NaN]), [s, y] = suMuro(p) ? applica(back, p.pixel) : []
    return { nota: p.nota ?? '', uso: p.uso ?? 'calcolo', pixel: round(Math.hypot(u - p.pixel[0], v - p.pixel[1]), 1), ...s === undefined ? {} : { metri: round(Math.hypot(s - p.muro[0], y - p.muro[1])) } }
  })
  if (vista) for (const r of rette) {
    const [a, b] = scartoRetta(vista, muro, { ...r, pixel: r.pixel.map(dritto) })
    scarti.push({ nota: r.nota ?? '', uso: r.uso ?? 'calcolo', retta: r.verso === 's' ? 'verticale' : 'orizzontale', pixel: round(Math.max(Math.abs(a), Math.abs(b)), 1) })
  }
  const centro = [parete(muro).lunghezza / 2, (muro.basso + muro.alto) / 2]
  return { H, inversa: back, scarti, specchiata: specchiata(H, centro) !== false, coordinate, punto }
}

/** Solves the camera of a photo from its control points. The solution goes into the record: exports do not depend on the solver. */
export function risolviCamera(scheda, foto, liberi) {
  const { size, punti = [], rette = [], camera, specchiata: flip } = foto, { punto } = parete(scheda.muro)
  const dritto = ([u, v]) => flip ? [size[0] - u, v] : [u, v], usati = list => list.filter(p => p.uso !== 'verifica')
  const coppie = usati(punti).map(p => ({ mondo: p.mondo ?? punto(p.muro, p.fuori ?? 0), pixel: dritto(p.pixel) }))
  const { pose, fov, roll } = affinaPosa(camera, size, coppie, liberi, usati(rette).map(r => ({ ...r, pixel: r.pixel.map(dritto) })), scheda.muro)
  return { pose: pose.map(v => round(v, 2)), fov: round(fov, 2), roll: round(roll, 2) }
}

export function pianoDi(scheda, basso, alto) {
  const cover = scheda.piani.map(p => Math.min(alto, p.a) - Math.max(basso, p.da)), best = cover.indexOf(Math.max(...cover))
  return cover[best] > 0 ? best : null
}

/** The stretch of every floor inside the frame. Whether something stands in front of it is left to whoever reviews. */
export function inquadratura(scheda, foto) {
  const { H } = allineamento(scheda, foto), { lunghezza } = parete(scheda.muro), [w, h] = foto.size
  return scheda.piani.flatMap(({ da, a }, piano) => {
    const dentro = Array.from({ length: 101 }, (_, i) => i / 100 * lunghezza).filter(s => [.25, .75].every(f => { const [u, v] = applica(H, [s, da + (a - da) * f]); return u > 0 && v > 0 && u < w && v < h }))
    return dentro.length > 5 ? [{ piano, da: round(dentro[0]), a: round(dentro.at(-1)) }] : []
  })
}

/** Floors of a wall from the rows of windows seen on it: a level just below each row, the last floor up to the eaves. */
export function stimaPiani(scheda, foto, oggetti) {
  const { inversa: back } = allineamento(scheda, foto), { lunghezza } = parete(scheda.muro), { basso, alto } = scheda.muro
  const rows = oggetti.filter(o => o.classe === 'finestra' && o.punteggio > .4).flatMap(({ riquadro: [a, b, c, d] }) => {
    const [s, y] = applica(back, [(a + c) / 2, (b + d) / 2]), [, low] = applica(back, [(a + c) / 2, d]), [, high] = applica(back, [(a + c) / 2, b])
    return s > 0 && s < lunghezza && y > basso + .5 && y < alto && high - low > .7 && high - low < 3.6 ? [{ y, low }] : []
  }).sort((a, b) => a.y - b.y).reduce((list, w) => { const last = list.at(-1); if (last && w.y - last.at(-1).y < 1.2) last.push(w); else list.push([w]); return list }, []).filter(r => r.length > 1)
  const levels = []
  for (const r of rows) {
    const floor = mediana(r.map(w => w.low)) - .6, last = levels.at(-1) ?? basso
    if (floor - last > 2.6 && alto - floor > 2.3) levels.push(round(floor, 1))
  }
  if (!levels.length) for (let y = basso + 4; alto - y > 2.4; y += 3.3) levels.push(round(y, 1))
  // A row the photo hides leaves a floor twice as high as the others.
  const passo = levels.length > 2 ? mediana(levels.slice(1).map((y, i) => y - levels[i])) : 3.4
  for (let i = 0; i < levels.length; i++) while (levels[i] - (levels[i - 1] ?? basso) > passo * 1.75) levels.splice(i, 0, round(levels[i] - passo, 1))
  const names = ['terra', 'primo', 'secondo', 'terzo', 'quarto', 'quinto', 'sesto', 'settimo', 'ottavo', 'nono']
  return [basso, ...levels].map((da, i, all) => ({ nome: names[i] ?? `${i}°`, da, a: all[i + 1] ?? alto }))
}

/** Turns the outlines found in the photo into openings on the wall. Whatever is doubtful stays, with the reason. */
export function candidati(scheda, foto, oggetti) {
  const { H, inversa: back } = allineamento(scheda, foto), { lunghezza } = parete(scheda.muro), { basso, alto } = scheda.muro
  const misura = o => {
    const points = o.contorno.map(p => { const [x, y, d] = [0, 3, 6].map(i => back[i] * p[0] + back[i + 1] * p[1] + back[i + 2]); return [x / d, y / d] })
      .filter(([s, y]) => { const d = H[6] * s + H[7] * y + H[8]; return d > 0 })
    if (points.length < 3) return null
    const s = points.map(p => p[0]), y = points.map(p => p[1])
    return { s0: Math.min(...s), s1: Math.max(...s), y0: Math.min(...y), y1: Math.max(...y) }
  }
  const dentro = ({ s0, s1, y0, y1 }) => Math.max(0, Math.min(s1, lunghezza) - Math.max(s0, 0)) * Math.max(0, Math.min(y1, alto) - Math.max(y0, basso)) / ((s1 - s0) * (y1 - y0))
  const davanti = oggetti.filter(o => OSTACOLI.includes(o.classe)).map(o => o.riquadro)
  const coperta = ([a, b, c, d]) => Math.max(0, ...davanti.map(([e, f, g, h]) => Math.max(0, Math.min(c, g) - Math.max(a, e)) * Math.max(0, Math.min(d, h) - Math.max(b, f)) / ((c - a) * (d - b))))
  const sul = oggetti.flatMap(o => {
    const m = OSTACOLI.includes(o.classe) ? null : misura(o)
    if (!m || dentro(m) < .5) return []
    const piano = pianoDi(scheda, m.y0, m.y1), larghezza = m.s1 - m.s0, altezza = m.y1 - m.y0
    if (piano === null || larghezza < .4 || larghezza > 7 || altezza < .3) return []
    return [{ ...m, piano, classe: o.classe, punteggio: o.punteggio, s: (m.s0 + m.s1) / 2, larghezza, dubbi: [
      ...dentro(m) < .9 || m.s0 < .3 || m.s1 > lunghezza - .3 ? ['al bordo del muro'] : [],
      ...coperta(o.riquadro) > .35 ? ['coperta da un ostacolo'] : [],
      ...o.punteggio < .5 ? ['punteggio basso'] : [],
    ] }]
  }).sort((a, b) => b.punteggio - a.punteggio)
  const balconi = sul.filter(o => o.classe === 'balcone'), usati = new Set(), result = []
  for (const o of sul) {
    if (o.classe === 'balcone' || result.some(r => r.piano === o.piano && Math.min(r.s1, o.s1) - Math.max(r.s0, o.s0) > .4 * Math.min(r.larghezza, o.larghezza))) continue
    let tipo = GUESS[o.classe]
    if (o.piano) {
      const balcone = balconi.find(b => b.piano === o.piano && Math.abs(b.s - o.s) < 1.1 && b.larghezza < 4.5)
      if (balcone) usati.add(balcone)
      tipo = balcone ? 'B' : o.classe === 'arco' ? 'A' : o.y1 - o.y0 > 2 && o.y0 - scheda.piani[o.piano].da < .6 ? 'D' : 'W'
    }
    result.push({ ...o, tipo })
  }
  // A railing hides the window behind it, or belongs to the neighbour: worth a look either way.
  for (const b of balconi) if (!usati.has(b) && !result.some(r => r.piano === b.piano && r.s > b.s0 - .3 && r.s < b.s1 + .3) && b.piano)
    result.push({ ...b, tipo: 'B', larghezza: 1.2, dubbi: [...b.dubbi, 'balcone senza finestra'] })
  return ordina(result.map(({ piano, s, larghezza, y0, y1, tipo, punteggio, dubbi }) => ({
    piano, s: round(s), larghezza: round(larghezza), basso: round(y0), alto: round(y1), tipo, stato: 'proposta', foto: [foto.id], punteggio: round(punteggio), ...dubbi.length ? { dubbi } : {},
  })))
}

/** Adds new proposals without touching what somebody already decided, and tells whether the whole row slid: then the camera is wrong, not the openings. */
export function fondi(scheda, foto, nuove) {
  const { aperture = [], scartate = [] } = scheda, decise = aperture.filter(a => a.stato !== 'proposta')
  const altre = aperture.filter(a => a.stato === 'proposta' && !a.foto.includes(foto.id)), scarti = [], aggiunte = []
  for (const n of nuove) {
    const nota = decise.filter(a => vicina(a, n)).sort((a, b) => Math.abs(a.s - n.s) - Math.abs(b.s - n.s))[0]
    if (nota) { scarti.push(n.s - nota.s); continue }
    if (scartate.some(a => vicina(a, n)) || altre.some(a => vicina(a, n))) continue
    aggiunte.push(n)
  }
  const slittamento = mediana(scarti), sparsi = mediana(scarti.map(v => Math.abs(v - slittamento)))
  return {
    scheda: { ...scheda, aperture: ordina([...decise, ...altre, ...aggiunte]) },
    aggiunte: aggiunte.length, confermate: scarti.length,
    slittamento: scarti.length > 2 && Math.abs(slittamento) > .25 && sparsi < Math.abs(slittamento) / 2 ? round(slittamento) : 0,
  }
}

/** Openings of different floors that stand on one vertical line. */
export function colonne(aperture) {
  const groups = []
  for (const a of [...aperture].sort((a, b) => a.s - b.s)) {
    const last = groups.at(-1)
    if (last && a.s - mediana(last.map(b => b.s)) < .5 && !last.some(b => b.piano === a.piano)) last.push(a)
    else groups.push([a])
  }
  return groups.map(list => ({ s: mediana(list.map(a => a.s)), larghezza: mediana(list.map(a => a.larghezza)), list }))
}

/** Bays centred on their openings, with blank bays in the space that is left. */
export function campate(cols, lunghezza) {
  const cells = []
  let at = 0
  cols.forEach((c, i) => {
    const before = i ? (c.s - cols[i - 1].s) / 2 : c.s, after = i < cols.length - 1 ? (cols[i + 1].s - c.s) / 2 : lunghezza - c.s, half = Math.min(before, after)
    if (c.s - half - at > .02) cells.push({ width: c.s - half - at })
    cells.push({ width: 2 * half, col: c })
    at = c.s + half
  })
  if (lunghezza - at > .02) cells.push({ width: lunghezza - at })
  return cells
}

/** What still keeps the record from being exported. */
export function mancanze(scheda) {
  const m = v => String(round(v)).replace('.', ',')
  const { lunghezza } = parete(scheda.muro), { piani, ignoti = [], foto } = scheda, aperture = ordina([...scheda.aperture ?? []]), problemi = []
  piani.forEach((p, i) => {
    if (i && Math.abs(p.da - piani[i - 1].a) > .005) problemi.push(`${p.nome}: comincia a ${m(p.da)} m, il piano sotto finisce a ${m(piani[i - 1].a)} m`)
    const spans = [...foto.flatMap(f => f.visibile ?? []), ...ignoti].filter(v => v.piano === i).sort((a, b) => a.da - b.da)
    let s = 0
    for (const v of spans) {
      if (v.da > s + .3) problemi.push(`${p.nome}: nessuno ha visto il tratto ${m(s)}–${m(v.da)} m`)
      s = Math.max(s, v.a)
    }
    if (s < lunghezza - .3) problemi.push(`${p.nome}: nessuno ha visto il tratto ${m(s)}–${m(lunghezza)} m`)
  })
  for (const v of ignoti) {
    const dentro = aperture.filter(a => a.piano === v.piano && a.s > v.da && a.s < v.a)
    if (!['cieco', 'stimato'].includes(v.resa)) problemi.push(`${piani[v.piano].nome}: scegli come rendere il tratto ignoto ${m(v.da)}–${m(v.a)} m, cieco o stimato`)
    else if (v.resa === 'stimato' && !dentro.length) problemi.push(`${piani[v.piano].nome}: il tratto ${m(v.da)}–${m(v.a)} m è stimato ma senza aperture`)
  }
  for (const a of aperture) {
    const where = `${piani[a.piano]?.nome ?? 'piano ' + a.piano}, ${m(a.s)} m`
    if (a.stato === 'proposta') problemi.push(`${where}: proposta da confermare o scartare`)
    if (!piani[a.piano] || !lettere(a.piano).includes(a.tipo) || a.tipo.length !== 1) problemi.push(`${where}: tipo ${a.tipo} non previsto`)
    if (!(a.larghezza > 0) || a.s - a.larghezza / 2 < 0 || a.s + a.larghezza / 2 > lunghezza) problemi.push(`${where}: apertura fuori dal muro`)
  }
  for (let i = 1; i < aperture.length; i++) {
    const [a, b] = [aperture[i - 1], aperture[i]]
    if (a.piano === b.piano && b.s - a.s < (a.larghezza + b.larghezza) / 2) problemi.push(`${piani[a.piano]?.nome}: le aperture a ${m(a.s)} e ${m(b.s)} m si sovrappongono`)
  }
  return problemi
}

/** The levels of the building and the `Side` of this wall, in the format of src/corso/types.ts. */
export function esporta(scheda) {
  const problemi = mancanze(scheda)
  if (problemi.length) throw new Error(`Scheda ${scheda.id} incompleta\n- ` + problemi.join('\n- '))
  const { lunghezza } = parete(scheda.muro), { piani, aperture, misure = {} } = scheda
  const riga = (cells, piano) => cells.map(({ col }) => col?.list.find(a => a.piano === piano)?.tipo ?? '.')
    .map((kind, i, row) => {
      const shared = k => 'CY'.includes(row[k] ?? '?'), left = row.slice(0, i).findLastIndex(k => k !== '.'), right = row.findIndex((k, j) => j > i && k !== '.')
      return kind === '.' && shared(left) && shared(right) ? '-' : kind
    }).join('')
  const sopra = campate(colonne(aperture.filter(a => a.piano)), lunghezza), terra = campate(colonne(aperture.filter(a => !a.piano)), lunghezza)
  const larghezze = cells => cells.map(c => round(c.width)), vani = cells => cells.map(c => round(c.col?.larghezza ?? 0))
  // Heads and sills follow the openings: one value for the side, or one per floor where the floors differ.
  const quote = piani.slice(1).map((p, i) => {
    const qui = aperture.filter(a => a.piano === i + 1), head = Math.max(...qui.map(a => a.alto - p.da)), sill = mediana(qui.filter(a => 'WA'.includes(a.tipo)).map(a => a.basso - p.da))
    return { ...qui.length ? { head: round(head) } : {}, ...Number.isFinite(sill) ? { sill: round(sill) } : {} }
  })
  const uguali = ['head', 'sill'].every(k => { const v = quote.map(q => q[k]).filter(Number.isFinite); return Math.max(...v) - Math.min(...v) <= .1 || v.length < 2 })
  const lato = {
    ...terra.some(c => c.col) ? { shops: riga(terra, 0), shopWidths: larghezze(terra), shopOpenings: vani(terra) } : {},
    ...piani.length > 1 && sopra.some(c => c.col) ? { rows: piani.slice(1).map((_, i) => riga(sopra, i + 1)), bayWidths: larghezze(sopra), openingWidths: vani(sopra) } : {},
    ...uguali ? Object.assign({}, ...quote) : { storeys: quote },
    ...Object.fromEntries(Object.entries(misure).map(([k, m]) => [k, m.valore])),
  }
  return { livelli: { street: piani[0].da, ground: round(piani[0].a - piani[0].da), heights: piani.slice(1).map(p => round(p.a - p.da)) }, lato }
}

const inline = v => Array.isArray(v) ? '[' + v.map(inline).join(', ') + ']'
  : v && typeof v === 'object' ? '{ ' + Object.entries(v).map(([k, w]) => `${JSON.stringify(k)}: ${inline(w)}`).join(', ') + ' }' : JSON.stringify(v)
/** JSON with one opening, point or floor per line: a correction is a one-line diff. */
export function testo(v, indent = '') {
  const flat = inline(v)
  const lista = w => Array.isArray(w) && w.some(x => x && typeof x === 'object')
  if (!v || typeof v !== 'object' || (indent && flat.length < 200 && !lista(v) && !Object.values(v).some(lista))) return flat
  const next = indent + '  ', body = Array.isArray(v) ? v.map(w => next + testo(w, next)) : Object.entries(v).map(([k, w]) => `${next}${JSON.stringify(k)}: ${testo(w, next)}`)
  return body.length ? (Array.isArray(v) ? `[\n${body.join(',\n')}\n${indent}]` : `{\n${body.join(',\n')}\n${indent}}`) : flat
}

const ts = v => Array.isArray(v) ? '[' + v.map(ts).join(', ') + ']' : typeof v === 'string' ? `'${v}'`
  : v && typeof v === 'object' ? '{ ' + Object.entries(v).map(([k, w]) => `${k}: ${ts(w)}`).join(', ') + ' }' : JSON.stringify(v)
export function modulo(scheda) {
  const { livelli, lato } = esporta(scheda), depth = scheda.uscita.split('/').length - 2
  const lines = Object.entries(lato).map(([k, v]) => `  ${k}: ${ts(v)},`)
  return `import type { Side } from '${'../'.repeat(depth) || './'}corso/types.ts'\n\n// Generato da docs/riferimenti/facciate/${scheda.id}.json con \`npm run facciate -- esporta ${scheda.id}\`: correggi la scheda, non questo file.\n`
    + `export const livelli = { ${Object.entries(livelli).map(([k, v]) => `${k}: ${ts(v)}`).join(', ')} }\nexport const lato: Side = {\n${lines.join('\n')}\n}\n`
}
