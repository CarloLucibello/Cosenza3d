import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import type { Block } from '../corso/types.ts'
import { dettagli } from '../isonzo/dettagli.ts'
import inps, { dettagli as portico, light } from '../isonzo/inps.ts'
import nord from '../isonzo/nord.ts'
import scala, { scalinata } from '../isonzo/scalinata.ts'
import sud from '../isonzo/sud.ts'

const blocks = [nord, sud, inps, scala]

/** For phones: no mouldings over the windows and plain backs, which only the inner yards see. */
const spare = (block: Block): Block => ({ ...block, palazzi: block.palazzi.map(p => ({
  ...p, look: { ...p.look, hood: false },
  sides: Object.fromEntries(Object.entries(p.sides ?? {}).map(([i, side]) => [i, side.rear ? { blank: true } : side])),
})) })

export default {
  name: 'via-isonzo',
  replace: blocks.flatMap(b => b.replace),
  build: (ground, _, mobile) => {
    // The street lies sideways to the flight along the Corso: phones draw its openings only from close by.
    const model = palazzi(mobile ? [spare(nord), spare(sud), light, spare(scala)] : blocks, ground, mobile, false, mobile ? 120 : 900), stairs = scalinata(ground, mobile)
    model.object.add(dettagli(ground, mobile), portico(ground, mobile), stairs.object)
    model.obstacles.push(...stairs.obstacles)
    return model
  },
} satisfies Place
