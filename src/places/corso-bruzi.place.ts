import type { Place } from '../places.ts'
import { palazzi } from '../corso/palazzo.ts'
import block from '../corso/bruzi.ts'

export default { name: 'corso-bruzi', replace: block.replace, build: (ground, _, mobile) => palazzi([block], ground, mobile, false, undefined, { signs: false, stone: false }) } satisfies Place
