import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import { dettagli } from '../corso/sud-dettagli.ts'
import sud from '../corso/sud.ts'

export default {
  name: 'corso-sud',
  replace: sud.replace,
  build: (ground, _, mobile) => {
    const model = palazzi([sud], ground, mobile)
    model.object.add(dettagli(ground, mobile))
    return model
  },
} satisfies Place
