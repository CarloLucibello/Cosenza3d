import type { Place } from '../places.ts'
import { build, id } from '../corso/uffici.ts'

export default { name: 'palazzo-degli-uffici', replace: [id], build } satisfies Place
