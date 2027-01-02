// The buildings and the ground of the whole city, from the data of the game.
import { readFileSync } from 'node:fs'
import { extensions } from '../../src/areas.ts'
import { footbridges } from '../../src/impalcati.ts'
import { landscape, westGround } from '../../src/geo.ts'
import { muroDi as muro, latoInquadrato as inquadrato } from '#city3d/foto/spigoli'
export { quotaTetto } from '#city3d/foto/spigoli'

const raw = name => readFileSync(new URL('../../public/data/' + name, import.meta.url)), json = name => JSON.parse(raw(name + '.json'))
const quote = name => { const b = raw(name + '.bin'); return new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2) }
let pronta

export function citta() {
  if (pronta) return pronta
  const sheets=extensions.map(({id,tile})=>({tile,heights:quote(id)}))
  const historic = landscape(quote('terrain'), quote('valley'), json('network').rivers, quote('collegamento'), quote('nord'), quote('est'), quote('rende'), sheets)
  const districts=['collegamento','ovest','nord','est','rende',...extensions.map(e=>e.id)]
  const edifici = [...json('buildings'), ...districts.flatMap(name => json(name).buildings)]
  const ground = westGround(quote('ovest'), historic.ground), ponti = footbridges(['network', ...districts].flatMap(name => (name === 'network' ? json(name) : json(name).network)?.bridges ?? []), ground)
  // Where somebody stands: on the deck of a bridge, not on the bed of the river.
  return pronta = { edifici, ground, piano: (x, z) => { const y = ground(x, z), sopra = ponti(x, z); return sopra > y ? sopra : y } }
}

/** Footprint by id, or every part of it when the id has no suffix. */
export const sagome = ids => citta().edifici.filter(b => ids.includes(b.id) || ids.includes(b.id.split(':')[0]))

export const muroDi = (b, i) => muro(b, i, citta().ground)
export const latoInquadrato = (ids, camera, size) => inquadrato(sagome(ids), camera, size, citta().ground)
