import './style.css'
import * as THREE from 'three'
import { connectedWater } from './acque.ts'
import { center, city, cityTile, corsoTile, oldTownTile, west, westTile } from './areas.ts'
import { riverbanks } from './banks.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { crossings } from './bridges.ts'
import { buildLink, type LinkDistrict } from './collegamento.ts'
import { daylight, photograph } from './daylight.ts'
import { detailLevels } from './detail.ts'
import { duration, Flight, insideArea, type Pose, type Route } from './flight.ts'
import { clamp, landscape, type Network, rad, westGround } from './geo.ts'
import { el, hud } from './hud.ts'
import { addLandmarks } from './landmarks.ts'
import { terrain, vegetation, waterways } from './landscape.ts'
import { loadTexture, nextTask, upload } from './loading.ts'
import { chart, corsoVisits, westVisits } from './map.ts'
import { loadSurfaces } from './materials.ts'
import { addPlaces } from './places.ts'
import { streetDetails } from './streets.ts'
import { addPaving } from './walk/paving.ts'
import { addRiverside } from './walk/riverside.ts'
import { walkAt, walkStops } from './walk/route.ts'
import { addShops } from './walk/shops.ts'
import { walkingSurface } from './walk/surface.ts'
import { buildWest, type District } from './west.ts'

const query=new URLSearchParams(location.search)
async function data(file:string) {
  const response=await fetch(import.meta.env.BASE_URL+'data/'+file)
  if (!response.ok) throw new Error('Dati mancanti · '+file)
  return response
}
async function loadJSON<T>(file:string): Promise<T> {
  return (await data(file)).json()
}
async function dem(file:string) {
  return new Int16Array(await (await data(file)).arrayBuffer())
}

function picture(name:string) {
  return loadTexture(import.meta.env.BASE_URL+'data/'+name+'.webp')
}
// The fraction of the startup done, for a progress bar, then a chance for the page to paint it.
function progress(done:number) {
  el('loading').style.setProperty('--progress',String(done))
  return nextTask()
}

