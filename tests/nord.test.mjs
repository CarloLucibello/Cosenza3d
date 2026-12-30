import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene } from 'three'
import { city, contains, inset, linkTile, north, northTile, rendeTile, south } from '../src/areas.ts'
import { crossings } from '../src/bridges.ts'
import { buildingTop } from '../src/buildings.ts'
import { Flight, neutral } from '../src/flight.ts'
import { landscape } from '../src/geo.ts'
import { locationName, northVisits } from '../src/map.ts'
import { addPlaces } from '../src/places.ts'
import { deck, quay, uv } from '../src/places/nord/vaglio-lise-comune.ts'
import { streetDetails } from '../src/streets.ts'
import { forest, trunks } from '../src/vegetation.ts'
import { walkingSurface } from '../src/walk/surface.ts'
import { dem, district, floor, ground, historic, json, link, network, placesOf, uptown, water } from './citta.mjs'

const places=await placesOf('nord')
const scene=new Scene(), buildings=[...link.buildings,...uptown.buildings]
const models=addPlaces(scene,buildings,ground,places)
const solids=models.buildings.map(b=>({ring:b.ring,holes:b.holes,top:buildingTop(b,ground)}))
const bridges=crossings(scene,[...link.network.bridges,...uptown.network.bridges],ground)
const flight=new Flight(floor,[...solids,...models.obstacles,...bridges],city)

test('Il terreno a nord continua quello della fascia intermedia e raggiunge la valle senza gradini',()=>{
  assert.throws(()=>landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),new Int16Array(30)))
  const before=landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento')), alone=landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),dem('nord'))
  for (let x=-2200;x<=700;x+=50) {
    // Both sheets hold the same survey, but fill the ground under the houses near their own edges in a different way.
    for (const z of [-2562,-2590,-2650]) assert.ok(Math.abs(historic.ground(x,z)-before.ground(x,z))<.5,`${x} ${z}`)
    assert.ok(Math.abs(historic.ground(x,-2560.01)-historic.ground(x,-2559.99))<.03,`bordo ${x}`)
    assert.ok(Math.abs(alone.ground(x,-4659.99)-before.ground(x,-4659.99))<.05,`nord ${x}`)
  }
  // North of −4060 the sides lie inside the sheet of Rende.
  for (let z=-4050;z<=-3200;z+=50) for (const x of [northTile.x-northTile.width/2+.01,northTile.x+northTile.width/2-.01])
    assert.ok(Math.abs(historic.ground(x,z)-before.ground(x,z))<.05,`lato ${x} ${z}`)
  for (let x=-1990;x<=490;x+=20) for (let z=-4290;z<=-2700;z+=20)
    assert.ok(Math.abs(ground(x+1,z)-ground(x,z))<6 && Number.isFinite(ground(x,z)),`${x} ${z}`)
})

test('Il Crati attraversa la zona nord e scende verso valle',()=>{
  const crossing=water.filter(path=>path.some(({x,z})=>contains(north,x,z)))
  assert.ok(crossing.length)
  const reach=crossing.flatMap(path=>path.filter(({half,z})=>half>8 && z<-3000)).sort((a,b)=>b.z-a.z)
  assert.ok(reach.at(-1).z< -4300,'arriva oltre il limite')
  for (let i=1;i<reach.length;i++) assert.ok(reach[i-1].z-reach[i].z<12,'continuo')
  assert.ok(reach.at(-1).y<reach[0].y-3)
})

test('Gli edifici della zona nord non ripetono quelli delle altre zone',()=>{
  const ids=new Set([...json('buildings'),...district.buildings,...link.buildings].map(b=>b.id.split(':')[0]))
  assert.ok(uptown.buildings.length>400)
  for (const [id,parts] of Map.groupBy(uptown.buildings,b=>b.id.split(':')[0])) {
    assert.ok(!ids.has(id),id)
    assert.ok(parts.some(b=>b.ring.some(p=>contains(northTile,...p))),id)
  }
  // The background leaves room for the houses drawn in detail.
  for (const [ring] of [...link.context,...uptown.context])
    assert.ok(!ring.every(p=>inset(northTile,...p)>1 || inset(linkTile,...p)>1),String(ring[0]))
})

