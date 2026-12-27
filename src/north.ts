import { Box3, Group, Vector3, type Scene } from 'three'
import { contains, north } from './areas.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { crossings } from './bridges.ts'
import type { LinkDistrict } from './collegamento.ts'
import { addContext } from './context.ts'
import type { Ground } from './geo.ts'
import { joinModels } from './join.ts'
import { addPlaces, type Place } from './places.ts'

/**
 * The northern district. From afar it costs as much as the plain blocks of the background, which take its place.
 * The data of `near`, the link district, reach z = -3120: its houses inside the area are drawn here, in the same style.
 */
export function buildNorth(scene:Scene,{buildings,context,network}:LinkDistrict,near:Building[],ground:Ground,mobile:boolean) {
  const district=new Group(), reach=mobile?900:2600
  const places=import.meta.glob<Place>('./places/nord/*.place.ts',{eager:true,import:'default'})
  const extra=addPlaces(district,[...near,...buildings],ground,places,mobile)
  const inside=(b:Building)=>contains(north,...b.ring[0])
  const all=[...near.filter(inside),...buildings], kept=new Set(extra.buildings), houses=all.filter(b=>kept.has(b))
  addBuildings(district,houses,ground,mobile,north)
  const bridges=crossings(district,network.bridges,ground,mobile)
  joinModels(district)
  const zone=new Box3()
  for (const {ring} of all) for (const [x,z] of ring) zone.expandByPoint(new Vector3(x,ground(x,z),z))
  Object.assign(district.userData,{zone,range:reach})
  scene.add(district)
  addContext(scene,all.map(b=>[b.ring,b.h]),ground,north,{zone,beyond:reach})
  addContext(scene,context,ground,north)
  const solids=houses.map(b=>({ring:b.ring,holes:b.holes,top:buildingTop(b,ground)}))
  return {structures:[...solids,...extra.obstacles],bridges,near:near.filter(b=>kept.has(b) && !inside(b))}
}
