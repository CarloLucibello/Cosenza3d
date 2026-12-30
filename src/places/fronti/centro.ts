import type { Building, Facades } from '../../buildings.ts'
import type { Ground, Obstacle } from '../../geo.ts'
import { parrasio } from './parrasio.ts'
import { lungocrati } from './prospetti.ts'
import { gaetano } from './san-gaetano.ts'
import { valdesi } from './valdesi.ts'
import { vergini } from './vergini.ts'

export function modelliCentro(ground: Ground, buildings: Building[], obstacles: Obstacle[], mobile: boolean): Record<string, Record<string, Facades>> {
  return {
    'prospetti.ts': lungocrati(ground, mobile),
    'parrasio.ts': parrasio(ground, mobile),
    'san-gaetano.ts': gaetano(ground, buildings, obstacles, mobile),
    'valdesi.ts': valdesi(ground, buildings, obstacles, mobile),
    'vergini.ts': vergini(ground, buildings, obstacles, mobile),
  }
}

export function frontiCentro(ground: Ground, buildings: Building[], obstacles: Obstacle[], mobile: boolean): Record<string, Facades> {
  return Object.assign({}, ...Object.values(modelliCentro(ground, buildings, obstacles, mobile)))
}
