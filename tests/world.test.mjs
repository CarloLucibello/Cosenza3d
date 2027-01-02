import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { Box3, Raycaster, Scene, Vector3 } from 'three'
import { center, centerTile, corsoTile, inset, oldTownTile, valleyTile } from '../src/areas.ts'
import { landscape } from '../src/geo.ts'
import { departure, Flight, insideArea, neutral, duration, tourPose } from '../src/flight.ts'
import { spatialIndex } from '../src/ostacoli.ts'
import { addBuildings, buildingTop } from '../src/buildings.ts'
import { addLandmarks } from '../src/landmarks.ts'
import { addPlaces } from '../src/places.ts'
import { terrain } from '../src/landscape.ts'
import { forest, trunks } from '../src/vegetation.ts'
import { crossings } from '../src/bridges.ts'
import { footbridges } from '../src/impalcati.ts'
import { riverbanks } from '../src/banks.ts'
import { streetDetails } from '../src/streets.ts'
import { corsoVisits, visits } from '../src/map.ts'
import { front, toWorld } from '../src/duomo/plan.ts'
import { frame } from '../src/places/kit.ts'
import planetario from '../src/places/collegamento/planetario.place.ts'
import { addRiverside } from '../src/walk/riverside.ts'
import { promenade, walkAt, walkLength } from '../src/walk/route.ts'
import { walkingSurface } from '../src/walk/surface.ts'

const raw=name=>readFileSync(new URL('../public/data/'+name,import.meta.url))
const dem=name=>{
  const buf=raw(name+'.bin')
  return new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2)
}
const network=JSON.parse(raw('network.json'))
const buildings=JSON.parse(raw('buildings.json'))
const {ground,floor,water,valley}=landscape(dem('terrain'),dem('valley'),network.rivers)
const scene=new Scene()
const modules={}
for (const name of readdirSync(new URL('../src/places/',import.meta.url))) {
  if (name.endsWith('.place.ts')) modules[name]=(await import('../src/places/'+name)).default
}
const extra=addPlaces(scene,buildings,ground,modules)
test('Via Isonzo distingue i due edifici compresi nella stessa sagoma di origine',()=>{
  const {ostacoli}=extra.modelli.find(m=>m.id==='via-isonzo')
  const clinica=ostacoli.filter(o=>o.edificio==='E000030')
  const logge=ostacoli.filter(o=>o.edificio==='E000026')
  assert.equal(clinica.length,1)
  assert.equal(logge.length,2)
  for (const o of [...clinica,...logge]) assert.deepEqual(o.origine,{tipo:'modello',modello:'via-isonzo'})
})
const solids=extra.buildings.map(b=>({...b,top:buildingTop(b,ground)}))
const monuments=addLandmarks(scene,ground)
const bridges=crossings(scene,network.bridges,ground)
const walls=riverbanks(scene,water,ground)
const flight=new Flight(floor,[...solids,...monuments,...extra.obstacles,...bridges,...walls])
const street=new Scene()
const furniture=streetDetails(street,network,ground,flight.obstacle)
const trees=trunks(forest(network.trees,ground,false,spatialIndex(bridges)))
const footway=walkingSurface({area:flight.area,ground,floor,buildings:[...solids,...monuments,...extra.obstacles],
  barriers:[...bridges,...walls],bridges:network.bridges,furniture:[...furniture,...addRiverside(street,ground)],trees})
function pedestrian() {
  const person=new Flight(floor,[])
  person.airspace={...flight.airspace,footway}
  return person
}

test('I due fiumi scendono lungo tutto il corso e si incontrano alla stessa quota',()=>{
  assert.equal(water.length,2)
  for(const path of water) {
    for(let i=1;i<path.length;i++) assert.ok(path[i].y<=path[i-1].y)
    const p=path.find(p=>Math.abs(p.along)<.001)
    assert.ok(Math.hypot(p.x-30.3,p.z+343.6,p.y-224.9)<.001)
  }
})

test('Le collisioni degli argini lasciano liberi entrambi gli alvei',()=>{
  assert.ok(walls.length>0)
  const bank=spatialIndex(walls)
  for (const {ring,top} of walls) {
    assert.ok(Number.isFinite(top) && area(ring)>0)
    assert.ok(bank(...ring[0])>=top)
  }
  for (const river of water) for (const {x,z} of river) assert.equal(bank(x,z),-Infinity)
})

test('L’arredo generato sulle strade comprende solo lampioni con collisioni',()=>{
  let count=0
  for (const mesh of street.children) {
    if (!mesh.isInstancedMesh) continue
    assert.equal(mesh.name,'Lampioni')
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    for (let i=0;i<mesh.count;i++) {
      const [x,y,z]=mesh.instanceMatrix.array.subarray(i*16+12,i*16+15)
      assert.equal(flight.obstacle(x,z),-Infinity)
      assert.ok(Math.abs(y-floor(x,z))<.001)
      count++
    }
  }
  assert.ok(count>0)
  assert.equal(furniture.length,count)
})

test('La passeggiata guidata copre tutto il percorso a 1,70 m da terra',()=>{
  const person=pedestrian()
  assert.ok(person.land(walkAt(0)))
  person.walker.guided=0
  for(let i=0;i<5000 && person.walker.guided!==null;i++) {
    person.step(.1,neutral())
    const {x,y,z}=person.pose
    assert.equal(y,footway(x,z)+1.7)
  }
  assert.equal(person.walker.guided,null)
  assert.equal(person.walker.distance,walkLength)
  assert.deepEqual([person.pose.x,person.pose.z],[274,318])
  assert.equal(person.speed,0)
})

