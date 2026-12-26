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
import { walkingSurface } from './walk/surface.ts'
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
  const structures=[...solids,...extra.obstacles,...road.obstacles]
  const obstacle=spatialIndex([...structures,...bridges])
  const trees=vegetation(scene,network.trees,ground,mobile,branches,obstacle)
  const furniture=streetDetails(scene,network,ground,obstacle,west)
  const floor=road.ramp.floor
  const footway=walkingSurface({area:west,ground:floor,floor,buildings:structures,barriers:bridges,
    bridges:network.bridges,furniture,trees})
  return {scene,sky,light,area:west,floor,footway,obstacle,drawMap:chart(network,buildings,context,west)}
}
