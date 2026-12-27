import { Group, type Scene } from 'three'
import { west } from './areas.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { crossings } from './bridges.ts'
import { standIn } from './district.ts'
import type { Ground, Point } from './geo.ts'
import { joinModels } from './join.ts'
import { addPlaces, type Place } from './places.ts'
import { westRoads, type WestNetwork } from './westRoads.ts'

export type District = {buildings:Building[], context:[Point[],number][], network:WestNetwork}

export function buildWest(scene:Scene,{buildings,network}:District,ground:Ground,mobile:boolean,sidewalk?:Ground) {
  const road=westRoads(network,ground,sidewalk)
  scene.add(road.object)
  const places=import.meta.glob<Place>('./places/ovest/*.place.ts',{eager:true,import:'default'})
  // The houses are 1 km from the guided flights: beyond this distance plain blocks stand for them, as in the north and the east.
  const district=new Group()
  const extra=addPlaces(district,buildings,ground,places,mobile)
  addBuildings(district,extra.buildings,ground,mobile,west)
  const bridges=crossings(district,network.bridges,ground,mobile)
  joinModels(district,3000)
  standIn(scene,district,west,buildings,ground,mobile?900:2600,mobile)
  const solids=extra.buildings.map(b=>({ring:b.ring,holes:b.holes,top:buildingTop(b,ground)}))
  const structures=[...solids,...extra.obstacles,...road.obstacles]
  return {terrain:road.ramp.terrain,floor:road.ramp.floor,structures,bridges}
}
