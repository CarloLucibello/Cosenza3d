import * as THREE from 'three'
import { connectedWater } from './acque.ts'
import { type Area, center, city, contains, corsoTile, east, eastTile, linkTile, north, northTile, oldTownTile, west, westTile } from './areas.ts'
import { riverbanks, upstream } from './banks.ts'
import { crossings } from './bridges.ts'
import { coveredGround, coverCourts, coverReader, openViews, type Camera } from './coperto.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { lungocrati } from './places/fronti/prospetti.ts'
import { buildLink, type LinkDistrict } from './collegamento.ts'
import { buildEast, buildNorth } from './district.ts'
import { near as besideDuomo } from './duomo/piazza.ts'
import { spatialIndex } from './flight.ts'
import { landscape, westGround, type Bridge, type Ground, type Network, type Obstacle, type Point, type River } from './geo.ts'
import { joinModels } from './join.ts'
import { addLandmarks } from './landmarks.ts'
import { terrain, waterways } from './landscape.ts'
import { sidewalks, type Sidewalks, type Surface } from './marciapiedi.ts'
import { addPlaces } from './places.ts'
import { leggiProspetti, usaStrade } from './prospetto.ts'
import { roadSurface } from './roadSurface.ts'
import type { Lattice } from './riverbed.ts'
import { outline, parked, vehicles, type Detections } from './auto.ts'
import { streetFurniture } from './arredo-strada.ts'
import { corsoVisits, eastVisits, northVisits, westVisits } from './map.ts'
import { handPlaced, streetDetails, walkway } from './streets.ts'
import { forest, trunks, type Plant } from './vegetation.ts'
import { nearestWalk } from './walk/route.ts'
import { addPaving } from './walk/paving.ts'
import { addRiverside } from './walk/riverside.ts'
import { addShops } from './walk/shops.ts'
import { buildWest, type District } from './west.ts'
import { besideWall, rampGround } from './westRoads.ts'

export type Survey={
  heights:Record<'terrain'|'valley'|'collegamento'|'ovest'|'nord'|'est',Int16Array>
  buildings:Building[], network:Network, link:LinkDistrict, district:District, uptown:LinkDistrict, hillside:LinkDistrict, pavements:Sidewalks
  /** Walls read from photographs: footprint id → side → fields of a `Prospetto`. */
  prospetti?:Parameters<typeof leggiProspetti>[0]
  /** The cars read on the orthophoto, if public/data/auto.bin exists. */
  cars?:Detections
  /** The trees read on the orthophoto of 2024 (scripts/alberi.py): they take the place of those of the networks. */
  alberi?:Network['trees']
  /** Where the photographs of the comparisons were taken from. */
  cameras?:Camera[]
}

/** What stops the drone and whoever walks. `ground` has the ramp of via degli Stadi, `floor` also the water, `lattice` is the survey they are made from, `sidewalk` is -Infinity off the sidewalks. */
export type Solids={
  ground:Ground, floor:Ground, lattice:Lattice, sidewalk:Surface, structures:Obstacle[], barriers:Obstacle[], furniture:Obstacle[], bridges:Bridge[], trunks:Plant[]
}

export type City={
  /** The meshes of the city. Their materials know the photographs only by name. */
  scene:THREE.Scene
  plants:Plant[]
  /** See `coverReader`. */
  covered:Uint8Array
  streets:ReturnType<typeof roadSurface>['tables']
  solids:Solids
  map:{roads:Network['roads'], rivers:River[], trees:Network['trees'], outlines:Point[][]}
}

/** Where the cars read on the orthophoto do not go: hand-placed rows, pedestrian streets, and the places where whoever walks lands. */
function noParking(roads:Network['roads'],kinds:Parameters<typeof handPlaced>[1]) {
  const hand=handPlaced(roads,kinds), landings=[...corsoVisits,...westVisits,...northVisits,...eastVisits].map(v=>v.walk)
  return (x:number,z:number)=>hand(x,z) || walkway(x,z) || landings.some(p=>Math.hypot(p.x-x,p.z-z)<7)
}

