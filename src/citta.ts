import * as THREE from 'three'
import { addAccesses, collectEntrances } from './accessi.ts'
import { streetTerrain } from './sedeStradale.ts'
import { banksAlongRoads } from './scarpate.ts'
import { type Area, center, city, contains, corsoTile, east, eastTile, linkTile, north, northTile, oldTownTile, rende, rendeTile, west, westTile } from './areas.ts'
import { riverbanks, upstream } from './banks.ts'
import { crossings } from './bridges.ts'
import { coveredGround, coverCourts, coverPolygons, coverReader, openViews, type Camera } from './coperto.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { lungocrati } from './places/fronti/prospetti.ts'
import { parrasio } from './places/fronti/parrasio.ts'
import { gaetano } from './places/fronti/san-gaetano.ts'
import { valdesi } from './places/fronti/valdesi.ts'
import { vergini } from './places/fronti/vergini.ts'
import { buildLink, type LinkDistrict } from './collegamento.ts'
import { buildEast, buildNorth, buildRende } from './district.ts'
import { near as besideDuomo } from './duomo/piazza.ts'
import { spatialIndex } from './ostacoli.ts'
import { landscape, westGround, type Bridge, type Ground, type Network, type Obstacle, type Point, type River } from './geo.ts'
import { joinModels } from './join.ts'
import { addLandmarks } from './landmarks.ts'
import { terrain, waterways } from './landscape.ts'
import { sidewalks, type Sidewalks, type Surface } from './marciapiedi.ts'
import { addPlaces } from './places.ts'
import { leggiProspetti, usaStrade } from './prospetto.ts'
import { roadSurface } from './roadSurface.ts'
import { pavingReader, type Paving } from './piazzali.ts'
import { stalls } from './stalli.ts'
import { groundReader } from './classi.ts'
import type { Lattice } from './riverbed.ts'
import { outline, parked, vehicles, type Detections, type Parking } from './auto.ts'
import { clearEntrances, type Move } from './sosta.ts'
import { streetFurniture } from './arredo-strada.ts'
import { corsoVisits, eastVisits, northVisits, rendeVisits, westVisits } from './visite.ts'
import { handPlaced, streetDetails, walkway } from './streets.ts'
import { forest, trunks, type Plant } from './vegetation.ts'
import { lowGrowth, type LowGrowth } from './verde-basso.ts'
import { nearestWalk } from './walk/route.ts'
import { trunkIndex } from './walk/surface.ts'
import { addPaving } from './walk/paving.ts'
import { addRiverside } from './walk/riverside.ts'
import { addShops } from './walk/shops.ts'
import { buildWest, type District } from './west.ts'
import { besideWall, rampGround } from './westRoads.ts'

export type Survey={
  heights:Record<'terrain'|'valley'|'collegamento'|'ovest'|'nord'|'est'|'rende',Int16Array>
  buildings:Building[], network:Network, link:LinkDistrict, district:District, uptown:LinkDistrict, hillside:LinkDistrict, suburb:LinkDistrict, pavements:Sidewalks
  /** Walls read from photographs: footprint id → side → fields of a `Prospetto`. */
  prospetti?:Parameters<typeof leggiProspetti>[0]
  /** The cars read on the orthophoto, if public/data/auto.bin exists. */
  cars?:Detections
  classes?:Uint8Array
  paving?:Paving[]
  /** The trees read on the orthophoto of 2024 (scripts/alberi.py): they take the place of those of the networks. */
  alberi?:Network['trees']
  shrubs?:LowGrowth[]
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
  const hand=handPlaced(roads,kinds), landings=[...corsoVisits,...westVisits,...northVisits,...eastVisits,...rendeVisits].map(v=>v.walk)
  return (x:number,z:number)=>hand(x,z) || walkway(x,z) || landings.some(p=>Math.hypot(p.x-x,p.z-z)<7)
}

type ParkingCheck={original:boolean,record:(cars:Obstacle[],moves:Move[])=>void}

