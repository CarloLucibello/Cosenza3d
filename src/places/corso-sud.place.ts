import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import { dettagli } from '../corso/sud-dettagli.ts'
import { negozi } from '../corso/negozi.ts'
import sud from '../corso/sud.ts'

export default {
  name: 'corso-sud',
  replace: sud.replace,
  build: (ground, _, mobile) => {
    // The two houses now use four fewer generic shops. Keep the displays of the blocks to the north.
    const model = palazzi([sud], ground, mobile, false, undefined, { signs: false, firstShop: 4 })
    const shops = negozi(ground, mobile)
    model.object.add(dettagli(ground, mobile), shops.object)
    model.obstacles.push(...shops.obstacles)
    return model
  },
} satisfies Place