test('La scalinata dei Leoni si sale da entrambi i lati della vasca',()=>{
  const foot=[-653.6,-603.3], top=[-686.7,-591.3], length=Math.hypot(top[0]-foot[0],top[1]-foot[1])
  const [u,v]=[(top[0]-foot[0])/length,(top[1]-foot[1])/length], heading=Math.atan2(u,-v)*180/Math.PI
  for (const side of [2,10.8]) {
    const person=pedestrian(), along=()=>(person.pose.x-foot[0])*u+(person.pose.z-foot[1])*v
    assert.ok(person.land({x:foot[0]-4*u+side*v,z:foot[1]-4*v-side*u,heading,pitch:0}))
    for (let i=0;i<400 && along()<40;i++) person.step(.1,{...neutral(),forward:1})
    assert.ok(along()>=40,`corsia a ${side} m: fermo dopo ${along().toFixed(1)} m`)
    assert.ok(Math.abs(person.pose.y-1.7-250)<.6)
  }
})

test('La passerella del Castello sale dal piazzale fin sotto il portico',()=>{
  const duplicate=network.bridges.filter(b=>b.id===1271724653)
  assert.equal(duplicate.length,1)
  assert.deepEqual(crossings(new Scene(),duplicate,ground),[])
  assert.equal(footbridges(duplicate,ground)(-92.1,309.2),-Infinity)
  const {p2}=frame(-78.62,346.31,79)
  for (const [z,y] of [[-40,383.518],[-48,382.606],[-35,384.025],[-33,384.025]]) assert.ok(Math.abs(footway(...p2(-6.4,z))-y)<.002,`quota a z ${z}: ${footway(...p2(-6.4,z))}`)
  const person=pedestrian(), [x,z]=p2(-17,-49.2)
  assert.ok(person.land({x,z,heading:79,pitch:0}))
  const local=()=>{const [dx,dz]=[person.pose.x+78.62,person.pose.z-346.31], [ax,az]=p2(1,0), [bx,bz]=p2(0,1); return [dx*(ax+78.62)+dz*(az-346.31),dx*(bx+78.62)+dz*(bz-346.31)]}
  for (let i=0;i<400 && local()[0]<-6.4;i++) person.step(.07,{...neutral(),forward:1})
  assert.ok(local()[0]>=-6.4,`dal piazzale: fermo a ${local()}`)
  person.pose.heading=169
  for (let i=0;i<400 && local()[1]<-33;i++) person.step(.07,{...neutral(),forward:1})
  assert.ok(local()[1]>=-33 && local()[1]<-32.5,`sulla passerella: fermo a ${local()}`)
  assert.ok(Math.abs(person.pose.y-385.725)<.002)
})

test('Il muro sotto la torre del Castello lascia libera la salita lastricata',()=>{
  const {p2}=frame(-78.62,346.31,79)
  const [x,z]=p2(32,33), castle=scene.getObjectByName('Castello normanno-svevo')
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  castle.updateMatrixWorld(true)
  assert.ok(spatialIndex(monuments,0)(x,z)>ground(x,z)+.3)
  assert.equal(footway(x,z),-Infinity)
  const path=[[46.5,55.8],[41.4,47.5],[39.5,26],[37.25,.25]]
  for (const offset of [-1,0,1]) {
    let previous=footway(...p2(path[0][0]+offset,path[0][1]))
    for (let i=1;i<path.length;i++) {
      const [u,v]=path[i-1], [s,t]=path[i], n=Math.ceil(Math.hypot(s-u,t-v)/.1)
      for (let j=1;j<=n;j++) {
        const [a,b]=p2(u+(s-u)*j/n+offset,v+(t-v)*j/n), y=footway(a,b)
        assert.ok(Math.abs(y-previous)<.06,`salita interrotta a ${a},${b}`)
        if (j%50===0) {
          ray.ray.origin.set(a,y+1,b)
          const hit=ray.intersectObject(castle,true)[0]
          assert.ok(hit && Math.abs(hit.point.y-y)<.01)
        }
        previous=y
      }
    }
  }
})

test('Le cinque partenze a piedi sul Corso lasciano liberi i primi passi',()=>{
  const person=pedestrian()
  for(const {name,walk} of corsoVisits) {
    assert.ok(person.land(walk),name)
    assert.deepEqual([person.pose.x,person.pose.z],[walk.x,walk.z],name)
    for(let i=0;i<15;i++) person.step(.1,{...neutral(),forward:1})
    assert.ok(person.walker.distance>2.5,name)
  }
  assert.ok(footway(-578,-1405)>ground(-578,-1405)+.2)
  assert.equal(footway(-582,-1437),-Infinity)
})

test('La rampa nord-est di Piazza Bilotti segue le lastre e conserva i bordi laterali',()=>{
  const square=scene.getObjectByName('piazza-bilotti')
  square.updateMatrixWorld(true)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  for (const [[x,z],[u,v]] of [[[-574,-1437],[-569.3,-1440.55]],[[-570.5,-1430.5],[-564,-1432.25]]]) {
    const n=Math.ceil(Math.hypot(u-x,v-z)/.1)
    let previous=footway(x,z)
    for (let i=1;i<=n;i++) {
      const a=x+(u-x)*i/n, b=z+(v-z)*i/n, y=footway(a,b)
      assert.ok(Math.abs(y-previous)<.04,`salto sulla rampa a ${a},${b}`)
      ray.ray.origin.set(a,240,b)
      const hit=ray.intersectObject(square,true)[0]
      assert.ok(hit && Math.abs(hit.point.y-y)<.01)
      previous=y
    }
    assert.ok(previous-footway(x,z)>.8)
  }
  for (const edge of [[-574.25,-1443.45],[-564.1,-1428.35]]) assert.equal(footway(...edge),-Infinity)
})

test('Il piazzale a sud di Bilotti sale dal Corso alla fila di fioriere senza scalini',()=>{
  for (const x of [-577,-568]) {
    let previous=footway(x,-1367)
    for (let i=1;i<=160;i++) {
      const z=-1367-i/10, y=footway(x,z)
      assert.ok(Math.abs(y-previous)<.03,`salto a ${x},${z}`)
      previous=y
    }
  }
  assert.equal(footway(-573.1,-1382.9),-Infinity)
})

