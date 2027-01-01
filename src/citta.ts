import * as THREE from 'three'
import { addAccesses, collectEntrances } from './accessi.ts'
import { streetTerrain } from './sedeStradale.ts'
import { scalinate } from './scalinate.ts'
import { banksAlongRoads } from './scarpate.ts'
import { type Area, center, city, contains, corsoTile, east, eastTile, linkTile, north, northTile, oldTownTile, rende, rendeTile, west, westTile } from './areas.ts'
import { riverbanks, upstream } from './banks.ts'
import { crossings, overBridges } from './bridges.ts'
import { coveredGround, coverCourts, coverPolygons, coverReader, openViews, type Camera } from './coperto.ts'
import { addBuildings, buildingObstacle, type BuildingPart } from './buildings.ts'
import { frontiCentro } from './places/fronti/centro.ts'
import { buildLink, type LinkDistrict } from './collegamento.ts'
import { buildEast, buildNorth, buildRende } from './district.ts'
import { near as besideDuomo } from './duomo/piazza.ts'
import { besideChurch } from './sagrato.ts'
import { besideCastle } from './castle/terreno.ts'
import { besideQuay } from './lungofiume.ts'
import { spatialIndex } from './ostacoli.ts'
import { lampList } from './lampade.ts'
import type { Span } from './lampada.ts'
import { landscape, westGround, type Bridge, type Ground, type Network, type Obstacle, type Point, type River } from './geo.ts'
import { joinModels } from './join.ts'
import { landmarkModels } from './landmarks.ts'
import { terrain, waterways } from './landscape.ts'
import { sidewalks, type Sidewalks, type Surface } from './marciapiedi.ts'
import { addPlaces } from './places.ts'
import { leggiProspetti, usaStrade } from './prospetto.ts'
import { roadSurface, type StallRow } from './roadSurface.ts'
import { pavingReader, type Paving } from './piazzali.ts'
import { groundReader } from './classi.ts'
import type { Lattice } from './riverbed.ts'
import { streetFurniture } from './arredo-strada.ts'
import { surroundings, type Surroundings } from './dintorni.ts'
import { levelLanes, lightLanes, overLanes, relayTracks, type Lane } from './stradeLontane.ts'
import { streetDetails, walkway } from './streets.ts'
import { forest, trunks, type Plant } from './vegetation.ts'
import { lowGrowth, type LowGrowth } from './verde-basso.ts'
import { nearestWalk } from './walk/route.ts'
import { trunkIndex } from './walk/surface.ts'
import { addPaving } from './walk/paving.ts'
import { addRiverside } from './walk/riverside.ts'
import { addShops } from './walk/shops.ts'
import { buildWest, type District } from './west.ts'
import { besideWall, rampGround } from './westRoads.ts'
import { collegaModelli, type IndiceEdifici } from './edifici.ts'

export type Survey={
  edifici:IndiceEdifici
  heights:Record<'terrain'|'valley'|'collegamento'|'ovest'|'nord'|'est'|'rende',Int16Array>
  buildings:BuildingPart[], network:Network, link:LinkDistrict, district:District, uptown:LinkDistrict, hillside:LinkDistrict, suburb:LinkDistrict, pavements:Sidewalks
  /** Walls read from photographs: footprint id → side → fields of a `Prospetto`. */
  prospetti?:Parameters<typeof leggiProspetti>[0]
  classes?:Uint8Array
  paving?:Paving[]
  stalls?:StallRow[]
  /** The trees read on the orthophoto of 2024 (scripts/alberi.py): they take the place of those of the networks. */
  alberi?:Network['trees']
  shrubs?:LowGrowth[]
  /** Lights of the villages around: pairs of x and z. */
  lights?:number[]
  beyond?:Surroundings
  /** Where the photographs of the comparisons were taken from. */
  cameras?:Camera[]
  /** Preview of a stretch (scripts/tratto.mjs): the houses of the centre to draw. The others still count where the shops are placed. */
  only?:(b:BuildingPart)=>boolean
}

/** What stops the drone and whoever walks. `ground` has the ramp of via degli Stadi, `floor` also the water, `lattice` is the survey they are made from, `sidewalk` is -Infinity off the sidewalks. */
export type Solids={
  ground:Ground, floor:Ground, lattice:Lattice, sidewalk:Surface, structures:Obstacle[], barriers:Obstacle[], furniture:Obstacle[], bridges:Bridge[], trunks:Plant[]
}