/** Builds the whole city from the data. It runs when the site is built, not in the game. */
export async function buildCity({heights,buildings,network,link,district,uptown,hillside,suburb,pavements,prospetti,cars,classes,paving=[],alberi,shrubs=[],cameras=[]}:Survey,mobile:boolean,check?:ParkingCheck):Promise<City> {
  const scene=new THREE.Scene(), networks=[network,district.network,link.network,uptown.network,hillside.network,suburb.network]
  leggiProspetti(prospetti)
  usaStrade(networks.flatMap(n=>n.roads))
  const historic=landscape(heights.terrain,heights.valley,network.rivers,heights.collegamento,heights.nord,heights.est,heights.rende)
  const districts=[network,link.network,district.network,uptown.network,hillside.network,suburb.network]
  const surveyed=districts.flatMap(n=>n.trees)
  // The trees of 2024 stop at the edge of the explorable area: the hills around it keep those of the survey.
  const trees=alberi ? [...alberi,...surveyed.filter(([x,z])=>!contains(city,x,z))] : surveyed
  const {ground:survey,water,floor:waterFloor,bank,wet,survey:lattice,roads,rivers}=
    streetTerrain(westGround(heights.ovest,historic.ground),districts,pavements.styles)
  const ground=rampGround(survey)
  const entrances=collectEntrances(ground)
  waterways(scene,water)
  const walls=[...riverbanks(scene,historic.water,ground,mobile),...riverbanks(scene,water,ground,mobile,upstream)]
  const bridges=crossings(scene,network.bridges,ground,mobile)
  const landmarks=addLandmarks(scene,ground)
  const extra=addPlaces(scene,buildings,ground,undefined,mobile)
  const shopEdges=addShops(scene,ground,extra.buildings)
  addBuildings(scene,extra.buildings,ground,mobile,center,shopEdges,{
    ...lungocrati(ground,mobile),...parrasio(ground,mobile),...gaetano(ground,extra.buildings,extra.obstacles,mobile),
    ...valdesi(ground,extra.buildings,extra.obstacles,mobile),...vergini(ground,extra.buildings,extra.obstacles,mobile),
  })
  const sidewalk=sidewalks(scene,pavements,ground,mobile,bank).surface
  const outer=buildWest(scene,district,ground,mobile,sidewalk)
  // The sheet of the north reaches into Rende: those houses are drawn with the others of that district.
  const outskirts=buildRende(scene,suburb,uptown.buildings,ground,mobile)
  const upper=buildNorth(scene,{...uptown,buildings:outskirts.near},link.buildings,ground,mobile)
  const slope=buildEast(scene,hillside,upper.near,ground,mobile)
  const between=buildLink(scene,{...link,buildings:slope.near},ground,mobile)
  const groundKind=classes && groundReader(classes), paved=pavingReader(paving)
  const surface=groundKind && ((x:number,z:number)=>paved(x,z)??groundKind(x,z))
  const streets=roadSurface(roads,pavements,{surface,sidewalk},paving)
  const extraPaving:(()=>void)[]=[]
  const covered=coveredGround(scene,ground,extraPaving), floored=coverReader(covered), open=openViews(cameras,ground)
  await terrain(scene,outer.terrain,[{photo:'rende',area:rendeTile},{photo:'nord',area:northTile,over:[{photo:'rende',area:rendeTile}]},{photo:'est',area:eastTile},{photo:'collegamento',area:linkTile,over:[
    {photo:'nord',area:northTile},{photo:'est',area:eastTile},{photo:'city',area:oldTownTile},{photo:'corso',area:corsoTile},
    {photo:'ovest',area:westTile,opacity:'ovest-opacita'}]}],'valley',(x,z)=>bank(x,z) || besideWall(x,z) || besideDuomo(x,z),mobile,wet,true)
  addPaving(scene,ground)
  const structures:Obstacle[]=[...extra.buildings.map(b=>({ring:b.ring,holes:b.holes,top:buildingTop(b,ground)})),
    ...landmarks,...extra.obstacles,...outer.structures,...between.structures,...upper.structures,...slope.structures,...outskirts.structures]
  const barriers=[...bridges,...walls,...outer.bridges,...between.bridges,...upper.bridges,...slope.bridges,...outskirts.bridges]
  const obstacle=spatialIndex([...structures,...barriers])
  const candidates=trees.filter(([x,z,,crown=20])=>!floored(x,z) && !open(x,z,11,3.5+crown/12,crown/14))
  // Filter new pavement in forest(), after each candidate has drawn its seed.
  for (const cover of extraPaving) cover()
  coverCourts(covered)
  const replaceable=new Set<Plant>()
  const plants=forest(candidates,ground,mobile,obstacle,(x,z)=>floored(x,z) || (!alberi && paved(x,z)!==undefined),replaceable)
  // The roads of the centre reach x = 860, in the eastern district.
  const lined:[Network,Area][]=[[network,center],[link.network,city],[district.network,west],[uptown.network,north],[suburb.network,rende],
    [{...hillside.network,roads:[...network.roads,...hillside.network.roads]},east]]
  // Cars are where the orthophoto shows them, 0.3 m from each other; the walls only stop them where they really are.
  const closed=noParking(roads,streets.kinds)
  const solid=spatialIndex([...structures,...barriers],.05)
  const parking:Parking={ground,obstacle:solid,sidewalk,walk:(x,z)=>nearestWalk(x,z).distance,excluded:(x,z)=>closed(x,z) || open(x,z,6.5,3.5)}
  const seen=cars&&parked(cars,parking)
  const park=seen&&{spots:[...seen.spots],covered:seen.covered}
  const furniture=lined.flatMap(([net,area])=>streetDetails(scene,net,ground,obstacle,area,mobile,sidewalk,streets,park))
  const rows=seen && surface ? stalls(seen.spots,ground,(x,z)=>surface(x,z)==='asfalto' && sidewalk(x,z)===-Infinity &&
    solid(x,z)===-Infinity && !floored(x,z) && streets.clear(undefined,[x,z],.35)) : []
  streets.addParking(rows)
  furniture.push(...addRiverside(scene,ground))
  const stems=trunks(plants), tree=trunkIndex(city,stems)
  const poleSite=(x:number,z:number)=>!tree(x,z,true) && (!surface || !['asfalto','cemento','lastre'].includes(surface(x,z)))
  furniture.push(...streetFurniture(scene,{roads,streets,crossings:pavements.crossings,ground,sidewalk,solid,mobile,poleSite,
    free:(x,z)=>nearestWalk(x,z).distance>2.6,walkway,town:(x,z)=>contains(center,x,z)}))
  if (seen && park) {
    const fixtures=spatialIndex(furniture,.3)
    const marked=(x:number,z:number)=>!streets.clear('any',[x,z],.1,true)
    const moves=check?.original ? [] : clearEntrances(park.spots,seen.detections,[...entrances.entries,...entrances.garages],{...parking,surface,
      excluded:(x,z)=>marked(x,z) || parking.excluded(x,z),
      free:(x,z)=>!marked(x,z) && !tree(x,z) && !wet(x,z) && !floored(x,z) && fixtures(x,z)===-Infinity})
    const bodies=park.spots.map(outline)
    check?.record(bodies,moves)
    furniture.push(...bodies)
    vehicles(scene,park.spots,mobile)
  }
  structures.push(...addAccesses(scene,entrances,{ground,sidewalk,structures,barriers,furniture,plants,mobile,covered,groundKind:surface,wet}))
  const occupied=spatialIndex([...structures,...barriers,...furniture],.8)
  barriers.push(...banksAlongRoads(scene,roads,{ground,streets,free:(x,z)=>!wet(x,z) && !floored(x,z) && !tree(x,z) &&
    occupied(x,z)===-Infinity && sidewalk(x,z)===-Infinity && nearestWalk(x,z).distance>3},mobile))
  coverPolygons(covered,paving,(x,z)=>paved(x,z)!==undefined)
  const built=spatialIndex([...structures,...barriers,...furniture],.08)
  const green=lowGrowth(scene,shrubs,ground,(x,z)=>{
    const kind=surface?.(x,z)
    return kind!=='asfalto' && kind!=='lastre' && kind!=='cemento' && !floored(x,z) && !wet(x,z) && !open(x,z,0,1) &&
      nearestWalk(x,z).distance>1.6 && sidewalk(x,z)===-Infinity && built(x,z)===-Infinity && streets.clear(undefined,[x,z],.05)
  },mobile)
  coverPolygons(covered,green.patches,green.contains)
  structures.push(...green.hedges)
  joinModels(scene,500)
  return {scene,plants:plants.filter(p=>!replaceable.has(p) || !green.contains(p[0],p[2])),covered,streets:streets.tables,
    solids:{ground:outer.floor,floor:(x,z)=>Math.max(outer.floor(x,z),waterFloor(x,z)),lattice,sidewalk,structures,barriers,furniture,
      bridges:districts.flatMap(n=>n.bridges),trunks:stems},
    map:{roads,rivers,trees,outlines:[...[buildings,link.buildings,district.buildings,uptown.buildings,hillside.buildings,suburb.buildings].flatMap(list=>list.map(b=>b.ring)),
      ...[link.context,uptown.context,hillside.context,suburb.context].flatMap(list=>list.map(([ring])=>ring))]}}
}