test('Lo stesso itinerario si può percorrere ai comandi anche di corsa',()=>{
  const person=pedestrian()
  assert.ok(person.land(walkAt(0)))
  const keys={...neutral(),forward:1,boost:true}
  for(const [x,z] of promenade.slice(1)) {
    const dx=x-person.pose.x, dz=z-person.pose.z
    person.pose.heading=Math.atan2(dx,-dz)*180/Math.PI
    const seconds=Math.hypot(dx,dz)/(30/3.6), count=Math.ceil(seconds/.1)
    for(let i=0;i<count;i++) person.step(seconds/count,keys)
    assert.ok(Math.hypot(x-person.pose.x,z-person.pose.z)<.001)
  }
  assert.ok(Math.abs(person.walker.distance-walkLength)<.001)
})

test('Sopra un tetto si scende nello spazio libero più vicino, altrimenti si rimane in volo',()=>{
  const person=pedestrian()
  const start={x:130,z:71,y:360,heading:28,pitch:-50}
  person.reset(start)
  assert.equal(footway(start.x,start.z),-Infinity)
  assert.ok(person.land())
  const {x,y,z}=person.pose
  assert.ok(Math.hypot(x-start.x,z-start.z)<=45 && y===footway(x,z)+1.7)
  person.reset(start)
  person.airspace.footway=()=>-Infinity
  assert.equal(person.land(),false)
  assert.equal(person.walker,null)
  assert.deepEqual(person.pose,start)
})

test('Si salgono le scale fino alla soglia del Duomo',()=>{
  const person=pedestrian()
  const point=s=>toWorld(front.u+s*Math.sin(front.turn),front.v-s*Math.cos(front.turn))
  const [x,z]=point(23), [u,v]=point(0), heading=Math.atan2(u-x,z-v)*180/Math.PI
  assert.ok(person.land({x,z,heading,pitch:0}))
  const start=person.pose.y
  for(let i=0;i<80;i++) person.step(.1,{...neutral(),forward:1,boost:true})
  const p=person.pose, distance=Math.hypot(u-p.x,v-p.z)
  assert.ok(p.y>start+1 && distance>=.45 && distance<.6)
  assert.equal(person.speed,0)
  person.reset(p)
  assert.equal(person.walker,null)
  assert.ok(person.pose.y>person.obstacle(p.x,p.z))
})

test('A Sant’Agostino i piedi seguono il piazzale in pendenza e i sette gradini fino al portale',()=>{
  const f=frame(446.4,-14.9,65.1), church=scene.getObjectByName('sant-agostino')
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  church.updateMatrixWorld(true)
  for (const offset of [-2,0,2]) {
    const point=d=>f.p2(-d,-6.15+offset)
    for (let i=0;i<7;i++) {
      const surface=footway(...point(i===0?.9:1.12+.48*i))
      assert.ok(Math.abs(surface-(244.71-i*.2))<.001)
    }
    for (const d of [7.6,6.6,5.1,4,3.52,3.04,2.56,2.08,1.6,.9]) {
      const [x,z]=point(d)
      ray.ray.origin.set(x,246,z)
      const hit=ray.intersectObject(church,true)[0]
      assert.ok(hit && Math.abs(hit.point.y-footway(x,z))<.01,`dislivello a ${d} m, lato ${offset}`)
    }
    const [x,z]=point(9), [u,v]=point(0), person=pedestrian()
    assert.ok(person.land({x,z,heading:65.1,pitch:0}))
    for(let i=0;i<20;i++) person.step(.1,{...neutral(),forward:1})
    assert.ok(Math.hypot(person.pose.x-u,person.pose.z-v)<.65)
    assert.ok(Math.abs(person.pose.y-1.7-244.71)<.01)
  }
})

test('I gradini del Rendano sono visibili e percorribili fino alle tre arcate',()=>{
  const f=frame(260.5,341.4,52), theatre=scene.getObjectByName('rendano')
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  theatre.updateMatrixWorld(true)
  // Eight risers up to the landing, then four between the piers.
  const pedate=[[.5,266.5],...Array.from({length:7},(_,i)=>[1.15+(i+.5)*.29,266.5-(i+1)*.15]),...[1,2,3].map(i=>[-.12-(i-.5)*.28,266.5+i*.15]),[-2.8,267.1]]
  for (const v of [-6.1,0,6.1]) {
    for (const [u,y] of pedate) {
      const [x,z]=f.p2(u,v), height=footway(x,z)
      ray.ray.origin.set(x,269,z)
      const hit=ray.intersectObject(theatre,true)[0]
      assert.ok(hit && Math.abs(hit.point.y-height)<.001,`pedata a ${u} m, v=${v}`)
      assert.ok(Math.abs(height-y)<.001,`quota a ${u} m: ${height}`)
      assert.ok(height>ground(x,z)+.02,`pedata coperta a ${u} m, v=${v}`)
    }
    const [x,z]=f.p2(6.5,v), [u,w]=f.p2(-2.8,v), person=pedestrian()
    assert.ok(person.land({x,z,heading:232,pitch:0}))
    assert.deepEqual([person.pose.x,person.pose.z],[x,z])
    const start=person.pose.y, dt=(6.5+2.8)/(20/3.6)/60
    for(let i=0;i<60;i++) person.step(dt,{...neutral(),forward:1})
    assert.ok(Math.hypot(person.pose.x-u,person.pose.z-w)<.001,`salita v=${v}`)
    assert.ok(person.pose.y>start+1.5)
    assert.ok(person.obstacle(u,w)>person.pose.y+10)
    person.pose.heading=52
    for(let i=0;i<60;i++) person.step(dt,{...neutral(),forward:1})
    assert.ok(Math.hypot(person.pose.x-x,person.pose.z-z)<.001,`discesa v=${v}`)
    assert.ok(Math.abs(person.pose.y-start)<.001)
  }
  for(const v of [-10.1,10.1]) assert.equal(footway(...f.p2(2,v)),-Infinity)
  for(const v of [-9.15,-3.05,3.05,9.15]) assert.equal(footway(...f.p2(-.5,v)),-Infinity)
  assert.equal(footway(...f.p2(-5,0)),-Infinity)
  // The ramps behind the low walls are open at their far end and reach the doors of the wings and of the terraces.
  for(const [da,a] of [[[3,-30],[-5.6,-13]],[[3,-30],[-8,-17.8]],[[2,32],[-5.6,13]]]) {
    const passi=60, quote=Array.from({length:passi+1},(_,i)=>{
      const t=i/passi, gira=t<.3?[da[0]+(-4-da[0])*t/.3,da[1]]:[-4+(a[0]+4)*(t-.3)/.7,da[1]+(a[1]-da[1])*(t-.3)/.7]
      return footway(...f.p2(...gira))
    })
    assert.ok(quote.every(Number.isFinite),`rampa verso ${a}`)
    assert.ok(quote.every((y,i)=>!i || Math.abs(y-quote[i-1])<.4),`scalino sulla rampa verso ${a}`)
  }
})

