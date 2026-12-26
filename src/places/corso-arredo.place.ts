import type { Place } from '../places.ts'
import { arredo } from '../corso/arredo.ts'

export default { name: 'corso-arredo', replace: ['749928c791e44890-0','f712dc43bff7409f-0'], build: (ground,_,mobile) => arredo(ground,mobile) } satisfies Place
