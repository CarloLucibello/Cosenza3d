import * as THREE from 'three'
import { west, westTile } from './areas.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { crossings } from './bridges.ts'
import { addContext } from './context.ts'
import { daylight } from './daylight.ts'
import { spatialIndex } from './flight.ts'
import { westGround, type Ground, type Point } from './geo.ts'
import { terrain, vegetation } from './landscape.ts'
import { chart } from './map.ts'
import { addPlaces, type Place } from './places.ts'
import { streetDetails } from './streets.ts'
import { westRoads, type WestNetwork } from './westRoads.ts'

export type District = {buildings:Building[], context:[Point[],number][], network:WestNetwork}

export function buildWest({buildings,context,network}:District,near:Int16Array,valley:Ground,mobile:boolean,
  map:THREE.Texture,valleyMap:THREE.Texture,panorama:THREE.Texture,branches:THREE.Texture,soil:THREE.Texture) {
  const scene=new THREE.Scene()
  const ground=westGround(near,valley)
  const {sky,light}=daylight(scene,mobile,panorama,west)
  const road=westRoads(network,ground)
  scene.add(road.object)
  terrain(scene,road.ramp.terrain,[{map,area:westTile}],valleyMap,soil)
  const places=import.meta.glob<Place>('./places/ovest/*.place.ts',{eager:true,import:'default'})
  const extra=addPlaces(scene,buildings,ground,places,mobile)
  addBuildings(scene,extra.buildings,ground,mobile,west)
  addContext(scene,context,ground,west)
  const bridges=crossings(scene,network.bridges,ground)
  const solids=extra.buildings.map(b=>({ring:b.ring,holes:b.holes,top:buildingTop(b,ground)}))
  const obstacle=spatialIndex([...solids,...extra.obstacles,...road.obstacles,...bridges])
  vegetation(scene,network.trees,ground,mobile,branches,obstacle)
  streetDetails(scene,network,ground,obstacle,west)
  return {scene,sky,light,area:west,floor:road.ramp.floor,obstacle,drawMap:chart(network,buildings,context,west)}
}