test('Il sagrato di San Giovanni sale fino al portone e la cuspide ferma il volo',()=>{
  const church=scene.getObjectByName('san-giovanni-centro')
  church.updateMatrixWorld(true)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  const f=frame(-58.285,469.335,99.12)
  for(const v of [-1,0,1]) {
    let last=ground(...f.p2(1.8,v))
    for(const d of [1.51,1.13,.7]) {
      const [x,z]=f.p2(d,v), tread=footway(x,z)
      ray.ray.origin.set(x,338,z)
      const hit=ray.intersectObject(church,true)[0]
      assert.ok(hit && Math.abs(hit.point.y-tread)<.001 && tread>last,'pedata '+d+', v='+v)
      last=tread
    }
  }
  const [x,z]=f.p2(3,0), person=pedestrian()
  assert.ok(person.land({x,z,heading:279.12,pitch:0}))
  for(let i=0;i<30;i++) person.step(.05,{...neutral(),forward:1})
  assert.ok(Math.hypot(person.pose.x+58.285,person.pose.z-469.335)<.55)
  assert.equal(footway(...f.p2(0,0)),-Infinity)
  ray.ray.origin.set(-77.23,360,462.5)
  const peak=ray.intersectObject(church,true)[0].point.y
  assert.ok(peak>352 && Math.abs(flight.obstacle(-77.23,462.5)-peak)<.05)
})

test('La scala di Santa Teresa emerge dal terreno lungo tutta la facciata',()=>{
  const church=scene.getObjectByName('santa-teresa'), ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  church.updateMatrixWorld(true)
  for (const z of [-1002,-991,-984.8]) {
    const front=-709.03+.045*(z+991), steps=Array.from({length:11},(_,i)=>front+4.4+(i+.6)*.9)
    for (const [i,x] of [front+2.5,...steps].entries()) {
      const y=footway(x,z)
      ray.ray.origin.set(x,251,z)
      const hit=ray.intersectObject(church,true)[0]
      assert.ok(hit && Math.abs(hit.point.y-y)<.001,`pedata ${i+1}, z=${z}`)
      assert.ok(y>ground(x,z)+.02)
    }
    const x=front+15, end=front+.8, person=pedestrian(), dt=(x-end)/(20/3.6)/60
    assert.ok(person.land({x,z,heading:270,pitch:0}))
    assert.deepEqual([person.pose.x,person.pose.z],[x,z])
    const low=person.pose.y
    for(let i=0;i<60;i++) person.step(dt,{...neutral(),forward:1})
    assert.ok(Math.abs(person.pose.x-end)<.001 && person.pose.y>low+2,`salita z=${z}`)
    person.pose.heading=90
    for(let i=0;i<60;i++) person.step(dt,{...neutral(),forward:1})
    assert.ok(Math.abs(person.pose.x-x)<.001 && Math.abs(person.pose.y-low)<.001,`discesa z=${z}`)
  }
})

test('Si può passare a fianco della Spirale e del Bifrontale senza attraversarne le basi',()=>{
  for (const [x,z,height,edge,passage] of [[-284.5,-569.9,10.65,2.6,3.8],[-604,-1366.5,4.25,.45,1.8]]) {
    assert.ok(Math.abs(flight.obstacle(x,z)-ground(x,z)-height)<.01)
    assert.equal(footway(x+edge,z),-Infinity)
    assert.ok(Number.isFinite(footway(x+passage,z)))
  }
})

test('Il ponte di Calatrava ha 20 coppie di stralli, con gli stessi attacchi su desktop e telefono',()=>{
  const bridge=modules['ponte-calatrava.place.ts']
  const stays=object=>object.children.find(c=>c.isLineSegments).geometry.attributes.position
  const {object,obstacles}=bridge.build(ground,[],false)
  const p=stays(object), obstacle=spatialIndex(obstacles,0)
  assert.equal(p.count,80)
  assert.deepEqual(stays(bridge.build(ground,[],true).object).array,p.array)
  const span=(i,j)=>Math.hypot(p.getX(i)-p.getX(j),p.getZ(i)-p.getZ(j))
  for (let i=0;i<40;i+=2) {
    assert.ok(Math.abs(span(i,i+40)-5.9)<.001)
    if (i>0) assert.ok(Math.abs(span(i-2,i)-5.5)<.001)
  }
  for (let i=0;i<p.count;i+=2) for (const t of [0,.5,1]) {
    const [x,y,z]=[0,1,2].map(j=>(1-t)*p.getComponent(i,j)+t*p.getComponent(i+1,j))
    assert.ok(obstacle(x,z)>=y)
  }
})

test('I ponti Alarico e Pignatari raccordano le sponde e finiscono agli imbocchi',()=>{
  const deck=footbridges(network.bridges,ground)
  for(const id of [36913600,120661967]) {
    const {p,w}=network.bridges.find(item=>item.id===id)
    const [x,z]=p[0], dx=p.at(-1)[0]-x, dz=p.at(-1)[1]-z, length=Math.hypot(dx,dz)
    const point=(s,v=0)=>[x+(s*dx-v*dz)/length,z+(s*dz+v*dx)/length]
    let previous=footway(...point(-4))
    for(let s=-4;s<=length+4;s+=.1) {
      const y=footway(...point(s))
      assert.ok(Math.abs(y-previous)<.32)
      previous=y
    }
    assert.equal(deck(...point(length/2,w/2-.2)),-Infinity)
    assert.equal(deck(...point(length+10)),-Infinity)
  }
})

