import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { Scene } from 'three'
import { contains, west, westTile } from '../src/areas.ts'
import { buildingTop } from '../src/buildings.ts'
import { crossings } from '../src/bridges.ts'
import { Flight, neutral } from '../src/flight.ts'
import { spatialIndex } from '../src/ostacoli.ts'
import { westGround } from '../src/geo.ts'
import { westVisits } from '../src/map.ts'
import { addPlaces } from '../src/places.ts'
import { frame } from '../src/places/kit.ts'
import { azimuth, cx, cz, inner, lane, lanes, oval } from '../src/places/ovest/pista.ts'
import { streetDetails } from '../src/streets.ts'
import { forest, trunks } from '../src/vegetation.ts'
import { walkingSurface } from '../src/walk/surface.ts'
import { rampGround, underpass, westRoads } from '../src/westRoads.ts'
import { ground as cityGround } from './citta.mjs'

const raw=name=>readFileSync(new URL('../public/data/ovest.'+name,import.meta.url))
const {buildings,network}=JSON.parse(raw('json'))
const buffer=raw('bin')
const valley=(x,z)=>250+x*.002-z*.003
const ground=rampGround(westGround(new Int16Array(buffer.buffer,buffer.byteOffset,buffer.byteLength/2),valley))
const scene=new Scene(), places={}
const folder=new URL('../src/places/ovest/',import.meta.url)
for (const name of readdirSync(folder)) {
  if (name.endsWith('.place.ts')) places[name]=(await import(new URL(name,folder))).default
}
const models=addPlaces(scene,buildings,ground,places)
const solids=models.buildings.map(b=>({...b,top:buildingTop(b,ground)}))
const roads=westRoads(network,ground)
scene.add(roads.object)
const bridges=crossings(scene,network.bridges,ground)
const flight=new Flight(underpass(ground).floor,[...models.obstacles,...roads.obstacles,...bridges,...solids],west)

test('La griglia rettangolare a ovest coincide con il rilievo della valle lungo i bordi',()=>{
  const {x,z,width,depth}=westTile
  assert.throws(()=>westGround(new Int16Array(30),valley))
  for (const s of [-1,1]) for (const t of [-.5,-.35,0,.4,.5]) {
    for (const p of [[x+t*width,z+s*depth/2],[x+s*width/2,z+t*depth]]) {
      assert.ok(Math.abs(ground(...p)-valley(...p))<.001)
    }
  }
  assert.ok(Math.abs(ground(-1381,-2259)-253.32)<.01)
  assert.ok(Math.abs(ground(-2600,-2114)-235.1)<.01)
})

test('Ogni modello sostituisce le sue sagome e dispone di geometria e collisioni valide',()=>{
  const ids=new Set()
  for (const place of Object.values(places)) {
    assert.ok(scene.getObjectByName(place.name)?.children.length,place.name)
    for (const id of place.replace) {
      assert.ok(!ids.has(id) && buildings.some(b=>b.id===id),id)
      ids.add(id)
    }
  }
  assert.equal(models.buildings.length,buildings.length-ids.size)
  scene.traverse(mesh=>{
    if (!mesh.isMesh) return
    for (const attr of Object.values(mesh.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite),mesh.name)
  })
  for (const {ring,top} of [...models.obstacles,...roads.obstacles,...bridges])
    assert.ok(ring.length>=3 && ring.flat().every(Number.isFinite) && Number.isFinite(top))
})

test('Restano accessibili i campi, con gradinate, fari, torri e civico 140 al loro posto',()=>{
  const hit=spatialIndex(models.obstacles)
  const f=frame(-2430.62,-2243.5,-12)
  assert.equal(flight.obstacle(...f.p2(0,0)),-Infinity)
  assert.equal(flight.obstacle(cx,cz),ground(cx,cz)+.11)
  const pitch=ground(...f.p2(0,0))
  assert.ok(hit(...f.p2(0,68))>pitch+3.5 && hit(...f.p2(110,0))>pitch+10)
  assert.ok(hit(...f.p2(0,78))>pitch+11 && hit(...f.p2(0,-85))>pitch+21)
  assert.ok(hit(...f.p2(-86,-67))>270)
  assert.ok(hit(-1381,-2259)>258)
  assert.ok(hit(-2195.76,-2215.61)-ground(-2195.76,-2215.61)>3)
  assert.equal(hit(-2176,-2180),-Infinity)
  for (const id of places['torri-stadi.place.ts'].replace) {
    const p=buildings.find(b=>b.id===id).ring[0], height=hit(...p)-ground(...p)
    // The outline without the tower holds the supermarket.
    assert.ok(id==='81b30bd5cf7a4402-0' ? height>4 && height<8 : height>48,id)
  }
  const ramp=frame(-1353.9,-2248.4,106)
  const p=ramp.p2(95,0)
  assert.ok(ground(...ramp.p2(95,10))-flight.floor(...p)>4)
  assert.equal(flight.obstacle(...p),-Infinity)
  assert.ok(flight.obstacle(...ramp.p2(110,0))>ground(...p)-1)
})

