import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { Scene, Texture } from 'three'
import { landscape } from '../src/geo.ts'
import { Flight, neutral, duration, spatialIndex, tourPose } from '../src/flight.ts'
import { addBuildings, buildingTop } from '../src/buildings.ts'
import { addLandmarks } from '../src/landmarks.ts'
import { addPlaces } from '../src/places.ts'
import { terrain } from '../src/landscape.ts'
import { crossings } from '../src/bridges.ts'
import { riverbanks } from '../src/banks.ts'
import { streetDetails } from '../src/streets.ts'
import { visits } from '../src/map.ts'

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
const solids=extra.buildings.map(b=>({...b,top:buildingTop(b,ground)}))
const monuments=addLandmarks(scene,ground)
const bridges=crossings(scene,network.bridges,ground)
const walls=riverbanks(scene,water,ground)
const flight=new Flight(floor,[...solids,...monuments,...extra.obstacles,...bridges,...walls])

test('I due fiumi scendono lungo tutto il corso e si incontrano alla stessa quota',()=>{
  assert.equal(water.length,2)
  for(const path of water) {
    for(let i=1;i<path.length;i++) assert.ok(path[i].y<=path[i-1].y)
    const p=path.find(p=>Math.abs(p.along)<.001)
    assert.ok(Math.hypot(p.x-30.3,p.z+343.6,p.y-225.4)<.001)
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

test('Auto e lampioni poggiano sul terreno fuori dagli ostacoli e dai fiumi',()=>{
  const street=new Scene()
  streetDetails(street,network,ground,flight.obstacle)
  for (const name of ['Carrozzerie','Lampioni']) {
    const mesh=street.getObjectByName(name)
    assert.ok(mesh.count>0 && mesh.instanceMatrix.array.every(Number.isFinite))
    for (let i=0;i<mesh.count;i++) {
      const [x,y,z]=mesh.instanceMatrix.array.subarray(i*16+12,i*16+15)
      assert.equal(flight.obstacle(x,z),-Infinity)
      assert.ok(Math.abs(y-floor(x,z))<.001)
    }
  }
})

test('Il terreno copre la valle senza buchi o sovrapposizioni ai margini del centro',()=>{
  for (let x=-750;x<=750;x+=2.5) for(const side of [-750,750]) {
    assert.ok(Math.abs(ground(x,side)-valley(x,side))<.001)
    assert.ok(Math.abs(ground(side,x)-valley(side,x))<.001)
  }
  const tiles=new Scene()
  terrain(tiles,ground,new Texture(),new Texture())
  assert.equal(tiles.children.filter(tile=>tile.receiveShadow).length,36)
  assert.equal(projectedArea(tiles.children),12000**2)
})

function projectedArea(meshes) {
  let total=0
  for (const {geometry} of meshes) {
    const p=geometry.getAttribute('position'), index=geometry.index?.array
    // Roof meshes append the overhanging eaves after the covered area.
    const end=geometry.userData.covered ?? index?.length ?? p.count
    for (let i=0;i<end;i+=3) {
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

test('I tetti coprono la sagoma lasciando aperti anche i cortili',t=>{
  const city=new Scene()
  addBuildings(city,extra.buildings,ground)
  const expected=extra.buildings.reduce((sum,b)=>sum+area(b.ring)-(b.holes??[]).reduce((s,h)=>s+area(h),0),0)
  const roofs=city.children.filter(mesh=>mesh.name==='Tetti')
  const error=Math.abs(projectedArea(roofs)-expected)
  assert.ok(error<expected*.00001,'Scarto di '+error+' m²')
  const budget=city.children.reduce((sum,m)=>sum+m.geometry.getAttribute('position').count/3,0)
  t.diagnostic(Math.round(budget)+' triangoli')
  assert.ok(budget<320000)
})

test('I moduli sostituiscono le sagome originali anche nelle collisioni',()=>{
  const ids=Object.values(modules).flatMap(m=>m.replace)
  assert.equal(new Set(buildings.map(b=>b.id)).size,buildings.length)
  assert.equal(new Set(ids).size,ids.length)
  const covered=b=>ids.includes(b.id) || ids.includes(b.id.split(':')[0])
  assert.ok(ids.every(id=>buildings.some(b=>b.id===id || b.id.startsWith(id+':'))))
  assert.deepEqual(extra.buildings,buildings.filter(b=>!covered(b)))
  for (const name of ['san-domenico','rendano','san-francesco-paola']) assert.ok(scene.getObjectByName(name))
  for (const {name,pose} of visits) {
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
  move(20,{forward:1,boost:true})
  assert.equal(f.pose.z,-500)
  assert.ok(f.speed<.001)
})

test('Un cortile è accessibile con un margine dalle pareti',()=>{
  const square=r=>[[-r,-r],[r,-r],[r,r],[-r,r]]
  const f=new Flight(()=>225,[{ring:square(12),holes:[square(7)],top:245}])
  assert.equal(f.obstacle(0,0),-Infinity)
  assert.equal(f.obstacle(6,0),245)
  assert.equal(f.obstacle(12.8,0),245)
  assert.equal(f.obstacle(14,0),-Infinity)
})
