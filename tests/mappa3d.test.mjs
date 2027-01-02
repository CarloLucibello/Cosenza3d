import { test } from 'node:test'
import assert from 'node:assert/strict'
import { city, contains } from '../src/areas.ts'
import { facing, focus, highest, journey, lift, nearest, orbit, pan, retract, sees, start, touched, within, zoom } from '../src/vistaMappa.ts'

const frame={width:390,height:844,fov:77}, centre={x:195,y:422}
const floor=()=>245
const near=(a,b,most=.06)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<most,JSON.stringify([a,b]))
const at=(eye,pixel,top=floor)=>touched(eye,frame,pixel,top)
const views=[start(floor),{x:-300,y:420,z:-600,heading:137,pitch:-38},{x:-300,y:900,z:-600,heading:-70,pitch:-90}]

test('Mappa 3D · il terreno resta sotto il dito quando si trascina, da qualunque lato si guardi',()=>{
  for (const eye of views) {
    const from={x:108,y:470}, to={x:240,y:610}, held=at(eye,from), after=pan(eye,frame,from,to,held)
    near(at(after,to),held)
    assert.deepEqual([after.y,after.heading,after.pitch],[eye.y,eye.heading,eye.pitch])
  }
})

test('Mappa 3D · trascinando verso l’orizzonte ci si sposta di poco',()=>{
  const eye={x:0,y:250,z:0,heading:0,pitch:-2}, held=touched(eye,frame,centre,floor,120)
  const after=pan(eye,frame,centre,{x:195,y:522},held)
  assert.ok(after.z<0 && after.z>-120)
})

test('Mappa 3D · zoom e rotazione tengono fermo il punto scelto',()=>{
  for (const eye of views) {
    const pixel={x:270,y:560}, held=at(eye,pixel)
    near(at(zoom(eye,held,.4),pixel),held)
    near(at(zoom(eye,held,1.3),pixel),held,.5)
    const middle=at(eye,centre)
    near(at(orbit(eye,middle,65,eye.pitch<-60?20:-12),centre),middle)
  }
})

test('Mappa 3D · lo zoom si ferma davanti ai muri e in alto, e allontanandosi si risale dalla strada',()=>{
  const eye={x:0,y:250,z:0,heading:0,pitch:0}, wall={x:0,y:252,z:-30}
  const close=zoom(eye,wall,.001)
  assert.ok(Math.abs(Math.hypot(close.y-wall.y,close.z-wall.z)-nearest)<.01)
  let far=eye
  for (let i=0;i<8;i++) far=zoom(far,wall,1.5)
  assert.ok(far.y>400 && far.pitch<-15)
  for (let i=0;i<20;i++) far=zoom(far,wall,1.5)
  assert.ok(far.y<=highest+1)
})

// A street along z, 8 m wide, between two rows of houses 15 m high.
const row=(x,z)=>Math.abs(z)<200 && Math.abs(x)>4 && Math.abs(x)<20
const clear=(x,z)=>row(x,z)?261.5:247.5, top=(x,z)=>row(x,z)?260:245

test('Mappa 3D · la camera esce dalle case: in avanti quando gira, verso l’alto quando si sposta',()=>{
  const spot={x:3.9,y:250,z:0}, inside=facing(spot,18,90,-5)
  const out=retract(inside,spot,clear)
  assert.ok(row(inside.x,inside.z) && !row(out.x,out.z))
  near(at(out,centre,top),spot,.3)
  const held={x:0,y:245,z:-20}, over=lift({x:10,y:250,z:0,heading:-27,pitch:-10},clear(10,0),held)
  assert.equal(over.y,261.5)
  const flat=Math.hypot(10,20), angle=y=>Math.atan2(245-y,flat)*180/Math.PI
  assert.ok(Math.abs(over.pitch+10-(angle(261.5)-angle(250)))<1e-9)
})

test('Mappa 3D · toccando una casa si sceglie la casa e non il terreno dietro',()=>{
  const house=(x,z)=>Math.abs(x-20)<8 && Math.abs(z+300)<8
  const town=(x,z)=>floor()+(house(x,z)?20:0), eye=facing({x:20,y:245,z:25},780), tops=[]
  for (let y=40;y<800;y+=1) {
    const p=at(eye,{x:195,y},town), behind=at(eye,{x:195,y})
    if (p.z-behind.z>1) tops.push(p)
  }
  assert.ok(tops.length>5)
  for (const {x,z} of tops) assert.ok(Math.abs(x-20)<.1 && Math.abs(z+300)<8.1)
  assert.ok(!sees({x:20,y:250,z:-280},{x:20,y:245,z:-320},town))
  assert.ok(sees({x:20,y:250,z:-280},{x:20,y:265.5,z:-292},town))
  assert.ok(at({...eye,pitch:30},centre).sky)
})

test('Mappa 3D · si resta nella città, e il viaggio fra due viste parte e arriva dove deve',()=>{
  for (const heading of [0,90,200,315]) {
    const eye=within({x:9000,y:900,z:-12000,heading,pitch:-20},floor), {x,z}=focus(eye,floor)
    assert.ok(contains(city,x,z,.01))
  }
  const from={x:0,y:255,z:0,heading:350,pitch:0}, to={x:-2800,y:270,z:-7300,heading:10,pitch:-15}, trip=journey(from,to,floor)
  near(trip.at(0),from)
  assert.deepEqual(trip.at(1),to)
  const half=trip.at(.5)
  assert.ok(half.y>800 && Math.abs(half.heading)<=10)
})
