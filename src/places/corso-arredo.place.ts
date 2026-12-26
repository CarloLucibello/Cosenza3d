import type { Place } from '../places.ts'
import { arredo } from '../corso/arredo.ts'

export default { name: 'corso-arredo', replace: [], build: (ground,_,mobile) => arredo(ground,mobile) } satisfies Place
