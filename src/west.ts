import type { Scene } from 'three'
import { west } from './areas.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { crossings } from './bridges.ts'
import type { Ground, Point } from './geo.ts'
import { addPlaces, type Place } from './places.ts'
import { westRoads, type WestNetwork } from './westRoads.ts'

export type District = {buildings:Building[], context:[Point[],number][], network:WestNetwork}

export function buildWest(scene:Scene,{buildings,network}:District,ground:Ground,mobile:boolean,sidewalk?:Ground) {
  const road=westRoads(network,ground,sidewalk)
  scene.add(road.object)
  const places=import.meta.glob<Place>('./places/ovest/*.place.ts',{eager:true,import:'default'})
  const extra=addPlaces(scene,buildings,ground,places,mobile)
  addBuildings(scene,extra.buildings,ground,mobile,west)
  const bridges=crossings(scene,network.bridges,ground,mobile)
  const solids=extra.buildings.map(b=>({ring:b.ring,holes:b.holes,top:buildingTop(b,ground)}))
  const structures=[...solids,...extra.obstacles,...road.obstacles]
  return {terrain:road.ramp.terrain,floor:road.ramp.floor,structures,bridges}
}