test('Gli oculi e gli archi dei ponti Alarico e Pignatari sono aperti da parte a parte',()=>{
  const ray=new Raycaster(), group=new Scene()
  crossings(group,network.bridges.filter(b=>[36913600,120661967].includes(b.id)),ground)
  group.updateMatrixWorld(true)
  const crossed=(id,s,y)=>{
    const {p:[[x,z],[u,v]]}=network.bridges.find(b=>b.id===id), length=Math.hypot(u-x,v-z), dx=(u-x)/length, dz=(v-z)/length
    ray.set(new Vector3(x+dx*s+dz*30,y,z+dz*s-dx*30),new Vector3(-dz,0,dx))
    ray.far=60
    return ray.intersectObject(group,true).length
  }
  for (const s of [36.5,69.5]) { assert.equal(crossed(36913600,s,234.3),0,'oculo'); assert.ok(crossed(36913600,s,228)>0,'pila') }
  for (const s of [20,53,86,112]) { assert.equal(crossed(36913600,s,235),0,'arco'); assert.ok(crossed(36913600,s,237.4)>0,'timpano') }
  assert.equal(crossed(120661967,31.7,235),0,'arco')
  assert.equal(crossed(120661967,23.9,236.5),0,'fra le colonne')
  assert.ok(crossed(120661967,22.75,236.5)>0,'colonna')
})

test('Acqua, tronchi, lampioni e limiti del centro bloccano il cammino',()=>{
  assert.equal(footway(30.3,-343.6),-Infinity)
  assert.equal(footway(501,0),-Infinity)
  const [x,,z]=trees.find(([x,,z])=>Math.max(Math.abs(x),Math.abs(z))<450)
  assert.equal(footway(x,z),-Infinity)
  const m=street.getObjectByName('Lampioni').instanceMatrix.array
  assert.equal(footway(m[12],m[14]),-Infinity)
})

test('Il terreno copre la valle senza buchi o sovrapposizioni ai margini del centro',async()=>{
  let edge=0
  const meets=(x,z)=>{
    if (Math.abs(inset(centerTile,x,z))>1e-9) return
    edge++
    assert.ok(Math.abs(ground(x,z)-valley(x,z))<.001,x+', '+z)
  }
  for (const {x,z,width,depth} of centerTile.parts) {
    for (let s=-.5;s<=.5;s+=1/500) for (const side of [-.5,.5]) {
      meets(x+s*width,z+side*depth)
      meets(x+side*width,z+s*depth)
    }
  }
  assert.ok(edge>2000)
  const tiles=new Scene()
  await terrain(tiles,ground,[{photo:'city',area:oldTownTile},{photo:'corso',area:corsoTile}],'valley')
  // Near and coarse versions lie over the same ground: one level at a time.
  const near=meshesOf(tiles).filter(tile=>!tile.userData.beyond)
  assert.ok(near.filter(tile=>tile.receiveShadow).length>=40)
  assert.equal(projectedArea(near),valleyTile.width*valleyTile.depth)

  // Edges that fall between two steps of the far grid leave no gap either, and the two grids share their heights there.
  const odd=new Scene(), sheet={x:-5,z:5,width:310,depth:310}
  await terrain(odd,ground,[{photo:'city',area:sheet}],'valley')
  const parts=meshesOf(odd).filter(tile=>!tile.userData.beyond)
  assert.ok(Math.abs(projectedArea(parts)-valleyTile.width*valleyTile.depth)<1)
  const rim=meshes=>new Map(meshes.flatMap(({geometry:{attributes:{position:p}}})=>Array.from({length:p.count},(_,i)=>[p.getX(i),p.getY(i),p.getZ(i)])
    .filter(([x,,z])=>x===-160 && Math.abs(z-sheet.z)<=155).map(([x,y,z])=>[z,y])))
  const fine=rim(parts.filter(tile=>tile.receiveShadow)), rough=[...rim(parts.filter(tile=>!tile.receiveShadow))].sort((a,b)=>a[0]-b[0])
  for (let i=1;i<rough.length;i++) for (let z=rough[i-1][0];z<=rough[i][0];z+=5) {
    const t=(z-rough[i-1][0])/(rough[i][0]-rough[i-1][0]), y=rough[i-1][1]*(1-t)+rough[i][1]*t
    assert.ok(Math.abs(fine.get(z)-y)<.02,`${z}: ${fine.get(z)} ${y}`)
  }
})

