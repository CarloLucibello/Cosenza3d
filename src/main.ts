import './style.css'
import * as THREE from 'three'
import { connectedWater } from './acque.ts'
import { type Area, center, city, corsoTile, east, eastTile, linkTile, north, northTile, oldTownTile, west, westTile } from './areas.ts'
import { riverbanks, upstream } from './banks.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { crossings } from './bridges.ts'
import { buildLink, type LinkDistrict } from './collegamento.ts'
import { compact } from './compact.ts'
import { near as besideDuomo } from './duomo/piazza.ts'
import { daylight, photograph } from './daylight.ts'
import { detailLevels } from './detail.ts'
import { buildEast, buildNorth } from './district.ts'
import { duration, Flight, insideArea, type Pose, type Route } from './flight.ts'
import { clamp, landscape, type Network, rad, westGround } from './geo.ts'
import { el, hud } from './hud.ts'
import { joinModels } from './join.ts'
import { addLandmarks } from './landmarks.ts'
import { terrain, vegetation, waterways } from './landscape.ts'
import { loadTexture, nextTask, photos, upload } from './loading.ts'
import { chart, corsoVisits, eastVisits, northVisits, westVisits } from './map.ts'
import { sidewalks, type Sidewalks } from './marciapiedi.ts'
import { loadSurfaces } from './materials.ts'
import { resolution } from './risoluzione.ts'
import { addPlaces } from './places.ts'
import { roadsideTrees, streetDetails } from './streets.ts'
import { roadSurface } from './roadSurface.ts'
import { readTime } from './sun.ts'
import { setPhone } from './telefono.ts'
import { addPaving } from './walk/paving.ts'
import { addRiverside } from './walk/riverside.ts'
import { walkAt, walkStops } from './walk/route.ts'
import { addShops } from './walk/shops.ts'
import { walkingSurface } from './walk/surface.ts'
import { besideWall, rampGround } from './westRoads.ts'
import { buildWest, type District } from './west.ts'

const query=new URLSearchParams(location.search)
const assets=new THREE.LoadingManager()
const downloadShare=50
let reached=0
function progress(percent:number) {
  // The last pictures may arrive while the city is already being built.
  const value=reached=Math.max(reached,Math.round(percent))
  el<HTMLProgressElement>('loading-progress').value=value
  el('loading-percent').textContent=value+'%'
}
assets.onProgress=(_,loaded,total)=>progress(downloadShare*loaded/total)