test('Al Campo Scuola le sei corsie restano percorribili sul manto anche nelle curve',()=>{
  const {obstacles}=places['campo-scuola.place.ts'].build(cityGround,[],false)
  const footway=walkingSurface({area:west,ground:cityGround,floor:cityGround,buildings:obstacles,barriers:[],bridges:[],furniture:[],trees:[]})
  const f=frame(cx,cz,azimuth), top=cityGround(cx,cz)+.14
  for (let n=0;n<lanes;n++) for (let i=0;i<128;i++) {
    const r=inner+(n+.5)*lane
    const [x,z]=oval(f,r,i), [u,v]=oval(f,r,i+1)
    for (const t of [0,.25,.5,.75]) {
      const y=footway(x+t*(u-x),z+t*(v-z))
      assert.ok(Math.abs(y-top)<.01,`corsia ${n+1}, tratto ${i} a ${t}, quota ${y}`)
    }
    if (n===lanes-1) {
      const [a,b]=oval(f,inner+lanes*lane,i), [c,d]=oval(f,inner+lanes*lane,i+1)
      for (let j=0;j<20;j++) assert.ok(cityGround(a+(c-a)*j/20,b+(d-b)*j/20)<top)
    }
  }
  assert.equal(footway(...f.p2(67,4)),top)
  assert.equal(footway(...f.p2(50,-9)),-Infinity)
})

test('La fase di cantiere della curva sud conserva le vecchie gradinate e interrompe la pista',()=>{
  const hit=spatialIndex(models.obstacles), f=frame(-2430.62,-2243.5,-12), pitch=ground(-2430.62,-2243.5)
  for (const [u,v] of [[-58.5,0],[-66,-32]]) {
    const height=hit(...f.p2(u,v))-pitch
    assert.ok(height>=1.8 && height<=2.2,`Recinzione di cantiere alta ${height} m`)
  }
  assert.equal(flight.obstacle(...f.p2(-52.5,0)),-Infinity)
  assert.ok(hit(...f.p2(-106,0))>pitch+3.5)
  assert.ok(hit(...f.p2(-112,0))>pitch+6)
})

test('Le partenze sono libere e il pilotaggio rispetta i quattro limiti del settore',()=>{
  for (const {pose} of westVisits) {
    assert.ok(contains(west,pose.x,pose.z))
    flight.reset(pose)
    assert.deepEqual(flight.pose,pose)
    flight.step(.05,neutral())
    assert.deepEqual(flight.pose,pose)
  }
  for (const [heading,dx,dz] of [[0,0,-1],[90,1,0],[180,0,1],[270,-1,0]]) {
    const x=west.x+dx*west.width/2,z=west.z+dz*west.depth/2
    flight.reset({x,y:430,z,heading,pitch:0})
    flight.step(.1,{...neutral(),forward:1})
    assert.ok(contains(west,flight.pose.x,flight.pose.z))
    assert.match(flight.warning,/Limite/)
  }
})

test('Si può scendere a piedi nella zona ovest e attraversare il varco della Cittadella',()=>{
  const street=new Scene()
  const trees=trunks(forest(network.trees,ground,false,flight.obstacle))
  const furniture=streetDetails(street,network,ground,flight.obstacle,west)
  const floor=roads.ramp.floor
  const footway=walkingSurface({area:west,ground:floor,floor,buildings:[...models.obstacles,...roads.obstacles,...solids],
    barriers:bridges,bridges:network.bridges,furniture,trees})
  const person=new Flight(floor,[],west)
  person.airspace={...flight.airspace,footway}
  for(const {name,walk} of westVisits) {
    assert.ok(person.land(walk),name)
    const {x,y,z}=person.pose
    assert.ok(contains(west,x,z) && x===walk.x && z===walk.z,name)
    assert.equal(y,footway(x,z)+1.7)
    person.step(.1,{...neutral(),forward:1})
    assert.ok(person.walker.distance>0,name)
  }
  const a=[-2256,-2266.5], b=[-2220,-2279.6], len=Math.hypot(b[0]-a[0],b[1]-a[1])
  const dx=(b[0]-a[0])/len, dz=(b[1]-a[1])/len
  const at=(s,d)=>[a[0]+s*dx+d*dz,a[1]+s*dz-d*dx]
  const [x,z]=at(13.8,3), [u,v]=at(13.8,-7)
  assert.ok(person.land({x,z,heading:Math.atan2(u-x,z-v)*180/Math.PI,pitch:0}))
  assert.deepEqual([person.pose.x,person.pose.z],[x,z])
  for(let i=0;i<18;i++) person.step(.1,{...neutral(),forward:1})
  assert.ok(Math.hypot(person.pose.x-u,person.pose.z-v)<.001)
  assert.equal(footway(...at(5,0)),-Infinity)
  assert.equal(footway(...at(22,0)),-Infinity)
  assert.ok(flight.obstacle(...at(5,0))>ground(...at(5,0))+1.9)
})

