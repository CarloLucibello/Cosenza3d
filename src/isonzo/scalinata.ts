import * as THREE from 'three'
import type { Block } from '../corso/types.ts'
import type { Ground, Obstacle } from '../geo.ts'

/** Palazzo giallo accanto alla scalinata dei Leoni. */
export default { replace: [], palazzi: [] } satisfies Block as Block

/** Gradini, vasca coi leoni, muri, lampioni e araucaria. */
export function scalinata(_ground: Ground, _mobile = false): { object: THREE.Object3D, obstacles: Obstacle[] } { return { object: new THREE.Group(), obstacles: [] } }
