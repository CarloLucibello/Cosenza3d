import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene } from 'three'
import { city, cityTile, contains, east, inset, north, northTile, originalCity, rende, rendeTile, south } from '../src/areas.ts'
import { crossings } from '../src/bridges.ts'
import { buildingTop } from '../src/buildings.ts'
import { Flight, neutral } from '../src/flight.ts'
import { landscape } from '../src/geo.ts'
import { locationName, rendeVisits } from '../src/map.ts'
import { addPlaces } from '../src/places.ts'
import municipio from '../src/places/rende/municipio.place.ts'
import chiesa from '../src/places/rende/san-carlo.place.ts'
import { streetDetails } from '../src/streets.ts'
import { forest, trunks } from '../src/vegetation.ts'
import { walkingSurface } from '../src/walk/surface.ts'
import { dem, district, floor, ground, hillside, historic, json, link, network, placesOf, suburb, uptown, water } from './citta.mjs'

const places=await placesOf('rende')
const scene=new Scene(), buildings=[...uptown.buildings,...suburb.buildings]
const models=addPlaces(scene,buildings,ground,places)
const solids=models.buildings.map(b=>({ring:b.ring,holes:b.holes,top:buildingTop(b,ground)}))
const bridges=crossings(scene,[...uptown.network.bridges,...suburb.network.bridges],ground)
const flight=new Flight(floor,[...solids,...models.obstacles,...bridges],originalCity)

test('Il terreno di Rende continua quello della zona nord e raggiunge la valle senza gradini',()=>{
  const parts=[dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),dem('nord'),dem('est')]
  assert.throws(()=>landscape(...parts,new Int16Array(30)))
  const before=landscape(...parts)
  const left=rendeTile.x-rendeTile.width/2, right=left+rendeTile.width, top=rendeTile.z-rendeTile.depth/2, bottom=top+rendeTile.depth
  for (let x=-2200;x<=300;x+=50) {
    // Both sheets hold the same survey here, before the edge of the northern one gives way to the valley.
    for (const z of [bottom-2,bottom-30]) assert.ok(Math.abs(historic.ground(x,z)-before.ground(x,z))<.5,`${x} ${z}`)
    assert.ok(Math.abs(historic.ground(x,bottom-.01)-historic.ground(x,bottom+.01))<.03,`bordo ${x}`)
    assert.ok(Math.abs(historic.ground(x,top+.01)-before.ground(x,top+.01))<.05,`nord ${x}`)
  }
  for (let z=top+10;z<-4700;z+=50) for (const x of [left+.01,right-.01])
    assert.ok(Math.abs(historic.ground(x,z)-before.ground(x,z))<.05,`lato ${x} ${z}`)
  for (let x=-2390;x<=90;x+=20) for (let z=-6690;z<=-4310;z+=20)
    assert.ok(Math.abs(ground(x+1,z)-ground(x,z))<6 && Number.isFinite(ground(x,z)),`${x} ${z}`)
})

test('I fogli di dettaglio coprono tutta l’area di volo, con un margine oltre il limite',()=>{
  for (const {x,z,width,depth} of city.parts) for (let u=-.5;u<=.5;u+=1/40) for (let v=-.5;v<=.5;v+=1/40)
    assert.ok(contains(cityTile,x+u*width,z+v*depth),`${x+u*width} ${z+v*depth}`)
  for (const [x,z] of [[-2400,-4300],[-2400,-6700],[100,-6700]]) assert.ok(inset(rendeTile,x,z)>=200)
})

test('Il Crati attraversa Rende senza interrompersi al confine con la zona nord',()=>{
  const reach=water.flatMap(path=>path.filter(({half,x,z})=>half>8 && z<-3900 && x>-900)).sort((a,b)=>b.z-a.z)
  assert.ok(reach.at(-1).z< -6900,'arriva oltre il limite')
  for (let i=1;i<reach.length;i++) assert.ok(reach[i-1].z-reach[i].z<12,'continuo')
  assert.ok(reach.at(-1).y<reach[0].y-3)
})

test('Gli edifici di Rende non ripetono quelli delle altre zone',()=>{
  const others=[link,uptown,hillside]
  const ids=new Set([...json('buildings'),...district.buildings,...others.flatMap(d=>d.buildings)].map(b=>b.id.split(':')[0]))
  assert.ok(suburb.buildings.length>800)
  for (const [id,parts] of Map.groupBy(suburb.buildings,b=>b.id.split(':')[0])) {
    assert.ok(!ids.has(id),id)
    assert.ok(parts.some(b=>b.ring.some(p=>contains(rendeTile,...p))),id)
  }
  // The background leaves room for the houses drawn in detail, and no outline is there twice.
  const drawn=(ring,{x,z})=>{ const [a,b]=[0,1].map(i=>ring.reduce((sum,p)=>sum+p[i],0)/ring.length); return Math.hypot(a-x,b-z)<3200 }
  const seen=new Set([[link,south],[uptown,north],[hillside,east]].flatMap(([{context},area])=>context.filter(([ring])=>drawn(ring,area)).map(([ring])=>String(ring))))
  for (const [ring] of [...others,suburb].flatMap(d=>d.context))
    assert.ok(!ring.every(p=>inset(rendeTile,...p)>1 || inset(northTile,...p)>1),String(ring[0]))
  for (const [ring] of suburb.context) assert.ok(drawn(ring,rende) && !seen.has(String(ring)),String(ring[0]))
})