test('Accanto alla rampa le strade sono in piano e il muro regge il terreno delle case',()=>{
  const ramp=frame(-1353.9,-2248.4,106), at=(u,v)=>ground(...ramp.p2(u,v))
  for (let u=12;u<=60;u+=6) {
    for (const v of [5,7,9,11]) assert.ok(Math.abs(at(u,v)-at(u,-v))<.15,`strada ${u} ${v}`)
    assert.ok(at(u,18)-at(u,11)>3,`muro ${u}`)
  }
})

test('Gli edifici senza LiDAR seguono le correzioni a mano',()=>{
  const overrides=JSON.parse(readFileSync(new URL('../scripts/building_overrides.json',import.meta.url)))
  const height=id=>buildings.find(b=>b.id.split(':')[0]===id)?.h
  assert.equal(height('211b6ededff146b9-0'),undefined)
  for (const id of ['5935c0cd990842bc-0','d1d03a69740a41e1-0','260ade81a72e496d-0','6a63005f23d34982-0']) assert.equal(height(id),overrides[id].h)
})

/** Squares of half a metre that a walker reaches from a point, climbing no more than a step at a time. */
function reachable(surface,{x0,z0,x1,z1},from,step=.5) {
  const cols=Math.round((x1-x0)/step)+1, rows=Math.round((z1-z0)/step)+1, seen=new Uint8Array(cols*rows)
  const queue=[Math.round((from[1]-z0)/step)*cols+Math.round((from[0]-x0)/step)]
  seen[queue[0]]=1
  for (let n=0;n<queue.length;n++) {
    const i=queue[n]%cols, j=Math.floor(queue[n]/cols), x=x0+i*step, z=z0+j*step
    for (const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const u=i+di, v=j+dj, k=v*cols+u
      if (u<0 || v<0 || u>=cols || v>=rows || seen[k]) continue
      let y=surface(x,z), open=true
      for (let s=1;s<=4 && open;s++) {
        const next=surface(x+di*step*s/4,z+dj*step*s/4)
        open=Math.abs(next-y)<=.36
        y=next
      }
      if (open) { seen[k]=1; queue.push(k) }
    }
  }
  return (x,z)=>seen[Math.round((z-z0)/step)*cols+Math.round((x-x0)/step)]===1
}

test('Il recinto del Marulla non si supera a piedi e il suolo fuori resta sotto le gradinate',()=>{
  const surface=walkingSurface({area:west,ground,floor:ground,buildings:[...models.obstacles,...solids],barriers:[],bridges:[],furniture:[],trees:[]})
  const visited=reachable(surface,{x0:-2570,z0:-2420,x1:-2290,z1:-2080},[-2404,-2101])
  const f=frame(-2430.62,-2243.5,-12), {r1,h1}=buildings.find(b=>b.id==='3492258727714c79-0').stands
  assert.ok(visited(-2310,-2200) && visited(-2440,-2380),'Le strade attorno allo stadio restano percorribili')
  for (const [x,z] of [[-2425,-2113],[-2468,-2120],[-2335,-2170],[-2330,-2240],[-2531,-2240]]) assert.ok(!visited(x,z),`Piazzale raggiunto in ${x}, ${z}`)
  for (let t=0;t<128;t++) for (let r=0;r<r1[t];r+=2) assert.ok(!visited(...oval(f,r,t)),`Gradinata raggiunta nel settore ${t}`)
  const hit=spatialIndex(models.obstacles)
  for (let t=36;t<=60;t+=.25) {
    const outside=ground(...oval(f,86,t))
    let wall=-Infinity
    for (let r=76;r<84;r+=.1) wall=Math.max(wall,hit(...oval(f,r,t)))
    assert.ok(wall>=outside+2.4,`Muro alto ${(wall-outside).toFixed(1)} m nel settore ${t}`)
  }
  // The yard to the north is 11 m below the last row: no mound leans on the outer wall.
  for (let t=102;t<=120;t++) for (const d of [1,3,6]) {
    const y=ground(...oval(f,r1[t]+d,t))
    assert.ok(y<h1[t]-8.5,`Suolo a ${y.toFixed(1)} m dietro il settore ${t}`)
  }
})
