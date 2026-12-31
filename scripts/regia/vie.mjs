// Streets with missing views, ranked. Names and lines in public/data/vie.json.
import { dist } from '../../src/geo.ts'
import { occupato } from '../facciate/spigoli.mjs'

const CELLA = 40, FRONTE = 25, LATO_MINIMO = 5
export const CENTRO = [-375, -975] // Corso Mazzini
const RAGGIO = 1500

function vicino(p, a, b) {
  const d = [b[0] - a[0], b[1] - a[1]], l2 = d[0] ** 2 + d[1] ** 2
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l2)) : 0
  return [a[0] + d[0] * t, a[1] + d[1] * t]
}

/** `trova(p, normale)`: the closest street within 25 m, on the side a wall looks at when its normal is given. */
export function indiceVie(vie) {
  const celle = new Map(), key = (i, j) => i + ',' + j
  vie.forEach(({ nome, tratti }) => {
    for (const linea of tratti) for (let k = 1; k < linea.length; k++) {
      const [a, b] = [linea[k - 1], linea[k]], voce = { nome, a, b }
      const range = i => [Math.floor((Math.min(a[i], b[i]) - FRONTE) / CELLA), Math.floor((Math.max(a[i], b[i]) + FRONTE) / CELLA)]
      const [x0, x1] = range(0), [z0, z1] = range(1)
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) celle.has(key(i, j)) ? celle.get(key(i, j)).push(voce) : celle.set(key(i, j), [voce])
    }
  })
  return (p, normale, limite = FRONTE) => {
    let best = null
    for (const { nome, a, b } of celle.get(key(Math.floor(p[0] / CELLA), Math.floor(p[1] / CELLA))) ?? []) {
      const q = vicino(p, a, b), d = dist(p, q)
      if (d > limite || best && d >= best.distanza) continue
      if (normale && (q[0] - p[0]) * normale[0] + (q[1] - p[1]) * normale[1] < .5 * d) continue
      best = { nome, distanza: d }
    }
    return best
  }
}

/** Middle and outward normal of every side of a footprint. */
export function lati({ ring, party }) {
  const n = ring.length, turn = Math.sign(ring.reduce((s, p, i) => { const q = ring[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1] }, 0))
  return ring.flatMap((p, lato) => {
    const q = ring[(lato + 1) % n], l = dist(p, q)
    return party?.includes(lato) || l < LATO_MINIMO ? [] : [{ lato, lunghezza: l, centro: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], normale: [(q[1] - p[1]) / l * turn, -(q[0] - p[0]) / l * turn] }]
  })
}

/** Keep actual facade lengths. Only the score discounts a building missing one of its two views. */
export function classifica({ vie, edifici, fatto, copertura }) {
  const trova = indiceVie(vie), conti = new Map(vie.map(v => [v.nome, { palazzi: new Set(), mancano: new Set(), fronti: [], metri: 0, peso: 0 }]))
  for (const b of edifici) for (const { lato, lunghezza, centro, normale } of lati(b)) {
    const via = trova(centro, normale)
    if (!via) continue
    const conto = conti.get(via.nome), id = b.id.split(':')[0]
    conto.palazzi.add(id)
    conto.fronti.push(b.id + '/' + lato)
    const livello = copertura(b.id)
    if (fatto(b.id, lato) || livello === 'base') continue
    conto.metri += lunghezza
    conto.peso += lunghezza * (livello === 'parziale' ? .5 : 1)
    conto.mancano.add(b.id)
  }
  return vie.map(({ nome, tratti }) => {
    const { palazzi, mancano, fronti, metri, peso } = conti.get(nome), distanza = Math.min(...tratti.flat().map(p => dist(p, CENTRO)))
    return { nome, palazzi: palazzi.size, mancano: new Set([...mancano].map(id => id.split(':')[0])).size, edifici: [...mancano], fronti, metri: Math.round(metri), peso: peso * Math.exp(-distanza / RAGGIO) }
  }).filter(v => v.palazzi).sort((a, b) => b.peso - a.peso || a.nome.localeCompare(b.nome))
}

/** A place in the street from which to look at a wall, as the game takes it: x, eye, z, azimuth, pitch. */
export function vistaDi({ da, a, basso, alto }, edifici, ground) {
  const l = dist(da, a), centro = [(da[0] + a[0]) / 2, (da[1] + a[1]) / 2], fuori = [-(a[1] - da[1]) / l, (a[0] - da[0]) / l]
  const vicini = edifici.filter(b => b.ring.some(p => dist(p, centro) < 60)), h = alto - basso
  let d = 4
  for (let t = 4; t <= Math.max(10, h * 1.1); t++) { if (occupato(vicini, [centro[0] + fuori[0] * t, centro[1] + fuori[1] * t])) break; d = t }
  const [x, z] = [centro[0] + fuori[0] * d, centro[1] + fuori[1] * d], y = ground(x, z) + 1.7, gradi = 180 / Math.PI
  return [x, y, z, (Math.atan2(-fuori[0], fuori[1]) * gradi + 360) % 360, Math.min(35, Math.atan2(basso + h * .5 - y, d) * gradi)].map(v => +v.toFixed(1))
}
