import * as THREE from 'three'
import { city, south } from './areas.ts'
import { addBuildings, buildingObstacle, type BuildingPart } from './buildings.ts'
import { crossings } from './bridges.ts'
import { addContext } from './context.ts'
import { type Ground, type Network, type Point } from './geo.ts'
import { addPlaces, type Place } from './places.ts'
import { riformaSud } from './places/fronti/prospetti.ts'

export type LinkDistrict={buildings:BuildingPart[],context:[Point[],number][],network:Network}

export function buildLink(scene:THREE.Scene,{buildings,context,network}:LinkDistrict,ground:Ground,mobile:boolean) {
  const places=import.meta.glob<Place>('./places/collegamento/*.place.ts',{eager:true,import:'default'})
  const extra=addPlaces(scene,buildings,ground,places,mobile)
  addBuildings(scene,extra.buildings,ground,mobile,city,undefined,riformaSud(ground,mobile))
  addContext(scene,context,ground,south,undefined,mobile)
  const bridges=crossings(scene,network.bridges,ground,mobile)
  const solids=extra.buildings.map(b=>buildingObstacle(b,ground))
  return {structures:[...solids,...extra.obstacles],modelli:extra.modelli,bridges}
}
