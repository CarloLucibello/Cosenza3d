import * as THREE from 'three'
import { city, south } from './areas.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { crossings } from './bridges.ts'
import { addContext } from './context.ts'
import { type Ground, type Network, type Point } from './geo.ts'

export type LinkDistrict={buildings:Building[],context:[Point[],number][],network:Network}

export function buildLink(scene:THREE.Scene,{buildings,context,network}:LinkDistrict,ground:Ground,mobile:boolean) {
  addBuildings(scene,buildings,ground,mobile,city)
  addContext(scene,context,ground,south,undefined,mobile)
  const bridges=crossings(scene,network.bridges,ground,mobile)
  const solids=buildings.map(b=>({ring:b.ring,holes:b.holes,top:buildingTop(b,ground)}))
  return {structures:solids,bridges}
}
