// The buildings and the ground of the whole city, from the data of the game.
import { readFileSync } from 'node:fs'
import { extensions } from '../../src/areas.ts'
import { landscape, westGround } from '../../src/geo.ts'
import { ottica, parete } from './geometria.mjs'

const raw = name => readFileSync(new URL('../../public/data/' + name, import.meta.url)), json = name => JSON.parse(raw(name + '.json'))
const quote = name => { const b = raw(name + '.bin'); return new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2) }
let pronta

export function citta() {
  if (pronta) return pronta
  const sheets=extensions.map(({id,tile})=>({tile,heights:quote(id)}))
  const historic = landscape(quote('terrain'), quote('valley'), json('network').rivers, quote('collegamento'), quote('nord'), quote('est'), quote('rende'), sheets)
  const districts=['collegamento','ovest','nord','est','rende',...extensions.map(e=>e.id)]
  const edifici = [...json('buildings'), ...districts.flatMap(name => json(name).buildings)]
  return pronta = { edifici, ground: westGround(quote('ovest'), historic.ground) }
}

/** Footprint by id, or every part of it when the id has no suffix. */
export const sagome = ids => citta().edifici.filter(b => ids.includes(b.id) || ids.includes(b.id.split(':')[0]))

export function quotaTetto({ ring, roof }, [x, z]) {
  const [x0, z0] = ring[0]
  return Math.min(...roof.map(([u, v, w]) => u * (x - x0) + v * (z - z0) + w))
}

/** A side of a footprint as the wall of a record: left to right from the street, from the pavement to the eaves. */
export function muroDi(b, i) {
  const { ground } = citta(), { ring } = b, n = ring.length, p = ring[i], q = ring[(i + 1) % n]
  const turn = Math.sign(ring.reduce((s, a, k) => { const c = ring[(k + 1) % n]; return s + a[0] * c[1] - c[0] * a[1] }, 0)), fuori = [(q[1] - p[1]) * turn, -(q[0] - p[0]) * turn]
  const [da, a] = (q[0] - p[0]) * fuori[1] - (q[1] - p[1]) * fuori[0] > 0 ? [p, q] : [q, p]
  const tetto = p => b.roof ? quotaTetto(b, p) : ring.reduce((s, r) => s + ground(...r), 0) / n + b.h
  const round = v => +v.toFixed(2)
  return { da, a, basso: round(Math.min(ground(...p), ground(...q))), alto: round((tetto(p) + tetto(q)) / 2) }
}

/** The side of these footprints that fills most of the frame, seen from in front. */
export function latoInquadrato(ids, camera, size) {
  let best = null
  for (const b of sagome(ids)) b.ring.forEach((_, i) => {
    if (b.party?.includes(i)) return
    const muro = muroDi(b, i), { lunghezza, punto, coordinate } = parete(muro), view = ottica(camera, size)
    const front = coordinate(camera.pose), slant = Math.hypot(front.s - Math.max(0, Math.min(lunghezza, front.s)), front.out)
    if (lunghezza < 5 || front.out < 1 || front.out / slant < .25) return
    let seen = 0
    for (let k = 0; k < 20; k++) for (const g of [.3, .8]) { const p = view.pixel(punto([(k + .5) / 20 * lunghezza, muro.basso + g * (muro.alto - muro.basso)])); if (p && p[0] > 0 && p[0] < size[0] && p[1] > 0 && p[1] < size[1]) seen++ }
    const area = seen / 40 * lunghezza * (muro.alto - muro.basso) * front.out / slant ** 3
    if (!best || area > best.area) best = { sagoma: b.id, lato: i, muro, area }
  })
  return best
}