export type City={
  edifici:IndiceEdifici
  modelli:ReturnType<typeof collegaModelli>
  /** The meshes of the city. Their materials know the photographs only by name. */
  scene:THREE.Scene
  plants:Plant[]
  /** See `openLamp`. */
  lamps:Int32Array, span?:Span
  /** See `coverReader`. */
  covered:Uint8Array
  streets:ReturnType<typeof roadSurface>['tables']
  lanes:Lane[]
  solids:Solids
  map:{roads:Network['roads'], rivers:River[], trees:Network['trees'], outlines:Point[][]}
}

/** Builds the whole city from the data. It runs when the site is built, not in the game. */
export async function buildCity({edifici,heights,buildings,network,link,district,uptown,hillside,suburb,pavements,prospetti,classes,paving=[],stalls=[],alberi,shrubs=[],lights=[],beyond,cameras=[],only}:Survey,mobile:boolean):Promise<City> {
  const scene=new THREE.Scene(), networks=[network,district.network,link.network,uptown.network,hillside.network,suburb.network]
  leggiProspetti(prospetti)
  usaStrade(networks.flatMap(n=>n.roads))
  const historic=landscape(heights.terrain,levelLanes(heights.valley,beyond?.lanes??[]),network.rivers,heights.collegamento,heights.nord,heights.est,heights.rende)
  const districts=[network,link.network,district.network,uptown.network,hillside.network,suburb.network]
  const surveyed=districts.flatMap(n=>n.trees)
  // The trees of 2024 stop at the edge of the explorable area: the hills around it keep those of the survey.
  const onLane=overLanes(beyond?.lanes??[])
  const trees=alberi ? [...alberi,...surveyed.filter(([x,z,,crown=20])=>!contains(city,x,z) && !onLane(x,z,Math.min(6,crown/10)))] : surveyed
  const {ground:survey,water,floor:waterFloor,bank,wet,survey:lattice,roads,rivers}=
    streetTerrain(westGround(heights.ovest,historic.ground),districts,pavements.styles)
  const ground=rampGround(survey)
  const entrances=collectEntrances(ground)
  waterways(scene,water)
  const overhead=overBridges(networks.flatMap(n=>n.bridges),ground)
  const walls=[...riverbanks(scene,historic.water,ground,mobile,undefined,overhead),...riverbanks(scene,water,ground,mobile,upstream,overhead)]
  const bridges=crossings(scene,network.bridges,ground,mobile)
  const landmarks=landmarkModels(scene,ground)
  const extra=addPlaces(scene,buildings,ground,undefined,mobile,only)
  const shopEdges=addShops(scene,ground,extra.buildings)
  const fronts=frontiCentro(ground,extra.buildings,extra.obstacles,mobile)
  addBuildings(scene,only?extra.buildings.filter(only):extra.buildings,ground,mobile,center,shopEdges,fronts)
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
  const distant=await terrain(scene,outer.terrain,[{photo:'rende',area:rendeTile},{photo:'nord',area:northTile,over:[{photo:'rende',area:rendeTile}]},{photo:'est',area:eastTile},{photo:'collegamento',area:linkTile,over:[
    {photo:'nord',area:northTile},{photo:'est',area:eastTile},{photo:'city',area:oldTownTile},{photo:'corso',area:corsoTile},
    {photo:'ovest',area:westTile,opacity:'ovest-opacita'}]}],'valley',(x,z)=>bank(x,z) || besideWall(x,z) || besideDuomo(x,z) || besideChurch(x,z) || besideCastle(x,z) || besideQuay(x,z),mobile,wet,true)
  if (beyond) surroundings(scene,beyond,distant,mobile)
  addPaving(scene,ground)
  const structures:Obstacle[]=[...extra.buildings.map(b=>buildingObstacle(b,ground)),
    ...landmarks.flatMap(m=>m.ostacoli),...extra.obstacles,...outer.structures,...between.structures,...upper.structures,...slope.structures,...outskirts.structures]
  const modelli=collegaModelli(edifici,[...landmarks,...[extra,outer,between,upper,slope,outskirts].flatMap(d=>d.modelli)],!!only)
  const barriers=[...bridges,...walls,...outer.bridges,...between.bridges,...upper.bridges,...slope.bridges,...outskirts.bridges]
  const obstacle=spatialIndex([...structures,...barriers])
  // Trees that would hide a compared view. forest() drops them after each tree has drawn its seed, or a new camera would change the trees of the whole city.
  const hiding=new Set(trees.filter(([x,z,,crown=20])=>open(x,z,11,3.5+crown/12,crown/14)).map(([x,z])=>x+','+z))
  for (const cover of extraPaving) cover()
  coverCourts(covered)
  const replaceable=new Set<Plant>()
  const plants=forest(trees,ground,mobile,obstacle,(x,z)=>floored(x,z) || hiding.has(x+','+z) || (!alberi && paved(x,z)!==undefined),replaceable)
  // The roads of the centre reach x = 860, in the eastern district.
  const lined:[Network,Area][]=[[network,center],[link.network,city],[district.network,west],[uptown.network,north],[suburb.network,rende],
    [{...hillside.network,roads:[...network.roads,...hillside.network.roads]},east]]
  const solid=spatialIndex([...structures,...barriers],.05)
  const furniture=lined.flatMap(([net,area])=>streetDetails(scene,net,ground,obstacle,area,mobile,sidewalk,streets))
  streets.addParking(stalls)
  furniture.push(...addRiverside(scene,ground))
  const stems=trunks(plants), tree=trunkIndex(city,stems)
  const poleSite=(x:number,z:number)=>!tree(x,z,true) && (!surface || !['asfalto','cemento','lastre'].includes(surface(x,z)))
  furniture.push(...streetFurniture(scene,{roads,streets,crossings:pavements.crossings,ground,sidewalk,solid,mobile,poleSite,
    free:(x,z)=>nearestWalk(x,z).distance>2.6,walkway,town:(x,z)=>contains(center,x,z)}))
  const paths:Obstacle[]=[]
  structures.push(...addAccesses(scene,entrances,{ground,sidewalk,structures,barriers,furniture,plants,mobile,covered,groundKind:surface,wet,paths,
    lanes:(steps,sector)=>scalinate(roads,streets.kinds,{ground,solid,
      taken:(x,z)=>floored(x,z) || steps(x,z)>-Infinity || sidewalk(x,z)>-Infinity || !!wet(x,z) || nearestWalk(x,z).distance<2.6},sector)}))
  const onPath=spatialIndex(paths,.6)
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
  const homes:Point[]=[...(beyond?.houses??[]).map(({parts:[{x,z}]}):Point=>[x,z]),...structures.map(({ring:[at]}):Point=>[at[0],at[1]])]
  const tracks=[extra,outer,between,upper,slope,outskirts].flatMap(d=>d.tracks)
  const lanes=lightLanes(relayTracks(beyond?.lanes??[],tracks),homes)
  // The road up to the castle has tall grey poles instead: castello-ottagono, 2026.
  const lanterns=new Set([...streets.stone].filter(([path])=>!path.every(([x,z])=>x<35 && z>280)))
  const {words:lamps,obstacles:posts,span}=lampList({scene,roads,kinds:streets.kinds,old:lanterns,ground,solid,houses:structures,area:city,onFoot:walkway,mobile,around:lights,lanes,
    free:(road,x,z)=>nearestWalk(x,z).distance>2.6 && !tree(x,z,true) && !wet(x,z) && built(x,z)===-Infinity && onPath(x,z)===-Infinity && streets.clear(road,[x,z],.25)})
  furniture.push(...posts)
  joinModels(scene,500)
  return {scene,lamps,span,edifici,modelli,plants:plants.filter(p=>!replaceable.has(p) || !green.contains(p[0],p[2])),covered,streets:streets.tables,lanes,
    solids:{ground:outer.floor,floor:(x,z)=>Math.max(outer.floor(x,z),waterFloor(x,z)),lattice,sidewalk,structures,barriers,furniture,
      bridges:districts.flatMap(n=>n.bridges),trunks:stems},
    map:{roads,rivers,trees:trees.filter(([,,,crown])=>crown!==0),outlines:[...[buildings,link.buildings,district.buildings,uptown.buildings,hillside.buildings,suburb.buildings].flatMap(list=>list.map(b=>b.ring)),
      ...[link.context,uptown.context,hillside.context,suburb.context].flatMap(list=>list.map(([ring])=>ring))]}}
}