test('Gli edifici di Rende cambiati dopo il LiDAR seguono le correzioni a mano',()=>{
  const overrides=JSON.parse(readFileSync(new URL('../scripts/building_overrides.json',import.meta.url)))
  const parts=id=>suburb.buildings.filter(b=>b.id.split(':')[0]===id)
  for (const [id,{h,ring}] of Object.entries(overrides).filter(([,edit])=>edit.add && edit.ring.every(p=>contains(rendeTile,...p) && !contains(northTile,...p)))) {
    assert.ok(parts(id).length,id+' '+ring[0])
    if (h) assert.ok(parts(id).every(b=>b.h===h),id)
  }
})

test('Ogni luogo di Rende sostituisce le sue sagome e ha geometria e collisioni valide',()=>{
  assert.ok(Object.keys(places).length)
  const ids=new Set()
  for (const [file,place] of Object.entries(places)) {
    assert.ok(scene.getObjectByName(place.name)?.children.length,file)
    for (const id of place.replace) {
      // An outline of the northern sheet is drawn here only if it stands in Rende.
      const outline=buildings.find(b=>b.id===id || b.id.split(':')[0]===id)
      assert.ok(!ids.has(id) && outline && contains(rende,...outline.ring[0]),id)
      ids.add(id)
    }
  }
  scene.traverse(mesh=>{
    if (!mesh.isMesh) return
    for (const attr of Object.values(mesh.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite),mesh.name)
  })
  for (const {ring,top} of [...models.obstacles,...bridges]) assert.ok(ring.length>=3 && ring.flat().every(Number.isFinite) && Number.isFinite(top))
})

test('Le lastre del municipio e di San Carlo compaiono solo su computer e hanno giunti continui',()=>{
  for (const [place,maps] of [[municipio,{dark:'rende-municipio'}],[chiesa,{stone:'rende-travertino',slate:'rende-fascia'}]]) {
    const computer=scene.getObjectByName(place.name), phone=place.build(ground,buildings,true).object
    for (const [name,id] of Object.entries(maps)) {
      const {geometry,material}=computer.getObjectByName(name)
      assert.equal(material.map.name,id)
      assert.equal(material.map.userData.local,true)
      assert.equal(phone.getObjectByName(name).material.map,null)
      const {position,normal,uv}=geometry.attributes, joints=new Map()
      for (let i=0;i<position.count;i++) {
        const key=[position.getX(i),position.getY(i),position.getZ(i),
          ...[normal.getX(i),normal.getY(i),normal.getZ(i)].map(n=>n.toFixed(2))].join(',')
        const u=uv.getX(i), v=uv.getY(i), previous=joints.get(key)
        if (previous) assert.ok(Math.hypot(u-previous[0],v-previous[1])*256<.5,id+' '+key)
        else joints.set(key,[u,v])
      }
    }
  }
})

test('Si vola fra la zona nord e Rende, ma non oltre il limite',()=>{
  const fly=(x,z,heading,seconds=8)=>{
    flight.reset({x,y:480,z,heading,pitch:0})
    for (let t=0;t<seconds;t+=.1) flight.step(.1,{...neutral(),forward:1,boost:true})
    assert.ok(contains(city,flight.pose.x,flight.pose.z,.001))
    return flight.pose
  }
  assert.ok(fly(-1000,-4200,0).z< -4350)
  assert.ok(fly(-1000,-4400,180).z> -4250)
  assert.equal(fly(-2300,-4400,180).z,north.z-north.depth/2)
  assert.equal(fly(-1000,-6600,0).z,rende.z-rende.depth/2)
  assert.match(flight.warning,/Limite/)
  assert.equal(fly(0,-5500,90).x,rende.x+rende.width/2)
  assert.equal(fly(-2300,-5500,270).x,rende.x-rende.width/2)
})

test('Le partenze di Rende sono libere, in volo e a piedi',()=>{
  const trees=trunks(forest([...uptown.network.trees,...suburb.network.trees],ground,false,flight.obstacle))
  const furniture=streetDetails(new Scene(),suburb.network,ground,flight.obstacle,rende)
  const footway=walkingSurface({area:city,ground,floor,buildings:[...solids,...models.obstacles],barriers:bridges,
    bridges:[...uptown.network.bridges,...suburb.network.bridges],furniture,trees})
  const person=new Flight(floor,[],city)
  person.airspace={...flight.airspace,footway}
  for (const {name,pose,walk} of rendeVisits) {
    assert.ok(contains(city,pose.x,pose.z),name)
    flight.reset(pose)
    assert.deepEqual(flight.pose,pose,name)
    assert.ok(person.land(walk),name)
    assert.ok(Math.hypot(person.pose.x-walk.x,person.pose.z-walk.z)<.001,name)
    person.step(.1,{...neutral(),forward:1})
    assert.ok(person.walker.distance>0,name)
    assert.equal(locationName(person.pose,true),name)
  }
})
