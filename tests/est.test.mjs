import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Texture } from 'three'
import { city, contains, east, eastTile, inset, linkTile, north, oldTown, south } from '../src/areas.ts'
import { riverbanks, upstream } from '../src/banks.ts'
import { crossings } from '../src/bridges.ts'
import { buildingTop } from '../src/buildings.ts'
import { Flight, neutral } from '../src/flight.ts'
import { landscape } from '../src/geo.ts'
import { eastVisits, locationName } from '../src/map.ts'
import { addPlaces } from '../src/places.ts'
import { streetDetails } from '../src/streets.ts'
import { vegetation } from '../src/vegetation.ts'
import { walkingSurface } from '../src/walk/surface.ts'
import { bank, dem, district, floor, ground, hillside, historic, json, link, network, placesOf, uptown, water } from './citta.mjs'

const places=await placesOf('est')
const scene=new Scene(), buildings=[...link.buildings,...hillside.buildings]
const models=addPlaces(scene,buildings,ground,places)
const solids=models.buildings.map(b=>({ring:b.ring,holes:b.holes,top:buildingTop(b,ground)}))
const networks=[network,link.network,hillside.network]
const bridges=crossings(scene,networks.flatMap(n=>n.bridges),ground)
const walls=riverbanks(scene,water,ground,false,upstream)
const flight=new Flight(floor,[...solids,...models.obstacles,...bridges,...walls],city)

test('Il terreno a est continua quello della fascia intermedia e raggiunge la valle senza gradini',()=>{
  assert.throws(()=>landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),dem('nord'),new Int16Array(30)))
  const before=landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),dem('nord'))
  const left=eastTile.x-eastTile.width/2, right=left+eastTile.width, top=eastTile.z-eastTile.depth/2, bottom=top+eastTile.depth
  for (let z=top+30;z<bottom;z+=50) {
    assert.ok(Math.abs(historic.ground(left+2,z)-before.ground(left+2,z))<.5,`${z}`)
    assert.ok(Math.abs(historic.ground(right-.01,z)-before.ground(right-.01,z))<.05,`est ${z}`)
  }
  for (let x=left+10;x<right;x+=50) for (const z of [top+.01,bottom-.01])
    assert.ok(Math.abs(historic.ground(x,z)-before.ground(x,z))<.05,`lato ${x} ${z}`)
  for (let x=510;x<=1390;x+=20) for (let z=-1090;z<=490;z+=20)
    assert.ok(Math.abs(ground(x+1,z)-ground(x,z))<6 && Number.isFinite(ground(x,z)),`${x} ${z}`)
})

test('Il Crati risale oltre Casali con livelli, briglie e muri misurati',()=>{
  const crati=network.rivers.find(r=>r.name==='Crati' && r.y), measured=crati.p.filter((_,i)=>crati.y[i]!=null)
  assert.ok(measured.some(([x,z])=>x>1200 && z>600),'misurato fino a monte dell’area')
  const reach=water.flat().filter(({x,z})=>contains(east,x,z)).sort((a,b)=>a.x-b.x)
  assert.ok(reach.length>100)
  for (let i=1;i<reach.length;i++) {
    assert.ok(reach[i].x-reach[i-1].x<6,'continuo')
    assert.ok(reach[i].y>=reach[i-1].y-.02,'scende verso valle')
  }
  assert.ok(crati.weirs.filter(([along])=>along>1100).length>=3)
  const beside=walls.filter(({ring})=>contains(east,...ring[0]))
  assert.ok(beside.length>150)
  for (const {ring:[[x,z]],top} of beside) assert.ok(bank(x,z) && top-floor(x,z)<8,`${x} ${z}`)
})

