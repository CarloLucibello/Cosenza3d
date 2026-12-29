import test from 'node:test'
import assert from 'node:assert/strict'
import { boosted, lever } from '../src/leve.ts'
import { Flight, neutral } from '../src/flight.ts'
import { rad } from '../src/geo.ts'

const at=(degrees,m,rails=true)=>lever(m*Math.cos(degrees*rad),m*Math.sin(degrees*rad),rails)

test('Le leve ignorano il pollice fermo e tengono separate rotazione e quota',()=>{
  assert.deepEqual(at(30,.09),{x:0,y:0})
  assert.ok(at(0,.5).x<.35,'Vicino al centro la risposta è dolce')
  for (const m of [1,1.8]) assert.ok(Math.abs(at(0,m).x-1)<1e-9,'Al bordo e oltre la velocità è piena')
  for (const angle of [-19,19,161,199]) assert.equal(Math.abs(at(angle,1).y),0)
  for (const angle of [71,109,251,289]) assert.equal(Math.abs(at(angle,1).x),0)
  const spiral=at(225,1)
  assert.ok(Math.abs(spiral.x+Math.SQRT1_2)<1e-9 && Math.abs(spiral.y+Math.SQRT1_2)<1e-9)
  for (let a=0;a<360;a++) {
    const p=at(a,1), q=at(a+1,1), free=at(a,1,false)
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<.04,'Nessuno scatto a '+a+'°')
    assert.ok(Math.abs(free.x-Math.cos(a*rad))<1e-9 && Math.abs(free.y-Math.sin(a*rad))<1e-9)
  }
  assert.deepEqual([boosted(1.3,false),boosted(1.3,true),boosted(1.5,false),boosted(1.1,true)],[false,true,true,false])
})

const area={x:0,z:0,width:4000,depth:4000}
function drone(height,pitch=-14,floor=()=>200) {
  const flight=new Flight(floor,[],area)
  flight.reset({x:0,z:0,y:floor(0,0)+height,heading:90,pitch})
  return flight
}
const height=f=>f.pose.y-f.floor(f.pose.x,f.pose.z)
function climb(f,target,keys={lean:true}) {
  const way=Math.sign(target-height(f))
  for (let i=0;i<3000 && way*(target-height(f))>0;i++) f.step(1/60,{...neutral(),climb:way,...keys})
  for (let i=0;i<120;i++) f.step(1/60,neutral())
}
const near=(value,expected,margin=1)=>assert.ok(Math.abs(value-expected)<=margin,value+' invece di '+expected)

test('La vista si inclina con la quota e conserva le correzioni',()=>{
  const f=drone(83)
  climb(f,250)
  near(f.pose.pitch,-37)
  climb(f,20)
  near(f.pose.pitch,-3)
  climb(f,83)
  near(f.pose.pitch,-14)
  const still={...f.pose}
  for (let i=0;i<60;i++) f.step(1/60,neutral())
  near(f.pose.pitch,still.pitch,1e-3)
  f.look(0,10)
  climb(f,250)
  near(f.pose.pitch,-27)
})

test('Senza la leva la quota lascia ferma la vista',()=>{
  const f=drone(83)
  climb(f,200,{})
  assert.equal(f.pose.pitch,-14)
})

test('Sui pendii la vista cambia solo con il comando della quota',()=>{
  const f=drone(3,0,x=>200+x*.3)
  for (let i=0;i<600;i++) f.step(1/60,{...neutral(),forward:1})
  assert.ok(f.pose.y>240)
  assert.equal(f.pose.pitch,0)
  // Up on the plain, down on a hill 100 m higher: close to the ground the view is level again.
  const g=drone(83,-14,x=>x<200?200:300)
  climb(g,200)
  g.pose.x=300
  climb(g,4)
  near(g.pose.pitch,0,2)
})
