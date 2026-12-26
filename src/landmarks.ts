import type { Scene } from 'three'
import { addCastle } from './castle.ts'
import { addDuomo } from './duomo.ts'
import type { Ground, Obstacle } from './geo.ts'

export function addLandmarks(scene: Scene, ground: Ground): Obstacle[] {
  return [...addDuomo(scene,ground), ...addCastle(scene,ground)]
}