test('Gli edifici della zona est non ripetono quelli delle altre zone',()=>{
  const ids=new Set([...json('buildings'),...district.buildings,...link.buildings,...uptown.buildings].map(b=>b.id.split(':')[0]))
  assert.ok(hillside.buildings.length>400)
  for (const [id,parts] of Map.groupBy(hillside.buildings,b=>b.id.split(':')[0])) {
    assert.ok(!ids.has(id),id)
    assert.ok(parts.some(b=>b.ring.some(p=>contains(eastTile,...p))),id)
  }
  // The background leaves room for the houses drawn in detail. `addContext` draws it within 3200 m of each district.
  const middle=ring=>[0,1].map(i=>ring.reduce((sum,p)=>sum+p[i],0)/ring.length)
  const drawn=(ring,{x,z})=>{ const [a,b]=middle(ring); return Math.hypot(a-x,b-z)<3200 }
  for (const [ring] of [...link.context,...uptown.context,...hillside.context])
    assert.ok(!ring.every(p=>inset(eastTile,...p)>1 || inset(linkTile,...p)>1),String(ring[0]))
  const others=new Set([[link,south],[uptown,north]].flatMap(([{context},area])=>context.filter(([ring])=>drawn(ring,area)).map(([ring])=>String(ring))))
  for (const [ring] of hillside.context) assert.ok(drawn(ring,east) && !others.has(String(ring)),String(ring[0]))
})

test('Ogni luogo a est sostituisce le sue sagome e ha geometria e collisioni valide',()=>{
  assert.ok(Object.keys(places).length>=3)
  const ids=new Set()
  for (const [file,place] of Object.entries(places)) {
    assert.ok(scene.getObjectByName(place.name)?.children.length,file)
    for (const id of place.replace) {
      assert.ok(!ids.has(id) && buildings.some(b=>b.id===id || b.id.split(':')[0]===id),id)
      ids.add(id)
    }
  }
  scene.traverse(mesh=>{
    if (!mesh.isMesh) return
    for (const attr of Object.values(mesh.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite),mesh.name)
  })
  for (const {ring,top} of [...models.obstacles,...bridges]) assert.ok(ring.length>=3 && ring.flat().every(Number.isFinite) && Number.isFinite(top))
})

test('Si vola fra il centro storico e la zona est, ma non oltre il limite a gradino',()=>{
  const fly=(x,z,heading,seconds=8)=>{
    flight.reset({x,y:500,z,heading,pitch:0})
    for (let t=0;t<seconds;t+=.1) flight.step(.1,{...neutral(),forward:1,boost:true})
    assert.ok(contains(city,flight.pose.x,flight.pose.z,.001))
    return flight.pose
  }
  assert.ok(fly(450,0,90).x>550)
  assert.ok(fly(560,0,270).x<450)
  // North of the eastern district the old limit stays.
  assert.equal(fly(450,-1500,90).x,oldTown.x+oldTown.width/2)
  assert.match(flight.warning,/Limite/)
  assert.equal(fly(1300,-300,90).x,east.x+east.width/2)
  assert.match(flight.warning,/Limite/)
  assert.equal(fly(1000,-1000,0).z,east.z-east.depth/2)
  assert.equal(fly(1000,400,180).z,east.z+east.depth/2)
})

test('Le partenze a est sono libere, in volo e a piedi',()=>{
  const trees=vegetation(new Scene(),networks.flatMap(n=>n.trees),ground,false,new Texture(),flight.obstacle)
  const furniture=[...streetDetails(new Scene(),link.network,ground,flight.obstacle,city),
    ...streetDetails(new Scene(),{...hillside.network,roads:[...network.roads,...hillside.network.roads]},ground,flight.obstacle,east)]
  const footway=walkingSurface({area:city,ground,floor,buildings:[...solids,...models.obstacles],barriers:[...bridges,...walls],
    bridges:networks.flatMap(n=>n.bridges),furniture,trees})
  const person=new Flight(floor,[],city)
  person.airspace={...flight.airspace,footway}
  for (const {name,pose,walk} of eastVisits) {
    assert.ok(contains(east,pose.x,pose.z),name)
    flight.reset(pose)
    assert.deepEqual(flight.pose,pose,name)
    assert.ok(person.land(walk),name)
    assert.ok(Math.hypot(person.pose.x-walk.x,person.pose.z-walk.z)<.001,name)
    for (let i=0;i<20;i++) person.step(.1,{...neutral(),forward:1})
    assert.ok(person.walker.distance>4,name)
    assert.notEqual(locationName(person.pose,true),'Cosenza',name)
  }
})