/** Builds the whole city from the data. It runs when the site is built, not in the game. */
export async function buildCity({heights,buildings,network,link,district,uptown,hillside,pavements,prospetti,cars,alberi,cameras=[]}:Survey,mobile:boolean):Promise<City> {
  const scene=new THREE.Scene(), networks=[network,district.network,link.network,uptown.network,hillside.network]
  leggiProspetti(prospetti)
  usaStrade(networks.flatMap(n=>n.roads))
  const historic=landscape(heights.terrain,heights.valley,network.rivers,heights.collegamento,heights.nord,heights.est)
  const rivers=networks.flatMap(n=>n.rivers)
  const surveyed=[network,link.network,district.network,uptown.network,hillside.network].flatMap(n=>n.trees)
  // The trees of 2024 stop at the edge of the explorable area: the hills around it keep those of the survey.
  const trees=alberi ? [...alberi,...surveyed.filter(([x,z])=>!contains(city,x,z))] : surveyed
  const {ground:survey,water,floor:waterFloor,bank,wet,survey:lattice}=connectedWater(rivers,westGround(heights.ovest,historic.ground))
  const ground=rampGround(survey)
  waterways(scene,water)
  const walls=[...riverbanks(scene,historic.water,ground,mobile),...riverbanks(scene,water,ground,mobile,upstream)]
  const bridges=crossings(scene,network.bridges,ground,mobile)
  const landmarks=addLandmarks(scene,ground)
  const extra=addPlaces(scene,buildings,ground,undefined,mobile)
  const shopEdges=addShops(scene,ground,extra.buildings)
  addBuildings(scene,extra.buildings,ground,mobile,center,shopEdges,lungocrati(ground,mobile))
  const sidewalk=sidewalks(scene,pavements,ground,mobile,bank).surface
  const outer=buildWest(scene,district,ground,mobile,sidewalk)
  const upper=buildNorth(scene,uptown,link.buildings,ground,mobile)
  const slope=buildEast(scene,hillside,upper.near,ground,mobile)
  const between=buildLink(scene,{...link,buildings:slope.near},ground,mobile)
  const roads=[network,link.network,district.network,uptown.network,hillside.network].flatMap(n=>n.roads)
  const streets=roadSurface(roads,pavements)
  const covered=coveredGround(scene,ground), floored=coverReader(covered), open=openViews(cameras,ground)
  await terrain(scene,outer.terrain,[{photo:'nord',area:northTile},{photo:'est',area:eastTile},{photo:'collegamento',area:linkTile,over:[
    {photo:'nord',area:northTile},{photo:'est',area:eastTile},{photo:'city',area:oldTownTile},{photo:'corso',area:corsoTile},
    {photo:'ovest',area:westTile,opacity:'ovest-opacita'}]}],'valley',(x,z)=>bank(x,z) || besideWall(x,z) || besideDuomo(x,z),mobile,wet,true)
  addPaving(scene,ground)
  const structures:Obstacle[]=[...extra.buildings.map(b=>({ring:b.ring,holes:b.holes,top:buildingTop(b,ground)})),
    ...landmarks,...extra.obstacles,...outer.structures,...between.structures,...upper.structures,...slope.structures]
  const barriers=[...bridges,...walls,...outer.bridges,...between.bridges,...upper.bridges,...slope.bridges]
  const obstacle=spatialIndex([...structures,...barriers])
  const candidates=trees.filter(([x,z,,crown=20])=>!floored(x,z) && !open(x,z,11,3.5+crown/12,crown/14))
  coverCourts(covered)
  const plants=forest(candidates,ground,mobile,obstacle,floored)
  // The roads of the centre reach x = 860, in the eastern district.
  const lined:[Network,Area][]=[[network,center],[link.network,city],[district.network,west],[uptown.network,north],
    [{...hillside.network,roads:[...network.roads,...hillside.network.roads]},east]]
  // Cars are where the orthophoto shows them, 0.3 m from each other; the walls only stop them where they really are.
  const closed=noParking(roads,streets.kinds)
  const seen=cars&&parked(cars,{ground,obstacle:spatialIndex([...structures,...barriers],.05),sidewalk,walk:(x,z)=>nearestWalk(x,z).distance,excluded:(x,z)=>closed(x,z) || open(x,z,6.5,3.5)})
  const park=seen&&{spots:[...seen.spots],covered:seen.covered}
  const furniture=lined.flatMap(([net,area])=>streetDetails(scene,net,ground,obstacle,area,mobile,sidewalk,streets,park))
  if (seen && park) {
    furniture.push(...seen.spots.map(outline))
    vehicles(scene,park.spots,mobile)
  }
  furniture.push(...addRiverside(scene,ground))
  furniture.push(...streetFurniture(scene,{roads,streets,crossings:pavements.crossings,ground,sidewalk,solid:spatialIndex([...structures,...barriers],.05),mobile,
    free:(x,z)=>nearestWalk(x,z).distance>2.6,walkway,town:(x,z)=>contains(center,x,z)}))
  joinModels(scene,500)
  return {scene,plants,covered,streets:streets.tables,
    solids:{ground:outer.floor,floor:(x,z)=>Math.max(outer.floor(x,z),waterFloor(x,z)),lattice,sidewalk,structures,barriers,furniture,
      bridges:[network,link.network,district.network,uptown.network,hillside.network].flatMap(n=>n.bridges),trunks:trunks(plants)},
    map:{roads,rivers,trees,outlines:[...[buildings,link.buildings,district.buildings,uptown.buildings,hillside.buildings].flatMap(list=>list.map(b=>b.ring)),
      ...[link.context,uptown.context,hillside.context].flatMap(list=>list.map(([ring])=>ring))]}}
}
