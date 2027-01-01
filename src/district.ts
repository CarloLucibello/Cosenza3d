import { Box3, Group, Vector3, type Scene } from 'three'
import { type Area, contains, east, north, rende } from './areas.ts'
import { addBuildings, buildingObstacle, type BuildingPart } from './buildings.ts'
import { crossings } from './bridges.ts'
import type { LinkDistrict } from './collegamento.ts'
import { addContext, type Block } from './context.ts'
import type { Ground } from './geo.ts'
import { joinModels } from './join.ts'
import { blockColours } from './palazzi.ts'
import { addPlaces, type Place } from './places.ts'

/**
 * Gives the `district` group a range of `reach`: beyond it, plain blocks over the outlines of `houses` take its place.
 * A long district is drawn in halves, which leave the view one at a time.
 */
export function standIn(scene:Scene,district:Group,area:Area,houses:BuildingPart[],ground:Ground,reach:number,mobile:boolean,whole=false) {
  if (!houses.length) { scene.add(district); return }
  const zone=new Box3()
  for (const {ring} of houses) for (const [x,z] of ring) zone.expandByPoint(new Vector3(x,ground(x,z),z))
  Object.assign(district.userData,{zone,range:reach})
  scene.add(district)
  const half=(b:BuildingPart)=>area.depth>area.width?b.ring[0][1]<area.z:b.ring[0][0]<area.x
  const colours=blockColours(houses)
  for (const blocks of whole?[houses]:[houses.filter(half),houses.filter(b=>!half(b))]) addContext(scene,blocks.map((b):Block=>[b.ring,b.h,colours(b)]),ground,area,{zone,beyond:reach},mobile)
}

/**
 * A district at the edge of the city. From afar it costs as much as the plain blocks of the background, which take its place.
 * The data of `near`, the link district, reach inside it: those houses are drawn here, in the same style.
 */
function buildDistrict(scene:Scene,area:Area,places:Record<string,Place>,{buildings,network}:LinkDistrict,near:BuildingPart[],ground:Ground,mobile:boolean,reach:number) {
  const district=new Group()
  const extra=addPlaces(district,[...near,...buildings],ground,places,mobile)
  const inside=(b:BuildingPart)=>contains(area,...b.ring[0])
  const all=[...near.filter(inside),...buildings], kept=new Set(extra.buildings), houses=all.filter(b=>kept.has(b))
  addBuildings(district,houses,ground,mobile,area)
  const bridges=crossings(district,network.bridges,ground,mobile)
  joinModels(district)
  standIn(scene,district,area,all,ground,reach,mobile)
  const solids=houses.map(b=>buildingObstacle(b,ground))
  return {structures:[...solids,...extra.obstacles],modelli:extra.modelli,tracks:extra.tracks,bridges,near:near.filter(b=>kept.has(b) && !inside(b))}
}

export function buildNorth(scene:Scene,data:LinkDistrict,near:BuildingPart[],ground:Ground,mobile:boolean) {
  const places=import.meta.glob<Place>('./places/nord/*.place.ts',{eager:true,import:'default'})
  return buildDistrict(scene,north,places,data,near,ground,mobile,mobile?900:2600)
}

export function buildRende(scene:Scene,data:LinkDistrict,near:BuildingPart[],ground:Ground,mobile:boolean) {
  const places=import.meta.glob<Place>('./places/rende/*.place.ts',{eager:true,import:'default'})
  return buildDistrict(scene,rende,places,data,near,ground,mobile,mobile?900:2600)
}

export function buildEast(scene:Scene,data:LinkDistrict,near:BuildingPart[],ground:Ground,mobile:boolean) {
  const places=import.meta.glob<Place>('./places/est/*.place.ts',{eager:true,import:'default'})
  // The guided flight over the old town passes 420 m from here: phones have no room for both.
  return buildDistrict(scene,east,places,data,near,ground,mobile,mobile?400:2600)
}

export function buildExtension(scene:Scene,id:string,area:Area,data:LinkDistrict,ground:Ground,mobile:boolean) {
  const models=import.meta.glob<Place>('./places/estensioni/*/*.place.ts',{eager:true,import:'default'})
  const places=Object.fromEntries(Object.entries(models).filter(([file])=>file.startsWith('./places/estensioni/'+id+'/')))
  return buildDistrict(scene,area,places,data,[],ground,mobile,mobile?650:2600)
}
