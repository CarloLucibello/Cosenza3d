import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import block from '../corso/centro.ts'
import { details } from '../corso/centro-dettagli.ts'
import { LAMPS } from '../corso/arredo.ts'

export default {
  name: 'corso-centro',
  replace: block.replace,
  build: (ground, _, mobile) => {
    const model = palazzi([block], ground, mobile, false, undefined, { lamps: LAMPS })
    model.object.add(details(ground, mobile))
    return model
  },
} satisfies Place
