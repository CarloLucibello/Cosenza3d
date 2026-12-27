import './style.css'
import * as THREE from 'three'
import { connectedWater } from './acque.ts'
import { center, city, cityTile, corsoTile, oldTownTile, west, westTile } from './areas.ts'
import { riverbanks } from './banks.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { crossings } from './bridges.ts'
import { buildLink, type LinkDistrict } from './collegamento.ts'
import { daylight, photograph } from './daylight.ts'
import { duration, Flight, insideArea, type Pose, type Route } from './flight.ts'
import { clamp, landscape, type Network, rad, westGround } from './geo.ts'
import { el, hud } from './hud.ts'
import { addLandmarks } from './landmarks.ts'
import { terrain, vegetation, waterways } from './landscape.ts'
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
const assets=new THREE.LoadingManager()
const downloadShare=50
function progress(percent:number) {
  const value=Math.round(percent)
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

  const textures=new THREE.TextureLoader(assets)
  const [near,far,connection,westHeights,buildings,network,link,district,cityMap,corsoMap,linkMap,westMap,valleyMap,panorama,branches,soil]=await Promise.all([
    dem('terrain.bin'),dem('valley.bin'),dem('collegamento.bin'),dem('ovest.bin'),
    loadJSON<Building[]>('buildings.json'),loadJSON<Network>('network.json'),
    loadJSON<LinkDistrict>('collegamento.json'),loadJSON<District>('ovest.json'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/city.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/corso.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/collegamento.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/ovest.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/valley.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/sky.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/branches.webp'),
    loadSurfaces(textures,mobile),
  ])
  await stage(downloadShare,'Preparazione del terreno…')
  const historic=landscape(near,far,network.rivers,connection)
  const rivers=[...network.rivers,...district.network.rivers,...link.network.rivers]
  const treeData=[...network.trees,...link.network.trees,...district.network.trees]
  const {ground,water,floor:waterFloor,bank}=connectedWater(rivers,westGround(westHeights,historic.ground))
  const {sky,light}=daylight(scene,mobile,panorama)
  const clock=waterways(scene,water)
  const draw=photograph(renderer,camera,mobile,clock)
  const walls=riverbanks(scene,historic.water,ground)
  const bridges=crossings(scene,network.bridges,ground)
  await stage(60,'Costruzione del centro storico…')
  const landmarks=addLandmarks(scene,ground)
  const extra=addPlaces(scene,buildings,ground,undefined,mobile)
  const shopEdges=addShops(scene,ground,extra.buildings)
  addBuildings(scene,extra.buildings,ground,mobile,center,shopEdges)
  await stage(70,'Costruzione dei quartieri…')
  const outer=buildWest(scene,district,ground,mobile)
  const between=buildLink(scene,link,ground,mobile)
  terrain(scene,outer.terrain,[{map:linkMap,area:cityTile},
    {map:cityMap,area:oldTownTile},{map:corsoMap,area:corsoTile},{map:westMap,area:westTile}],valleyMap,soil,true,bank)
  await stage(80,'Preparazione di strade e alberi…')
  addPaving(scene,ground)
  const solids=extra.buildings.map(b=>({
    ring:b.ring,holes:b.holes,top:buildingTop(b,ground)
  }))
  const structures=[...solids,...landmarks,...extra.obstacles,...outer.structures,...between.structures]
  const barriers=[...bridges,...walls,...outer.bridges,...between.bridges]
  const floor=(x:number,z:number)=>Math.max(outer.floor(x,z),waterFloor(x,z))
  const flight=new Flight(floor,[...structures,...barriers],city)
  const trees=vegetation(scene,treeData,ground,mobile,branches,flight.obstacle)
  const furniture=[...streetDetails(scene,network,ground,flight.obstacle,center),
    ...streetDetails(scene,link.network,ground,flight.obstacle,city),
    ...streetDetails(scene,district.network,ground,flight.obstacle,west),...addRiverside(scene,ground)]
  flight.airspace.footway=walkingSurface({area:city,ground:outer.floor,floor,buildings:structures,barriers,
    bridges:[...network.bridges,...link.network.bridges,...district.network.bridges],furniture,trees})
  const atlas=chart({roads:[...network.roads,...link.network.roads,...district.network.roads],rivers,trees:treeData},
    [...buildings,...link.buildings,...district.buildings],link.context)
  await stage(90,'Preparazione della vista…')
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
  // Small parts that are invisible from afar, and with a negative range their stand-ins. The shadows still go into the static map.
  const fine:[THREE.Mesh,THREE.Sphere,number][]=[]
  scene.updateMatrixWorld()
  scene.traverse(o=>{
    if (!(o instanceof THREE.Mesh) || !(o.userData.range || o.userData.beyond)) return
    o.geometry.computeBoundingSphere()
    fine.push([o,o.geometry.boundingSphere!.clone().applyMatrix4(o.matrixWorld),o.userData.range ?? -o.userData.beyond])
  })
  const canvas=renderer.domElement
  canvas.addEventListener('webglcontextlost',()=>fail('Grafica sospesa. Ricarica la scena per riprendere il volo.'))
  canvas.addEventListener('webglcontextrestored',()=>location.reload())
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
    for (const [mesh,{center,radius},range] of fine) {
      const near=center.distanceTo(camera.position)-radius<Math.abs(range)
      mesh.visible=range<0?!near:near || renderer.shadowMap.needsUpdate
    }
    clock.value+=Math.min(.1,dt)
    draw(scene)
    if (first) {
      first=false
      progress(100)
      el('loading').hidden=true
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
  }
}
start().catch(e=>{
  console.error(e)
  fail('Impossibile avviare il volo. Controlla che WebGL 2 sia disponibile e i file del gioco siano raggiungibili.')
})