test('Il terreno semplificato copre la stessa area, con gli stessi bordi ed errori di al più un metro',async()=>{
  const tiles=new Scene()
  await terrain(tiles,ground,[{photo:'city',area:oldTownTile}],'valley',(x,z)=>Math.hypot(x,z+300)<90)
  const levels=meshesOf(tiles).filter(tile=>tile.userData.zone)
  const distant=Math.max(...levels.map(tile=>tile.userData.beyond ?? 0))
  const blocks=Map.groupBy(levels.filter(tile=>tile.userData.beyond!==distant),tile=>tile.userData.zone)
  assert.ok(blocks.size>1)
  const corners=meshes=>meshes.flatMap(({geometry:{index,attributes:{position:p}}})=>
    Array.from(index.array,i=>[p.getX(i),p.getY(i),p.getZ(i)]))
  // Edges used by one triangle only: the outline of the block and any crack inside it.
  const outline=points=>{
    const edges=new Set()
    for (let i=0;i<points.length;i+=3) for (let k=0;k<3;k++) {
      const a=String(points[i+k]), b=String(points[i+(k+1)%3])
      if (!edges.delete(b+' '+a)) edges.add(a+' '+b)
    }
    return [...edges].sort()
  }
  let fine=0, rough=0
  for (const meshes of blocks.values()) {
    const full=meshes.filter(tile=>tile.userData.range), coarse=meshes.filter(tile=>tile.userData.beyond)
    assert.equal(coarse.length,1)
    assert.ok(full.every(tile=>tile.castShadow && tile.userData.range===coarse[0].userData.beyond))
    assert.ok(!coarse[0].castShadow)
    assert.ok(Math.abs(projectedArea(coarse)-projectedArea(full))<.01)
    const nodes=corners(full), points=corners(coarse)
    fine+=nodes.length/3
    rough+=points.length/3
    assert.deepEqual(outline(points),outline(nodes))
    within(points,nodes,1)
  }
  assert.ok(rough<fine/2,rough+' su '+fine)
  // Fine cells beside plain ones leave no crack: the only open edges are those around the sheet.
  const box=new Box3().setFromPoints(corners(levels.filter(tile=>tile.userData.range)).map(p=>new Vector3(...p)))
  const inner=outline(corners([...blocks.values()].flat().filter(tile=>tile.userData.range))).filter(e=>{
    const [[a,,b],[c,,d]]=e.split(' ').map(p=>p.split(',').map(Number))
    return ![box.min.x,box.max.x].some(x=>a===x && c===x) && ![box.min.z,box.max.z].some(z=>b===z && d===z)
  })
  assert.deepEqual(inner,[])
  // From afar four blocks are one mesh, which stands for the group with their two versions.
  let last=0
  for (const tile of levels.filter(tile=>tile.userData.beyond===distant)) {
    const group=tiles.children.find(o=>o.isGroup && o.userData.zone===tile.userData.zone)
    assert.equal(group.userData.range,distant)
    assert.ok(!tile.castShadow)
    const full=group.children.filter(o=>o.userData.range)
    assert.ok(Math.abs(projectedArea([tile])-projectedArea(full))<.01)
    within(corners([tile]),corners(full),2)
    last+=tile.geometry.index.count/3
  }
  assert.ok(last>0 && last<rough/2,last+' su '+rough)

  function within(points,nodes,limit) {
    const heights=new Map(nodes.filter(([x,,z])=>x%5===0 && z%5===0).map(([x,y,z])=>[x+','+z,y]))
    for (let i=0;i<points.length;i+=3) {
      const [a,b,c]=points.slice(i,i+3)
      const area=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2])
      for (let x=Math.ceil(Math.min(a[0],b[0],c[0])/5)*5;x<=Math.max(a[0],b[0],c[0]);x+=5)
        for (let z=Math.ceil(Math.min(a[2],b[2],c[2])/5)*5;z<=Math.max(a[2],b[2],c[2]);z+=5) {
          const u=((x-a[0])*(c[2]-a[2])-(c[0]-a[0])*(z-a[2]))/area
          const v=((b[0]-a[0])*(z-a[2])-(x-a[0])*(b[2]-a[2]))/area
          if (u<0 || v<0 || u+v>1) continue
          const error=a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])-heights.get(x+','+z)
          assert.ok(Math.abs(error)<limit+.001,x+', '+z+': '+error)
        }
    }
  }
})

test('Un foglio oltre il bordo della valle aggiunge solo il suo rettangolo di terreno',async()=>{
  const scene=new Scene(), sheet={x:-6150,z:-4500,width:500,depth:300}
  await terrain(scene,()=>340,[{photo:'city',area:sheet}],'valley')
  const near=meshesOf(scene).filter(tile=>!tile.userData.beyond)
  assert.equal(projectedArea(near),valleyTile.width*valleyTile.depth+400*sheet.depth)
})

test('Due fogli alle estremità della valle mantengono tutta la copertura del terreno lontano',async()=>{
  const scene=new Scene(), sheets=[-10300,5600].map(z=>({photo:'city',area:{x:0,z,width:300,depth:300}}))
  await terrain(scene,()=>340,sheets,'valley')
  const near=meshesOf(scene).filter(tile=>!tile.userData.beyond)
  assert.equal(projectedArea(near),valleyTile.width*valleyTile.depth)
})

function meshesOf(scene) {
  const out=[]
  scene.traverse(o=>{ if (o.isMesh) out.push(o) })
  return out
}

function projectedArea(meshes) {
  let total=0
  for (const {geometry} of meshes) {
    const p=geometry.getAttribute('position'), index=geometry.index?.array
    // Roof meshes append the overhanging eaves after the covered area.
    const {start,count}=geometry.drawRange
    const end=Math.min(start+(geometry.userData.covered ?? count),index?.length ?? p.count)
    for (let i=start;i<end;i+=3) {
      const [a,b,c]=index?[index[i],index[i+1],index[i+2]]:[i,i+1,i+2]
      total+=Math.abs((p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))-(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a)))/2
    }
  }
  return total
}

