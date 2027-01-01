import { Group } from 'three'
import { cespugli, type Bush } from '../../cespugli.ts'
import type { Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, type P2 } from '../kit.ts'
import { base, materials } from './cimitero-comune.ts'
import { ids } from './cimitero-dati.ts'
import { drawPart } from './cimitero-edifici.ts'
import { drawStrip, furniture, strip } from './cimitero-ingresso.ts'
import { mausoleum } from './cimitero-greco.ts'
import { recinto } from './cimitero-recinto.ts'
import { church, dome, stone, terraces } from './cimitero-speciali.ts'
import { aiuola, campoComune, gradoni } from './cimitero-tombe.ts'

const known = new Set(ids)

const place: Place = {
  name: 'Cimitero di Cosenza',
  replace: ids,
  build(ground, buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = []
    const mine = buildings.filter(b => known.has(base(b.id)))
    const draw = { kit, obstacles, ground, mobile }, ctx = { rings: mine.map(b => b.ring as P2[]), draw }
    const entrance = mine.filter(b => strip.includes(base(b.id)))
    drawStrip(ctx, entrance)
    const bushes: Bush[] = []
    furniture(draw, bushes)
    church(draw)
    terraces(draw)
    for (const b of mine) {
      if (entrance.includes(b) || base(b.id) === '29844a79dc3c4ff2-0' || stone.includes(b.id)) continue
      if (b.id === 'be71fa2aa90a4a38-0') dome(b, draw)
      else if (b.id === 'ef53cdc94e55407a-0') mausoleum(b, draw, bushes)
      else drawPart(ctx, b)
    }
    recinto(draw, ctx.rings)
    campoComune(draw)
    gradoni(draw)
    aiuola(draw)
    const object = new Group(), look = kit.build(materials())
    look.children.forEach(m => { if (m.name.startsWith('gate')) m.castShadow = false })
    object.add(look, cespugli(bushes, mobile))
    return { object, obstacles }
  }
}

export default place