function stage(percent:number,phase:string) {
  progress(percent)
  el('loading-phase').textContent=phase
  // Let the browser paint before the next synchronous batch of geometry.
  return new Promise<void>(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
}
// Within a stage: the page stays responsive without waiting for a frame.
function step(percent:number) {
  progress(percent)
  return nextTask()
}

async function data<T>(file:string,read:(response:Response)=>Promise<T>) {
  assets.itemStart(file)
  try {
    const response=await fetch(import.meta.env.BASE_URL+'data/'+file)
    if (!response.ok) throw new Error('Dati mancanti · '+file)
    return await read(response)
  } finally {
    assets.itemEnd(file)
  }
}
function loadJSON<T>(file:string): Promise<T> {
  return data(file,response=>response.json())
}
async function dem(file:string) {
  return new Int16Array(await data(file,response=>response.arrayBuffer()))
}

function picture(name:string,halve=false) {
  return loadTexture(import.meta.env.BASE_URL+'data/'+name+'.webp',assets,halve)
}
async function start() {
  const touch=matchMedia('(any-pointer:coarse)').matches || navigator.maxTouchPoints>0 || /Mobi|Android/i.test(navigator.userAgent)
  const mobile=touch || innerWidth<700
  setPhone(mobile)
  const rotate=el<HTMLDialogElement>('rotate')
  const vertical=matchMedia('(orientation:portrait)')
  let last=0, first=true
  let clearInput=()=>{}
  function orientation() {
    const blocked=touch && vertical.matches
    if (blocked && !rotate.open) {
      clearInput()
      rotate.showModal()
    } else if (!blocked && rotate.open) rotate.close()
    last=0
  }
  rotate.addEventListener('cancel',e=>e.preventDefault())
  vertical.addEventListener('change',orientation)
  window.addEventListener('resize',orientation)
  orientation()
  const renderer=new THREE.WebGLRenderer({canvas:el('view'),alpha:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=THREE.PCFSoftShadowMap
  const scene=new THREE.Scene()
  const camera=new THREE.PerspectiveCamera(59,1,.4,13500)
  // Phones lower the resolution when they cannot keep up, but not under ?check, which must be repeatable: ?dinamica asks for it,
  // ?scala=0.7 fixes a scale.
  const forced=query.has('scala')?clamp(Number(query.get('scala')) || 1,.3,1):undefined
  const adapt=forced===undefined && mobile && (!query.has('check') || query.has('dinamica')) ? resolution() : null
  let scale=forced??1
  // The one place that says how many pixels the canvas has.
  const pixelRatio=()=>scale*Math.min(devicePixelRatio,mobile?1.35:1.75,Math.sqrt((mobile?1300000:3700000)/(innerWidth*innerHeight)))
  function resize() {
    renderer.setPixelRatio(pixelRatio())
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.fov=clamp(59/Math.min(1,camera.aspect)**.35,59,80)
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize',resize)
  resize()
  const canvas=renderer.domElement
  canvas.addEventListener('webglcontextlost',()=>fail('Grafica sospesa. Ricarica la scena per riprendere il volo.'))
  canvas.addEventListener('webglcontextrestored',()=>location.reload())

  // Phones read KTX2 files written by scripts/ortofoto-telefono.py.
  const sheets=photos(renderer,assets,mobile)
  // Only the ground and the sky need them: houses and places are built in the meantime.
  const pictures=Promise.all(['city','corso','collegamento','nord','est','valley'].map(name=>sheets.load(name)).concat(sheets.load('sky',false)))
  pictures.catch(()=>{})
  const [near,far,connection,westHeights,northHeights,eastHeights,buildings,network,link,district,uptown,hillside,branches,surfaces,pavements]=await Promise.all([
    dem('terrain.bin'),dem('valley.bin'),dem('collegamento.bin'),dem('ovest.bin'),dem('nord.bin'),dem('est.bin'),
    loadJSON<Building[]>('buildings.json'),loadJSON<Network>('network.json'),
    loadJSON<LinkDistrict>('collegamento.json'),loadJSON<District>('ovest.json'),loadJSON<LinkDistrict>('nord.json'),
    loadJSON<LinkDistrict>('est.json'),
    picture('branches'),loadSurfaces(picture),loadJSON<Sidewalks>('marciapiedi.json'),
  ])
  // What vegetation() sets too late: textures are not uploaded again when these change.
  branches.wrapS=branches.wrapT=THREE.RepeatWrapping
  await stage(downloadShare,'Lettura del rilievo…')
  await upload(renderer,[branches,...surfaces.all])
  await step(56)
  const historic=landscape(near,far,network.rivers,connection,northHeights,eastHeights)
  await step(58)
  const rivers=[...network.rivers,...district.network.rivers,...link.network.rivers,...uptown.network.rivers,...hillside.network.rivers]
  const treeData=[...network.trees,...link.network.trees,...district.network.trees,...uptown.network.trees,...hillside.network.trees]
  const {ground:survey,water,floor:waterFloor,bank,wet}=connectedWater(rivers,westGround(westHeights,historic.ground))
  const ground=rampGround(survey)
  const clock=waterways(scene,water)
  const draw=photograph(renderer,camera,mobile,clock)
  const walls=[...riverbanks(scene,historic.water,ground,mobile),...riverbanks(scene,water,ground,mobile,upstream)]
  const bridges=crossings(scene,network.bridges,ground,mobile)
  await stage(60,'Costruzione del centro storico…')
  const landmarks=addLandmarks(scene,ground)
  await step(62)
  const extra=addPlaces(scene,buildings,ground,undefined,mobile)
  await step(66)
  const shopEdges=addShops(scene,ground,extra.buildings)
  addBuildings(scene,extra.buildings,ground,mobile,center,shopEdges)
  await stage(70,'Costruzione dei quartieri…')
  const footpaths=sidewalks(scene,pavements,ground,mobile,bank).surface
  await step(71)
  const outer=buildWest(scene,district,ground,mobile,footpaths)
  await step(73)
  const upper=buildNorth(scene,uptown,link.buildings,ground,mobile)
  await step(75)
  const slope=buildEast(scene,hillside,upper.near,ground,mobile)
  await step(76)
  const between=buildLink(scene,{...link,buildings:slope.near},ground,mobile)
  await stage(77,'Preparazione del terreno…')
  const [cityMap,corsoMap,linkMap,northMap,eastMap,valleyMap,panorama]=await pictures
  sheets.dispose()
  const westSheet={map:{value:valleyMap},area:westTile,opacity:{value:0}}
  // As above, for terrain() and daylight().
  for (const map of [cityMap,corsoMap,linkMap,northMap,eastMap,valleyMap]) {
    map.colorSpace=THREE.SRGBColorSpace
    map.anisotropy=4
  }
  panorama.colorSpace=THREE.SRGBColorSpace
  panorama.wrapS=THREE.RepeatWrapping
  await upload(renderer,[cityMap,corsoMap,linkMap,northMap,eastMap,valleyMap,panorama])
  let westFadeStart:number|undefined
  let westLoad:Promise<boolean>|undefined
  function loadWest(x:number,z:number):Promise<boolean>|undefined {
    const dx=Math.max(0,Math.abs(x-westTile.x)-westTile.width/2)
    const dz=Math.max(0,Math.abs(z-westTile.z)-westTile.depth/2)
    if (westLoad || Math.hypot(dx,dz)<=950) return westLoad ??= (()=>{
      const west=photos(renderer,new THREE.LoadingManager(),mobile)
      return west.load('ovest').finally(west.dispose)
    })().then(async texture=>{
      texture.colorSpace=THREE.SRGBColorSpace
      texture.anisotropy=4
      await upload(renderer,[texture])
      westSheet.map.value=texture
      westFadeStart=performance.now()
      return true
    }).catch(error=>{
      console.error('Impossibile caricare l’ortofoto ovest',error)
      return false
    })
    return undefined
  }
  const {hour,day}=readTime(query)
  const {sky,light,setTime,lit}=daylight(scene,mobile,panorama,hour,day)
  const roads=[...network.roads,...link.network.roads,...district.network.roads,...uptown.network.roads,...hillside.network.roads]
  const streets=roadSurface(roads,pavements)
  const cover=(map:THREE.Texture,area:Area)=>({map:{value:map},area,opacity:{value:1}})
  await terrain(scene,outer.terrain,[{map:northMap,area:northTile},{map:eastMap,area:eastTile},{map:linkMap,area:linkTile,over:[cover(northMap,northTile),
    cover(eastMap,eastTile),cover(cityMap,oldTownTile),cover(corsoMap,corsoTile),westSheet]}],valleyMap,surfaces.soil,(x,z)=>bank(x,z) || besideWall(x,z) || besideDuomo(x,z),mobile,wet,streets)
  await stage(80,'Preparazione di strade e alberi…')
  addPaving(scene,ground)
  const solids=extra.buildings.map(b=>({
    ring:b.ring,holes:b.holes,top:buildingTop(b,ground)
  }))
  const structures=[...solids,...landmarks,...extra.obstacles,...outer.structures,...between.structures,...upper.structures,...slope.structures]
  const barriers=[...bridges,...walls,...outer.bridges,...between.bridges,...upper.bridges,...slope.bridges]
  const floor=(x:number,z:number)=>Math.max(outer.floor(x,z),waterFloor(x,z))
  const flight=new Flight(floor,[...structures,...barriers],city)
  await step(82)
  treeData.push(...roadsideTrees(streets,treeData,flight.obstacle))
  const trees=vegetation(scene,treeData,ground,mobile,branches,flight.obstacle)
  await step(84)
  const furniture=[...streetDetails(scene,network,ground,flight.obstacle,center,mobile,footpaths,streets),
    ...streetDetails(scene,link.network,ground,flight.obstacle,city,mobile,footpaths,streets),
    ...streetDetails(scene,district.network,ground,flight.obstacle,west,mobile,footpaths,streets),
    ...streetDetails(scene,uptown.network,ground,flight.obstacle,north,mobile,footpaths,streets),
    // The roads of the centre reach x = 860.
    ...streetDetails(scene,{...hillside.network,roads:[...network.roads,...hillside.network.roads]},ground,flight.obstacle,east,mobile,footpaths,streets),...addRiverside(scene,ground)]
  await step(86)
  flight.airspace.footway=walkingSurface({area:city,ground:outer.floor,floor,buildings:structures,barriers,
    bridges:[...network.bridges,...link.network.bridges,...district.network.bridges,...uptown.network.bridges,...hillside.network.bridges],furniture,trees,sidewalk:footpaths})
  await step(88)
  joinModels(scene)
  await step(88.5)
  await compact(scene)
  await step(89)
  const atlas=chart({roads,rivers,trees:treeData},
    [...buildings,...link.buildings,...district.buildings,...uptown.buildings,...hillside.buildings],
    [...link.context,...uptown.context,...hillside.context])
  await stage(90,'Preparazione della vista…')
  function go(start:number|Pose,route:Route='centro') {
    flight.reset(start,route)
    renderer.shadowMap.needsUpdate=true
    last=0
  }
  const instruments=hud(flight,camera,atlas,go,hour,setTime)
  const view=query.get('view')?.split(',').map(Number)
  const at=Number(query.get('t'))
  const place=query.get('luogo')
  const destination=place==='piazza-bilotti'?corsoVisits.find(v=>v.name==='Piazza Bilotti'):[...westVisits,...northVisits,...eastVisits].find(v=>v.id===place)
  const route=query.has('corso')?'corso':'centro'
  const onFoot=query.has('piedi')
  if (onFoot && (query.has('tour') || (!view && !destination && route==='centro'))) {
    const stop=walkStops.find(s=>s.id===query.get('piedi'))??walkStops[0]
    flight.land(walkAt(stop.at))
    if(query.has('tour') && flight.walker) flight.walker.guided=stop.at
  } else if (query.has('tour')) { go(0,route); flight.elapsed=0 }
  else if (view?.length===5 && view.every(Number.isFinite)) {
    const [x,y,z,heading,pitch]=view
    const [px,pz]=insideArea(city,x,z)
    go({x:px,y:clamp(y,180,550),z:pz,heading,pitch:clamp(pitch,-90,90)})
    if(onFoot && flight.land()) flight.pose.pitch=clamp(pitch,-88,75)
  } else if (destination) {
    go(destination.pose)
    if(onFoot) flight.land(destination.walk)
  } else if(onFoot && route==='corso') {
    go(0,'corso')
    flight.land(corsoVisits[0].walk)
  } else if (Number.isFinite(at)) go(clamp(at,0,duration),route)
  if (query.has('check')) Object.assign(window,{sim:{flight,renderer,scene,camera,visit:go,walkAt,setTime,resolution:()=>({scale,level:adapt?.level}),
    waitForWest:()=>loadWest(flight.pose.x,flight.pose.z)??Promise.resolve(false),westOpacity:()=>westSheet.opacity.value}})
  clearInput=instruments.input.clear
  const levels=detailLevels(scene)
  await step(94)
  await draw.compile(scene)
  await step(98)
  document.addEventListener('visibilitychange',()=>{
    instruments.input.clear()
    last=0
  })
  let lastWalker=flight.walker
  renderer.setAnimationLoop(now=>{
    const dt=last?(now-last)*.001:0
    last=now
    if (rotate.open || instruments.paused() || document.hidden) {last=0; return}
    if (adapt) {
      // A frame after a pause, a jump or the start has no interval to measure.
      if (dt===0) adapt.interrupt()
      const next=dt>0?adapt.frame(dt*1000):adapt.scale
      if (next!==scale) {
        scale=next
        resize()
      }
    }
    if (dt>0) flight.step(flight.elapsed===null?Math.min(dt,.1):dt,instruments.input.read())
    const nearPlane=flight.walker ? .12 : .4
    if(camera.near!==nearPlane) {
      camera.near=nearPlane
      camera.updateProjectionMatrix()
    }
    const {x,y,z,heading,pitch}=flight.pose
    loadWest(x,z)
    if (westFadeStart!==undefined) {
      westSheet.opacity.value=clamp((now-westFadeStart)/420,0,1)
      if (westSheet.opacity.value===1) westFadeStart=undefined
    }
    // Ease over individual risers without moving the collision point off the steps.
    const ease=flight.walker && flight.walker===lastWalker && dt>0
    camera.position.set(x,ease?y+(camera.position.y-y)*Math.exp(-dt*17):y,z)
    lastWalker=flight.walker
    camera.rotation.set(pitch*rad,-heading*rad,0,'YXZ')
    sky.position.copy(camera.position)
    light(x,z,renderer.shadowMap,now)
    clock.value+=Math.min(.1,dt)
    draw(scene,levels,lit)
    if (first) {
      first=false
      progress(100)
      el('loading').hidden=!renderer.getContext().isContextLost()
      el('hud').hidden=query.get('hud')==='0'
      document.body.dataset.ready='true'
      performance.mark('flight-ready')
      last=0
    }
    instruments.update(now,dt)
  })
}

function fail(message:string) {
  const status=el('loading')
  status.hidden=false
  el('loading-meter').hidden=true
  el('loading-phase').textContent=message
  if (!status.querySelector('button')) {
    const reload=document.createElement('button')
    reload.className='primary'
    reload.textContent='Riprova'
    reload.onclick=()=>location.reload()
    status.appendChild(reload)
    const site=document.createElement('a')
    site.href='./index.html?sito'
    site.textContent='Torna al sito'
    status.appendChild(site)
  }
}
start().catch(e=>{
  console.error(e)
  fail('Impossibile avviare il volo. Controlla che WebGL 2 sia disponibile e i file del gioco siano raggiungibili.')
})