function area(ring) {
  return Math.abs(ring.reduce((sum,[x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    return sum+x*v-z*u
  },0)/2)
}

test('Le case hanno i colori letti dall’alto e dalle foto',()=>{
  const hex=/^#[0-9a-f]{6}$/
  for (const {id,cover='#000000',wall='#000000'} of buildings) assert.ok(hex.test(cover) && hex.test(wall),id)
  assert.ok(buildings.filter(b=>b.cover).length>buildings.length*.9)
})

test('Tetti e collisioni seguono i salti di quota e lasciano libere le rientranze',()=>{
  const edits=JSON.parse(readFileSync(new URL('../scripts/building_overrides.json',import.meta.url)))
  const link=JSON.parse(raw('collegamento.json')).buildings
  const north=JSON.parse(raw('nord.json')).buildings
  const houses=[...extra.buildings,...link,...north].filter(b=>edits[b.id.split(':')[0]]?.cuts || b.id==='collegamento-sprovieri')
  const city=new Scene()
  addBuildings(city,houses,ground)
  const roofs=city.children.filter(m=>['Tetti','Terrazze'].includes(m.name))
  const obstacle=spatialIndex(houses.map(b=>({...b,top:buildingTop(b,ground)})))
  const roof=(x,z)=>new Raycaster(new Vector3(x,400,z),new Vector3(0,-1,0)).intersectObjects(roofs)[0]?.point.y
  for (const [street,high,low,step] of [
    ['Reggio Calabria',[1,-781],[-18,-779],16],
    ['Tripoli',[-470,-150],[-452,-147],6],
    ['Triglio',[275,-275],[291,-263],6],
    ['Lupia ovest',[-80,-1986],[-77,-1995],14],
    ['Pellegrini',[-545,-3116],[-531,-3103],21],
    ['Bandiera',[-566,-2150],[-556,-2141],14],
    ['Bandiera, isolato ovest',[-612,-2137],[-613,-2128],18],
    ['Cadore',[-753,-542],[-740,-542],18],
    ['Scopelliti ovest',[-521,-3174],[-506,-3179],23],
    ['Scopelliti est',[-493,-3189],[-506,-3179],23],
    ['Corso d’Italia',[-561,-2034],[-549,-2035],16],
  ]) {
    for (const top of [roof,obstacle]) assert.ok(top(...high)-top(...low)>step && Number.isFinite(top(...low)),street)
  }
  for (const p of [[40,-1983],[31,-1529],[-512,-964]]) {
    assert.equal(roof(...p),undefined)
    assert.equal(obstacle(...p),-Infinity)
  }
  for (const p of [[55,-1981],[47,-1530],[28,-1515],[-518,-973]]) {
    const y=roof(...p)
    assert.ok(y>ground(...p)+15 && obstacle(...p)>=y,p.join(','))
  }
})

test('La rampa del Planetario resta tra le ali e le pensiline lasciano libero il marciapiede',()=>{
  const {obstacles,object}=planetario.build(ground,JSON.parse(raw('collegamento.json')).buildings)
  const f=frame(308.06,-825.9,111.7), top=spatialIndex(obstacles,0)
  const y=(u,v)=>new Raycaster(new Vector3(f.p2(u,v)[0],400,f.p2(u,v)[1]),new Vector3(0,-1,0))
    .intersectObject(object)[0]?.point.y
  for (const v of [-10,10]) {
    assert.ok(y(-7,v)>y(-7,0)+15)
    assert.ok(Math.abs(y(-7,v)-top(...f.p2(-7,v)))<.01)
  }
  assert.ok(y(-7,0)>y(-45,0))
  assert.ok(top(...f.p2(-7,0))<y(-7,0)+1)
  const canopies=modules['ferrovie-calabria.place.ts'].build(ground,buildings).obstacles
  for (const x of [-67,-55]) {
    assert.equal(spatialIndex(canopies.filter(b=>!b.overhead),0)(x,-590),-Infinity)
    assert.ok(spatialIndex(canopies,0)(x,-590)>ground(x,-590)+4)
  }
})

test('I tetti coprono la sagoma lasciando aperti anche i cortili',t=>{
  const city=new Scene()
  addBuildings(city,extra.buildings,ground)
  const expected=extra.buildings.reduce((sum,b)=>sum+area(b.ring)-(b.holes??[]).reduce((s,h)=>s+area(h),0),0)
  // Block meshes repeat their sectors, seen from afar.
  const near=city.children.filter(mesh=>mesh.isMesh && mesh.userData.beyond===undefined)
  const roofs=near.filter(mesh=>['Tetti','Terrazze'].includes(mesh.name))
  const error=Math.abs(projectedArea(roofs)-expected)
  assert.ok(error<expected*.00001,'Scarto di '+error+' m²')
  const triangles=near.reduce((sum,m)=>sum+drawn(m.geometry)/3,0)
  t.diagnostic(Math.round(triangles)+' triangoli')
})

function drawn(geometry) {
  const {start,count}=geometry.drawRange
  return Math.min(count,geometry.getAttribute('position').count-start)
}

test('Ogni blocco di case è una sola mesh, con le gronde a parte; oltre la soglia lo sostituiscono blocchi semplici',()=>{
  for (const [mobile,afar,reach] of [[true,1200,220],[false,2600,700]]) {
    const city=new Scene()
    addBuildings(city,extra.buildings,ground,mobile)
    const shown=city.children.filter(mesh=>['Facciate','Tetti','Terrazze'].includes(mesh.name))
    assert.ok(shown.length>=8)
    let standing=0
    for (const block of shown) {
      assert.equal(block.userData.range,afar)
      assert.ok(block.castShadow)
      // Nothing else draws the same vertices: no second version of the sectors.
      assert.equal(city.children.filter(mesh=>mesh.geometry?.getAttribute('position')===block.geometry.getAttribute('position')).length,1)
      const stand=city.children.filter(mesh=>mesh.userData.zone===block.userData.zone && mesh.userData.beyond===afar)
      assert.ok(stand.length<=1,'Un solo blocco semplice per zona')
      for (const mesh of stand) assert.ok(!mesh.castShadow && mesh.geometry.index.count>0)
      if (stand.length) standing++
    }
    // A block of houses all under the size of two pixels has no stand-in: the others do.
    assert.ok(standing>=shown.length*.9)
    const eaves=city.children.filter(mesh=>mesh.name==='Gronde')
    assert.ok(eaves.length)
    for (const mesh of eaves) {
      assert.equal(mesh.userData.range,reach)
      assert.ok(!mesh.castShadow && mesh.userData.beyond===undefined)
    }
    // The shadow map has the roofs of the block, drawn from vertices that the eaves do not use.
    const roofs=shown.find(mesh=>mesh.name==='Tetti'), position=roofs.geometry.getAttribute('position')
    assert.ok(eaves.every(mesh=>mesh.geometry.getAttribute('position')!==position))
  }
})

test('Da lontano le case perdono il rilievo prima dei muri semplici',()=>{
  const city=new Scene()
  addBuildings(city,extra.buildings,ground,true)
  const details=city.children.filter(mesh=>mesh.name==='Dettagli')
  const full=details.filter(mesh=>mesh.userData.beyond===undefined && mesh.castShadow)
  const plain=details.filter(mesh=>mesh.userData.beyond!==undefined)
  assert.ok(plain.length && plain.length<=full.length)
  for (const mesh of plain) {
    const twin=full.find(f=>f.geometry.getAttribute('position')===mesh.geometry.getAttribute('position'))
    assert.ok(twin && !mesh.castShadow)
    // They stand at the same place, so exactly one of them is shown at any distance.
    assert.equal(twin.userData.range,mesh.userData.beyond)
    assert.ok(mesh.userData.range>twin.userData.range)
    assert.ok(mesh.geometry.drawRange.count<twin.geometry.drawRange.count)
    assert.equal(mesh.geometry.drawRange.start,0)
    assert.equal(mesh.geometry.boundingSphere,twin.geometry.boundingSphere)
  }
})

test('I moduli sostituiscono le sagome originali anche nelle collisioni',()=>{
  const ids=Object.values(modules).flatMap(m=>m.replace)
  assert.equal(new Set(buildings.map(b=>b.id)).size,buildings.length)
  assert.equal(new Set(ids).size,ids.length)
  const covered=b=>ids.includes(b.id) || ids.includes(b.id.split(':')[0])
  assert.ok(ids.every(id=>buildings.some(b=>b.id===id || b.id.startsWith(id+':'))))
  const reshape=Object.assign({},...Object.values(modules).map(m=>m.reshape ?? {}))
  assert.ok(Object.keys(reshape).every(id=>buildings.some(b=>b.id===id && !covered(b))))
  // The measured planes of a roof start from the first corner.
  for(const b of buildings) if(reshape[b.id]) assert.deepEqual(reshape[b.id][0],b.ring[0])
  assert.deepEqual(extra.buildings,buildings.filter(b=>!covered(b)).map(b=>reshape[b.id]?{...b,ring:reshape[b.id],party:undefined}:b))
  for (const name of ['san-domenico','rendano','san-francesco-paola']) assert.ok(scene.getObjectByName(name))
  for (const {name,pose} of [...visits,...corsoVisits]) {
    flight.reset(pose)
    assert.deepEqual(flight.pose,pose,name)
  }
  scene.traverse(o=>{
    if (o.isMesh) {
      const pos=o.geometry.getAttribute('position')
      assert.ok(pos.count>0 && pos.array.every(Number.isFinite))
    }
  })
})

test('Tutto il volo guidato lascia spazio sopra terreno, ponti e tetti', t=>{
  let clearance=Infinity,when=0,agl=Infinity
  for (let i=0;i<=duration*50;i++) {
    const {x,y,z}=tourPose(i/50)
    assert.ok(Math.abs(x)<500 && Math.abs(z)<500)
    const height=y-floor(x,z)
    agl=Math.min(agl,height)
    const margin=Math.min(height,y-flight.obstacle(x,z))
    if (margin<clearance) { clearance=margin; when=i/50 }
  }
  t.diagnostic('Margine minimo '+clearance.toFixed(2)+' m a '+when+' s, quota minima sul suolo '+agl.toFixed(2)+' m')
  assert.ok(clearance>=3 && agl>=25)
  flight.reset()
  flight.elapsed=0
  for(let i=0;i<duration*10+1;i++) flight.step(.1,neutral())
  assert.equal(flight.elapsed,null)
  assert.deepEqual(flight.pose,tourPose(duration))
})

test('Il volo lungo il Corso passa fra i palazzi senza toccarli',t=>{
  let clearance=Infinity,when=0
  for (let i=0;i<=duration*50;i++) {
    const {x,y,z}=tourPose(i/50,'corso')
    assert.deepEqual(insideArea(center,x,z),[x,z])
    const margin=Math.min(y-floor(x,z)-8,y-flight.obstacle(x,z))
    if (margin<clearance) { clearance=margin; when=i/50 }
  }
  t.diagnostic('Margine minimo '+clearance.toFixed(2)+' m a '+when+' s')
  assert.ok(clearance>=3)
})

test('Dalla partenza si vola avanti per dieci secondi, anche veloci, senza ostacoli',()=>{
  flight.reset()
  assert.deepEqual(flight.pose,departure)
  for (let i=0;i<200;i++) {
    flight.step(.05,{...neutral(),forward:1,boost:true})
    assert.equal(flight.warning,'')
  }
  assert.ok(Math.hypot(flight.pose.x-departure.x,flight.pose.z-departure.z)>330)
})

test('Una parete stretta arresta il drone accelerato, poi è possibile sorvolarla',()=>{
  const f=new Flight(()=>225,[{ring:[[-10,0],[10,0],[10,.1],[-10,.1]],top:240}])
  f.reset({x:0,y:230,z:10,heading:0,pitch:0})
  const move=(seconds,k)=>{
    for(let i=0;i<seconds*10;i++) f.step(.1,{...neutral(),...k})
  }
  move(1,{forward:1,boost:true})
  assert.ok(f.pose.z>1.3 && f.pose.z<2.2 && f.speed===0)
  move(1,{climb:1,boost:true})
  move(1,{forward:1})
  assert.ok(f.pose.z<0 && f.pose.y>241.5)
  move(2,{})
  assert.ok(f.speed<.001)
  move(50,{forward:1,boost:true})
  assert.equal(f.pose.z,-1500)
  assert.ok(f.speed<.001)
})

test('Il limite dell’area di volo segue la forma a L e lascia aperto il passaggio al Corso',()=>{
  const f=new Flight(()=>225,[])
  const reach=(x,z,heading)=>{
    f.reset({x,y:300,z,heading,pitch:0})
    for (let i=0;i<700;i++) f.step(.1,{...neutral(),forward:1,boost:true})
    return [Math.round(f.pose.x),Math.round(f.pose.z)]
  }
  assert.deepEqual(reach(200,0,0),[200,-500])
  assert.deepEqual(reach(0,-1000,90),[0,-1000])
  assert.deepEqual(reach(-300,-1000,270),[-750,-1000])
  assert.deepEqual(reach(-600,-1000,180),[-600,-450])
  assert.deepEqual(reach(-300,300,0),[-300,-1500])
  assert.deepEqual(insideArea(center,300,-900),[0,-900])
})

test('Un cortile è accessibile con un margine dalle pareti',()=>{
  const square=r=>[[-r,-r],[r,-r],[r,r],[-r,r]]
  const f=new Flight(()=>225,[{ring:square(12),holes:[square(7)],top:245}])
  assert.equal(f.obstacle(0,0),-Infinity)
  assert.equal(f.obstacle(6,0),245)
  assert.equal(f.obstacle(12.8,0),245)
  assert.equal(f.obstacle(14,0),-Infinity)
})
