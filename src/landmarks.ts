import type { Scene } from 'three'
import { addCastle } from './castle.ts'
import { addDuomo } from './duomo.ts'
import { modello } from './edifici.ts'
import type { Ground, Obstacle } from './geo.ts'

export function landmarkModels(scene: Scene, ground: Ground) {
  return [modello('duomo', 'Duomo', addDuomo(scene,ground)), modello('castello', 'Castello', addCastle(scene,ground))]
}

export function addLandmarks(scene: Scene, ground: Ground): Obstacle[] {
  return landmarkModels(scene,ground).flatMap(m => m.ostacoli)
}
