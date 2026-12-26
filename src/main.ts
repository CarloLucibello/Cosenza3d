import './style.css'
import * as THREE from 'three'
import { center, contains, west, type Area } from './areas.ts'
import { riverbanks } from './banks.ts'
import { addBuildings, buildingTop, type Building } from './buildings.ts'
import { crossings } from './bridges.ts'
import { addContext } from './context.ts'
import { daylight, photograph } from './daylight.ts'
import { duration, Flight, spatialIndex, type Pose } from './flight.ts'
import { clamp, landscape, type Network, type Point, rad } from './geo.ts'
import { el, hud } from './hud.ts'
import { addLandmarks } from './landmarks.ts'
import { terrain, vegetation, waterways } from './landscape.ts'
import { chart, westVisits } from './map.ts'
import { loadSurfaces } from './materials.ts'
import { addPlaces } from './places.ts'
import { streetDetails } from './streets.ts'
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
  renderer.shadowMap.needsUpdate=true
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
  const [near,far,buildings,context,network,cityMap,valleyMap,panorama,branches,soil]=await Promise.all([
    dem('terrain.bin'),dem('valley.bin'),loadJSON<Building[]>('buildings.json'),
    loadJSON<[Point[],number][]>('context.json'),loadJSON<Network>('network.json'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/city.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/valley.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/sky.webp'),
    textures.loadAsync(import.meta.env.BASE_URL+'data/branches.webp'),
    loadSurfaces(textures,mobile),
  ])
  const {ground,valley,water,floor}=landscape(near,far,network.rivers)
  const sky=daylight(scene,mobile,panorama)
  terrain(scene,ground,cityMap,valleyMap,soil)
  const clock=waterways(scene,water)
  const draw=photograph(renderer,camera,mobile,clock)
  const walls=riverbanks(scene,water,ground)
  const bridges=crossings(scene,network.bridges,ground)
  const landmarks=addLandmarks(scene,ground)
  const extra=addPlaces(scene,buildings,ground)
  addBuildings(scene,extra.buildings,ground,mobile)
  addContext(scene,context,ground)
  vegetation(scene,network.trees,ground,mobile,branches,spatialIndex(bridges))
  const solids=extra.buildings.map(b=>({
    ring:b.ring,holes:b.holes,top:buildingTop(b,ground)
  }))
  const flight=new Flight(floor,[...solids,...landmarks,...extra.obstacles,...bridges,...walls])
  streetDetails(scene,network,ground,flight.obstacle)
  const historic={scene,sky,area:center,floor,obstacle:flight.obstacle,drawMap:chart(network,buildings,context)}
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
  function go(start:number|Pose) {
    const destination=world(areaFor(start))
    if (active!==destination) {
      active=destination
      flight.airspace=active
      renderer.shadowMap.needsUpdate=true
      last=0
    }
    flight.reset(start)
  }
  async function visit(start:number|Pose) {
    if (areaFor(start)===west) await prepareWest()
    go(start)
  }
  const instruments=hud(flight,camera,area=>world(area).drawMap,prepareWest,go)
  const view=query.get('view')?.split(',').map(Number)
  const at=Number(query.get('t'))
  const visitWest=westVisits.find(v=>v.id===query.get('luogo'))
  if (query.has('tour')) flight.elapsed=0
  else if (view?.length===5 && view.every(Number.isFinite)) {
    const [x,y,z,heading,pitch]=view
    const area=contains(west,x,z)?west:center
    await visit({x:clamp(x,area.x-area.width/2,area.x+area.width/2),y:clamp(y,180,550),
      z:clamp(z,area.z-area.depth/2,area.z+area.depth/2),heading,pitch:clamp(pitch,-90,90)})
  } else if (visitWest) await visit(visitWest.pose)
  else if (Number.isFinite(at)) go(clamp(at,0,duration))
  if (query.has('check')) Object.assign(window,{sim:{flight,renderer,get scene(){return active.scene},visit}})
  clearInput=instruments.input.clear
  const canvas=renderer.domElement
  canvas.addEventListener('webglcontextlost',()=>fail('Grafica sospesa. Ricarica la scena per riprendere il volo.'))
  canvas.addEventListener('webglcontextrestored',()=>location.reload())
  document.addEventListener('visibilitychange',()=>{
    instruments.input.clear()
    last=0
  })
  renderer.setAnimationLoop(now=>{
    const dt=last?(now-last)*.001:0
    last=now
    if (rotate.open || instruments.paused() || document.hidden) {last=0; return}
    if (dt>0) flight.step(flight.elapsed===null?Math.min(dt,.1):dt,instruments.input.read())
    const {x,y,z,heading,pitch}=flight.pose
    camera.position.set(x,y,z)
    camera.rotation.set(pitch*rad,-heading*rad,0,'YXZ')
    active.sky.position.copy(camera.position)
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
