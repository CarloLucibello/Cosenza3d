import './style.css'
import * as THREE from 'three'
import { computer, telefono } from 'virtual:citta'
import { city, extensions, inset, westTile } from './areas.ts'
import { Blocks } from './blocchi/flusso.ts'
import { gridOf } from './classi.ts'
import type { BlockHeader, Index } from './blocchi/formato.ts'
import { reader, readLights, readMaterials, readTextures, samples } from './blocchi/leggi.ts'
import { openSolids } from './blocchi/collisioni.ts'
import { fadeSky, hideSky, showSky, skyTexels } from './cielo.ts'
import { patchChunks } from './compact.ts'
import { coverReader } from './coperto.ts'
import { daylight } from './daylight.ts'
import { leaving, newVersion, updateTo } from './aggiornamento.ts'
import { duration, Flight, insideArea, type Pose, type Route } from './flight.ts'
import { forgetAppStart, gameQuery as query } from './partita.ts'
import { haze } from './foschia.ts'
import { clamp, rad } from './geo.ts'
import { el, hud } from './hud.ts'
import { leafLevels, leafTexture } from './foglie.ts'
import { lightStreets, streetLamps } from './luci.ts'
import type { Span } from './lampada.ts'
import { loadTexture, nextTask, photos, upload } from './loading.ts'
import { chart, corsoVisits, eastVisits, northVisits, rendeVisits, westVisits } from './map.ts'
import { map3d } from './mappa3d.ts'
import { work } from './officina.ts'
import { horizon, horizonLayer, mountains, openRing } from './orizzonte.ts'
import { uniform } from './ricette.ts'
import { photograph } from './ripresa.ts'
import { resolution } from './risoluzione.ts'
import { layStreets } from './roadShader.ts'
import { captureFrame } from './segnalazione.ts'
import { layLanes, type LaneHeader } from './stradeLontane.ts'
import { readTime } from './sun.ts'
import { setPhone } from './telefono.ts'
import { rotationHelp } from './rotazione.ts'
import { publicSite } from './site/indirizzo.ts'
import { inApp } from './app.ts'
import { classBytes, classReader, grass, packedClasses, roadReader } from './erba.ts'
import { vegetation } from './vegetation.ts'
import { walkAt, walkStops } from './walk/route.ts'
// The changes to the shaders that the materials of the city ask for by name.
import './dintorniShader.ts'
import './duomo/selciato.ts'
import './suolo.ts'
import './superfici.ts'
import './verde-basso.ts'

const appIos=import.meta.env.MODE==='ios'
const mapMode=query.has('mappa3d')
// Reloaded after starting from the site, the game still shares its history with that page: see site/schermo-intero.ts.
const address=location.pathname
window.addEventListener('popstate',()=>{ if (location.pathname!==address) location.reload() })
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

async function data<T>(url:string,read:(response:Response)=>Promise<T>) {
  assets.itemStart(url)
  try {
    const response=await fetch(url)
    if (!response.ok) throw new Error('Dati mancanti · '+url)
    return await read(response)
  } finally {
    assets.itemEnd(url)
  }
}

/** The drone from outside, for who opens the game for the first time and starts from the usual place. */
async function introduce(scene:THREE.Scene) {
  const chosen=['check','view','t','piedi','luogo','tour','corso','hud'].some(name=>query.has(name)), key='cosenza3d-introduzione'
  if (!query.has('introduzione')) {
    if (chosen) return
    try {
      if (localStorage.getItem(key)) return
      localStorage.setItem(key,'1')
    } catch {}
  }
  const {introduction}=await import('./introduzione.ts')
  return introduction(scene,matchMedia('(prefers-reduced-motion: reduce)').matches)
}

