import type { Place } from '../places.ts'
import { sculture } from '../corso/sculture.ts'

export default { name: 'mab', replace: [], build: (ground,_,mobile) => sculture(ground,mobile) } satisfies Place
