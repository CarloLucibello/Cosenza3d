import type { Building, Facades } from '../../buildings.ts'
import type { Ground, Obstacle } from '../../geo.ts'
import { parrasio } from './parrasio.ts'
import { lungocrati } from './prospetti.ts'
import { gaetano } from './san-gaetano.ts'
import { valdesi } from './valdesi.ts'
import { vergini } from './vergini.ts'

export function frontiCentro(ground: Ground, buildings: Building[], obstacles: Obstacle[], mobile: boolean): Record<string, Facades> {
  return {
    ...lungocrati(ground, mobile),
    ...parrasio(ground, mobile),
    ...gaetano(ground, buildings, obstacles, mobile),
    ...valdesi(ground, buildings, obstacles, mobile),
    ...vergini(ground, buildings, obstacles, mobile),
  }
}
