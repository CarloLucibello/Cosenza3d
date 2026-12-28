import type { Place } from '../../places.ts'
import { palazzi } from '../../corso/palazzo.ts'
import { blocco, dettagli } from '../../riforma/casa.ts'
import { piazza } from '../../riforma/piazza.ts'

export default {
  name: 'piazza-riforma',
  replace: blocco.replace,
  build: (ground, _, mobile) => {
    const model = palazzi([blocco], ground, mobile, false, mobile ? 160 : 900)
    for (const part of [dettagli(ground, mobile), piazza(ground, mobile)]) {
      model.object.add(part.object)
      model.obstacles.push(...part.obstacles)
    }
    return model
  },
} satisfies Place
