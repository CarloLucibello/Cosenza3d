import { Box3, Group, Vector3, type Scene } from 'three'
import { west } from './areas.ts'
import { addBuildings, buildingObstacle, type BuildingPart } from './buildings.ts'
import { crossings } from './bridges.ts'
import { standIn } from './district.ts'
import type { Ground, Point } from './geo.ts'
import { joinModels } from './join.ts'
import { addPlaces, type Place } from './places.ts'
import { westRoads, type WestNetwork } from './westRoads.ts'

export type District = {buildings:BuildingPart[], context:[Point[],number][], network:WestNetwork}

// The line between the two halves, on a boundary of the blocks of sectors.
const split=-2000

export function buildWest(scene:Scene,{buildings,network}:District,ground:Ground,mobile:boolean,sidewalk?:Ground) {
  const road=westRoads(network,ground,sidewalk)
  scene.add(road.object)
  const places=import.meta.glob<Place>('./places/ovest/*.place.ts',{eager:true,import:'default'})
  // The houses are 1 km from the guided flights: beyond this distance plain blocks stand for them, as in the north and the east. Each half
  // of the district does so on its own, so that the flight along the Corso draws only the half it is near.
  const halves=[new Group(),new Group()], loose=new Group(), centre=new Vector3()
  const half=(x:number)=>x<split?0:1
  const extra=addPlaces(loose,buildings,ground,places,mobile)
  for (const model of [...loose.children]) halves[half(new Box3().setFromObject(model).getCenter(centre).x)].add(model)
  const bridges=halves.flatMap((group,k)=>{
    const houses=extra.buildings.filter(b=>half(b.ring[0][0])===k)
    addBuildings(group,houses,ground,mobile,west)
    const crossing=crossings(group,network.bridges.filter(b=>half(b.p[0][0])===k),ground,mobile)
    joinModels(group,3000)
    standIn(scene,group,west,buildings.filter(b=>half(b.ring[0][0])===k),ground,mobile?800:2600,mobile,true)
    return crossing
  })
  const solids=extra.buildings.map(b=>buildingObstacle(b,ground))
  const structures=[...solids,...extra.obstacles,...road.obstacles]
  return {terrain:road.ramp.terrain,floor:road.ramp.floor,structures,modelli:extra.modelli,tracks:extra.tracks,bridges}
}
