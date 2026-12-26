import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import block from '../corso/nord.ts'

export default { name: 'corso-nord', replace: block.replace, build: (ground, _, mobile) => palazzi([block], ground, mobile) } satisfies Place