async function start() {
  // During the loading the page can still be replaced. Later it is the player who chooses.
  async function lookForUpdate() {
    if (inApp) return
    const version=await newVersion()
    if (!version) return
    if (document.body.dataset.ready) pilot?.offerUpdate(version)
    else updateTo(version)
  }
  void lookForUpdate()
  const touch=inApp || matchMedia('(any-pointer:coarse)').matches || navigator.maxTouchPoints>0 || /Mobi|Android/i.test(navigator.userAgent)
  const mobile=touch || innerWidth<700
  el('loading-hint').hidden=query.has('piedi')
  if (mapMode) {
    document.title='Mappa 3D · Cosenza3d'
    el('view').setAttribute('aria-label','Vista di Cosenza sulla mappa 3D')
    const hint=touch?'Trascina la mappa o tocca un luogo':'Trascina la mappa o clicca su un luogo'
    el('map-hint').textContent=hint
    el('loading-hint').textContent=hint+' per vederlo da vicino.'
    el('loading').querySelector('use')!.setAttribute('href','#i-map')
  }
  if (inApp) el<HTMLAnchorElement>('map-credits').href=publicSite+'crediti.html'
  setPhone(mobile)
  const rotate=el<HTMLDialogElement>('rotate')
  const loading=el('loading'), status=el('loading-status')
  if (inApp) for (const id of ['turn-home','loading-home','map-home']) {
    const link=el<HTMLAnchorElement>(id)
    link.href=publicSite
    link.target='_blank'
    link.rel='noopener'
    link.textContent='Apri il sito'
  }
  el('turn-lock').innerHTML=rotationHelp({userAgent:navigator.userAgent,width:screen.width,height:screen.height})
  const vertical=matchMedia('(orientation:portrait)')
  let last=0, first=true
  let clearInput=()=>{}
  function orientation() {
    const blocked=!mapMode && touch && vertical.matches
    if (blocked && !rotate.open) {
      clearInput()
      status.hidden=loading.hidden
      el('turn-home').before(status)
      rotate.showModal()
    } else if (!blocked && rotate.open) {
      el('loading-home').before(status)
      rotate.close()
      el<HTMLDetailsElement>('turn-help').open=false
    }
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
  // The precision of the depth depends on the near plane alone: the far one lies beyond the last mountains.
  const camera=new THREE.PerspectiveCamera(59,1,.4,horizon.reach+12000)
  camera.layers.enable(horizonLayer)
  // Phones lower the resolution when they cannot keep up, but not under ?check, which must be repeatable: ?dinamica asks for it,
  // ?scala=0.7 fixes a scale.
  const forced=query.has('scala')?clamp(Number(query.get('scala')) || 1,.3,1):undefined
  const adapt=forced===undefined && mobile && (!query.has('check') || query.has('dinamica')) ? resolution() : null
  let scale=forced??1
  // The one place that says how many pixels the canvas has.
  const pixelRatio=()=>scale*Math.min(devicePixelRatio,mobile?1.5:1.75,Math.sqrt((mobile?1300000:3700000)/(innerWidth*innerHeight)))
  function resize() {
    renderer.setPixelRatio(pixelRatio())
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    if (!mapMode) camera.fov=clamp(59/Math.min(1,camera.aspect)**.35,59,80)
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize',resize)
  resize()
  const canvas=renderer.domElement
  canvas.addEventListener('webglcontextlost',()=>fail('Grafica sospesa. Ricarica la scena per riprendere.'))
  canvas.addEventListener('webglcontextrestored',()=>location.reload())

  patchChunks()
  const seconds=uniform<number>('secondi')
  seconds.value=0
  const draw=photograph(renderer,camera,mobile,seconds)
  const root=new URL(import.meta.env.BASE_URL,location.href)
  const appCity=inApp?await import('./blocchi/citta-app.ts').then(({openPhoneCity})=>openPhoneCity(root)):undefined
  const locate=appCity?.url ?? ((file:string)=>new URL(file,root).href)
  const pictureUrl=(name:string)=>locate('data/'+name+'.webp')
  const folder='citta/', blockUrl=(file:string)=>locate(folder+file), worker=reader(blockUrl)
  // Phones read KTX2 files written by scripts/ortofoto-telefono.py.
  const sheets=photos(renderer,assets,mobile,locate), names=['city','corso','collegamento','nord','est','rende','valley'] as const
  const pictures=Promise.all([...names.map(name=>sheets.load(name)),sheets.load('sky',false)])
  pictures.catch(()=>{})
  // The mountains do not hold up the start: until they arrive the haze closes the view, as it does behind them.
  const far=Promise.all([worker.plain('../data/orizzonte.bin'),sheets.load('orizzonte'),sheets.load('orizzonte-rilievo')])
  far.catch(()=>{})
  // A file read by the worker counts in the progress bar like the others.
  const counted=async <T>(file:string,read:(file:string)=>Promise<T>)=>{
    assets.itemStart(file)
    try { return await read(file) } finally { assets.itemEnd(file) }
  }
  const index=await data(locate(appCity?.index ?? folder+(mobile?telefono:computer)),response=>response.json() as Promise<Index>), {files}=index
  const details=!mobile && index.pages?.length ? import('./blocchi/pagine.ts').catch(error=>{
    console.warn('Uso le anteprime per i dettagli locali',error)
  }) : undefined
  const everywhere=counted(index.blocks[0].file,file=>worker.read<BlockHeader>(file))
  everywhere.catch(()=>{})
  // The map can wait: it does not hold up the start.
  let play=()=>{}
  const tile=new Promise<void>(resolve=>{ play=resolve }).then(()=>fetch(blockUrl(files.mappa))).then(response=>response.blob()).then(blob=>createImageBitmap(blob))
  const [branches,textures,solids,plants,streets]=await Promise.all([
    counted('branches.webp',()=>work('foglie',leafLevels,pictureUrl('branches'),mobile)).then(leafTexture),
    readTextures(index.textures,name=>loadTexture(pictureUrl(name),assets),name=>loadTexture(blockUrl(name),assets)),
    counted(files.collisioni,worker.plain),counted(files.piante,worker.read),counted(files.strade,file=>worker.read<LaneHeader>(file)),
  ])
  await stage(downloadShare,'Preparazione del terreno…')
  // What vegetation() and daylight() set too late: textures are not uploaded again when these change.
  const loaded=await pictures, panorama=loaded.pop()!
  void far.catch(()=>{}).then(sheets.dispose)
  const maps=new Map<string,THREE.Texture>(names.map((name,i)=>[name,loaded[i]]))
  for (const [name,map] of maps) {
    map.colorSpace=THREE.SRGBColorSpace
    // The valley is only seen at a grazing angle.
    map.anisotropy=name==='valley' && !mobile?16:4
    uniform(name).value=map
  }
  panorama.colorSpace=THREE.SRGBColorSpace
  panorama.wrapS=THREE.RepeatWrapping
  await upload(renderer,[branches,...textures.filter(t=>t!==null),...maps.values(),panorama])
  const westMap=uniform<THREE.Texture>('ovest'), westOpacity=uniform<number>('ovest-opacita')
  westMap.value=maps.get('valley')!
  westOpacity.value=0
  let westFadeStart:number|undefined
  let westLoad:Promise<boolean>|undefined
  function loadWest(x:number,z:number):Promise<boolean>|undefined {
    const dx=Math.max(0,Math.abs(x-westTile.x)-westTile.width/2)
    const dz=Math.max(0,Math.abs(z-westTile.z)-westTile.depth/2)
    if (westLoad || Math.hypot(dx,dz)<=950) return westLoad ??= loadDistrict('ovest').then(async texture=>{
      texture.colorSpace=THREE.SRGBColorSpace
      texture.anisotropy=4
      await upload(renderer,[texture])
      westMap.value=texture
      westFadeStart=performance.now()
      return true
    }).catch(error=>{
      console.error('Impossibile caricare l’ortofoto ovest',error)
      return false
    })
    return undefined
  }
  const valley=maps.get('valley')!
  const districtPhotos=extensions.map(({id,tile})=>{
    const map=uniform<THREE.Texture>(id), opacity=uniform<number>(id+'-opacita')
    const ground=uniform<THREE.DataTexture|null>('suolo-'+id)
    map.value=valley
    opacity.value=0
    return {id,tile,map,ground,classes:undefined as Uint8Array|undefined,opacity,close:false,loading:undefined as Promise<void>|undefined,shown:0,retry:0}
  })
  const photoApproach=mobile?480:850, photoDeparture=mobile?760:1700
  let districtLoader:ReturnType<typeof photos>|undefined, loadingSheets=0
  async function loadDistrict(id:string) {
    const loader=districtLoader??=photos(renderer,new THREE.LoadingManager(),mobile,locate)
    loadingSheets++
    try { return await loader.load(id) }
    finally {
      loadingSheets--
      if (!loadingSheets) { loader.dispose(); districtLoader=undefined }
    }
  }
  function updateDistrictPhotos(x:number,z:number,now:number) {
    const loading:Promise<void>[]=[]
    for (const photo of districtPhotos) {
      const {id,tile,map,ground,opacity}=photo, distance=-inset(tile,x,z)
      photo.close=distance<photoDeparture
      if (map.value!==valley) {
        const nearness=clamp((photoDeparture-distance)/(photoDeparture-photoApproach),0,1)
        opacity.value=nearness*clamp((now-photo.shown)/420,0,1)
        if (!photo.close) {
          map.value.dispose()
          map.value=valley
          ground.value?.dispose()
          ground.value=null
          photo.classes=undefined
          opacity.value=0
        }
      } else if (distance<photoApproach && now>=photo.retry) {
        photo.loading??=(async()=>{
          const grid=gridOf(tile)
          const [texture,bytes]=await Promise.all([loadDistrict(id),work('griglia',classBytes,pictureUrl('suolo-'+id),grid)])
          const classes=new THREE.DataTexture(bytes,grid.columns,grid.rows,THREE.RedFormat)
          classes.needsUpdate=true
          texture.colorSpace=THREE.SRGBColorSpace
          texture.anisotropy=4
          await upload(renderer,[texture,classes])
          if (!photo.close) { texture.dispose(); classes.dispose(); return }
          map.value=texture
          ground.value=classes
          photo.classes=bytes
          photo.shown=performance.now()
        })().catch(error=>{
          photo.retry=performance.now()+8000
          console.warn('Ortofoto della zona non disponibile · '+id,error)
        }).finally(()=>{ photo.loading=undefined })
        loading.push(photo.loading)
      }
    }
    return loading
  }
  const roadTables={offsets:Float32Array.from(streets.streams['long:4']),segments:streets.streams['float:32'] as Float32Array<ArrayBuffer>}
  layStreets(roadTables)
  layLanes(streets.header.lanes,streets.streams['long:8'])
  hideSky()
  lightStreets()
  const materials=readMaterials(index,textures,name=>maps.get(name)!,index.textures)
  const {hour,day}=readTime(query)
  const {sky,light,setTime,shade}=daylight(scene,mobile,panorama,mapMode && !query.has('ora') && !query.has('check')?15:hour,day)
  scene.add(...readLights(index))
  const lamps=streetLamps(scene,renderer,mobile,async ()=>{
    const {header:{span},streams}=await worker.read<{span?:Span}>(files.luci)
    return {words:streams['long:16'],span}
  })
  if (query.has('check')) await lamps.ready()
  let range:ReturnType<typeof mountains>|undefined
  const surrounded=far.then(async ([file,land,relief])=>{
    land.colorSpace=THREE.SRGBColorSpace
    land.wrapS=relief.wrapS=THREE.RepeatWrapping
    land.anisotropy=relief.anisotropy=mobile?4:16
    const all=mountains(openRing(file),land,relief,extensions.map(e=>e.tile))
    await upload(renderer,[land,relief])
    await draw.compile(all.samples,scene)
    scene.add(all.group)
    range=all
  }).catch(error=>console.warn('Orizzonte non disponibile',error))
  uniform('verde-rami').value=branches
  vegetation(scene,plants.streams['float:40'] as Float32Array,mobile,branches)
  await stage(60,'Preparazione degli edifici…')
  const airspace=openSolids(solids), flight=new Flight(airspace.floor,[],city)
  airspace.prepare()
  // The grass arrives with the classes of the ground, without holding up the start.
  const onRoad=roadReader(roadTables)
  // Where a pavement is raised over the ground, and not where the class of the ground says so, nothing grows on it.
  const paved=(x:number,z:number)=>onRoad(x,z,7) && airspace.footway(x,z)>airspace.floor(x,z)+.06
  let floored=(_x:number,_z:number)=>false
  const lawns=Promise.all([work('classi',packedClasses,pictureUrl('suolo')),worker.plain(files.coperto)]).then(([classes,covered])=>{ floored=coverReader(covered); return classReader(classes,districtPhotos) })
  const grown=grass(scene,airspace.floor,(x,z)=>onRoad(x,z,.9) || floored(x,z) || airspace.obstacle(x,z)>-Infinity || paved(x,z),mobile,lawns,work('foglie',leafLevels,pictureUrl('erba'),false).then(leafTexture))
  Object.assign(flight.airspace,airspace)
  const blocks=new Blocks(scene,index,materials,worker.read,mobile?{ask:150,drop:350}:{ask:300,drop:600})
  details?.then(module=>{
    if (module) blocks.pages=new module.Pages(index,materials,module.pageSource(renderer,locate(folder)),texture=>renderer.initTexture(texture))
  })
  await blocks.open(everywhere)
  // Not worth waiting for, except where captures must be repeatable.
  let shaded=false
  const shadeSky=()=>worker.plain(files.cielo).then(file=>work('cielo',skyTexels,file)).then(showSky).then(()=>{ shaded=true },error=>console.warn(error))
  if (query.has('check')) { await shadeSky(); fadeSky(0,true); await grown; await surrounded }
  const opening=mapMode?undefined:await introduce(scene)
  const compiled=draw.compile(samples(index,materials),scene)
  function go(start:number|Pose,route:Route='centro',extraHeight?:number) {
    flight.reset(start,route,extraHeight)
    renderer.shadowMap.needsUpdate=true
    last=0
  }
  function drawScene() {
    const {x,y,z}=flight.pose
    draw(scene,blocks,shade,y-flight.floor(x,z))
  }
  function captureView() {
    if (renderer.getContext().isContextLost()) return null
    try {
      // The browser clears the WebGL buffer after presenting a frame.
      drawScene()
      return captureFrame(canvas)
    } catch { return null }
  }
  const pilot=mapMode?null:hud(flight,camera,chart(tile),go,hour,setTime,captureView,day,locate)
  const map=mapMode?map3d(flight,camera,locate):null, instruments=(pilot??map)!
  // The map looks at ground that is far ahead of the camera.
  const seen=():{x:number,z:number}=>map?.seen()??flight.pose
  if (pilot) {
    const view=query.get('view')?.split(',').map(Number)
    const at=query.has('t')?Number(query.get('t')):NaN
    const place=query.get('luogo')
    const destination=place==='piazza-bilotti'?corsoVisits.find(v=>v.name==='Piazza Bilotti'):[...westVisits,...northVisits,...eastVisits,...rendeVisits].find(v=>v.id===place)
    const route=query.has('corso')?'corso':'centro'
    const onFoot=query.has('piedi')
    if (onFoot && !view && !destination && route==='centro') {
      const stop=walkStops.find(s=>s.id===query.get('piedi'))??walkStops[0]
      flight.land(walkAt(stop.at))
    } else if (view?.length===5 && view.every(Number.isFinite)) {
      const [x,y,z,heading,pitch]=view
      const [px,pz]=insideArea(city,x,z)
      // A saved flight can be half a metre lower than a fresh takeoff.
      go({x:px,y:clamp(y,180,flight.ceiling(px,pz)),z:pz,heading,pitch:clamp(pitch,-90,90)},route,0)
      if(onFoot && flight.land()) {
        flight.pose.pitch=clamp(pitch,-88,75)
        const metres=Number(query.get('metri'))
        if (flight.walker && Number.isFinite(metres) && metres>0) flight.walker.distance=metres
      }
    } else if (destination) {
      go(destination.pose)
      if(onFoot) flight.land(destination.walk)
    } else if(onFoot && route==='corso') {
      go(0,'corso')
      flight.land(corsoVisits[0].walk)
    } else if (Number.isFinite(at)) go(clamp(at,0,duration),route)
    // Repeatable camera movement for captures without the HUD.
    if (!onFoot && query.has('check') && query.get('hud')==='0' && query.has('tour')) {
      go(0,route)
      flight.elapsed=0
    }
  }
  // Resolves when what the pose shows has arrived and its shadows are drawn.
  async function visit(start:number|Pose,route?:Route) {
    go(start,route)
    await settle()
  }
  async function settle(metres?:number,progress?:(share:number)=>void) {
    const {x,y,z}=flight.pose
    light(x,z,renderer.shadowMap,performance.now(),blocks)
    blocks.update(new THREE.Vector3(x,y,z))
    await blocks.settled(metres,progress)
    if (query.has('check')) {
      const ground=seen()
      await Promise.all(updateDistrictPhotos(ground.x,ground.z,performance.now()))
      // The next frame after a test jump must show the finished sheets, even on a fast GPU.
      for (const photo of districtPhotos) if (photo.map.value!==valley) photo.shown=performance.now()-420
    }
    renderer.shadowMap.needsUpdate=true
  }
  if (query.has('check')) Object.assign(window,{sim:{flight,renderer,scene,camera,blocks,downloaded:()=>worker.total.bytes,visit,settle,walkAt,setTime,resolution:()=>({scale,level:adapt?.level}),
    waitForWest:()=>loadWest(flight.pose.x,flight.pose.z)??Promise.resolve(false),westOpacity:()=>westOpacity.value,appCity}})
  clearInput=instruments.input.clear
  if (import.meta.env.MODE==='android') Object.assign(window,{indietro:instruments.back})
  // The rest arrives while the game is on: until then the versions for the distance show.
  await settle(query.has('check')?undefined:120,share=>progress(62+30*share))
  await stage(94,'Preparazione della vista…')
  await compiled
  await step(98)
  const lookForCity=()=>{ if (document.body.dataset.ready && !document.hidden && navigator.onLine) void appCity?.refresh() }
  if (appCity) window.addEventListener('online',lookForCity)
  document.addEventListener('visibilitychange',()=>{
    clearInput()
    last=0
    if (!document.hidden) {
      if (appCity) lookForCity()
      else void lookForUpdate()
    }
  })
  let lastWalker=flight.walker, asked=-Infinity, warned=false, outside=!!opening
  pilot?.introduce(outside)
  renderer.setAnimationLoop(now=>{
    const dt=last?(now-last)*.001:0
    last=now
    if ((rotate.open && !first) || instruments.paused() || document.hidden) {last=0; return}
    if (adapt) {
      // A frame after a pause, a jump or the start has no interval to measure.
      if (dt===0) adapt.interrupt()
      const next=dt>0?adapt.frame(dt*1000):adapt.scale
      if (next!==scale) {
        scale=next
        resize()
      }
    }
    if (dt>0 && pilot) flight.step(flight.elapsed===null?Math.min(dt,.1):dt,pilot.input.read())
    const nearPlane=flight.walker || outside ? .12 : .4
    if(camera.near!==nearPlane) {
      camera.near=nearPlane
      camera.updateProjectionMatrix()
    }
    const {x,y,z,heading,pitch}=flight.pose
    const ground=seen()
    loadWest(ground.x,ground.z)
    updateDistrictPhotos(ground.x,ground.z,now)
    if (westFadeStart!==undefined) {
      westOpacity.value=clamp((now-westFadeStart)/420,0,1)
      if (westOpacity.value===1) westFadeStart=undefined
    }
    // Ease over individual risers without moving the collision point off the steps.
    const ease=flight.walker && flight.walker===lastWalker && dt>0
    camera.position.set(x,ease?y+(camera.position.y-y)*Math.exp(-dt*17):y,z)
    lastWalker=flight.walker
    camera.rotation.set(pitch*rad,-heading*rad,0,'YXZ')
    if (outside && opening) {
      if (flight.walker) opening.end()
      outside=!flight.walker && opening.step(dt,camera,flight.pose)
      if (!outside) pilot?.introduce(false)
    }
    sky.position.copy(camera.position)
    haze.hazeEye.value=camera.position.y
    range?.update(camera,now,innerHeight*renderer.getPixelRatio(),query.has('check'))
    light(x,z,renderer.shadowMap,now,blocks)
    lamps.update(camera.position,camera)
    if (now-asked>120) {
      blocks.update(camera.position)
      asked=now
      // The line has dropped, or a new version of the site has replaced the files of this one.
      if (blocks.failures>=12 && !warned) instruments.say(inApp?'I dettagli della città non si caricano · Riapri l’app':'I dettagli della città non arrivano · Controlla la rete o ricarica la pagina',9000)
      warned=blocks.failures>=12
    }
    if (blocks.stale(now,flight.speed<1)) shade.due=true
    if (!first) blocks.pages?.frame()
    seconds.value+=Math.min(.1,dt)
    if (shaded) fadeSky(now)
    drawScene()
    if (first) {
      first=false
      progress(100)
      loading.hidden=!renderer.getContext().isContextLost()
      if (loading.hidden) {
        el('loading-meter').hidden=true
        el('loading-phase').textContent='Il gioco è pronto.'
      }
      el(mapMode?'map3d':'hud').hidden=query.get('hud')==='0'
      document.body.dataset.ready='true'
      if (appIos) forgetAppStart()
      performance.mark('flight-ready')
      if (pilot) play()
      if (appCity) setTimeout(lookForCity,0)
      if (!shaded) void shadeSky()
      last=0
    }
    instruments.update(now,dt)
  })
}

function fail(message:string) {
  el('loading').hidden=false
  el('loading-status').hidden=false
  el('loading-meter').hidden=true
  el('loading-phase').textContent=message
  const retry=el('loading-retry')
  retry.hidden=false
  retry.onclick=()=>location.reload()
  el('loading-home').hidden=false
}
start().catch(e=>{
  if (leaving) return
  console.error(e)
  fail(inApp?'Impossibile avviare il volo. Riprova a caricare il gioco.':'Impossibile caricare la città. Controlla che WebGL 2 sia disponibile e i file del gioco siano raggiungibili.')
})
