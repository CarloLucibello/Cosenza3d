import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import inps, { dettagli } from '../isonzo/inps.ts'
import nord from '../isonzo/nord.ts'
import scala, { scalinata } from '../isonzo/scalinata.ts'
import sud from '../isonzo/sud.ts'

const blocks = [nord, sud, inps, scala]

export default {
  name: 'via-isonzo',
  replace: blocks.flatMap(b => b.replace),
  build: (ground, _, mobile) => {
    const model = palazzi(blocks, ground, mobile), stairs = scalinata(ground, mobile)
    model.object.add(dettagli(ground, mobile), stairs.object)
    model.obstacles.push(...stairs.obstacles)
    return model
  },
} satisfies Place
