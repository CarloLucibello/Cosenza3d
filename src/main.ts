import './style.css'
import * as THREE from 'three'
import { center, contains, corsoTile, oldTownTile, west, type Area } from './areas.ts'
import { riverbanks } from './banks.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { crossings } from './bridges.ts'
import { addContext } from './context.ts'
import { daylight, photograph } from './daylight.ts'
import { duration, Flight, insideArea, spatialIndex, type Pose, type Route } from './flight.ts'
import { clamp, landscape, type Network, type Point, rad } from './geo.ts'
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
import type { District } from './west.ts'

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

  const textures=new THREE.TextureLoader()
  const [near,far,buildings,context,network,cityMap,corsoMap,valleyMap,panorama,branches,soil]=await Promise.all([
    dem('terrain.bin'),dem('valley.bin'),loadJSON<Building[]>('buildings.json'),
    loadJSON<[Point[],number][]>('context.json'),loadJSON<Network>('network.json'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/city.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/corso.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/valley.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/sky.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/branches.webp'),
    loadSurfaces(textures,mobile),
  ])
  const {ground,valley,water,floor}=landscape(near,far,network.rivers)
  const {sky,light}=daylight(scene,mobile,panorama)
  terrain(scene,ground,[{map:cityMap,area:oldTownTile},{map:corsoMap,area:corsoTile}],valleyMap,soil)
  const clock=waterways(scene,water)
  const draw=photograph(renderer,camera,mobile,clock)
  const walls=riverbanks(scene,water,ground)
  const bridges=crossings(scene,network.bridges,ground)
  const landmarks=addLandmarks(scene,ground)
  const extra=addPlaces(scene,buildings,ground,undefined,mobile)
  const shopEdges=addShops(scene,ground,extra.buildings)
  addBuildings(scene,extra.buildings,ground,mobile,center,shopEdges)
  addContext(scene,context,ground)
  const trees=vegetation(scene,network.trees,ground,mobile,branches,spatialIndex(bridges))
  addPaving(scene,ground)
  const solids=extra.buildings.map(b=>({
    ring:b.ring,holes:b.holes,top:buildingTop(b,ground)
  }))
  const structures=[...solids,...landmarks,...extra.obstacles]
  const flight=new Flight(floor,[...structures,...bridges,...walls])
  const furniture=streetDetails(scene,network,ground,flight.obstacle)
  furniture.push(...addRiverside(scene,ground))
  const footway=walkingSurface({area:center,ground,floor,buildings:structures,barriers:[...bridges,...walls],
    bridges:network.bridges,furniture,trees})
  const historic={scene,sky,light,area:center,floor,footway,obstacle:flight.obstacle,drawMap:chart(network,buildings,context)}
  flight.airspace=historic
  let active=historic, outer:typeof historic | undefined, loading:Promise<void> | undefined
  async function loadWest() {
    const [{buildWest},district,heights,map]=await Promise.all([
      import('./west.ts'),loadJSON<District>('ovest.json'),dem('ovest.bin'),
      textures.loadAsync(import.meta.env.BASE_URL+'data/ovest.webp')
    ])
    outer=buildWest(district,heights,valley,mobile,map,valleyMap,panorama,branches,soil)
  }
  function prepareWest() {
    return loading??=loadWest().catch(error=>{loading=undefined;throw error})
  }
  function world(area:Area) {
    if (area===center) return historic
    if (!outer) throw new Error('Dati della zona ovest non ancora caricati')
    return outer
  }
  const areaFor=(start:number|Pose)=>typeof start!=='number' && contains(west,start.x,start.z)?west:center
  function go(start:number|Pose,route:Route='centro') {
    const destination=world(areaFor(start))
    if (active!==destination) {
      active=destination
      flight.airspace=active
      renderer.shadowMap.needsUpdate=true
      last=0
    }
    flight.reset(start,route)
  }
  async function visit(start:number|Pose,route:Route='centro') {
    if (areaFor(start)===west) await prepareWest()
    go(start,route)
  }
  const instruments=hud(flight,camera,area=>world(area).drawMap,prepareWest,go)
  const view=query.get('view')?.split(',').map(Number)
  const at=Number(query.get('t'))
  const visitWest=westVisits.find(v=>v.id===query.get('luogo'))
  const route=query.has('corso')?'corso':'centro'
  const onFoot=query.has('piedi')
  if (onFoot && (query.has('tour') || (!view && !visitWest && route==='centro'))) {
    const stop=walkStops.find(s=>s.id===query.get('piedi'))??walkStops[0]
    flight.land(walkAt(stop.at))
    if(query.has('tour') && flight.walker) flight.walker.guided=stop.at
  } else if (query.has('tour')) { go(0,route); flight.elapsed=0 }
  else if (view?.length===5 && view.every(Number.isFinite)) {
    const [x,y,z,heading,pitch]=view
    const [px,pz]=insideArea(contains(west,x,z)?west:center,x,z)
    await visit({x:px,y:clamp(y,180,550),z:pz,heading,pitch:clamp(pitch,-90,90)})
    if(onFoot) flight.land()
  } else if (visitWest) {
    await visit(visitWest.pose)
    if(onFoot) flight.land(visitWest.walk)
  } else if(onFoot && route==='corso') {
    go(0,'corso')
    flight.land(corsoVisits[0].walk)
  } else if (Number.isFinite(at)) go(clamp(at,0,duration),route)
  if (query.has('check')) Object.assign(window,{sim:{flight,renderer,get scene(){return active.scene},visit,walkAt}})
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
    active.sky.position.copy(camera.position)
    active.light(x,z,renderer.shadowMap)
    for (const [mesh,{center,radius},range] of fine) {
      const near=center.distanceTo(camera.position)-radius<Math.abs(range)
      mesh.visible=range<0?!near:near || renderer.shadowMap.needsUpdate
    }
    clock.value+=Math.min(.1,dt)
    draw(active.scene)
    if (first) {
      first=false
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