async function start() {
  const touch=matchMedia('(any-pointer:coarse)').matches || navigator.maxTouchPoints>0 || /Mobi|Android/i.test(navigator.userAgent)
  const mobile=touch || innerWidth<700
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
  const camera=new THREE.PerspectiveCamera(59,1,.4,11000)
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.35:1.75,Math.sqrt((mobile?1300000:3700000)/(innerWidth*innerHeight))))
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

  // Half the side, written by scripts/ortofoto-telefono.py.
  const photos=mobile?'telefono/':''
  const [near,far,connection,westHeights,buildings,network,link,district,cityMap,corsoMap,linkMap,westMap,valleyMap,panorama,branches,surfaces]=await Promise.all([
    dem('terrain.bin'),dem('valley.bin'),dem('collegamento.bin'),dem('ovest.bin'),
    loadJSON<Building[]>('buildings.json'),loadJSON<Network>('network.json'),
    loadJSON<LinkDistrict>('collegamento.json'),loadJSON<District>('ovest.json'),
    picture(photos+'city'),picture(photos+'corso'),picture(photos+'collegamento'),picture(photos+'ovest'),
    picture(photos+'valley'),picture('sky'),picture('branches'),loadSurfaces(mobile),
  ])
  // What terrain(), daylight() and vegetation() set too late: textures are not uploaded again when these change.
  for (const map of [cityMap,corsoMap,linkMap,westMap,valleyMap]) {
    map.colorSpace=THREE.SRGBColorSpace
    map.anisotropy=4
  }
  panorama.colorSpace=THREE.SRGBColorSpace
  panorama.wrapS=THREE.RepeatWrapping
  branches.wrapS=branches.wrapT=THREE.RepeatWrapping
  await progress(.15)
  await upload(renderer,[cityMap,corsoMap,linkMap,westMap,valleyMap,panorama,branches,...surfaces.all])
  await progress(.3)
  const historic=landscape(near,far,network.rivers,connection)
  await progress(.34)
  const rivers=[...network.rivers,...district.network.rivers,...link.network.rivers]
  const treeData=[...network.trees,...link.network.trees,...district.network.trees]
  const {ground,water,floor:waterFloor,bank}=connectedWater(rivers,westGround(westHeights,historic.ground))
  const {sky,light}=daylight(scene,mobile,panorama)
  const clock=waterways(scene,water)
  const draw=photograph(renderer,camera,mobile,clock)
  await progress(.4)
  const walls=riverbanks(scene,historic.water,ground)
  const bridges=crossings(scene,network.bridges,ground)
  const landmarks=addLandmarks(scene,ground)
  await progress(.45)
  const extra=addPlaces(scene,buildings,ground,undefined,mobile)
  await progress(.55)
  const shopEdges=addShops(scene,ground,extra.buildings)
  addBuildings(scene,extra.buildings,ground,mobile,center,shopEdges)
  await progress(.62)
  const outer=buildWest(scene,district,ground,mobile)
  await progress(.68)
  const between=buildLink(scene,link,ground,mobile)
  await progress(.73)
  terrain(scene,outer.terrain,[{map:linkMap,area:cityTile},
    {map:cityMap,area:oldTownTile},{map:corsoMap,area:corsoTile},{map:westMap,area:westTile}],valleyMap,surfaces.soil,true,bank,mobile)
  await progress(.8)
  addPaving(scene,ground)
  const solids=extra.buildings.map(b=>({
    ring:b.ring,holes:b.holes,top:buildingTop(b,ground)
  }))
  const structures=[...solids,...landmarks,...extra.obstacles,...outer.structures,...between.structures]
  const barriers=[...bridges,...walls,...outer.bridges,...between.bridges]
  const floor=(x:number,z:number)=>Math.max(outer.floor(x,z),waterFloor(x,z))
  const flight=new Flight(floor,[...structures,...barriers],city)
  await progress(.83)
  const trees=vegetation(scene,treeData,ground,mobile,branches,flight.obstacle)
  await progress(.87)
  const furniture=[...streetDetails(scene,network,ground,flight.obstacle,center,mobile),
    ...streetDetails(scene,link.network,ground,flight.obstacle,city,mobile),
    ...streetDetails(scene,district.network,ground,flight.obstacle,west,mobile),...addRiverside(scene,ground)]
  await progress(.9)
  flight.airspace.footway=walkingSurface({area:city,ground:outer.floor,floor,buildings:structures,barriers,
    bridges:[...network.bridges,...link.network.bridges,...district.network.bridges],furniture,trees})
  await progress(.93)
  const atlas=chart({roads:[...network.roads,...link.network.roads,...district.network.roads],rivers,trees:treeData},
    [...buildings,...link.buildings,...district.buildings],link.context)
  function go(start:number|Pose,route:Route='centro') {
    flight.reset(start,route)
    renderer.shadowMap.needsUpdate=true
    last=0
  }
  const instruments=hud(flight,camera,atlas,go)
  const view=query.get('view')?.split(',').map(Number)
  const at=Number(query.get('t'))
  const place=query.get('luogo')
  const destination=place==='piazza-bilotti'?corsoVisits.find(v=>v.name==='Piazza Bilotti'):westVisits.find(v=>v.id===place)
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
    if(onFoot) flight.land()
  } else if (destination) {
    go(destination.pose)
    if(onFoot) flight.land(destination.walk)
  } else if(onFoot && route==='corso') {
    go(0,'corso')
    flight.land(corsoVisits[0].walk)
  } else if (Number.isFinite(at)) go(clamp(at,0,duration),route)
  if (query.has('check')) Object.assign(window,{sim:{flight,renderer,scene,visit:go,walkAt}})
  clearInput=instruments.input.clear
  const levels=detailLevels(scene)
  await progress(.95)
  await draw.compile(scene)
  await progress(1)
  document.addEventListener('visibilitychange',()=>{
    instruments.input.clear()
    last=0
  })
  let lastWalker=flight.walker
  renderer.setAnimationLoop(now=>{
    const dt=last?(now-last)*.001:0
    last=now
    if (rotate.open || instruments.paused() || document.hidden) {last=0; return}
    if (dt>0) flight.step(flight.elapsed===null?Math.min(dt,.1):dt,instruments.input.read())
    const nearPlane=flight.walker ? .12 : .4
    if(camera.near!==nearPlane) {
      camera.near=nearPlane
      camera.updateProjectionMatrix()
    }
    const {x,y,z,heading,pitch}=flight.pose
    // Ease over individual risers without moving the collision point off the steps.
    const ease=flight.walker && flight.walker===lastWalker && dt>0
    camera.position.set(x,ease?y+(camera.position.y-y)*Math.exp(-dt*17):y,z)
    lastWalker=flight.walker
    camera.rotation.set(pitch*rad,-heading*rad,0,'YXZ')
    sky.position.copy(camera.position)
    light(x,z,renderer.shadowMap)
    clock.value+=Math.min(.1,dt)
    draw(scene,levels)
    if (first) {
      first=false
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
  status.querySelector('span')!.textContent=message
  if (!status.querySelector('button')) {
    const reload=document.createElement('button')
    reload.className='primary'
    reload.textContent='Riprova'
    reload.onclick=()=>location.reload()
    status.appendChild(reload)
  }
}
start().catch(e=>{
  console.error(e)
  fail('Impossibile avviare il volo. Controlla che WebGL 2 sia disponibile e i file del gioco siano raggiungibili.')
})