test('Gli edifici aggiunti dal centro alla zona nord seguono le correzioni a mano',()=>{
  const overrides=JSON.parse(readFileSync(new URL('../scripts/building_overrides.json',import.meta.url)))
  const all=Map.groupBy([...json('buildings'),...district.buildings,...buildings],b=>b.id.split(':')[0])
  const parts=id=>all.get(id)??[]
  const added=Object.entries(overrides).filter(([,edit])=>edit.add && !edit.ring.every(p=>contains(rendeTile,...p) && !contains(northTile,...p)))
  assert.ok(added.length>10)
  for (const [id,{h,ring,flat}] of added) {
    assert.ok(parts(id).length,id)
    if (h) assert.ok(parts(id).every(b=>b.h===h),id)
    else assert.ok(parts(id).every(b=>b.source==='LiDAR'),id)
    if (flat!==undefined) {
      assert.equal(parts(id).length,1,id)
      assert.deepEqual(parts(id)[0].ring,ring,id)
      assert.equal(parts(id)[0].flat,flat,id)
    }
  }
  for (const id of ['e2183112ffa84261-0','dd7e6e31e58f44b0-0']) assert.ok(overrides[id].exclude && !parts(id).length,id)
  for (const [id,h] of [['osm-1149379210',28],['osm-787268864',20],['osm-1276130249',5],['palermo-ovest',5]])
    assert.ok(parts(id).some(b=>b.roof && b.h>=h),id)
})

test('Ogni luogo a nord sostituisce le sue sagome e ha geometria e collisioni valide',()=>{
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

test('Si vola fra la zona nord e il resto della città, ma non oltre il limite a gradino',()=>{
  const fly=(x,z,heading,seconds=8)=>{
    flight.reset({x,y:480,z,heading,pitch:0})
    for (let t=0;t<seconds;t+=.1) flight.step(.1,{...neutral(),forward:1,boost:true})
    assert.ok(contains(city,flight.pose.x,flight.pose.z,.001))
    return flight.pose
  }
  assert.ok(fly(-1000,-2700,0).z< -2850)
  assert.ok(fly(-1000,-2850,180).z> -2700)
  // West of the northern district the old limit stays.
  assert.equal(fly(-2500,-2700,0).z,south.z-south.depth/2)
  assert.match(flight.warning,/Limite/)
  assert.equal(fly(-1900,-3500,270).x,north.x-north.width/2)
  assert.match(flight.warning,/Limite/)
  // Rende continues the district: it starts further west and ends before its eastern side.
  assert.ok(fly(-900,-4200,0).z< -4400)
  assert.equal(fly(300,-4200,0).z,north.z-north.depth/2)
})

test('A Vaglio Lise si cammina sul piazzale libero e dietro i respingenti',()=>{
  const footway=walkingSurface({area:city,ground,floor,buildings:models.obstacles,barriers:[],bridges:[],furniture:[],trees:[]})
  const at=(u,v)=>footway(...uv(u,v))
  assert.equal(at(30.59,-20.65),deck)
  for (const u of [-75.27,-49.82]) {
    assert.equal(at(u,96),deck)
    for (let j=1;j<=200;j++) assert.equal(at(u,97+j/10),quay)
  }
  for (let u=-175;u<=-45;u++) assert.equal(at(u,109),quay)
  for (const v of [108,112.4]) {
    assert.equal(at(-44.25,v),-Infinity)
    assert.equal(at(-43,v),-Infinity)
    const bed=at(20,v)
    assert.ok(Number.isFinite(bed) && bed<quay)
  }
})

test('Le partenze a nord sono libere, in volo e a piedi',()=>{
  const trees=trunks(forest([...link.network.trees,...uptown.network.trees],ground,false,flight.obstacle))
  const furniture=[...streetDetails(new Scene(),link.network,ground,flight.obstacle,city),...streetDetails(new Scene(),uptown.network,ground,flight.obstacle,north)]
  const footway=walkingSurface({area:city,ground,floor,buildings:[...solids,...models.obstacles],barriers:bridges,
    bridges:[...link.network.bridges,...uptown.network.bridges],furniture,trees})
  const person=new Flight(floor,[],city)
  person.airspace={...flight.airspace,footway}
  for (const {name,pose,walk} of northVisits) {
    assert.ok(contains(city,pose.x,pose.z),name)
    flight.reset(pose)
    assert.deepEqual(flight.pose,pose,name)
    assert.ok(person.land(walk),name)
    assert.ok(Math.hypot(person.pose.x-walk.x,person.pose.z-walk.z)<.001,name)
    person.step(.1,{...neutral(),forward:1})
    assert.ok(person.walker.distance>0,name)
    assert.notEqual(locationName(person.pose,true),'Cosenza',name)
  }
})
