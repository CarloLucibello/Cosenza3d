import * as THREE from 'three'
import type { Block } from '../corso/types.ts'
import type { Ground } from '../geo.ts'

/** Ex sede INPS, isolato fra via Isonzo e via Monte San Michele. */
export default { replace: [], palazzi: [] } satisfies Block as Block

/** Portico, balconi curvi e cornici che il generatore non disegna. */
export function dettagli(_ground: Ground, _mobile = false): THREE.Object3D { return new THREE.Group() }
