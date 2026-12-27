import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import { dettagli } from '../isonzo/dettagli.ts'
import inps, { dettagli as portico, light } from '../isonzo/inps.ts'
import nord from '../isonzo/nord.ts'
import scala, { scalinata } from '../isonzo/scalinata.ts'
import sud from '../isonzo/sud.ts'

const blocks = [nord, sud, inps, scala]

export default {
  name: 'via-isonzo',
  replace: blocks.flatMap(b => b.replace),
  build: (ground, _, mobile) => {
    // The street lies sideways to the flight along the Corso: phones draw its openings only from close by.
    const model = palazzi(mobile ? [nord, sud, light, scala] : blocks, ground, mobile, mobile ? 120 : 900), stairs = scalinata(ground, mobile)
    model.object.add(dettagli(ground, mobile), portico(ground, mobile), stairs.object)
    model.obstacles.push(...stairs.obstacles)
    return model
  },
} satisfies Place
